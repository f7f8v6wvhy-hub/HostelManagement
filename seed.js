// Fills the database with demo data: npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Room = require('./models/Room');
const Allocation = require('./models/Allocation');
const Fee = require('./models/Fee');
const Complaint = require('./models/Complaint');
const { dueDateFor } = require('./utils/fine');

const people = [
  ['Aarav Rao', 'Male', 'CSE'], ['Meera Nair', 'Female', 'ECE'], ['Imran Khan', 'Male', 'ISE'], ['Sana Shaikh', 'Female', 'MECH'],
  ['Rohit Gowda', 'Male', 'CSE'], ['Divya Hegde', 'Female', 'ECE'], ['Arjun Pai', 'Male', 'ISE'], ['Fatima Begum', 'Female', 'MECH'],
  ['Kiran Reddy', 'Male', 'CSE'], ['Neha Joshi', 'Female', 'ECE'], ['Zaid Ahmed', 'Male', 'ISE'], ['Pooja Shetty', 'Female', 'MECH'],
];

(async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/hostel');
  await Promise.all([User, Room, Allocation, Fee, Complaint].map((m) => m.deleteMany({})));

  await User.create({ name: 'Warden', email: 'saquib@hostel.com', password: await bcrypt.hash('admin1234', 10), role: 'warden' });

  const rooms = [];
  for (const [block, hostel] of [['A', 'Boys'], ['B', 'Girls']]) {
    for (let i = 1; i <= 12; i++) {
      const beds = i % 3 === 0 ? 3 : 2;
      rooms.push({ roomNo: block + String(i).padStart(2, '0'), block, hostel, roomType: beds === 3 ? 'Triple' : 'Double', monthlyFee: 45000, totalBeds: beds, availableBeds: beds });
    }
  }
  const roomDocs = await Room.insertMany(rooms);

  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const hash = await bcrypt.hash('student123', 10);
  const next = { Boys: 0, Girls: 0 };
  for (let i = 0; i < people.length; i++) {
    const [name, gender, course] = people[i];
    const s = await User.create({ name, email: `student${i + 1}@hostel.com`, password: hash, role: 'student', gender, course, year: 1 + (i % 4) });
    const hostel = gender === 'Female' ? 'Girls' : 'Boys';
    const room = roomDocs.filter((r) => r.hostel === hostel)[next[hostel]++];
    await Allocation.create({ student: s._id, room: room._id, monthlyFee: room.monthlyFee });
    await Room.updateOne({ _id: room._id }, { $inc: { availableBeds: -1 } });
    const fee = { student: s._id, month, amount: room.monthlyFee, dueDate: dueDateFor(now.getFullYear(), now.getMonth()) };
    if (i % 3 !== 0) { fee.paidDate = new Date(); fee.lateFine = 0; }
    await Fee.create(fee);
    if (i === 0) await Complaint.create({ student: s._id, room: room._id, title: 'Tube light flickering in room', description: 'Needs a new tube light.' });
  }
  console.log('Seeded. Warden: saquib@hostel.com / admin1234. Students: student1@hostel.com ... student12@hostel.com / student123');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
