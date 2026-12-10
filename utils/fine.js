const FEE_DUE_DAY = Number(process.env.FEE_DUE_DAY) || 10;
const FINE_PER_DAY = Number(process.env.FINE_PER_DAY) || 5;
const DAY = 24 * 60 * 60 * 1000;

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}
// Due date of the fee for a month (monthIndex 0-11): the 10th by default.
function dueDateFor(year, monthIndex) {
  return new Date(year, monthIndex, FEE_DUE_DAY);
}
// Whole days late. 0 if not late.
function daysLate(dueDate, endDate = new Date()) {
  const late = Math.round((startOfDay(endDate) - startOfDay(dueDate)) / DAY);
  return Math.max(0, late);
}
// Late fine = days late x fine per day.
function calculateFine(dueDate, paidDate) {
  return daysLate(dueDate, paidDate || new Date()) * FINE_PER_DAY;
}
module.exports = { FEE_DUE_DAY, FINE_PER_DAY, dueDateFor, daysLate, calculateFine };
