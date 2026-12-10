const router = require('express').Router();
const Room = require('../models/Room');
const Allocation = require('../models/Allocation');
const wrap = require('../utils/wrap');
const safePattern = require('../utils/pattern');
const { requireLogin, requireWarden } = require('../middleware/auth');

router.use(requireLogin);

// GET /api/rooms?search=&block=&hostel=Boys|Girls
router.get('/', wrap(async (req, res) => {
  const filter = {};
  if (req.query.search) {
    const p = safePattern(req.query.search.trim());
    filter.$or = [{ roomNo: p }, { block: p }, { roomType: p }];
  }
  if (req.query.block) filter.block = req.query.block;
  if (['Boys', 'Girls'].includes(req.query.hostel)) filter.hostel = req.query.hostel;
  res.json(await Room.find(filter).sort({ roomNo: 1 }));
}));

router.post('/', requireWarden, wrap(async (req, res) => {
  const { roomNo, block, hostel, roomType, monthlyFee, totalBeds } = req.body;
  const room = await Room.create({
    roomNo, block, hostel, roomType, monthlyFee: Number(monthlyFee),
    totalBeds: Number(totalBeds), availableBeds: Number(totalBeds),
  });
  res.status(201).json(room);
}));

router.put('/:id', requireWarden, wrap(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) return res.status(404).json({ message: 'Room not found.' });
  const used = room.totalBeds - room.availableBeds;
  const { roomNo, block, hostel, roomType, monthlyFee, totalBeds } = req.body;
  if (hostel && hostel !== room.hostel && used > 0)
    return res.status(400).json({ message: 'Move the residents out before changing the hostel of this room.' });
  if (totalBeds !== undefined && Number(totalBeds) < used)
    return res.status(400).json({ message: 'Total beds cannot be less than the beds in use.' });
  if (roomNo !== undefined) room.roomNo = roomNo;
  if (block !== undefined) room.block = block;
  if (hostel !== undefined) room.hostel = hostel;
  if (roomType !== undefined) room.roomType = roomType;
  if (monthlyFee !== undefined) room.monthlyFee = Number(monthlyFee);
  if (totalBeds !== undefined) { room.totalBeds = Number(totalBeds); room.availableBeds = room.totalBeds - used; }
  await room.save();
  res.json(room);
}));

router.delete('/:id', requireWarden, wrap(async (req, res) => {
  if (await Allocation.exists({ room: req.params.id, active: true }))
    return res.status(400).json({ message: 'This room has residents. Vacate them first.' });
  await Room.findByIdAndDelete(req.params.id);
  res.json({ message: 'Room deleted.' });
}));
module.exports = router;
