const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    instanceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Instance', default: null },
    amount: { type: Number, required: true },
    type: { type: String, enum: ['deposit', 'charge', 'refund'], required: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Transaction', transactionSchema);
