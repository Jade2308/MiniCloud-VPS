const express = require('express');
const { requireAuth } = require('../middleware/auth');
const Transaction = require('../models/Transaction');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      email: req.user.email,
      displayName: req.user.displayName,
      balance: req.user.balance,
      role: req.user.role,
    },
  });
});

router.post('/deposit', async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
      return res.status(400).json({ error: 'Invalid deposit amount (1 - 10,000,000 VND)' });
    }
    req.user.balance += Math.round(amount);
    await req.user.save();

    const tx = await Transaction.create({
      userId: req.user._id,
      amount: Math.round(amount),
      type: 'deposit',
      description: 'Nap tien gia lap vao vi Cloud VPS',
    });
    res.json({ balance: req.user.balance, transaction: tx });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/transactions', async (req, res) => {
  try {
    const transactions = await Transaction.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ transactions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
