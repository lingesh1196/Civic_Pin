// App entry: hash router + global chrome (navbar, footer, report modal).
import { html, mount } from './dom.js';
import { restoreSession, session } from './session.js';
import { renderNavbar } from './components/navbar.js';
import { renderHome } from './pages/home.js';
import { renderAdmin } from './pages/admin.js';
import { renderAuth } from './pages/auth.js';
import { openReportModal } from './pages/report-modal.js';

const appEl = document.getElementById('app');
const outlet = () => document.getElementById('outlet');

let nav = null;
let currentPage = null;

function navigate(path, { replace = false } = {}) {
  const target = `#${path}`;
  if (location.hash === target) return render();
  if (replace) location.replace(target);
  else location.hash = target;
}

function currentRoute() {
  const raw = location.hash.replace(/^#/, '') || '/';
  return raw.split('?')[0] || '/';
}

function drawChrome() {
  mount(
    appEl,
    html`
      <div id="nav"></div>
      <main id="outlet" style="flex:1"></main>
      <footer class="site-footer">
        <div class="wrap footer-inner">
          <span>CivicPin — Community civic issue reporting &amp; tracking.</span>
          <span>Built with MongoDB, Express, and vanilla JavaScript</span>
        </div>
      </footer>
    `
  );

  nav = renderNavbar(document.getElementById('nav'), {
    onOpenReport: () => handleOpenReport(),
  });
}

function handleOpenReport() {
  if (!session.user) {
    navigate('/auth');
    return;
  }
  openReportModal({
    onCreated: () => {
      if (currentRoute() === '/') render();
    },
    onRequireAuth: () => navigate('/auth'),
  });
}

function renderFramePage(title, src, backLabel = 'Main Video') {
  return html`
    <div class="frame-page">
      <div class="frame-back">
        <a href="#/">← Back to Home</a>
        ${src.includes('database') ? html`<a class="accent" href="#/motion">| ${backLabel}</a>` : ''}
      </div>
      <iframe src="${src}" title="${title}" loading="lazy"></iframe>
    </div>
  `;
}

async function render() {
  const route = currentRoute();
  const out = outlet();

  if (route === '/motion' || route === '/database') {
    nav.setActive('');
    const isDb = route === '/database';
    out.innerHTML = isDb
      ? renderFramePage('CivicPin Database Motion', '/database_motion.html')
      : renderFramePage('CivicPin Motion Graphics', '/motion_graphics.html');
    return;
  }

  if (route === '/admin') {
    nav.setActive('admin');
    currentPage = await renderAdmin(out, { navigate });
    return;
  }

  if (route === '/auth') {
    nav.setActive('');
    currentPage = await renderAuth(out, { navigate });
    return;
  }

  nav.setActive('home');
  currentPage = await renderHome(out, { navigate });
}

async function boot() {
  drawChrome();
  await restoreSession();
  await render();
  window.addEventListener('hashchange', render);
}

boot();
