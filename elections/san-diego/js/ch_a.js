import { $, esc, fmt, load, METRO, marginColor, divLegend, choropleth, lines, barRows, scatter, seg, fig, tip, hideTip, titleCase, heat } from './lib.js';

export default async function (el, ctx) {
  const a = ctx.a, [tracts, edges] = await Promise.all([load('geo_tracts'), load('geo_tract_edges')]);
  const cc = a.shift.county_change, S = a.sorting, E = a.edges.overall;
  const units = new Map(a.shift.unit.map(u => [u.unit, u]));
  const L = u => titleCase(ctx.label(u));
  const cm = y => a.series.find(d => d.unit === 'County' && d.year === y).margin_r;
  const NU = ctx.geo.features.length;
  const top7 = a.shift.unit.filter(u => u['chg_2016-2024'] != null).map(u => Math.abs(u['chg_2016-2024'])).sort((p, q) => q - p).slice(0, 7);
  // 2016-2024: neighborhoods that moved toward Democrats, against the county, largest first
  const dem16 = a.shift.unit.filter(u => u['chg_2016-2024'] != null && u['against_2016-2024'] && Math.abs(u['chg_2016-2024']) >= 0.05).sort((p, q) => p['chg_2016-2024'] - q['chg_2016-2024']);
  const n16 = a.shift.unit.filter(u => u['chg_2016-2024'] != null).length;
  // every governor's race: county 1978-2026 (ch_f_governor.county_long) and neighborhoods 1998-2026 (ch_f_governor.governor, cpa rows)
  const G50 = ctx.gov?.county_long?.filter(d => d.office === 'governor').sort((p, q) => p.year - q.year);
  const GY = [...new Set((ctx.gov?.governor || []).filter(d => d.unit_type === 'county').map(d => d.year))].sort();
  const GU = d3.group((ctx.gov?.governor || []).filter(d => d.unit_type === 'cpa'), d => d.unit);
  const gUnits = [...GU].filter(([, v]) => GY.every(y => v.some(d => d.year === y && d.dem + d.rep >= 500))).map(([u, v]) => ({ u, m: new Map(v.map(d => [d.year, d])) }));
  const GN = gUnits.length;
  el.innerHTML = `
  <div class="kick">The map moved</div>
  <h2>San Diego swung ${Math.abs(Math.round(cc['2000-2016']))} points toward Democrats in 16 years, then the South Bay swung right</h2>
  <div class="lede"><p>In 2000 the county voted Republican for president by ${Math.abs(cm(2000)).toFixed(1)} points. By 2016 it was Democratic by ${Math.abs(cm(2016)).toFixed(1)}. Nearly every neighborhood moved the same way, and the coast and the northern suburbs moved furthest.</p>
  <p>However, since 2016 the county has moved ${Math.abs(cc['2016-2024']).toFixed(1)} points toward Republicans, and that move was concentrated: the seven largest moves, ${Math.round(d3.min(top7))} to ${Math.round(d3.max(top7))} points, were in the South Bay, southeastern San Diego and City Heights. In contrast, ${dem16.length} of ${n16} neighborhoods kept drifting the other way, led by ${dem16.slice(0, 3).map(u => L(u.unit)).join(', ').replace(/, ([^,]*)$/, ' and $1')}.</p></div>

  <div class="cols">
    <figure class="span2" id="f-swing"><figcaption><h3>Since 2016, the biggest moves were in the South Bay, southeastern San Diego and City Heights, toward Republicans</h3><p>The map opens on 2016–2024, and the buttons switch to another span. Bars show how far each neighborhood's two-party presidential margin moved, and neighborhoods that moved against the county's direction are outlined on the map.</p></figcaption>
      <div class="ctl"><div id="aSpan"></div></div>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="aShiftMap"></div><div id="aShiftLeg"></div></div><div><div id="aShiftCounty" class="note" style="margin:0 0 8px"></div><div id="aShiftBars" style="max-height:560px;overflow:auto;padding-right:6px"></div></div></div>
      <p class="note"><span id="aShiftN"></span> Boundaries are today's; a neighborhood that grew since 1996 is not "the same voters changing their minds".</p>
    </figure>

    <figure><figcaption><h3>Most of the county moved left from 2000 to 2016; the South Bay then moved right</h3><p>Each dot is one of ${a.vectors.length} of ${NU} neighborhoods with enough votes. Left to right: how it moved in 2016–2024 relative to the county. Bottom to top: 2000–2016 relative to the county. Top right moved Republican in both eras; bottom left moved Democratic in both.</p></figcaption><div class="fig" id="aVec"></div>
      <p class="note">Relative move = the neighborhood's change minus the county's change over the same span (county: ${fmt.shift(cc['2000-2016'])} in 2000–2016, ${fmt.shift(cc['2016-2024'])} in 2016–2024). Dot size: 2024 votes; color: 2024 margin.</p></figure>

    ${G50 ? `<figure class="span2" id="f-gov50"><figcaption><h3>Thirteen general elections for governor since 1978: 2026 was the widest Democratic win</h3><p>The county's two-party margin in every general election for governor since ${G50[0].year} (the 2003 recall is not included), with both nominees. Republicans carried San Diego in ${G50.filter(d => d.margin_r > 0).length} of ${G50.length}, by as much as ${Math.abs(d3.max(G50, d => d.margin_r)).toFixed(1)} points (${d3.greatest(G50, d => d.margin_r).rep_nominee}, ${d3.greatest(G50, d => d.margin_r).year}); Xavier Becerra's ${fmt.margin(G50.at(-1).margin_r)} in 2026 is the largest Democratic margin of the thirteen. The grid puts the eight races since 1998 on the same neighborhoods.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div id="aGov50"></div><p class="note">Neighborhood results start in 1998; earlier races are county totals only.</p></div>
        <div><div class="ctl"><div id="aGovSort"></div></div><div id="aGovHeat" style="max-height:620px;overflow:auto;padding-right:6px"></div><div id="aGovLeg"></div></div></div>
      <p class="note">Margin = (R − D) / (R + D) × 100, Democrat and Republican only (other candidates are left out, as everywhere on these pages). County totals: certified Secretary of State and Registrar figures from 1998; 1978–1994 from the Algara &amp; Amlani county returns (Harvard Dataverse), which match the Secretary of State's Statement of Vote for each of those years exactly (1978–1986 in the scanned volumes at the Internet Archive, 1990 and 1994 in the Secretary of State's files). Neighborhoods: 1998 Registrar precincts, 2002–2022 Statewide Database precincts and 2026 Registrar precincts, each placed on 2020 census blocks. Every year through 2022 is fitted to the Secretary of State's official city totals, so every city, the City of San Diego as a whole and the unincorporated area match the official count exactly. In 1998, 2002 and 2006 about a quarter of votes were in absentee groups with no location; inside the City of San Diego and the unincorporated area those votes are spread pro rata, which understates differences between neighborhoods there. The Secretary of State has not published its 2026 city breakdown yet, so in 2026 each city other than San Diego is set to the Registrar's governor votes in the precincts and mail-ballot groups of its own citywide contest (exact for those 17 cities); the City of San Diego and the unincorporated area share the rest of the certified county total, and their split, and the neighborhoods inside them, rest on precinct placement alone. ${GN} of ${NU} neighborhoods with at least 500 two-party votes in every year.</p></figure>` : ''}

    <figure class="more"><figcaption><h3>Tract margins spread less than in 2016, and neighbors grew more alike</h3><p>The spread of tract margins peaked in 2016 (${S.find(s => s.year === 2016).wsd_margin} points) and was ${S.find(s => s.year === 2024).wsd_margin} in 2024. Both can be true at once, because the extremes moved toward the county while neighboring tracts came to vote more like each other.</p></figcaption><div class="fig" id="aSort"></div>
      <div class="stats"><div><b>${S.find(s => s.year === 2016).share_20plus_vs_county}% → ${S.find(s => s.year === 2024).share_20plus_vs_county}%</b><span>voters in tracts 20+ points from the county margin, 2016 → 2024</span></div><div><b>${S.find(s => s.year === 2008).moran_i.toFixed(2)} → ${S.find(s => s.year === 2024).moran_i.toFixed(2)}</b><span>Moran's I of tract margins, 2008 → 2024 (1 = neighbors identical)</span></div></div>
      <p class="note">Vote-weighted standard deviation of tract margins. 1996, 2000 and 2020 are smoothed by older precinct-to-tract links (tracts split from one parent share a margin), so 2008, 2012, 2016 and 2024 are the clean comparison.</p></figure>

    <figure class="span2 more"><figcaption><h3>One-cycle breaks: ${a.breaks.n_flagged_by_step['2016-2020']} of ${a.breaks.n_flagged} happened in 2016–2020</h3><p>A break is a tract whose margin moved more than ${a.breaks.threshold_abs.toFixed(1)} points beyond the county's move in a single four-year step (2.5 standard deviations across ${fmt.int(a.breaks.n_tract_steps)} tract-steps). They cluster in one cycle and one corner of the county, and the map shows the 40 largest.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="aBreakMap"></div><div id="aBreakLeg"></div></div><div><div id="aBreakSteps"></div><div id="aBreakList" style="margin-top:18px"></div></div></div></figure>

    <figure class="span2"><figcaption><h3>Fault lines: the sharpest political borders run along city limits</h3><p>The 150 pairs of neighboring tracts with the biggest gap in margin, drawn on the border they share. In 2024, ${Math.round(a.faults.y2024.city_edge_share)}% of these sharp borders are city or county-land boundaries, against ${Math.round(a.faults.all_edges_city_share['2024'])}% of all tract borders.</p></figcaption>
      <div class="ctl"><div id="aFaultYear"></div></div>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="aFault"></div></div><div>
        <div class="stats"><div><b>${E['2024'].cross_mean.toFixed(1)} pts</b><span>average gap between neighboring tracts across a city line, 2024 (${E['2024'].cross_n} pairs)</span></div><div><b>${E['2024'].same_mean.toFixed(1)} pts</b><span>the same gap inside one city or the unincorporated county (${fmt.int(E['2024'].same_n)} pairs)</span></div></div>
        <div id="aFaultTop"></div>
        <p class="note">City lines follow terrain, freeways and annexation history, so part of the gap is the neighborhoods themselves: differences are larger across city lines, which does not mean the lines cause them. Tracts with at least 500 two-party votes.</p></div></div></figure>
  </div>`;

  // ---- shift map + bars
  const spans = [['1996-2024', '1996–2024'], ['2000-2016', '2000–2016'], ['2016-2024', '2016–2024'], ['2016-2020', '2016–20'], ['2020-2024', '2020–24']];
  let span = '2016-2024';
  const drawShift = () => {
    const k = 'chg_' + span, ag = 'against_' + span;
    $('#aShiftN').textContent = `${a.shift.unit.filter(u => u[k] != null).length} of ${NU} neighborhoods with enough votes (at least 1,000 two-party votes in both years).`;
    // a move that rounds to zero is "unchanged", not "against"
    const has = a.shift.unit.filter(u => u[k] != null), flat = has.filter(u => Math.abs(u[k]) < 0.05).length, nAg = has.filter(u => u[ag] && Math.abs(u[k]) >= 0.05).length;
    $('#aShiftCounty').innerHTML = `County: <b>${fmt.shift(cc[span])}</b> · ${nAg} of ${has.length} neighborhoods moved against it${flat ? ` (${flat === 1 ? 'one' : flat} unchanged)` : ''}`;
    $('#aShiftMap')._drawn = 0;
    choropleth('#aShiftMap', { geo: ctx.geo, fitTo: METRO, height: 560, key: f => f.properties.unit, value: u => units.get(u)?.[k], color: v => marginColor(v, 30),
      label: (u, v) => `<b>${esc(L(u))}</b>${v == null ? 'too few votes' : fmt.shift(v) + ', ' + span.replace('-', '–')}${units.get(u)?.[ag] && Math.abs(v) >= 0.05 ? '<div class="sub">moved against the county</div>' : ''}`,
      highlight: u => units.get(u)?.[ag] && Math.abs(units.get(u)[k]) >= 0.05, context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.35 }], onClick: u => ctx.explore?.(u) });
    const rows = a.shift.unit.filter(u => u[k] != null).sort((p, q) => q[k] - p[k]).map(u => ({ label: L(u.unit), value: u[k], sub: u[ag] && Math.abs(u[k]) >= 0.05 ? 'against the county' : '' }));
    barRows('#aShiftBars', rows, { diverging: true, f: fmt.shift, max: Math.max(30, d3.max(rows, r => Math.abs(r.value))) });
  };
  seg('#aSpan', spans.map(([v, label]) => ({ v, label })), span, v => { span = v; drawShift() });
  divLegend('#aShiftLeg', { cap: 30, title: 'Change in margin', left: 'toward Democrats', right: 'toward Republicans', ticks: [-30, -15, 0, 15, 30] });
  drawShift();

  // ---- vectors quadrant
  const pts = a.vectors.map(v => ({ id: v.unit, x: v.dx, y: v.dy, r: v.votes_2024, color: marginColor(v.margin_2024, 50), label: L(v.unit),
    html: `<b>${esc(L(v.unit))}</b>2000–16: ${fmt.shift(v.dy)} vs county<br>2016–24: ${fmt.shift(v.dx)} vs county<div class="sub">2024 margin ${fmt.margin(v.margin_2024)}</div>` }));
  // label the seven largest moves, skipping a dot that sits within 6 points (both axes) of one already labeled, so labels do not pile up
  const lab = [];
  for (const v of [...a.vectors].sort((p, q) => q.mag - p.mag)) { if (lab.length === 7) break; if (!lab.some(u => { const w = a.vectors.find(x => x.unit === u); return Math.abs(w.dx - v.dx) < 6 && Math.abs(w.dy - v.dy) < 6 })) lab.push(v.unit) }
  scatter('#aVec', { pts, height: 440, xLabel: '2016–2024 vs county → more Republican', yLabel: '↑ more Republican, 2000–2016 vs county', xFmt: fmt.signed, yFmt: fmt.signed, zeroLines: true, labels: lab, onClick: p => ctx.explore?.(p.id) });

  // ---- every governor's race
  if (G50) {
    // surname, with an initial where two different nominees share it (Jerry and Kathleen Brown)
    const sur = n => n.split(' ').at(-1), full = G50.flatMap(d => [d.dem_nominee, d.rep_nominee]);
    const short = n => new Set(full.filter(m => sur(m) === sur(n))).size > 1 ? n[0] + '. ' + sur(n) : sur(n);
    barRows('#aGov50', [...G50].reverse().map(d => ({ label: `${d.year}  ${short(d.dem_nominee)} v ${short(d.rep_nominee)}`, sub: d.neighborhoods ? '' : 'county only',
      value: d.margin_r, title: `${d.dem_nominee} (D) v ${d.rep_nominee} (R)` })), { diverging: true, f: fmt.margin, max: 40 });
    let gs = '2026';
    const drawGov = () => {
      const k = gs === 'chg' ? u => u.m.get(2026).margin_r - u.m.get(GY[0]).margin_r : u => u.m.get(2026).margin_r;
      const rows = [...gUnits].sort((p, q) => k(p) - k(q));
      heat('#aGovHeat', { rows, cols: GY, cell: 13, labelW: 170, rowLabel: r => L(r.u), colLabel: y => "'" + String(y).slice(2), value: (r, y) => r.m.get(y)?.margin_r,
        color: v => marginColor(v, 50), tipHtml: (r, y, v) => { const c = G50.find(d => d.year === y); return `<b>${esc(L(r.u))}</b>${fmt.margin(v)} · ${y} governor<div class="sub">${esc(c.dem_nominee)} v ${esc(c.rep_nominee)}; county ${fmt.margin(c.margin_r)}</div>` } });
    };
    seg('#aGovSort', [{ v: '2026', label: 'Sort by 2026' }, { v: 'chg', label: `Sort by change since ${GY[0]}` }], gs, v => { gs = v; drawGov() });
    divLegend('#aGovLeg', { cap: 50, title: 'Governor two-party margin', ticks: [-50, -25, 0, 25, 50] });
    drawGov();
  }

  // ---- sorting
  lines('#aSort', { height: 300, yLabel: 'Spread of tract margins (points)', xTicks: S.map(s => s.year), yDomain: [15, 32], series: [{ id: 'sd', label: 'Spread', color: 'var(--ink)', emph: true, dots: true, values: S.map(s => ({ x: s.year, y: s.wsd_margin })) }] });

  // ---- breaks
  const brk = new Map(a.breaks.top.map(b => [b.tract, b]));
  choropleth('#aBreakMap', { geo: tracts, fitTo: METRO, height: 520, key: f => f.properties.tract, value: t => brk.get(t)?.rel, color: v => v == null ? 'var(--nodata)' : marginColor(v, 35),
    label: (t, v, f) => { const b = brk.get(t); return `<b>${esc(L(f.properties.unit))}</b>${b ? esc(b.step.replace('-', '–')) + ': ' + fmt.shift(b.rel) + ' vs county<div class="sub">' + fmt.margin(b.margin_from) + ' → ' + fmt.margin(b.margin_to) + '</div>' : 'no break among the 40 largest'}` },
    context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.35 }] });
  barRows('#aBreakSteps', Object.entries(a.breaks.n_flagged_by_step).map(([k, v]) => ({ label: k.replace('-', '–'), value: v, color: k === '2016-2020' ? 'var(--ink)' : 'var(--muted)' })), { f: v => v + (v === 1 ? ' tract' : ' tracts') });
  divLegend('#aBreakLeg', { cap: 35, title: 'Move beyond the county\'s, in one step', left: 'toward Democrats', right: 'toward Republicans', ticks: [-35, -17.5, 0, 17.5, 35] });
  const allBy = d3.rollups(a.breaks.top, v => v.length, b => b.unit).sort((p, q) => q[1] - p[1]), byUnit = allBy.filter((d, i) => i < 6 || d[1] === allBy[5]?.[1]); // ties with the sixth stay in
  $('#aBreakList').innerHTML = `<p class="note" style="margin:0 0 6px">Neighborhoods holding the most of the 40 largest breaks</p>` + byUnit.map(([u, n]) => `<div class="row"><span class="rl">${esc(L(u))}</span><span class="rb"><i style="width:${n / byUnit[0][1] * 100}%;background:var(--ink2)"></i></span><span class="rv">${n}</span></div>`).join('');

  // ---- fault lines
  let fy = '2024';
  const kf = p => [p.a, p.b].sort().join('|');
  const drawFault = () => {
    const top = a.faults['y' + fy].top, key = new Map(top.map(t => [kf(t), t]));
    const feats = edges.features.filter(f => key.has(kf(f.properties)));
    const yi = a.series_tract.years.indexOf(+fy), tm = new Map(a.series_tract.tracts.map((t, i) => [t, a.series_tract.margin_r[i][yi]]));
    const el2 = $('#aFault'); el2._drawn = 0;
    fig(el2, (svg, W, H) => {
      svg.selectAll('*').remove();
      svg.style('overflow', 'hidden'); const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], METRO), path = d3.geoPath(proj);
      svg.append('g').selectAll('path').data(tracts.features).join('path').attr('d', path).attr('fill', f => { const v = tm.get(f.properties.tract); return v == null ? 'var(--nodata)' : marginColor(v, 50) }).style('fill-opacity', 'var(--wash)'); // fainter on a light page, stronger on dark
      svg.append('path').datum(ctx.cityOutline).attr('d', path).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-opacity', 0.3).attr('stroke-width', 0.5);
      const w = d3.scaleLinear().domain(d3.extent(top, t => t.diff)).range([1.4, 5]);
      svg.append('g').selectAll('path').data(feats).join('path').attr('d', path).attr('fill', 'none').attr('stroke-linecap', 'round')
        .attr('stroke', f => key.get(kf(f.properties)).city_edge ? 'var(--ink)' : 'var(--muted)').attr('stroke-width', f => w(key.get(kf(f.properties)).diff))
        .on('mousemove', (ev, f) => { const t = key.get(kf(f.properties)); tip(`<b>${t.diff.toFixed(1)}-point gap</b>${esc(L(t.unit_a))}: ${fmt.margin(t.margin_a)}<br>${esc(L(t.unit_b))}: ${fmt.margin(t.margin_b)}<div class="sub">${t.city_edge ? 'city or county-land boundary' : 'inside one place'}</div>`, ev) }).on('mouseleave', hideTip);
    }, { height: 560 });
    $('#aFaultTop').innerHTML = `<p class="note" style="margin:0 0 6px">Largest gaps, ${fy}, widest border per pair of neighborhoods. Black lines are city or county-land boundaries; gray lines are inside one place.</p>` +
      // the list names neighborhood pairs, so keep only the widest border per pair (the map keeps every border)
      [...new Map([...top].sort((p, q) => q.diff - p.diff).map(t => [[t.unit_a, t.unit_b].sort().join('|'), t]).reverse()).values()].sort((p, q) => q.diff - p.diff).slice(0, 6).map(t => `<div class="row" style="grid-template-columns:minmax(0,1.8fr) minmax(48px,1fr) max-content"><span class="rl"><span style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(L(t.unit_a))} | ${esc(L(t.unit_b))}">${esc(L(t.unit_a))} | ${esc(L(t.unit_b))}</span><small>${fmt.margin(t.margin_a)} next to ${fmt.margin(t.margin_b)}</small></span><span class="rb"><i style="width:${t.diff / top[0].diff * 100}%;background:${t.city_edge ? 'var(--ink)' : 'var(--muted)'}"></i></span><span class="rv">${t.diff.toFixed(1)}</span></div>`).join('');
  };
  seg('#aFaultYear', [{ v: '2024', label: '2024' }, { v: '2000', label: '2000' }], fy, v => { fy = v; drawFault() });
  drawFault();
}
