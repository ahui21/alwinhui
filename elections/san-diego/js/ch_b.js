import { $, esc, fmt, load, METRO, marginColor, seqColor, divLegend, seqLegend, choropleth, lines, barRows, scatter, heat, table, seg, fig, tip, hideTip, titleCase } from './lib.js';

const TYPE = { general: 'General election', primary: 'Primary', special: 'Special election', recall: 'Recall' };
const sgn = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1);
// Democratic-positive lead as the Registrar's party lines read: "D+8.3" / "R+8.3"
const dm = v => v == null ? '–' : Math.abs(v) < 0.05 ? 'Even' : (v > 0 ? 'D+' : 'R+') + Math.abs(v).toFixed(1);
const mon = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) };
const PCOL = { dem: 'var(--dem)', rep: 'var(--rep)', dcl: 'var(--ink)', other: 'var(--muted)' };
const PLAB = { dem: 'Democratic', rep: 'Republican', dcl: 'No party', other: 'Other parties' };

export default async function (el, ctx) {
  const B = await load('ch_b');
  const L = u => titleCase(ctx.label ? ctx.label(u) : u);
  const led = B.ledger.filter(r => r.turnout_pct != null);
  const gens = led.filter(r => r.type === 'general' && r.countywide);
  const mids = gens.filter(r => r.cycle === 'midterm');
  const g26 = led.find(r => r.date === '2026-11-03');
  const byBallots = [...mids].sort((p, q) => q.ballots - p.ballots), byTurn = [...mids].sort((p, q) => q.turnout_pct - p.turnout_pct);
  const g22 = gens.find(r => r.year === 2022), g18 = gens.find(r => r.year === 2018);
  const P = B.pulses, PS = id => P.summary.find(s => s.id === id);
  const DX = P.drop_extremes_2024_2026, least = [...DX.smallest_drops].sort((p, q) => Math.abs(p[0]) - Math.abs(q[0])).slice(0, 3);
  const dLo = r => Math.min(...r.slice(0, 3).map(d => Math.abs(d[0]))).toFixed(1), dHi = r => Math.max(...r.slice(0, 3).map(d => Math.abs(d[0]))).toFixed(1);
  const s22 = PS('g2022_rov'), s24 = PS('g2024_rov'), s26 = PS('g2026_rov');
  const RC = B.registration.county, R26 = B.registration.county_2026;
  const repHigher = RC.filter(c => c.turnout_rep_pct > c.turnout_dem_pct), gap = c => c.turnout_rep_pct - c.turnout_dem_pct;
  const gapMin = d3.least(RC, gap), gapMax = d3.greatest(RC, gap);
  const pm = P.pres_to_midterm.find(p => p.midterm_year === 2026);
  const TS = B.tracts_demo.summary, TR = TS.weighted_corr_with_turnout;
  const cong = B.congestion, NU = ctx.geo.features.length, r2 = v => v.toFixed(2).replace('-', '−');
  const recordBallots = byBallots[0] === g26;
  // voter file vs official: points of turnout the voter file runs low, generals it covers
  const vfGap = RC.map(c => { const g = gens.find(r => r.year === c.year); return { y: c.year, d: g ? (g.ballots / g.registered - c.voted / c.registered) * 100 : NaN } }).filter(x => !isNaN(x.d)); // from counts, not rounded turnouts
  const gapRange = a => `${d3.min(a, x => x.d).toFixed(1)} to ${d3.max(a, x => x.d).toFixed(1)}`;
  // Democrats have led the rolls at every general since dSince; earlier voter-file leads did not hold
  // ponytail: the official 2008 count, typed from raw/states/ca/sov/2008-general/2_county_reg_totals.pdf (San Diego row, Oct 20, 2008)
  const SOS08 = ", but the Secretary of State's official count for that election had Republicans ahead, 539,939 to 539,560";
  const dSince = RC[d3.max(RC, (c, i) => c.reg_dem > c.reg_rep ? -1 : i) + 1]?.year, dEarly = RC.filter(c => c.year < dSince && c.reg_dem > c.reg_rep).map(c => c.year);
  const UT = d3.rollup(ctx.geo.features, v => v.length, f => f.properties.unit_type);
  const noPlan = ctx.geo.features.filter(f => /\(outside community plan polygons\)|RESERVE AREAS/.test(f.properties.unit)).length; // city land with no community plan

  const TT = B.tracts_demo.rows.filter(r => r.reg >= 300 && r.turnout_pct <= 100 && r.median_hh_income != null && r.renter_pct != null && r.median_age != null && r.hispanic_pct != null && r.bachelors_plus_pct != null && r.foreign_born_pct != null && r.pres_margin_d_pts != null);
  // weighted least squares (weights = registered voters) of tract turnout on bachelor's share and Republican margin, optionally Hispanic share
  const wls = ks => { const p = ks.length + 1, A = Array.from({ length: p }, () => Array(p + 1).fill(0));
    for (const t of TT) { const x = [1, ...ks.map(k => k(t))]; for (let i = 0; i < p; i++) { for (let j = 0; j < p; j++) A[i][j] += t.reg * x[i] * x[j]; A[i][p] += t.reg * x[i] * t.turnout_pct } }
    for (let i = 0; i < p; i++) for (let k = i + 1; k < p; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j <= p; j++) A[k][j] -= f * A[i][j] }
    const b = Array(p); for (let i = p - 1; i >= 0; i--) { let v = A[i][p]; for (let j = i + 1; j < p; j++) v -= A[i][j] * b[j]; b[i] = v / A[i][i] } return b };
  const regEd = wls([t => t.bachelors_plus_pct, t => -t.pres_margin_d_pts]), regEdH = wls([t => t.bachelors_plus_pct, t => t.hispanic_pct, t => -t.pres_margin_d_pts]);
  const m20 = regEd[2] * 20, m20h = regEdH[3] * 20, partyMatters = m20 >= 1; // 20 points of margin moves turnout a point or more
  el.innerHTML = `
  <div class="kick">Who votes</div>
  <h2>The 2026 midterm drew ${fmt.int(g26.ballots)} ballots${recordBallots ? ', the most of any midterm in the Registrar\'s records since 1996,' : ''} and the gap between neighborhoods narrowed</h2>
  <div class="lede"><p>${fmt.pct(g26.turnout_pct)} of ${fmt.int(g26.registered)} registered voters cast a ballot in November 2026, ${fmt.int(g26.ballots - g22.ballots)} more ballots than in 2022 and ${fmt.int(g26.ballots - g18.ballots)} more than in 2018. The rate was only ${['first', 'second', 'third', 'fourth'][byTurn.findIndex(r => r.year === 2026)] || 'lower'}-best of ${mids.length} midterms, since the rolls grew as well. The fall from the 2024 presidential election was ${Math.abs(pm.drop_pts).toFixed(1)} points, ${P.pres_to_midterm.filter(p => p.drop_pts > pm.drop_pts).length === 1 ? 'the smallest since ' + P.pres_to_midterm.find(p => p.drop_pts > pm.drop_pts).midterm_year : 'one of the smaller ones'}. Neighborhood turnout ran from ${fmt.pct(s26.min[1])} in ${esc(L(s26.min[0]))} to ${fmt.pct(s26.max[1])} in ${esc(L(s26.max[0]))}, a spread of ${s26.spread_pts.toFixed(1)} points against ${s22.spread_pts.toFixed(1)} in 2022.</p>
  <p>Across census tracts, turnout is higher where more adults have a bachelor's degree (r = ${TR.bachelors_plus_pct.toFixed(2)}) and lower where the Hispanic share is higher (r = ${r2(TR.hispanic_pct)}). A tract's presidential margin on its own says ${Math.abs(TR.pres_margin_d_pts) < 0.05 ? 'almost nothing about its turnout (r about zero)' : 'little about its turnout (r = ' + r2(-TR.pres_margin_d_pts) + ' with the Republican margin)'}${partyMatters ? `; at the same education level, more Republican tracts turn out somewhat higher (${m20.toFixed(1)} points per 20 points of margin)` : ''}. Republican registrants voted at a higher rate than Democrats in ${repHigher.length === RC.length ? `every general from ${RC[0].year} to ${RC[RC.length - 1].year}` : `${repHigher.length} of ${RC.length} generals from ${RC[0].year} to ${RC[RC.length - 1].year}`} (voter file), so a registration lead is not a vote lead. Thus, for a campaign, the group that matters is the electorate that actually shows up: turnout is higher in tracts with more college graduates, and Republican registrants turn out at higher rates than Democratic ones.</p></div>

  <div class="cols">
    <figure class="span2"><figcaption><h3>${recordBallots ? '2026 set the midterm record for ballots, not for turnout' : 'Midterm turnout in 2026 was middling'}</h3><p>Turnout was ${fmt.pct(g26.turnout_pct)}, ${['first', 'second', 'third', 'fourth', 'fifth'][byTurn.indexOf(g26)] || 'lower'}-best of ${mids.length} midterms. One dot per election in the Registrar's ledger, 1996 to 2026; hover or tap for ballots. Hollow dots are elections held in only part of the county (a city, a district or one legislative seat). The line joins countywide generals.</p></figcaption>
      <div id="bLedgerLeg" class="ctl" style="gap:6px 18px;font-size:14px;color:var(--ink2)"></div>
      <div class="fig" id="bLedger"></div>
      <div class="stats"><div><b>${fmt.int(g26.ballots)}</b><span>ballots, Nov 2026${recordBallots ? ': most of any midterm since 1996' : ''} (${esc(byBallots.slice(1, 3).map(r => r.year + ': ' + fmt.int(r.ballots)).join('; '))})</span></div><div><b>${fmt.pct(g26.turnout_pct)}</b><span>turnout, Nov 2026; midterm turnout by year: ${esc(byTurn.map(r => r.year + ' ' + r.turnout_pct.toFixed(1)).join(', '))}</span></div><div><b>${sgn(pm.drop_pts)} pts</b><span>2024 to 2026 (${fmt.pct(pm.general_turnout_pres_pct)} to ${fmt.pct(pm.general_turnout_mid_pct)}); ballots ${sgn(pm.ballots_change_pct)}%</span></div></div>
      <p class="note">Turnout = ballots cast / registered voters. Statewide elections use the Secretary of State's close-of-registration count for San Diego County; local and partial-county elections and 1996 use the Registrar's count. November 2026: ballots from the Registrar's official summary; registered voters (${fmt.int(g26.registered)}) summed from the Registrar's semi-official precinct statement (time-stamped November 6, 2026), since the official summary gives no registration total (the close-of-registration report of October 31 counted ${fmt.int(R26.registered)}). County ballots match the California Secretary of State exactly for all ${B.checks.sos.length} statewide elections checked. Partial-county elections use only the registered voters of the places that voted. The November 6, 2001 election has no county figure in the bulletin and is left out.</p></figure>

    <figure class="span2"><figcaption><h3>From 2024 to 2026, turnout tended to fall less where it was lowest</h3><p>Each line is a neighborhood, with the 2024 presidential general on the left and the 2026 midterm on the right: <span id="bSlopeN"></span>. Black lines are the five smallest drops and dashed gray lines the five largest. Hover or tap a line.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="bSlope"></div></div>
      <div><div class="stats" style="margin-top:0"><div><b>${s26.spread_pts.toFixed(1)}</b><span>point spread between the highest and lowest neighborhoods, Nov 2026 (${fmt.pct(s26.min[1])} ${esc(L(s26.min[0]))} to ${fmt.pct(s26.max[1])} ${esc(L(s26.max[0]))})</span></div><div><b>${s22.spread_pts.toFixed(1)}</b><span>in 2022 (${fmt.pct(s22.min[1])} ${esc(L(s22.min[0]))} to ${fmt.pct(s22.max[1])} ${esc(L(s22.max[0]))}); ${s24.spread_pts.toFixed(1)} in 2024</span></div></div>
        <p class="note" style="margin-top:0">The largest drops were in ${esc(DX.largest_drops.slice(0, 3).map(d => L(d[1])).join(', '))}, ${dLo(DX.largest_drops)} to ${dHi(DX.largest_drops)} points; the smallest in ${esc(least.map(d => L(d[1])).join(', '))}, ${dLo(least)} to ${dHi(least)}. Even so, the lowest-turnout neighborhoods are still the lowest. Across the ${DX.units} neighborhoods, the higher a neighborhood's 2024 turnout, the more it fell (r = ${r2(P.drop_vs_prior_turnout_corr_2024_2026)}).</p></div></div>
      <p class="note">"Neighborhoods" on this page are the ${UT.get('sd_cpa') - noPlan} City of San Diego community plan areas${noPlan ? ` (plus ${noPlan === 2 ? 'two' : noPlan} areas of city land outside any plan)` : ''}, the ${UT.get('other_city')} other cities and the ${UT.get('county_cpa')} unincorporated planning areas. Registrar precinct counts placed in today's neighborhoods by 2020 census block population; neighborhoods under 5,000 registered voters are left out. A few campus precincts (UC San Diego, San Diego State) count more ballots than registered voters, because same-day registrants are not in the registered count; their ballots are cut to the registered count so one precinct cannot lift a neighborhood above its real rate (in 2026, ${fmt.int(P.coverage['2026-11-03'].ballots_over_registered)} ballots).</p></figure>

    <figure class="span2 more"><figcaption><h3>The turnout order of neighborhoods barely changes between elections</h3><p>Rows: the same neighborhoods, highest average turnout first. Columns: elections with Registrar precinct data (P primary, G general). Hover or tap a cell.</p></figcaption>
      <div class="cols"><div id="bHeatLeg"></div><div></div></div>
      <div id="bHeatWrap" style="max-height:520px;overflow:auto"><div id="bHeat"></div></div>
      <p class="note">Registrar-route series only: each consolidated precinct's registered voters and ballots are split over 2020 census blocks by population and summed to today's neighborhoods, so each column's county total is <span id="bHeatCov"></span> of the official ballot count: mail-ballot groups with no geography and a few unplaced precincts are left out, and campus precincts are cut to their registered voters as above. Voter-file series for the generals before 2020 are in the data but not drawn, because they run ${gapRange(vfGap.filter(x => x.y < 2020))} points below the official turnout. Neighborhoods under 5,000 registered voters are left out.</p></figure>

    <figure class="span2"><figcaption><h3>Democrats lead registration, but Republicans still vote at higher rates</h3><p>Democrats have led the rolls at every general since ${dSince}${dEarly.length ? ` (the voter file shows a narrow Democratic lead in ${dEarly.join(', ')}${dEarly.join() === '2008' ? SOS08 : ' that did not hold'})` : ''} and led by ${fmt.int(R26.reg_dem - R26.reg_rep)} in 2026. On the left, the county's registration by party or the share of each party's registrants who voted in each general. On the right, where Republicans or Democrats lead the rolls, by neighborhood.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div class="ctl"><div id="bRegSeg"></div></div><div class="fig" id="bReg"></div>
        <div class="stats"><div><b style="white-space:normal">${fmt.pct(R26.reg_dem_pct)} vs ${fmt.pct(R26.reg_rep_pct)}</b><span>Democratic vs Republican registration, close of registration Oct 31, 2026</span></div><div><b>${repHigher.length === RC.length ? 'Every general' : repHigher.length + ' of ' + RC.length}</b><span>from ${RC[0].year} to ${RC[RC.length - 1].year}${repHigher.length === RC.length ? ',' : ' generals where'} Republican registrants voted at a higher rate than Democrats; gap ${gapMin.year === gapMax.year ? '' : 'from ' + gap(gapMin).toFixed(1) + ' points in ' + gapMin.year + ' to ' + gap(gapMax).toFixed(1) + ' in ' + gapMax.year}</span></div></div></div>
      <div><div class="ctl"><div id="bRegYear"></div></div><div class="fig" id="bRegMap"></div><div id="bRegLeg"></div><p class="note" style="margin-top:6px">Registration by neighborhood exists for the general elections of ${B.registration.years.join(', ')} (voter file); 2026 has county totals only.</p></div></div>
      <p class="note">County lines: voter-file registration and voters by party at each general (2002 to 2024), then the Registrar's close-of-registration report for 2026; there is no party-level turnout for 2026. Party turnout = voters of the party / registrants of the party. The voter file counts 95 to 99% of official ballots, so its turnout runs ${gapRange(vfGap)} points below the official figure; the gaps between parties are not affected much. Other parties: American Independent, Green, Libertarian, Peace and Freedom and the rest. Map: Republican share minus Democratic share of all registrants, neighborhoods with at least 500 registered; it is a registration map, not a vote map.</p></figure>

    <figure class="span2 more"><figcaption><h3>Voters skip local offices and judges far more than the top of the ticket</h3><p>Roll-off is the share of ballots cast in an area that recorded no vote in a contest (left blank, overvoted or an invalid write-in; the files do not separate these): the median for each type of single-seat contest, for the general election picked. Council, school and district seats elected by district or trustee area are single-seat.</p></figcaption>
      <div class="ctl"><div id="bRollYear"></div></div>
      <div id="bRoll"></div><p id="bRollMulti" class="note"></p>
      <p class="note">Roll-off = 1 − votes in the contest / ballots cast in the contest's area. 2026 uses the official summary's exact ballots per contest; 2004 to 2024 use the ballots of the precincts that carry the contest from the Registrar's statement of votes. Measures count yes plus no. At-large council, school and district board contests are vote-for-more-than-one, so their roll-off is not defined (the vote-for count is not in the data); they are listed as votes per ballot. Contests elected by district, trustee area, division, zone or numbered seat are vote-for-one and are charted. Ballot length could not be tested here: across ${fmt.int(cong.precincts)} precincts in 2026, ballots differed by only ${d3.max(cong.points.n_contests) - d3.min(cong.points.n_contests)} contests.</p></figure>

    <figure class="span2 more"><figcaption><h3>In a few neighborhoods, the party that leads registration loses the vote</h3><p><span id="bThrH"></span> Each dot is a neighborhood. Right of center, Republicans out-register Democrats, and above the zero line the Republican won the presidential vote. Dots off the dashed line voted differently from how they registered, and the labeled dots are the exceptions.</p></figcaption>
      <div class="ctl"><div id="bThrYear"></div></div>
      <div class="fig" id="bThr" style="margin-top:6px"></div><div id="bThrTable" style="margin-top:14px"></div><p class="note" id="bThrNote"></p>
      <p class="note">Registration margin: (Republican − Democratic registrants) / (Republican + Democratic) × 100, from the voter file. Presidential margin: the same on two-party votes from precincts placed in neighborhoods. Dot size: registered voters. "Extra turnout": votes separating the candidates / registrants of the losing party, assuming every added voter votes the party line; if only 90% do, the points needed rise by a quarter. Neighborhoods under 1,000 registered voters are dots only, left out of the table and labels. Registered voters and votes by neighborhood are estimates: precinct counts are split over neighborhoods by 2020 block population, so a small place that shares a precinct, such as Potrero, rests on part of one or two precincts.</p></figure>

    <figure class="span2" id="f-tracts"><figcaption><h3>${partyMatters ? 'Education and ethnicity predict tract turnout far better than partisanship; at the same education level, more Republican tracts turn out somewhat higher' : 'Turnout follows education and ethnicity, not how a tract votes'}</h3><p>Each dot is a census tract, sized by registered voters and colored by its 2024 presidential margin. Pick what to compare against turnout; hover or tap a dot.</p></figcaption>
      <div class="ctl"><div id="bTractSeg"></div></div>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="bTract"></div></div><div><div id="bTractStats"></div><div id="bTractLeg"></div><div id="bTractQ" style="margin-top:14px"></div></div></div>
      <p class="note">${TS.tracts_used} tracts with 300 or more registered voters, 2024 general: Registrar-route turnout allocated to 2020 tracts, American Community Survey 5-year estimates, release 2024. Correlations are weighted by registered voters. A weighted regression of tract turnout on bachelor's share and Republican margin gives ${regEd[2].toFixed(3)} points of turnout per point of margin (${m20.toFixed(1)} per 20 points) at the same bachelor's share; adding the Hispanic share, ${regEdH[3].toFixed(3)} (${m20h.toFixed(1)} per 20). These compare tracts, not voters. The dashed line is an unweighted least-squares fit. Because these are tract averages and not individuals, a tract with more graduates does not mean the graduates are the ones who voted. Median income is imprecise in small tracts, and the two campus-area tracts where the Registrar counted more ballots than registered voters are left out.</p></figure>

    <figure class="span2 more"><div class="callout" id="bAfter"></div></figure>
  </div>`;

  // ---- 1. ledger
  $('#bLedgerLeg').innerHTML = [['general', 'General', 'var(--ink)', 'c'], ['primary', 'Primary', 'var(--ink2)', 's'], ['special', 'Special or recall', 'var(--muted)', 'd']]
    .map(([, t, c, s]) => `<span style="display:inline-flex;gap:6px;align-items:center"><svg width="12" height="12" viewBox="-6 -6 12 12"><path d="${sym(s, 5)}" fill="${c}"/></svg>${t}</span>`).join('') +
    `<span style="display:inline-flex;gap:6px;align-items:center"><svg width="12" height="12" viewBox="-6 -6 12 12"><circle r="4.2" fill="var(--surface)" stroke="var(--ink2)" stroke-width="1.5"/></svg>Hollow: part of the county only</span>`;
  const kindOf = r => r.type === 'general' ? 'c' : r.type === 'primary' ? 's' : 'd';
  const colOf = r => r.type === 'general' ? 'var(--ink)' : r.type === 'primary' ? 'var(--ink2)' : 'var(--muted)';
  function sym(k, r) { return k === 'c' ? `M${-r},0a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0` : k === 's' ? `M${-r * .85},${-r * .85}h${r * 1.7}v${r * 1.7}h${-r * 1.7}z` : `M0,${-r * 1.2}L${r * 1.2},0L0,${r * 1.2}L${-r * 1.2},0z` }
  fig('#bLedger', (svg, W, H) => {
    svg.selectAll('*').remove();
    const m = { t: 22, r: W < 520 ? 12 : 24, b: 28, l: 46 };
    const x = d3.scaleTime().domain([new Date(1995, 6, 1), new Date(W < 520 ? 2027 : 2031, 5, 1)]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, 100]).range([H - m.b, m.t]);
    svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(x.ticks(d3.timeYear.every(W < 520 ? 8 : 4)).filter(d => d.getFullYear() <= 2026)).tickFormat(d3.timeFormat('%Y')).tickSize(0).tickPadding(8));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(v => v + '%').tickSize(0).tickPadding(6));
    svg.append('text').attr('class', 'axlab').attr('x', m.l).attr('y', 11).text('Turnout, ballots / registered');
    svg.append('path').datum(gens).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-opacity', 0.35).attr('stroke-width', 1).attr('d', d3.line().x(d => x(mon(d.date))).y(d => y(d.turnout_pct)));
    const pts = [...led].sort((p, q) => (p.countywide ? 1 : 0) - (q.countywide ? 1 : 0) || 0);
    svg.append('g').selectAll('path').data(pts).join('path').attr('transform', d => `translate(${x(mon(d.date))},${y(d.turnout_pct)})`).attr('d', d => sym(kindOf(d), d.date === '2026-11-03' ? 6.5 : 4.4))
      .attr('fill', d => d.countywide ? colOf(d) : 'var(--surface)').attr('stroke', d => d.countywide ? 'var(--surface)' : colOf(d)).attr('stroke-width', d => d.countywide ? 1 : 1.5).attr('fill-opacity', d => d.countywide ? 1 : 0.9)
      .on('mousemove', (ev, d) => tip(`<b>${fmt.date(d.date)}</b>${TYPE[d.type]}<div class="tr">Turnout<span>${fmt.pct(d.turnout_pct)}</span></div><div class="tr">Ballots<span>${fmt.int(d.ballots)}</span></div><div class="tr">Registered<span>${fmt.int(d.registered)}</span></div><div class="sub">${d.countywide ? 'Countywide' : 'Part of the county: ' + d.registered_pct_of_county.toFixed(1) + '% of its registered voters'} ${d.date === '2026-11-03' ? ` · ${d.n_contests} contests on the ballot` : ''}</div>`, ev)).on('mouseleave', hideTip);
    const lab = (d, t, dx, dy, anchor) => svg.append('text').attr('class', 'ptlab').attr('x', x(mon(d.date)) + dx).attr('y', y(d.turnout_pct) + dy).attr('text-anchor', anchor || 'start').text(t);
    if (W < 520) lab(g26, '2026: ' + fmt.pct(g26.turnout_pct), -8, 26, 'end');
    else { lab(g26, '2026: ' + fmt.pct(g26.turnout_pct), 12, -2); if (recordBallots) { lab(g26, 'most ballots of', 12, 14); lab(g26, 'any midterm', 12, 30) } }
    const hi = d3.greatest(gens, d => d.turnout_pct), lo = d3.least(gens, d => d.turnout_pct);
    lab(hi, hi.year + ': ' + fmt.pct(hi.turnout_pct), 0, -11, 'middle'); lab(lo, lo.year + ': ' + fmt.pct(lo.turnout_pct), 0, 20, 'middle');
  }, { height: 380 });

  // ---- 2. light curves
  const rov = P.series.filter(s => s.src === 'rov').sort((p, q) => p.date.localeCompare(q.date));
  const ui = new Map(P.units.map((u, i) => [u, i]));
  const ref = rov.find(s => s.id === 'g2024_rov');
  const hUnits = P.units.filter(u => (ref.registered[ui.get(u)] || 0) >= 5000);
  const avg = u => d3.mean(rov, s => s.turnout_pct[ui.get(u)]);
  hUnits.sort((p, q) => avg(q) - avg(p));
  // slope: 2024 general -> 2026 general, same neighborhoods as the grid
  const s26r = rov.find(s => s.id === 'g2026_rov'), sl = hUnits.map(u => ({ u, a: ref.turnout_pct[ui.get(u)], b: s26r.turnout_pct[ui.get(u)] })).filter(d => d.a != null && d.b != null).map(d => ({ ...d, d: P.drop_2024_2026_pts?.[ui.get(d.u)] ?? d.b - d.a })); // change from unrounded turnout
  const byDrop = [...sl].sort((p, q) => q.d - p.d), least5 = new Set(byDrop.slice(0, 5).map(d => d.u)), most5 = new Set(byDrop.slice(-5).map(d => d.u));
  $('#bSlopeN').textContent = `${sl.length} of ${NU} neighborhoods with 5,000 or more registered voters`;
  const slTip = (ev, d) => tip(`<b>${esc(L(d.u))}</b><div class="tr">Nov 2024<span>${fmt.pct(d.a)}</span></div><div class="tr">Nov 2026<span>${fmt.pct(d.b)}</span></div><div class="sub">${sgn(d.d)} points</div>`, ev);
  fig('#bSlope', (svg, W, H) => {
    svg.selectAll('*').remove();
    const lw = W < 520 ? 44 : 60, rw = W < 520 ? 140 : 190, m = { t: 30, b: 12 }, x0 = lw, x1 = W - rw;
    const y = d3.scaleLinear().domain([d3.min(sl, d => Math.min(d.a, d.b)) - 2, d3.max(sl, d => Math.max(d.a, d.b)) + 2]).range([H - m.b, m.t]);
    svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(6)).join('line').attr('x1', x0).attr('x2', x1).attr('y1', y).attr('y2', y);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${x0 - 6},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(v => v + '%').tickSize(0).tickPadding(4));
    [['Nov 2024', x0, 'start'], ['Nov 2026', x1, 'end']].forEach(([t, xx, an]) => svg.append('text').attr('class', 'axlab').attr('x', xx).attr('y', 14).attr('text-anchor', an).text(t));
    const col = d => least5.has(d.u) ? 'var(--ink)' : most5.has(d.u) ? 'var(--ink2)' : 'var(--muted)';
    const ord = [...sl].sort((p, q) => (least5.has(p.u) || most5.has(p.u) ? 1 : 0) - (least5.has(q.u) || most5.has(q.u) ? 1 : 0));
    const g = svg.append('g').selectAll('g').data(ord).join('g');
    g.append('line').attr('x1', x0).attr('x2', x1).attr('y1', d => y(d.a)).attr('y2', d => y(d.b)).attr('stroke', col).attr('stroke-opacity', d => col(d) === 'var(--muted)' ? 0.45 : 1).attr('stroke-width', d => col(d) === 'var(--muted)' ? 1 : 2).attr('stroke-dasharray', d => most5.has(d.u) ? '5 3' : null);
    g.selectAll('circle').data(d => [[x0, d.a, d], [x1, d.b, d]]).join('circle').attr('cx', c => c[0]).attr('cy', c => y(c[1])).attr('r', 2.2).attr('fill', c => col(c[2]));
    g.append('line').attr('x1', x0).attr('x2', x1).attr('y1', d => y(d.a)).attr('y2', d => y(d.b)).attr('stroke', 'transparent').attr('stroke-width', 9).style('cursor', 'pointer')
      .on('mousemove', slTip).on('mouseleave', hideTip);
    const ends = sl.filter(d => least5.has(d.u) || most5.has(d.u)).map(d => ({ d, y: y(d.b) })).sort((p, q) => p.y - q.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    const nm = u => { const t = L(u).replace(/^City of /, ''); return W < 520 && t.length > 13 ? t.slice(0, 12) + '…' : t };
    svg.append('g').selectAll('text').data(ends).join('text').attr('class', 'endlab').attr('x', x1 + 6).attr('y', e => e.y + 4).style('fill', e => col(e.d)).text(e => `${nm(e.d.u)} ${sgn(e.d.d)}`);
  }, { height: 470 });

  const sCol = new Map(rov.map(s => [s.id, s])), HL = 15, HH = 90, hf = '#f1f3f5', ht = '#2f3e4e';
  const colLab = s => (s.kind === 'primary' ? 'P' : 'G') + s.date.slice(2, 4);
  const hv = (u, c) => c.turnout_pct[ui.get(u)];
  heat('#bHeat', { rows: hUnits, cols: rov, cell: 12, labelW: 170, rowLabel: L, colLabel: colLab, value: hv, color: v => v == null ? 'var(--nodata)' : seqColor((v - HL) / (HH - HL), hf, ht),
    tipHtml: (u, c, v) => `<b>${esc(L(u))}</b>${c.kind === 'general' ? 'General' : 'Primary'}, ${fmt.date(c.date)}<div class="tr">Turnout<span>${fmt.pct(v)}</span></div><div class="sub">average of the elections shown ${fmt.pct(avg(u))}</div>` });
  const hc = rov.map(s => d3.sum(s.ballots) / led.find(r => r.date === s.date).ballots * 100);
  const f1 = v => (Math.floor(v * 10) / 10).toFixed(1); // floor: 99.96% must not print as 100.0%
  $('#bHeatCov').textContent = `${f1(d3.min(hc))} to ${f1(d3.max(hc))}%`;
  seqLegend('#bHeatLeg', { title: 'Turnout', min: HL, max: HH, from: hf, to: ht, f: v => v + '%' });
  $('#bHeatLeg').insertAdjacentHTML('beforeend', `<p class="note" style="margin-top:8px">Columns, left to right: ${esc(rov.map(colLab).join(', '))}. ${hUnits.length} of ${NU} neighborhoods with 5,000 or more registered voters.</p>`);

  // ---- 3. registration
  let regMode = 'share';
  const regYears = RC.map(c => c.year);
  const drawReg = () => {
    const keys = ['dem', 'rep', 'dcl', 'other'];
    const series = keys.map(k => ({ id: k, label: PLAB[k], color: PCOL[k], emph: k === 'dem' || k === 'rep' ? true : undefined, dots: false,
      values: [...RC.map(c => ({ x: c.year, y: c[(regMode === 'share' ? 'reg_' : 'turnout_') + k + '_pct'] })), ...(regMode === 'share' ? [{ x: 2026, y: R26['reg_' + k + '_pct'] }] : [])] }));
    $('#bReg')._drawn = 0;
    lines('#bReg', { series, height: 340, yLabel: regMode === 'share' ? 'Share of registered voters' : 'Share of each party\'s registrants who voted, generals', yFmt: v => v + '%', yDomain: regMode === 'share' ? [0, 45] : [20, 90],
      xTicks: regMode === 'share' ? [2002, 2006, 2010, 2014, 2018, 2022, 2026] : [2002, 2006, 2010, 2014, 2018, 2022], xFmt: d => String(d) });
  };
  seg('#bRegSeg', [{ v: 'share', label: 'Registration share' }, { v: 'turn', label: 'Turnout by party' }], regMode, v => { regMode = v; drawReg() });
  drawReg();
  const ry = B.registration.years, rlu = new Map(B.registration.units.map((u, i) => [u, i]));
  let regYear = 2024;
  const drawRegMap = () => {
    const S = B.registration.unit_series[regYear];
    const val = u => { const i = rlu.get(u); return i == null || !(S.registered[i] >= 500) ? null : S.reg_rep_pct[i] - S.reg_dem_pct[i] };
    $('#bRegMap')._drawn = 0;
    choropleth('#bRegMap', { geo: ctx.geo, fitTo: METRO, height: 420, key: f => f.properties.unit, value: val, color: v => marginColor(v, 40),
      label: (u, v) => { const i = rlu.get(u); return `<b>${esc(L(u))}</b>${v == null ? 'under 500 registered' : fmt.margin(v) + ' in registration, ' + regYear}${v == null ? '' : `<div class="tr">Democratic<span>${fmt.pct(S.reg_dem_pct[i])}</span></div><div class="tr">Republican<span>${fmt.pct(S.reg_rep_pct[i])}</span></div><div class="tr">No party<span>${fmt.pct(S.reg_dcl_pct[i])}</span></div><div class="sub">${fmt.int(S.registered[i])} registered</div>`}` },
      context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.35 }], onClick: u => ctx.explore?.(u) });
  };
  seg('#bRegYear', ry.map(y => ({ v: y, label: String(y) })).sort((p, q) => p.v - q.v), regYear, v => { regYear = +v; drawRegMap() });
  divLegend('#bRegLeg', { cap: 40, title: 'Registration lead (Republican minus Democratic share of registrants)', left: 'more Democratic', right: 'more Republican', ticks: [-40, -20, 0, 20, 40] });
  drawRegMap();

  // ---- 4. roll-off + ballot length
  const RS = B.rolloff.summary, TL = B.rolloff.type_labels;
  let ry2 = 2026;
  const drawRoll = () => {
    const rows = RS.filter(r => r.year === ry2 && r.median_rolloff_pct != null).sort((p, q) => p.median_rolloff_pct - q.median_rolloff_pct);
    barRows('#bRoll', rows.map(r => ({ label: TL[r.type] || r.label, sub: r.n_contests + (r.n_contests === 1 ? ' contest' : ' contests') + (r.p25_rolloff_pct != null && r.n_contests > 1 ? ', middle half ' + r.p25_rolloff_pct.toFixed(1) + '% to ' + r.p75_rolloff_pct.toFixed(1) + '%' : ''), value: r.median_rolloff_pct, color: r.tier >= 7 ? 'var(--muted)' : 'var(--ink2)' })), { max: 40, f: v => fmt.pct(v) });
    const multi = RS.filter(r => r.year === ry2 && r.multi_seat);
    $('#bRollMulti').innerHTML = multi.length ? 'Vote-for-more-than-one contests, votes per ballot: ' + esc(multi.map(r => (TL[r.type] || r.label).toLowerCase() + ' ' + r.median_votes_per_ballot.toFixed(2)).join('; ')) + '. Dark bars are offices, light bars are measures. Median over contests of each type.' : '';
  };
  const rollYears = [...new Set(RS.map(r => r.year))].sort();
  seg('#bRollYear', rollYears.filter(y => y >= 2012 || y === 2004).map(y => ({ v: y, label: String(y) })), ry2, v => { ry2 = +v; drawRoll() });
  drawRoll();

  // ---- 5. threshold
  // threshold scatter: custom for the dashed equal-lead line
  function thrChart(pts, ids, f) {
    fig('#bThr', (svg, W, H) => {
      svg.selectAll('*').remove();
      const m = { t: 22, r: 14, b: 40, l: 50 };
      const lim = d3.max(pts, p => Math.max(Math.abs(p.x), Math.abs(p.y)));
      const x = d3.scaleLinear().domain(d3.extent(pts, p => p.x)).nice().range([m.l, W - m.r]), y = d3.scaleLinear().domain(d3.extent(pts, p => p.y)).nice().range([H - m.b, m.t]);
      svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(6)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y);
      svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 520 ? 4 : 7).tickFormat(f).tickSize(0).tickPadding(8));
      svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(f).tickSize(0).tickPadding(6));
      svg.append('text').attr('class', 'axlab').attr('x', W - m.r).attr('y', H - 6).attr('text-anchor', 'end').text(W < 520 ? 'Registration lead, R minus D →' : 'Registration lead, Republican minus Democratic →');
      svg.append('text').attr('class', 'axlab').attr('x', m.l).attr('y', 12).text(W < 520 ? '↑ Presidential margin, R minus D' : '↑ Presidential margin, Republican minus Democratic');
      svg.append('line').attr('class', 'ref').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', H - m.b);
      svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0));
      const [x0, x1] = x.domain(), [y0, y1] = y.domain(), a = Math.max(x0, y0), b = Math.min(x1, y1);
      svg.append('line').attr('class', 'fit').attr('x1', x(a)).attr('y1', y(a)).attr('x2', x(b)).attr('y2', y(b));
      const rs = d3.scaleSqrt().domain([0, d3.max(pts, p => p.r)]).range([0, W < 520 ? 9 : 14]);
      svg.append('g').selectAll('circle').data([...pts].sort((p, q) => (ids.includes(p.id) ? 1 : 0) - (ids.includes(q.id) ? 1 : 0) || q.r - p.r)).join('circle').attr('cx', p => x(p.x)).attr('cy', p => y(p.y)).attr('r', p => Math.max(3, rs(p.r)))
        .attr('fill', p => p.color).attr('fill-opacity', 0.85).attr('stroke', 'var(--surface)').on('mousemove', (ev, p) => tip(p.html, ev)).on('mouseleave', hideTip).style('cursor', 'pointer').on('click', (ev, p) => ctx.explore?.(p.id));
      // direct labels: try six spots around each dot, keep the first that clears the plot and earlier labels (the tooltip still has the rest)
      const placed = [], hit = (a, b) => a.x < b.x + b.width + 2 && b.x < a.x + a.width + 2 && a.y < b.y + b.height && b.y < a.y + a.height;
      for (const p of pts.filter(p => ids.includes(p.id)).sort((p, q) => q.r - p.r)) {
        const t = svg.append('text').attr('class', 'ptlab').text(p.label), px = x(p.x), py = y(p.y);
        const ok = [[8, -6, 'start'], [-8, -6, 'end'], [8, 14, 'start'], [-8, 14, 'end'], [0, -11, 'middle'], [0, 20, 'middle']].some(([dx, dy, an]) => { t.attr('x', px + dx).attr('y', py + dy).attr('text-anchor', an); const b = t.node().getBBox();
          if (b.x < m.l || b.x + b.width > W - 2 || b.y < m.t || b.y + b.height > H - m.b - 20 || placed.some(q => hit(b, q))) return false; placed.push(b); return true });
        if (!ok) t.remove();
      }
      svg.append('text').attr('class', 'axlab').attr('x', W - m.r).attr('y', H - m.b - 8).attr('text-anchor', 'end').text('dashed line: registration lead = vote lead');
    }, { height: 460 });
  }

  let thrYear = '2024';
  const drawThr = () => {
    const rows = B.threshold[thrYear], lost = rows.filter(r => r.plurality_lost), lost5 = lost.filter(r => r.reg_total >= 1000);
    const nt = rows.filter(r => r.reg_plurality !== 'tie' && r.winner !== 'tie').length;
    $('#bThrH').textContent = `In ${thrYear}, the registration plurality party lost the presidential vote in ${lost.length} of the ${nt} neighborhoods with data and no tie (${NU} in all).`;
    const pts = rows.filter(r => r.reg_margin_d_pts != null && r.pres_margin_d_pts != null).map(r => ({ id: r.unit, x: -r.reg_margin_d_pts, y: -r.pres_margin_d_pts, r: r.reg_total, label: L(r.unit).replace(' Country Club', ''), color: r.plurality_lost ? 'var(--ink)' : 'var(--muted)',
      html: `<b>${esc(L(r.unit))}</b><div class="tr">Registration<span>${dm(r.reg_margin_d_pts)}</span></div><div class="tr">President ${thrYear}<span>${dm(r.pres_margin_d_pts)}</span></div><div class="tr">Turnout D / R<span>${r.turnout_dem_pct.toFixed(1)}% / ${r.turnout_rep_pct.toFixed(1)}%</span></div><div class="sub">about ${fmt.int(r.reg_total)} registered (estimate)${r.plurality_lost ? `<br>Flip arithmetic: ${fmt.int(r.votes_to_flip)} votes = +${r.flip_turnout_pts_s100} points of ${r.flip_party === 'R' ? 'Republican' : 'Democratic'} turnout, to ${r.flip_new_turnout_pct_s100.toFixed(1)}%` : ''}</div>` }));
    $('#bThr')._drawn = 0;
    const f = v => v === 0 ? 'Even' : (v > 0 ? 'R+' : 'D+') + Math.abs(v);
    thrChart(pts, lost5.map(r => r.unit), f);
    $('#bThrTable').innerHTML = '';
    table('#bThrTable', { rows: lost5.map(r => ({ unit: L(r.unit), reg: r.reg_total, regm: r.reg_margin_d_pts, prm: r.pres_margin_d_pts, vf: r.votes_to_flip, need: r.flip_turnout_pts_s100, newt: r.flip_new_turnout_pct_s100, tn: r.flip_party === 'R' ? r.turnout_rep_pct : r.turnout_dem_pct, fp: r.flip_party })), search: false, limit: 10, cols: [
      { k: 'unit', label: 'Neighborhood', html: r => `${esc(r.unit)}<br><small style="color:var(--ink2)">${fmt.int(r.reg)} registered</small>` },
      { k: 'regm', label: 'Registered → voted', num: true, html: r => `${dm(r.regm)} → ${dm(r.prm)}` },
      { k: 'vf', label: 'Votes to flip', num: true, f: v => fmt.int(v) },
      { k: 'need', label: 'Extra turnout', num: true, html: r => `+${r.need.toFixed(1)} pts<br><small style="color:var(--ink2);white-space:normal;display:inline-block;max-width:11em">${r.newt >= 99.95 ? `would need ${r.newt >= 100.05 ? 'more than ' : ''}every registered ${r.fp === 'R' ? 'Republican' : 'Democrat'} to vote` : `${r.tn.toFixed(1)}% to ${r.newt.toFixed(1)}%`}</small>` },
    ] });
    const gaps = rows.map(r => r.turnout_gap_d_minus_r_pts).filter(v => v != null);
    const ties = rows.filter(r => r.reg_plurality === 'tie' || r.winner === 'tie').length;
    $('#bThrNote').innerHTML = `${ties ? `${ties === 1 ? 'One neighborhood' : ties + ' neighborhoods'} with a tie in registration or in the presidential vote ${ties === 1 ? 'is' : 'are'} not counted. ` : ''}${lost.length - lost5.length ? (lost.length - lost5.length === 1 ? 'One more, with under 1,000 registered voters, is a dot only. ' : lost.length - lost5.length + ' more with under 1,000 registered voters are dots only. ') : ''}Where a flip would need every registered voter of the trailing party, or more, to vote, turnout alone cannot overturn the result, so the result rests on no-party and crossover voters, whom registration cannot show. The Democratic-minus-Republican turnout gap does not explain these places; across all ${gaps.length} neighborhoods its median is ${sgn(d3.median(gaps))} points (Republican turnout higher in ${gaps.filter(v => v < 0).length}).`;
  };
  seg('#bThrYear', [{ v: '2024', label: '2024' }, { v: '2020', label: '2020' }], thrYear, v => { thrYear = v; drawThr() });
  drawThr();

  // ---- 6. tracts
  const XV = { bachelors_plus_pct: ["Bachelor's degree or higher", v => v + '%', "% of adults 25+ with a bachelor's degree or higher →"], hispanic_pct: ['Hispanic or Latino', v => v + '%', '% Hispanic or Latino →'], median_hh_income: ['Median household income', v => '$' + v / 1000 + 'k', 'Median household income →'], pres_margin_d_pts: ['Presidential margin', v => v === 0 ? 'Even' : (v > 0 ? 'R+' : 'D+') + Math.abs(v), 'Two-party presidential margin 2024, Republican to the right →'] };
  let tx = 'bachelors_plus_pct';
  const drawTract = () => {
    const flip = tx === 'pres_margin_d_pts' ? -1 : 1, [nm, xf, xl] = XV[tx], r = TR[tx] * flip;
    const pts = TT.map(t => ({ id: t.geoid, x: t[tx] * flip, y: t.turnout_pct, r: t.reg, color: marginColor(-t.pres_margin_d_pts, 50),
      html: `<b>Tract ${esc(t.geoid.slice(5))}</b><div class="tr">Turnout 2024<span>${fmt.pct(t.turnout_pct)}</span></div><div class="tr">${esc(nm)}<span>${tx === 'median_hh_income' ? '$' + fmt.int(t.median_hh_income) : tx === 'pres_margin_d_pts' ? dm(t.pres_margin_d_pts) : fmt.pct(t[tx])}</span></div><div class="tr">President<span>${dm(t.pres_margin_d_pts)}</span></div><div class="sub">${fmt.int(t.reg)} registered</div>` }));
    $('#bTract')._drawn = 0;
    scatter('#bTract', { pts, height: 460, fit: true, xLabel: xl, yLabel: '↑ Turnout, 2024 general', xFmt: xf, yFmt: v => v + '%', yDomain: [30, 100], xDomain: tx === 'median_hh_income' ? [0, 250000] : tx === 'pres_margin_d_pts' ? [-80, 60] : [0, 100] });
    const r0 = Math.abs(r) < 0.05;
    $('#bTractStats').innerHTML = `<div class="stats" style="margin-top:0"><div><b>${r0 ? 'r ≈ 0' : 'r = ' + r2(r)}</b><span>weighted correlation of turnout with ${esc(nm.toLowerCase().replace(/hispanic or latino/, 'Hispanic or Latino'))}${r0 ? ' (about zero)' : flip < 0 ? ' (Republican positive)' : ''}, ${TS.tracts_used} tracts</span></div></div>`;
    const q = TS.quintiles[tx];
    $('#bTractQ').innerHTML = q ? `<div class="note" style="margin:0 0 6px"><b>Turnout by fifths of tracts</b>, lowest to highest ${esc(nm.toLowerCase().replace(/hispanic or latino/, 'Hispanic or Latino'))}</div><div id="bQ"></div>` : `<p class="note">${tx === 'pres_margin_d_pts' ? 'On their own, Democratic and Republican tracts vote at nearly the same rate: the correlation is ' + (r0 ? 'about zero' : r2(r)) + '. Tracts of every margin sit across the whole range of turnout.' + (partyMatters ? ' At the same bachelor\'s share, more Republican tracts turn out somewhat higher: ' + m20.toFixed(1) + ' points per 20 points of margin.' : '') : ''}</p>`;
    if (q) barRows('#bQ', q.map((b, i) => ({ label: ['Lowest fifth', 'Second', 'Middle', 'Fourth', 'Highest fifth'][i], sub: 'median ' + (tx === 'median_hh_income' ? '$' + fmt.int(Math.round(b.median_value / 1000) * 1000) : b.median_value.toFixed(1) + '%') + ', ' + b.tracts + ' tracts', value: b.turnout_pct, color: 'var(--ink2)' })), { max: 100, f: v => fmt.pct(v) });
  };
  seg('#bTractSeg', Object.entries(XV).map(([v, [label]]) => ({ v, label })), tx, v => { tx = v; drawTract() });
  divLegend('#bTractLeg', { cap: 50, title: 'Dot color: 2024 presidential margin of the tract', ticks: [-50, -25, 0, 25, 50] });
  drawTract();

  // ---- 7. aftershocks: two sentences, no chart
  const A = B.aftershocks, base = A.same_type_change_vs_4yr_earlier.filter(r => r.delta_vs_prev_pts != null).map(r => r.delta_vs_prev_pts);
  const nextOf = (s, t) => s.next.find(n => n.type === t && n.delta_vs_prev_pts != null && s.next.indexOf(n) === s.next.findIndex(m => m.type === t));
  const shocks = A.shocks.map(s => ({ s, p: nextOf(s, 'primary'), g: nextOf(s, 'general') })).filter(r => r.p || r.g);
  const sd = d3.extent(shocks.flatMap(r => [r.p, r.g]).filter(Boolean), n => n.delta_vs_prev_pts), bd = d3.extent(base);
  const s14 = A.shocks.find(s => s.date === '2013-11-19'), g14 = s14?.next.find(n => n.type === 'general');
  $('#bAfter').innerHTML = `<b>Recalls and special elections left no consistent mark on the turnout that followed.</b> After the ${shocks.length} with a comparable earlier election, turnout in the next primary or general moved ${sgn(sd[0])} to ${sgn(sd[1])} points from the same kind of election four years before, inside the ${sgn(bd[0])} to ${sgn(bd[1])} range of all ${base.length} countywide primaries and generals${g14 ? `; after the City of San Diego's 2013 and 2014 mayoral specials, the 2014 general fell ${Math.abs(g14.city_sd_delta_vs_prev_pts).toFixed(1)} points in the city's neighborhoods ${P.series.some(x => x.date === g14.date && x.src === 'rov') ? "by the Registrar's precinct counts" : 'by the voter file'}, ${Math.abs(g14.city_sd_delta_vs_prev_pts - g14.state_delta_pts) < 1 ? 'close to' : 'against'} the ${Math.abs(g14.state_delta_pts).toFixed(1)}-point drop statewide by the official count` : ''}.`;
}
