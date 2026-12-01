# CivicPin — Repository Study Notes

_A technical read-through of `lingesh1196/Civic_Pin` @ `4cab8f4` (main), branch `arena/9e49a6a7-civic-pin`._

---

## 1. What the app is

A **MERN civic-issue reporting platform** for Indian municipal context (seed data is Chennai: Adyar, T. Nagar, Anna Nagar).

- **Citizens** file a report — title, category, severity, description, photo, map pin — and upvote/comment on others' reports.
- **Admins** work a dispatch queue: triage by upvote count, inspect photos, reply publicly (badged "Official"), move status `Open → In Progress → Resolved / Rejected`, assign a department, publish a resolution note.
- Every status change is appended to a per-issue `statusHistory` timeline, so the resolution trail is auditable.

Roughly **2,900 lines** of app code (`server/**` + `client/src/**`), plus four standalone HTML "motion graphics" presentation decks.

---

## 2. Layout

```text
Civic_Pin/
├── package.json                 # Root helper scripts only (install:all, dev:server, dev:client)
├── vercel.json                  # Single-project Vercel deploy: client build + api/index.js function
├── docker-compose.yml           # mongo:7 on 27017
├── api/index.js                 # Vercel serverless adapter → wraps the Express app
├── presentation.html            # ⚠ duplicated at client/public/presentation.html (identical md5)
├── backend-/frontend-/dbms-presentation.html   # ⚠ same duplication pattern
├── server/
│   ├── server.js                # Express entry: cors, json, /uploads static, /api/{health,auth,issues,stats}
│   ├── config/db.js             # Mongoose connect, 3s serverSelectionTimeout, never throws
│   ├── data/store.js            # ★ the heart of the backend — dual-mode data access layer
│   ├── data/seed.js             # 4 users + 6 issues, bcrypt hashes computed at import time
│   ├── scripts/seed.js          # standalone Mongo seeder
│   ├── models/{User,Issue}.js   # Mongoose schemas
│   ├── middleware/auth.js       # signToken / requireAuth / requireAdmin
│   ├── middleware/upload.js     # multer, memoryStorage, 3MB, jpeg/png/webp/gif
│   └── routes/{auth,issues,stats}.js
└── client/
    ├── vite.config.js           # host 0.0.0.0, allowedHosts:true, /api + /uploads → 127.0.0.1:5000
    └── src/
        ├── api/client.js        # fetch wrapper: JWT header, cache:'no-store'
        ├── context/AuthContext.jsx
        ├── components/{Navbar,IssueCard,IssueMap,ReportModal,IssueDetailModal,StatusBadge}.jsx
        ├── pages/{HomePage,AdminDashboard,AuthPage,MotionGraphicsPage,DatabaseMotionPage}.jsx
        └── motion_graphics.html / database_motion.html   # ← in src/, not public/
```

Routing: `/` feed · `/admin` dispatch · `/auth` sign-in · `/motion` + `/database` presentation iframes.

---

## 3. The one genuinely interesting design decision

`server/data/store.js` is a **polymorphic repository layer**. Every route talks only to `store.js`, never to Mongoose directly. Each function branches on `getIsMongoConnected()`:

| | MongoDB mode | local-JSON mode |
|---|---|---|
| Storage | `models/User`, `models/Issue` | in-memory `{users, issues}` persisted to `server/data/db.json` |
| IDs | ObjectId | `user-a1b2c3d4e5f6` / `issue-1234abcd` / `c-<hex>` |
| Auto-seed | `initStore()` counts users, seeds if 0 | `loadLocalDb()` seeds when file missing/corrupt |

`config/db.js` never throws: if `MONGODB_URI` is absent or the server is unreachable after 3 s, it flips to the JSON store. **Result: `npm start` works with zero infrastructure** — genuinely nice for demos and grading, and the reason the repo "just runs".

Notable consequences and rough edges of this design:

- `findUserByEmail()` normalizes to lowercase, but the local-mode `createUser()` is the only path that lowercases on write. Login with odd casing is fine; direct JSON edits are not.
- `createIssue()` spreads defaults *before* `...data` (so callers can override `status`), but `createUser()` does not — field order matters in a subtle, easy-to-break way.
- Local mode returns the **live object reference** from `memoryDb`, not a copy. Mutating a returned issue outside the store would silently corrupt state and skip the save.
- Photo handling differs by environment: local/Express writes nothing to disk — `multer.memoryStorage()` means `req.file.buffer` is base64-inlined into `photoUrl` as a `data:` URI (PR #5 explicitly did this to fix broken images on Vercel, whose filesystem is read-only). Consequence: **report photos live inside the JSON document / Mongo doc**, growing payloads unboundedly. `express.static('/uploads')` is effectively legacy.

---

## 4. Request flows (verified against the running app)

```text
POST /api/auth/login      → store.findUserByEmail → bcrypt.compare → jwt.sign({id,email,name,role}, 7d)
GET  /api/issues?…        → store.listIssues({status,category,search,sort})
                            mongo: regex $or over title/description/location.address/category
                            json : same with String.includes
                            sort: upvotes | oldest | newest(default)  ← sorts in JS, not in Mongo
POST /api/issues          → requireAuth + upload.single('photo') → derive department from category map
POST /api/issues/:id/upvote   → toggles the user's id in the upvotes array (idempotent-ish toggle)
POST /api/issues/:id/comments → appends {userId,userName,userRole,text}
PATCH /api/issues/:id/status  → requireAdmin; auto-appends statusHistory when status or note changes
DELETE /api/issues/:id        → requireAdmin
GET  /api/stats           → counts + byCategory + resolutionRate, computed by loading ALL issues
```

Boot was verified locally: server on `:5000` with the JSON fallback (`4 users, 6 issues`), Vite on `:5173`, `/api/health` → `{"status":"ok","database":"local-json"}`, login + JWT issuance working.

Auth is sound for a demo: `bcrypt` cost 10, 7-day JWT, `requireAuth`/`requireAdmin` middleware, role checked server-side (not trusted from the client), `sanitizeUser()` strips `passwordHash` from every response. Two caveats — `JWT_SECRET` silently falls back to a hard-coded string when unset, and there is no rate limiting on login/register.

---

## 5. Frontend

- **Aesthetic is deliberate and consistent**: cotton-paper `#FCFAF7`, ink `#1C211E`, rust accent `#B84A27`, Newsreader serif + Source Sans 3. Tailwind v4 via `@tailwindcss/vite` (no config file; `@import "tailwindcss"` in `index.css`).
- `apiRequest()` is a thin `fetch` wrapper — injects `Bearer` token, skips `Content-Type` for `FormData`, `cache:'no-store'`, throws on `!res.ok` using the server's `{error}` message.
- `AuthContext` rehydrates the session on boot by calling `/api/auth/me` with the stored token.
- Map is **opt-in** (`Show map`), Leaflet with OSM tiles on the report modal and CARTO Voyager on the feed; pins colour-coded by status. No API keys needed anywhere — a deliberate choice.
- Upvotes re-sort the feed client-side immediately when sorted by "Most upvoted" (PR #3), then refresh stats.

---

## 6. Findings

### Blocking

**1. `HomePage.jsx` uses `<Link>` without importing it.** Lines 175 and 182 render `<Link to="/motion">` / `<Link to="/database">`, but line 2 only imports `useNavigate`. This arrived with the motion-graphics PRs and there is no lint/type-check step to catch it. I confirmed it in Vite's *transformed* output — not just the source:

```js
jsxDEV(
  Link,            // bare identifier, never bound
  { to: "/motion", … }
)
```

Terser minifies the unused-as-import name away, so `vite build` passes silently, but at runtime `HomePage` throws `ReferenceError: Link is not defined` and **the entire home feed fails to render**. Fix is one line: `import { Link, useNavigate } from 'react-router-dom';`.

### Deployment / build

2. **`client/dist/motion_graphics.html` does not exist.** The decks `motion_graphics.html` and `database_motion.html` sit in `client/src/`, so Vite treats them as source and the iframes 404 in production (`/motion`, `/database`). They belong in `client/public/`.
3. **Duplicated presentation files.** `presentation.html`, `backend-`, `frontend-`, `dbms-presentation.html` exist at the repo root *and* byte-identically under `client/public/`. Four ~15 KB files committed twice; only the `public/` copies are served.
4. **Vercel data persistence is best-effort.** With no `MONGODB_URI`, `store.js` writes to `/tmp/civicpin-db.json` (`process.env.VERCEL`), which is ephemeral per function instance. Serverless means a cold instance reports unseeded/partial data and uploads vanish. Fine for a demo, but it should be stated in the README rather than implied to be durable.
5. **`vercel.json` sets `"version": 2`**, which is the legacy schema — harmless today, but it is ignored alongside `builds`.
6. **Root `package.json` declares all seven server dependencies** without being used by anything; the real installs happen in `server/` and `client/`. `npm install` at the root pulls ~90 unnecessary packages.

### Backend

7. **`GET /api/issues` never paginates.** `listIssues()` loads every document, throws it across the wire, and `/api/stats` loads the whole collection *again* on both the feed and the admin dashboard. With base64 photos in each document this degrades fast; also `stats` is recomputed on every upvote.
8. **Search regex is built from raw user input** (`new RegExp(search, 'i')`) — an unbalanced `(` in the search box throws a 500, and pathological patterns are not escaped. Not classic injection (the query is still parameterized), but it should be escaped.
9. **Photo uploads are unbounded in aggregate.** 3 MB per file is enforced, but nothing caps how many reports a user files, and each photo is stored inline in the DB document.
10. **No validation on `PATCH /:id/status`.** `status`/`priority` are passed straight through; local-JSON mode has no schema so an invalid status like `"Done"` persists happily and then has no badge style. Mongo mode rejects it via the enum — the two modes have *different* validation strength.
11. **`GET /api/issues/:id` sits before `POST /`**, which is fine, but note `/api/issues/:id` will happily match `upvote`-shaped garbage IDs and return a 404 from the store rather than validating an ObjectId.
12. Stale-data nit: `initStore()` seeds Mongo by stripping `_id` from seed objects, so the seeded ticket IDs (`CP-…` derived from the last 4 chars of the id) are random per install rather than the readable ones in the JSON store.

### Frontend / DX

13. **No test, lint, or type-check tooling anywhere** — no ESLint config, no Prettier, no test runner. This is precisely why finding #1 shipped. `npm run build` is the only automated gate.
14. `MotionGraphicsPage.jsx` / `DatabaseMotionPage.jsx` import `Navigate` without using it, and are written in a different style (inline `style={{}}` objects, 4-space indent) than the rest of the codebase.
15. `Navbar` shows an **Admin** link to every visitor; it routes to `/auth` → `Navigate to "/"` for non-admins, so it dead-ends rather than explaining itself.
16. `IssueDetailModal` hard-codes its own slate/emerald palette while the rest of the app uses the paper/rust tokens — the one visual inconsistency.
17. `formatTicketId()` takes the last 4 alphanumeric chars of the id (`user-citizen-1` → `CP-N1`), which collides easily and is not a real sequence number.
18. `useEffect` in `HomePage` depends on `fetchData`, which changes identity on every `search` keystroke — every character typed fires two API calls with no debounce.
19. `PROJECT_CONTEXT.md` is already stale: it names `arena/6ec5a780-civic-pin` as the working branch and does not mention the `/motion` or `/database` routes.

---

## 7. Suggested order of work

1. One-line `<Link>` import — unblocks the app. (See finding 1.)
2. Move `motion_graphics.html` + `database_motion.html` into `client/public/`, delete the four root-level presentation duplicates.
3. Add ESLint (`eslint-plugin-react-hooks` + `no-undef`) and a `npm run lint` gate.
4. Escape the search regex; validate `status`/`priority` on the PATCH route so both storage modes behave alike.
5. Add `?page`/`?limit` to `listIssues` and compute `/api/stats` from an aggregation instead of a full scan.
6. Consider moving photos to real object storage (S3/Vercel Blob) instead of inline base64 — the single biggest scaling constraint.
7. Drop the unused root `dependencies`; refresh `PROJECT_CONTEXT.md`.

---

## 8. Verdict

Well-scoped student project with an unusually clean separation of concerns: routes → store → models, one design system, no key-gated third-party services. The dual Mongo/JSON store is clever and makes the repo instantly runnable, at the cost of two divergent validation stories. The main weakness is process, not architecture — no lint or tests, so a single missing import currently takes down the home page, and the presentation HTML was bolted onto `src/` where Vite cannot serve it.
