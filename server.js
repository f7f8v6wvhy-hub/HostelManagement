require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');

if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET. Copy .env.example to .env and set it.');
  process.exit(1);
}

const app = express();
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/users', require('./routes/users'));
app.use('/api/allocations', require('./routes/allocations'));
app.use('/api/fees', require('./routes/fees'));
app.use('/api/complaints', require('./routes/complaints'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found.' }));

app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 11000) return res.status(400).json({ message: 'That value already exists.' });
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors)[0].message });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id.' });
  res.status(500).json({ message: 'Something went wrong on the server.' });
});

const PORT = process.env.PORT || 3000;
mongoose
  .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/hostel')
  .then(() => app.listen(PORT, () => console.log('Hostel system running on http://localhost:' + PORT)))
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
