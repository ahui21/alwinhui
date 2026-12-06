import { $, esc, fmt, load, dumbbell, METRO, marginColor, divLegend, choropleth, barRows, scatter, seg, fig, tip, hideTip, table } from './lib.js';

// Title case for the Registrar's upper-case contest and place names; same-named state and county offices get their level.
const LEVEL = { TREASURER: 'State Treasurer', CONTROLLER: 'State Controller', 'TREASURER-TAX COLLECTOR': 'County Treasurer-Tax Collector' };
const tc = s => LEVEL[s] || String(s ?? '').replace(/^UNITED STATES REPRESENTATIVE/, 'US REPRESENTATIVE').toLowerCase().replace(/(^|[^\w'])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/(?!^)\b(Of|The|And|To|For|On|In|Or|By)\b|(?!^)\bA\b(?= [A-Z][a-z])/g, w => w.toLowerCase()).replace(/\b(Us|Sd|Sdusd|Mts|Aj|Pj)\b/g, w => w.toUpperCase()).replace(/\b(\d+)([a-z])\b/g, (m, d, l) => d + l.toUpperCase());
const short = c => {
  let m;
  if ((m = c.match(/^COUNTY OF SAN DIEGO - MEASURE (\w+)/))) return 'County Measure ' + m[1];
  if ((m = c.match(/^SAN DIEGO UNIFIED SCHOOL DISTRICT - MEASURE (\w+)/))) return 'SD Unified Measure ' + m[1];
  if ((m = c.match(/BOARD OF SUPERVISORS DISTRICT NO\. (\d)/))) return 'Supervisor District ' + m[1];
  if ((m = c.match(/^PROP (\d+)/))) return 'Prop ' + m[1];
  if ((m = c.match(/^(.+?) - MEASURE (\w+)/))) return tc(m[1].replace(/^CITY OF /, '')) + ' Measure ' + m[2];
  return tc(c);
};
const lastName = n => n.replace(/\s+(Jr\.?|III|II)$/i, '').split(/\s+/).pop();
// fig() keeps one resize observer bound to its first draw closure; reset it when the data changes.
const reset = e => { if (typeof e === 'string') e = $(e); e._ro?.disconnect(); e._ro = null; e._drawn = 0; return e };
const distLabel = (k, d) => ({ us_house: 'CD-' + d, state_senate: 'Senate ' + d, state_house: 'Assembly ' + d, supervisor: 'Supervisor ' + d, sd_council: 'Council ' + d }[k] || k + ' ' + d);

const pts = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1);
const corr = (xs, ys) => { const mx = d3.mean(xs), my = d3.mean(ys); return d3.sum(xs, (x, i) => (x - mx) * (ys[i] - my)) / Math.sqrt(d3.sum(xs, x => (x - mx) ** 2) * d3.sum(ys, y => (y - my) ** 2)) };

// Two-column flow chart (Sankey drawn by hand, no d3-sankey). flow: ch_e_flows entry. opts: color(targetName), short(name), hi: [sourceName, targetName], hdr: [left, right]
function flowChart(el, flow, { color, short, hi, hdr, height = 520 }) {
  const info = new Map(flow.links.map(l => [l.source + '>' + l.target, l]));
  const nm = id => id.slice(2);
  const raw = flow.sankey.links.map(l => ({ s: nm(l.source), t: nm(l.target), v: l.value })).filter(l => l.v > 0);
  const order = side => flow.sankey.nodes.filter(n => n.side === side).map(n => n.name);
  const L = order('primary').filter(n => raw.some(l => l.s === n)), R = order('general').filter(n => raw.some(l => l.t === n));
  const lv = new Map(L.map(n => [n, d3.sum(raw.filter(l => l.s === n), l => l.v)])), rv = new Map(R.map(n => [n, d3.sum(raw.filter(l => l.t === n), l => l.v)]));
  const nodeRaw = new Map(flow.sankey.nodes.map(n => [n.name + n.side, n]));
  return fig(reset(el), (svg, W, H) => {
    svg.selectAll('*').remove();
    const narrow = W < 520, lm = narrow ? 84 : 190, rm = narrow ? 100 : 190, nw = 10, top = 30, gap = narrow ? 14 : 15;
    const k = Math.min((H - top - 4 - gap * (L.length - 1)) / d3.sum([...lv.values()]), (H - top - 4 - gap * (R.length - 1)) / d3.sum([...rv.values()]));
    const place = (names, vals) => { let y = top; const o = new Map(); for (const n of names) { const h = Math.max(2, vals.get(n) * k); o.set(n, { y, h, off: 0 }); y += h + gap } return o };
    const lp = place(L, lv), rp = place(R, rv);
    const xl = lm, xr = W - rm;
    const links = raw.map(l => ({ ...l, ...info.get(l.s + '>' + l.t), h: l.v * k, hi: hi && l.s === hi[0] && l.t === hi[1] }));
    for (const n of L) { let o = 0; for (const l of links.filter(l => l.s === n).sort((a, b) => R.indexOf(a.t) - R.indexOf(b.t))) { l.y0 = lp.get(n).y + o; o += l.h } }
    for (const n of R) { let o = 0; for (const l of links.filter(l => l.t === n).sort((a, b) => L.indexOf(a.s) - L.indexOf(b.s))) { l.y1 = rp.get(n).y + o; o += l.h } }
    const xm = (xl + nw + xr) / 2;
    svg.append('text').attr('class', 'axlab').attr('x', xl).attr('y', 12).attr('text-anchor', narrow ? 'start' : 'end').text(narrow ? hdr[0].split(' ')[0] : hdr[0]);
    svg.append('text').attr('class', 'axlab').attr('x', xr + nw).attr('y', 12).attr('text-anchor', narrow ? 'end' : 'start').text(narrow ? hdr[1].split(' ')[0] : hdr[1]);
    const op = l => l.hi ? 0.78 : hi ? 0.28 : 0.42;
    const rib = svg.append('g').selectAll('path').data([...links].sort((a, b) => a.hi - b.hi)).join('path')
      .attr('d', l => `M${xl + nw},${l.y0} C${xm},${l.y0} ${xm},${l.y1} ${xr},${l.y1} L${xr},${l.y1 + l.h} C${xm},${l.y1 + l.h} ${xm},${l.y0 + l.h} ${xl + nw},${l.y0 + l.h}Z`)
      .attr('fill', l => color(l.t)).attr('fill-opacity', op).style('cursor', 'default')
      .on('mousemove click', function (ev, l) {
        d3.select(this).attr('fill-opacity', 0.85);
        tip(`<b>${esc(short(l.s))} to ${esc(short(l.t))}</b>${l.share != null ? `${l.share.toFixed(1)}% of this group${l.se ? ` (standard error ${l.se.toFixed(1)} points)` : ''}` : ''}<div class="sub">about ${fmt.int(Math.round(l.v))} people</div>`, ev);
      }).on('mouseleave', function (ev, l) { d3.select(this).attr('fill-opacity', op(l)); hideTip() });
    const drawNodes = (names, pos, vals, xx, side) => {
      const g = svg.append('g').selectAll('g').data(names).join('g');
      g.append('rect').attr('x', xx).attr('y', n => pos.get(n).y).attr('width', nw).attr('height', n => pos.get(n).h).attr('fill', 'var(--ink2)')
        .on('mousemove click', (ev, n) => { const r = nodeRaw.get(n + side); tip(`<b>${esc(n)}</b>${fmt.int(Math.round(vals.get(n)))} people${r?.actual != null ? `<div class="sub">certified: ${fmt.int(r.actual)}</div>` : ''}`, ev) }).on('mouseleave', hideTip);
      g.append('text').attr('x', side === 'primary' ? xx - 6 : xx + nw + 6).attr('y', n => pos.get(n).y + pos.get(n).h / 2 + 4).attr('text-anchor', side === 'primary' ? 'end' : 'start')
        .style('fill', 'var(--ink)').style('font-size', '12.5px').attr('pointer-events', 'none').each(function (n) { const t = d3.select(this); t.append('tspan').style('font-weight', 600).text(short(n)); if (!narrow) t.append('tspan').style('fill', 'var(--ink2)').text(' ' + fmt.k(vals.get(n))) });
    };
    drawNodes(L, lp, lv, xl, 'primary'); drawNodes(R, rp, rv, xr, 'general');
    const h = links.find(l => l.hi);
    if (h && h.share != null) svg.append('text').attr('class', 'endlab').attr('x', xm).attr('y', (h.y0 + h.y1) / 2 + h.h / 2 - 2).attr('text-anchor', 'middle').text(h.share.toFixed(h.share % 1 ? 1 : 0) + '%');
  }, { height });
}

const OFFICE = { statewide_partisan: 'Statewide office', statewide_nonpartisan: 'Statewide nonpartisan', board_of_equalization: 'Board of Equalization', us_house: 'US House', state_senate: 'State Senate', state_assembly: 'State Assembly', judicial_retention: 'Judicial retention', county_board_of_education: 'County Board of Education', community_college_board: 'College board', school_board: 'School board', county_supervisor: 'Supervisor', county_office: 'County office', city_mayor: 'Mayor', city_council: 'City council', city_office: 'City office', special_district: 'Special district', community_planning_group: 'Planning group', state_measure: 'State measure', local_measure: 'Local measure' };

export default async function (el, ctx) {
  const [f, gov, C, FL, A] = await Promise.all([ctx.f || load('ch_f'), ctx.gov || load('ch_f_governor'), load('ch_f_contests'), load('ch_e_flows'), ctx.a || load('ch_a')]);
  const NU = ctx.geo.features.length; // neighborhoods on the map
  const L = ctx.label || (u => u), H = f.headline, LC = f.latecount, M = f.modes, R = f.retention, NL = f.newlines;
  const lg = LC.county.find(c => c.contest === 'GOVERNOR');
  const gcounty = y => gov.governor.find(d => d.unit_type === 'county' && d.year === y);
  const mr = d => (d.rep - d.dem) / (d.rep + d.dem) * 100; // R-minus-D margin from votes, not the rounded margin_r
  const mar2 = v => (v > 0 ? 'R+' : 'D+') + Math.abs(v).toFixed(2); // two decimals, so printed differences add up
  const g26 = gcounty(2026), g22 = gcounty(2022), g18 = gcounty(2018), m26 = mr(g26), m22 = mr(g22), m18 = mr(g18);
  const contests = C.contests;
  const govC = contests.find(c => c.contest === 'GOVERNOR');
  const becerra = govC.candidates.find(c => c.party === 'DEM'), hilton = govC.candidates.find(c => c.party === 'REP');

  // late-count neighborhoods (governor, CPAs with >= 2,000 two-party votes)
  const lateU = LC.units.filter(u => u.contest === 'GOVERNOR' && u.unit_type === 'cpa' && u.a_final + u.b_final >= 2000);
  const lateMap = new Map(lateU.map(u => [u.unit, u]));
  const lateDem = lateU.filter(u => u.shift_late_minus_nov8 < 0).length;
  const lateMeas = LC.county.filter(c => c.share_of === 'yes_share'), NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
  const lateMeasUp = lateMeas.filter(c => c.shift_late_minus_nov8 > 0).length;
  // fixed-ground governor change
  const chg = gov.governor_change_cpa, chgMap = new Map(chg.map(u => [u.unit, u]));
  const flips = chg.filter(u => u.margin_2022 > 0 && u.margin_2026 < 0), flipsBack = chg.filter(u => u.margin_2022 < 0 && u.margin_2026 > 0);
  const towardD = chg.filter(u => u.shift_2022_2026 < 0).length;
  const coro = f.registration_vs_ballots.find(r => r.district === 'CITY OF CORONADO');
  const coroCpa = gov.governor.find(d => d.year === 2026 && d.unit === 'City of Coronado');
  // 2016-2024 presidential shift (chapter A) vs 2022-2026 governor shift
  const aShift = new Map((ctx.a?.shift?.unit || []).map(u => [u.unit, u['chg_2016-2024']]));
  const pairs = chg.filter(u => aShift.get(u.unit) != null);
  const rBack = pairs.length > 2 ? corr(pairs.map(u => aShift.get(u.unit)), pairs.map(u => u.shift_2022_2026)) : null;
  // modes
  const GS = M.governor_split;
  const modeRows = M.contests.filter(c => c.gap_pts != null && c.vc_two_option_votes >= 500);
  const props = M.contests.filter(c => /^PROP \d+/.test(c.contest));
  const flipProps = props.filter(c => c.share_vote_center > 50 && c.share_mail < 50);
  // turnout extremes
  const RB = f.registration_vs_ballots;
  const lo = d3.least(RB, r => r.turnout_pct), hi = d3.greatest(RB, r => r.turnout_pct);
  // rows with no 2026 contest of their own: summed by home address, short the mail-group ballots the family's contests do not place
  const UNP = H.ballots_unplaced_by_home_precinct, unpOf = r => r.family === 'supervisorial' ? UNP.supervisorial_1_3 : UNP.city_of_san_diego_and_unincorporated;
  const noC = RB.filter(r => r.contest == null && !r.ballots_exact), exC = RB.filter(r => r.contest == null && r.ballots_exact);
  const turnNote = `${noC.map(dname).join(', ').replace(/, ([^,]*)$/, ' and $1')} have no 2026 contest of their own; their ballots are summed from precincts by home address, which leaves out ${fmt.int(UNP.supervisorial_1_3)} mail-group ballots among Supervisorial districts 1 to 3 and ${fmt.int(UNP.city_of_san_diego_and_unincorporated)} between the City of San Diego and the unincorporated area, so each reads low by at most ${d3.max(noC, r => unpOf(r) / (r.turnout_registered ?? r.registered) * 100).toFixed(1)} points.${exC.length ? ` ${exC.map(dname).join(', ')} ${exC.length > 1 ? 'have' : 'has'} no contest either but ${exC.length > 1 ? 'are' : 'is'} exact: the county minus the other districts of ${exC.length > 1 ? 'their' : 'its'} kind.` : ''}`;
  const rost = RB.filter(r => r.turnout_registered);   // rows on the precinct-roster basis
  // flows (June to November, ecological inference)
  const fgov = FL.governor_2026, may = FL.mayor_2020;
  const govLink = (s, t) => fgov.links.find(l => l.source === s && l.target === t), mayLink = (s, t) => may.links.find(l => l.source === s && l.target === t);
  const gBec = fgov.sankey.nodes.find(n => n.id === 'T:Xavier Becerra');
  const fitShare = fgov.diagnostics.share_of_registered_in_fit ?? fgov.coverage.share_of_registered_in_fit;
  // district lean, 2024 president to 2026 governor, against the county's own move (D-positive points)
  const PF = f.district_lean.map(p => ({ ...p, swing: p.gov26_dem_margin - p.pres24_dem_margin }));
  const cP = mr(gov.county_long.find(d => d.office === 'president' && d.year === 2024)), cMove = cP - m26;
  PF.forEach(p => { p.rel = p.swing - cMove });
  const pfBig = d3.greatest(PF, p => p.rel), pfBack = PF.filter(p => p.rel < 0);
  const moreLess = v => `${Math.abs(v).toFixed(1)} ${v >= 0 ? 'more' : 'less'}`;
  const runs = ns => { ns = ns.map(Number).sort((a, b) => a - b); return ns.every((n, i) => !i || n === ns[i - 1] + 1) ? `${ns[0]}–${ns[ns.length - 1]}` : ns.slice(0, -1).join(', ') + ' and ' + ns[ns.length - 1] };
  const pfNums = k => runs(PF.filter(p => p.kind === k).map(p => p.district));
  const lateAgainst = LC.county.filter(c => c.share_of === 'leader_share_of_top_two' && c.shift_late_minus_nov8 < 0);
  const mailMode = lg.by_mode.mail, nSup = R.county.filter(j => j.court === 'Supreme Court').length;
  const juneDiff = Object.entries(fgov.coverage.june_candidate_sums_vs_sos_san_diego_row).filter(([, v]) => v.sos !== v.precincts).sort((a, b) => a[1].precincts - b[1].precincts);
  const dato = R.county.find(j => /Dato/.test(j.judge));
  const cd48d = NL.districts.find(d => d.district === 48), cd48w = cd48d.candidates[0];
  const others = R.county.filter(j => j !== dato);

  el.innerHTML = `
  <div class="kick">2026, certified</div>
  <h2>Becerra carried the county, and ballots counted late leaned further his way</h2>
  <div class="lede"><p>Xavier Becerra carried San Diego County by ${Math.abs(m26).toFixed(0)} points over Steve Hilton, and Hilton's two-party share was ${Math.abs(lg.shift_late_minus_nov8).toFixed(2)} points lower among the ${lg.late_share_of_ballots_pct}% of ballots counted after the Registrar's semi-official count (${lg.share_nov8.toFixed(2)}% to ${lg.share_late.toFixed(2)}%). The Registrar certified ${fmt.int(H.ballots)} ballots, which against the ${fmt.int(H.registered)} registered voters on its precinct roster is a turnout of ${H.turnout_pct.toFixed(1)}% (the report at close of registration counts ${fmt.int(H.registered_close_of_registration)}). Becerra won ${fmt.pct(becerra.pct)} of the county's two-party vote for governor, the most Democratic result of the last three midterms on the same ground, as the county went from ${mar2(m22)} in 2022 to ${mar2(m26)}, a ${Math.abs(m26 - m22).toFixed(1)}-point move (${mar2(m18)} in 2018).</p>
  <p>The semi-official count, which the Registrar's file shows was written by the morning of Nov 6, understated that margin. In fact, the late ballots, ${fmt.int(lg.ballots_late)} of them, were more Democratic in almost every neighborhood and more favorable to ${lateMeasUp === lateMeas.length ? `the ${NUM[lateMeas.length] || lateMeas.length} local measures shown` : `${lateMeasUp} of the ${lateMeas.length} local measures shown`}.${lateAgainst.length ? ` However, not every race moved toward the same side: ${lateAgainst.map(c => `${esc(c.a)}'s share of the top two in ${esc(short(c.contest))} was ${Math.abs(c.shift_late_minus_nov8).toFixed(1)} points lower among late ballots`).join('; ')}.` : ''} Thus a close race read from the semi-official count could still move.</p></div>

  <div class="cols">
    <figure class="span2" id="f-late"><figcaption><h3>Ballots counted after the semi-official count leaned Democratic and moved local races too</h3><p>Hilton's two-party share was ${Math.abs(lg.shift_late_minus_nov8).toFixed(2)} points lower among late ballots. This is not a mail versus vote-center difference: in the final count Hilton had ${GS.rep_share_mail.toFixed(2)}% of mail votes and ${GS.rep_share_vote_center.toFixed(2)}% of vote-center votes. The open dot is the share among votes in the semi-official count, the filled dot the share among votes counted later, and the black tick the certified result. The map shows the same gap for governor by neighborhood.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div>
        <div class="stats"><div><b>${lg.late_share_of_ballots_pct}%</b><span>of ballots counted after the semi-official count (${fmt.int(lg.ballots_late)} of ${fmt.int(lg.ballots_final)})</span></div><div><b style="white-space:normal">${lg.share_nov8.toFixed(2)}% → ${lg.share_late.toFixed(2)}%</b><span>Hilton's two-party share, semi-official count → late votes</span></div></div>
        <div class="fig" id="fLate"></div>
        <div id="fLateCounty" class="note"></div></div>
      <div><div class="fig" id="fLateMap"></div><div id="fLateLeg"></div></div></div>
      <p class="note">Semi-official count: the Registrar's semi-official statement of votes by precinct. Every part of the workbook is time-stamped 8:59 on Nov 6, 2026, so it holds the count as of that morning or earlier. Late is certified minus semi-official, from contest totals. Shares are of the two options shown (Republican and Democrat for governor; yes and no for measures; the top two for nonpartisan offices). Map: the ${fmt.int(LC.meta.GOVERNOR.unit_precincts_placed)} precincts with a location and governor votes in either count (${fmt.int(LC.meta.GOVERNOR.unit_precincts_placed_nov8_votes)} of them had votes in the semi-official count), placed on census blocks; the ${fmt.int(LC.meta.GOVERNOR.masked_precincts)} precincts whose semi-official governor row is masked for small counts and the mail-ballot groups, which have no location, are left out. ${lateU.length} of ${NU} neighborhoods have enough votes (at least 2,000 two-party votes).</p>
    </figure>

    <figure class="span2 more" id="fFlow"><figcaption><h3>People who skipped June supplied much of Becerra's November vote</h3><p>This is a model estimate, and an imperfect one: it puts ${fmt.k(gBec.predicted)} votes on Becerra against ${fmt.k(gBec.actual)} certified. Each ribbon is a group of people at the June (or March) primary and where they ended up in November, estimated by ecological inference from precinct totals, so these are estimated shares of groups, not counts of individuals.</p></figcaption>
      <div class="ctl"><div id="eFlowSeg"></div></div>
      <div class="stats" id="eFlowStats"></div>
      <div class="callout" id="eFlowCaveat" style="margin-bottom:12px"></div>
      <div class="fig" id="eFlowFig"></div>
      <p class="note" id="eFlowNote"></p>
    </figure>

    <figure class="span2 more"><figcaption><h3>Mail and vote-center voters split the governor's race almost identically</h3><p>The late shift is not a mail versus vote-center difference: among mail ballots alone, Hilton had ${mailMode.share_nov8.toFixed(1)}% of those in the semi-official count and ${mailMode.share_late.toFixed(1)}% of those counted later. The data show when ballots were counted, not when they arrived. The first chart gives Hilton's share by how the vote was cast and by when it was counted. The dot plot shows, for every contest, how far the vote-center share sat from the mail share, and below it are the 14 state propositions, mail vs vote center.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div>
        <div id="fMode"></div>
        <p class="note" style="margin:10px 0 18px">Mail was ${H.mail_share_pct}% of governor votes. The gap between mail and vote-center votes is ${(GS.gap_pts < 0 ? '−' : '+') + Math.abs(GS.gap_pts).toFixed(2)} points; the gap between the semi-official count and later-counted votes is ${(lg.shift_late_minus_nov8 < 0 ? '−' : '+') + Math.abs(lg.shift_late_minus_nov8).toFixed(2)}.</p>
        <h3 style="font-size:17px">${flipProps.map(c => short(c.contest)).join(', ').replace(/, ([^,]*)$/, ' and $1')} won a yes majority at vote centers but not by mail</h3>
        <div class="fig" id="fProps"></div></div>
      <div><div class="fig" id="fGap"></div></div></div>
      <p class="note">The Registrar splits votes, not ballots, by mode; the governor contest, voted on ${(100 - govC.rolloff_pct).toFixed(1)}% of ballots, stands in for ballots. Dot plot: ${modeRows.length} contests with at least 500 vote-center votes for the two options compared (median gap ${pts(M.summary.gap_median)}, 10th to 90th percentile ${pts(M.summary.gap_p10)} to ${pts(M.summary.gap_p90)}). Proposition results are the San Diego County count only, not the statewide outcome.</p>
    </figure>

    <figure class="span2" id="f-gov"><figcaption><h3>Most neighborhoods moved toward the Democrat from 2022 to 2026</h3><p>${towardD} of ${chg.length} neighborhoods moved toward the Democrat, and ${flips.length} that voted for Dahle went to Becerra. The figures are the governor's two-party margin on fixed neighborhood boundaries. The map shows the change for the span picked, and the list gives the 2022 margin (open dot) and 2026 margin (filled), largest moves first.</p></figcaption>
      <div class="ctl"><div id="fGovSpan"></div></div>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="fGovMap"></div><div id="fGovLeg"></div>
        <div class="callout" style="margin-top:16px"><b>Coronado split by one vote</b> in the Registrar's precinct results for the city. Inside the ${coro.precincts} precincts of Coronado's council race, Hilton had ${fmt.int(coro.gov_rep)} votes and Becerra ${fmt.int(coro.gov_dem)}. Coronado was ${fmt.margin(chgMap.get('City of Coronado')?.margin_2022)} in 2022. Registration there is ${coro.rep_pct}% Republican and ${coro.dem_pct}% Democratic.<br><br><b>Went from Dahle to Becerra:</b> ${flips.map(u => esc(L(u.unit))).join(', ')} (Coronado itself is within one vote).${flipsBack.length ? '' : ' None went the other way.'}</div></div>
      <div><div class="stats" style="margin-top:0"><div><b>${mar2(m18)}</b><span>county, 2018</span></div><div><b>${mar2(m22)}</b><span>county, 2022</span></div><div><b>${mar2(m26)}</b><span>county, 2026</span></div></div>
        <div style="max-height:600px;overflow:auto;padding-right:6px"><div class="fig" id="fGovRank"></div></div></div></div>
      <p class="note">${chg.length} of ${NU} neighborhoods with enough votes (at least 1,000 two-party votes in all three years). ${coroCpa.rep === coro.gov_rep && coroCpa.dem === coro.gov_dem ? "In 2026 each city other than San Diego is set to the Registrar's governor votes in the precincts and mail-ballot groups of its own citywide contest, so Coronado shows the same one-vote split here." : `The tie uses the Registrar's precinct membership for Coronado; the neighborhood map spreads unlocated mail-ballot groups pro rata and shows Coronado at Hilton ${fmt.int(coroCpa.rep)}, Becerra ${fmt.int(coroCpa.dem)}, so placement methods differ by a vote or two and a one-vote lead either way is within the method.`} ${rBack != null ? `The neighborhoods that moved most toward Republicans for president from 2016 to 2024 did not clearly swing back most for governor: across ${pairs.length} neighborhoods the correlation between the two moves is weak (r = ${rBack.toFixed(2).replace('-', '−')}${rBack < 0 ? '; the negative sign is a slight tendency for the neighborhoods that moved most toward Republicans to move more toward Becerra' : ''}).` : ''}</p>
    </figure>

    <figure class="span2" id="f-southbay"><figcaption><h3>Districts covering the South Bay and southeastern San Diego moved furthest toward the Democrat</h3><p>From 2024 president to 2026 governor the county moved ${cMove.toFixed(1)} points toward the Democrat. ${esc(distLabel(pfBig.kind, pfBig.district))} moved ${pfBig.rel.toFixed(1)} points more than that; ${pfBack.length} of ${PF.length} districts moved less. The open dot is 2024 president and the filled dot 2026 governor, both two-party margins in the district's San Diego precincts, and the right column gives the move toward the Democrat, more or less than the county's.</p></figcaption>
      <div class="fig" id="fPark"></div>
      <p class="note">This compares a different office and a different nominee: the 2024 presidential race and the 2026 governor's race between Xavier Becerra and Steve Hilton. Part of any district's move may reflect the candidates rather than a change in its voters, and for that reason each district is measured against the county's own move (${fmt.margin(cP)} for president, ${mar2(m26)} for governor). ${PF.length} districts in force for Nov 2026: US House ${pfNums('us_house')}, State Senate ${pfNums('state_senate')}, Assembly ${pfNums('state_house')} (San Diego County portions), Supervisors ${pfNums('supervisor')} and City of San Diego council ${pfNums('sd_council')}. 2026 governor votes are the Registrar's precinct totals for each district's own contest (State Senate 39, with no contest, is every precinct outside the other four). 2024 presidential votes for State Senate, Assembly and Supervisor are the Secretary of State's official San Diego County figures, and for council the Registrar's official district totals (none of those lines has changed since 2021); for US House they are 2024 precinct votes placed on today's lines through 2020 census blocks. Supervisor and council districts not on the 2026 ballot are placed by the Registrar's August 2026 home-precinct labels; on the districts that were on the ballot, that labeling reproduces the exact governor margin within ${f.meta.coverage.district_lean.label_placement_max_diff_pts.toFixed(2)} points.</p>
    </figure>

    <figure class="more"><figcaption><h3>Judicial retention followed the party vote</h3><p>Where Hilton ran well, judges lost more votes (r = ${R.stats.corr_cpa_unweighted.toFixed(2)}). Each dot is a neighborhood, plotted by its average No share across the ${R.county.length} appellate justices on the ballot (${nSup} Supreme Court, ${R.county.length - nSup} Court of Appeal) against Hilton's two-party share. The bars show each judge's county No share.</p></figcaption>
      <div class="fig" id="fRetScatter"></div>
      <div id="fRetJudges" style="margin-top:18px"></div>
      <p class="note">${R.stats.units_cpa} of ${NU} neighborhoods with enough votes (at least ${R.stats.min_votes_per_judge} yes and no votes for every judge); dot size: votes per judge. Slope: ${R.stats.slope_cpa_no_per_gov_rep_pt} points of No per point of Hilton share; tract level (${R.stats.tracts} tracts) r = ${R.stats.corr_tract_unweighted}. William S. Dato is the exception: his No share has almost no relation to the governor vote (r = ${dato.corr_cpa_gov_rep.toFixed(2)}, every other judge ${d3.min(others, j => j.corr_cpa_gov_rep).toFixed(2)} to ${d3.max(others, j => j.corr_cpa_gov_rep).toFixed(2)}). San Diego County count only; retention is decided statewide or district-wide.</p></figure>

    <figure class="more"><figcaption><h3>Turnout varied widely across cities and districts</h3><p>It ran from ${fmt.pct(lo.turnout_pct)} in ${esc(dname(lo))} to ${fmt.pct(hi.turnout_pct)} in ${esc(dname(hi))}. The bars show ballots cast over registered voters, sorted, and the thin bar under each shows registration: Democratic, No Party Preference and others, Republican.</p></figcaption>
      <div class="ctl"><div id="fTurnSeg"></div></div>
      <div id="fTurn"></div>
      <p class="note">Registered: the Registrar's report at close of registration (Oct 31; county ${fmt.int(H.registered_close_of_registration)}). Ballots: the district's own contest where it has one. ${turnNote}${rost.length ? ` Those ${rost.length} rows use the registered voters on the Registrar's precinct roster for the same precincts, the basis of the county figure, instead of the close-of-registration report: ${rost.map(r => `${dname(r)}, ${fmt.int(r.turnout_registered)} (report: ${fmt.int(r.registered)})`).join('; ')}.` : ''} County turnout ${fmt.pct(H.turnout_pct)} (certified ballots over the ${fmt.int(H.registered)} registered on the Registrar's precinct roster).</p></figure>

    <figure class="span2"><figcaption><h3>${esc(cd48w.name)} carried CD-48's San Diego part by ${cd48d.house_margin_d_minus_r} points</h3><p>This was the first general election on the new congressional lines, which the June primary had already used. ${NL.summary.pres_2024_votes_changing_district_pct}% of San Diego's 2024 two-party presidential votes now sit in a different district number. The maps show San Diego County's part of districts 48 to 52, shaded by the 2024 presidential margin of the voters inside each line. The old CD-48's San Diego part voted ${fmt.margin(NL.lines_2024pres_2026gov.find(r => r.lines === 'old_2022_2024' && r.district === 48).pres_2024_margin_r)} for president in 2024; the new one's voted ${fmt.margin(NL.lines_2024pres_2026gov.find(r => r.lines === 'new_2026' && r.district === 48).pres_2024_margin_r)}. The whole district extends outside the county; only its San Diego part is counted here.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><div class="note" style="margin:0 0 4px"><b>Old lines (2022, 2024)</b></div><div class="fig" id="fCdOld"></div></div><div><div class="note" style="margin:0 0 4px"><b>New lines (2026)</b></div><div class="fig" id="fCdNew"></div></div></div><div id="fCdLeg"></div></div>
      <div><div id="fCdTable"></div></div></div>
      <p class="note">2024 presidential votes and 2026 governor votes placed on census blocks, then assigned to districts by block (Census TIGER congressional district files cd119 for the old lines, cd120 for the new). Registration: the Registrar's report on the 2021 (old) and 2025 (new) lines, first row old, second row new. CD-48 and CD-49 extend outside the county; their House results here are the San Diego portion only. The share changing district counts 2024 two-party presidential votes whose block has a different district number under the new lines.</p>
    </figure>

    <figure class="span2 more"><figcaption><h3>Every 2026 contest, with its winner and roll-off</h3><p>Search for any contest, candidate or place. Roll-off is the share of ballots that skipped the contest, and how it grows down the ballot is covered in <a href="#voters">Who votes</a>.</p></figcaption>
      <div class="note" style="margin:0 0 6px"><b>Most skipped single-seat contests</b></div><div id="fRollTop" style="max-width:760px"></div>
      <div id="fTable" style="margin-top:28px"></div>
      <p class="note">${contests.length} contests, certified summary. Statewide, Board of Equalization, retention and partial-district contests show the San Diego County count only: the name shown is who led in San Diego County, not the winner. Margin: first minus second place (for multi-seat races, last winner minus first loser; for measures, yes minus no, so negative where no led), points of all votes in the contest. Vote-for numbers are not published; they are inferred from votes per ballot, so roll-off for multi-seat contests is a lower bound.</p>
    </figure>
  </div>`;

  // ---- 1. late count
  const lateRows = LC.county.map(c => {
    const isGov = c.contest === 'GOVERNOR';
    const who = c.share_of === 'yes_share' ? 'yes' : c.share_of === 'rep_two_party_share' ? `${c.a} (R)` : c.a;
    return { label: isGov ? 'Governor' : short(c.contest), a: c.share_nov8, b: c.share_late, fin: c.share_final, bold: isGov,
      ca: isGov ? 'var(--rep)' : null, cb: isGov ? 'var(--rep)' : c.share_of === 'yes_share' ? 'var(--yes)' : 'var(--ink2)', d: c.shift_late_minus_nov8,
      html: `<b>${esc(isGov ? 'Governor' : short(c.contest))}</b>${esc(who)} share<div class="tr">Semi-official count<span>${fmt.pct(c.share_nov8)}</span></div><div class="tr">Late votes<span>${fmt.pct(c.share_late)}</span></div><div class="tr">Certified<span>${fmt.pct(c.share_final)}</span></div><div class="sub">${fmt.int(c.ballots_late)} late ballots, ${c.late_share_of_ballots_pct}% of ${fmt.int(c.ballots_final)}</div>` };
  });
  dumbbell('#fLate', lateRows, { domain: [30, 75], xFmt: v => v + '%', val: r => pts(r.d), rowH: 30, labelW: 200, ref: 50 });
  $('#fLateCounty').innerHTML = `Shares shown: Hilton's for governor; yes for measures (Measure M needed 55%); ${esc(LC.county.filter(c => c.share_of === 'leader_share_of_top_two').map(c => c.a + ' in ' + short(c.contest)).join(', '))} of the top two. Right column: late minus semi-official count, points.`;
  choropleth('#fLateMap', { geo: ctx.geo, fitTo: METRO, height: 520, key: ft => ft.properties.unit, value: u => lateMap.get(u)?.shift_late_minus_nov8, color: v => marginColor(v, 10),
    label: (u, v) => { const d = lateMap.get(u); return `<b>${esc(L(u))}</b>${d ? `Hilton share: ${fmt.pct(d.share_nov8)} semi-official → ${fmt.pct(d.share_late)} late<div class="sub">late minus semi-official: ${pts(v)} points · ${fmt.int(d.a_final + d.b_final)} two-party votes</div>` : 'too few votes'}` },
    context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.35 }], onClick: u => ctx.explore?.(u) });
  // share terms, not margins: the ticks are points of Hilton's two-party share
  const stops = d3.range(0, 1.0001, 0.1).map(s => `${marginColor((s - 0.5) * 20, 10)} ${Math.round(s * 100)}%`).join(',');
  $('#fLateLeg').innerHTML = `<div class="leg"><span class="lt">Hilton's share, late votes minus the semi-official count. County ${pts(lg.shift_late_minus_nov8)} pts; ${lateDem} of ${lateU.length} neighborhoods toward Becerra with this precinct placement (${lateU.length} of ${NU} with enough votes)</span><div class="ramp" style="background:linear-gradient(90deg,${stops})"></div>
    <div class="ticks">${[-10, -5, 0, 5, 10].map(v => `<span style="left:${(v + 10) * 5}%">${v === 0 ? '0' : pts(v).replace('.0', '') + (Math.abs(v) === 10 ? ' pts' : '')}</span>`).join('')}</div><div class="ends"><span>toward Becerra</span><span>toward Hilton</span></div></div>`;

  // ---- 1b. June-to-November flows (moved from chapter E)
  {
    let which = 'gov';
    const dnv = ['Did not vote in June', 'Did not vote in November'];
    const FLOWS = {
      gov: { f: fgov, hi: ['Did not vote in June', 'Xavier Becerra'], hdr: ['June 2026 primary', 'November 2026'], color: t => t === 'Xavier Becerra' ? 'var(--dem)' : t === 'Steve Hilton' ? 'var(--rep)' : 'var(--muted)',
        short: n => ({ 'Did not vote in June': 'Did not vote', 'Did not vote in November': 'Did not vote', 'Voted in June, skipped the governor race': 'Skipped race', 'Voted in November, skipped the governor race': 'Skipped race', 'Other June candidates': 'Other June' })[n] || lastName(n) },
      may: { f: may, hi: ['Scott Sherman', 'Voted Barbara Bry'], hdr: ['March 2020 primary', 'November 2020 runoff'], color: t => t === 'Voted Barbara Bry' ? 'var(--ink2)' : t === 'Voted Todd Gloria' ? 'var(--ink)' : 'var(--muted)',
        short: n => n.startsWith('Not a March') ? 'Not a March voter' : n.startsWith('No mayor vote') ? 'No mayor vote' : n.startsWith('Voted ') ? n.slice(6).split(' ').pop() : n === 'Other March candidates' ? 'Other March' : lastName(n) },
    };
    const draw = () => {
      const c = FLOWS[which], f = c.f, stats = [], mayCov = may.coverage;
      if (which === 'gov') {
        const nv = govLink('Did not vote in June', 'Xavier Becerra'), nh = govLink('Did not vote in June', 'Steve Hilton'), sm = govLink('Matt Mahan', 'Steve Hilton'), hbn = fgov.sankey.nodes.find(n => n.id === 'T:Steve Hilton');
        stats.push([`${nv.share.toFixed(1)}%`, `of people who skipped June voted Becerra (standard error ${nv.se.toFixed(1)} points)`], [`${(nv.people / gBec.predicted * 100).toFixed(1)}%`, `of the model's Becerra votes came from non-June voters`], [`${(nh.people / hbn.predicted * 100).toFixed(1)}%`, `of Hilton's came from non-June voters`]);
        $('#eFlowCaveat').innerHTML = `<b>Read with care.</b> These are estimates of how groups moved, inferred from precinct totals, not observed switching. The fit uses only the ${fgov.diagnostics.precincts_in_fit} of ${fmt.int(fgov.diagnostics.precincts_joined_by_id)} precincts that exist in both elections with the same number and a registered-voter count within −10% to +15% of June's; they hold ${fmt.int(fgov.diagnostics.registered_in_fit)} registered voters, ${fmt.pct(fitShare)} of the ${fmt.int(fgov.coverage.registered_total_enr_map)} on the Registrar's November results map. The estimates are then applied to county totals. Bootstrap errors understate the real uncertainty, and estimates near 0% or 100% are the least reliable.`;
        $('#eFlowNote').textContent = `June 2 and November 3, 2026, San Diego County. ${fgov.diagnostics.precincts_in_fit} consolidated precincts (${fmt.pct(fitShare)} of the registered voters on the Registrar's results map) fit by constrained least squares with 100 bootstrap resamples. Ribbon sizes are people, scaled to county totals. Fit check: the model puts ${fmt.int(gBec.predicted)} votes on Becerra against ${fmt.int(gBec.actual)} certified, and ${fmt.int(hbn.predicted)} on Hilton against ${fmt.int(hbn.actual)}. "Did not vote" in November includes people who left the rolls and votes not cast for governor are shown as "Skipped race". ${(fgov.bound_cells || []).length} of the estimated flows sit at the 0% or 100% limit of the model; read those as "nearly all" or "almost none", not as exact. Hover a November candidate for the certified total.${juneDiff.length ? ` June totals are sums over the Registrar's precinct file, ${d3.min(juneDiff, ([, v]) => v.sos - v.precincts)} to ${d3.max(juneDiff, ([, v]) => v.sos - v.precincts)} votes under the Secretary of State's county count for ${juneDiff.length} candidates (${juneDiff.map(([n, v]) => `${esc(lastName(n))} ${fmt.int(v.precincts)} against ${fmt.int(v.sos)}`).join(', ')}).` : ''}`;
      } else {
        const sb = mayLink('Scott Sherman', 'Voted Barbara Bry'), bg = mayLink('Barbara Bry', 'Voted Todd Gloria'), nm_ = mayLink('Not a March mayor voter (did not vote, skipped the race or newly registered)', 'Voted Todd Gloria'), gT = may.sankey.nodes.find(n => n.id === 'T:Voted Todd Gloria');
        stats.push([`${sb.share.toFixed(1)}%`, `of Sherman's March voters went to Bry (standard error ${sb.se.toFixed(1)} points)`], [`${bg.share.toFixed(1)}%`, `of Bry's March voters went to Gloria`], [`${(nm_.people / gT.predicted * 100).toFixed(0)}%`, `of the model's Gloria votes came from people with no March mayor vote`]);
        $('#eFlowCaveat').innerHTML = `<b>Read with care.</b> These are estimates of how groups moved, inferred from tract totals, not observed switching. The ${mayCov.tracts} tracts in the fit hold ${(mayCov.march_votes_in_fit / mayCov.city_march_votes * 100).toFixed(1)}% of March and ${(mayCov.nov_votes_in_fit / mayCov.city_nov_votes * 100).toFixed(1)}% of November city votes, but precinct votes are placed in tracts by population, and small groups (Williamson, Riel, Singh) are poorly identified. Bootstrap errors understate the real uncertainty.`;
        const bT = may.sankey.nodes.find(n => n.id === 'T:Voted Barbara Bry');
        $('#eFlowNote').textContent = `City of San Diego mayor, March 3 and November 3, 2020, an open seat. ${mayCov.tracts} of ${mayCov.tracts_city} city census tracts are used (at least 98% inside the city). Fit check: the model puts ${fmt.int(bT.predicted)} votes on Bry against ${fmt.int(bT.actual)} actual in these tracts and ${fmt.int(gT.predicted)} on Gloria against ${fmt.int(gT.actual)}. "Not a March voter" lumps non-voters, people who skipped the race and new registrants; "No mayor vote" lumps non-voters and undervotes.`;
      }
      $('#eFlowStats').innerHTML = stats.map(([b, s]) => `<div><b>${b}</b><span>${esc(s)}</span></div>`).join('');
      const fe = $('#eFlowFig');
      flowChart(fe, f, { ...c, height: which === 'gov' ? (innerWidth < 520 ? 640 : 560) : 440 });
    };
    seg('#eFlowSeg', [{ v: 'gov', label: 'Governor 2026, June to November' }, { v: 'may', label: 'San Diego mayor 2020, March to November' }], which, v => { which = v; $('#eFlowFig').innerHTML = ''; draw() });
    draw();
  }

  // ---- 2. mail vs vote center
  barRows('#fMode', [
    { label: 'Mail votes', value: GS.rep_share_mail, color: 'var(--rep)', sub: fmt.int(GS.votes_mail) + ' votes' },
    { label: 'Vote-center votes', value: GS.rep_share_vote_center, color: 'var(--rep)', sub: fmt.int(GS.votes_vote_center) + ' votes' },
    { label: 'In the semi-official count', value: lg.share_nov8, color: 'var(--rep)', sub: fmt.int(lg.a_nov8 + lg.b_nov8) + ' votes' },
    { label: 'Counted later', value: lg.share_late, color: 'var(--rep)', sub: fmt.int(lg.a_late + lg.b_late) + ' votes' },
  ], { max: 50, f: v => v.toFixed(2) + '%' });
  const propRows = [...props].sort((p, q) => +p.contest.match(/\d+/)[0] - +q.contest.match(/\d+/)[0]).map(c => ({ label: short(c.contest), a: c.share_mail, b: c.share_vote_center, bold: flipProps.includes(c), cb: flipProps.includes(c) ? 'var(--ink)' : 'var(--ink2)',
    html: `<b>${esc(tc(c.contest))}</b><div class="tr">Yes, mail<span>${fmt.pct(c.share_mail)}</span></div><div class="tr">Yes, vote center<span>${fmt.pct(c.share_vote_center)}</span></div><div class="tr">Yes, all<span>${fmt.pct(c.share_total)}</span></div><div class="sub">San Diego County count only</div>` }));
  dumbbell('#fProps', propRows, { domain: [10, 70], ref: 50, xFmt: v => v + '%', rowH: 22, labelW: 70, legend: '○ mail  ● vote center' });
  const BANDS = [['rep_two_party_share', 'Party contests: Republican share'], ['yes_share', 'Measures and retention: yes share'], ['leader_share_of_top_two', "Nonpartisan offices: leader's share of top two"]];
  fig('#fGap', (svg, W, H) => {
    svg.selectAll('*').remove();
    const m = { l: 10, r: 10, t: 10, b: 40 }, bh = (H - m.t - m.b) / BANDS.length;
    const x = d3.scaleLinear().domain([-16, 17]).range([m.l, W - m.r]);
    svg.append('g').attr('class', 'grid').selectAll('line').data(x.ticks(8)).join('line').attr('x1', x).attr('x2', x).attr('y1', m.t).attr('y2', H - m.b);
    svg.append('line').attr('class', 'ref').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', H - m.b);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 520 ? 5 : 8).tickFormat(v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v)).tickSize(0).tickPadding(8));
    svg.append('text').attr('class', 'axlab').attr('x', x(0) - 6).attr('y', H - 4).attr('text-anchor', 'end').text('← mail higher');
    svg.append('text').attr('class', 'axlab').attr('x', x(0) + 6).attr('y', H - 4).text('vote center higher →');
    const nodes = [];
    BANDS.forEach(([k, lab], i) => {
      const cy = m.t + i * bh + bh / 2 + 8;
      svg.append('text').attr('class', 'rowlab').attr('x', m.l).attr('y', m.t + i * bh + 14).style('fill', 'var(--ink)').style('font-weight', 600).text(lab);
      modeRows.filter(c => c.share_of === k).forEach(c => nodes.push({ c, x0: x(c.gap_pts), y0: cy, x: x(c.gap_pts), y: cy, hi: flipProps.includes(c) }));
    });
    const sim = d3.forceSimulation(nodes).force('x', d3.forceX(n => n.x0).strength(1)).force('y', d3.forceY(n => n.y0).strength(0.06)).force('c', d3.forceCollide(4.4)).stop();
    for (let i = 0; i < 200; i++) sim.tick();
    nodes.forEach(n => { n.y = Math.max(n.y0 - bh / 2 + 16, Math.min(n.y0 + bh / 2 - 12, n.y)) });
    svg.append('g').selectAll('circle').data(nodes).join('circle').attr('cx', n => n.x).attr('cy', n => n.y).attr('r', n => n.hi ? 5 : 3.8)
      .attr('fill', n => n.hi ? 'var(--ink)' : 'var(--ink2)').attr('fill-opacity', n => n.hi ? 1 : 0.55).attr('stroke', 'var(--surface)').attr('stroke-width', n => n.hi ? 1.5 : 0.5)
      .on('mousemove click', (ev, n) => tip(`<b>${esc(tc(n.c.contest))}</b>${esc(n.c.a)} share<div class="tr">Mail<span>${fmt.pct(n.c.share_mail)}</span></div><div class="tr">Vote center<span>${fmt.pct(n.c.share_vote_center)}</span></div><div class="sub">gap ${pts(n.c.gap_pts)} points · ${fmt.int(n.c.vc_two_option_votes)} vote-center votes</div>`, ev)).on('mouseleave', hideTip);
    const hl = nodes.filter(n => n.hi).sort((p, q) => p.x - q.x);
    svg.append('g').selectAll('text').data(hl).join('text').attr('class', 'ptlab').attr('x', n => n.x).attr('y', (n, i) => i % 2 ? n.y + 19 : n.y - 10).attr('text-anchor', 'middle').text(n => short(n.c.contest));
  }, { height: 470 });

  // ---- 3. governor on fixed ground
  const SPANS = [['2018_2022', '2018 → 2022'], ['2022_2026', '2022 → 2026'], ['2018_2026', '2018 → 2026']];
  let span = '2022_2026';
  const drawGov = () => {
    const k = 'shift_' + span, [y0, y1] = span.split('_');
    const cc = mr(gcounty(+y1)) - mr(gcounty(+y0));
    $('#fGovMap')._drawn = 0;
    choropleth('#fGovMap', { geo: ctx.geo, fitTo: METRO, height: 520, key: ft => ft.properties.unit, value: u => chgMap.get(u)?.[k], color: v => marginColor(v, 30),
      label: (u, v) => { const d = chgMap.get(u); return `<b>${esc(L(u))}</b>${d ? `${fmt.shift(v)}, ${y0}–${y1}<div class="tr">2018<span>${fmt.margin(d.margin_2018)}</span></div><div class="tr">2022<span>${fmt.margin(d.margin_2022)}</span></div><div class="tr">2026<span>${fmt.margin(d.margin_2026)}</span></div>` : 'too few votes'}` },
      highlight: u => span === '2022_2026' && flips.some(x => x.unit === u), context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.35 }], onClick: u => ctx.explore?.(u) });
    divLegend('#fGovLeg', { cap: 30, title: `Change in governor margin, ${y0}–${y1} (county ${fmt.shift(cc)})${span === '2022_2026' ? '; outlined: Dahle to Becerra' : ''}`, left: 'toward the Democrat', right: 'toward the Republican', ticks: [-30, -15, 0, 15, 30] });
  };
  seg('#fGovSpan', SPANS.map(([v, label]) => ({ v, label })), span, v => { span = v; drawGov() });
  drawGov();
  dumbbell('#fGovRank', [...chg].sort((p, q) => p.shift_2022_2026 - q.shift_2022_2026).map(u => ({ label: L(u.unit), a: u.margin_2022, b: u.margin_2026, ca: marginColor(u.margin_2022, 40), cb: marginColor(u.margin_2026, 40), bold: flips.includes(u) || u.unit === 'City of Coronado', d: u.shift_2022_2026,
    html: `<b>${esc(L(u.unit))}</b><div class="tr">2022 Newsom–Dahle<span>${fmt.margin(u.margin_2022)}</span></div><div class="tr">2026 Becerra–Hilton<span>${fmt.margin(u.margin_2026)}</span></div><div class="sub">${fmt.shift(u.shift_2022_2026)} · ${fmt.int(u.votes_2026)} two-party votes in 2026</div>` })),
    { domain: [-75, 50], ref: 0, xFmt: v => v === 0 ? 'Even' : (v < 0 ? 'D+' : 'R+') + Math.abs(v), val: r => fmt.shift(r.d), rowH: 20, labelW: 170, legend: 'Margin: ○ 2022  ● 2026 · change' });

  // ---- 3b. district lean, 2024 president to 2026 governor (moved from chapter D)
  dumbbell('#fPark', [...PF].sort((a, b) => b.rel - a.rel).map(p => ({ label: distLabel(p.kind, p.district), a: -p.pres24_dem_margin, b: -p.gov26_dem_margin, cb: marginColor(-p.gov26_dem_margin, 50), d: p.rel,
    html: `<b>${esc(distLabel(p.kind, p.district))}</b><div class="tr">2024 president<span>${fmt.margin(-p.pres24_dem_margin)}</span></div><div class="tr">2026 governor<span>${fmt.margin(-p.gov26_dem_margin)}</span></div><div class="sub">moved ${Math.abs(p.swing).toFixed(1)} points toward the ${p.swing >= 0 ? 'Democrat' : 'Republican'}, ${moreLess(p.rel)} than the county's ${cMove.toFixed(1)} · ${fmt.int(p.gov26_two_party)} governor two-party votes</div>` })),
    { domain: [-70, 20], ref: 0, xFmt: v => v === 0 ? 'Even' : (v < 0 ? 'D+' : 'R+') + Math.abs(v), val: r => moreLess(r.d), valW: 74, rowH: 22, labelW: 110, narrowLabelW: 96, legend: '○ 2024 president  ● 2026 governor · right: vs county', legendAt: 'start' });

  // ---- 4. retention
  scatter('#fRetScatter', { height: 380, xLabel: "Hilton's two-party share, 2026 →", yLabel: '↑ Average No share, 17 judges', xFmt: v => v + '%', yFmt: v => v + '%', fit: true,
    pts: R.units.map(u => ({ id: u.unit, x: u.gov_rep_share_2026, y: u.mean_no_pct, r: u.votes_per_judge, label: L(u.unit), color: 'var(--ink2)',
      html: `<b>${esc(L(u.unit))}</b><div class="tr">Average No<span>${fmt.pct(u.mean_no_pct)}</span></div><div class="tr">Range over judges<span>${fmt.pct(u.min_no_pct)}–${fmt.pct(u.max_no_pct)}</span></div><div class="tr">Hilton share<span>${fmt.pct(u.gov_rep_share_2026)}</span></div><div class="sub">${fmt.int(u.votes_per_judge)} votes per judge</div>` })),
    labels: [d3.least(R.units, u => u.mean_no_pct).unit], onClick: p => ctx.explore?.(p.id) });
  barRows('#fRetJudges', [...R.county].sort((p, q) => q.no_pct - p.no_pct).map(j => ({ label: j.judge, sub: `${j.court} · r = ${j.corr_cpa_gov_rep.toFixed(2)}`, value: j.no_pct, color: j === dato ? 'var(--ink)' : 'var(--ink2)',
    title: `${j.judge}: ${fmt.int(j.yes)} yes, ${fmt.int(j.no)} no; roll-off ${j.rolloff_pct}%` })), { max: 40, f: v => fmt.pct(v) });

  // ---- 5. turnout by district
  const FAM = [['supervisorial', 'Supervisor'], ['congressional_2025', 'Congress'], ['state_senate', 'State Senate'], ['state_assembly', 'Assembly'], ['city', 'Cities']];
  let fam = 'city';
  const drawTurn = () => {
    const rs = RB.filter(r => r.family === fam || (fam === 'city' && r.family === 'unincorporated')).sort((p, q) => q.turnout_pct - p.turnout_pct);
    $('#fTurn').innerHTML = `<div class="rows">` + rs.map(r => {
      const oth = 100 - r.dem_pct - r.rep_pct;
      const t = `${dname(r)}: ${fmt.int(r.ballots)} ballots of ${fmt.int(r.turnout_registered ?? r.registered)} registered. Registration ${r.dem_pct}% D, ${r.rep_pct}% R, ${r.npp_pct}% No Party Preference.${r.winner ? ' ' + r.winner + ' won by ' + r.margin_pts + ' points' + (/PORTION ONLY/.test(r.contest || '') ? ' in the San Diego portion' : '') + '.' : ''} Governor: ${fmt.margin(r.gov_margin_r)}.`;
      return `<div class="row" title="${esc(t)}"><span class="rl">${esc(dname(r))}<small>${fmt.pct(r.dem_pct)} D · ${fmt.pct(r.rep_pct)} R</small></span><span><span class="rb" style="display:block"><i style="width:${r.turnout_pct}%;background:var(--ink2)"></i></span><span style="display:flex;height:5px;margin-top:3px;border-radius:2px;overflow:hidden"><i style="width:${r.dem_pct}%;background:var(--dem)"></i><i style="width:${oth}%;background:var(--muted);opacity:.5"></i><i style="width:${r.rep_pct}%;background:var(--rep)"></i></span></span><span class="rv">${fmt.pct(r.turnout_pct)}</span></div>`;
    }).join('') + '</div>';
  };
  seg('#fTurnSeg', FAM.map(([v, label]) => ({ v, label })), fam, v => { fam = v; drawTurn() });
  drawTurn();

  // ---- 6. new congressional lines
  const cdFeat = ctx.ctxGeo.features.filter(x => x.properties.layer === 'congress');
  const cdAll = { type: 'FeatureCollection', features: cdFeat };
  const county = ctx.ctxGeo.features.find(x => x.properties.layer === 'county');
  const lineVal = (lines, cd) => NL.lines_2024pres_2026gov.find(r => r.lines === lines && r.district === cd);
  const cdMap = (sel, plan, lines) => fig(sel, (svg, W, H) => {
    svg.selectAll('*').remove();
    const proj = d3.geoMercator().fitExtent([[4, 4], [W - 4, H - 4]], cdAll), path = d3.geoPath(proj);
    const fs = cdFeat.filter(x => x.properties.plan === plan);
    svg.append('g').selectAll('path').data(fs).join('path').attr('d', path).attr('fill', x => marginColor(lineVal(lines, x.properties.cd)?.pres_2024_margin_r, 40)).attr('stroke', 'var(--surface)').attr('stroke-width', 1.5)
      .on('mousemove click', (ev, x) => { const v = lineVal(lines, x.properties.cd); tip(`<b>CD-${x.properties.cd}, ${plan === '2026' ? 'new' : 'old'} lines</b>San Diego County part<div class="tr">2024 president<span>${fmt.margin(v.pres_2024_margin_r)}</span></div><div class="tr">2026 governor<span>${fmt.margin(v.gov_2026_margin_r)}</span></div><div class="sub">${fmt.int(v.pres_2024_dem + v.pres_2024_rep)} two-party votes in 2024</div>`, ev) }).on('mouseleave', hideTip);
    if (county) svg.append('path').datum(county).attr('d', path).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-opacity', 0.4).attr('stroke-width', 0.6).attr('pointer-events', 'none');
    svg.append('g').selectAll('text').data(fs).join('text').attr('class', 'maplab').attr('text-anchor', 'middle').attr('pointer-events', 'none')
      .attr('transform', x => `translate(${path.centroid(x)})`).attr('dy', 4).text(x => x.properties.cd);
  }, { height: innerWidth < 600 ? 200 : 300 });
  cdMap('#fCdOld', '2022-2024', 'old_2022_2024');
  cdMap('#fCdNew', '2026', 'new_2026');
  divLegend('#fCdLeg', { cap: 40, title: '2024 presidential margin, San Diego County part of each district', ticks: [-40, -20, 0, 20, 40] });
  table('#fCdTable', { search: false, limit: 5, rows: NL.districts.map(d => {
    const o = lineVal('old_2022_2024', d.district), n = lineVal('new_2026', d.district), w = d.candidates[0];
    return { cd: d.district, reg: d.rep_pct_2025 - d.dem_pct_2025, pres: n.pres_2024_margin_r, house: d.house_margin_d_minus_r, d, o, n, w };
  }), cols: [
    { k: 'cd', label: 'District', html: r => `<b>CD-${r.cd}</b>${r.d.san_diego_portion_only ? '<br><small style="color:var(--ink2)">SD part</small>' : ''}` },
    { k: 'reg', label: 'Registration % D · R', html: r => `<span style="white-space:nowrap">${r.d.dem_pct_2021.toFixed(1)} · ${r.d.rep_pct_2021.toFixed(1)}</span><br><span style="white-space:nowrap">→ ${r.d.dem_pct_2025.toFixed(1)} · ${r.d.rep_pct_2025.toFixed(1)}</span>` },
    { k: 'pres', label: '2024 president', num: true, html: r => `${fmt.margin(r.o.pres_2024_margin_r)}<br>→ ${fmt.margin(r.n.pres_2024_margin_r)}` },
    { k: 'house', label: '2026 House', html: r => `${esc(r.w.name)} <span class="pill ${r.w.party === 'DEM' ? 'd' : 'r'}">${r.w.party === 'DEM' ? 'D' : 'R'}</span><br><small style="color:var(--ink2)">by ${r.d.house_margin_d_minus_r} pts${r.d.san_diego_portion_only ? ' in San Diego County' : ''}</small>` },
  ] });
  $('#fCdTable').insertAdjacentHTML('afterbegin', `<div class="stats" style="margin-top:0"><div><b>${NL.summary.pres_2024_votes_changing_district_pct}%</b><span>of 2024 two-party presidential votes now in a different district number</span></div><div><b style="white-space:normal">${fmt.margin(lineVal('old_2022_2024', 48).pres_2024_margin_r)} → ${fmt.margin(lineVal('new_2026', 48).pres_2024_margin_r)}</b><span>CD-48's San Diego part, 2024 president, old → new lines</span></div></div>`);

  // ---- 7. every contest
  const top = contests.filter(c => c.vote_for === 1 && c.rolloff_pct != null).sort((p, q) => q.rolloff_pct - p.rolloff_pct).slice(0, 6);
  barRows('#fRollTop', top.map(c => ({ label: tc(c.contest), sub: (OFFICE[c.office_type] || '') + (c.unopposed ? ' · unopposed' : '') + ' · ' + fmt.int(c.ballots) + ' ballots', value: c.rolloff_pct, color: 'var(--ink2)' })), { max: 50, f: v => fmt.pct(v) });
  // ponytail: candidate names ride in the 'name' sort key so table() search finds them
  const rows = contests.map(c => {
    const meas = c.yes_pct != null, cands = [...c.candidates].sort((p, q) => q.votes - p.votes);
    let lead, leadHtml;
    if (meas) { lead = `${c.result} (${fmt.pct(c.yes_pct)} yes)`; leadHtml = `${esc(c.result.replace(' in San Diego County', ''))}, ${fmt.pct(c.yes_pct)} yes${c.threshold_pct !== 50 ? ` <small style="color:var(--ink2)">(needs ${c.threshold_pct.toFixed(c.threshold_pct % 1 ? 1 : 0)}%)</small>` : ''}${c.county_portion_only ? '<br><small style="color:var(--ink2)">in San Diego County</small>' : ''}` }
    else {
      const names = c.winners || c.leaders_in_county || [cands[0]?.name];
      const party = n => { const p = cands.find(x => x.name === n)?.party; return p ? ` <span class="pill ${p === 'DEM' ? 'd' : p === 'REP' ? 'r' : 'n'}">${p === 'DEM' ? 'D' : p === 'REP' ? 'R' : esc(p)}</span>` : '' };
      lead = names.join(', ') + (c.winners ? '' : ' (leads in San Diego County)');
      leadHtml = names.map(n => esc(n) + party(n)).join(', ') + (c.unopposed ? ' <small style="color:var(--ink2)">(unopposed)</small>' : '') + (c.winners ? '' : '<br><small style="color:var(--ink2)">leads in San Diego County</small>');
    }
    return { name: tc(c.contest) + ' ' + cands.map(x => x.name).join(' '), disp: c.office_type === 'local_measure' ? short(c.contest) : tc(c.contest), type: OFFICE[c.office_type] || c.office_type, lead, leadHtml, margin: c.unopposed ? null : c.margin_pts, ballots: c.ballots, roll: c.rolloff_pct, lb: c.rolloff_is_lower_bound };
  });
  table('#fTable', { rows, limit: 12, placeholder: 'Search contests, candidates, places', cols: [
    { k: 'name', label: 'Contest', html: r => `${esc(r.disp)}<br><small style="color:var(--ink2)">${esc(r.type)}</small>` },
    { k: 'lead', label: 'Leader', html: r => r.leadHtml },
    { k: 'margin', label: 'Margin', num: true, f: v => v == null ? '–' : v.toFixed(1) },
    { k: 'ballots', label: 'Ballots', num: true, f: v => innerWidth < 600 ? fmt.k(v) : fmt.int(v) },
    { k: 'roll', label: 'Roll-off', num: true, f: (v, r) => v == null ? '–' : (r.lb ? '≥' : '') + fmt.pct(v) },
  ] });
}

function dname(r) {
  const n = (r.district.match(/(\d+)(?:ST|ND|RD|TH)\b/) || [])[1]; // '2021 39TH SENATE' -> 39, not the plan year
  if (r.family === 'supervisorial') return 'Supervisor ' + n;
  if (r.family === 'congressional_2025') return 'CD-' + n;
  if (r.family === 'state_senate') return 'SD-' + n;
  if (r.family === 'state_assembly') return 'AD-' + n;
  if (r.family === 'unincorporated') return 'Unincorporated';
  return tc(r.district.replace(/^CITY OF /, ''));
}
