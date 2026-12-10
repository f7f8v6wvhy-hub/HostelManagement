const router = require('express').Router();
const Complaint = require('../models/Complaint');
const Allocation = require('../models/Allocation');
const wrap = require('../utils/wrap');
const { requireLogin, requireWarden } = require('../middleware/auth');

router.use(requireLogin);

router.post('/', wrap(async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ message: 'Only students can raise complaints.' });
  const a = await Allocation.findOne({ student: req.user.id, active: true });
  const c = await Complaint.create({ student: req.user.id, room: a ? a.room : undefined, title: req.body.title, description: req.body.description });
  res.status(201).json(c);
}));

router.get('/', wrap(async (req, res) => {
  const filter = req.user.role === 'warden' ? {} : { student: req.user.id };
  res.json(await Complaint.find(filter).populate('student', 'name').populate('room', 'roomNo').sort({ createdAt: -1 }));
}));

router.patch('/:id/status', requireWarden, wrap(async (req, res) => {
  const c = await Complaint.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
  if (!c) return res.status(404).json({ message: 'Complaint not found.' });
  res.json(c);
}));
module.exports = router;
