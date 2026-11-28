// Hearth Ledger — hand-rolled SVG charts. No library, no network.
// Every builder takes plain data and returns an SVG string.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

// Horizontal bars: [{label, value, max, tone}] — tone: ok | warn | over.
export function barChart(rows, { width = 640, rowH = 34, barH = 12 } = {}) {
  const height = rows.length * rowH + 8;
  const labelW = 118;
  const valueW = 64;
  const trackW = width - labelW - valueW - 16;
  const max = Math.max(1, ...rows.map((r) => r.max));
  const body = rows
    .map((r, i) => {
      const y = 8 + i * rowH;
      const w = Math.max(2, Math.round((r.value / max) * trackW));
      const fill = r.tone === 'over' ? '#b3382e' : r.tone === 'warn' ? '#d98e2b' : '#1d4a38';
      return `<text x="0" y="${y + 15}" class="chart-label">${esc(r.label)}</text>`
        + `<rect x="${labelW}" y="${y + 4}" width="${trackW}" height="${barH}" rx="6" fill="#e9e2d4"/>`
        + `<rect x="${labelW}" y="${y + 4}" width="${w}" height="${barH}" rx="6" fill="${fill}"/>`
        + `<text x="${labelW + trackW + 8}" y="${y + 15}" class="chart-value">${money(r.value)}</text>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Spending by category chart">${body}</svg>`;
}

// Donut: [{label, value, color}] — needs / wants / savings split.
export function donut(parts, { size = 220 } = {}) {
  const total = Math.max(1, parts.reduce((a, p) => a + p.value, 0));
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 14;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const rings = parts
    .map((p) => {
      const frac = p.value / total;
      const len = Math.max(0, frac * circ - (frac > 0 ? 2 : 0));
      const s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${p.color}" stroke-width="26" stroke-dasharray="${len.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>`;
      offset += frac * circ;
      return s;
    })
    .join('');
  const legend = parts
    .map((p) => `<li><span class="dot" style="background:${p.color}"></span>${esc(p.label)} — <strong>${money(p.value)}</strong> (${Math.round((p.value / total) * 100)}%)</li>`)
    .join('');
  return `<div class="donut-wrap"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Needs, wants and savings split">${rings}<text x="${cx}" y="${cy - 4}" text-anchor="middle" class="donut-total">${money(total)}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="donut-sub">spent</text></svg><ul class="legend">${legend}</ul></div>`;
}

// Progress ring: fraction 0..1, drawn as an SVG circle.
export function ring(frac, { size = 120, stroke = 12, color = '#1d4a38' } = {}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const done = Math.max(0, Math.min(1, frac)) * circ;
  const pct = Math.round(frac * 100);
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${pct} percent"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#e9e2d4" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${done.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" class="ring-pct">${pct}%</text></svg>`;
}
