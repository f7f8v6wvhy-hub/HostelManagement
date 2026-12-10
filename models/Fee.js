const mongoose = require('mongoose');
const feeSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  month: { type: String, required: true }, // e.g. 2026-09
  amount: { type: Number, required: true, min: 0 },
  dueDate: { type: Date, required: true },
  paidDate: { type: Date },
  lateFine: { type: Number, default: 0 },
}, { timestamps: true });
feeSchema.index({ student: 1, month: 1 }, { unique: true });
module.exports = mongoose.model('Fee', feeSchema);
