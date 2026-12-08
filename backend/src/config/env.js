const dotenv = require('dotenv');
dotenv.config();

const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'production',
  corsOrigin: process.env.CORS_ORIGIN || '*',

  pve: {
    host: process.env.PVE_HOST || '192.168.1.200',
    port: Number(process.env.PVE_PORT || 8006),
    node: process.env.PVE_NODE || 'minipc1',
    tokenId: process.env.PVE_TOKEN_ID || '',
    tokenSecret: process.env.PVE_TOKEN_SECRET || '',
    pool: process.env.PVE_POOL || 'vps-project-pool',
    storage: process.env.PVE_STORAGE || 'local-lvm',
    lxcTemplate: process.env.PVE_LXC_TEMPLATE || 'local:vztmpl/ubuntu-24.04-standard_24.04-2_amd64.tar.zst',
    vnet: process.env.PVE_VNET || 'vpsnet',
    fwGroup: process.env.PVE_FW_GROUP || 'vps-isolated',
  },

  budget: {
    ramLimitMB: Number(process.env.VPS_RAM_BUDGET_MB || 6144),
    subnetPrefix: process.env.VPS_SUBNET_PREFIX || '10.10.10',
    gateway: process.env.VPS_GATEWAY || '10.10.10.1',
    domain: process.env.VPS_DOMAIN || 'vps.nguyenvinhsanh.tech',
    vmidMin: Number(process.env.VMID_MIN || 200),
    vmidMax: Number(process.env.VMID_MAX || 249),
  },

  mongodbUri: process.env.MONGODB_URI || '',
  firebaseServiceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '',
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',

  jobs: {
    meteringCron: process.env.METERING_CRON || '*/5 * * * *',
    resourceGuardCron: process.env.RESOURCE_GUARD_CRON || '* * * * *',
    cpuThreshold: Number(process.env.CPU_ABUSE_THRESHOLD || 0.9),
    cpuAbuseMinutes: Number(process.env.CPU_ABUSE_MINUTES || 10),
    cpuThrottleLimit: Number(process.env.CPU_THROTTLE_LIMIT || 0.5),
  },
};

module.exports = env;
