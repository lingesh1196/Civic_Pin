// Shared display helpers: badges, ticket ids, relative time, categories.
import { html, esc } from './dom.js';

export const CATEGORIES = [
  'Pothole',
  'Garbage',
  'Streetlight',
  'Water Leak',
  'Drainage',
  'Traffic Signal',
  'Public Safety',
  'Other',
];

export const STATUSES = ['Open', 'In Progress', 'Resolved', 'Rejected'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

const STATUS_CLASS = {
  Open: 'badge-open',
  'In Progress': 'badge-progress',
  Resolved: 'badge-resolved',
  Rejected: 'badge-rejected',
};

export function statusBadge(status) {
  const cls = STATUS_CLASS[status] || '';
  return html`<span class="badge ${cls}">${status}</span>`;
}

export function priorityBadge(priority) {
  const cls =
    priority === 'Critical' ? 'priority-critical' : priority === 'High' ? 'priority-high' : '';
  return html`<span class="priority ${cls}">${priority} priority</span>`;
}

export function formatTicketId(id = '') {
  const num = String(id).replace(/[^0-9a-zA-Z]/g, '').slice(-4).toUpperCase();
  return `CP-${num || '001'}`;
}

export function timeAgo(dateString) {
  const diff = Date.now() - new Date(dateString).getTime();
  if (!Number.isFinite(diff)) return 'recently';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function categoryOptions(selected) {
  return CATEGORIES.map(
    (c) => `<option value="${esc(c)}"${c === selected ? ' selected' : ''}>${esc(c)}</option>`
  ).join('');
}

export function optionList(values, selected) {
  return values
    .map((v) => `<option value="${esc(v)}"${v === selected ? ' selected' : ''}>${esc(v)}</option>`)
    .join('');
}
