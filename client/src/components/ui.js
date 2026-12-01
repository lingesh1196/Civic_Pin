// Small reusable UI helpers: modal shell, section heading, spinner.
import { html, esc, icon } from '../dom.js';

export function modal({ title, subtitle, body, narrow = false, headClass = '' }) {
  return html`
    <div class="overlay" data-overlay>
      <div class="modal ${narrow ? 'modal-narrow' : ''}" role="dialog" aria-modal="true">
        <div class="modal-head ${headClass}">
          <div>
            <h2 class="${headClass ? 'serif' : ''}">${title}</h2>
            ${subtitle ? html`<p class="modal-sub">${subtitle}</p>` : ''}
          </div>
          <button class="icon-btn" data-close type="button" aria-label="Close">
            ${icon('x', 20)}
          </button>
        </div>
        ${body}
      </div>
    </div>
  `;
}

/** Wire close behaviour: X button, overlay click, Escape. */
export function bindModal(root, onClose) {
  const close = () => onClose();
  root.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', close));
  const overlay = root.querySelector('[data-overlay]');
  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }
  const onKey = (e) => {
    if (e.key === 'Escape') {
      document.removeEventListener('keydown', onKey);
      close();
    }
  };
  document.addEventListener('keydown', onKey);
}

export function spinner(label = 'Loading') {
  return html`<span class="inline-icon">${icon('loader', 16, 'spin')} ${label}</span>`;
}

export function options(values, selected) {
  return values
    .map((v) => `<option value="${esc(v)}"${v === selected ? ' selected' : ''}>${esc(v)}</option>`)
    .join('');
}
