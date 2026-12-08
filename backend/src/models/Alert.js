const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema(
  {
    vmid: { type: Number, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    metric: { type: String, default: 'cpu' },
    value: { type: Number, required: true },
    actionTaken: { type: String, required: true },
    resolved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Alert', alertSchema);
