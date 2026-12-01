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

- **Frontend (`client/`)**: plain HTML5, one hand-written stylesheet (`client/app.css`), native browser ES modules, Leaflet (OpenStreetMap/CARTO free tiles — no API key required), inline SVG icons. **No Vite, no Tailwind, no React, no bundler, no build step.**
- **Backend (`server/`)**: Node.js, Express 4, Mongoose 8 (MongoDB), JWT (`jsonwebtoken`), `bcryptjs`, `multer` (image uploads). Express also serves the static client, so there is a single port.
- **Database**: MongoDB (via `MONGODB_URI` or `docker-compose.yml` with `mongo:7`), with an automatic persistent local JSON fallback (`server/data/db.json`) when MongoDB is not running.

---

## 3. Repository Structure

```text
Civic_Pin/
├── README.md                  # Setup & usage documentation
├── PROJECT_CONTEXT.md         # This handoff summary
├── .vscode/                   # launch.json (F5), tasks.json, settings, extensions
├── docker-compose.yml         # Local MongoDB 7 container setup
├── package.json               # Single app: scripts + server dependencies
├── vercel.json                # Serverless deployment config
├── api/index.js               # Vercel adapter wrapping the Express app
├── server/
│   ├── server.js              # Express entry (port 5000): /api/*, /uploads, and the static client
│   ├── config/db.js           # MongoDB connection with graceful local JSON fallback
│   ├── models/
│   │   ├── User.js            # Mongoose User schema (citizen / admin)
│   │   └── Issue.js           # Mongoose Issue schema (location, photoUrl, upvotes, comments, statusHistory)
│   ├── data/
│   │   ├── store.js           # Unified data access layer (MongoDB or server/data/db.json)
│   │   └── seed.js            # Initial demo accounts & 6 realistic civic issues
│   ├── scripts/seed.js        # Standalone MongoDB seed script (`npm run seed`)
│   ├── middleware/
│   │   ├── auth.js            # JWT sign/verify + requireAuth / requireAdmin
│   │   └── upload.js          # Multer image upload middleware (3MB)
│   ├── routes/
│   │   ├── auth.js            # /api/auth (register, login, me)
│   │   ├── issues.js          # /api/issues (CRUD, upvote, comments, admin status update)
│   │   └── stats.js           # /api/stats (counts, resolution rate, category breakdown)
│   └── uploads/               # Seeded street photos
└── client/                    # served statically — nothing is compiled
    ├── index.html             # Leaflet from CDN + /src/app.js as a native module
    ├── app.css                # the entire stylesheet (design tokens + semantic classes)
    ├── src/
    │   ├── app.js             # hash router + app shell (navbar/footer)
    │   ├── api.js             # Fetch wrapper with JWT header & `cache: 'no-store'`
    │   ├── session.js         # Auth state, login/register/logout, pub/sub
    │   ├── dom.js             # html`` tagged-template helper + inline SVG icon set
    │   ├── format.js          # Badges, ticket ids, relative time, category list
    │   ├── map.js             # Leaflet helpers (feed pins, pin picker)
    │   ├── components/
    │   │   ├── navbar.js
    │   │   └── ui.js          # modal shell, spinner
    │   └── pages/
    │       ├── home.js        # Feed: filters, live upvote sorting, optional map
    │       ├── admin.js       # Dispatch queue, update modal, delete
    │       ├── auth.js        # Citizen/Admin tabs + one-click demo sign-in
    │       ├── report-modal.js
    │       └── issue-detail.js
    ├── motion_graphics.html, database_motion.html   # served by the /motion and /database routes
    ├── *-presentation.html, presentation.html       # standalone decks
    └── uploads/               # Seeded sample photos
```

---

## 4. Current Design & UX Decisions

- **Aesthetic**: Understated, handcrafted neighborhood bulletin style (warm cotton-paper background `#FCFAF7`, forest-charcoal ink `#1C211E`, burnt rust accent `#B84A27`, **Newsreader** serif + **Source Sans 3** sans).
- **Map**: Optional (**Show map / Hide map** toggle on the feed, hidden by default for a clean, uncluttered list). Uses free Leaflet + OpenStreetMap/CARTO tiles (no paid API key).
- **No build tooling**: components are plain ES modules that build markup with a `html` tagged-template helper in `client/src/dom.js` (values are HTML-escaped; nested fragments stay trusted). Styles are one hand-written stylesheet using CSS custom properties.
- **Single port**: Express serves both the API and the client on port 5000; hash routing (`#/admin`) removes the need for any server rewrite rules.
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
# 1. Install dependencies (single package — no client install)
npm install

# 2. (Optional) Start MongoDB via Docker & seed it
docker compose up -d
cp server/.env.example server/.env
npm run seed

# 3. Run — one command, one port
npm start            # http://localhost:5000
```

In VS Code, press **F5** (config **CivicPin — run app**) to launch with the debugger and
open the browser automatically. There is no dev server to start alongside it and no build
watcher to run: edit a file in `client/` and refresh.

## 7. Working on the Client

- `client/index.html` loads `/src/app.js` as a native module. No transpiling.
- Add a page: create `client/src/pages/foo.js` exporting a render function, then map a hash route to it in `client/src/app.js`.
- Add a style: write plain CSS in `client/app.css` using the existing custom properties (`--paper`, `--ink`, `--rust`, …).
- Anything in `client/` is served at the matching URL path, so new HTML decks can just be dropped in.

---

