const https = require('https');
const axios = require('axios');
const env = require('../config/env');
const { getProvisioningKeys, enablePasswordSsh } = require('./sshProvision');

const httpsAgent = new https.Agent({ rejectUnauthorized: false });

const pveClient = axios.create({
  baseURL: `https://${env.pve.host}:${env.pve.port}/api2/json`,
  httpsAgent,
  timeout: 30000,
  headers: {
    Authorization: `PVEAPIToken=${env.pve.tokenId}=${env.pve.tokenSecret}`,
  },
});

function formEncode(obj) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== '') {
      params.append(k, String(v));
    }
  }
  return params.toString();
}

async function apiGet(path) {
  const res = await pveClient.get(path);
  return res.data.data;
}

async function apiPost(path, data = {}) {
  const res = await pveClient.post(path, formEncode(data), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return res.data.data;
}

async function apiPut(path, data = {}) {
  const res = await pveClient.put(path, formEncode(data), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return res.data.data;
}

async function apiDelete(path) {
  const res = await pveClient.delete(path);
  return res.data.data;
}

async function waitForTask(upid, timeoutMs = 120000) {
  if (!upid || typeof upid !== 'string') return null;
  const encoded = encodeURIComponent(upid);
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const status = await apiGet(`/nodes/${env.pve.node}/tasks/${encoded}/status`);
    if (status.status === 'stopped') {
      if (status.exitstatus && status.exitstatus !== 'OK') {
        throw new Error(`Proxmox task failed: ${status.exitstatus}`);
      }
      return status;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Proxmox task timeout after ${timeoutMs}ms: ${upid}`);
}

async function getPoolMembers() {
  const pool = await apiGet(`/pools/${env.pve.pool}`);
  return pool.members || [];
}

async function getPoolSummary() {
  const members = await getPoolMembers();
  const vpsMembers = members.filter(
    (m) => m.template !== 1 && m.vmid >= env.budget.vmidMin && m.vmid <= env.budget.vmidMax
  );
  const allocatedRamMB = vpsMembers.reduce(
    (sum, m) => sum + Math.round((m.maxmem || 0) / (1024 * 1024)),
    0
  );
  const usedRamMB = vpsMembers.reduce(
    (sum, m) => sum + (m.status === 'running' ? Math.round((m.mem || 0) / (1024 * 1024)) : 0),
    0
  );
  return {
    pool: env.pve.pool,
    budgetRamMB: env.budget.ramLimitMB,
    allocatedRamMB,
    remainingRamMB: Math.max(0, env.budget.ramLimitMB - allocatedRamMB),
    usedRamMB,
    instanceCount: vpsMembers.length,
    members: vpsMembers,
  };
}

async function getNextAvailableVmid() {
  const members = await getPoolMembers();
  const usedIds = new Set(members.map((m) => Number(m.vmid)));
  for (let id = env.budget.vmidMin; id <= env.budget.vmidMax; id += 1) {
    if (!usedIds.has(id)) {
      return id;
    }
  }
  throw new Error(`No free VMID available in range ${env.budget.vmidMin}-${env.budget.vmidMax}`);
}

async function createKvmInstance({
  vmid,
  hostname,
  templateVmid,
  cpu,
  ramMB,
  diskGB,
  ciUser = 'ubuntu',
  password,
  sshKeys,
  bandwidthLimitMBs = 15,
}) {
  const node = env.pve.node;
  const ip = `${env.budget.subnetPrefix}.${vmid}`;

  const cloneUpid = await apiPost(`/nodes/${node}/qemu/${templateVmid}/clone`, {
    newid: vmid,
    name: hostname,
    pool: env.pve.pool,
    full: 0,
  });
  await waitForTask(cloneUpid);

  const cfg = await apiGet(`/nodes/${node}/qemu/${vmid}/config`);
  const macPart = (cfg.net0 || 'virtio').split(',')[0];
  const net0 = `${macPart},bridge=${env.pve.vnet},firewall=1`;

  const updatePayload = {
    cores: cpu,
    memory: ramMB,
    net0,
    ciuser: ciUser,
    ipconfig0: `ip=${ip}/24,gw=${env.budget.gateway}`,
    nameserver: '1.1.1.1',
  };
  const effectiveSshKeys = password ? getProvisioningKeys(sshKeys) : sshKeys;
  if (password) updatePayload.cipassword = password;
  if (effectiveSshKeys) updatePayload.sshkeys = encodeURIComponent(effectiveSshKeys.trim());

  const cfgUpid = await apiPost(`/nodes/${node}/qemu/${vmid}/config`, updatePayload);
  if (cfgUpid) await waitForTask(cfgUpid);

  const resizeUpid = await apiPut(`/nodes/${node}/qemu/${vmid}/resize`, {
    disk: 'scsi0',
    size: `${diskGB}G`,
  });
  if (resizeUpid) await waitForTask(resizeUpid);

  await apiPut(`/nodes/${node}/qemu/${vmid}/firewall/options`, { enable: 1 });
  await apiPost(`/nodes/${node}/qemu/${vmid}/firewall/rules`, {
    type: 'group',
    action: env.pve.fwGroup,
    enable: 1,
  });

  const startUpid = await apiPost(`/nodes/${node}/qemu/${vmid}/status/start`);
  await waitForTask(startUpid);

  if (password) {
    await enablePasswordSsh({
      ip,
      username: ciUser,
      allowRoot: ciUser === 'root',
      maxWaitMs: 45000,
      backgroundContinueMs: 60000,
    });
  }

  return { vmid, ip, type: 'qemu' };
}

async function createLxcInstance({
  vmid,
  hostname,
  cpu,
  ramMB,
  diskGB,
  password,
  sshKeys,
  bandwidthLimitMBs = 10,
}) {
  const node = env.pve.node;
  const ip = `${env.budget.subnetPrefix}.${vmid}`;

  const payload = {
    vmid,
    hostname,
    pool: env.pve.pool,
    ostemplate: env.pve.lxcTemplate,
    storage: env.pve.storage,
    rootfs: `${env.pve.storage}:${diskGB}`,
    cores: cpu,
    memory: ramMB,
    swap: 256,
    net0: `name=eth0,bridge=${env.pve.vnet},ip=${ip}/24,gw=${env.budget.gateway},firewall=1`,
    nameserver: '1.1.1.1',
    unprivileged: 1,
    features: 'nesting=1',
    start: 1,
  };
  const effectiveSshKeys = password ? getProvisioningKeys(sshKeys) : sshKeys;
  if (password) payload.password = password;
  if (effectiveSshKeys) payload['ssh-public-keys'] = effectiveSshKeys.trim();

  const createUpid = await apiPost(`/nodes/${node}/lxc`, payload);
  await waitForTask(createUpid);

  await apiPut(`/nodes/${node}/lxc/${vmid}/firewall/options`, { enable: 1 });
  await apiPost(`/nodes/${node}/lxc/${vmid}/firewall/rules`, {
    type: 'group',
    action: env.pve.fwGroup,
    enable: 1,
  });

  if (password) {
    await enablePasswordSsh({
      ip,
      username: 'root',
      allowRoot: true,
      maxWaitMs: 25000,
      backgroundContinueMs: 30000,
    });
  }

  return { vmid, ip, type: 'lxc' };
}

async function getInstanceStatus(vmid, type = 'qemu') {
  return apiGet(`/nodes/${env.pve.node}/${type}/${vmid}/status/current`);
}

async function powerAction(vmid, type = 'qemu', action) {
  const allowed = ['start', 'stop', 'shutdown', 'reboot', 'reset'];
  if (!allowed.includes(action)) {
    throw new Error(`Unsupported power action: ${action}`);
  }
  const upid = await apiPost(`/nodes/${env.pve.node}/${type}/${vmid}/status/${action}`);
  await waitForTask(upid);
  return getInstanceStatus(vmid, type);
}

async function resizeInstance(vmid, type = 'qemu', { cpu, ramMB, diskGB, currentDiskGB }) {
  const node = env.pve.node;
  const current = await getInstanceStatus(vmid, type);
  const wasRunning = current.status === 'running';
  if (wasRunning) {
    const stopUpid = await apiPost(`/nodes/${node}/${type}/${vmid}/status/stop`);
    await waitForTask(stopUpid);
  }

  const cfgUpid = await apiPost(`/nodes/${node}/${type}/${vmid}/config`, {
    cores: cpu,
    memory: ramMB,
  });
  if (cfgUpid) await waitForTask(cfgUpid);

  if (diskGB && (!currentDiskGB || diskGB > currentDiskGB)) {
    const diskName = type === 'qemu' ? 'scsi0' : 'rootfs';
    const resUpid = await apiPut(`/nodes/${node}/${type}/${vmid}/resize`, {
      disk: diskName,
      size: `${diskGB}G`,
    });
    if (resUpid) await waitForTask(resUpid);
  }

  if (wasRunning) {
    const startUpid = await apiPost(`/nodes/${node}/${type}/${vmid}/status/start`);
    await waitForTask(startUpid);
  }
  return getInstanceStatus(vmid, type);
}

async function listSnapshots(vmid, type = 'qemu') {
  return apiGet(`/nodes/${env.pve.node}/${type}/${vmid}/snapshot`);
}

async function createSnapshot(vmid, type = 'qemu', snapname, description = '') {
  const upid = await apiPost(`/nodes/${env.pve.node}/${type}/${vmid}/snapshot`, {
    snapname,
    description,
  });
  await waitForTask(upid);
}

async function rollbackSnapshot(vmid, type = 'qemu', snapname) {
  const upid = await apiPost(
    `/nodes/${env.pve.node}/${type}/${vmid}/snapshot/${encodeURIComponent(snapname)}/rollback`
  );
  await waitForTask(upid);
}

async function deleteSnapshot(vmid, type = 'qemu', snapname) {
  const upid = await apiDelete(
    `/nodes/${env.pve.node}/${type}/${vmid}/snapshot/${encodeURIComponent(snapname)}`
  );
  await waitForTask(upid);
}

async function deleteInstance(vmid, type = 'qemu') {
  const node = env.pve.node;
  const current = await getInstanceStatus(vmid, type);
  if (current.status === 'running') {
    const stopUpid = await apiPost(`/nodes/${node}/${type}/${vmid}/status/stop`);
    await waitForTask(stopUpid);
  }
  const delUpid = await apiDelete(
    `/nodes/${node}/${type}/${vmid}?purge=1&destroy-unreferenced-disks=1`
  );
  await waitForTask(delUpid);
}

async function getRrdData(vmid, type = 'qemu', timeframe = 'hour') {
  return apiGet(`/nodes/${env.pve.node}/${type}/${vmid}/rrddata?timeframe=${encodeURIComponent(timeframe)}`);
}

async function createVncProxy(vmid, type = 'qemu') {
  return apiPost(`/nodes/${env.pve.node}/${type}/${vmid}/vncproxy`, {
    websocket: 1,
  });
}

async function setCpuLimit(vmid, type = 'qemu', cpulimit) {
  const upid = await apiPost(`/nodes/${env.pve.node}/${type}/${vmid}/config`, {
    cpulimit,
  });
  if (upid) await waitForTask(upid);
}

module.exports = {
  apiGet,
  getPoolMembers,
  getPoolSummary,
  getNextAvailableVmid,
  createKvmInstance,
  createLxcInstance,
  getInstanceStatus,
  powerAction,
  resizeInstance,
  listSnapshots,
  createSnapshot,
  rollbackSnapshot,
  deleteSnapshot,
  deleteInstance,
  getRrdData,
  createVncProxy,
  setCpuLimit,
};
