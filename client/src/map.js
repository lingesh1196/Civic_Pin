// Leaflet map helpers — reused by the feed map, the report picker, and the detail view.
// Leaflet itself is loaded from a CDN in index.html as window.L.

const STATUS_COLORS = {
  Open: '#D97706',
  'In Progress': '#2563EB',
  Resolved: '#2D6A4F',
  Rejected: '#9F1239',
};

function L() {
  if (!window.L) throw new Error('Leaflet failed to load');
  return window.L;
}

/** Read-only cluster of status-coloured pins for the feed sidebar. */
export function mountIssueMap(el, { issues, onSelect }) {
  const leaflet = L();
  const map = leaflet.map(el, { zoomControl: true }).setView([13.04, 80.24], 12);

  leaflet
    .tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    })
    .addTo(map);

  const group = leaflet.layerGroup().addTo(map);
  const bounds = [];

  issues.forEach((issue) => {
    const lat = issue.location?.lat;
    const lng = issue.location?.lng;
    if (typeof lat !== 'number' || typeof lng !== 'number') return;

    bounds.push([lat, lng]);
    const color = STATUS_COLORS[issue.status] || '#57534E';

    const marker = leaflet.circleMarker([lat, lng], {
      radius: 9,
      fillColor: color,
      color: '#FFFDF9',
      weight: 2.5,
      opacity: 1,
      fillOpacity: 0.95,
    });

    const popup = document.createElement('div');
    popup.style.minWidth = '210px';
    popup.innerHTML = `
      <div style="font-family:var(--mono);font-size:10px;text-transform:uppercase;letter-spacing:0.05em;color:${color};margin-bottom:3px;">
        ${issue.category} · ${issue.status}
      </div>
      <div style="font-size:13px;font-weight:700;color:#18181B;margin-bottom:4px;line-height:1.3;">
        ${issue.title}
      </div>
      <div style="font-size:11px;color:#57534E;margin-bottom:10px;">${issue.location?.address || ''}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-family:var(--mono);font-size:11px;font-weight:600;color:#C84B31;">▲ ${issue.upvotes?.length || 0} votes</span>
        <button type="button" data-open style="font-size:11px;font-weight:600;color:#FFFDF9;background:#18181B;border:none;border-radius:6px;padding:4px 9px;cursor:pointer;">Open log</button>
      </div>
    `;

    popup.querySelector('[data-open]').addEventListener('click', () => onSelect(issue));
    marker.bindPopup(popup);
    marker.addTo(group);
  });

  if (bounds.length > 0) {
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
  }

  setTimeout(() => map.invalidateSize(), 60);
  return map;
}

/** Legend markup for the feed map panel. */
export function mapLegend() {
  return Object.entries(STATUS_COLORS)
    .map(
      ([label, color]) =>
        `<span class="legend-item"><span class="legend-dot" style="background:${color}"></span>${label}</span>`
    )
    .join('');
}

/** Interactive pin picker used by the report form. */
export function mountMapPicker(el, { coords, onChange }) {
  const leaflet = L();
  const map = leaflet.map(el).setView([coords.lat, coords.lng], 12);

  leaflet
    .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    })
    .addTo(map);

  const marker = leaflet
    .circleMarker([coords.lat, coords.lng], {
      radius: 9,
      fillColor: '#059669',
      color: '#ffffff',
      weight: 3,
      fillOpacity: 1,
    })
    .addTo(map);

  map.on('click', (e) => {
    const lat = Number(e.latlng.lat.toFixed(5));
    const lng = Number(e.latlng.lng.toFixed(5));
    marker.setLatLng([lat, lng]);
    onChange({ lat, lng });
  });

  setTimeout(() => map.invalidateSize(), 60);
  return map;
}
