const express = require('express');
const Plan = require('../models/Plan');
const { isDbConnected } = require('../config/db');
const { DEFAULT_PLANS, OS_TEMPLATES } = require('../seed/defaultPlans');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    let plans = DEFAULT_PLANS;
    if (isDbConnected()) {
      const dbPlans = await Plan.find({ active: true }).sort({ pricePerHour: 1 });
      if (dbPlans.length > 0) plans = dbPlans;
    }
    res.json({ plans, osTemplates: OS_TEMPLATES });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
