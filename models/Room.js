const mongoose = require('mongoose');
const roomSchema = new mongoose.Schema({
  roomNo: { type: String, required: true, unique: true, trim: true },
  block: { type: String, required: true, trim: true },
  hostel: { type: String, enum: ['Boys', 'Girls'], required: true },
  roomType: { type: String, default: 'Double', trim: true },
  monthlyFee: { type: Number, required: true, min: 0 },
  totalBeds: { type: Number, required: true, min: 1 },
  availableBeds: { type: Number, required: true, min: 0 },
}, { timestamps: true });
module.exports = mongoose.model('Room', roomSchema);
