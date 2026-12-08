const express = require('express');
const { isDbConnected } = require('../config/db');
const { initFirebase } = require('../middleware/auth');
const proxmox = require('../services/proxmox');

const router = express.Router();

router.get('/', async (req, res) => {
  let proxmoxStatus = 'error';
  let poolSummary = null;
  try {
    poolSummary = await proxmox.getPoolSummary();
    proxmoxStatus = 'connected';
  } catch (err) {
    proxmoxStatus = `error: ${err.message}`;
  }

  res.json({
    ok: proxmoxStatus === 'connected',
    service: 'cloud-vps-backend',
    proxmox: proxmoxStatus,
    mongodb: isDbConnected() ? 'connected' : 'not_configured_or_disconnected',
    firebase: initFirebase() ? 'configured' : 'not_configured',
    pool: poolSummary,
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
