import { $, esc, fmt, load, tryLoad, titleCase, marginColor, choropleth, lines, barRows, seg } from './lib.js';
import { measureName } from './ch_c.js';

const KEY = 'sdAtlasExplore';
const GROUPS = [['sd_cpa', 'City of San Diego'], ['other_city', 'Cities'], ['county_cpa', 'Unincorporated']];
const mfmt = v => v === 0 ? 'Even' : (v > 0 ? 'R+' : 'D+') + Math.abs(v);
// areas that are not places: left out of the picker (a map click elsewhere can still open them), or given a plain name
const HIDE = /\(outside community plan polygons\)|RESERVE AREAS/;
const PLAIN = { 'City of San Diego: Military Facilities': 'Military bases (City of San Diego)', 'City of San Diego: Ncfua Subarea Ii': 'North City future urbanizing area',
  'City of San Diego: (outside community plan polygons)': 'Land outside community plans (City of San Diego)', 'City of San Diego: RESERVE AREAS (no community plan)': 'Reserve areas (City of San Diego)',
  'City of San Diego: Mid-City:Eastern Area': 'Eastern Area (Mid-City)', 'City of San Diego: Encanto Neighborhoods': 'Encanto Neighborhoods',
  'City of San Diego: Rancho Penasquitos': 'Rancho Peñasquitos', 'City of San Diego: Los Penasquitos Canyon': 'Los Peñasquitos Canyon' };
const fold = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); // "penasquitos" finds "Peñasquitos"
const sum = (a, f) => d3.sum(a, f);
const wmean = (rows, k, w) => { const r = rows.filter(x => x[k] != null && x[w]); const t = sum(r, x => x[w]); return t ? sum(r, x => x[k] * x[w]) / t : null };

export default async function (el, ctx) {
  // set first so maps elsewhere can call it even while the data is still loading
  // main.js's stub may already have recorded a unit (ctx.pendingExplore) before this module loaded
  let pending = ctx.pendingExplore ?? null, select = u => { pending = u };
  ctx.explore = u => select(u);
  const [cj, cu, cons, up, spray, cards, pulsesAndReg, tractsGeo, eg] = await Promise.all([
    load('ch_c'), load('ch_c_units'), load('ch_c_constellations'), load('ch_c_upwelling'),
    tryLoad('ch_d_local'), tryLoad('ch_d_cards'), load('ch_b'), load('geo_tracts'), tryLoad('ch_e_geo')]);
  const a = ctx.a, B = pulsesAndReg, L = u => PLAIN[u] || titleCase(ctx.label(u));
  const feats = ctx.geo.features.map(f => f.properties);
  const info = new Map(feats.map(p => [p.unit, p]));

  // ---------- indexes
  const pres = d3.group(a.series, d => d.unit);
  const gov = d3.group((ctx.gov?.governor || []).filter(d => d.unit_type === 'cpa' || d.unit_type === 'county'), d => d.unit_type === 'county' ? 'County' : d.unit);
  const shiftBy = new Map(a.shift.unit.map(u => [u.unit, u])), cc = a.shift.county_change;
  const govChg = new Map((ctx.gov?.governor_change_cpa || []).map(u => [u.unit, u]));
  const votes24 = u => pres.get(u)?.find(d => d.year === 2024)?.votes;
  const rank = (vals, u, k) => { const r = vals.filter(x => x[k] != null).sort((p, q) => q[k] - p[k]); const i = r.findIndex(x => x.unit === u); return i < 0 ? null : { i: i + 1, n: r.length } };
  const kc = cons.unit_cols, ku = new Map(cons.units.map(r => [r[0], Object.fromEntries(kc.map((c, i) => [c, r[i]]))]));
  const CNAME = ['Left end of the axis', 'Left of center', 'Right of center', 'Right end of the axis'];   // as the measures chapter names them
  const clusters = [...cons.clusters].sort((p, q) => p.mean_pc1 - q.mean_pc1);
  const cInfo = new Map(clusters.map((c, i) => [c.cluster, { ...c, short: CNAME[i] }]));
  const uc = up.unit_cols, upBy = new Map(up.units.map(r => [r[0], Object.fromEntries(uc.map((c, i) => [c, r[i]]))]));
  const cmeas = new Map(cj.measures.map(m => [m.id, m]));
  const bell = new Map((eg?.bellwethers?.all_units || []).map(u => [u.unit, u]));
  const bellC = eg?.bellwethers?.contests || [], bellYrs = d3.extent(bellC.filter(c => c.kind === 'candidate'), c => +c.date.slice(0, 4));
  // the set holds state propositions from only a few elections: name them
  const bellProps = [...new Set(bellC.filter(c => c.kind === 'measure' && /PROP \d/.test(c.contest)).map(c => c.date))].sort().map(d => d3.timeFormat('%B %Y')(new Date(d + 'T12:00')));
  const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const eType = new Map(B.ledger.map(r => [r.date, r.type]));
  const presNoGeo = Object.entries(a.meta.coverage).filter(([, c]) => c.nogeo_999_share >= 0.05).map(([y, c]) => [y, Math.round((c.nogeo_999_share + c.nogeo_other_share) * 100)]);   // all votes with no location, as on the Methods page

  // ---------- turnout and registration arrays by unit
  const P = B.pulses, pu = new Map(P.units.map((u, i) => [u, i])), ps = new Map(P.series.map(s => [s.id, s]));
  const turn = (id, u) => { const s = ps.get(id); if (!s) return null; if (u === 'County') { const r = d3.sum(s.registered.filter(Boolean)), b = d3.sum(s.registered.map((x, i) => x ? s.ballots[i] : 0)); return r ? Math.round(b / r * 1000) / 10 : null } return s.turnout_pct[pu.get(u)] };
  const R = B.registration, ri = new Map(R.units.map((u, i) => [u, i]));
  const regPct = (yr, k, u) => { if (u === 'County') return R.county.find(c => c.year === yr)?.[k] ?? null; return R.unit_series[yr]?.[k]?.[ri.get(u)] ?? null };
  const unitReg = (yr, u) => R.unit_series[yr]?.registered?.[ri.get(u)];

  // ---------- tracts by unit
  const tractUnit = new Map(tractsGeo.features.map(f => [f.properties.tract, f.properties.unit]));
  const demo = B.tracts_demo.rows.map(r => ({ ...r, unit: tractUnit.get(r.geoid) }));
  const DEMO = [
    ['Median household income (tract average)', 'median_hh_income', 'acs_universe_hh', v => '$' + fmt.int(Math.round(v / 1000) * 1000)],
    ['Renters', 'renter_pct', 'acs_universe_hh', fmt.pct],
    ['Median age (tract average)', 'median_age', 'acs_universe_pop', v => v.toFixed(1)],
    ['Hispanic or Latino', 'hispanic_pct', 'acs_universe_pop', fmt.pct],
    ['Foreign born', 'foreign_born_pct', 'acs_universe_pop', fmt.pct],
    ['Bachelor’s degree or more', 'bachelors_plus_pct', 'acs_universe_pop', fmt.pct],
  ];
  const turn24 = rows => { const r = sum(rows, x => x.reg), b = sum(rows, x => x.ballots); return r ? b / r * 100 : null };

  // ---------- units, grouped
  const units = feats.map(p => p.unit), pick = units.filter(u => !HIDE.test(u)), hidden = feats.filter(p => HIDE.test(p.unit));
  const grp = u => info.get(u).unit_type;
  const defaultUnit = feats.filter(p => p.unit_type === 'sd_cpa').sort((p, q) => q.pop20 - p.pop20)[0].unit;
  let cur = null;

  const lo = d3.min(pick.map(u => pres.get(u)?.find(d => d.year === 2024)).filter(d => d && d.votes >= 1000), d => d.margin_r);
  const hi = d3.max(pick.map(u => pres.get(u)?.find(d => d.year === 2024)).filter(d => d && d.votes >= 1000), d => d.margin_r);
  el.innerHTML = `
  <div class="kick">Neighborhood explorer</div>
  <h2>${pick.length} neighborhoods, from ${fmt.margin(lo)} to ${fmt.margin(hi)} in 2024: pick one and see its whole record</h2>
  <div class="lede"><p>Choose any city, City of San Diego community or unincorporated planning area, and this page gathers what the other pages say about it in one place: how it voted for president and governor, how far it has moved, who turns out, how it votes on ballot measures, which local candidates did well there, and who lives in it.</p>
  <p>Every chart sets the neighborhood against the county, and a click or tap on any map on these pages opens that neighborhood here. Areas with few voters are shown anyway, with a note, because a small area is still a place a candidate has to win or lose. The 2024 range in the heading counts neighborhoods with at least 1,000 two-party votes.${hidden.length ? ` The list has ${pick.length} of the ${units.length} areas: ${hidden.length === 2 ? 'two' : hidden.length} City of San Diego land areas with no community plan and ${fmt.int(d3.sum(hidden, p => p.pop20))} residents between them are left out of it, although a map click still opens them.` : ''}</p></div>
  <div class="hero" style="margin-top:22px"><div>
    <div class="ctl"><label for="gSel">Neighborhood</label><select id="gSel" aria-label="Neighborhood">${GROUPS.map(([k, n]) => `<optgroup label="${n}">${pick.filter(u => grp(u) === k).sort((p, q) => L(p).localeCompare(L(q))).map(u => `<option value="${esc(u)}">${esc(L(u))}</option>`).join('')}</optgroup>`).join('')}</select>
    <input id="gFind" class="search" type="search" placeholder="Type to find" aria-label="Find a neighborhood" style="width:min(220px,100%);margin:0"></div>
    <div id="gHead"></div></div>
    <div><div id="gMapWrap"></div><p class="note" id="gMapNote" style="margin-top:4px"></p></div></div>
  <div class="cols" id="gBody"></div>`;

  const sel = $('#gSel', el), find = $('#gFind', el);
  const stat = (b, s) => `<div><b>${b}</b><span>${s}</span></div>`;
  const legend = items => `<div class="leg" style="max-width:none;display:flex;flex-wrap:wrap;gap:4px 16px;margin:0 0 6px">${items.map(([c, t, dash]) => `<span><i style="display:inline-block;width:16px;vertical-align:middle;margin-right:5px;${dash ? `height:0;border-top:2px dashed ${c}` : `height:3px;background:${c}`}"></i>${esc(t)}</span>`).join('')}</div>`;
  const mount = (wrap, fn) => { wrap.innerHTML = '<div class="fig"></div>'; fn(wrap.firstChild) };
  const none = (wrap, msg) => { wrap.innerHTML = `<p class="note">${esc(msg)}</p>` };

  function render(u) {
    cur = u; sel.value = u;
    try { localStorage.setItem(KEY, u) } catch (e) { /* private mode */ }
    const p = info.get(u), name = L(u), kind = GROUPS.find(g => g[0] === p.unit_type)[1];
    const v24 = votes24(u), pr = pres.get(u) || [], pm = y => pr.find(d => d.year === y), cm = y => pres.get('County').find(d => d.year === y)?.margin_r;
    const g = gov.get(u) || [], gm = y => g.find(d => d.year === y), gcm = y => gov.get('County')?.find(d => d.year === y)?.margin_r;
    const sh = shiftBy.get(u), r1 = rank(a.shift.unit, u, 'chg_2016-2024'), r0 = rank(a.shift.unit, u, 'chg_2000-2016');
    const t26 = turn('g2026_rov', u), tc26 = turn('g2026_rov', 'County');
    const regD = regPct(2024, 'reg_dem_pct', u), regDc = regPct(2024, 'reg_dem_pct', 'County');
    const tiny = (unitReg(2024, u) || 0) < 100;
    const pv = pr.filter(d => d.votes > 0), maxV = d3.max(pv, d => d.votes);
    const small = !v24 ? (pv.length ? `No 2024 presidential votes are placed in this area. Other years have at most ${fmt.int(maxV)} two-party vote${maxV === 1 ? '' : 's'}, too few for the margins below to mean much.` : 'No presidential votes are placed in this area.') : v24 < 1000 ? `Small sample: only ${fmt.int(v24)} two-party votes in 2024, so a few hundred voters can move these numbers many points.` : p.pop20 < 1500 ? 'Small area: with fewer than 1,500 residents, the percentages should be read loosely.' : '';
    $('#gHead', el).innerHTML = `<h3 style="font-size:28px;margin-top:6px">${esc(name)}</h3><div class="meta" style="font-size:14px;color:var(--ink2)">${kind} · ${fmt.int(p.pop20)} residents (2020) · ${p.area_km2 != null ? fmt.int(Math.round(p.area_km2)) + ' km²' : ''}</div>
      ${small ? `<p class="callout" style="margin:12px 0 0">${esc(small)}</p>` : ''}
      <div class="stats">
      ${stat(pm(2024) ? fmt.margin(pm(2024).margin_r) : '–', `2024 president, county ${fmt.margin(cm(2024))}`)}
      ${stat(gm(2026) ? fmt.margin(gm(2026).margin_r) : '–', `2026 governor, county ${fmt.margin(gcm(2026))}`)}
      ${stat(sh?.['chg_2016-2024'] != null ? fmt.shift(sh['chg_2016-2024']) : '–', `move since 2016, county ${fmt.shift(cc['2016-2024'])}`)}
      ${stat(t26 != null && !tiny ? fmt.pct(t26) : '–', `2026 turnout, county ${fmt.pct(tc26)}`)}
      ${stat(regD != null && !tiny ? fmt.pct(regD) : '–', `registered Democratic, 2024; county ${fmt.pct(regDc)}`)}
      ${stat(v24 != null ? fmt.k(v24) : '–', 'two-party votes, 2024 president')}</div>`;

    // locator map: a fresh element each time so no stale redraw closure survives
    mount($('#gMapWrap', el), m => { m.style.height = '340px'; choropleth(m, { geo: ctx.geo, height: 340, key: f => f.properties.unit, value: x => ({ m: pres.get(x)?.find(d => d.year === 2024)?.margin_r, s: x === u }),
      // every neighborhood lightly shaded by its 2024 margin; the selected one at full strength, outlined in ink
      color: o => { const c = d3.color(marginColor(o.m, 60)); return c ? (o.s ? c : c.copy({ opacity: 0.45 })) + '' : 'var(--land)' }, label: (x, o) => `<b>${esc(L(x))}</b>${o.m != null ? '2024 ' + fmt.margin(o.m) + '<br>' : ''}${x === u ? 'shown now' : 'click or tap to open'}`, highlight: x => x === u,
      context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.4 }], onClick: x => select(x),
      annotate: (svg, proj, W, H, path) => { const ft = ctx.geo.features.find(f => f.properties.unit === u), [cx, cy] = path.centroid(ft);
        if (isFinite(cx)) svg.append('text').attr('class', 'maplab').attr('x', Math.max(4, Math.min(W - 4, cx))).attr('y', cy - 14).attr('text-anchor', cx < 70 ? 'start' : cx > W - 70 ? 'end' : 'middle').attr('pointer-events', 'none').text(name) } }) });
    $('#gMapNote', el).textContent = 'The whole county, shaded lightly by the 2024 presidential margin (blue Democratic, red Republican); the selected area is outlined. Click or tap another area to switch.';

    $('#gBody', el).innerHTML = `
    <figure><figcaption><h3>How ${esc(name)} voted compared with the county</h3><p>Two-party margin for the top of the ticket. Above the line is Republican.</p></figcaption>
      <div class="ctl"><div id="gMS"></div></div><div id="gMarLeg"></div><div id="gMar"></div>
      <p class="note">Two-party margin = (R − D) / (R + D) × 100. Presidential years 1996 to 2024; 2004 has no data for a few areas whose precincts were not yet placed${presNoGeo.length ? `; ${presNoGeo.map(([y, p]) => `${y} spreads ${p}%`).join(' and ')} of votes, cast in absentee groups or precincts with no location, pro rata` : ''}. Governor: every regular election from 1998 to 2026 (not the 2003 recall), certified results (1998, 2002 and 2006 spread about a quarter of votes, cast in absentee groups with no location, pro rata). Neighborhood votes are then fitted to the Secretary of State's official city totals (president 1996–2024, governor 1998–2022), so whole cities show their certified margins; in 2026 each city other than San Diego is set to the Registrar's governor votes in the precincts and mail-ballot groups of its own citywide contest.</p></figure>
    <figure><figcaption><h3>How far it moved, and where that ranks</h3><p>Change in margin, with the county's change alongside. Rank 1 is the neighborhood whose margin moved most toward Republicans, or least toward Democrats.</p></figcaption><div id="gShift"></div>
      <p class="note">Presidential spans need 1,000 two-party votes in both years; the governor span needs 1,000 in 2018, 2022 and 2026. Boundaries are today's.</p></figure>
    <figure><figcaption><h3>Who turns out here</h3><p>Share of registered voters who cast a ballot, against all neighborhoods together.</p></figcaption>
      <div class="ctl"><div id="gTS"></div></div><div id="gTurLeg"></div><div id="gTur"></div>
      <p class="note" id="gTurNote"></p></figure>
    <figure><figcaption><h3>Registration by party</h3><p>Share of registered voters at each general election. Party color for Democratic and Republican only.</p></figcaption><div id="gRegLeg"></div><div id="gReg"></div>
      <p class="note" id="gRegNote"></p></figure>
    <figure><figcaption><h3>How it votes on ballot measures</h3><p id="gMeasHead"></p></figcaption><div id="gMeas"></div></figure>
    <figure><figcaption><h3>Local politics</h3><p>Candidates in local races whose vote came disproportionately from here, from the Candidate Breakdown page.</p></figcaption><div id="gLocal"></div></figure>
    <figure class="span2"><figcaption><h3>Who lives here</h3><p>Census tracts inside the neighborhood, American Community Survey 5-year, release 2024.</p></figcaption><div id="gDemo"></div></figure>`;
    drawMargin('pres'); seg('#gMS', [{ v: 'pres', label: 'President' }, { v: 'gov', label: 'Governor' }], 'pres', drawMargin);
    drawShift(); drawTurnout('gen'); seg('#gTS', [{ v: 'gen', label: 'General elections' }, { v: 'pri', label: 'Primaries' }], 'gen', drawTurnout);
    drawReg(); drawMeasures(); drawLocal(); drawDemo();

    function drawMargin(mode) {
      const isP = mode === 'pres', ser = isP ? pr : g, cser = isP ? pres.get('County') : gov.get('County') || [];
      const xs = isP ? [1996, 2000, 2004, 2008, 2012, 2016, 2020, 2024] : [...new Set(cser.map(d => d.year))].sort();
      const mk = (rows, id, label, color, o) => ({ id, label, color, ...o, values: xs.map(x => ({ x, y: rows.find(d => d.year === x)?.margin_r ?? null })) });
      const s = [mk(cser, 'c', 'County', 'var(--muted)', { width: 2 }), mk(ser, 'u', name, 'var(--ink)', { emph: true, dots: true })];
      $('#gMarLeg', el).innerHTML = legend([[s[1].color, name], ['var(--muted)', 'County']]);
      if (!s[1].values.some(v => v.y != null)) return none($('#gMar', el), 'No votes are placed in this area for these elections.');
      mount($('#gMar', el), f => lines(f, { series: s, height: 250, labelEnds: false, xTicks: xs, yFmt: mfmt, refLine: 0 }));
    }

    function drawShift() {
      const rows = [];
      const row = (label, v, cv, rk, extra) => { if (v != null) rows.push({ label, value: v, sub: `county ${fmt.shift(cv)}${rk ? ` · rank ${rk.i} of ${rk.n}` : ''}${extra || ''}` }) };
      row('President 2000–2016', sh?.['chg_2000-2016'], cc['2000-2016'], r0);
      row('President 2016–2024', sh?.['chg_2016-2024'], cc['2016-2024'], r1);
      // moves from vote counts, not from the rounded margins
      const gvm = (k, y) => { const d = gov.get(k)?.find(x => x.year === y); return d?.dem != null ? (d.rep - d.dem) / (d.rep + d.dem) * 100 : null };
      const gmv = k => gvm(k, 2026) != null && gvm(k, 2022) != null ? gvm(k, 2026) - gvm(k, 2022) : null;
      const gAll = [...govChg.values()].filter(x => x.shift_2022_2026 != null).map(x => ({ unit: x.unit, s: gmv(x.unit) }));
      row('Governor 2022–2026', govChg.get(u)?.shift_2022_2026 != null ? gmv(u) : null, gmv('County'), rank(gAll, u, 's'));
      if (!rows.length) return none($('#gShift', el), 'Too few votes in the comparison years for a reliable shift.');
      barRows($('#gShift', el), rows, { diverging: true, f: fmt.shift, max: Math.max(30, d3.max(rows, r => Math.abs(r.value))) });
    }

    function drawTurnout(mode) {
      const ids = k => P.series.filter(s => k(s.id)).map(s => s.id);
      const yr = id => +id.match(/\d{4}/)[0];
      const ser = (idList, who, label, color, o) => ({ id: label, label, color, ...o, values: idList.map(id => ({ x: yr(id), y: turn(id, who) })) });
      if (tiny) { $('#gTurNote', el).textContent = ''; $('#gTurLeg', el).innerHTML = ''; return none($('#gTur', el), `Only ${fmt.int(unitReg(2024, u) || 0)} registered voter${unitReg(2024, u) === 1 ? '' : 's'} here in 2024, too few for a turnout percentage.`) }
      let s, note;
      if (mode === 'gen') {
        const sw = ids(i => /^g\d{4}$/.test(i)), rv = ids(i => /_rov$/.test(i));
        s = [ser(sw, 'County', 'County, voter file', 'var(--ink)', { width: 1.25, dash: '4 3' }), ser(rv, 'County', 'County, Registrar', 'var(--ink2)', { width: 1.25, dots: true, dash: '4 3' }),
          ser(sw, u, name + ', voter file', 'var(--ink)', { emph: true }), ser(rv, u, name + ', Registrar', 'var(--ink2)', { emph: true, dots: true })];
        const gp = k => { const x = turn('g2024_rov', k), y = turn('g2024', k); return x != null && y != null ? Math.abs(x - y).toFixed(1) : null }, gu = gp(u);
        note = `Two sources. Voter file: general elections 2004 to 2024, placed by 2020 population. Registrar: precinct counts placed in the neighborhood, 2020 to 2026. In 2024 they differ by ${gp('County')} points for the county${gu != null ? ` and ${gu} here` : ''}, and by much more in some campus and military areas, so each line should be read on its own. "County" here is all neighborhoods together.`;
      } else {
        const pri = ids(i => /^p/.test(i));
        s = [ser(pri, 'County', 'County', 'var(--ink2)', { width: 1.5, dash: '4 3' }), ser(pri, u, name, 'var(--ink)', { emph: true, dots: true })];
        note = 'Primary elections 2010 to 2026 from Registrar precinct counts. The county line is all neighborhoods together.';
      }
      $('#gTurNote', el).textContent = note;
      $('#gTurLeg', el).innerHTML = legend(s.map(x => [x.color, x.label, x.dash]));
      if (!s.some(x => x.id !== 'County' && x.values.some(v => v.y != null))) return none($('#gTur', el), 'No turnout is placed in this area.');
      mount($('#gTur', el), f => lines(f, { series: s, height: 250, labelEnds: false, yFmt: v => v + '%', xTicks: d3.range(2004, 2027, 4), yDomain: [d3.min(s.flatMap(x => x.values.map(v => v.y)).filter(v => v != null)) - 3, Math.min(100, d3.max(s.flatMap(x => x.values.map(v => v.y)).filter(v => v != null)) + 3)] }));
    }

    function drawReg() {
      if (tiny) return none($('#gReg', el), `Only ${fmt.int(unitReg(2024, u) || 0)} registered voter${unitReg(2024, u) === 1 ? '' : 's'} here in 2024, too few for party shares.`);
      const yrs = R.years, ks = [['reg_dem_pct', 'Democratic', 'var(--dem)', true], ['reg_rep_pct', 'Republican', 'var(--rep)', true], ['reg_dcl_pct', 'No party', 'var(--ink2)'], ['reg_other_pct', 'Other parties', 'var(--muted)']];
      const s = ks.map(([k, label, color, emph]) => ({ id: label, label, color, emph, values: yrs.map(x => ({ x, y: regPct(x, k, u) })) }));
      if (!s[0].values.some(v => v.y != null)) return none($('#gReg', el), 'No registration is placed in this area.');
      $('#gRegLeg', el).innerHTML = legend(ks.map(k => [k[2], k[1]]));
      mount($('#gReg', el), f => lines(f, { series: s, height: 250, labelEnds: false, xTicks: yrs.filter(y => y % 4 === 0), yFmt: v => v + '%', yDomain: [0, d3.max(s.flatMap(x => x.values.map(v => v.y)).filter(v => v != null)) + 3] }));
      $('#gRegNote', el).textContent = `Voter file, general elections 2004 to 2024. County in 2024: ${fmt.pct(regPct(2024, 'reg_dem_pct', 'County'))} Democratic, ${fmt.pct(regPct(2024, 'reg_rep_pct', 'County'))} Republican, ${fmt.pct(regPct(2024, 'reg_dcl_pct', 'County'))} no party. ${fmt.int(unitReg(2024, u) || 0)} registered in this area in 2024.`;
    }

    function drawMeasures() {
      const k = ku.get(u), upr = upBy.get(u);
      const bits = [];
      if (k) bits.push(`Measure group: <b>${esc(cInfo.get(k.cluster).short)}</b> (${cInfo.get(k.cluster).n_units} neighborhoods that vote alike on ballot measures, named for their place on the measure axis).`);
      else bits.push('Not in the measure clustering: too few votes on some countywide measure.');
      if (upr && upr.residual != null) bits.push(`President vs measures gap <b>${fmt.signed(upr.residual)}</b> points: ${upr.residual > 0 ? 'more Republican for president than its measure votes imply' : 'more Democratic for president than its measure votes imply'} (typical gap ${up.fit.resid_sd.toFixed(1)} points).`);
      $('#gMeasHead', el).innerHTML = bits.join(' ');
      const idx = cu.units.indexOf(u), out = [];
      if (idx >= 0) for (const [id, m] of Object.entries(cu.measures)) {
        const mm = cmeas.get(id), j = m.i.indexOf(idx);
        if (!mm || !mm.countywide || mm.year < 2008 || j < 0 || m.v[j] < 300 || mm.yes_pct == null) continue;   // before 2008 a quarter or more of votes had no location
        const nm = measureName(mm);
        out.push({ label: (t => t.length > 56 ? t.slice(0, 55).trimEnd() + '…' : t)((mm.level === 'state' ? `Prop ${mm.number}: ` : '') + nm), title: nm, sub: `${mm.year} · ${mm.level === 'state' ? 'state' : 'county'} measure · county ${fmt.pct(mm.yes_pct)} yes`, value: m.g ? m.g[j] : Math.round((m.y[j] - (mm.yes + mm.no ? mm.yes / (mm.yes + mm.no) * 100 : mm.yes_pct)) * 10) / 10, yes: m.y[j] });
      }
      const wrap = $('#gMeas', el);
      if (out.length < 10) return void (wrap.innerHTML = '<p class="note">Too few countywide measures have enough votes here for a comparison.</p>');
      out.sort((p, q) => q.value - p.value);
      const hi = out.slice(0, 5).map(r => ({ ...r, color: 'var(--accent)' })), lo = out.slice(-5).reverse().map(r => ({ ...r, color: 'var(--accent2)' }));
      wrap.innerHTML = `<div class="ctl" style="margin:0 0 4px"><b style="font-size:14px">Most supportive, relative to the county</b></div><div id="gHi"></div><div class="ctl" style="margin:14px 0 4px"><b style="font-size:14px">Least supportive, relative to the county</b></div><div id="gLo"></div>
        <p class="note">Yes share here minus the countywide yes share, in points, among ${out.length} state and county measures since 2008 with at least 300 yes and no votes here. Votes are allocated from precincts by population. Earlier measures are left out because, before 2008, 15–34% of each one's votes could not be placed directly and were spread pro rata.</p>`;
      const f = (v, r) => `${fmt.signed(v)} pts`;
      barRows($('#gHi', el), hi, { diverging: true, f, max: Math.max(...out.map(r => Math.abs(r.value))) });
      barRows($('#gLo', el), lo, { diverging: true, f, max: Math.max(...out.map(r => Math.abs(r.value))) });
    }

    function drawLocal() {
      const wrap = $('#gLocal', el), parts = [];
      const sp = (spray?.spray || []).map(s => ({ s, ix: (s.index.find(x => x[0] === u) || [])[1] })).filter(x => x.ix != null && x.ix > 1).sort((p, q) => q.ix - p.ix).slice(0, 6);
      if (sp.length) {
        parts.push(`<div id="gSpray"></div><p class="note">Index 1.00 is the candidate's overall share; 1.30× means 30% more of the contest's votes here than overall. Drawn from the 40 most geographically concentrated local candidates since 2012 and the top two in each City of San Diego mayor race (47 candidate-races).</p>`);
      } else parts.push('<p class="note">None of the tracked local candidates drew an unusually large share here.</p>');
      const cs = (cards?.cards || []).filter(c => c.best_units?.some(x => x[0] === u) && c.coalition_lean != null);
      if (cs.length) parts.push(`<p>${cs.length} local candidate${cs.length === 1 ? ' has' : 's have'} this among their best neighborhoods (up to three, in their latest local race); their average coalition lean is <b>${(v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2))(d3.mean(cs, c => c.coalition_lean))}</b> on a scale from +1 (moves with the Democratic vote) to −1 (moves with the Republican vote).</p>`);
      const b = bell.get(u);
      if (b) parts.push(`<p>Bellwether record: in <b>${b.matches} of ${b.contests}</b> countywide contests (${fmt.pct0(b.match_pct)}), this area's winner matched the county's; average gap to the county margin ${b.mad_pts.toFixed(1)} points. The contests: president, U.S. Senate and the partisan statewide offices from ${bellYrs[0]} to ${bellYrs[1]}, county measures${bellProps.length ? `, and the state propositions of ${andList(bellProps)} (state propositions of other elections are not in the set)` : ''}.</p>`);
      wrap.innerHTML = parts.join('');
      if (sp.length) barRows($('#gSpray', el), sp.map(({ s, ix }) => ({ label: titleCase(s.candidate), sub: `${titleCase(s.contest.replace(/\s+-\s+/, ' ')).replace(/(\d)(St|Nd|Rd|Th)\b/g, (m, d, x) => d + x.toLowerCase())}, ${d3.timeFormat('%B %Y')(new Date(s.date + 'T12:00'))}${{ primary: ' primary', special: ' special election', recall: ' recall' }[eType.get(s.date)] || ''}`, value: ix, color: 'var(--ink2)' })), { f: v => v.toFixed(2) + '×', max: Math.max(1.5, sp[0].ix) });
    }

    function drawDemo() {
      const ts = demo.filter(t => t.unit === u), wrap = $('#gDemo', el);
      if (!ts.length) return none(wrap, 'No census tracts are assigned to this area.');
      const rows = DEMO.map(([label, k, w, f]) => { const x = wmean(ts, k, w), c = wmean(demo, k, w); return `<tr><td>${esc(label)}</td><td class="num"><b>${x == null ? '–' : f(x)}</b></td><td class="num">${f(c)}</td></tr>` });
      const t24 = turn24(ts.filter(t => t.reg >= 300));
      rows.push(`<tr><td>Turnout, 2024 (Registrar route)</td><td class="num"><b>${t24 == null ? '–' : fmt.pct(t24)}</b></td><td class="num">${fmt.pct(turn24(demo.filter(t => t.reg >= 300)))}</td></tr>`);
      wrap.innerHTML = `<div class="scroll"><table class="dt"><thead><tr><th scope="col" style="padding:8px">Measure</th><th class="num" scope="col" style="padding:8px">${esc(name)}</th><th class="num" scope="col" style="padding:8px">County</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
        <p class="note">Aggregated from ${ts.length} census tract${ts.length > 1 ? 's' : ''} assigned to this area (a tract goes to the area holding most of its people), weighted by the tract's households (income, renters) or people (the rest). The two medians are weighted averages of tract medians (income by households, age by people), not true medians${B.tracts_demo.summary.county_acs ? `: the Census Bureau's own county medians are $${fmt.int(B.tracts_demo.summary.county_acs.median_hh_income)} household income and ${B.tracts_demo.summary.county_acs.median_age.toFixed(1)} years of age` : ''}; education uses all people as weight, not only those 25 and older. County = all tracts. Tracts with under 300 registered voters are left out of turnout.${ts.length < 3 ? ' Small sample: three or fewer tracts.' : ''}</p>`;
    }
  }

  select = u => {
    if (!info.has(u)) return;
    render(u);
    document.getElementById('explore')?.scrollIntoView({ behavior: 'auto', block: 'start' });
  };
  sel.addEventListener('change', () => render(sel.value));
  find.addEventListener('input', () => {
    const q = fold(find.value.trim()); if (!q) return;
    const by = pick.map(x => [x, fold(L(x))]);
    const hit = by.find(([, n]) => n.startsWith(q)) || by.find(([, n]) => n.includes(q));
    if (hit && hit[0] !== cur) render(hit[0]);
  });
  let start = defaultUnit;
  try { const s = localStorage.getItem(KEY); if (s && info.has(s)) start = s } catch (e) { /* ignore */ }
  if (pending && info.has(pending)) start = pending;
  render(start);
  if (pending) requestAnimationFrame(() => document.getElementById('explore')?.scrollIntoView());
}
