# CivicPin — Project Context & Handoff Summary

This file summarizes the **CivicPin** project, architecture, design decisions, and current state so anyone (or a new chat session) can continue working on it seamlessly.

---

## 1. Project Overview

**CivicPin** is a MERN-stack platform for reporting local civic issues (potholes, overflowing garbage, broken streetlights, water leaks, drainage, traffic signals) with photos and location. Citizens upvote issues to prioritize them, while municipal admins track, comment on, and resolve them via an admin dashboard.

- **Repository**: `https://github.com/lingesh1196/Civic_Pin`
- **Main Branch**: `main` (all major features merged via PRs #1, #2, #3)
- **Working Branch**: `arena/6ec5a780-civic-pin`

---

## 2. Tech Stack

- **Frontend (`client/`)**: React 18, Vite 6, Tailwind CSS v4, React Router v6, Leaflet (OpenStreetMap/CARTO free tiles — no API key required), Lucide Icons.
- **Backend (`server/`)**: Node.js, Express 4, Mongoose 8 (MongoDB), JWT (`jsonwebtoken`), `bcryptjs`, `multer` (image uploads).
- **Database**: MongoDB (via `MONGODB_URI` or `docker-compose.yml` with `mongo:7`), with an automatic persistent local JSON fallback (`server/data/db.json`) when MongoDB is not running.

---

## 3. Repository Structure

```text
Civic_Pin/
├── README.md                  # Setup & usage documentation
├── PROJECT_CONTEXT.md         # This handoff summary
├── docker-compose.yml         # Local MongoDB 7 container setup
├── package.json               # Root helper scripts
├── server/
│   ├── server.js              # Express entry point (port 5000, root status route + /api/*)
│   ├── config/db.js           # MongoDB connection with graceful local JSON fallback
│   ├── models/
│   │   ├── User.js            # Mongoose User schema (citizen / admin)
│   │   └── Issue.js           # Mongoose Issue schema (location, photoUrl, upvotes, comments, statusHistory)
│   ├── data/
│   │   ├── store.js           # Unified data access layer (MongoDB or server/data/db.json)
│   │   └── seed.js            # Initial demo accounts & 6 realistic civic issues
│   ├── scripts/seed.js        # Standalone MongoDB seed script (`npm --prefix server run seed`)
│   ├── middleware/
│   │   ├── auth.js            # JWT sign/verify + requireAuth / requireAdmin
│   │   └── upload.js          # Multer image upload middleware (max 5MB)
│   ├── routes/
│   │   ├── auth.js            # /api/auth (register, login, me)
│   │   ├── issues.js          # /api/issues (CRUD, upvote, comments, admin status update)
│   │   └── stats.js           # /api/stats (counts, resolution rate, category breakdown)
│   └── uploads/               # Uploaded photos + 4 seeded street photos (seed-*.jpg)
└── client/
    ├── vite.config.js         # Proxies /api and /uploads to 127.0.0.1:5000
    └── src/
        ├── api/client.js      # Fetch wrapper with JWT header & `cache: 'no-store'`
        ├── context/AuthContext.jsx
        ├── components/
        │   ├── Navbar.jsx
        │   ├── StatusBadge.jsx
        │   ├── IssueCard.jsx
        │   ├── IssueMap.jsx
        │   ├── ReportModal.jsx
        │   └── IssueDetailModal.jsx
        └── pages/
            ├── HomePage.jsx       # Hairline-divided report list, filters, live upvote sorting, optional map toggle
            ├── AdminDashboard.jsx # Zero-horizontal-scroll queue, photo thumbnails, View/Comments modal, Update modal
            └── AuthPage.jsx       # Dedicated User/Citizen Login & Admin Login tabs + one-click demo sign-in
```

---

## 4. Current Design & UX Decisions

- **Aesthetic**: Understated, handcrafted neighborhood bulletin style (warm cotton-paper background `#FCFAF7`, forest-charcoal ink `#1C211E`, burnt rust accent `#B84A27`, **Newsreader** serif + **Source Sans 3** sans).
- **Map**: Optional (**Show map / Hide map** toggle on the feed, hidden by default for a clean, uncluttered list). Uses free Leaflet + OpenStreetMap/CARTO tiles (no paid API key).
- **Admin Dashboard (`/admin`)**:
  - Responsive flex rows (no horizontal scrollbar).
  - Shows photo thumbnails & comment counts directly in the queue.
  - Clicking a row or **View** opens `IssueDetailModal` with full photo + live comments (admin replies are badged **Official**).
  - **Update** opens a modal with photo preview to change status (`Open` / `In Progress` / `Resolved` / `Rejected`), priority, department, and official resolution note.
- **Live Updates**: `apiRequest` uses `cache: 'no-store'`, and upvoting immediately re-sorts the feed when sorted by **Most upvoted**.

---

## 5. Demo Credentials

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Citizen** | Arjun Karthik | `citizen@civicpin.org` | `citizen123` |
| **Admin** | Priya Ramanathan | `admin@civicpin.org` | `admin123` |

---

## 6. How to Run Locally

```bash
# 1. Install all dependencies
npm run install:all

# 2. (Optional) Start MongoDB via Docker & seed it
docker compose up -d
cp server/.env.example server/.env
npm --prefix server run seed

# 3. Start backend (port 5000) and frontend (port 5173)
npm run dev:server
npm run dev:client
```
