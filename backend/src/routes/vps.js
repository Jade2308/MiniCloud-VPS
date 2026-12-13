const express = require('express');
const env = require('../config/env');
const { requireAuth } = require('../middleware/auth');
const Instance = require('../models/Instance');
const Plan = require('../models/Plan');
const { DEFAULT_PLANS, OS_TEMPLATES } = require('../seed/defaultPlans');
const proxmox = require('../services/proxmox');

const router = express.Router();
router.use(requireAuth);

async function findUserInstance(req, res) {
  const filter = req.user.role === 'admin'
    ? { _id: req.params.id }
    : { _id: req.params.id, userId: req.user._id };
  const inst = await Instance.findOne(filter);
  if (!inst) {
    res.status(404).json({ error: 'VPS instance not found' });
    return null;
  }
  return inst;
}

router.get('/', async (req, res) => {
  try {
    const instances = await Instance.find({ userId: req.user._id }).sort({ createdAt: -1 });
    const enriched = await Promise.all(
      instances.map(async (inst) => {
        try {
          const pveStatus = await proxmox.getInstanceStatus(inst.vmid, inst.type);
          return { ...inst.toObject(), live: pveStatus };
        } catch {
          return { ...inst.toObject(), live: null };
        }
      })
    );
    res.json({ instances: enriched });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/create', async (req, res) => {
  try {
    const { hostname, planSlug, osId, password, sshKeys } = req.body;
    if (!hostname || !/^[a-zA-Z0-9-]{3,32}$/.test(hostname)) {
      return res.status(400).json({ error: 'Invalid hostname (3-32 alphanumeric/hyphen chars)' });
    }
    if (!password && !sshKeys) {
      return res.status(400).json({ error: 'Provide either password or sshKeys' });
    }

    const plan = (await Plan.findOne({ slug: planSlug, active: true })) ||
      DEFAULT_PLANS.find((p) => p.slug === planSlug);
    if (!plan) {
      return res.status(400).json({ error: 'Invalid planSlug' });
    }

    const osTpl = OS_TEMPLATES.find((o) => o.id === osId && o.type === plan.type);
    if (!osTpl) {
      return res.status(400).json({ error: `OS ${osId} does not match plan type ${plan.type}` });
    }

    if (req.user.balance < plan.pricePerHour) {
      return res.status(402).json({ error: 'Insufficient balance (need at least 1 hour credit)' });
    }

    const pool = await proxmox.getPoolSummary();
    if (pool.allocatedRamMB + plan.ramMB > pool.budgetRamMB) {
      return res.status(507).json({
        error: `RAM budget exceeded (${pool.allocatedRamMB}/${pool.budgetRamMB} MB allocated)`,
      });
    }

    const vmid = await proxmox.getNextAvailableVmid();
    const ipAddress = `${env.budget.subnetPrefix}.${vmid}`;
    const webDomain = `vps${vmid}.${env.budget.domain}`;
    const sshPort = 22000 + vmid;

    const pveType = plan.type === 'lxc' ? 'lxc' : 'qemu';
    const instance = await Instance.create({
      userId: req.user._id,
      vmid,
      type: pveType,
      hostname,
      ipAddress,
      sshPort,
      webDomain,
      osTemplate: osTpl.id,
      planSlug: plan.slug,
      cpu: plan.cpu,
      ramMB: plan.ramMB,
      diskGB: plan.diskGB,
      pricePerHour: plan.pricePerHour,
      bandwidthLimitMBs: plan.bandwidthLimitMBs,
      ciUser: osTpl.defaultUser,
      status: 'provisioning',
      lastBilledAt: new Date(),
    });

    try {
      if (pveType === 'lxc') {
        await proxmox.createLxcInstance({
          vmid,
          hostname,
          cpu: plan.cpu,
          ramMB: plan.ramMB,
          diskGB: plan.diskGB,
          password,
          sshKeys,
          bandwidthLimitMBs: plan.bandwidthLimitMBs,
        });
      } else {
        await proxmox.createKvmInstance({
          vmid,
          hostname,
          templateVmid: osTpl.templateVmid,
          cpu: plan.cpu,
          ramMB: plan.ramMB,
          diskGB: plan.diskGB,
          ciUser: osTpl.defaultUser,
          password,
          sshKeys,
          bandwidthLimitMBs: plan.bandwidthLimitMBs,
        });
      }
      instance.status = 'running';
      instance.lastBilledAt = new Date();
      await instance.save();
      res.status(201).json({ instance });
    } catch (provErr) {
      await Instance.deleteOne({ _id: instance._id });
      throw provErr;
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/vmid/:vmid/vnc', async (req, res) => {
  try {
    const vmid = Number(req.params.vmid);
    const filter = req.user.role === 'admin' ? { vmid } : { vmid, userId: req.user._id };
    const inst = await Instance.findOne(filter);
    if (!inst) return res.status(404).json({ error: 'VPS instance not found' });
    const vnc = await proxmox.createVncProxy(inst.vmid, inst.type);
    res.json({ port: vnc.port, ticket: vnc.ticket });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    const live = await proxmox.getInstanceStatus(inst.vmid, inst.type);
    res.json({ instance: inst, live });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/action', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    const { action } = req.body;
    if (action === 'start' && req.user.balance <= 0) {
      return res.status(402).json({ error: 'Balance is 0, please deposit before starting VPS' });
    }
    const live = await proxmox.powerAction(inst.vmid, inst.type, action);
    inst.status = live.status === 'running' ? 'running' : 'stopped';
    if (inst.status === 'running') inst.lastBilledAt = new Date();
    await inst.save();
    res.json({ instance: inst, live });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/:id/resize', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    const { planSlug } = req.body;
    const targetPlan = (await Plan.findOne({ slug: planSlug, active: true })) ||
      DEFAULT_PLANS.find((p) => p.slug === planSlug);
    if (!targetPlan) return res.status(400).json({ error: 'Invalid target planSlug' });

    const targetType = targetPlan.type === 'lxc' ? 'lxc' : 'qemu';
    if (targetType !== inst.type) {
      return res.status(400).json({ error: 'Cannot resize across KVM and LXC types' });
    }
    if (targetPlan.diskGB < inst.diskGB) {
      return res.status(400).json({ error: 'Cannot shrink disk size' });
    }

    const pool = await proxmox.getPoolSummary();
    const deltaRam = targetPlan.ramMB - inst.ramMB;
    if (deltaRam > 0 && pool.allocatedRamMB + deltaRam > pool.budgetRamMB) {
      return res.status(507).json({ error: 'RAM budget exceeded for resize' });
    }

    const live = await proxmox.resizeInstance(inst.vmid, inst.type, {
      cpu: targetPlan.cpu,
      ramMB: targetPlan.ramMB,
      diskGB: targetPlan.diskGB,
      currentDiskGB: inst.diskGB,
    });
    inst.planSlug = targetPlan.slug;
    inst.cpu = targetPlan.cpu;
    inst.ramMB = targetPlan.ramMB;
    inst.diskGB = targetPlan.diskGB;
    inst.pricePerHour = targetPlan.pricePerHour;
    inst.status = live.status === 'running' ? 'running' : 'stopped';
    await inst.save();
    res.json({ instance: inst, live });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/rrddata', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    const timeframe = req.query.timeframe || 'hour';
    const data = await proxmox.getRrdData(inst.vmid, inst.type, timeframe);
    res.json({ rrddata: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/snapshots', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    const snapshots = await proxmox.listSnapshots(inst.vmid, inst.type);
    res.json({ snapshots });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/snapshots', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    const { name, description } = req.body;
    if (!name || !/^[a-zA-Z][a-zA-Z0-9_-]{1,30}$/.test(name)) {
      return res.status(400).json({ error: 'Invalid snapshot name' });
    }
    await proxmox.createSnapshot(inst.vmid, inst.type, name, description || '');
    res.status(201).json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/snapshots/:snap/rollback', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    await proxmox.rollbackSnapshot(inst.vmid, inst.type, req.params.snap);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/snapshots/:snap', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    await proxmox.deleteSnapshot(inst.vmid, inst.type, req.params.snap);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const inst = await findUserInstance(req, res);
    if (!inst) return;
    await proxmox.deleteInstance(inst.vmid, inst.type);
    await Instance.deleteOne({ _id: inst._id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
