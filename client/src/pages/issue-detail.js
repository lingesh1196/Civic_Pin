// Issue detail modal: photo, location, timeline, official note, and comments.
import { html, esc, mount, icon } from '../dom.js';
import { apiRequest } from '../api.js';
import { session, notifyFeedChanged } from '../session.js';
import { statusBadge, priorityBadge, timeAgo } from '../format.js';
import { modal, bindModal, spinner } from '../components/ui.js';

export function openIssueDetail(issue, { onUpdated, onRequireAuth }) {
  let current = issue;
  let commentText = '';
  let posting = false;
  let error = '';

  const root = document.createElement('div');
  document.body.appendChild(root);

  function close() {
    root.remove();
  }

  function draw() {
    mount(
      root,
      modal({
        title: current.title,
        body: html`
          <div class="modal-body" id="detail-body">
            <div class="detail-badges">
              ${statusBadge(current.status)} ${priorityBadge(current.priority)}
              <span class="chip">${current.category}</span>
            </div>

            ${current.photoUrl
              ? html`<img class="detail-photo" src="${esc(current.photoUrl)}" alt="${esc(current.title)}" />`
              : ''}

            <div class="info-bar">
              <div class="info-lines">
                <div class="info-address">${icon('mapPin', 16)} ${current.location?.address}</div>
                <div class="info-row">
                  <span class="inline-icon">${icon('building', 14)} ${current.department}</span>
                  <span class="inline-icon">${icon('user', 14)} Reported by ${current.reportedBy?.name}</span>
                  <span class="inline-icon">${icon('clock', 14)} ${timeAgo(current.createdAt)}</span>
                </div>
              </div>

              ${session.user
                ? html`
                  <button class="btn ${hasUpvoted() ? 'btn-accent' : 'btn-outline'}" data-upvote type="button">
                    ${icon('up', 18)}
                    <span>${hasUpvoted() ? 'Upvoted' : 'Upvote Priority'}</span>
                    <span class="chip-votes">${current.upvotes?.length || 0}</span>
                  </button>
                `
                : html`
                  <button class="btn btn-outline" data-require-auth type="button">
                    Sign in to upvote · ${current.upvotes?.length || 0}
                  </button>
                `}
            </div>

            <div>
              <h3 class="section-h">Description</h3>
              <p class="issue-desc" style="-webkit-line-clamp:initial;line-clamp:none">${current.description}</p>
            </div>

            ${current.resolutionNote
              ? html`
                <div class="note-box">
                  <h4>${icon('checkCircle', 16)} Official Authority Update</h4>
                  <p>${current.resolutionNote}</p>
                </div>
              `
              : ''}

            ${current.statusHistory?.length
              ? html`
                <div>
                  <h3 class="section-h" style="margin-bottom:0.75rem">Status Timeline</h3>
                  <ol class="timeline">
                    ${current.statusHistory.map(
                      (step) => html`
                        <li>
                          <span class="timeline-dot"></span>
                          <div class="timeline-head">
                            ${statusBadge(step.status)}
                            <span class="muted-xs">by ${step.updatedBy} · ${timeAgo(step.updatedAt)}</span>
                          </div>
                          ${step.note ? html`<p class="timeline-note">${step.note}</p>` : ''}
                        </li>
                      `
                    )}
                  </ol>
                </div>
              `
              : ''}

            <div class="section-block">
              <h3 class="section-h" style="margin-bottom:0.75rem">
                Community Discussion (${current.comments?.length || 0})
              </h3>

              <div class="comment-list">
                ${!current.comments?.length
                  ? html`<p class="empty-note">No comments yet. Share an update or add context.</p>`
                  : current.comments.map(
                      (c) => html`
                        <div class="comment${c.userRole === 'admin' ? ' is-official' : ''}">
                          <div class="comment-head">
                            <span class="comment-author">
                              ${c.userName}
                              ${c.userRole === 'admin'
                                ? html`<span class="official-tag">${icon('shield', 12)} Official</span>`
                                : ''}
                            </span>
                            <span class="muted-xs">${timeAgo(c.createdAt)}</span>
                          </div>
                          <p class="comment-text">${c.text}</p>
                        </div>
                      `
                    )}
              </div>

              ${error ? html`<div class="alert alert-error" style="margin-bottom:0.75rem">${error}</div>` : ''}

              <form class="comment-form" id="comment-form">
                <input class="input" id="comment-input" type="text"
                  value="${commentText}"
                  placeholder="${session.user ? 'Add a comment or status update...' : 'Sign in to join the discussion'}"
                  ${!session.user ? 'disabled' : ''} />
                <button class="btn btn-primary" type="submit"
                  ${posting || !commentText.trim() || !session.user ? 'disabled' : ''}>
                  ${posting ? spinner('') : icon('send', 16)} Post
                </button>
              </form>
            </div>
          </div>
        `,
      })
    );

    bindModal(root, close);

    const upvoteBtn = root.querySelector('[data-upvote]');
    if (upvoteBtn) upvoteBtn.addEventListener('click', handleUpvote);

    const requireAuthBtn = root.querySelector('[data-require-auth]');
    if (requireAuthBtn) {
      requireAuthBtn.addEventListener('click', () => {
        close();
        onRequireAuth?.();
      });
    }

    const input = root.querySelector('#comment-input');
    input.addEventListener('input', () => {
      commentText = input.value;
      const btn = root.querySelector('#comment-form button');
      btn.disabled = posting || !commentText.trim() || !session.user;
    });
    if (session.user) input.focus();

    root.querySelector('#comment-form').addEventListener('submit', handleComment);
  }

  function hasUpvoted() {
    return session.user ? current.upvotes?.includes(session.user.id) : false;
  }

  async function handleUpvote() {
    if (!session.user) {
      close();
      onRequireAuth?.();
      return;
    }
    try {
      const data = await apiRequest(`/api/issues/${current._id}/upvote`, { method: 'POST' });
      current = data.issue;
      draw();
      onUpdated?.(current);
      notifyFeedChanged();
    } catch (err) {
      error = err.message;
      draw();
    }
  }

  async function handleComment(e) {
    e.preventDefault();
    if (!session.user) {
      close();
      onRequireAuth?.();
      return;
    }
    if (!commentText.trim()) return;

    posting = true;
    error = '';
    draw();
    try {
      const data = await apiRequest(`/api/issues/${current._id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text: commentText }),
      });
      current = data.issue;
      commentText = '';
      posting = false;
      draw();
      onUpdated?.(current);
      notifyFeedChanged();
    } catch (err) {
      error = err.message;
      posting = false;
      draw();
    }
  }

  draw();
}
