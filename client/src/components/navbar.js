// Top navigation bar. Re-renders in place when the session changes.
import { html, esc } from '../dom.js';
import { session, onSessionChange, logout } from '../session.js';

export function renderNavbar(el, { onOpenReport }) {
  function draw() {
    const user = session.user;
    el.innerHTML = html`
      <header class="navbar">
        <div class="wrap navbar-inner">
          <div class="navbar-left">
            <a class="brand" href="#/">CivicPin<span>.</span></a>
            <nav class="nav-links">
              <a class="nav-link" data-nav="home" href="#/">Reports</a>
              <a class="nav-link" data-nav="admin" href="#/admin">Admin</a>
            </nav>
          </div>

          <div class="navbar-right">
            ${user
              ? html`<div class="nav-user">
                  <span class="nav-user-name">
                    ${user.name} <small>(${user.role})</small>
                  </span>
                  <button class="link-quiet" data-logout type="button">Sign out</button>
                </div>`
              : html`<a class="nav-link" href="#/auth">Sign in</a>`}
            <button class="btn btn-primary" data-report type="button">Report an issue</button>
          </div>
        </div>
      </header>
    `;

    el.querySelector('[data-report]').addEventListener('click', onOpenReport);
    const out = el.querySelector('[data-logout]');
    if (out) {
      out.addEventListener('click', () => {
        logout();
        location.hash = '#/';
      });
    }
  }

  draw();
  onSessionChange(draw);

  return {
    setActive(route) {
      el.querySelectorAll('[data-nav]').forEach((a) => {
        a.classList.toggle('is-active', a.dataset.nav === route);
      });
    },
    refresh: draw,
  };
}
