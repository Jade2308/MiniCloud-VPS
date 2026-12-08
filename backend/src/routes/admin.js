const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const Alert = require('../models/Alert');
const Instance = require('../models/Instance');
const User = require('../models/User');
const proxmox = require('../services/proxmox');
const { runMeteringTick } = require('../jobs/metering');

const router = express.Router();
router.use(requireAuth, requireAdmin);

router.get('/overview', async (req, res) => {
  try {
    const [poolSummary, usersCount, instancesCount, openAlerts] = await Promise.all([
      proxmox.getPoolSummary(),
      User.countDocuments(),
      Instance.countDocuments(),
      Alert.countDocuments({ resolved: false }),
    ]);
    res.json({ poolSummary, usersCount, instancesCount, openAlerts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/alerts', async (req, res) => {
  try {
    const alerts = await Alert.find().sort({ createdAt: -1 }).limit(100);
    res.json({ alerts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/billing/tick', async (req, res) => {
  try {
    await runMeteringTick();
    res.json({ ok: true, message: 'Metering tick executed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
