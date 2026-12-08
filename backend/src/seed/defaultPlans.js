const Plan = require('../models/Plan');
const { isDbConnected } = require('../config/db');

const DEFAULT_PLANS = [
  {
    slug: 'nano',
    name: 'Nano (LXC)',
    type: 'lxc',
    cpu: 1,
    ramMB: 512,
    diskGB: 5,
    pricePerHour: 200,
    bandwidthLimitMBs: 10,
    description: 'LXC Container sieu nhe, khoi tao ~3 giay, phu hop microservice/web tinh.',
  },
  {
    slug: 'basic',
    name: 'Basic (KVM)',
    type: 'kvm',
    cpu: 1,
    ramMB: 1024,
    diskGB: 10,
    pricePerHour: 500,
    bandwidthLimitMBs: 15,
    description: 'KVM Cloud-Init doc lap kernel, chay tot Ubuntu/Debian + Docker nhe.',
  },
  {
    slug: 'standard',
    name: 'Standard (KVM)',
    type: 'kvm',
    cpu: 2,
    ramMB: 2048,
    diskGB: 20,
    pricePerHour: 1000,
    bandwidthLimitMBs: 25,
    description: '2 vCPU, 2GB RAM, phu hop ung dung Node.js/DB hoac demo Elastic Scaling.',
  },
];

const OS_TEMPLATES = [
  {
    id: 'ubuntu-2204',
    name: 'Ubuntu 22.04 LTS (Cloud-Init)',
    type: 'kvm',
    templateVmid: 9000,
    defaultUser: 'ubuntu',
  },
  {
    id: 'debian-12',
    name: 'Debian 12 Bookworm (Cloud-Init)',
    type: 'kvm',
    templateVmid: 9001,
    defaultUser: 'debian',
  },
  {
    id: 'ubuntu-2404-lxc',
    name: 'Ubuntu 24.04 LTS (LXC Container)',
    type: 'lxc',
    templateVmid: null,
    defaultUser: 'root',
  },
];

async function seedPlans() {
  if (!isDbConnected()) return;
  for (const plan of DEFAULT_PLANS) {
    await Plan.updateOne({ slug: plan.slug }, { $setOnInsert: plan }, { upsert: true });
  }
}

module.exports = { DEFAULT_PLANS, OS_TEMPLATES, seedPlans };
