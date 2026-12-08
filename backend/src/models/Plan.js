const mongoose = require('mongoose');

const planSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    type: { type: String, enum: ['kvm', 'lxc'], required: true },
    cpu: { type: Number, required: true },
    ramMB: { type: Number, required: true },
    diskGB: { type: Number, required: true },
    pricePerHour: { type: Number, required: true },
    bandwidthLimitMBs: { type: Number, default: 10 },
    description: { type: String, default: '' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Plan', planSchema);
