// Home feed: filterable report list with an optional live pin map.
import { html, esc, raw } from '../dom.js';
import { apiRequest } from '../api.js';
import { session, notifyFeedChanged } from '../session.js';
import { CATEGORIES, statusBadge, priorityBadge, formatTicketId, timeAgo } from '../format.js';
import { mountIssueMap, mapLegend } from '../map.js';
import { openReportModal } from './report-modal.js';
import { openIssueDetail } from './issue-detail.js';

const STATUS_TABS = ['All', 'Open', 'In Progress', 'Resolved'];

export async function renderHome(root, { navigate }) {
  const state = {
    issues: [],
    stats: null,
    loading: true,
    showMap: false,
    search: '',
    category: 'All',
    status: 'All',
    sort: 'upvotes',
    hoveredId: null,
  };

  root.innerHTML = html`
    <div class="wrap page">
      <section class="stack gap-2 rule-bottom">
        <h1 class="page-title">Local civic issues reported by residents</h1>
        <p class="lede">
          Potholes, uncollected garbage, broken streetlights, and water leaks. Upvote the ones
          affecting your street so local teams fix them first.
        </p>
        <p class="muted-sm" id="stat-line"></p>
      </section>

      <section class="toolbar">
        <div class="tabs" id="status-tabs"></div>
        <div class="controls">
          <input class="input" id="search" type="text" placeholder="Search street or issue..." />
          <select class="select" id="category" aria-label="Filter by category"></select>
          <select class="select" id="sort" aria-label="Sort reports">
            <option value="upvotes">Most upvoted</option>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
          <button class="btn btn-outline" id="toggle-map" type="button">Show map</button>
          <a class="btn btn-accent" href="#/motion">Watch Main Video</a>
          <a class="btn btn-outline-rust" href="#/database">Database Video</a>
        </div>
      </section>

      <section id="feed"></section>
    </div>
  `;

  const tabsEl = root.querySelector('#status-tabs');
  const catEl = root.querySelector('#category');
  const searchEl = root.querySelector('#search');
  const sortEl = root.querySelector('#sort');
  const toggleMapEl = root.querySelector('#toggle-map');
  const feedEl = root.querySelector('#feed');
  const statEl = root.querySelector('#stat-line');

  catEl.innerHTML =
    `<option value="All">All categories</option>` +
    CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');

  // ---- filters ----
  function drawTabs() {
    tabsEl.innerHTML = STATUS_TABS.map(
      (t) =>
        `<button class="tab${state.status === t ? ' is-active' : ''}" data-status="${esc(t)}" type="button">${esc(t)}</button>`
    ).join('');
    tabsEl.querySelectorAll('[data-status]').forEach((b) =>
      b.addEventListener('click', () => {
        state.status = b.dataset.status;
        drawTabs();
        load();
      })
    );
  }

  let searchTimer = null;
  searchEl.addEventListener('input', () => {
    state.search = searchEl.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(load, 250); // debounce — one request per pause, not per keystroke
  });
  catEl.addEventListener('change', () => {
    state.category = catEl.value;
    load();
  });
  sortEl.addEventListener('change', () => {
    state.sort = sortEl.value;
    load();
  });
  toggleMapEl.addEventListener('click', () => {
    state.showMap = !state.showMap;
    toggleMapEl.textContent = state.showMap ? 'Hide map' : 'Show map';
    if (state.showMap) toggleMapEl.classList.replace('btn-outline', 'btn-primary');
    else toggleMapEl.classList.replace('btn-primary', 'btn-outline');
    drawFeed();
  });

  // ---- data ----
  async function load() {
    state.loading = true;
    drawFeed();
    try {
      const params = new URLSearchParams();
      if (state.category !== 'All') params.set('category', state.category);
      if (state.status !== 'All') params.set('status', state.status);
      if (state.search.trim()) params.set('search', state.search.trim());
      if (state.sort) params.set('sort', state.sort);

      const [issuesRes, statsRes] = await Promise.all([
        apiRequest(`/api/issues?${params.toString()}`),
        apiRequest('/api/stats'),
      ]);
      state.issues = issuesRes.issues || [];
      state.stats = statsRes;
    } catch (err) {
      console.error('Failed to load issues:', err);
      feedEl.innerHTML = html`<div class="alert alert-error">Could not load reports: ${err.message}</div>`;
      state.loading = false;
      return;
    }
    state.loading = false;
    drawStats();
    drawFeed();
  }

  function drawStats() {
    const s = state.stats;
    if (!s) return;
    statEl.innerHTML = html`
      <strong>${s.total}</strong> reports filed —
      <strong style="color:var(--amber)">${s.open}</strong> open,
      <strong style="color:var(--blue)">${s.inProgress}</strong> in progress,
      <strong style="color:var(--green)">${s.resolved}</strong> resolved (${s.resolutionRate}%
      fixed).
    `;
  }

  function sortList(list) {
    if (state.sort === 'upvotes') {
      return [...list].sort((a, b) => (b.upvotes?.length || 0) - (a.upvotes?.length || 0));
    }
    return list;
  }

  // ---- rendering ----
  function issueRow(issue) {
    const voted = session.user ? issue.upvotes?.includes(session.user.id) : false;
    return html`
      <article class="issue-row${state.hoveredId === issue._id ? ' is-highlighted' : ''}" data-issue="${esc(issue._id)}">
        <button class="vote${voted ? ' is-voted' : ''}" data-upvote="${esc(issue._id)}" type="button"
          title="${voted ? 'Remove upvote' : 'Upvote this issue'}">
          <div class="vote-arrow">▲</div>
          <div class="vote-count">${issue.upvotes?.length || 0}</div>
        </button>

        <div class="issue-body">
          <div class="issue-meta">
            ${statusBadge(issue.status)}
            <strong>${issue.category}</strong>
            <span>·</span>
            ${priorityBadge(issue.priority)}
            <span>·</span>
            <span>#${esc(formatTicketId(issue._id))}</span>
          </div>

          <h3 class="issue-title">${issue.title}</h3>
          <p class="issue-desc">${issue.description}</p>

          <div class="issue-foot">
            <span class="issue-address">${issue.location?.address}</span>
            <span>·</span>
            <span>Reported by ${issue.reportedBy?.name}</span>
            <span>·</span>
            <span>${issue.comments?.length || 0} comments</span>
            <span>·</span>
            <span>${timeAgo(issue.createdAt)}</span>
          </div>
        </div>

        ${issue.photoUrl ? html`<img class="issue-thumb" src="${esc(issue.photoUrl)}" alt="${esc(issue.title)}" onerror="this.style.display='none'" />` : ''}
      </article>
    `;
  }

  function drawFeed() {
    if (state.loading) {
      feedEl.innerHTML = html`<div class="loading">Loading reports...</div>`;
      return;
    }

    if (state.issues.length === 0) {
      feedEl.innerHTML = html`
        <div class="empty">
          <h3>No reports match your filters.</h3>
          <p>Try clearing your search or switching tabs.</p>
        </div>
      `;
      return;
    }

    const list = sortList(state.issues);

    feedEl.innerHTML = html`
      <div class="feed-layout${state.showMap ? ' with-map' : ''}">
        <div class="issue-list">
          ${list.map(issueRow)}
        </div>
        ${state.showMap
          ? html`<div class="map-sticky">
              <div class="map-panel">
                <div class="map-panel-head">
                  <span class="map-panel-title">Live Pin Map (${list.length})</span>
                  <div class="map-legend">${raw(mapLegend())}</div>
                </div>
                <div class="map-canvas" id="feed-map"></div>
              </div>
            </div>`
          : ''}
      </div>
    `;

    // row interactions
    feedEl.querySelectorAll('[data-issue]').forEach((row) => {
      const id = row.dataset.issue;
      const issue = state.issues.find((i) => i._id === id);

      row.addEventListener('click', () => openDetail(issue));
      row.addEventListener('mouseenter', () => {
        state.hoveredId = id;
        row.classList.add('is-highlighted');
      });
      row.addEventListener('mouseleave', () => {
        state.hoveredId = null;
        row.classList.remove('is-highlighted');
      });

      const voteBtn = row.querySelector('[data-upvote]');
      if (voteBtn) {
        voteBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          handleUpvote(id);
        });
      }
    });

    if (state.showMap) {
      const mapHost = feedEl.querySelector('#feed-map');
      mountIssueMap(mapHost, { issues: list, onSelect: (issue) => openDetail(issue) });
    }
  }

  function openDetail(issue) {
    if (!issue) return;
    openIssueDetail(issue, {
      onRequireAuth: () => navigate('/auth'),
      onUpdated: (updated) => {
        state.issues = state.issues.map((i) => (i._id === updated._id ? updated : i));
        if (state.sort === 'upvotes') state.issues = sortList(state.issues);
        drawFeed();
        apiRequest('/api/stats').then((s) => {
          state.stats = s;
          drawStats();
        });
        notifyFeedChanged();
      },
    });
  }

  async function handleUpvote(issueId) {
    if (!session.user) {
      navigate('/auth');
      return;
    }
    try {
      const data = await apiRequest(`/api/issues/${issueId}/upvote`, { method: 'POST' });
      state.issues = state.issues.map((i) => (i._id === issueId ? data.issue : i));
      if (state.sort === 'upvotes') state.issues = sortList(state.issues);
      drawFeed();
      apiRequest('/api/stats').then((s) => {
        state.stats = s;
        drawStats();
      });
    } catch (err) {
      console.error('Upvote failed:', err);
    }
  }

  drawTabs();
  await load();

  // "Report an issue" from the navbar lands here
  return {
    openReport() {
      openReportModal({
        onCreated: () => load(),
        onRequireAuth: () => navigate('/auth'),
      });
    },
  };
}
