// The time machine: every general election for president and governor since 1976 on one neighborhood map.
// Neighborhood records start in 1996 (president) and 1998 (governor); earlier races are county totals only, and the map says so.
// Positions are laid out once per size (each bubble at the largest vote it ever had), so years animate in place.
import { $, $$, esc, fmt, load, marginColor, divLegend, tip, hideTip, lines } from './lib.js';

const OFFICES = [{ v: 'president', label: 'President' }, { v: 'governor', label: 'Governor' }, { v: 'both', label: 'Both' }];
const VIEWS = [{ v: 'bubbles', label: 'Sized by voters' }, { v: 'map', label: 'Map' }, { v: 'shift', label: 'Shift' }];
const CAP = 50, Y0 = 1976, Y1 = 2026;
// Faint region names on the bubble view, set just outside the bubbles of a few member places: [lines, members, sides to try]
const REGIONS = [
  [['North', 'County', 'coastal'], ['City of Oceanside', 'City of Carlsbad', 'City of Encinitas'], 'ltb'],
  [['North County', 'inland'], ['City of Escondido', 'City of San Marcos', 'Unincorporated: Valley Center'], 'rt'],
  [['East County'], ['City of El Cajon', 'City of Santee', 'Unincorporated: Lakeside', 'Unincorporated: Alpine'], 'rb'],
  [['Central'], ['City of San Diego: Pacific Beach', 'City of San Diego: Clairemont Mesa', 'City of San Diego: Peninsula', 'City of San Diego: Linda Vista'], 'lb'],
  [['South Bay'], ['City of Chula Vista', 'City of National City', 'City of Imperial Beach'], 'rb'],
];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const surname = n => n.replace(/ (Jr\.|Sr\.)$/, '').split(' ').at(-1);
const nice = u => u.label.replace(/^Mid-City:\s*/, '').replace(/ Neighborhoods$/, '').replace(/^RESERVE AREAS/, 'Reserve areas');

export async function hero(root, { compact = false, onUnit, lineEl, start = { office: 'president', year: 2024 } } = {}) {
  const raw = await load('hero');
  const U = raw.units.map((u, i) => ({ ...u, i, name: nice(u) }));
  const E = raw.elections.map(e => ({ ...e, two: e.dem + e.rep,
    m: e.m && new Map(Object.entries(e.m).map(([k, [margin, votes]]) => [+k, { margin, votes }])) }));
  for (const e of E) e.prev = e.m ? E.filter(p => p.office === e.office && p.year < e.year && p.m).at(-1) || null : null;
  const vmax = U.map(u => d3.max(E, e => e.m?.get(u.i)?.votes) || 0);
  const firstNb = { president: d3.min(E.filter(e => e.m && e.office === 'president'), e => e.year), governor: d3.min(E.filter(e => e.m && e.office === 'governor'), e => e.year) };

  const st = { office: start.office, view: 'bubbles', e: E.find(e => e.office === start.office && e.year === start.year) || E.at(-1), timer: null };
  const list = () => st.office === 'both' ? E : E.filter(e => e.office === st.office);

  root.classList.add('hx'); if (compact) root.classList.add('compact');
  root.innerHTML = `
    <div class="hx-head">
      <div class="hx-year" aria-live="polite"><b></b><span></span></div>
      <div class="hx-race"></div>
      <div class="hx-ctl"><div class="hx-office"></div>${compact ? '' : '<div class="hx-view"></div>'}</div>
    </div>
    <div class="hx-stage" role="img" aria-label="Neighborhood map of the two-party margin for the election picked below"><svg class="hx-svg"></svg><div class="hx-over" hidden></div></div>
    <div class="hx-time"><button type="button" class="hx-play" aria-label="Play every election in order"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z"/></svg></button><div class="hx-track" role="group" aria-label="Pick an election"></div></div>
    <div class="hx-foot"><div class="hx-leg"></div><p class="hx-note"></p></div>`;
  const svg = d3.select($('.hx-svg', root)), stage = $('.hx-stage', root), over = $('.hx-over', root);
  const gBase = svg.append('g'), gMarks = svg.append('g'), gArrows = svg.append('g'), gLab = svg.append('g').attr('pointer-events', 'none');
  const defs = svg.append('defs');
  for (const [id, c] of [['hxD', 'var(--dem)'], ['hxR', 'var(--rep)']])
    defs.append('marker').attr('id', id + root.id).attr('viewBox', '0 0 10 10').attr('refX', 6).attr('refY', 5).attr('markerWidth', 5).attr('markerHeight', 5).attr('orient', 'auto-start-reverse')
      .append('path').attr('d', 'M0,1 L8,5 L0,9 z').style('fill', c);

  // ---------- controls
  const segm = (el, opts, val, on) => { el.classList.add('seg'); el.setAttribute('role', 'group');
    el.innerHTML = opts.map(o => `<button type="button" data-v="${o.v}" aria-pressed="${o.v === val}">${o.label}</button>`).join('');
    el.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; $$('button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); on(b.dataset.v) }) };
  segm($('.hx-office', root), OFFICES, st.office, v => { stop(); st.office = v;
    if (v !== 'both' && st.e.office !== v) { const c = list(); st.e = c.reduce((a, b) => Math.abs(b.year - st.e.year) <= Math.abs(a.year - st.e.year) ? b : a) }
    track(); paint() });
  if (!compact) segm($('.hx-view', root), VIEWS, st.view, async v => { stop(); st.view = v; if (v !== 'bubbles') await geo(); layout(); paint(0) });

  const trackEl = $('.hx-track', root);
  const track = () => {
    // labels need ~40px each; when the track is too narrow, label every few races (the picked one is always labeled by CSS)
    const c = list(), every = Math.max(1, Math.ceil(c.length * 40 / Math.max(1, trackEl.clientWidth)));
    trackEl.innerHTML = `<i class="hx-rail"></i>` + c.map(e => { const x = (e.year - Y0) / (Y1 - Y0) * 100, lab = c.indexOf(e) % every === 0;
      return `<button type="button" class="${e.m ? '' : 'co'}${lab ? ' lab' : ''}" style="left:${x}%;--c:${marginColor(e.margin, CAP)}" data-k="${e.office}${e.year}"
        aria-label="${e.year} ${e.office}, ${fmt.margin(e.margin)}${e.m ? '' : ', county total only'}" aria-pressed="false"><span>${e.year}</span></button>` }).join('');
  };
  trackEl.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; stop(); st.e = E.find(e => e.office + e.year === b.dataset.k); paint() });
  trackEl.addEventListener('keydown', ev => { const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!d) return; ev.preventDefault(); stop();
    const c = list(), j = Math.max(0, Math.min(c.length - 1, c.indexOf(st.e) + d)); st.e = c[j]; paint(); $(`[data-k="${st.e.office}${st.e.year}"]`, trackEl)?.focus() });
  const play = $('.hx-play', root);
  const stop = () => { clearTimeout(st.timer); st.timer = null; play.classList.remove('on'); play.setAttribute('aria-label', 'Play every election in order') };
  const go = () => { const c = list(), j = c.indexOf(st.e); if (j >= c.length - 1) return stop(); st.e = c[j + 1]; paint(); st.timer = setTimeout(go, st.e.m ? 1500 : 650) };
  const startPlay = () => { const c = list(); if (c.indexOf(st.e) >= c.length - 1) { st.e = c[0]; paint() }
    play.classList.add('on'); play.setAttribute('aria-label', 'Pause'); st.timer = setTimeout(go, 900) };
  play.addEventListener('click', () => st.timer ? stop() : startPlay());

  // ---------- geometry (map and shift views need the shapes; the bubble view needs only centroids)
  let shapes = null;
  const geo = async () => shapes ??= await load('geo_units');

  let W = 0, H = 0, proj, nodes = [];
  const layout = () => {
    W = stage.clientWidth; if (!W) return;
    const pts = { type: 'MultiPoint', coordinates: U.map(u => [u.cx, u.cy]) };
    const bub = st.view === 'bubbles', pad = bub ? 38 : 8;
    const fitGeo = bub || !shapes ? pts : shapes;
    const b = d3.geoPath(d3.geoMercator().fitWidth(W - 2 * pad, fitGeo)).bounds(fitGeo);
    const cap = compact ? 560 : W < 600 ? 520 : Math.max(380, Math.min(660, innerHeight - 250)); // map + timeline fit one screen
    H = Math.round(Math.max(compact ? 300 : 340, Math.min(cap, b[1][1] - b[0][1] + 2 * pad)));
    stage.style.height = H + 'px'; svg.attr('viewBox', `0 0 ${W} ${H}`);
    proj = d3.geoMercator().fitExtent([[pad, pad], [W - pad, H - pad]], fitGeo);
    gBase.selectAll('*').remove(); gMarks.selectAll('*').remove(); gArrows.selectAll('*').remove(); gLab.selectAll('*').remove();
    if (bub) {
      const k = Math.sqrt(W * H * (W < 600 ? 0.27 : 0.2) / (Math.PI * d3.sum(vmax)));
      nodes = U.map(u => { const [x, y] = proj([u.cx, u.cy]); return { u, x, y, x0: x, y0: y, R: Math.max(2, Math.sqrt(vmax[u.i]) * k), k } }).filter(n => vmax[n.u.i] > 0);
      const sim = d3.forceSimulation(nodes).force('x', d3.forceX(n => n.x0).strength(0.07)).force('y', d3.forceY(n => n.y0).strength(0.07)).force('c', d3.forceCollide(n => n.R + 1.2).iterations(3)).stop();
      for (let t = 0; t < 280; t++) sim.tick();
      nodes.forEach(n => { n.x = Math.max(n.R, Math.min(W - n.R, n.x)); n.y = Math.max(n.R, Math.min(H - n.R, n.y)) });
      gMarks.selectAll('circle').data(nodes, n => n.u.i).join('circle').attr('class', 'mk').attr('cx', n => n.x).attr('cy', n => n.y).attr('r', 0).attr('fill', 'var(--nodata)')
        .attr('stroke', 'var(--bg)').attr('stroke-width', 1).call(hover);
      const placed = [], fs = W < 520 ? 10.5 : 12;
      gLab.selectAll('text').data([...nodes].sort((p, q) => q.R - p.R).slice(0, compact ? 8 : 11).filter(n => n.R > 17)).join('text').attr('class', 'maplab')
        .attr('x', n => n.x).attr('y', n => n.y + 4).attr('text-anchor', 'middle').style('font-size', fs + 'px').text(n => n.u.name)
        .each(function () { const b = this.getBBox(); if (b.x < 0 || b.x + b.width > W || placed.some(q => b.x < q.x + q.width + 3 && q.x < b.x + b.width + 3 && b.y < q.y + q.height && q.y < b.y + b.height)) this.remove(); else placed.push(b) });
      regions();
    } else {
      const path = d3.geoPath(proj);
      gMarks.selectAll('path').data(shapes.features).join('path').attr('class', 'mk').attr('d', path).attr('fill', 'var(--nodata)').attr('stroke', 'var(--bg)').attr('stroke-width', 0.5)
        .datum(f => ({ u: U.find(u => u.id === f.properties.unit), f })).call(hover);
      nodes = U.map(u => { const [x, y] = proj([u.cx, u.cy]); return { u, x, y } });
    }
  };
  const regions = () => {
    const fs = W < 520 ? 10 : 11.5, labs = gLab.selectAll('text.maplab').nodes().map(n => n.getBBox());
    const covers = b => labs.some(q => b.x < q.x + q.width && q.x < b.x + b.width && b.y < q.y + q.height && q.y < b.y + b.height) || nodes.some(n => n.R >= 8 && Math.hypot(n.x - Math.max(b.x, Math.min(n.x, b.x + b.width)), n.y - Math.max(b.y, Math.min(n.y, b.y + b.height))) < n.R);
    for (const [txt, ids, sides] of REGIONS) {
      const ns = nodes.filter(n => ids.includes(n.u.id)); if (!ns.length) continue;
      const x0 = d3.min(ns, n => n.x - n.R), x1 = d3.max(ns, n => n.x + n.R), y0 = d3.min(ns, n => n.y - n.R), y1 = d3.max(ns, n => n.y + n.R), ym = d3.mean(ns, n => n.y);
      const t = gLab.append('text').attr('class', 'reglab').style('font-size', fs + 'px'), tl = txt.length * fs * 1.2;
      const spot = { l: [x0 - 6, ym - tl / 2, 'end'], r: [x1 + 6, ym - tl / 2, 'start'], t: [x0, y0 - tl - 2, 'start'], b: [x0, y1 + 4, 'start'] };
      const ok = [...sides].some(sd => { const [x, y, an] = spot[sd]; t.attr('text-anchor', an).selectAll('tspan').remove();
        txt.forEach((l, k) => t.append('tspan').attr('x', x).attr('y', y + fs * (k * 1.2 + 0.95)).text(l));
        const b = t.node().getBBox(); return b.x >= 1 && b.x + b.width <= W - 1 && b.y >= 0 && b.y + b.height <= H && !covers(b) });
      if (!ok) t.remove(); else labs.push(t.node().getBBox());
    }
  };

  // ---------- tooltip: the place, this race, the change since the last race for the same office, and its whole history as a sparkline
  const spark = (u, e) => {
    const s = E.filter(x => x.office === e.office && x.m?.get(u.i)).map(x => ({ y: x.year, v: x.m.get(u.i).margin }));
    if (s.length < 2) return '';
    const w = 200, h = 54, x = d3.scaleLinear().domain(d3.extent(s, d => d.y)).range([6, w - 6]), y = d3.scaleLinear().domain([-CAP, CAP]).range([h - 6, 6]).clamp(true);
    const line = d3.line().x(d => x(d.y)).y(d => y(d.v))(s);
    return `<svg class="spark" width="${w}" height="${h + 14}" viewBox="0 0 ${w} ${h + 14}"><line x1="0" x2="${w}" y1="${y(0)}" y2="${y(0)}" class="z"/><path d="${line}"/>` +
      s.map(d => `<circle cx="${x(d.y)}" cy="${y(d.v)}" r="${d.y === e.year ? 4.5 : 2.8}" fill="${marginColor(d.v, CAP)}"${d.y === e.year ? ' class="cur"' : ''}/>`).join('') +
      `<text x="2" y="${h + 12}">${s[0].y}</text><text x="${w - 2}" y="${h + 12}" text-anchor="end">${s.at(-1).y}</text></svg>`;
  };
  function hover(sel) {
    sel.style('cursor', onUnit ? 'pointer' : null)
      .on('mousemove', (ev, n) => { const u = n.u; if (!u) return; const e = st.e, d = e.m?.get(u.i), p = e.prev?.m?.get(u.i);
        tip(`<b>${esc(u.name)}</b>` + (d ? `<div class="hx-tm">${fmt.margin(d.margin)} <span>${e.year} ${e.office}</span></div><div class="sub">${fmt.int(d.votes)} two-party votes${p ? ` · ${fmt.shift(d.margin - p.margin)} since ${e.prev.year}` : ''}</div>${spark(u, e)}`
          : `<div class="sub">${e.m ? 'No votes placed here this year.' : `Neighborhood records start in ${firstNb[e.office]}; this ${e.year} race survives only as a county total.`}</div>`), ev) })
      .on('mouseenter', function () { svg.classed('hov', true); d3.select(this).classed('on', true).raise() })
      .on('mouseleave', function () { svg.classed('hov', false); d3.select(this).classed('on', false); hideTip() }).on('click', (ev, n) => n.u && onUnit?.(n.u.id));
  }

  // ---------- paint the picked election
  function paint(dur = still() ? 0 : 750) {
    const e = st.e, nb = !!e.m;
    $('.hx-year b', root).textContent = e.year;
    $('.hx-year span', root).textContent = e.office === 'president' ? 'President' : 'Governor';
    const ds = e.dem / e.two * 100, w = e.margin > 0 ? 'r' : 'd';
    const [a, b] = w === 'r' ? [['r', e.rep_nominee, 100 - ds], ['d', e.dem_nominee, ds]] : [['d', e.dem_nominee, ds], ['r', e.rep_nominee, 100 - ds]];
    // places carried: a margin that shows as Even (under 0.05 points) counts for neither side; places with no votes are left out
    const won = nb ? [...e.m.values()].reduce((c, d) => (d.margin != null && c[Math.abs(d.margin) < 0.05 ? 2 : d.margin > 0 ? 1 : 0]++, c), [0, 0, 0]) : null;
    $('.hx-race', root).innerHTML = `<div class="hx-dual">${[a, b].map(([p, n, s]) => `<span class="nm ${p}"><i></i>${esc(n)} <em>${p === 'd' ? 'D' : 'R'}</em><b>${s.toFixed(1)}%</b></span>`).join('')}</div>
      <div class="hx-bar"><i class="d" style="width:${ds}%"></i><i class="r" style="width:${100 - ds}%"></i><u></u></div>
      <div class="hx-sum">Shares of the two-party vote. County <b>${fmt.margin(e.margin)}</b> · ${fmt.int(e.two)} two-party votes${won ? ` · carried ${won[1]} places R, ${won[0]} D${won[2] ? `, ${won[2]} even` : ''}` : ' · county total only'}</div>`;
    $$('.hx-track button', root).forEach(x => x.setAttribute('aria-pressed', x.dataset.k === e.office + e.year));
    root.classList.toggle('county-only', !nb);
    const T = sel => dur ? sel.transition().duration(dur).ease(d3.easeCubicInOut) : sel;
    gArrows.selectAll('*').remove();
    if (st.view === 'bubbles') {
      T(gMarks.selectAll('circle')).attr('r', n => nb ? (e.m.get(n.u.i) ? Math.max(1.5, Math.sqrt(e.m.get(n.u.i).votes) * n.k) : 0) : n.R * 0.62)
        .attr('fill', n => nb ? marginColor(e.m.get(n.u.i)?.margin, CAP) : marginColor(e.margin, CAP)).attr('fill-opacity', nb ? 1 : 0.3)
        .attr('stroke', nb ? 'var(--bg)' : marginColor(e.margin, CAP)).attr('stroke-opacity', nb ? 1 : 0.45);
    } else if (st.view === 'map') {
      T(gMarks.selectAll('path')).attr('fill', n => nb ? marginColor(n.u && e.m.get(n.u.i)?.margin, CAP) : marginColor(e.margin, CAP)).attr('fill-opacity', nb ? 1 : 0.16);
    } else {
      gMarks.selectAll('path').attr('fill', n => nb ? marginColor(n.u && e.m.get(n.u.i)?.margin, CAP) : 'var(--land)').attr('fill-opacity', nb ? 0.22 : 1);
      if (nb && e.prev) {
        const s = Math.min(4.2, W / 200), rows = nodes.map(n => { const d = e.m.get(n.u.i), p = e.prev.m.get(n.u.i); return d && p && d.votes >= 300 ? { n, v: d.margin - p.margin } : null }).filter(Boolean);
        const dpath = (r, t) => { const dx = r.v * s * t, x = r.n.x, y = r.n.y; return `M${x},${y} Q${x + dx * 0.5},${y - Math.abs(dx) * 0.28} ${x + dx},${y}` };
        const ar = gArrows.selectAll('path').data(rows.filter(r => Math.abs(r.v) >= 0.5)).join('path').attr('fill', 'none').attr('stroke-width', 2).attr('stroke-linecap', 'round')
          .style('stroke', r => r.v > 0 ? 'var(--rep)' : 'var(--dem)').attr('marker-end', r => `url(#${r.v > 0 ? 'hxR' : 'hxD'}${root.id})`).attr('d', r => dpath(r, dur ? 0 : 1));
        if (dur) ar.transition().duration(dur).ease(d3.easeCubicOut).attrTween('d', r => t => dpath(r, t));
      }
    }
    over.hidden = nb && !(st.view === 'shift' && !e.prev);
    over.innerHTML = !nb ? `<small>County total only</small><b style="color:${e.margin > 0 ? 'var(--rep)' : 'var(--dem)'}">${fmt.margin(e.margin)}</b><span>${esc(surname(a[1]))} over ${esc(surname(b[1]))} countywide. Neighborhood records start in ${firstNb[e.office]}.</span>`
      : `<small>${e.year}</small><span>The first ${e.office} race with neighborhood records, so there is no earlier one to compare.</span>`;
    const big = st.view === 'shift' && nb && e.prev ? U.map(u => { const d = e.m.get(u.i), p = e.prev.m.get(u.i); return d && p && d.votes >= 300 ? { u, v: d.margin - p.margin } : null }).filter(Boolean).sort((x, y) => Math.abs(y.v) - Math.abs(x.v))[0] : null;
    $('.hx-note', root).textContent = big ? `Each arrow is a neighborhood's change in margin since the ${e.prev.year} ${e.office} race; its length is the size of the swing. The biggest swing was ${big.u.name}, ${fmt.shift(big.v)}. Places under 300 votes are left out.`
      : compact ? 'Each circle is a city or neighborhood, sized by its two-party vote and shaded by the margin. Hover or tap for its history.'
      : st.view === 'bubbles' ? `Each circle is a city or San Diego neighborhood, placed near its real location, sized by that year's two-party vote and shaded by the margin. Hover or tap for its history since ${firstNb[e.office]}; click to open it in the explorer.`
      : 'Each shape is a city or San Diego neighborhood, shaded by the two-party margin. Hover or tap for its history.';
    if (st.view === 'shift') $('.hx-leg', root).innerHTML = `<div class="leg"><span class="lt">Shift in margin since the last ${e.office} race</span><div class="hx-arrows"><span><svg width="54" height="14"><path d="M48,7 L10,7" stroke="var(--dem)" stroke-width="2" marker-end="url(#hxD${root.id})"/></svg>toward Democrats</span><span>toward Republicans<svg width="54" height="14"><path d="M6,7 L44,7" stroke="var(--rep)" stroke-width="2" marker-end="url(#hxR${root.id})"/></svg></span></div><div class="hx-scale">Arrow for a 10-point shift: <i style="width:${10 * Math.min(4.2, W / 200)}px"></i></div></div>`;
    else divLegend($('.hx-leg', root), { cap: CAP, title: 'Two-party margin', ticks: [-50, -25, 0, 25, 50] });
    drawLine();
  }

  // ---------- the county's own line, fifty years, with the picked race ringed; a click picks the nearest race
  const drawLine = () => {
    if (!lineEl) return;
    const vals = o => E.filter(e => e.office === o).map(e => ({ x: e.year, y: e.margin }));
    const both = st.office === 'both';
    lines(lineEl, { height: innerWidth > 900 ? 360 : 240, refLine: 0, mark: { id: st.e.office, x: st.e.year },
      yFmt: v => v === 0 ? 'Even' : (v > 0 ? 'R+' : 'D+') + Math.abs(v), xTicks: W => W < 520 ? [1976, 1996, 2016] : [1976, 1986, 1996, 2006, 2016, 2026],
      series: [{ id: 'president', label: 'President', color: both || st.office === 'president' ? 'var(--ink)' : 'var(--muted)', emph: both || st.office === 'president' ? true : undefined, dots: true, values: vals('president') },
        { id: 'governor', label: 'Governor', color: both || st.office === 'governor' ? 'var(--ink)' : 'var(--muted)', dash: '5 4', width: 1.75, emph: both || st.office === 'governor' ? true : undefined, dots: true, values: vals('governor') }] });
  };
  if (lineEl && !lineEl._hx) { lineEl._hx = 1; lineEl.style.cursor = 'pointer';
    // lines() plots x over [46, W - right margin] (lib.js); a click picks the nearest race of the shown office
    lineEl.addEventListener('click', ev => { const r = lineEl.getBoundingClientRect(), mr = r.width < 520 ? 74 : 128;
      const yr = Y0 + (ev.clientX - r.left - 46) / (r.width - 46 - mr) * (Y1 - Y0);
      const c = list(); stop(); st.e = c.reduce((a, b) => Math.abs(b.year - yr) < Math.abs(a.year - yr) ? b : a); paint() }) }

  let lastW = 0;
  new ResizeObserver(() => { if (stage.clientWidth && stage.clientWidth !== lastW) { lastW = stage.clientWidth; track(); layout(); paint(0) } }).observe(stage);
  track(); layout(); paint(0);
  return {
    pick(office, year) { stop(); st.office = office; $$('.hx-office button', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === office)); st.e = E.find(e => e.office === office && e.year === year) || st.e; track(); paint() },
    autoplay(from) { if (still()) return; st.e = list().find(e => e.year === from) || list()[0]; paint(0); play.classList.add('on'); play.setAttribute('aria-label', 'Pause'); st.timer = setTimeout(go, 700) },
  };
}
