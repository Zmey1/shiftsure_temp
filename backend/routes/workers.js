const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getDb } = require('../config/firebase');

// GET /api/workers/me
router.get('/me', auth, async (req, res) => {
  try {
    const db = getDb();
    const workerDoc = await db.collection('workers').doc(req.uid).get();
    if (!workerDoc.exists) {
      return res.status(404).json({ error: 'Worker not found' });
    }
    const worker = workerDoc.data();

    // Fetch dark store
    let darkStore = null;
    if (worker.dark_store_id) {
      const dsDoc = await db.collection('dark_stores').doc(worker.dark_store_id).get();
      if (dsDoc.exists) darkStore = { id: dsDoc.id, ...dsDoc.data() };
    }

    // Fetch zone
    let zone = null;
    if (worker.zone_id) {
      const zoneDoc = await db.collection('zones').doc(worker.zone_id).get();
      if (zoneDoc.exists) zone = { id: zoneDoc.id, ...zoneDoc.data() };
    }

    return res.json({ uid: req.uid, ...worker, dark_store: darkStore, zone });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
