const mongoose = require('mongoose');
const allocationSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  checkInDate: { type: Date, default: Date.now },
  checkOutDate: { type: Date },
  monthlyFee: { type: Number, required: true },
  active: { type: Boolean, default: true },
}, { timestamps: true });
module.exports = mongoose.model('Allocation', allocationSchema);
