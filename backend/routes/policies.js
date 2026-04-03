const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getDb } = require('../config/firebase');
const { getRiskScore, calculatePremium } = require('../services/aiService');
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

function planWeeklyCap(plan) {
  return { lite: 500, standard: 1000, plus: 2000 }[plan] || 500;
}

// ── GET /api/policies/premium ──────────────────────────────────────────────

router.get('/premium', auth, async (req, res) => {
  try {
    const db = getDb();
    const worker = req.workerData;
    if (!worker) return res.status(404).json({ error: 'Worker profile not found' });

    // Fetch zone
    const zoneDoc = await db.collection('zones').doc(worker.zone_id).get();
    const zone = zoneDoc.exists ? zoneDoc.data() : {};

    // Get current risk score for this zone
    let forecast_risk_score = zone.current_risk_score || 0;

    // Fetch pool surplus for this dark store (current week)
    const { week_start } = getWeekBounds();
    const poolSnap = await db.collection('pools')
      .where('dark_store_id', '==', worker.dark_store_id)
      .where('week_start', '>=', week_start)
      .limit(1).get();

    let pool_surplus_rebate = 0;
    if (!poolSnap.empty) {
      const pool = poolSnap.docs[0].data();
      // Distribute surplus proportionally — simplified: use a fixed fraction
      pool_surplus_rebate = Math.min(20, (pool.surplus || 0) * 0.02);
    }

    const premiumData = await calculatePremium({
      zone_trigger_probability: zone.trigger_probability || 0.1,
      avg_daily_income_loss: zone.avg_daily_income_loss || 400,
      days_exposed: 7,
      city_factor: zone.city_factor || 1.0,
      pool_surplus_rebate,
    });

    return res.json({ ...premiumData });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── POST /api/policies/purchase ────────────────────────────────────────────

router.post('/purchase', auth, async (req, res) => {
  try {
    const { shift_slots, premium_paid } = req.body;

    const db = getDb();
    const worker = req.workerData;
    if (!worker) return res.status(404).json({ error: 'Worker profile not found' });

    if ((worker.total_deliveries || 0) < 7) {
      return res.status(400).json({ error: "Complete 7 deliveries to be eligible for coverage" });
    }

    // Check for existing active policy
    const { week_start, week_end } = getWeekBounds();
    const existing = await db.collection('policies')
      .where('worker_id', '==', req.uid)
      .where('status', '==', 'active')
      .limit(1).get();

    if (!existing.empty) {
      return res.status(409).json({ error: 'Active policy already exists for this week' });
    }

    // Upsert pool for this dark_store + week
    const poolQuery = await db.collection('pools')
      .where('dark_store_id', '==', worker.dark_store_id)
      .where('week_start', '>=', week_start)
      .limit(1).get();

    let poolId;
    if (poolQuery.empty) {
      const poolRef = await db.collection('pools').add({
        dark_store_id: worker.dark_store_id,
        zone_id: worker.zone_id,
        week_start,
        week_end,
        total_collected: premium_paid || 0,
        total_claimed: 0,
        surplus: 0,
        reserve_used: 0,
        created_at: admin.firestore.FieldValue.serverTimestamp(),
      });
      poolId = poolRef.id;
    } else {
      const poolRef = poolQuery.docs[0].ref;
      await poolRef.update({
        total_collected: admin.firestore.FieldValue.increment(premium_paid || 0),
      });
      poolId = poolQuery.docs[0].id;
    }

    // Create policy
    const weekly_cap = (worker.weekly_income_band || 10000) * 0.2;
    const effective_weekly_cap = worker.worker_tier === 'low_activity' ? weekly_cap * 0.6 : weekly_cap;

    const policyRef = await db.collection('policies').add({
      worker_id: req.uid,
      zone_id: worker.zone_id,
      dark_store_id: worker.dark_store_id,
      week_start,
      week_end,
      shift_slots: shift_slots || [],
      premium_paid: premium_paid || 0,
      status: 'active',
      weekly_cap,
      effective_weekly_cap,
      payouts_issued_this_week: 0,
      pool_id: poolId,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Deduct premium from wallet
    const walletRef = db.collection('wallets').doc(req.uid);
    await walletRef.update({
      balance: admin.firestore.FieldValue.increment(-(premium_paid || 0)),
    });
    await walletRef.collection('transactions').add({
      type: 'premium',
      amount: -(premium_paid || 0),
      description: `${plan.charAt(0).toUpperCase() + plan.slice(1)} plan purchase`,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    return res.status(201).json({
      policy_id: policyRef.id,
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
