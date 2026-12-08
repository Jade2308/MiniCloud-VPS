const cron = require('node-cron');
const env = require('../config/env');
const { isDbConnected } = require('../config/db');
const Instance = require('../models/Instance');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const proxmox = require('../services/proxmox');

async function runMeteringTick() {
  if (!isDbConnected()) return;
  const now = new Date();
  const runningInstances = await Instance.find({ status: 'running' });

  for (const inst of runningInstances) {
    try {
      const elapsedMs = Math.max(0, now.getTime() - new Date(inst.lastBilledAt).getTime());
      const elapsedHours = elapsedMs / (1000 * 60 * 60);
      if (elapsedHours <= 0) continue;

      const cost = Math.round(elapsedHours * inst.pricePerHour);
      const user = await User.findById(inst.userId);
      if (!user) continue;

      if (cost > 0) {
        user.balance = Math.max(0, user.balance - cost);
        await user.save();
        await Transaction.create({
          userId: user._id,
          instanceId: inst._id,
          amount: -cost,
          type: 'charge',
          description: `Auto billing VPS #${inst.vmid} (${inst.hostname})`,
        });
      }

      inst.lastBilledAt = now;

      if (user.balance <= 0) {
        await proxmox.powerAction(inst.vmid, inst.type, 'stop').catch(() => {});
        inst.status = 'suspended';
        console.warn(`[Metering] Suspended VPS ${inst.vmid} (user ${user.email} balance=0)`);
      }
      await inst.save();
    } catch (err) {
      console.error(`[Metering] Error billing VMID ${inst.vmid}:`, err.message);
    }
  }
}

function startMeteringJob() {
  const task = cron.schedule(env.jobs.meteringCron, () => {
    runMeteringTick().catch((err) => console.error('[Metering] Tick error:', err.message));
  });
  console.log(`[Metering] Scheduled with cron "${env.jobs.meteringCron}"`);
  return task;
}

module.exports = { startMeteringJob, runMeteringTick };
