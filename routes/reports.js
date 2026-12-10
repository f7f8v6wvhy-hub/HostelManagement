const router = require('express').Router();
const User = require('../models/User');
const Room = require('../models/Room');
const Fee = require('../models/Fee');
const Complaint = require('../models/Complaint');
const wrap = require('../utils/wrap');
const { requireLogin, requireWarden } = require('../middleware/auth');
const { calculateFine } = require('../utils/fine');

router.get('/', requireLogin, requireWarden, wrap(async (req, res) => {
  const [boys, girls, rooms, fees, open] = await Promise.all([
    User.countDocuments({ role: 'student', gender: { $ne: 'Female' } }),
    User.countDocuments({ role: 'student', gender: 'Female' }),
    Room.find().lean(),
    Fee.find().lean(),
    Complaint.countDocuments({ status: { $ne: 'Resolved' } }),
  ]);
  const occupancy = {};
  ['Boys', 'Girls'].forEach((h) => {
    const l = rooms.filter((r) => r.hostel === h);
    occupancy[h] = { rooms: l.length, beds: l.reduce((s, r) => s + r.totalBeds, 0), free: l.reduce((s, r) => s + r.availableBeds, 0) };
  });
  const pending = fees.filter((f) => !f.paidDate);
  res.json({
    students: { total: boys + girls, boys, girls },
    occupancy,
    pendingFees: { count: pending.length, amount: pending.reduce((s, f) => s + f.amount, 0) },
    fines: {
      collected: fees.filter((f) => f.paidDate).reduce((s, f) => s + (f.lateFine || 0), 0),
      accruing: pending.reduce((s, f) => s + calculateFine(f.dueDate), 0),
    },
    openComplaints: open,
  });
}));
module.exports = router;
