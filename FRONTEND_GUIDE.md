# CivicPin Frontend — A Ground-Up Guide

You said you have no idea where to start. This document starts at zero and ends with you
able to read, explain, and modify every file in `client/`.

Read it in order. Nothing here assumes you know React, Vite, or Tailwind — because this
project deliberately doesn't use them.

---

## Part 0 — The one-paragraph mental model

CivicPin's frontend is **just a website**. One `index.html`, one CSS file, and a handful of
JavaScript files that the browser downloads and runs directly. There is no compiling step:
the files you write are byte-for-byte the files the browser executes. The JavaScript talks
to a backend server over `fetch()` (plain HTTP), gets JSON back, and paints HTML on screen.

That's the whole architecture. Everything else is detail.

If you've ever written a single HTML file with a `<script>` tag, you already know more than
you think.

---

## Part 1 — The five ideas that explain everything

### Idea 1: No build step. What you write is what runs.

In many modern projects you write `.jsx` files and a tool (Vite, webpack) *compiles* them
into `.js` before the browser can use them. That indirection is why "the build broke" is a
constant problem.

Here, `client/src/app.js` is loaded by the browser exactly as it sits on disk. The
`index.html` line that makes this happen is:

```html
<script type="module" src="/src/app.js"></script>
```

`type="module"` is the important part. It tells the browser: *this file may use `import`
and `export`, and please load its dependencies too.* This is a native browser feature
supported by every current browser. No tool required.

**Consequence:** to see a change, you edit a file and press refresh. That's it. Nothing to
rebuild, nothing to restart.

### Idea 2: Modules — how files talk to each other

Every file in `src/` is a module that `export`s things and `import`s things from others.

```js
// src/format.js  — publishes a function
export function timeAgo(dateString) { ... }

// src/pages/home.js — consumes it
import { timeAgo } from '../format.js';
```

Note the `../` — that's a relative path from the importing file's location. And note
`.js` is **required** in the browser (unlike Node, the browser won't guess the extension).
Forgetting `.js` is the single most common beginner error here.

The import graph looks like this:

```text
index.html
   └─ src/app.js                     ← the entry point
        ├─ dom.js        (html``, esc, mount, icon)
        ├─ session.js    (who is logged in)
        ├─ components/navbar.js
        └─ pages/home.js, admin.js, auth.js, report-modal.js
             ├─ format.js  (badges, timeAgo)
             ├─ api.js     (fetch wrapper)
             ├─ map.js     (Leaflet)
             └─ components/ui.js (modal shell)
```

`dom.js`, `api.js`, `session.js`, and `format.js` are the **foundation** — read those first.
Everything else is *usage* of them.

### Idea 3: No JSX. Instead, a template function called `html`.

React lets you write HTML-looking syntax inside JavaScript (JSX), but only after compiling.
Browsers can't run JSX. So this project uses a different trick: a **tagged template literal**.

Look at this, from `src/dom.js`:

```js
export function html(strings, ...values) { ... }
```

When you write:

```js
const name = 'Arjun';
const markup = html`<p>Hello ${name}</p>`;
```

JavaScript automatically splits the template into `strings = ["<p>Hello ", "</p>"]` and
`values = ["Arjun"]`. Our function stitches them back together into
`"<p>Hello Arjun</p>"`.

That's it. That's the whole "component system." It's about 20 lines.

**Two rules to remember:**

1. **Interpolated values are HTML-escaped by default.** If `name` were
   `<script>alert(1)</script>`, it would be rendered as harmless text. This is protection
   against XSS (cross-site scripting) — the same class of bug that plagued the search box
   in the backend.
2. **To nest one `html` result inside another, just interpolate it.** Since `html`
   returns a marked "trusted" object, nesting works:

```js
const badge = html`<span class="badge">Open</span>`;
const card  = html`<div class="card">${badge}</div>`;   // badge is NOT escaped
```

If you interpolate a plain string that already contains HTML, it *will* be escaped and you'll
see tags as literal text. That exact bug bit me while building this — the fix was making
`html` return the trusted object instead of a plain string.

### Idea 4: `fetch` — talking to the backend

All network calls go through one helper, `src/api.js`:

```js
export async function apiRequest(path, options = {}) {
  const token = getToken();                     // read JWT from localStorage
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(path, { cache: 'no-store', ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
```

Four things it does for you, so you never repeat them:

| Job | Why it matters |
| :--- | :--- |
| Attaches the `Authorization: Bearer <token>` header | That's how the server knows *who* you are |
| Sets `Content-Type: application/json` | Unless the body is a file upload |
| `cache: 'no-store'` | Forces fresh data; otherwise the browser may serve a stale feed |
| Throws a real `Error` on failure | So `try/catch` works naturally, and you get the server's message |

Usage always looks like:

```js
const data = await apiRequest('/api/issues');                   // GET
const data = await apiRequest('/api/issues/123/upvote', { method: 'POST' });
const data = await apiRequest('/api/issues', { method: 'POST', body: form });
```

Because it uses **relative** paths (`/api/...`, not `http://localhost:5000/api/...`), the
same code works in development and production. The browser resolves the path against
whatever host served the page.

### Idea 5: State + `draw()` — how the screen updates

There is no reactivity system. No magic. Each page follows the same blunt, reliable pattern:

```js
const state = { issues: [], loading: true, status: 'All' };

function draw() {
  root.innerHTML = html`...uses state...`;   // 1. repaint everything from state
  attachEventListeners();                    // 2. re-wire buttons (they were destroyed)
}

async function load() {
  state.issues = (await apiRequest('/api/issues')).issues;  // 3. get new data
  draw();                                                   // 4. repaint
}

draw(); // initial paint
```

**Repaint from state → user clicks → change state → repaint.** That loop is the entire
frontend architecture, repeated in `home.js`, `admin.js`, `auth.js`, `report-modal.js`, and
`issue-detail.js`.

The catch: `innerHTML = ...` **destroys** the old DOM nodes, so every event listener you
attached to them is gone. That's why each `draw()` ends by attaching listeners again.
Forgetting this is the #1 bug when extending the app.

The one refinement used in the modal forms: text inputs are mirrored into `state` on every
keystroke (`state.title = input.value`), so a repaint doesn't erase what the user typed.

---

## Part 2 — The boot sequence, traced line by line

Open the app. Here's literally what happens, in order.

**1. The browser requests `/`.** Express (the backend) sees a request it doesn't recognise as
`/api/...`, so its static middleware serves `client/index.html`.

**2. `index.html` is parsed.** It loads four external things and one `<div>`:

```html
<link ... fonts.googleapis.com ... />      <!-- Newsreader + Source Sans 3 fonts -->
<link ... leaflet.css ... />               <!-- map styles -->
<link rel="stylesheet" href="/app.css" />  <!-- OUR stylesheet -->
<div id="app"></div>                       <!-- the empty hole to fill -->
<script src=".../leaflet.js"></script>     <!-- window.L, the map library -->
<script type="module" src="/src/app.js"></script>  <!-- our app -->
```

The `<div id="app">` is empty — everything you see is created by JavaScript.

**3. `src/app.js` runs `boot()`:**

```js
async function boot() {
  drawChrome();                    // build navbar + <main> + footer
  await restoreSession();          // "am I already logged in?" (checks localStorage)
  await render();                  // decide which page to show
  window.addEventListener('hashchange', render);   // react to URL changes
}
```

**4. `drawChrome()`** fills `#app` with the shell — this is the only time the page frame is
built:

```js
mount(appEl, html`
  <div id="nav"></div>
  <main id="outlet" style="flex:1"></main>
  <footer class="site-footer">...</footer>
`);
```

From now on, only `#nav` and `#outlet` get repainted. The footer never changes.

**5. `restoreSession()`** looks in `localStorage` for a token. Returning visitor? It calls
`/api/auth/me` to turn that token back into a user object. New visitor? Does nothing.

**6. `render()`** reads the URL and picks a page:

| URL | Function called | File |
| :--- | :--- | :--- |
| `#/` | `renderHome(out, { navigate })` | `pages/home.js` |
| `#/admin` | `renderAdmin(...)` | `pages/admin.js` |
| `#/auth` | `renderAuth(...)` | `pages/auth.js` |
| `#/motion`, `#/database` | inline iframe | `app.js` |

**7. The page function fetches data and paints.** e.g. `renderHome` calls
`Promise.all([apiRequest('/api/issues...'), apiRequest('/api/stats')])` — both requests in
flight at once, then paints the feed.

**8. Navigation.** Clicking a navbar link changes `location.hash` to e.g. `#/admin`. The
browser fires a `hashchange` event → `render()` runs again → a different page paints into
`#outlet`.

### Why hash routing (`#/admin`) instead of `/admin`?

Because everything after `#` is never sent to the server. The browser keeps it client-side.
That means the server only ever needs to serve `index.html` for one URL (`/`) — no rewrite
rules, no "404 on refresh" problem, works identically on Express, Vercel, or opening the
file directly. It's the cheapest possible router.

---

## Part 3 — File-by-file tour

Read in this order. The first four are foundations; the rest are screens.

### `client/index.html` (34 lines)
The shell. Change the page `<title>`, fonts, or CDN libraries here. Nothing else lives here.

### `client/app.css` (1459 lines)
The **entire** visual design. Hand-written, organised in labelled sections:

```text
  :root { ... }        ← design tokens (colours, spacing, radius, fonts)
  layout               ← .wrap, .page, .stack, .gap-*
  navbar               ← .navbar, .nav-link, .brand
  buttons              ← .btn, .btn-primary, .btn-outline, .btn-sm
  forms                ← .input, .select, .label, .form-grid
  badges               ← .badge, .badge-open, .priority-critical
  toolbar / filters    ← .tabs, .tab, .controls
  issue list           ← .issue-row, .vote, .issue-title, .issue-thumb
  map panel            ← .map-panel, .map-canvas, .legend-dot
  modal                ← .overlay, .modal, .modal-head, .modal-body
  detail modal         ← .info-bar, .timeline, .comment
  admin                ← .queue, .queue-row, .vote-chip
  auth                 ← .auth-shell, .role-switch, .demo-box
  footer               ← .site-footer
```

Start at `:root`. Every colour in the app is defined once there:

```css
:root {
  --paper: #fcfaf7;   /* page background — warm off-white */
  --ink:   #1c211e;   /* main text — near-black green */
  --rust:  #b84a27;   /* accent — burnt orange */
  --line:  #e3ddd3;   /* hairline borders */
  ...
}
```

Then a rule like `color: var(--rust)` uses it. **Want to rebrand the whole site? Change
`:root` and nothing else.** That's the single highest-leverage thing to understand in this
file.

### `src/dom.js` (79 lines) — the foundation
Three exports plus icons:
- `esc(value)` — escapes `& < > " '`. Use it on any raw string you put in markup.
- `` html`...` `` — the template function described in Idea 3.
- `mount(el, markup)` — sets `el.innerHTML`. The only function that touches the page.
- `icon('x', 20)` — returns an inline SVG. There's no icon library; the paths are copied
  from Lucide and stored in the `PATHS` object. To add an icon, paste its path there.

### `src/api.js` (30 lines) — the foundation
The `fetch` wrapper from Idea 4, plus `getToken()` / `setToken()` which read/write
`localStorage` under the key `civicpin_token`.

### `src/session.js` (69 lines) — the foundation
Holds `session.user` (the logged-in user or `null`) and a mini pub/sub:

```js
export function onSessionChange(fn) { ... }   // subscribe
function emit() { for (const fn of listeners) fn(session.user); }  // notify
```

So the navbar can subscribe once, and whenever `login()` / `logout()` runs, the navbar
repaints itself automatically:

```js
// in components/navbar.js
draw();                         // paint now
onSessionChange(draw);          // paint again whenever auth changes
```

That's the closest thing to "reactivity" in the project, and it's 10 lines.

### `src/format.js` (62 lines) — small shared display helpers
`statusBadge('Open')` → coloured `<span>`. `timeAgo('2026-11-30...')` → `"2d ago"`.
`formatTicketId(id)` → `"CP-AB12"`. Pure functions, easy to read, easy to test mentally.

### `src/map.js` (116 lines)
Two Leaflet functions. `mountIssueMap(el, {issues, onSelect})` draws status-coloured circles
and popups for the feed. `mountMapPicker(el, {coords, onChange})` draws a clickable map for
the report form. Both end with `setTimeout(() => map.invalidateSize(), 60)` — a Leaflet
quirk: a map drawn inside a container that was just inserted needs a size recalculation, and
this defers until after layout.

### `src/components/navbar.js` (55 lines)
Builds the top bar. Note `data-nav="home"` / `data-nav="admin"` attributes, used by
`setActive(route)` to underline the current page.

### `src/components/ui.js` (50 lines)
The modal shell (`modal({title, body})`) and `bindModal(root, onClose)` which wires up the
three ways to close a modal: the X button, clicking the dark overlay, and pressing Escape.

### `src/pages/home.js` (307 lines) — the feed
The most complex page, and the best one to study. Contains: `state` object → `load()` →
`drawStats()` / `drawFeed()` → `issueRow()` (one card) → `handleUpvote()`. Also the
debounced search box (250 ms) and the optional map sidebar.

### `src/pages/report-modal.js` (190 lines) — the "Report an issue" form
Collects fields into `state`, builds a `FormData` (needed because of the file upload), and
POSTs to `/api/issues`. It re-draws on every change so the photo preview and error messages
stay in sync with `state`.

### `src/pages/issue-detail.js` (219 lines) — the big modal
Issue photo, location, status timeline, official resolution note, and the comment thread
with an admin "Official" badge. Both upvoting and commenting live here.

### `src/pages/admin.js` (289 lines) — the dispatch queue
Guarded at the top: non-admins are redirected. Lists issues sorted by upvotes, with View
(reuses `issue-detail.js`), Update (an inline modal that PATCHes status/priority/department/
note), and Delete.

### `src/pages/auth.js` (175 lines) — sign in / sign up
Citizen and Admin tabs, the one-click demo buttons, and the login/register switch. Calls
`session.login()` / `session.register()`, then navigates based on the returned role.

---

## Part 4 — One request's entire journey

Follow a single action — upvoting a pothole — through every layer. If you can narrate this,
you understand the whole frontend.

```text
 1. USER CLICKS the ▲ button
       │  (listener attached in home.js → drawFeed → issueRow's vote button)
       ▼
 2. handleUpvote(issueId)  [pages/home.js]
       │  if (!session.user) → navigate('/auth') and stop
       ▼
 3. apiRequest(`/api/issues/${id}/upvote`, { method: 'POST' })  [api.js]
       │  attaches Authorization: Bearer <token>
       ▼
 4. ── HTTP POST → Express → routes/issues.js ──► store.toggleUpvote()
       │                                          (MongoDB or db.json)
       ▼
 5. Response: { issue: { ...upvotes: [ ..., me ] } }
       │
       ▼
 6. state.issues = state.issues.map(i => i._id === id ? data.issue : i)
       │  then, if sort === 'upvotes', re-sort the array
       ▼
 7. drawFeed()  →  new HTML into the list  →  vote count is now higher
       │
       ▼
 8. apiRequest('/api/stats') → update the header counters
```

Every feature in the app is a variation of this. Filing a report, posting a comment, and
updating a status are all: **click → apiRequest → patch state → draw()**.

---

## Part 5 — A six-session curriculum

Do these in order, on a scratch copy or a branch. Each one teaches one idea.

**Session 1 — Read, don't write (30 min).**
Open `src/format.js` and read it top to bottom. It's 62 lines and has no dependencies. Then
open `src/pages/home.js` and find the `issueRow()` function — locate where it calls
`statusBadge`, `priorityBadge`, `formatTicketId`, and `timeAgo`. You've now seen how
foundation modules get used.

**Session 2 — Change something visible (20 min).**
In `client/app.css`, find `:root` and change `--rust: #b84a27;` to a blue like `#1e4b7a`.
Refresh. Every accent — buttons, active tabs, the brand dot — turns blue. Change it back.
*Lesson: design tokens.*

**Session 3 — Add a field to a card (30 min).**
In `src/pages/home.js`, inside `issueRow()`, add `issue.department` next to the address:

```js
<span>·</span>
<span>${issue.department}</span>
```

Refresh. *Lesson: markup lives in template functions; data is already there.*

**Session 4 — Add a new page (45 min).**
Create `client/src/pages/about.js`:

```js
import { html, mount } from '../dom.js';

export async function renderAbout(root) {
  mount(root, html`<div class="wrap page"><h1 class="page-title">About CivicPin</h1></div>`);
  return {};
}
```

Then in `src/app.js`, import it and add a branch in `render()`:

```js
if (route === '/about') { nav.setActive(''); await renderAbout(out); return; }
```

Add a link in `navbar.js`. Visit `#/about`.
*Lesson: pages are functions; routing is a `if/else` chain.*

**Session 5 — Add a filter (60 min).**
In `src/pages/home.js`, add a "Critical only" control next to the sort dropdown. It should
add `&priority=Critical` to the query string. You'll need to extend the backend too
(`server/data/store.js` → `listIssues`) — this is a good taste of full-stack work.
*Lesson: state → query string → server → state.*

**Session 6 — Build a page from scratch (2 h).**
Build `#/stats`: call `/api/stats`, then render `stats.byCategory` as a simple horizontal bar
chart using plain `<div>`s with inline `width: ${percent}%`. No chart library.
*Lesson: you can now do the whole loop unaided.*

---

## Part 6 — Pitfalls, and how to debug

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| `Failed to resolve module specifier` / 404 on an import | Missing `./` or `.js` | `import { x } from './format.js'` — both are required |
| Buttons work once, then stop | Listeners destroyed by `innerHTML` repaint | Re-attach them at the end of every `draw()` |
| Form text vanishes as you type | Repaint wiped the input | Mirror into `state` on `input`, restore from `state` when drawing |
| Escaped HTML shows as text (`&lt;div&gt;`) | You interpolated a plain string containing markup | Interpolate an `` html`...` `` result instead |
| Empty page, console shows `ReferenceError` | The exact class of bug in the old React code (`<Link>` never imported) | Read the first red line in the console — it names the file and line |
| Data is stale after a change | Cached response | `apiRequest` already sets `cache: 'no-store'`; make sure you used it |
| `401` from the API | No/expired token | Sign in again; token lives in `localStorage.civicpin_token` |
| Map renders as a grey box | Container had no height when Leaflet measured it | Give the container a fixed height; `invalidateSize()` after layout |

**The debugging tools you actually need:**

1. **Console** (`F12` → Console) — JavaScript errors appear here first. Read the top line;
   it names the file and line number.
2. **`console.log(state)`** — put it at the top of `draw()`. You'll see exactly what the page
   is about to render.
3. **Elements tab** — inspect what HTML was actually produced. Compare to what you expected.
4. **Network tab** — see each `fetch`: URL, status code, request headers (check the Bearer
   token), and response body.
5. **Application → Local Storage** — inspect/delete `civicpin_token` to force a logout.

---

## Part 7 — "Explain it in 60 seconds" (for presenting)

> CivicPin's frontend is deliberately build-free. `index.html` loads one stylesheet and one
> JavaScript module; the browser runs that module directly using native ES modules, so there
> is no compiler, no bundler, and no npm project on the client at all.
>
> The app uses hash-based routing — `#/`, `#/admin`, `#/auth` — so the server only ever has
> to serve a single HTML file. `app.js` reads the hash and calls the matching page function.
>
> Every page follows one pattern: a plain `state` object, a `draw()` function that repaints
> from that state, and `load()` which fetches from the API and calls `draw()`. Markup is
> built with a 20-line tagged-template helper instead of JSX, which escapes interpolated
> values by default to prevent XSS.
>
> All network calls go through one `apiRequest` wrapper that attaches the JWT, disables
> caching, and throws on error. Auth state lives in a tiny pub/sub in `session.js`, so the
> navbar updates itself on sign-in and sign-out.
>
> The visual design is one hand-written stylesheet whose entire palette is six CSS custom
> properties at `:root` — change those and the whole site rebrands.
>
> In total the frontend is about 1,450 lines of CSS and 1,800 lines of JavaScript, with zero
> build configuration.

---

## Part 8 — Glossary

| Term | Meaning here |
| :--- | :--- |
| **Module** | A `.js` file that `export`s and `import`s. The browser loads them natively. |
| **Entry point** | `src/app.js` — the first module loaded, which starts everything. |
| **Tagged template** | `` html`...` `` — a function called *by* a template literal. Our JSX replacement. |
| **JWT** | JSON Web Token. A signed string proving who you are; stored in `localStorage`, sent as `Authorization: Bearer <token>`. |
| **Hash route** | The part of the URL after `#`. Never sent to the server; used for client-side navigation. |
| **State** | A plain object holding a page's data. The single source of truth for what's on screen. |
| **Repaint** | Replacing a container's HTML from state. Everything else follows from this. |
| **Optimistic UI** | Updating the screen before the server replies. *Not* used here — this app waits for the response, which is safer and easier to reason about. |
| **Design token** | A named CSS variable like `--rust` that many rules reference. |
| **`FormData`** | The browser object for `multipart/form-data` — required when uploading files. |
| **Leaflet** | The map library, loaded from a CDN as `window.L`. |

---

## Where to go next

1. Open the app and use the **Console** while clicking around — watch for log lines and errors.
2. Read `src/dom.js`, `src/api.js`, `src/session.js` in one sitting (178 lines total). That's
   the entire foundation.
3. Do Sessions 1–3 above. They take under an hour and will make the rest obvious.
4. Come back with questions about a specific file or behaviour — that's a much faster
   conversation than a general "explain the frontend," because we can point at real lines.
