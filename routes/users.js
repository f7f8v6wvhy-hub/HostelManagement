const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Allocation = require('../models/Allocation');
const Room = require('../models/Room');
const Fee = require('../models/Fee');
const Complaint = require('../models/Complaint');
const wrap = require('../utils/wrap');
const safePattern = require('../utils/pattern');
const { requireLogin, requireWarden } = require('../middleware/auth');

router.use(requireLogin, requireWarden);

// GET /api/users/students?search=&hostel=Boys|Girls
router.get('/students', wrap(async (req, res) => {
  const filter = { role: 'student' };
  if (req.query.search) filter.name = safePattern(req.query.search.trim());
  if (req.query.hostel === 'Boys') filter.gender = 'Male';
  if (req.query.hostel === 'Girls') filter.gender = 'Female';
  const students = await User.find(filter).select('-password').sort({ name: 1 }).lean();
  const active = await Allocation.find({ active: true }).populate('room', 'roomNo hostel').lean();
  const byStudent = {};
  active.forEach((a) => { byStudent[String(a.student)] = a.room; });
  res.json(students.map((s) => ({ ...s, hostel: s.gender === 'Female' ? 'Girls' : 'Boys', room: byStudent[String(s._id)] || null })));
}));

router.post('/students', wrap(async (req, res) => {
  const { name, email, password, gender, course, year, phone } = req.body;
  if (!['Male', 'Female'].includes(gender)) return res.status(400).json({ message: 'Choose Male or Female.' });
  if (!name || !email) return res.status(400).json({ message: 'Name and e-mail are required.' });
  const hash = await bcrypt.hash(password || 'student123', 10);
  const user = await User.create({ name, email, password: hash, role: 'student', gender, course, year: Number(year) || 1, phone });
  const { password: _p, ...safe } = user.toObject();
  res.status(201).json(safe);
}));

router.delete('/students/:id', wrap(async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: 'student' });
  if (!student) return res.status(404).json({ message: 'Student not found.' });
  const active = await Allocation.findOne({ student: student._id, active: true });
  if (active) {
    active.active = false; active.checkOutDate = new Date(); await active.save();
    await Room.updateOne({ _id: active.room }, { $inc: { availableBeds: 1 } });
  }
  await Fee.deleteMany({ student: student._id });
  await Complaint.deleteMany({ student: student._id });
  await student.deleteOne();
  res.json({ message: 'Student removed.' });
}));
module.exports = router;
