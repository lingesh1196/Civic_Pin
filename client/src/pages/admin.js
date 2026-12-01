// Admin dispatch queue: triage by upvotes, inspect, update status, delete.
import { html, esc, mount, icon } from '../dom.js';
import { apiRequest } from '../api.js';
import { session } from '../session.js';
import {
  STATUSES,
  PRIORITIES,
  statusBadge,
  priorityBadge,
  formatTicketId,
  timeAgo,
} from '../format.js';
import { modal, bindModal, spinner } from '../components/ui.js';
import { openIssueDetail } from './issue-detail.js';

export async function renderAdmin(root, { navigate }) {
  if (!session.user || session.user.role !== 'admin') {
    navigate('/auth', { replace: true });
    return {};
  }

  const state = { issues: [], stats: null, statusFilter: 'All', feedback: '', loading: true };

  function draw() {
    const filtered =
      state.statusFilter === 'All'
        ? state.issues
        : state.issues.filter((i) => i.status === state.statusFilter);

    mount(
      root,
      html`
        <div class="wrap page">
          <div class="stack gap-2 rule-bottom">
            <h1 class="page-title">Admin dispatch</h1>
            <p class="lede" style="font-size:15px">
              Review resident reports, inspect photos, reply to comments, and update repair status.
            </p>
            ${state.stats
              ? html`
                <p class="muted-sm">
                  <strong>${state.stats.total}</strong> total —
                  <strong style="color:var(--amber)">${state.stats.open}</strong> open,
                  <strong style="color:var(--blue)">${state.stats.inProgress}</strong> in progress,
                  <strong style="color:var(--green)">${state.stats.resolved}</strong> resolved.
                </p>
              `
              : ''}
          </div>

          ${state.feedback
            ? html`<div class="alert ${state.feedback.startsWith('Error:') ? 'alert-error' : 'alert-ok'}">
                ${state.feedback}
              </div>`
            : ''}

          <div class="toolbar">
            <div class="tabs">
              ${['All', ...STATUSES].map(
                (st) => html`
                  <button class="tab ${state.statusFilter === st ? 'is-active' : ''}"
                    data-filter="${esc(st)}" type="button">${st}</button>
                `
              )}
            </div>
            <span class="muted-xs">
              Showing ${filtered.length} ${filtered.length === 1 ? 'report' : 'reports'}
            </span>
          </div>

          ${state.loading
            ? html`<div class="loading">Loading queue...</div>`
            : filtered.length === 0
              ? html`<div class="empty"><h3>Nothing in this bucket.</h3></div>`
              : html`<div class="queue">${filtered.map(queueRow)}</div>`}
        </div>
      `
    );

    root.querySelectorAll('[data-filter]').forEach((b) =>
      b.addEventListener('click', () => {
        state.statusFilter = b.dataset.filter;
        draw();
      })
    );

    root.querySelectorAll('[data-view]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        viewIssue(b.dataset.view);
      })
    );

    root.querySelectorAll('[data-edit]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const issue = state.issues.find((i) => i._id === b.dataset.edit);
        openEdit(issue);
      })
    );

    root.querySelectorAll('[data-delete]').forEach((b) =>
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        await handleDelete(b.dataset.delete);
      })
    );
  }

  function queueRow(issue) {
    return html`
      <div class="queue-row">
        <div class="queue-main" data-view="${esc(issue._id)}">
          ${issue.photoUrl
            ? html`<img class="queue-photo" src="${esc(issue.photoUrl)}" alt="${esc(issue.title)}" />`
            : ''}
          <div class="queue-info">
            <div class="queue-title-line">
              <span class="ticket">#${esc(formatTicketId(issue._id))}</span>
              <span class="queue-title">${issue.title}</span>
            </div>
            <div class="queue-meta">
              <span>${issue.location?.address}</span>
              <span>·</span>
              <strong>${issue.category}</strong>
              <span class="dept">(${issue.department})</span>
            </div>
            <div class="queue-meta">
              <span>Filed ${timeAgo(issue.createdAt)} by ${issue.reportedBy?.name}</span>
              <span>·</span>
              <span>${issue.comments?.length || 0} comments</span>
            </div>
          </div>
        </div>

        <div class="queue-actions">
          <span class="vote-chip">▲ ${issue.upvotes?.length || 0}</span>
          ${priorityBadge(issue.priority)} ${statusBadge(issue.status)}
          <div class="queue-buttons">
            <button class="btn btn-sm btn-outline" data-view="${esc(issue._id)}" type="button">View</button>
            <button class="btn btn-sm btn-primary" data-edit="${esc(issue._id)}" type="button">Update</button>
            <button class="btn-link-danger" data-delete="${esc(issue._id)}" type="button">Delete</button>
          </div>
        </div>
      </div>
    `;
  }

  async function loadAll() {
    try {
      const [issuesRes, statsRes] = await Promise.all([
        apiRequest('/api/issues?sort=upvotes'),
        apiRequest('/api/stats'),
      ]);
      state.issues = issuesRes.issues || [];
      state.stats = statsRes;
    } catch (err) {
      state.feedback = `Error: ${err.message}`;
    }
    state.loading = false;
    draw();
  }

  function viewIssue(id) {
    const issue = state.issues.find((i) => i._id === id);
    if (!issue) return;
    openIssueDetail(issue, {
      onRequireAuth: () => navigate('/auth'),
      onUpdated: (updated) => {
        state.issues = state.issues.map((i) => (i._id === updated._id ? updated : i));
        draw();
      },
    });
  }

  function openEdit(issue) {
    if (!issue) return;
    const draft = { ...issue };
    const holder = document.createElement('div');
    document.body.appendChild(holder);

    const close = () => holder.remove();

    function paint() {
      mount(
        holder,
        modal({
          title: `Update #${formatTicketId(draft._id)}`,
          headClass: 'serif',
          narrow: true,
          body: html`
            <form class="modal-body tight" id="edit-form">
              <div style="font-size:0.875rem;font-weight:600">${draft.title}</div>
              ${draft.photoUrl
                ? html`<img class="detail-photo" style="max-height:10rem" src="${esc(draft.photoUrl)}" alt="${esc(draft.title)}" />`
                : ''}

              <div class="form-grid">
                <div class="field">
                  <label class="label label-sm" for="e-status">Status</label>
                  <select class="select" id="e-status">
                    ${STATUSES.map(
                      (s) => html`<option value="${s}" ${s === draft.status ? 'selected' : ''}>${s}</option>`
                    )}
                  </select>
                </div>
                <div class="field">
                  <label class="label label-sm" for="e-prio">Priority</label>
                  <select class="select" id="e-prio">
                    ${PRIORITIES.map(
                      (p) => html`<option value="${p}" ${p === draft.priority ? 'selected' : ''}>${p}</option>`
                    )}
                  </select>
                </div>
              </div>

              <div class="field">
                <label class="label label-sm" for="e-dept">Assigned department</label>
                <input class="input" id="e-dept" type="text" value="${draft.department || ''}" />
              </div>

              <div class="field">
                <label class="label label-sm" for="e-note">Official update / resolution note</label>
                <textarea class="textarea" id="e-note" rows="3"
                  placeholder="Share crew dispatch details or resolution confirmation...">${draft.resolutionNote || ''}</textarea>
              </div>

              <div class="form-actions">
                <button class="btn" type="button" data-close>Cancel</button>
                <button class="btn btn-primary" type="submit">Save update</button>
              </div>
            </form>
          `,
        })
      );

      bindModal(holder, close);

      holder.querySelector('#e-status').addEventListener('change', (e) => (draft.status = e.target.value));
      holder.querySelector('#e-prio').addEventListener('change', (e) => (draft.priority = e.target.value));
      holder.querySelector('#e-dept').addEventListener('input', (e) => (draft.department = e.target.value));
      holder.querySelector('#e-note').addEventListener('input', (e) => (draft.resolutionNote = e.target.value));
      holder.querySelector('#edit-form').addEventListener('submit', save);
    }

    async function save(e) {
      e.preventDefault();
      const btn = holder.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.innerHTML = spinner('Saving');
      try {
        await apiRequest(`/api/issues/${draft._id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: draft.status,
            priority: draft.priority,
            department: draft.department,
            resolutionNote: draft.resolutionNote,
          }),
        });
        close();
        state.feedback = `Updated "${draft.title}" to ${draft.status}.`;
        await loadAll();
      } catch (err) {
        state.feedback = `Error: ${err.message}`;
        close();
        draw();
      }
    }

    paint();
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this civic issue report permanently?')) return;
    try {
      await apiRequest(`/api/issues/${id}`, { method: 'DELETE' });
      state.feedback = 'Report deleted.';
      await loadAll();
    } catch (err) {
      state.feedback = `Error: ${err.message}`;
      draw();
    }
  }

  draw();
  await loadAll();
  return {};
}
