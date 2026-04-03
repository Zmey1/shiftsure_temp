/**
 * seed.js — Seed Firestore with demo data for ShiftSure hackathon.
 * Run: GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/seed.js
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const admin = require('firebase-admin');

admin.initializeApp({
  credential: admin.credential.applicationDefault(),
  projectId: process.env.FIREBASE_PROJECT_ID,
});

const db = admin.firestore();
const auth = admin.auth();

async function seed() {
  console.log('🌱 Starting Firestore seed...\n');

  // ── Zones ──────────────────────────────────────────────────────────────────
  const zones = [
    { id: 'zone_koramangala', name: 'Koramangala', city: 'Bangalore', lat: 12.9352, lng: 77.6245, base_orders_per_day: 320, historical_disruption_rate: 0.25, current_risk_score: 60, zone_density_factor: 1.2, flood_signal: true, severe_flood_signal: false, unsafe_signal: false, zone_restriction: false, trigger_probability: 0.35, avg_daily_income_loss: 450, city_factor: 1.0 },
    { id: 'zone_indiranagar', name: 'Indiranagar', city: 'Bangalore', lat: 12.9784, lng: 77.6408, base_orders_per_day: 280, historical_disruption_rate: 0.18, current_risk_score: 30, zone_density_factor: 1.1, flood_signal: false, severe_flood_signal: false, unsafe_signal: false, zone_restriction: false, trigger_probability: 0.25, avg_daily_income_loss: 400, city_factor: 1.0 },
    { id: 'zone_hsr', name: 'HSR Layout', city: 'Bangalore', lat: 12.9116, lng: 77.6389, base_orders_per_day: 210, historical_disruption_rate: 0.12, current_risk_score: 15, zone_density_factor: 1.0, flood_signal: false, severe_flood_signal: false, unsafe_signal: false, zone_restriction: false, trigger_probability: 0.40, avg_daily_income_loss: 500, city_factor: 1.1 },
    { id: 'zone_whitefield', name: 'Whitefield', city: 'Bangalore', lat: 12.9698, lng: 77.7499, base_orders_per_day: 190, historical_disruption_rate: 0.10, current_risk_score: 10, zone_density_factor: 0.9, flood_signal: false, severe_flood_signal: false, unsafe_signal: false, zone_restriction: false, trigger_probability: 0.30, avg_daily_income_loss: 420, city_factor: 1.05 },
    { id: 'zone_electronic_city', name: 'Electronic City', city: 'Bangalore', lat: 12.8399, lng: 77.6770, base_orders_per_day: 160, historical_disruption_rate: 0.09, current_risk_score: 8, zone_density_factor: 0.85, flood_signal: false, severe_flood_signal: false, unsafe_signal: true, zone_restriction: false, trigger_probability: 0.20, avg_daily_income_loss: 380, city_factor: 0.95 },
  ];

  for (const z of zones) {
    const { id, ...data } = z;
    await db.collection('zones').doc(id).set({ ...data, created_at: admin.firestore.FieldValue.serverTimestamp() });
    console.log(`  ✅ Zone: ${z.name}`);
  }

  // ── Dark Stores ────────────────────────────────────────────────────────────
  const darkStores = [
    { id: 'ds_koramangala', name: 'Zepto Koramangala', zone_id: 'zone_koramangala', city: 'Bangalore', dispatch_outage: false },
    { id: 'ds_indiranagar', name: 'Blinkit Indiranagar', zone_id: 'zone_indiranagar', city: 'Bangalore', dispatch_outage: true },
    { id: 'ds_hsr', name: 'Swiggy Instamart HSR', zone_id: 'zone_hsr', city: 'Bangalore', dispatch_outage: false },
    { id: 'ds_whitefield', name: 'Zepto Whitefield', zone_id: 'zone_whitefield', city: 'Bangalore', dispatch_outage: false },
    { id: 'ds_electronic_city', name: 'Blinkit Electronic City', zone_id: 'zone_electronic_city', city: 'Bangalore', dispatch_outage: false },
  ];

  for (const ds of darkStores) {
    const { id, ...data } = ds;
    await db.collection('dark_stores').doc(id).set({ ...data, created_at: admin.firestore.FieldValue.serverTimestamp() });
    console.log(`  ✅ Dark Store: ${ds.name}`);
  }

  // ── Seed Workers & Wallets in Firebase Auth + Firestore ──────────────────
  const workers = [
    { email: 'raj.kumar@shiftsure.in', password: 'Rider@123', name: 'Raj Kumar', phone: '9876543210', dark_store_id: 'ds_koramangala', zone_id: 'zone_koramangala', weekly_income_band: 12000, active_days_this_week: 5, total_deliveries: 120 },
    { email: 'priya.s@shiftsure.in', password: 'Rider@123', name: 'Priya Suresh', phone: '9876543211', dark_store_id: 'ds_koramangala', zone_id: 'zone_koramangala', weekly_income_band: 9000, active_days_this_week: 2, total_deliveries: 34 },
    { email: 'arjun.v@shiftsure.in', password: 'Rider@123', name: 'Arjun Verma', phone: '9876543212', dark_store_id: 'ds_indiranagar', zone_id: 'zone_indiranagar', weekly_income_band: 15000, active_days_this_week: 6, total_deliveries: 210 },
    { email: 'meena.r@shiftsure.in', password: 'Rider@123', name: 'Meena Rao', phone: '9876543213', dark_store_id: 'ds_indiranagar', zone_id: 'zone_indiranagar', weekly_income_band: 6000, active_days_this_week: 1, total_deliveries: 3 }, // < 7 deliveries demo
    { email: 'demo.rider@shiftsure.in', password: 'Demo@1234', name: 'Demo Rider', phone: '9000000001', dark_store_id: 'ds_koramangala', zone_id: 'zone_koramangala', weekly_income_band: 12000, active_days_this_week: 5, total_deliveries: 104, isDemo: true },
    { email: 'kiran.m@shiftsure.in', password: 'Rider@123', name: 'Kiran M', phone: '9876543214', dark_store_id: 'ds_hsr', zone_id: 'zone_hsr', weekly_income_band: 9000, active_days_this_week: 2, total_deliveries: 5 }, // < 7 deliveries demo
    { email: 'deepa.n@shiftsure.in', password: 'Rider@123', name: 'Deepa Nair', phone: '9876543215', dark_store_id: 'ds_whitefield', zone_id: 'zone_whitefield', weekly_income_band: 12000, active_days_this_week: 4, total_deliveries: 88 },
    { email: 'suresh.t@shiftsure.in', password: 'Rider@123', name: 'Suresh T', phone: '9876543216', dark_store_id: 'ds_electronic_city', zone_id: 'zone_electronic_city', weekly_income_band: 6000, active_days_this_week: 2, total_deliveries: 12 },
  ];

  const workerUids = {};
  for (const w of workers) {
    let uid;
    try {
      const existing = await auth.getUserByEmail(w.email);
      uid = existing.uid;
      console.log(`  ⏭  Worker exists: ${w.name}`);
    } catch {
      const created = await auth.createUser({ email: w.email, password: w.password, displayName: w.name });
      uid = created.uid;
      console.log(`  ✅ Worker created: ${w.name} (${uid})`);
    }
    workerUids[w.email] = uid;

    await db.collection('workers').doc(uid).set({
      name: w.name,
      phone: w.phone,
      email: w.email,
      dark_store_id: w.dark_store_id,
      zone_id: w.zone_id,
      weekly_income_band: w.weekly_income_band,
      active_days_this_week: w.active_days_this_week,
      total_deliveries: w.total_deliveries,
      worker_tier: w.active_days_this_week >= 3 ? 'regular' : 'low_activity',
      role: 'rider',
      push_token: null,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Create wallet
    await db.collection('wallets').doc(uid).set({
      balance: w.isDemo ? 2500 : Math.floor(Math.random() * 1500) + 500,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  // ── Admin User ─────────────────────────────────────────────────────────────
  let adminUid;
  try {
    const existing = await auth.getUserByEmail('admin@shiftsure.in');
    adminUid = existing.uid;
    console.log(`  ⏭  Admin exists`);
  } catch {
    const created = await auth.createUser({ email: 'admin@shiftsure.in', password: 'Admin@123', displayName: 'ShiftSure Admin' });
    adminUid = created.uid;
    console.log(`  ✅ Admin created (${adminUid})`);
  }
  await db.collection('workers').doc(adminUid).set({
    name: 'ShiftSure Admin',
    email: 'admin@shiftsure.in',
    role: 'admin',
    created_at: admin.firestore.FieldValue.serverTimestamp(),
  });

  // ── Pools ───────────────────────────────────────────────────────────────────
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const poolData = [
    { id: 'pool_koramangala', dark_store_id: 'ds_koramangala', zone_id: 'zone_koramangala', total_collected: 3400, total_claimed: 1200, surplus: 2200, reserve_used: 0 },
    { id: 'pool_indiranagar', dark_store_id: 'ds_indiranagar', zone_id: 'zone_indiranagar', total_collected: 2100, total_claimed: 800, surplus: 1300, reserve_used: 0 },
    { id: 'pool_hsr', dark_store_id: 'ds_hsr', zone_id: 'zone_hsr', total_collected: 500, total_claimed: 460, surplus: 40, reserve_used: 0 },
    { id: 'pool_whitefield', dark_store_id: 'ds_whitefield', zone_id: 'zone_whitefield', total_collected: 900, total_claimed: 100, surplus: 800, reserve_used: 0 },
    { id: 'pool_electronic_city', dark_store_id: 'ds_electronic_city', zone_id: 'zone_electronic_city', total_collected: 750, total_claimed: 0, surplus: 750, reserve_used: 0 },
  ];

  for (const p of poolData) {
    const { id, ...data } = p;
    await db.collection('pools').doc(id).set({
      ...data, week_start: monday, week_end: sunday,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`  ✅ Pool: ${p.dark_store_id}`);
  }

  // ── Demo rider active policy + shift slots ─────────────────────────────────
  const demoUid = workerUids['demo.rider@shiftsure.in'];
  if (demoUid) {
    const policyRef = db.collection('policies').doc('policy_demo');
    await policyRef.set({
      worker_id: demoUid,
      zone_id: 'zone_koramangala',
      dark_store_id: 'ds_koramangala',
      week_start: monday,
      week_end: sunday,
      shift_slots: [
        { day: 'mon', start: '17:00', end: '23:00' },
        { day: 'tue', start: '17:00', end: '23:00' },
        { day: 'wed', start: '17:00', end: '23:00' },
        { day: 'thu', start: '17:00', end: '23:00' },
        { day: 'fri', start: '17:00', end: '23:00' },
        { day: 'sat', start: '12:00', end: '22:00' },
        { day: 'sun', start: '12:00', end: '22:00' },
      ],
      premium_paid: 32,
      status: 'active',
      weekly_cap: 2400,
      effective_weekly_cap: 2400,
      payouts_issued_this_week: 340,
      pool_id: 'pool_koramangala',
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Sample approved claim for demo rider
    const claimRef = db.collection('claims').doc('claim_demo_approved');
    await claimRef.set({
      worker_id: demoUid,
      policy_id: 'policy_demo',
      zone_id: 'zone_koramangala',
      dark_store_id: 'ds_koramangala',
      trigger_type: 'heavy_rain',
      trigger_event_id: 'evt_demo_1',
      risk_score: 72,
      payout_amount: 340,
      eligible_hours: 3.5,
      peer_consensus_ratio: 0.65,
      status: 'approved',
      fraud_result: {
        graph_anomaly_score: 0.05,
        ring_detected: 'none',
        trust_score_at_check: 1.0,
        decision_source: 'matrix',
      },
      rejection_reason: null,
      created_at: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)),
      resolved_at: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 3000)),
    });

    // Sample rejected claim
    const claimRef2 = db.collection('claims').doc('claim_demo_rejected');
    await claimRef2.set({
      worker_id: demoUid,
      policy_id: 'policy_demo',
      zone_id: 'zone_koramangala',
      dark_store_id: 'ds_koramangala',
      trigger_type: 'extreme_heat',
      trigger_event_id: 'evt_demo_2',
      risk_score: 18,
      payout_amount: 0,
      eligible_hours: 2.0,
      peer_consensus_ratio: 0.1,
      status: 'rejected',
      fraud_result: null,
      rejection_reason: 'Disruption not verified — risk score 18.0 below threshold of 40',
      created_at: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)),
      resolved_at: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 2000)),
    });

    // Add wallet transactions for demo payout
    await db.collection('wallets').doc(demoUid).collection('transactions').add({
      type: 'payout', amount: 340,
      description: 'Claim approved — Heavy Rain disruption',
      claim_id: 'claim_demo_approved',
      created_at: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)),
    });
    await db.collection('wallets').doc(demoUid).collection('transactions').add({
      type: 'premium', amount: -89,
      description: 'Standard plan purchase',
      claim_id: null,
      created_at: admin.firestore.Timestamp.fromDate(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)),
    });

    console.log('  ✅ Demo rider policy + claims + transactions seeded');
  }

  console.log('\n🎉 Seed complete!\n');
  console.log('  Demo rider : demo.rider@shiftsure.in / Demo@1234');
  console.log('  Admin      : admin@shiftsure.in / Admin@123');

  process.exit(0);
}

seed().catch(err => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
