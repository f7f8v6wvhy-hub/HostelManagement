require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

// Connect to MongoDB once and reuse the same connection.
// On Vercel the app stays warm between requests, so this avoids reconnecting every time.
let dbPromise = null;
function connectDB() {
  if (!dbPromise) {
    dbPromise = mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/hostel', {
      serverSelectionTimeoutMS: 8000, // fail fast with a clear error instead of hanging
    });
    dbPromise.catch(() => { dbPromise = null; }); // allow a retry on the next request
  }
  return dbPromise;
}

// Before every API call: make sure the settings exist and the database is connected.
app.use('/api', async (req, res, next) => {
  if (!process.env.JWT_SECRET) {
    console.error('Missing JWT_SECRET environment variable.');
    return res.status(500).json({ message: 'Server is not set up: JWT_SECRET is missing.' });
  }
  try {
    await connectDB();
    next();
  } catch (e) {
    console.error('MongoDB connection failed:', e.message);
    res.status(500).json({ message: 'Could not connect to the database.' });
  }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/users', require('./routes/users'));
app.use('/api/allocations', require('./routes/allocations'));
app.use('/api/fees', require('./routes/fees'));
app.use('/api/complaints', require('./routes/complaints'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found.' }));

// Used when running locally. On Vercel the files in public/ are served by Vercel itself.
app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 11000) return res.status(400).json({ message: 'That value already exists.' });
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors)[0].message });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id.' });
  res.status(500).json({ message: 'Something went wrong on the server.' });
});

// "node server.js" (npm start) runs this block. Vercel skips it and uses the exported app below.
if (require.main === module) {
  if (!process.env.JWT_SECRET) {
    console.error('Missing JWT_SECRET. Copy .env.example to .env and set it.');
    process.exit(1);
  }
  const PORT = process.env.PORT || 3000;
  connectDB()
    .then(() => app.listen(PORT, () => console.log('Hostel system running on http://localhost:' + PORT)))
    .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
}

module.exports = app;
