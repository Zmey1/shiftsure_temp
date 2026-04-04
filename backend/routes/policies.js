const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getDb } = require('../config/firebase');
const admin = require('firebase-admin');

// ── Helpers ────────────────────────────────────────────────────────────────

function getWeekBounds() {
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((day + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { week_start: monday, week_end: sunday };
}

const PLAN_BASE_PRICE = { lite: 49, standard: 89, plus: 149 };
const PLAN_WEEKLY_CAP = { lite: 500, standard: 1000, plus: 2000 };

// ── GET /api/policies/premium ──────────────────────────────────────────────
// Query param: plan=lite|standard|plus  (default: standard)
// Formula from phase2-design.md:
//   zone_addon     = base_price * zone_historical_rate * 0.2
//   forecast_addon = base_price * (forecast_risk_score / 100) * 0.1
//   final          = base_price + zone_addon + forecast_addon - rebate

router.get('/premium', auth, async (req, res) => {
  try {
    const db = getDb();
    const worker = req.workerData;
    if (!worker) return res.status(404).json({ error: 'Worker profile not found' });

    const plan = (req.query.plan || 'standard').toLowerCase();
    if (!PLAN_BASE_PRICE[plan]) {
      return res.status(400).json({ error: 'Invalid plan. Choose: lite, standard, plus' });
    }

    const base_price = PLAN_BASE_PRICE[plan];

    // Fetch zone data
    const zoneDoc = await db.collection('zones').doc(worker.zone_id).get();
    const zone = zoneDoc.exists ? zoneDoc.data() : {};
    const zone_historical_rate = zone.historical_disruption_rate || 0.15;
    const forecast_risk_score = zone.current_risk_score || 0;

    // Fetch pool surplus for current week
    const { week_start } = getWeekBounds();
    const poolSnap = await db.collection('pools')
      .where('dark_store_id', '==', worker.dark_store_id)
      .where('week_start', '>=', week_start)
      .limit(1).get();

    let rebate = 0;
    if (!poolSnap.empty) {
      const pool = poolSnap.docs[0].data();
      // 2% of surplus, capped at ₹20
      rebate = Math.min(20, Math.round((pool.surplus || 0) * 0.02));
    }

    // Spec formula
    const zone_addon = Math.round(base_price * zone_historical_rate * 0.2);
    const forecast_addon = Math.round(base_price * (forecast_risk_score / 100) * 0.1);
    const final_premium = Math.max(1, base_price + zone_addon + forecast_addon - rebate);

    return res.json({
      plan,
      base_price,
      zone_addon,
      forecast_addon,
      rebate,
      final_premium,
      weekly_cap: PLAN_WEEKLY_CAP[plan],
      zone_name: zone.name || worker.zone_id,
      zone_historical_rate,
      forecast_risk_score,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── POST /api/policies/purchase ────────────────────────────────────────────
// Body: { plan, shift_slots, premium_paid }

router.post('/purchase', auth, async (req, res) => {
  try {
    const { plan, shift_slots, premium_paid } = req.body;

    if (!plan || !PLAN_BASE_PRICE[plan]) {
      return res.status(400).json({ error: 'plan is required: lite, standard, plus' });
    }
    if (!Array.isArray(shift_slots) || shift_slots.length === 0) {
      return res.status(400).json({ error: 'shift_slots array is required' });
    }

    const db = getDb();
    const worker = req.workerData;
    if (!worker) return res.status(404).json({ error: 'Worker profile not found' });

    if ((worker.total_deliveries || 0) < 7) {
      return res.status(400).json({ error: 'Complete 7 deliveries to be eligible for coverage' });
    }

    const { week_start, week_end } = getWeekBounds();

    // Block duplicate active policy
    const existing = await db.collection('policies')
      .where('worker_id', '==', req.uid)
      .where('status', '==', 'active')
      .limit(1).get();

    if (!existing.empty) {
      return res.status(409).json({ error: 'Active policy already exists for this week' });
    }

    // Upsert pool for dark_store + week
    const poolQuery = await db.collection('pools')
      .where('dark_store_id', '==', worker.dark_store_id)
      .where('week_start', '>=', week_start)
      .limit(1).get();

    const effectivePremium = typeof premium_paid === 'number' ? premium_paid : 0;
    let poolId;
    if (poolQuery.empty) {
      const poolRef = await db.collection('pools').add({
        dark_store_id: worker.dark_store_id,
        zone_id: worker.zone_id,
        week_start,
        week_end,
        total_collected: effectivePremium,
        total_claimed: 0,
        surplus: effectivePremium,
        reserve_used: 0,
        created_at: admin.firestore.FieldValue.serverTimestamp(),
      });
      poolId = poolRef.id;
    } else {
      const poolRef = poolQuery.docs[0].ref;
      await poolRef.update({
        total_collected: admin.firestore.FieldValue.increment(effectivePremium),
        surplus: admin.firestore.FieldValue.increment(effectivePremium),
      });
      poolId = poolQuery.docs[0].id;
    }

    // Weekly cap — low_activity workers get 60%
    const weekly_cap = PLAN_WEEKLY_CAP[plan];
    const effective_weekly_cap = worker.worker_tier === 'low_activity'
      ? Math.round(weekly_cap * 0.6)
      : weekly_cap;

    const policyRef = await db.collection('policies').add({
      worker_id: req.uid,
      plan,
      zone_id: worker.zone_id,
      dark_store_id: worker.dark_store_id,
      week_start,
      week_end,
      shift_slots,
      premium_paid: effectivePremium,
      status: 'active',
      weekly_cap,
      effective_weekly_cap,
      payouts_issued_this_week: 0,
      pool_id: poolId,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Deduct from wallet
    const walletRef = db.collection('wallets').doc(req.uid);
    const walletDoc = await walletRef.get();
    if (walletDoc.exists) {
      await walletRef.update({
        balance: admin.firestore.FieldValue.increment(-effectivePremium),
        updated_at: admin.firestore.FieldValue.serverTimestamp(),
      });
    } else {
      await walletRef.set({
        balance: -effectivePremium,
        created_at: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    await walletRef.collection('transactions').add({
      type: 'premium',
      amount: -effectivePremium,
      description: `${plan.charAt(0).toUpperCase() + plan.slice(1)} plan purchase`,
      policy_id: policyRef.id,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    return res.status(201).json({
      policy_id: policyRef.id,
      plan,
      week_start,
      week_end,
      weekly_cap,
      effective_weekly_cap,
      pool_id: poolId,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── GET /api/policies/current ───────────────────────────────────────────────

router.get('/current', auth, async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('policies')
      .where('worker_id', '==', req.uid)
      .where('status', '==', 'active')
      .orderBy('created_at', 'desc')
      .limit(1).get();

    if (snap.empty) return res.json({ policy: null });

    const doc = snap.docs[0];
    return res.json({ policy: { id: doc.id, ...doc.data() } });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
