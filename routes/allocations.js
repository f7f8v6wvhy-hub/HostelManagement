const router = require('express').Router();
const Allocation = require('../models/Allocation');
const Room = require('../models/Room');
const User = require('../models/User');
const wrap = require('../utils/wrap');
const { requireLogin, requireWarden } = require('../middleware/auth');

router.use(requireLogin);

// POST /api/allocations/allot  { roomId, studentId }
router.post('/allot', requireWarden, wrap(async (req, res) => {
  const { roomId, studentId } = req.body;
  const student = await User.findOne({ _id: studentId, role: 'student' });
  if (!student) return res.status(404).json({ message: 'Student not found.' });
  const room = await Room.findById(roomId);
  if (!room) return res.status(404).json({ message: 'Room not found.' });

  // Boys and girls are kept in separate hostels.
  const hostel = student.gender === 'Female' ? 'Girls' : 'Boys';
  if (room.hostel !== hostel)
    return res.status(400).json({ message: `Room ${room.roomNo} is in the ${room.hostel} hostel. This student belongs to the ${hostel} hostel.` });

  if (await Allocation.exists({ student: studentId, active: true }))
    return res.status(400).json({ message: 'This student already has a room.' });

  // Take one bed only if one is free, in a single step.
  const taken = await Room.findOneAndUpdate(
    { _id: roomId, availableBeds: { $gt: 0 } },
    { $inc: { availableBeds: -1 } },
    { new: true }
  );
  if (!taken) return res.status(400).json({ message: 'No beds available. Choose another room.' });
  try {
    const allocation = await Allocation.create({ student: studentId, room: roomId, checkInDate: new Date(), monthlyFee: taken.monthlyFee, active: true });
    res.status(201).json(allocation);
  } catch (e) {
    await Room.updateOne({ _id: roomId }, { $inc: { availableBeds: 1 } }); // give the bed back
    throw e;
  }
}));

// POST /api/allocations/vacate  { studentId }
router.post('/vacate', requireWarden, wrap(async (req, res) => {
  const allocation = await Allocation.findOneAndUpdate(
    { student: req.body.studentId, active: true },
    { active: false, checkOutDate: new Date() },
    { new: true }
  );
  if (!allocation) return res.status(400).json({ message: 'This student has no room.' });
  await Room.updateOne({ _id: allocation.room }, { $inc: { availableBeds: 1 } });
  res.json({ message: 'Room vacated.', allocation });
}));

// Allotment history (warden)
router.get('/', requireWarden, wrap(async (req, res) => {
  res.json(await Allocation.find().populate('student', 'name').populate('room', 'roomNo hostel').sort({ checkInDate: -1 }));
}));

// A student's own current room
router.get('/my', wrap(async (req, res) => {
  const a = await Allocation.findOne({ student: req.user.id, active: true }).populate('room');
  res.json(a || null);
}));
module.exports = router;
