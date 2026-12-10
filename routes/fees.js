const router = require('express').Router();
const Fee = require('../models/Fee');
const Allocation = require('../models/Allocation');
const wrap = require('../utils/wrap');
const { requireLogin, requireWarden } = require('../middleware/auth');
const { dueDateFor, calculateFine, daysLate } = require('../utils/fine');

router.use(requireLogin);

// Adds status, the fine so far and the due-soon reminder to a fee record.
function describe(f) {
  const o = f.toObject ? f.toObject() : f;
  const fine = o.paidDate ? o.lateFine : calculateFine(o.dueDate);
  const left = Math.ceil((new Date(o.dueDate) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  return { ...o, status: o.paidDate ? 'Paid' : (daysLate(o.dueDate) > 0 ? 'Overdue' : 'Due'), fine, dueSoon: !o.paidDate && left >= 0 && left <= 2 };
}

// POST /api/fees/generate  { month: "2026-09" }  -> one fee per student who has a room
router.post('/generate', requireWarden, wrap(async (req, res) => {
  const now = new Date();
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.body.month || '') ? req.body.month : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [y, m] = month.split('-').map(Number);
  const dueDate = dueDateFor(y, m - 1);
  let created = 0;
  for (const a of await Allocation.find({ active: true })) {
    const r = await Fee.updateOne({ student: a.student, month }, { $setOnInsert: { amount: a.monthlyFee, dueDate } }, { upsert: true });
    if (r.upsertedCount) created++;
  }
  res.json({ message: `${created} fee(s) generated for ${month}.`, created });
}));

router.get('/', requireWarden, wrap(async (req, res) => {
  const fees = await Fee.find().populate('student', 'name gender').sort({ month: -1, createdAt: -1 });
  res.json(fees.map(describe));
}));

router.get('/my', wrap(async (req, res) => {
  const fees = await Fee.find({ student: req.user.id }).sort({ month: -1 });
  res.json(fees.map(describe));
}));

// POST /api/fees/pay  { feeId }
router.post('/pay', requireWarden, wrap(async (req, res) => {
  const fee = await Fee.findById(req.body.feeId);
  if (!fee) return res.status(404).json({ message: 'Record not found.' });
  if (fee.paidDate) return res.status(400).json({ message: 'This fee was already paid.' });
  fee.paidDate = new Date();
  fee.lateFine = calculateFine(fee.dueDate, fee.paidDate);
  await fee.save();
  res.json({ message: fee.lateFine ? `Paid. Late fine to collect: Rs ${fee.lateFine}` : 'Paid on time. No fine.', fee });
}));
module.exports = router;
