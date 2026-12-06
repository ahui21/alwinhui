import { esc, fmt, tryLoad, titleCase } from './lib.js';

// Ten findings, each a link to the figure that shows the evidence (figure ids are set by the chapter modules; main.js renders
// the chapter before it scrolls). Every number is read from data/summary.json (build/summary.py, asserted against the chapter
// data files); without that file the findings and the closing section render nothing rather than stale numbers. The one count
// summary.json does not carry, neighborhoods that moved toward the Democrat 2022 -> 2026, is counted here from ch_f_governor.json.
const at = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);
// g(path, fb): summary.json first, then the caller's fallback
export const getter = S => (path, fb) => at(S, path) ?? fb;
export const abs1 = v => Math.abs(v).toFixed(1);
const pctOf = (a, b) => Math.round(a / b * 100);

// Shared phrases (closing.js reuses them so the two never disagree).
export const PHRASE = {
  southBay: 'South Bay neighborhoods swung furthest right from 2016 to 2024, yet they sit far bluer on the 2026 governor baseline than on the 2024 presidential one, so a campaign there should test persuasion rather than assume a base.',
  measures: 'South Bay neighborhoods vote further left on ballot measures than their presidential vote predicts, whereas some Democratic-voting inland suburbs vote further right.',
  ticket: 'a legislative or House candidate\'s two-party share has tracked the same ballot\'s statewide ticket within a few points of share since 2018, which means the baseline you choose matters more than the candidate.',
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
  const cuFlat = cu.filter(d => d.shift_2022_2026 >= 0);
  const cuTxt = cu.length ? ` ${cu.length - cuFlat.length} of the ${cu.length} neighborhoods with at least 1,000 two-party votes in 2018, 2022 and 2026 moved toward him${cuFlat.length && cuFlat.every(d => Math.abs(d.shift_2022_2026) < 0.05) ? `; ${cuFlat.length === 1 ? 'the other, ' + cuFlat[0].unit.split(': ').pop() + ', did' : 'the others did'} not move` : ''}.` : '';
  const co = g('coronado'), lt = g('late'), tr = g('tract_r'), rt = g('rep_turnout_rate_higher');
  const ms = g('measures'), up = g('upwell'), gb = gapBound(g('rms_gap'));
  const war = g('war'), op = g('opening'), lk = g('lockouts'), mo = g('money');
  const big = extra.up?.units?.filter(r => r[6] >= 5000).length; // two_party_2024 column
  const cyc = extra.money?.by_cycle?.map(c => c.cycle);
  const r2 = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
  const fec26 = extra.money?.meta?.coverage?.fec_2026_through;
  // [big number, finding, evidence, for a campaign, figure id or [[figure id, link text], ...] when the evidence sits in more than one figure]
  return [
    [`${fmt.margin(p04)} → ${fmt.margin(p24)}`, 'The county flipped', `San Diego voted ${p04 > 0 ? 'Republican' : 'Democratic'} for president by ${abs1(p04)} points in 2004 and ${p24 < 0 ? 'Democratic' : 'Republican'} by ${abs1(p24)} in 2024 (two-party margins). Party registration went from a ${abs1(r04)}-point ${r04 > 0 ? 'Republican' : 'Democratic'} lead (Secretary of State, October 2004) to a ${abs1(r26)}-point ${r26 < 0 ? 'Democratic' : 'Republican'} lead by October 2026.`,
      'a countywide Republican now needs Democratic and independent votes, since Republicans no longer lead in registration.', 'hx'],
    [`${abs1(sy24 - sy16)} pts`, 'The South Bay is where the county swings', `San Ysidro moved ${abs1(sy24 - sy16)} points toward Republicans from its 2016 peak (${fmt.margin(sy16)}) to ${fmt.margin(sy24)} in 2024, and the seven largest moves among the ${g('south_bay_top7.of')} neighborhoods with enough votes, ${sb[0]} to ${sb[1]} points, were in the South Bay, southeastern San Diego and City Heights. From the 2024 presidential vote to the 2026 governor vote, City Council District 8 moved ${abs1(cc8)} points further toward the Democrat than the county's own ${abs1(cty)}-point move, although that compares a different office and a different nominee.`,
      PHRASE.southBay, [['f-swing', 'Change in margin by neighborhood'], ['f-southbay', 'Council District 8 and the other districts, 2024 to 2026']]],
    [fmt.margin(g26), gv50 ? `The widest Democratic win for governor in ${gv50.n} regular elections since ${gv50.first}` : 'The widest midterm margin of the three since 2018', `Democrat Xavier Becerra carried the county over Republican Steve Hilton by ${Math.abs(g26).toFixed(2)} points${gv50 ? `; the next widest Democratic margin was ${gv50.next_d_name}'s ${fmt.margin(gv50.next_d_margin)} in ${gv50.next_d_year}${gv50.next_d_source && gv50.next_d_source !== 'certified' ? ' (county returns compiled by Algara and Amlani; the certified statement for that year is not in the archive)' : ''}. The widest Republican margin in a regular election was ${gv50.widest_r_name}'s ${fmt.margin(gv50.widest_r_margin)} in ${gv50.widest_r_year}${gv50.recall_2003 ? ` (in the ${gv50.recall_2003.year} recall he carried the county ${fmt.margin(gv50.recall_2003.margin_r)} over ${gv50.recall_2003.dem_nominee}, two-party)` : ''}${gv50.last_r_year ? `, and a Republican last carried the county in ${gv50.last_r_year} (${gv50.last_r_name}, ${fmt.margin(gv50.last_r_margin)})` : ''}` : `, against ${Math.abs(g18).toFixed(2)} for the Democrat in 2018`}. The change from ${m2(g22)} in 2022 to ${m2(g26)} is a ${abs1(gch)}-point move.${cuTxt} Coronado was split by one vote in the Registrar's precinct results for the city (Hilton ${fmt.int(co.rep)}, Becerra ${fmt.int(co.dem)}).`,
      'the 2026 governor baseline is far bluer than the 2024 president baseline in the South Bay, so pick the one that matches your race.', [['f-gov', 'Governor by neighborhood, 2018 to 2026'], ['f-gov50', 'Governor and president since the 1970s']]],
    [fmt.pct(lt.share_pct), 'Late ballots changed the picture', `${fmt.pct(lt.share_pct)} of ballots (${fmt.int(lt.ballots)}) were counted after the Registrar's semi-official count. Among late ballots, Hilton's share fell from ${lt.hilton_nov8.toFixed(2)}% to ${lt.hilton_late.toFixed(2)}%, a drop of ${(lt.hilton_nov8 - lt.hilton_late).toFixed(2)} points. That is not a mail versus vote-center difference, because mail and vote-center ballots split the governor's race almost identically in the final count.`,
      `in 2026 the late count moved toward the Democrat in ${lt.units_toward_d} of the ${lt.units_n} neighborhoods with at least 2,000 two-party votes (a few moved by under a point either way, so the exact count depends on how precincts are placed), but not every local race moved the same way, so do not call a close race on the semi-official count.`, 'f-late'],
    [`r = ${r2(tr.bachelors)}`, 'Turnout follows education and ethnicity far more than partisanship', `Across census tracts, 2024 turnout tracks the share of adults 25 and over with a bachelor's degree or higher (r = ${r2(tr.bachelors)}) and the Hispanic share (${r2(tr.hispanic)}); a tract's partisan lean on its own says almost nothing about its turnout (r about 0). Republican registrants turned out at a higher rate than Democrats in ${rt.n === rt.of ? 'every general' : rt.n + ' of ' + rt.of + ' generals'} from ${rt.first ?? 2002} to ${rt.last ?? 2024}.`,
      'Republicans turn out at higher rates, so a Democratic registration lead over Republicans is smaller among the people who vote.', [['f-tracts', 'Turnout by census tract'], ['voters', 'Who votes: registration and turnout by party']]],
    [fmt.pct0(ms.pc1_pct), 'Measures follow party, except in the South Bay and inland suburbs', `One left-right axis explains ${fmt.pct0(ms.pc1_pct)} of how neighborhoods vote on ${fmt.int(ms.n_pca)} countywide measures${ms.pca_first_year ? ` from ${ms.pca_first_year} to ${ms.pca_last_year}` : ''}. ${big ? `Among the ${big} neighborhoods with 5,000+ two-party votes, San Ysidro` : 'San Ysidro'} voted ${abs1(up.san_ysidro)} points more Republican for president than its measure votes predict, whereas Scripps Miramar Ranch went the other way, ${abs1(up.scripps)} points more Democratic.`,
      PHRASE.measures, 'f-upwell'],
    [`Under ${gb.lim} pts`, 'Candidates usually run close to their ticket', `The gap between a Democratic legislative or House candidate's two-party share and the party's top of the ticket in the same precincts has typically been under ${gb.lim} points of share (root-mean-square across contests; ${gb.lim} points of share is about ${2 * gb.lim} of margin) in every election since 2018${gb.also.length ? ` (it was also under ${gb.lim} in ${gb.also.map(([y]) => y).join(' and ')}: ${gb.also.map(([, v]) => v.toFixed(1)).join(' and ')})` : ''}. ${titleCase(war.leader_name)} leads career Wins Above Replacement at ${war.leader_war.toFixed(1)} races.`,
      PHRASE.ticket, [['f-gap', 'Candidates against their ticket, by year'], ['f-war', 'Wins Above Replacement']]],
    [`${pctOf(op.partisan_wins, op.partisan_n)}% vs ${pctOf(op.local_wins, op.local_n)}%`, 'A primary lead is a strong guide, until it is small', `The primary leader won November in ${op.partisan_wins} of ${op.partisan_n} partisan contests and ${op.local_wins} of ${op.local_n} local ones; ${op.excluded_pairs} school and college board pairs are left out${op.no_first_place_finalist ? ` (${op.no_first_place_finalist === 1 ? 'one' : op.no_first_place_finalist} also ${op.no_first_place_finalist === 1 ? 'lacks' : 'lack'} a first-place finalist)` : ''}. With a lead under 5 points, partisan and local contests together, the leader won only ${op.close_wins} of ${op.close_n}.`,
      'look up past races with your primary shares before treating a small lead as safe.', 'f-book'],
    [`${lk.district} lockouts`, 'Too many candidates can shut a party out', `Since 2012, a party that fielded candidates lost both November slots in a San Diego district ${lk.district === 4 ? 'four' : lk.district} times, each time with more combined primary votes than the second finalist. ${lk.statewide} of the ${lk.statewide_of} full-term statewide primaries also sent two candidates of one party to November.`,
      'in a top-two primary a split field can lose both slots even with more votes than a finalist, so consolidate early.', 'f-lockout'],
    [`${mo.won} of ${mo.n}`, 'Money follows winners, mostly', `The higher spender won ${mo.won} of ${mo.n} San Diego House races${cyc?.length ? `, ${cyc[0]}–${cyc[cyc.length - 1]}` : ' in the data'}, but only ${mo.close_won} of the ${mo.close_n} decided by under 10 points${fec26 ? ` (2026 spending from FEC reports through ${fmt.date(fec26)}; 2026 votes for CD-48 and CD-49 are the San Diego County portion only)` : ''}.`,
      'spending tracks the district\'s lean, and in a close race the bigger budget is no guarantee.', 'f-money'],
  ];
}

const TOOLS = [
  ['explore', 'Neighborhood explorer', 'Any neighborhood\'s results since 1996'],
  ['dCards', 'Candidate cards', 'Every race a candidate has run'],
  ['f-lookup', 'Runoff look-up', 'Past races with your primary shares'],
];

export default async function (el, ctx) {
  const [S, up, money] = await Promise.all([tryLoad('summary'), tryLoad('ch_c_upwelling'), tryLoad('ch_e_money')]);
  if (!S) { el.innerHTML = ''; return }
  const F = findings(S, ctx, { up, money });
  el.innerHTML = `<div class="kick">Ten findings</div>
  <h2>What thirty years of certified results say to anyone running in San Diego County</h2>
  <div class="cards ten" style="margin-top:22px">${F.map(([n, t, s, c, id]) => { const body = `<b>${esc(n)}</b><h4>${esc(t)}</h4><p>${esc(s)}</p><p class="camp"><strong>For a campaign:</strong> ${esc(c)}</p>`;
    // one figure: the whole card is the link; more than one: a link per figure (links cannot nest)
    return typeof id === 'string' ? `<a class="card find" href="#${id}">${body}<span class="go">See the evidence →</span></a>`
      : `<div class="card find">${body}${id.map(([i, l]) => `<a class="go" href="#${i}">${esc(l)} →</a>`).join('')}</div>` }).join('')}</div>
  <h3 style="margin-top:32px">Tools</h3>
  <div class="tools">${TOOLS.map(([id, t, s]) => `<a class="btn tool" href="#${id}"><b>${esc(t)}</b><span>${esc(s)}</span></a>`).join('')}</div>`;
}
