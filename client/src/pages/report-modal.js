// "Report an issue" modal — form + map pin + optional photo.
import { html, esc, mount } from '../dom.js';
import { apiRequest } from '../api.js';
import { session, notifyFeedChanged } from '../session.js';
import { CATEGORIES, PRIORITIES } from '../format.js';
import { modal, bindModal, spinner } from '../components/ui.js';
import { mountMapPicker } from '../map.js';

export function openReportModal({ onCreated, onRequireAuth }) {
  if (!session.user) {
    onRequireAuth?.();
    return;
  }

  const root = document.createElement('div');
  document.body.appendChild(root);

  const state = {
    title: '',
    category: 'Pothole',
    priority: 'Medium',
    description: '',
    address: '',
    coords: { lat: 13.0604, lng: 80.2496 },
    photo: null,
    previewUrl: '',
    submitting: false,
    error: '',
    mapMounted: false,
  };

  function close() {
    root.remove();
  }

  function draw() {
    mount(
      root,
      modal({
        title: 'Report a Civic Issue',
        subtitle: 'Pin the location, attach a photo, and alert local authorities.',
        body: html`
          <form class="modal-body" id="report-form">
            ${state.error ? html`<div class="alert alert-error">${state.error}</div>` : ''}

            <div class="field">
              <label class="label" for="r-title">Issue Title *</label>
              <input class="input" id="r-title" type="text" required
                value="${state.title}"
                placeholder="e.g., Broken streetlight outside Central Park gate" />
            </div>

            <div class="form-grid">
              <div class="field">
                <label class="label" for="r-cat">Category *</label>
                <select class="select" id="r-cat">
                  ${CATEGORIES.map(
                    (c) =>
                      html`<option value="${c}" ${c === state.category ? 'selected' : ''}>${c}</option>`
                  )}
                </select>
              </div>
              <div class="field">
                <label class="label" for="r-prio">Severity / Priority</label>
                <select class="select" id="r-prio">
                  ${PRIORITIES.map(
                    (p) =>
                      html`<option value="${p}" ${p === state.priority ? 'selected' : ''}>${p}</option>`
                  )}
                </select>
              </div>
            </div>

            <div class="field">
              <label class="label" for="r-desc">Description *</label>
              <textarea class="textarea" id="r-desc" rows="3" required
                placeholder="Describe the issue, how long it has been there, and any safety hazards...">${state.description}</textarea>
            </div>

            <div class="field">
              <label class="label" for="r-addr">Location Address *</label>
              <input class="input" id="r-addr" type="text" required
                value="${state.address}"
                placeholder="Street name, landmark, neighborhood" />
            </div>

            <div class="field">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <label class="label">Click on map to drop exact pin</label>
                <span class="coords" id="r-coords">${state.coords.lat}, ${state.coords.lng}</span>
              </div>
              <div class="map-picker" id="r-map"></div>
            </div>

            <div class="field">
              <label class="label" for="r-photo">Photo Evidence (Optional)</label>
              <label class="upload-box">
                <span>${state.photo ? esc(state.photo.name) : 'Click to upload JPG, PNG, or WEBP (max 3MB)'}</span>
                <input id="r-photo" type="file" accept="image/*" />
              </label>
              ${state.previewUrl
                ? html`<img class="preview" src="${state.previewUrl}" alt="Preview" />`
                : ''}
            </div>

            <div class="form-actions">
              <button class="btn" type="button" data-close>Cancel</button>
              <button class="btn btn-accent" type="submit" ${state.submitting ? 'disabled' : ''}>
                ${state.submitting ? spinner('Submitting') : 'Submit Report'}
              </button>
            </div>
          </form>
        `,
      })
    );

    bindModal(root, close);

    // keep text fields in state so a redraw (e.g. after an error) doesn't lose input
    const bindInput = (sel, key) => {
      const input = root.querySelector(sel);
      input.addEventListener('input', () => {
        state[key] = input.value;
      });
    };
    bindInput('#r-title', 'title');
    bindInput('#r-desc', 'description');
    bindInput('#r-addr', 'address');

    root.querySelector('#r-cat').addEventListener('change', (e) => {
      state.category = e.target.value;
    });
    root.querySelector('#r-prio').addEventListener('change', (e) => {
      state.priority = e.target.value;
    });

    root.querySelector('#r-photo').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      state.photo = file;
      state.previewUrl = URL.createObjectURL(file);
      draw();
    });

    root.querySelector('#report-form').addEventListener('submit', handleSubmit);

    if (!state.mapMounted) {
      mountMapPicker(root.querySelector('#r-map'), {
        coords: state.coords,
        onChange: (coords) => {
          state.coords = coords;
          const label = root.querySelector('#r-coords');
          if (label) label.textContent = `${coords.lat}, ${coords.lng}`;
        },
      });
      state.mapMounted = true;
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    state.error = '';
    state.submitting = true;
    draw();
    root.querySelector('#r-coords').textContent = `${state.coords.lat}, ${state.coords.lng}`;

    try {
      const form = new FormData();
      form.append('title', state.title);
      form.append('category', state.category);
      form.append('priority', state.priority);
      form.append('description', state.description);
      form.append('address', state.address);
      form.append('lat', String(state.coords.lat));
      form.append('lng', String(state.coords.lng));
      if (state.photo) form.append('photo', state.photo);

      const data = await apiRequest('/api/issues', { method: 'POST', body: form });
      notifyFeedChanged();
      onCreated?.(data.issue);
      close();
    } catch (err) {
      state.error = err.message;
      state.submitting = false;
      draw();
    }
  }

  draw();
}
