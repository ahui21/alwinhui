// Shared chart toolkit for the San Diego Election Atlas. Plain D3 v7 (global `d3`), no build step.
// Every chart draws at real pixel size inside a .fig box and redraws on resize.

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = {
  int: d3.format(','),
  pct: v => v == null || isNaN(v) ? '–' : d3.format('.1f')(v) + '%',
  pct0: v => v == null || isNaN(v) ? '–' : d3.format('.0f')(v) + '%',
  // margin in points, R positive: "R+4.2" / "D+4.2" / "Even"
  margin: v => v == null || isNaN(v) ? '–' : Math.abs(v) < 0.05 ? 'Even' : (v > 0 ? 'R+' : 'D+') + d3.format('.1f')(Math.abs(v)),
  shift: v => v == null || isNaN(v) ? '–' : Math.abs(v) < 0.05 ? 'no change' : (v > 0 ? 'R+' : 'D+') + d3.format('.1f')(Math.abs(v)),
  signed: v => (v > 0 ? '+' : v < 0 ? '−' : '') + d3.format('.1f')(Math.abs(v)),
  k: v => v >= 1e6 ? d3.format('.2~f')(v / 1e6) + 'M' : v >= 1e4 ? d3.format('.0f')(v / 1e3) + 'k' : d3.format(',')(Math.round(v)),
  date: s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) },
};

// ---------- sentence case for upper-case ballot titles ("THREE STRIKES LAW. REPEAT FELONY OFFENDERS" -> "Three strikes law. Repeat felony offenders").
// Only all-caps words change; acronyms and measure letters stay upper case, and `keep` (plus a few place names) get their case back.
const ACRONYM = new Set('SDUSD MTS MTDB SANDAG CA US USA II III IV AB SB ACA SCA SD SDSU CSU UC CSD MWD SFID TOT ZEV DNA HIV BART SDG&E PUC K-12'.split(' '));
const PLACES = ['San Diego', 'California', 'Chula Vista', 'National City', 'Otay Mesa', 'Imperial Beach', 'Lilac Hills Ranch', 'Miramar', 'Mission Valley', 'Escondido', 'Oceanside', 'Carlsbad', 'Encinitas', 'Coronado', 'Del Mar', 'El Cajon', 'La Mesa', 'Lemon Grove', 'Poway', 'San Marcos', 'Santee', 'Solana Beach', 'Vista', 'Grossmont', 'Cuyamaca', 'Palomar', 'MiraCosta', 'Sweetwater', 'Fallbrook', 'Ramona', 'Borrego Springs', 'Medi-Cal', 'Legislature', 'Constitution', 'Indian'];
export function sentence(s, keep = []) {
  let t = String(s ?? '').replace(/[A-Za-z][A-Za-z0-9&'’]*/g, (w, i, all) => {
    if (/\b(prop|props|proposition|meas|measure)\s+$/i.test(all.slice(Math.max(0, i - 13), i)) && w.length <= 2) return w.toUpperCase();
    if (w !== w.toUpperCase()) return w;
    if (ACRONYM.has(w)) return w;
    if (w.length === 1) return w === 'A' && /^\s+[A-Za-z]{2}/.test(all.slice(i + 1)) ? 'a' : w; // the article, not an initial (S.D.)
    return w.toLowerCase();
  });
  for (const p of [...keep, ...PLACES]) if (p) t = t.replace(new RegExp('\\b' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi'), p);
  return t.replace(/(^|[.:!?]\s+|\s[-–]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase());
}

// ---------- title case for names and places in upper case ("CARL DEMAIO" -> "Carl DeMaio", "NCFUA SUBAREA II" -> "NCFUA Subarea II").
// Words already in mixed case ("McCann", "DeMaio") are kept; Mc and O' get their second capital; acronyms, Roman numerals and
// NAMES (plus `keep`) keep their capitals. ponytail: De/La/Mac names are a list, because "Dennis", "Lane" and "Mack" look the same.
const NAMES = ['DeMaio', 'LaCava', 'NCFUA', 'CPA', 'SDCCD', 'SDUSD', 'GCCCD'];
const SMALL = new Set('a an and as at by for in of on or the to vs'.split(' '));
export function titleCase(s, keep = []) {
  const fix = new Map([...NAMES, ...keep].map(n => [n.toLowerCase(), n]));
  return String(s ?? '').replace(/[A-Za-z][A-Za-z'’]*/g, (w, i, all) => {
    const lo = w.toLowerCase(), up = w.toUpperCase();
    if (/\d/.test(all[i - 1] || '')) return lo; // ordinal suffix: 3rd, 21st, 4th
    if (fix.has(lo)) return fix.get(lo);
    if (/[a-z][A-Z]/.test(w)) return w; // already mixed case
    if (ACRONYM.has(up) && (w === up || up.length > 1)) return up;
    if (/^(ii|iii|iv|vi|vii|viii|ix|xi|xii)$/i.test(w)) return up;
    if (w.length === 1) return /^\s+[A-Za-z]{2}/.test(all.slice(i + 1)) && i > 0 && lo === 'a' ? 'a' : up; // the article, not an initial
    if (i > 0 && SMALL.has(lo) && !/[:.]\s*$/.test(all.slice(0, i))) return lo;
    return lo.replace(/^(mc|o['’])([a-z])/, (m, a, b) => a[0].toUpperCase() + a.slice(1) + b.toUpperCase()).replace(/^[a-z]/, c => c.toUpperCase());
  });
}

// ---------- data loading with real progress (bytes received)
const cache = new Map();
let loaded = 0, pending = 0;
const bar = () => document.getElementById('loadbar');
export async function load(name) {
  if (cache.has(name)) return cache.get(name);
  pending++;
  const p = (async () => {
    const r = await fetch(new URL('../data/' + name + '.json', import.meta.url));
    if (!r.ok) throw new Error(name + ': HTTP ' + r.status);
    const reader = r.body.getReader(); const chunks = []; let n = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      chunks.push(value); n += value.length; loaded += value.length;
      const b = bar(); if (b) b.textContent = 'Loading data… ' + (loaded / 1e6).toFixed(1) + ' MB';
    }
    const all = new Uint8Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length }
    return JSON.parse(new TextDecoder().decode(all));
  })().finally(() => { if (!--pending) { const b = bar(); if (b) b.textContent = '' } }); // the pill shows only while something downloads
  cache.set(name, p);
  return p;
}
export async function tryLoad(name) { try { return await load(name) } catch (e) { console.warn(e); return null } }

// ---------- colour
// Diverging blue (Democratic) <-> red (Republican), neutral grey midpoint; margin in points, R positive.
const DIV = ['#0e3d7e', '#1b64be', '#519ced', '#a9cdf4', '#ececec', '#f5b5ae', '#e8645d', '#c42b2c', '#83171a'];
const divInterp = d3.interpolateRgbBasis(DIV);
export const marginColor = (v, cap = 40) => v == null || isNaN(v) ? 'var(--nodata)' : divInterp(0.5 + Math.max(-1, Math.min(1, v / cap)) / 2);
// Coalition lean (nonpartisan offices): a correlation, NOT party, so it never uses party blue/red. Purple = winner's vote rises
// where the Democratic top-of-ticket vote rises; orange = where the Republican one rises. lean in [-1, 1].
const LEAN = d3.interpolateRgbBasis(['#e66101', '#fdb863', '#ececec', '#b2abd2', '#5e3c99']);
export const leanColor = v => v == null || isNaN(v) ? 'var(--nodata)' : LEAN(0.5 + Math.max(-1, Math.min(1, v)) / 2);
// Reserved non-party colours: --yes (teal) for yes / leader won / the highlighted series; --no (amber) for no / came from behind.
// The populated western county (coast to the foothills): detail maps fit to this so the South Bay and Mid-City are legible.
export const METRO = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[-117.42, 32.53], [-117.42, 33.30], [-116.80, 33.30], [-116.80, 32.53], [-117.42, 32.53]]] } };
export const seqColor = (t, from = '#eef3f8', to = '#0f4a96') => d3.interpolateRgb(from, to)(Math.max(0, Math.min(1, t)));

// ---------- figure scaffolding
export function fig(el, draw, { height } = {}) {
  if (typeof el === 'string') el = $(el);
  if (!el) return;
  if (height) el.style.height = height + 'px';
  // screen readers get the figure's finding as the chart's name; the numbers are in the tooltips, notes and tables
  if (!el.hasAttribute('role')) { el.setAttribute('role', 'img'); el.setAttribute('aria-label', el.getAttribute('aria-label') || el.closest('figure')?.querySelector('h3')?.textContent || 'Chart') }
  let svg = el.querySelector('svg.plot');
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.classList.add('plot'); el.appendChild(svg) }
  let last = 0;
  const run = () => { const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return; if (W === last && el._drawn) return; last = W; el._drawn = 1; draw(d3.select(svg).attr('viewBox', `0 0 ${W} ${H}`), W, H) };
  el._redraw = () => { last = 0; run() };
  // the observer always calls the latest draw, so a chart redrawn with new data does not get its old version back on resize
  el._run = run;
  if (!el._ro) { el._ro = new ResizeObserver(() => el._run()); el._ro.observe(el) }
  el._redraw();
  return el._redraw;
}

// ---------- tooltip (one per page)
let tipEl, shown = 0;
export function tip(html, ev) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'status'); document.body.appendChild(tipEl) }
  if (html == null) { tipEl.style.opacity = 0; return }
  shown = 1; tipEl.innerHTML = html; tipEl.style.opacity = 1;
  const pad = 14, w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + w > innerWidth - 8) x = ev.clientX - w - pad;
  if (y + h > innerHeight - 8) y = ev.clientY - h - pad;
  tipEl.style.transform = `translate(${Math.max(8, x)}px,${Math.max(8, y)}px)`;
}
export const hideTip = () => tip(null);
// Tap: every chart shows its tooltip on mousemove, so a click (or tap) replays itself as a mousemove at the same point;
// a tap on anything without a tooltip, or a scroll, closes it. Keyboard clicks (detail 0) are left alone.
document.addEventListener('click', e => {
  if (!e.detail) return;
  shown = 0;
  e.target.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: e.clientX, clientY: e.clientY }));
  if (!shown) hideTip();
});
addEventListener('scroll', () => { if (tipEl && tipEl.style.opacity !== '0') hideTip() }, { passive: true });

// ---------- legends (HTML, so text stays text)
export function divLegend(el, { cap = 40, title = 'Margin', left = 'Democratic lead', right = 'Republican lead', ticks } = {}) {
  if (typeof el === 'string') el = $(el);
  const t = ticks || [-cap, -cap / 2, 0, cap / 2, cap];
  const stops = d3.range(0, 1.0001, 0.1).map(s => `${marginColor((s - 0.5) * 2 * cap, cap)} ${Math.round(s * 100)}%`).join(',');
  el.innerHTML = `<div class="leg"><span class="lt">${esc(title)}</span><div class="ramp" style="background:linear-gradient(90deg,${stops})"></div>
  <div class="ticks">${t.map(v => `<span style="left:${(v + cap) / (2 * cap) * 100}%">${v === 0 ? 'Even' : (v < 0 ? 'D+' : 'R+') + Math.abs(v)}</span>`).join('')}</div>
  <div class="ends"><span>${esc(left)}</span><span>${esc(right)}</span></div></div>`;
}
// Coalition lean (a correlation, not party): purple on the left, so it agrees with "Republican = right".
export function leanLegend(el) {
  if (typeof el === 'string') el = $(el);
  el.innerHTML = `<div class="leg"><span class="lt">Coalition lean (not party)</span><div class="ramp" style="background:linear-gradient(90deg,${d3.range(0, 1.0001, 0.1).map(t => leanColor(1 - 2 * t) + ' ' + Math.round(t * 100) + '%').join(',')})"></div>
  <div class="ends"><span>+1: moves with Democratic vote</span><span>−1: moves with Republican vote</span></div></div>`;
}
export function seqLegend(el, { title, min, max, from, to, f = v => v }) {
  if (typeof el === 'string') el = $(el);
  el.innerHTML = `<div class="leg"><span class="lt">${esc(title)}</span><div class="ramp" style="background:linear-gradient(90deg,${seqColor(0, from, to)},${seqColor(1, from, to)})"></div>
  <div class="ends"><span>${esc(f(min))}</span><span>${esc(f(max))}</span></div></div>`;
}

// ---------- choropleth map
// geo: FeatureCollection; key(feature) -> id; value(id) -> number|null; color(v); label(id, v, f) -> tooltip html
export function choropleth(el, { geo, key, value, color, label, context, onClick, height = 520, fitTo, highlight, annotate }) {
  return fig(el, (svg, W, H) => {
    svg.selectAll('*').remove();
    svg.style('overflow', fitTo ? 'hidden' : null);
    const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], fitTo || geo);
    const path = d3.geoPath(proj);
    svg.append('g').selectAll('path.f').data(geo.features).join('path').attr('class', 'f')
      .attr('d', path).attr('fill', f => color(value(key(f)))).attr('stroke', 'var(--surface)').attr('stroke-width', 0.5)
      .style('cursor', onClick ? 'pointer' : null)
      .on('mousemove', (ev, f) => { const id = key(f); tip(label(id, value(id), f), ev) })
      .on('mouseleave', hideTip)
      .on('click', (ev, f) => onClick && onClick(key(f), f));
    if (context) for (const c of context) if (c.geo) svg.append('path').datum(c.geo).attr('d', path).attr('fill', 'none')
      .attr('stroke', c.stroke || 'var(--ink)').attr('stroke-width', c.width || 1).attr('stroke-opacity', c.opacity ?? 0.6).attr('pointer-events', 'none');
    if (highlight) { const hs = geo.features.filter(f => highlight(key(f))); svg.append('g').selectAll('path').data(hs).join('path').attr('d', path).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-width', 2).attr('pointer-events', 'none') }
    if (annotate) annotate(svg, proj, W, H, path);
  }, { height });
}

// ---------- Dorling bubble map: one circle per unit at its place, area = size, so the picture weighs voters, not acres
export function dorling(el, { geo, key, value, size, color, label, onClick, height = 520, labelTop = 10, name = id => id, annotate }) {
  return fig(el, (svg, W, H) => {
    svg.selectAll('*').remove();
    const proj = d3.geoMercator().fitExtent([[30, 30], [W - 30, H - 30]], geo);
    const nodes = geo.features.map(f => { const id = key(f), [x, y] = proj([f.properties.cx, f.properties.cy]); return { id, x, y, x0: x, y0: y, s: size(id) || 0 } }).filter(n => n.s > 0);
    const tot = d3.sum(nodes, n => n.s), k = Math.sqrt(W * H * 0.22 / (Math.PI * tot));
    nodes.forEach(n => n.r = Math.max(2, Math.sqrt(n.s) * k));
    const sim = d3.forceSimulation(nodes).force('x', d3.forceX(n => n.x0).strength(0.08)).force('y', d3.forceY(n => n.y0).strength(0.08)).force('c', d3.forceCollide(n => n.r + 1).iterations(3)).stop();
    for (let i = 0; i < 260; i++) sim.tick();
    nodes.forEach(n => { n.x = Math.max(n.r, Math.min(W - n.r, n.x)); n.y = Math.max(n.r, Math.min(H - n.r, n.y)) });
    svg.append('g').selectAll('circle').data(nodes).join('circle').attr('cx', n => n.x).attr('cy', n => n.y).attr('r', n => n.r)
      .attr('fill', n => color(value(n.id))).attr('stroke', 'var(--surface)').attr('stroke-width', 1).style('cursor', onClick ? 'pointer' : null)
      .on('mousemove', (ev, n) => tip(label(n.id, value(n.id)), ev)).on('mouseleave', hideTip).on('click', (ev, n) => onClick && onClick(n.id));
    const placed = []; // biggest bubbles first; a label that would overlap one already drawn is dropped
    svg.append('g').selectAll('text').data([...nodes].sort((p, q) => q.r - p.r).slice(0, labelTop).filter(n => n.r > 16)).join('text').attr('class', 'maplab')
      .attr('x', n => n.x).attr('y', n => n.y + 4).attr('text-anchor', 'middle').style('font-size', '12px').text(n => name(n.id)).attr('pointer-events', 'none')
      .each(function () { let b = this.getBBox(); const dx = Math.max(0, 2 - b.x) - Math.max(0, b.x + b.width - W + 2); if (dx) { this.setAttribute('x', +this.getAttribute('x') + dx); b = this.getBBox() }
        if (placed.some(q => b.x < q.x + q.width + 3 && q.x < b.x + b.width + 3 && b.y < q.y + q.height && q.y < b.y + b.height)) this.remove(); else placed.push(b) });
    if (annotate) annotate(svg, proj, W, H, nodes);
  }, { height });
}

// ---------- line chart (multiple series, one y axis). series: [{id, label, values:[{x,y}], color, width, emph, dots}]
export function lines(el, { series, yLabel = '', yFmt = d => d, xTicks, yDomain, height = 320, band, zero = false, labelEnds = true, xFmt = d => d, hover = true, refLine, mark }) {
  return fig(el, (svg, W, H) => {
    svg.selectAll('*').remove();
    const m = { t: 18, r: labelEnds ? (W < 520 ? 74 : 128) : 16, b: 28, l: 46 };
    const xs = series.flatMap(s => s.values.map(v => v.x)), ys = series.flatMap(s => s.values.map(v => v.y)).filter(v => v != null);
    const x = d3.scaleLinear().domain(d3.extent(xs)).range([m.l, W - m.r]);
    let yd = yDomain || d3.extent(ys); if (zero) yd = [Math.min(0, yd[0]), Math.max(0, yd[1])];
    const y = d3.scaleLinear().domain(yd).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y);
    const xt = typeof xTicks === 'function' ? xTicks(W) : xTicks ? (W < 520 ? xTicks.filter((d, i) => i % 2 === 0) : xTicks) : null; // a function picks its own ticks per width
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(xt).ticks(W < 520 ? 4 : 8).tickFormat(xFmt).tickSize(0).tickPadding(8));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(yFmt).tickSize(0).tickPadding(6));
    if (yLabel) svg.append('text').attr('class', 'axlab').attr('x', m.l).attr('y', 11).text(yLabel);
    if (refLine != null) svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(refLine)).attr('y2', y(refLine));
    if (band) svg.append('path').datum(band).attr('fill', 'var(--band)').attr('d', d3.area().x(d => x(d.x)).y0(d => y(d.lo)).y1(d => y(d.hi)));
    const ln = d3.line().defined(d => d.y != null).x(d => x(d.x)).y(d => y(d.y));
    const order = [...series].sort((a, b) => (a.emph ? 1 : 0) - (b.emph ? 1 : 0));
    svg.append('g').selectAll('path').data(order).join('path').attr('fill', 'none').attr('stroke', s => s.color || 'var(--muted)')
      .attr('stroke-width', s => s.width || (s.emph ? 2.5 : 1.25)).attr('stroke-dasharray', s => s.dash || null).attr('stroke-opacity', s => s.emph === false ? 0.3 : 1).attr('stroke-linejoin', 'round').attr('d', s => ln(s.values));
    order.filter(s => s.dots).forEach(s => svg.append('g').selectAll('circle').data(s.values.filter(v => v.y != null)).join('circle').attr('cx', d => x(d.x)).attr('cy', d => y(d.y)).attr('r', 4).attr('fill', s.color).attr('stroke', 'var(--surface)').attr('stroke-width', 2));
    const mk = mark && series.find(s => s.id === mark.id)?.values.find(v => v.x === mark.x && v.y != null);
    if (mk) svg.append('circle').attr('cx', x(mk.x)).attr('cy', y(mk.y)).attr('r', 8).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-width', 2).attr('pointer-events', 'none');
    if (labelEnds) {
      const ends = series.filter(s => s.label && s.emph !== false).map(s => { const v = [...s.values].reverse().find(d => d.y != null); return v && { s, y: y(v.y) } }).filter(Boolean).sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
      svg.append('g').selectAll('text').data(ends).join('text').attr('class', 'endlab').attr('x', W - m.r + 8).attr('y', d => d.y + 4).text(d => d.s.label);
    }
    if (hover) {
      const xsU = [...new Set(xs)].sort((a, b) => a - b);
      const cross = svg.append('line').attr('class', 'cross').attr('y1', m.t).attr('y2', H - m.b).style('opacity', 0);
      svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', Math.max(0, W - m.l - m.r)).attr('height', Math.max(0, H - m.t - m.b)).attr('fill', 'transparent')
        .on('mousemove', ev => {
          const [px] = d3.pointer(ev); const xv = x.invert(px); const near = xsU.reduce((a, b) => Math.abs(b - xv) < Math.abs(a - xv) ? b : a);
          cross.attr('x1', x(near)).attr('x2', x(near)).style('opacity', 1);
          const rows = series.map(s => ({ s, v: s.values.find(v => v.x === near) })).filter(r => r.v && r.v.y != null).sort((a, b) => b.v.y - a.v.y).slice(0, 12);
          tip(`<b>${esc(xFmt(near))}</b>` + rows.map(r => `<div class="tr"><i style="background:${r.s.color || 'var(--muted)'}"></i>${esc(r.s.label || r.s.id)}<span>${esc(yFmt(r.v.y))}</span></div>`).join(''), ev);
        }).on('mouseleave', () => { cross.style('opacity', 0); hideTip() });
    }
  }, { height });
}

// ---------- horizontal rows with % width bars (HTML). rows: [{label, sub, value, color, title}]
export function barRows(el, rows, { max, f = fmt.pct, diverging = false } = {}) {
  if (typeof el === 'string') el = $(el);
  const mx = max ?? (d3.max(rows, r => Math.abs(r.value)) || 1);
  el.innerHTML = `<div class="rows${diverging ? ' div' : ''}">` + rows.map(r => {
    const w = Math.abs(r.value) / mx * (diverging ? 50 : 100);
    const style = diverging ? `width:${Math.min(50, w)}%;${r.value < 0 ? 'right:50%;left:auto' : 'left:50%'};background:${r.color || (r.value < 0 ? 'var(--dem)' : 'var(--rep)')}` : `width:${Math.min(100, w)}%;background:${r.color || 'var(--accent)'}`;
    return `<div class="row"${r.title ? ` title="${esc(r.title)}"` : ''}><span class="rl">${esc(r.label)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span><span class="rb"><i style="${style}"></i></span><span class="rv">${esc(f(r.value, r))}</span></div>`;
  }).join('') + '</div>';
}

// ---------- scatter. pts: [{x,y,r,color,label,id,html}]
export function scatter(el, { pts, xLabel, yLabel, xFmt = d => d, yFmt = d => d, height = 420, diag = false, zeroLines = false, labels = [], xDomain, yDomain, fit = false, onClick }) {
  return fig(el, (svg, W, H) => {
    svg.selectAll('*').remove();
    const m = { t: 22, r: 18, b: 40, l: 52 };
    const x = d3.scaleLinear().domain(xDomain || d3.extent(pts, p => p.x)).nice().range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain(yDomain || d3.extent(pts, p => p.y)).nice().range([H - m.b, m.t]);
    svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 520 ? 4 : 7).tickFormat(xFmt).tickSize(0).tickPadding(8));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(yFmt).tickSize(0).tickPadding(6));
    svg.append('text').attr('class', 'axlab').attr('x', W - m.r).attr('y', H - 6).attr('text-anchor', 'end').text(xLabel);
    svg.append('text').attr('class', 'axlab').attr('x', m.l).attr('y', 12).text(yLabel);
    const [x0, x1] = x.domain(), [y0, y1] = y.domain();
    if (zeroLines) { if (x0 < 0 && x1 > 0) svg.append('line').attr('class', 'ref').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', H - m.b); if (y0 < 0 && y1 > 0) svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)) }
    if (diag) { const a = Math.max(x0, y0), b = Math.min(x1, y1); svg.append('line').attr('class', 'ref').attr('x1', x(a)).attr('y1', y(a)).attr('x2', x(b)).attr('y2', y(b)) }
    if (fit && pts.length > 2) { const mx = d3.mean(pts, p => p.x), my = d3.mean(pts, p => p.y); const b = d3.sum(pts, p => (p.x - mx) * (p.y - my)) / d3.sum(pts, p => (p.x - mx) ** 2); svg.append('line').attr('class', 'fit').attr('x1', x(x0)).attr('x2', x(x1)).attr('y1', y(my + b * (x0 - mx))).attr('y2', y(my + b * (x1 - mx))) }
    const rMax = d3.max(pts, p => p.r || 0) || 1, rs = d3.scaleSqrt().domain([0, rMax]).range([0, W < 520 ? 9 : 14]);
    svg.append('g').selectAll('circle').data([...pts].sort((a, b) => (b.r || 0) - (a.r || 0))).join('circle')
      .attr('cx', p => x(p.x)).attr('cy', p => y(p.y)).attr('r', p => p.r ? Math.max(2.5, rs(p.r)) : 4).attr('fill', p => p.color || 'var(--accent)')
      .attr('fill-opacity', 0.85).attr('stroke', 'var(--surface)').attr('stroke-width', 1).style('cursor', onClick ? 'pointer' : null)
      .on('mousemove', (ev, p) => tip(p.html || esc(p.label), ev)).on('mouseleave', hideTip).on('click', (ev, p) => onClick && onClick(p));
    // direct labels in the order given: try six spots around the dot, keep the first that clears the plot edge and the
    // labels already placed, and drop the label if none does (the tooltip still has it)
    const lg = svg.append('g').attr('pointer-events', 'none'), placed = [];
    const hit = (a, b) => a.x < b.x + b.width + 2 && b.x < a.x + a.width + 2 && a.y < b.y + b.height && b.y < a.y + a.height;
    for (const id of labels) {
      const p = pts.find(q => q.id === id); if (!p) continue;
      const px = x(p.x), py = y(p.y), t = lg.append('text').attr('class', 'ptlab').text(p.label);
      const spots = [[7, -6, 'start'], [7, 15, 'start'], [-7, -6, 'end'], [-7, 15, 'end'], [0, -10, 'middle'], [0, 20, 'middle']];
      const ok = spots.some(([dx, dy, a]) => { t.attr('x', px + dx).attr('y', py + dy).attr('text-anchor', a); const b = t.node().getBBox();
        if (b.x < 2 || b.x + b.width > W - 2 || b.y < 0 || b.y + b.height > H - m.b || placed.some(q => hit(b, q))) return false; placed.push(b); return true });
      if (!ok) t.remove();
    }
  }, { height });
}

// ---------- dumbbell rows: one row per item, open dot = a, filled dot = b, optional tick = fin, value text at the right.
// rows: [{label, a, b, fin, ca, cb, html, bold}]. Chapters D and F share it; the last four options keep their small differences.
export function dumbbell(el, rows, { domain, ref, xFmt = d => d, val, rowH = 24, labelW = 190, legend, narrowLabelW = 140, valW = 58, legendAt = 'end', bStroke = ['var(--surface)', 1] }) {
  return fig(el, (svg, W, H) => {
    svg.selectAll('*').remove();
    const lw = W < 520 ? Math.min(narrowLabelW, labelW) : labelW, top = legend ? 40 : 26;
    const x = d3.scaleLinear().domain(domain).range([lw + 8, W - valW - 6]), nt = Math.max(2, Math.floor((W - lw - valW) / 55));
    svg.append('g').attr('class', 'grid').selectAll('line').data(x.ticks(nt)).join('line').attr('x1', x).attr('x2', x).attr('y1', top - 4).attr('y2', H);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${top - 8})`).call(d3.axisTop(x).ticks(nt).tickFormat(xFmt).tickSize(0).tickPadding(2));
    if (ref != null) svg.append('line').attr('class', 'ref').attr('x1', x(ref)).attr('x2', x(ref)).attr('y1', top - 4).attr('y2', H);
    if (legend) svg.append('text').attr('class', 'axlab').attr('x', legendAt === 'end' ? W - 2 : 0).attr('y', 11).attr('text-anchor', legendAt).text(legend);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${top + i * rowH + rowH / 2})`);
    g.append('rect').attr('x', 0).attr('y', -rowH / 2).attr('width', W).attr('height', rowH).attr('fill', 'transparent')
      .on('mousemove', (ev, r) => tip(r.html, ev)).on('mouseleave', hideTip);
    g.append('text').attr('class', 'rowlab').attr('x', lw).attr('y', 4).attr('text-anchor', 'end').style('font-size', '13px')
      .style('fill', r => r.bold ? 'var(--ink)' : null).style('font-weight', r => r.bold ? 600 : null).text(r => r.label)
      .each(function () { const t = d3.select(this); let s = t.text(); while (this.getComputedTextLength() > lw - 4 && s.length > 4) { s = s.slice(0, -2); t.text(s + '…') } });
    g.append('line').attr('x1', r => x(r.a)).attr('x2', r => x(r.b)).attr('stroke', 'var(--axis)').attr('stroke-width', 2).attr('pointer-events', 'none');
    g.filter(r => r.fin != null).append('line').attr('x1', r => x(r.fin)).attr('x2', r => x(r.fin)).attr('y1', -7).attr('y2', 7).attr('stroke', 'var(--ink)').attr('stroke-width', 1.5).attr('pointer-events', 'none');
    g.append('circle').attr('cx', r => x(r.a)).attr('r', 4.5).attr('fill', 'var(--surface)').attr('stroke', r => r.ca || 'var(--ink2)').attr('stroke-width', 1.6).attr('pointer-events', 'none');
    g.append('circle').attr('cx', r => x(r.b)).attr('r', 5).attr('fill', r => r.cb || 'var(--accent)').attr('stroke', bStroke[0]).attr('stroke-width', bStroke[1]).attr('pointer-events', 'none');
    if (val) g.append('text').attr('x', W - 2).attr('y', 4).attr('text-anchor', 'end').style('font-variant-numeric', 'tabular-nums').style('font-weight', 600).style('fill', 'var(--ink)').text(val).attr('pointer-events', 'none');
  }, { height: rows.length * rowH + (legend ? 46 : 32) });
}

// ---------- heat grid (rows x cols)
export function heat(el, { rows, cols, value, color, rowLabel = r => r, colLabel = c => c, cell = 14, labelW = 190, tipHtml }) {
  const H = rows.length * cell + 44;
  return fig(el, (svg, W) => {
    svg.selectAll('*').remove();
    const lw = W < 520 ? Math.min(118, labelW) : labelW;
    const cw = Math.max(3, (W - lw - 8) / cols.length);
    const g = svg.append('g').attr('transform', `translate(${lw},40)`);
    rows.forEach((r, i) => {
      svg.append('text').attr('class', 'rowlab').attr('x', lw - 6).attr('y', 40 + i * cell + cell * 0.74).attr('text-anchor', 'end').text(rowLabel(r))
        .each(function () { const t = d3.select(this); let s = t.text(); while (this.getComputedTextLength() > lw - 10 && s.length > 4) { s = s.slice(0, -2); t.text(s + '…') } });
      g.selectAll(null).data(cols).join('rect').attr('x', (c, j) => j * cw).attr('y', i * cell).attr('width', Math.max(1, cw - 1)).attr('height', cell - 1)
        .attr('fill', c => color(value(r, c))).on('mousemove', (ev, c) => tip(tipHtml(r, c, value(r, c)), ev)).on('mouseleave', hideTip);
    });
    const step = Math.max(1, Math.ceil(36 / cw));
    svg.append('g').selectAll('text').data(cols.map((c, j) => [c, j]).filter(([, j]) => j % step === 0)).join('text').attr('class', 'collab')
      .attr('x', ([, j]) => lw + j * cw + cw / 2).attr('y', 32).attr('text-anchor', 'middle').text(([c]) => colLabel(c));
  }, { height: H });
}

// ---------- searchable, sortable table. cols: [{k, label, f, num, html}]
export function table(el, { rows, cols, search = true, limit = 25, placeholder = 'Search', sort }) {
  if (typeof el === 'string') el = $(el);
  let q = '', key = sort?.k || null, dir = sort?.dir || -1, n = limit;
  el.innerHTML = `${search ? `<input class="search" type="search" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}">` : ''}<div class="scroll"><table class="dt"><thead><tr>${cols.map(c => `<th data-k="${c.k}" class="${c.num ? 'num' : ''}" scope="col"><button type="button">${esc(c.label)}</button></th>`).join('')}</tr></thead><tbody></tbody></table></div><div class="more"></div>`;
  const tb = el.querySelector('tbody'), more = el.querySelector('.more');
  const render = () => {
    let rs = q ? rows.filter(r => cols.some(c => String(r[c.k] ?? '').toLowerCase().includes(q))) : rows.slice();
    if (key) rs.sort((a, b) => { const x = a[key], y = b[key]; if (x == null || y == null) return (x == null) - (y == null); return (x < y ? -1 : x > y ? 1 : 0) * dir });
    tb.innerHTML = rs.slice(0, n).map(r => `<tr>${cols.map(c => `<td class="${c.num ? 'num' : ''}" data-l="${esc(c.label)}">${c.html ? c.html(r) : esc(c.f ? c.f(r[c.k], r) : r[c.k])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="empty">No rows match.</td></tr>`;
    more.innerHTML = rs.length > n ? `<button type="button" class="btn">Show ${Math.min(50, rs.length - n)} more (${fmt.int(rs.length - n)} left)</button>` : '';
  };
  el.querySelector('.search')?.addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); n = limit; render() });
  el.querySelector('thead').addEventListener('click', e => { const th = e.target.closest('th'); if (!th) return; const k = th.dataset.k; dir = key === k ? -dir : -1; key = k; render() });
  more.addEventListener('click', e => { if (e.target.closest('button')) { n += 50; render() } });
  render();
}

// ---------- segmented control
export function seg(el, opts, value, onChange) {
  if (typeof el === 'string') el = $(el);
  el.classList.add('seg'); el.setAttribute('role', 'group');
  el.innerHTML = opts.map(o => `<button type="button" data-v="${esc(o.v)}" aria-pressed="${String(o.v) === String(value)}">${esc(o.label)}</button>`).join('');
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); onChange(b.dataset.v) });
}
