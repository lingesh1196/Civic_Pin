# CivicPin

**CivicPin** is a platform for reporting local civic issues like potholes, garbage, and broken streetlights with photos and location. Citizens upvote issues for priority, while admins track and resolve them via a dashboard — bridging the gap between communities and authorities for faster, transparent civic action.

## No build step

The client is **plain HTML, hand-written CSS, and native browser JavaScript modules**.
There is **no Vite, no Tailwind, no bundler, and no `npm run build`** — the browser loads
`client/src/*.js` directly and Express serves those files as-is. Edit a file, refresh the
page, see the change.

That means the whole project runs from VS Code with one command and one port.

## Features

- **Report Civic Issues**: title, category, severity, description, photo upload (Multer), and an exact map pin (Leaflet).
- **Community Upvoting & Discussion**: upvote issues to surface priorities and post updates/comments.
- **Interactive Map & List Views**: a searchable, filterable feed with an optional live, colour-coded pin map.
- **Admin Operations Dashboard**: KPIs, category breakdown, a triage queue sorted by upvotes, status changes (`Open` → `In Progress` → `Resolved` / `Rejected`), department assignment, and official resolution notes.
- **Transparent Status Timeline**: every status transition and official note is logged on the issue's timeline.
- **MongoDB + Zero-Config Fallback**: connects to MongoDB when `MONGODB_URI` is set, and otherwise falls back to a persistent local JSON store (`server/data/db.json`).

## Tech Stack

- **Frontend**: plain HTML5, hand-written CSS (one stylesheet, custom properties), native ES modules, Leaflet, inline SVG icons. No framework, no compiler.
- **Backend**: Node.js, Express, Mongoose (MongoDB), JWT auth, bcryptjs, Multer.

## Getting Started (VS Code)

1. Open the folder in VS Code.
2. Install dependencies once:

   ```bash
   npm install
   ```

3. Press **F5** (or pick **CivicPin — run app** in the Run and Debug panel) and open
   <http://localhost:5000>.

   From a terminal instead:

   ```bash
   npm start     # http://localhost:5000
   npm run dev   # same, with Node's --watch auto-restart
   ```

The client and the API are served from the **same** port, so there is no proxy, no CORS
setup, and no second dev server to manage.

### Included VS Code configuration

| File | What it gives you |
| :--- | :--- |
| `.vscode/launch.json` | **CivicPin — run app** (F5, opens the browser for you), a `--watch` variant, and a MongoDB seed config |
| `.vscode/tasks.json` | *Install dependencies*, *Start CivicPin*, *Seed MongoDB*, *MongoDB (docker compose up)* |
| `.vscode/settings.json` | Editor defaults; hides `node_modules` and the generated `db.json` from search |
| `.vscode/extensions.json` | Recommends ESLint/Prettier and marks the Tailwind extension as unwanted |

## Database Setup (MongoDB)

CivicPin uses **MongoDB + Mongoose** (`server/models/User.js`, `server/models/Issue.js`).

### Option 1: Docker (local MongoDB)

```bash
docker compose up -d
cp server/.env.example server/.env
npm run seed
```

### Option 2: MongoDB Atlas (free cloud)

1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) and copy the connection string.
2. Create `server/.env` from `server/.env.example` and set:

   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/civicpin
   JWT_SECRET=your_secret_key
   ```

3. Run `npm run seed` to populate demo accounts and sample issues — or just start the server, which auto-seeds on first run.

> If `MONGODB_URI` is not set or MongoDB is unreachable, the server automatically falls back
> to a persistent local JSON store (`server/data/db.json`), so the app runs out of the box.

### Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Citizen** | `citizen@civicpin.org` | `citizen123` |
| **Admin** | `admin@civicpin.org` | `admin123` |

The sign-in page also has a one-click demo button for each role.

## Project Structure

```text
Civic_Pin/
├── .vscode/                  # F5 run configs, tasks, recommended extensions
├── package.json              # One app: scripts + server dependencies
├── docker-compose.yml        # mongodb:7 on 27017
├── vercel.json               # Serverless deployment config
├── api/index.js              # Vercel adapter that wraps the Express app
├── server/
│   ├── server.js             # Express entry — serves /api/* AND the static client
│   ├── config/db.js          # Mongoose connect with graceful JSON fallback
│   ├── data/store.js         # Dual-mode data layer (MongoDB or db.json)
│   ├── data/seed.js          # Demo accounts + sample issues
│   ├── models/               # User, Issue schemas
│   ├── middleware/           # JWT auth, Multer upload
│   └── routes/               # auth, issues, stats
└── client/                   # served statically — nothing is compiled
    ├── index.html            # loads Leaflet from CDN + /src/app.js as a module
    ├── app.css               # the entire stylesheet
    ├── src/
    │   ├── app.js            # hash router + app shell
    │   ├── api.js            # fetch wrapper (JWT header)
    │   ├── session.js        # auth state + pub/sub
    │   ├── dom.js            # tagged-template HTML helper + inline SVG icons
    │   ├── format.js         # badges, ticket ids, relative time
    │   ├── map.js            # Leaflet helpers
    │   ├── components/       # navbar, modal shell
    │   └── pages/            # home, admin, auth, report modal, issue detail
    ├── *.html                # presentation decks served alongside the app
    └── uploads/              # seeded sample photos
```

## Routes

| URL | Page |
| :--- | :--- |
| `/#/` | Public report feed |
| `/#/admin` | Admin dispatch queue (admin accounts only) |
| `/#/auth` | Citizen / admin sign in |
| `/#/motion`, `/#/database` | Presentation decks |

Hash routing (`#/admin`) is deliberate: it needs no server-side rewrite rules, so the same
files work under `file://`, Express, or any static host.

## How this differs from the previous version

The project used to be Vite + React + Tailwind. It was rewritten to run with zero build
tooling:

- **Vite → native ES modules.** Components are plain `.js` modules using a small tagged-template helper (`client/src/dom.js`) instead of JSX, so the browser can run them directly.
- **Tailwind → `client/app.css`.** One hand-written stylesheet with custom properties; the paper/ink/rust design is unchanged.
- **Two servers → one.** Express serves the client and the API on port 5000; the old `client/` npm project, lockfile, and dev proxy are gone.
- **Fixed a real bug on the way.** The old `HomePage.jsx` rendered `<Link>` without importing it, which crashed the home feed at runtime; a rebuild was the cleanest fix.
