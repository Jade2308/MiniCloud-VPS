const mongoose = require('mongoose');

const instanceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vmid: { type: Number, required: true, unique: true, index: true },
    type: { type: String, enum: ['qemu', 'lxc'], required: true },
    hostname: { type: String, required: true },
    ipAddress: { type: String, required: true },
    sshPort: { type: Number, required: true },
    webDomain: { type: String, required: true },
    osTemplate: { type: String, required: true },
    planSlug: { type: String, required: true },
    cpu: { type: Number, required: true },
    ramMB: { type: Number, required: true },
    diskGB: { type: Number, required: true },
    pricePerHour: { type: Number, required: true },
    bandwidthLimitMBs: { type: Number, default: 10 },
    ciUser: { type: String, default: 'ubuntu' },
    status: {
      type: String,
      enum: ['provisioning', 'running', 'stopped', 'suspended'],
      default: 'running',
    },
    throttled: { type: Boolean, default: false },
    lastBilledAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Instance', instanceSchema);
