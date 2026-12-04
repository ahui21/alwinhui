import { esc, fmt, tryLoad, titleCase } from './lib.js';

// Ten findings, each a link to the figure that shows the evidence (figure ids are set by the chapter modules; main.js renders
// the chapter before it scrolls). Every number is read from data/summary.json (build/summary.py, asserted against the chapter
// data files). Until that file exists the fallbacks below (the round-2 values from build/ch_*_findings.md) keep the page whole.
// The one count summary.json does not carry, neighborhoods that moved toward the Democrat 2022 -> 2026, is counted here from
// ch_f_governor.json.
const FALLBACK = {
  pres_margin: { 2004: 6.2, 2024: -17.3 }, reg_lead: { '2004_sos': 5.4, 2026: -13.6 }, gov_margin: { 2018: -13.7, 2022: -11.6, 2026: -26.0 },
  gov_change_2022_2026: -14.5, san_ysidro: { 2016: -77.1, 2024: -24.5 }, south_bay_top7: { min: 27.2, max: 52.6 }, cc8_relative: -22.6,
  county_pres24_to_gov26: -8.7, r_swingback: { r: -0.25, n: 79 }, coronado: { rep: 3862, dem: 3861 },
  late: { share_pct: 39.2, ballots: 494975, hilton_nov8: 39.64, hilton_late: 32.85, units_toward_d: 67, units_n: 70 },
  tract_r: { bachelors: 0.79, hispanic: -0.83, margin: 0.01 }, rep_turnout_rate_higher: { n: 12, of: 12 }, measures: { pc1_pct: 69, n_pca: 130 },
  upwell: { san_ysidro: 23.5, scripps: -21.4 }, rms_gap: { 2002: 6.3, 2010: 2.9, 2018: 3.9, 2020: 3.4, 2022: 1.7, 2024: 2.7, 2026: 1.7 },
  war: { leader_name: 'Brian Maienschein', leader_war: 2.98 },
  opening: { partisan_wins: 121, partisan_n: 132, local_wins: 87, local_n: 121, close_wins: 19, close_n: 45, excluded_pairs: 42 },
  lockouts: { district: 4, statewide: 4, statewide_of: 33 }, money: { won: 51, n: 54, close_won: 7, close_n: 10 },
};
const at = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);
// g(path, fb): summary.json first, then the caller's fallback, then FALLBACK
export const getter = S => (path, fb) => at(S, path) ?? fb ?? at(FALLBACK, path);
export const abs1 = v => Math.abs(v).toFixed(1);
const pctOf = (a, b) => Math.round(a / b * 100);

// Shared phrases (closing.js reuses them so the two never disagree).
export const PHRASE = {
  southBay: 'South Bay neighborhoods swung furthest right from 2016 to 2024 and sit far bluer on the 2026 governor baseline than on the 2024 presidential one; test persuasion there rather than assume a base.',
  measures: 'South Bay neighborhoods vote further left on ballot measures than their presidential vote predicts; some Democratic-voting inland suburbs vote further right.',
  ticket: 'a legislative candidate\'s share has tracked the same ballot\'s statewide ticket within a few points since 2018; which baseline you use matters more than the candidate.',
};
// typical candidate-vs-ticket gap: the bound that holds every year since 2018, and the earlier years that were also under it
export const gapBound = rms => {
  const lim = Math.floor(Math.max(...Object.entries(rms).filter(([y]) => +y >= 2018).map(([, v]) => v))) + 1;
  return { lim, also: Object.entries(rms).filter(([y, v]) => +y < 2018 && v < lim) };
};
// extra: { up: ch_c_upwelling.json, money: ch_e_money.json } for the two counts summary.json does not carry
export function findings(S, ctx, extra = {}) {
  const g = getter(S);
  const p04 = g('pres_margin.2004'), p24 = g('pres_margin.2024');
  const r04 = g('reg_lead.2004_sos'), r26 = g('reg_lead.2026');
  const sy16 = g('san_ysidro.2016'), sy24 = g('san_ysidro.2024');
  const sb = [g('south_bay_top7.min'), g('south_bay_top7.max')].map(v => Math.round(Math.abs(v)));
  const cc8 = g('cc8_relative'), cty = g('county_pres24_to_gov26');
  // governor margins to two decimals from the county vote counts, so the printed difference matches the printed move
  const gc = y => { const d = ctx?.gov?.governor?.find(d => d.year === y && d.unit_type === 'county'); return d ? (d.rep - d.dem) / (d.rep + d.dem) * 100 : null };
  const m2 = v => (v < 0 ? 'D+' : 'R+') + Math.abs(v).toFixed(2);
  const [g18, g22, g26] = [2018, 2022, 2026].map(y => gc(y) ?? g('gov_margin.' + y));
  const gch = g26 - g22, gv50 = g('gov50');
  const cu = (ctx?.gov?.governor_change_cpa || []).filter(d => d.shift_2022_2026 != null);
  const cuTxt = cu.length ? ` ${cu.filter(d => d.shift_2022_2026 < 0).length} of ${cu.length} neighborhoods moved toward him.` : '';
  const co = g('coronado'), lt = g('late'), tr = g('tract_r'), rt = g('rep_turnout_rate_higher');
  const ms = g('measures'), up = g('upwell'), gb = gapBound(g('rms_gap'));
  const war = g('war'), op = g('opening'), lk = g('lockouts'), mo = g('money');
  const big = extra.up?.units?.filter(r => r[6] >= 5000).length; // two_party_2024 column
  const cyc = extra.money?.by_cycle?.map(c => c.cycle);
  const r2 = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
  // [big number, finding, evidence, for a campaign, figure id]
  return [
    [`${fmt.margin(p04)} → ${fmt.margin(p24)}`, 'The county flipped', `San Diego voted ${p04 > 0 ? 'Republican' : 'Democratic'} for president by ${abs1(p04)} points in 2004 and ${p24 < 0 ? 'Democratic' : 'Republican'} by ${abs1(p24)} in 2024. Party registration went from a ${abs1(r04)}-point ${r04 > 0 ? 'Republican' : 'Democratic'} lead (Secretary of State, October 2004) to a ${abs1(r26)}-point ${r26 < 0 ? 'Democratic' : 'Republican'} lead by October 2026.`,
      'a countywide Republican now needs Democratic and independent votes; Republicans no longer lead in registration.', 'f-hero'],
    [`${abs1(sy24 - sy16)} pts`, 'The South Bay is where the county swings', `San Ysidro moved ${abs1(sy24 - sy16)} points toward Republicans from its 2016 peak (${fmt.margin(sy16)}) to ${fmt.margin(sy24)} in 2024, and the seven largest moves, ${sb[0]} to ${sb[1]} points, were in the South Bay and Mid-City. From the 2024 presidential vote to the 2026 governor vote, City Council District 8 moved ${abs1(cc8)} points further toward the Democrat than the county's own ${abs1(cty)}-point move; that compares a different office and a different nominee.`,
      PHRASE.southBay, 'f-swing'],
    [fmt.margin(g26), gv50 ? `The widest Democratic win for governor in ${gv50.n} races since ${gv50.first}` : 'The widest midterm margin of the three since 2018', `Becerra carried the county by ${Math.abs(g26).toFixed(2)} points${gv50 ? `; the next widest Democratic margin was ${gv50.next_d_name}'s ${fmt.margin(gv50.next_d_margin)} in ${gv50.next_d_year}, and as recently as ${gv50.widest_r_year} the Republican won by ${abs1(gv50.widest_r_margin)} points` : `, against ${Math.abs(g18).toFixed(2)} for the Democrat in 2018`}. From ${m2(g22)} in 2022 to ${m2(g26)} is a ${abs1(gch)}-point move.${cuTxt} Coronado was split by one vote in the Registrar's precinct results for the city (Hilton ${fmt.int(co.rep)}, Becerra ${fmt.int(co.dem)}).`,
      'a 2026 governor baseline is far bluer than 2024 president in the South Bay; pick the baseline that matches your race.', gv50 ? 'f-gov50' : 'f-gov'],
    [fmt.pct(lt.share_pct), 'Late ballots changed the picture', `${fmt.pct(lt.share_pct)} of ballots (${fmt.int(lt.ballots)}) were counted after the Nov 8 update. Hilton's share fell from ${lt.hilton_nov8.toFixed(2)}% to ${lt.hilton_late.toFixed(2)}% among late ballots, ${(lt.hilton_nov8 - lt.hilton_late).toFixed(2)} points. Mail and vote-center voters split almost identically, so the shift is about when ballots arrived.`,
      `do not call a close race on the first week's returns; the late count moved toward Democrats in ${lt.units_toward_d} of ${lt.units_n} neighborhoods.`, 'f-late'],
    [`r = ${r2(tr.bachelors)}`, 'Turnout follows education and ethnicity, not how a tract votes', `Across census tracts, 2024 turnout tracks the share of adults with a bachelor's degree (r = ${r2(tr.bachelors)}) and the Hispanic share (${r2(tr.hispanic)}), and is unrelated to the tract's partisan lean (r about 0). Republican registrants turned out at a higher rate than Democrats in ${rt.n === rt.of ? 'every general' : rt.n + ' of ' + rt.of + ' generals'} from ${rt.first ?? 2002} to ${rt.last ?? 2024}.`,
      'a Democratic registration lead overstates Democrats\' share of actual voters.', 'f-tracts'],
    [fmt.pct0(ms.pc1_pct), 'Measures follow party, except in the South Bay and inland suburbs', `One left-right axis explains ${fmt.pct0(ms.pc1_pct)} of how neighborhoods vote on ${fmt.int(ms.n_pca)} measures. ${big ? `Among the ${big} neighborhoods with 5,000+ two-party votes, San Ysidro` : 'San Ysidro'} voted ${abs1(up.san_ysidro)} points more Republican for president than its measure votes predict; Scripps Miramar Ranch went the other way, ${abs1(up.scripps)} points more Democratic.`,
      PHRASE.measures, 'f-upwell'],
    [`Under ${gb.lim} pts`, 'Candidates matter less than they used to', `The gap between a legislative Democrat and the party's top of the ticket in the same precincts has typically been under ${gb.lim} points in every election since 2018${gb.also.length ? ` (it was also under ${gb.lim} in ${gb.also.map(([y]) => y).join(' and ')}: ${gb.also.map(([, v]) => v.toFixed(1)).join(' and ')})` : ''}. ${titleCase(war.leader_name)} leads career Wins Above Replacement at ${war.leader_war.toFixed(1)} races.`,
      PHRASE.ticket, 'f-gap'],
    [`${pctOf(op.partisan_wins, op.partisan_n)}% vs ${pctOf(op.local_wins, op.local_n)}%`, 'A primary lead is a strong guide, until it is small', `The primary leader won November in ${op.partisan_wins} of ${op.partisan_n} partisan contests and ${op.local_wins} of ${op.local_n} local ones; ${op.excluded_pairs} school and college board pairs are left out (one also lacks a matched finalist). With a lead under 5 points the leader won only ${op.close_wins} of ${op.close_n}.`,
      'look up past races with your primary shares before treating a small lead as safe.', 'f-book'],
    [`${lk.district} lockouts`, 'Too many candidates can shut a party out', `Since 2012, a party that fielded candidates lost both November slots in a San Diego district ${lk.district === 4 ? 'four' : lk.district} times, each time with more combined primary votes than the second finalist. ${lk.statewide} of ${lk.statewide_of} statewide primaries also sent two candidates of one party to November.`,
      'in a top-two primary a split field can lose both slots even with more votes than a finalist; consolidate early.', 'f-lockout'],
    [`${mo.won} of ${mo.n}`, 'Money follows winners, mostly', `The higher spender won ${mo.won} of ${mo.n} San Diego House races${cyc?.length ? `, ${cyc[0]}–${cyc[cyc.length - 1]}` : ' in the data'}, but only ${mo.close_won} of the ${mo.close_n} decided by under 10 points.`,
      'spending tracks the district\'s lean; in a close race the bigger budget is no guarantee.', 'f-money'],
  ];
}

const TOOLS = [
  ['explore', 'Neighborhood explorer', 'Any neighborhood\'s results since 1996'],
  ['dCards', 'Candidate cards', 'Every race a candidate has run'],
  ['f-lookup', 'Runoff look-up', 'Past races with your primary shares'],
];

export default async function (el, ctx) {
  const [S, up, money] = await Promise.all([tryLoad('summary'), tryLoad('ch_c_upwelling'), tryLoad('ch_e_money')]);
  const F = findings(S, ctx, { up, money });
  el.innerHTML = `<div class="kick">Ten findings</div>
  <h2>What thirty years of certified results say to anyone running in San Diego County</h2>
  <div class="cards ten" style="margin-top:22px">${F.map(([n, t, s, c, id]) => `<a class="card find" href="#${id}"><b>${esc(n)}</b><h4>${esc(t)}</h4><p>${esc(s)}</p><p class="camp"><strong>For a campaign:</strong> ${esc(c)}</p><span class="go">See the evidence →</span></a>`).join('')}</div>
  <h3 style="margin-top:32px">Tools</h3>
  <div class="tools">${TOOLS.map(([id, t, s]) => `<a class="btn tool" href="#${id}"><b>${esc(t)}</b><span>${esc(s)}</span></a>`).join('')}</div>`;
}
