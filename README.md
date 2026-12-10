# RGIT Hostel Management System

Web-based hostel system for Rajiv Gandhi Institute of Technology, Bengaluru.
Node.js + Express + MongoDB (Mongoose) backend with a browser frontend (HTML, CSS, JavaScript).

## Features
- Warden and student logins (e-mail + password, bcrypt hashes, JWT tokens that expire in 8 hours)
- **Separate Boys and Girls hostels**: every room belongs to one hostel, every student has a gender, and a student can only be allotted a room in their own hostel
- Rooms: add, update, delete, search, filter by hostel
- Students: add, remove, allot room, vacate room (available beds update automatically and atomically)
- Monthly fees due on the 10th, automatic late fine of Rs 5 per day, due-soon reminder for students
- Complaints raised by students, status updated by the warden
- Reports for the warden: residents, beds free per hostel, pending fees, fines, open complaints

## Run it
1. Install Node.js 18+ and MongoDB (local) or create a free MongoDB Atlas cluster.
2. `npm install`
3. Copy `.env.example` to `.env` and set `MONGO_URI` and `JWT_SECRET`.
4. `npm run seed` (loads demo rooms, students and fees)
5. `npm start`, then open http://localhost:3000

Demo logins:
- Warden: `saquib@hostel.com` / `admin1234`
- Students: `student1@hostel.com` to `student12@hostel.com` / `student123`

## Project layout
```
server.js            Express app and MongoDB connection
seed.js              Demo data
models/              User, Room, Allocation, Fee, Complaint
routes/              auth, rooms, users, allocations, fees, complaints, reports
middleware/auth.js   Login check and warden-only check
utils/fine.js        Fee due day and late fine rules
public/              Frontend (index.html, style.css, app.js)
```

## API
| Route | Method | Who | Purpose |
|---|---|---|---|
| /api/auth/login | POST | all | Log in, returns token |
| /api/rooms | GET | login | List rooms (`search`, `block`, `hostel`) |
| /api/rooms, /api/rooms/:id | POST, PUT, DELETE | warden | Manage rooms |
| /api/users/students | GET, POST | warden | List and add students |
| /api/users/students/:id | DELETE | warden | Remove a student |
| /api/allocations/allot | POST | warden | Allot a room (hostel must match gender) |
| /api/allocations/vacate | POST | warden | Vacate a room |
| /api/allocations/my | GET | login | Student's current room |
| /api/fees/generate | POST | warden | Generate fees for a month |
| /api/fees, /api/fees/my | GET | warden, login | List fees with fines |
| /api/fees/pay | POST | warden | Record payment and save late fine |
| /api/complaints | GET, POST | login | List and raise complaints |
| /api/complaints/:id/status | PATCH | warden | Update status |
| /api/reports | GET | warden | Totals and occupancy |

Settings `FEE_DUE_DAY` and `FINE_PER_DAY` in `.env` change the fee rules without editing code.
