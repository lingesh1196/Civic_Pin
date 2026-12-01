require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const { connectDB, getIsMongoConnected } = require('./config/db');
const { initStore } = require('./data/store');

const authRoutes = require('./routes/auth');
const issueRoutes = require('./routes/issues');
const statsRoutes = require('./routes/stats');

const app = express();
const PORT = process.env.PORT || 5000;

const CLIENT_DIR = path.join(__dirname, '..', 'client');

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Static client — plain HTML, hand-written CSS, native ES modules. No build step.
app.use(express.static(CLIENT_DIR));
app.use('/src', express.static(path.join(CLIENT_DIR, 'src')));

app.get('/', (_req, res) => {
  res.json({
    service: 'CivicPin API',
    status: 'running',
    database: getIsMongoConnected() ? 'mongodb' : 'local-json (server/data/db.json)',
    endpoints: {
      health: '/api/health',
      issues: '/api/issues',
      stats: '/api/stats',
      auth: '/api/auth/login',
      client: '/ (static — no build step)',
    },
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CivicPin API',
    database: getIsMongoConnected() ? 'mongodb' : 'local-json',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/stats', statsRoutes);

// Client-side routes use hash URLs (#/admin), so no SPA fallback is needed —
// the root document is served by express.static above. Unknown paths get a 404.
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Not found.' });
  }
  return res.status(404).send('Not found');
});

// Error handler for Multer / unexpected errors
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err.message);
  res.status(400).json({ error: err.message || 'Request failed.' });
});

let initPromise = null;
function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await initStore();
    })();
  }
  return initPromise;
}

if (require.main === module) {
  ensureInitialized().then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[CivicPin Server] Running on http://0.0.0.0:${PORT}`);
    });
  });
}

module.exports = { app, ensureInitialized };
