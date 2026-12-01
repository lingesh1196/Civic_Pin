// Sign in / register — citizen and admin tabs with one-click demo accounts.
import { html, mount } from '../dom.js';
import { login, register } from '../session.js';
import { spinner } from '../components/ui.js';

const DEMO = {
  citizen: { email: 'citizen@civicpin.org', password: 'citizen123' },
  admin: { email: 'admin@civicpin.org', password: 'admin123' },
};

export async function renderAuth(root, { navigate }) {
  const state = {
    roleTab: 'citizen',
    mode: 'login',
    name: '',
    neighborhood: '',
    email: '',
    password: '',
    error: '',
    loading: false,
  };

  function draw() {
    const isAdmin = state.roleTab === 'admin';
    const isRegister = state.mode === 'register' && !isAdmin;

    mount(
      root,
      html`
        <div class="auth-shell">
          <div class="stack gap-1">
            <h1 class="page-title" style="font-size:1.9rem">
              ${isAdmin ? 'Admin sign in' : isRegister ? 'Create a citizen account' : 'Citizen sign in'}
            </h1>
            <p class="muted-sm">
              ${isAdmin
                ? 'Sign in with a municipal admin account to manage and resolve civic reports.'
                : 'Report issues, upvote neighborhood priorities, and post updates.'}
            </p>
          </div>

          <div class="role-switch">
            <button type="button" data-role="citizen" class="${state.roleTab === 'citizen' ? 'is-active' : ''}">
              User / Citizen Login
            </button>
            <button type="button" data-role="admin" class="${state.roleTab === 'admin' ? 'is-active' : ''}">
              Admin Login
            </button>
          </div>

          <div class="demo-box">
            <div class="demo-box-text">
              <strong>Demo ${isAdmin ? 'Admin' : 'Citizen'}</strong>
              ${DEMO[isAdmin ? 'admin' : 'citizen'].email} · ${DEMO[isAdmin ? 'admin' : 'citizen'].password}
            </div>
            <button class="btn btn-accent btn-sm" type="button" data-demo ${state.loading ? 'disabled' : ''}>
              One-click sign in
            </button>
          </div>

          ${state.error ? html`<div class="alert alert-error">${state.error}</div>` : ''}

          <form class="stack gap-4" id="auth-form">
            ${isRegister
              ? html`
                <div class="field">
                  <label class="label" for="a-name">Full name</label>
                  <input class="input" id="a-name" type="text" required value="${state.name}" placeholder="Arjun Karthik" />
                </div>
                <div class="field">
                  <label class="label" for="a-hood">Neighborhood</label>
                  <input class="input" id="a-hood" type="text" value="${state.neighborhood}" placeholder="e.g., Adyar, Anna Nagar" />
                </div>
              `
              : ''}

            <div class="field">
              <label class="label" for="a-email">Email</label>
              <input class="input" id="a-email" type="email" required value="${state.email}"
                placeholder="${isAdmin ? 'admin@civicpin.org' : 'you@example.com'}" />
            </div>

            <div class="field">
              <label class="label" for="a-pass">Password</label>
              <input class="input" id="a-pass" type="password" required minlength="6"
                value="${state.password}" placeholder="••••••••" />
            </div>

            <button class="btn btn-primary btn-block" type="submit" ${state.loading ? 'disabled' : ''}>
              ${state.loading
                ? spinner('Please wait')
                : isAdmin
                  ? 'Sign in as Admin'
                  : isRegister
                    ? 'Create account'
                    : 'Sign in as Citizen'}
            </button>
          </form>

          ${!isAdmin
            ? html`
              <div class="auth-switch">
                ${isRegister
                  ? html`Already have an account?
                      <button type="button" data-mode="login">Sign in</button>`
                  : html`Don't have an account?
                      <button type="button" data-mode="register">Sign up</button>`}
              </div>
            `
            : ''}
        </div>
      `
    );

    root.querySelectorAll('[data-role]').forEach((b) =>
      b.addEventListener('click', () => {
        state.roleTab = b.dataset.role;
        if (state.roleTab === 'admin') state.mode = 'login';
        state.error = '';
        draw();
      })
    );

    root.querySelectorAll('[data-mode]').forEach((b) =>
      b.addEventListener('click', () => {
        state.mode = b.dataset.mode;
        state.error = '';
        draw();
      })
    );

    root.querySelector('[data-demo]').addEventListener('click', async () => {
      const demo = DEMO[state.roleTab === 'admin' ? 'admin' : 'citizen'];
      await submit(() => login(demo.email, demo.password));
    });

    // keep values in state across redraws
    ['a-name:name', 'a-hood:neighborhood', 'a-email:email', 'a-pass:password'].forEach((pair) => {
      const [sel, key] = pair.split(':');
      const el = root.querySelector('#' + sel);
      if (el) el.addEventListener('input', () => (state[key] = el.value));
    });

    root.querySelector('#auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      await submit(() =>
        isRegister
          ? register({
              name: state.name,
              email: state.email,
              password: state.password,
              neighborhood: state.neighborhood,
            })
          : login(state.email, state.password)
      );
    });
  }

  async function submit(fn) {
    state.error = '';
    state.loading = true;
    draw();
    try {
      const user = await fn();
      navigate(user.role === 'admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      state.error = err.message;
      state.loading = false;
      draw();
    }
  }

  draw();
  return {};
}
