// Small DOM helper layer: create elements from tagged templates + an icon helper.
// Icons are inline SVG (Lucide paths) so no icon package or build step is needed.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/**
 * h`<div class="x">${child}</div>`
 * Interpolated values are escaped by default. Use html`` to inject trusted markup,
 * or pass a Node to append it as a child.
 */
export function html(strings, ...values) {
  let out = '';
  for (let i = 0; i < strings.length; i += 1) {
    out += strings[i];
    if (i >= values.length) continue;
    const v = values[i];
    if (v == null || v === false) continue;
    if (Array.isArray(v)) out += v.map(safe).join('');
    else out += safe(v);
  }
  return raw(out);
}

function safe(v) {
  if (v && v.__trusted) return v.value;
  return esc(v);
}

export function raw(str) {
  return {
    __trusted: true,
    value: String(str == null ? '' : str),
    toString() {
      return this.value;
    },
  };
}

/** Mount an HTML string (or a trusted fragment) into an element. */
export function mount(el, markup) {
  el.innerHTML = markup == null ? '' : String(markup);
  return el;
}

// --- icons (Lucide, stroke-based) -------------------------------------------
const PATHS = {
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  mapPin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  building:
    '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkCircle:
    '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  shield:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  upload:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  up: '<path d="M11 11a5 5 0 0 0-5 5v6h11a2 2 0 0 0 2-1.73l1.24-7A2 2 0 0 0 18.26 11H14V5a3 3 0 0 0-3-3l-4 9z"/>',
  arrowUp: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
};

export function icon(name, size = 16, extraClass = '') {
  const path = PATHS[name];
  if (!path) return '';
  return raw(
    `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" ` +
      `stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ` +
      `aria-hidden="true">${path}</svg>`
  );
}
