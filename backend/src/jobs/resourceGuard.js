const cron = require('node-cron');
const env = require('../config/env');
const { isDbConnected } = require('../config/db');
const Instance = require('../models/Instance');
const Alert = require('../models/Alert');
const proxmox = require('../services/proxmox');

const highCpuStreaks = new Map();

async function runResourceGuardTick() {
  if (!isDbConnected()) return;
  const runningInstances = await Instance.find({ status: 'running' });

  for (const inst of runningInstances) {
    try {
      const status = await proxmox.getInstanceStatus(inst.vmid, inst.type);
      const cpuRatio = Number(status.cpu || 0);

      if (cpuRatio >= env.jobs.cpuThreshold) {
        const streak = (highCpuStreaks.get(inst.vmid) || 0) + 1;
        highCpuStreaks.set(inst.vmid, streak);

        if (streak >= env.jobs.cpuAbuseMinutes && !inst.throttled) {
          await proxmox.setCpuLimit(inst.vmid, inst.type, env.jobs.cpuThrottleLimit);
          inst.throttled = true;
          await inst.save();

          await Alert.create({
            vmid: inst.vmid,
            userId: inst.userId,
            metric: 'cpu',
            value: Math.round(cpuRatio * 100),
            actionTaken: `Throttled cpulimit=${env.jobs.cpuThrottleLimit}`,
          });
          console.warn(`[ResourceGuard] Throttled VMID ${inst.vmid} (CPU ${(cpuRatio * 100).toFixed(1)}%)`);
        }
      } else {
        highCpuStreaks.delete(inst.vmid);
      }
    } catch (err) {
      console.error(`[ResourceGuard] Error checking VMID ${inst.vmid}:`, err.message);
    }
  }
}

function startResourceGuardJob() {
  const task = cron.schedule(env.jobs.resourceGuardCron, () => {
    runResourceGuardTick().catch((err) => console.error('[ResourceGuard] Tick error:', err.message));
  });
  console.log(`[ResourceGuard] Scheduled with cron "${env.jobs.resourceGuardCron}"`);
  return task;
}

module.exports = { startResourceGuardJob, runResourceGuardTick };
