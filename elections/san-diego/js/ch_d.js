import * as lib from './lib.js';
import { $, esc, fmt, load, dumbbell, leanColor, leanLegend, barRows, lines, seg, fig, tip, hideTip, table } from './lib.js';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Title case for the Registrar's upper-case contest names.
const tc = s => String(s ?? '').toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/(?!^)\b(Of|The|And|To|For|On|In|Or)\b|(?!^)\bA\b(?= [A-Z][a-z])/g, w => w.toLowerCase())
  .replace(/\bMember,? /g, '').replace(/\bNo\.? ?(\d)/g, '$1').replace(/\bComm?\.? College\b/g, 'Community College').replace(/\b(District) \1\b/g, '$1').replace(/\s+/g, ' ').trim();
// P1's lib.titleCase keeps Mc/De/O' capitals; until it lands, the local version stands in
const titleCase = s => (lib.titleCase || tc)(s).replace(/\bDemaio\b/g, 'DeMaio');
// One name for a council seat however the Registrar spelled it ("CITY OF SAN DIEGO CITY COUNCIL-DIST NO. 4" -> "San Diego City Council district 4").
const contestTc = s => {
  const u = String(s).toUpperCase(), i = u.indexOf('COUNCIL');
  if (i < 0) return tc(s);
  const city = u.replace(/^CITY OF /, '').replace(/\s*-?\s*(MEMBER,\s*)?(CITY\s+)?COUNCIL.*$/, '').replace(/\s*-\s*$/, '').replace(/^(.+) \1$/, '$1');
  const rest = u.slice(i), m = rest.match(/(DIST\w*|SEAT)\.?\s*(?:NO\.?\s*)?(\d+)/) || rest.match(/(\d+)(?:ST|ND|RD|TH)\s+(DIST)/);
  const n = m && (/^\d/.test(m[1]) ? m[1] : m[2]), kind = m && /SEAT/.test(m[0]) ? 'seat' : 'district';
  return `${tc(city)} City Council${n ? ` ${kind} ${n}` : ''}${/SHORT TERM/.test(u) ? ' (short term)' : ''}`;
};
// ponytail: the data spell one surname "Demaio"; fixed on a copy at load (cached JSON is shared with other chapters)
const fixNames = o => JSON.parse(JSON.stringify(o).replace(/\bDemaio\b/g, 'DeMaio'));
const OFF = { us_house: 'US House', state_senate: 'State Senate', state_house: 'Assembly' };
const KIND = { us_house: 'US House', state_senate: 'State Senate', state_house: 'Assembly', council: 'City council', mayor: 'Mayor', supervisor: 'Supervisor', school: 'School or college board', special_district: 'Special district', city_other: 'Other city office', county_other: 'Other county office', judge: 'Judge', da: 'District attorney', sheriff: 'Sheriff' };
const pill = p => p === 'DEM' ? '<span class="pill d">D</span>' : p === 'REP' ? '<span class="pill r">R</span>' : '<span class="pill n">nonpartisan</span>';
const pcol = p => p === 'DEM' ? 'var(--dem)' : p === 'REP' ? 'var(--rep)' : 'var(--muted)';
// shown with the data's own sign, as in the district briefings: +1 = the winner's vote follows the Democratic map, −1 = the Republican map
const lean = v => v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
const sg = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const dm = v => v === 0 ? 'Even' : (v < 0 ? 'D+' : 'R+') + Math.abs(v); // axis ticks, R positive
const rms = v => Math.sqrt(d3.mean(v, x => x * x));
const yr = s => +String(s).slice(0, 4) + (s.length >= 10 ? (+s.slice(5, 7) - 1) / 12 + (+s.slice(8, 10)) / 365 : 10.5 / 12);
const dateTxt = s => MON[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4); // "Jun 2008" for both 2008-06 and 2008-06-03
const surname = n => { const t = String(n).replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '').split(/\s+/); return /^(De|Del|La|Le|Van|Von|Da)$/i.test(t[t.length - 2]) ? t.slice(-2).join(' ') : t[t.length - 1] };
const distLabel = (k, d) => ({ us_house: 'CD-' + d, state_senate: 'Senate ' + d, state_house: 'Assembly ' + d, supervisor: 'Supervisor ' + d, sd_council: 'Council ' + d }[k] || k + ' ' + d);
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
// chapter D's dumbbell look: narrower labels on phones, legend at the left, outlined filled dots
const DB = { narrowLabelW: 118, valW: 54, legendAt: 'start', bStroke: ['var(--ink2)', 0.6] };
const fold = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default async function (el, ctx) {
  const [D, Lc] = (await Promise.all([load('ch_d'), load('ch_d_local')])).map(fixNames);
  const L = ctx.label || (u => u);
  const W = D.war, sigma = D.sigma;
  const dem = W.filter(w => w.party === 'DEM');
  const years = [...new Set(W.map(w => w.year))].sort((a, b) => a - b);
  // the year's typical gap comes unrounded from the build (D.gap_by_year); the rows carry over_perf rounded to 0.1
  const GAP = new Map((D.gap_by_year || []).map(g => [g.year, g.rms]));
  const byYear = years.map(y => { const v = dem.filter(w => w.year === y).map(w => w.over_perf); return { y, n: v.length, rms: GAP.get(y) ?? rms(v), mean: d3.mean(v) } });
  const Y = y => byYear.find(r => r.y === y);
  // ponytail: P4's sensitivity block (career WAR with 2006 left out); falls back to this file's rows if it is missing
  const SENS = D.war_sensitivity, sigNo06 = SENS?.sigma_without_2006 ?? rms(W.filter(w => w.year !== 2006).map(w => w.over_perf));
  // midterm baseline: how many statewide D-vs-R contests were averaged each year, read from the rows' top_of_ticket text
  const midN = [...new Map(W.map(w => w.top_of_ticket.match(/^Average of (\d+) statewide contests.* (\d{4})$/)).filter(Boolean).map(m => [+m[2], +m[1]])).entries()].sort((a, b) => a[0] - b[0]);
  const midTxt = midN.map(([y, n]) => `${n} in ${y}`).join(', ');
  const no06 = new Map((SENS?.top15 || []).map(s => [s.key || s.name, s]));
  // career WAR, with every party label a candidate used
  const parties = d3.group(W, w => w.name);
  const partySpan = n => { const rs = [...(parties.get(n) || [])].sort((a, b) => a.year - b.year); const out = []; for (const r of rs) { const l = out[out.length - 1]; if (l && l.p === r.party) l.to = r.year; else out.push({ p: r.party, from: r.year, to: r.year }) } return out };
  const CW = D.career_war;
  const lead = CW[0], leadSpan = partySpan(lead.name);
  const lead16 = W.find(w => w.name === lead.name && w.year === 2016);
  const upsets = W.filter(w => w.won && w.p_repl < 0.5);
  const noSeat = W.filter(w => w.won == null); // 2026 districts that extend beyond the county: no district-wide count in the files
  // who won the most seats a generic candidate would have lost (ties named together)
  const upBy = d3.rollups(upsets, v => v.length, w => w.name), upMax = d3.max(upBy, d => d[1]), upTop = upBy.filter(d => d[1] === upMax).map(d => d[0]);
  const names = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
  const hc = D.meta.hand_checks[0];
  const r02 = Y(2002), r26 = Y(2026), pre18 = d3.greatest(byYear.filter(r => r.y < 2018 && r.y !== 2002), r => r.rms);
  const since18 = byYear.filter(r => r.y >= 2018), max18 = d3.max(since18, r => r.rms);
  // local
  // one display name per person: the files spell a few office holders two ways
  const SAME = { 'Pam Slater': 'Pam Slater-Price', 'Monica Montgomery': 'Monica Montgomery Steppe' };
  const S = d3.groups(Lc.seats.map(s => ({ ...s, winner: SAME[s.winner] || s.winner })), s => s.seat).flatMap(([, rs]) => rs.sort((a, b) => a.date < b.date ? -1 : 1)
    .map((r, i) => i && r.incumbent === false && rs[i - 1].winner === r.winner ? { ...r, incumbent: true } : r));
  const merged = Object.entries(SAME).filter(([a]) => Lc.seats.some(s => s.winner === a));
  const withPrev = S.filter(s => s.incumbent != null), held = withPrev.filter(s => s.incumbent).length;
  const FD = Lc.field_diversity, enc = (k, y) => FD.find(f => f.kind === k && f.year === y);
  // closest races: contests where the top two had under 1,000 votes between them are dropped
  const big = b => b.winner_votes + b.runner_up_votes >= 1000;
  const bbV = Lc.bad_beats.votes.filter(big), bbP = Lc.bad_beats.points.filter(big);
  const bbDrop = Lc.bad_beats.votes.length - bbV.length, bbDropP = Lc.bad_beats.points.length - bbP.length;
  const tie = bbV.find(b => b.tie), cv = bbV.find(b => !b.tie && /CHULA VISTA/.test(b.contest)), sup2 = bbP.find(b => /SUPERVISORS DISTRICT NO\. 2/.test(b.contest) && b.date.startsWith('2020'));
  const eloTop = Lc.elo_top25, eloHist = new Map(Lc.elo.map(e => [e.key, e.history]));
  const PA = D.park_adjusted_2026.filter(p => OFF[p.kind]);

  el.innerHTML = `
  <div class="kick">Candidates</div>
  <h2>Since 2018 legislative candidates have typically run within ${Math.ceil(max18)} points of their party's top of the ticket</h2>
  <div class="lede"><p>In San Diego's House, State Senate and Assembly races, the candidate has mattered less since 2018 than in most earlier years. The typical gap between a candidate and the top of the ticket in the same precincts was ${r02.rms.toFixed(1)} points in 2002 and ${pre18.rms.toFixed(1)} in ${pre18.y}; in every election since 2018 it has been under ${Math.ceil(max18)} (${since18.map(r => r.y + ': ' + r.rms.toFixed(1)).join(', ')}). A Democrat running for the Assembly in 2026 got almost exactly the share the statewide ticket gave Democrats in the same precincts. However, twenty years ago candidates ran several points ahead of or behind their ticket, and a few won seats where their party's presidential nominee or statewide ticket lost. ${names(upTop)} did it most often (${upMax} times${upTop.length > 1 ? ' each' : ''}), and ${esc(lead.name)} leads the county in wins above replacement${leadSpan.length > 1 ? ', under two party labels' : ''}.</p>
  <p>Local offices are nonpartisan, so this page measures them differently: which voters a winner's coalition draws on, how often the incumbent holds the seat, how crowded the field is, and how close the count came. Seats on the City Council and the Board of Supervisors have changed hands between opposite coalitions several times since 2005, and since 1996 one local race has ended in a tie and ${bbV.filter(b => b.margin_votes === cv.margin_votes).length} others were decided by ${cv.margin_votes} votes.</p></div>

  <div class="cols">
    <figure class="span2" id="f-war"><figcaption><h3>${esc(lead.name)} has the most wins above a generic candidate</h3>
      <p>${esc(lead.name)} won ${lead.war.toFixed(1)} more races than a generic candidate in his seats would have. Wins above replacement (WAR) counts how many races a candidate won that a generic candidate of the same party, running in the same precincts as the top of the ticket, would have been expected to lose. Winning a seat your party's presidential nominee or statewide ticket carried easily earns almost nothing; winning one they lost earns close to a full win.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div>
        <div class="note" style="margin:0 0 8px"><b>Career WAR, top 15</b> (contested San Diego races 2002–2026). Right: the same career with every 2006 race left out and σ re-estimated without 2006 (${sigNo06.toFixed(2)}).</div>
        <div id="dCareer"></div>
        <div class="stats"><div><b>${upsets.length} of ${W.filter(w => w.won != null).length / 2}</b><span>contested races with a district-wide result won by the candidate a generic replacement would have been expected to lose</span></div><div><b>${sigma.toFixed(1)} pts</b><span>typical gap between a candidate and the top of the ticket, all years (σ)</span></div></div>
      </div><div>
        <div class="ctl"><div id="dOffice"></div></div>
        <div class="fig" id="dWar"></div>
        <div class="note" style="margin-top:4px">Filled dot: won the San Diego portion. Open dot: lost it. Size: two-party votes. Right of the dashed line, the top of the ticket carried these precincts for the candidate's party.</div>
      </div></div>
      <details style="margin-top:16px;font-size:14.5px"><summary style="cursor:pointer;font-weight:600">How WAR is calculated</summary>
        <div class="callout" style="margin-top:8px">
        <p><b>Replacement share</b> = the two-party share of the candidate's party at the top of the ticket in the precincts that voted in the race: the president in presidential years; in midterm years the average two-party share across every statewide contest on that ballot with one Democrat and one Republican (governor, lieutenant governor, attorney general, secretary of state, controller, treasurer, insurance commissioner, US Senate; ${midTxt}).<br>
        <b>Over-performance</b> = the candidate's two-party share − replacement share.<br>
        <b>Replacement win probability</b> p = Φ((replacement share − 50) / σ), where Φ is the standard normal distribution and σ = ${sigma} points, the standard deviation of over-performance across all ${W.length} candidate rows 2002–2026.<br>
        <b>WAR</b> = 1 if the candidate won the seat (the district-wide count), else 0, minus p. Career WAR adds up a candidate's races.</p>
        <p style="margin:0">Example: ${esc(titleCase(hc.candidate))}, ${esc(hc.race)}. ${fmt.int(hc.cand_votes)} votes to ${fmt.int(hc.opp_votes)} is ${hc.share.toFixed(2)}%; in the same precincts ${hc.baseline_contests ? `${hc.party === 'REP' ? 'Republicans' : 'Democrats'} averaged ${hc.repl.toFixed(2)}% across the statewide contests (${Object.entries(hc.baseline_contests).map(([k, v]) => k.toLowerCase() + ' ' + v.toFixed(2)).join(', ')})` : `the ${hc.party === 'REP' ? 'Republican' : 'Democrat'} at the top of the ticket had ${hc.repl.toFixed(2)}%`}. Over-performance ${sg(hc.op, 2)}; p = Φ(${(hc.repl - 50).toFixed(2)} / ${sigma}) = ${hc.p_repl.toFixed(3)}; WAR = 1 − ${hc.p_repl.toFixed(3)} = ${hc.war.toFixed(3)}.</p></div></details>
      <div style="margin-top:18px"><div class="note" style="margin:0 0 6px"><b>Replacement level by office and year</b>: average Democratic top-of-ticket share in the races' precincts (contests in brackets). Above 50, a generic Democrat was the favorite. Gap: the year's typical (root-mean-square) gap between candidates and their ticket, in points.</div><div class="scroll" id="dRepl"></div></div>
      <p class="note">${D.meta.coverage.war_contested_races} contested races (one Democrat against one Republican) for US House, State Senate and Assembly, ${W.length} candidate rows, San Diego County precincts only; ${D.meta.coverage.war_skipped_contests} contests without that pairing are left out. In districts that extend beyond the county the shares and the replacement level are for the San Diego portion, but "won" is the district-wide result from the Secretary of State's and FEC district totals. Those totals are not in the files for 2026, so the ${noSeat.length} candidates in 2026 races in such districts have no WAR. Over-performance is two-party: one candidate's gain is the opponent's loss, so every race appears twice on the chart. ${esc(lead.name)} is listed Republican ${leadSpan.filter(s => s.p === 'REP').map(s => s.from + '–' + s.to).join(', ')} and Democrat ${leadSpan.filter(s => s.p === 'DEM').map(s => s.from + '–' + s.to).join(', ')}; in 2016 the top of the ticket gave Republicans ${lead16.repl_share}% in his precincts and he won ${lead16.share}%.</p>
    </figure>

    <figure class="span2" id="f-gap"><figcaption><h3>Candidate effects have been smaller since 2018 than in most earlier years</h3><p>The typical gap was ${r02.rms.toFixed(1)} points in 2002 and ${r26.rms.toFixed(1)} in 2026. Each dot is a Democratic legislative or House candidate: how far they ran ahead of (above zero) or behind their party's top of the ticket in the same precincts. The line is the year's root-mean-square gap.</p></figcaption>
      <div class="fig" id="dRms"></div>
      <p class="note">Democratic side of ${dem.length} contested races; the Republican side is the mirror image. The midterm top of the ticket is the average of every statewide contest on the ballot with one Democrat and one Republican (${midTxt}), so one unusual governor's race (Arnold Schwarzenegger in 2006) does not set the baseline. Pooled over all years σ = ${sigma.toFixed(1)}; without 2006 it would be ${sigNo06.toFixed(1)}.</p></figure>

    <figure class="more"><figcaption><h3>Every 2026 Democrat ran close to the governor's vote</h3><p>All ${PA.length} Democratic legislative and House candidates ran within ${d3.max(PA, p => Math.abs(p.vs_gov26)).toFixed(1)} points of the 2026 governor in the same precincts. Each row: the candidate's 2026 margin minus the district's lean. Open dot: measured against the 2024 presidential vote. Filled dot: measured against the 2026 governor.</p></figcaption>
      <div class="fig" id="dPark"></div>
      <p class="note">Two-party margins, San Diego County portions. Measured against the 2024 presidential vote, the same candidates look ${d3.min(PA, p => p.vs_pres24).toFixed(1)} to ${d3.max(PA, p => p.vs_pres24).toFixed(1)} points stronger: the choice of baseline matters more than the candidate. Nonpartisan seats (supervisor, council) are left out because no party baseline applies. How each district's lean moved from 2024 to 2026 is in <a href="#f-southbay">the 2026 page</a>.</p></figure>

    <figure class="span2"><figcaption><h3>The mayor's office and supervisor seats have swung between opposite coalitions</h3><p>Each bar is a winner, from the election that decided the seat to the next one, colored by the winner's coalition lean. Hover or tap any bar for the name and result.</p></figcaption>
      <style>@media(max-width:599px){#dSeats{display:none}}@media(min-width:600px){#dSeatsList{display:none}}</style>
      <div class="fig" id="dSeats"></div><div id="dSeatsList"></div>
      <div id="dSeatsLeg"></div>
      <p class="note">Coalition lean: the correlation, across census tracts, between the winner's share of the vote and the Democratic share for president or governor at the nearest November general. Positive means the winner's vote follows the Democratic map: +1 means it rose exactly where the Democratic top-of-ticket vote rose, and −1 means it rose where the Republican vote rose. It describes where a coalition lives, not anyone's party, and between two Democrats it only says which one leans more Democratic (Nora Vargas in 2020: ${lean(S.find(s => s.winner === 'Nora Vargas' && s.date.startsWith('2020')).coalition_lean)} against Ben Hueso). Gray: no lean (before 2004, unopposed, or too few located votes). Winner's share is of all votes, write-ins included, with write-ins from the Registrar's results bulletins where the precinct files leave them out (not possible for November 2010 and March 2024, which count named candidates only). Deciding contest: a November general or special, or a primary won outright with more than 50%. District lines were redrawn in 2001–02, 2011–12 and 2021–22, and council district 9 was first elected in 2012, so a row follows a district number, not fixed ground. 1996–2000 files give surnames only. ${merged.length ? `Shown under one name, ${merged.length > 1 ? 'each pair is' : 'these are'} one person under two spellings: ${merged.map(([a, b]) => `${a} and ${b}`).join('; ')}.` : ''} Across ${withPrev.length} seat elections with an earlier result in this and the other cities' mayor rows, the previous winner held the seat ${held} times.</p></figure>

    <figure class="span2 more"><figcaption><h3>Council fields shrank mostly because the format changed</h3><p>The median council contest had ${enc('council', 1996).median_enc.toFixed(1)} effective candidates in 1996 and ${enc('council', 2026).median_enc.toFixed(1)} in 2026. Most of that drop came as at-large, multi-seat races gave way to district elections and top-two runoffs. The line is the median effective number of candidates in a contest, by office.</p></figcaption>
      <div class="fig" id="dField"></div><div id="dFieldLeg" class="leg" style="max-width:none;display:flex;flex-wrap:wrap;gap:4px 16px"></div>
      <p class="note">Effective candidates = 1 / sum of squared vote shares (two even candidates = 2.0); years with at least 5 contests of the type. A multi-seat race counts every candidate in one field, so the end of at-large council races lowers the number by itself; the median council contest went from ${enc('council', 1996).median_cands} candidates to ${enc('council', 2026).median_cands}.</p>
      <details style="margin-top:16px;font-size:14.5px"><summary style="cursor:pointer;font-weight:600">Local Elo ratings, top 25</summary>
        <p class="note">Elo rewards long careers and many-candidate races: every pair of candidates in a contest is a game won by the one with more votes, so a candidate who keeps winning crowded races builds a high rating whatever the competition. K = 32 / (candidates − 1), everyone starts at 1500; ${fmt.int(D.meta.coverage.elo_games)} games among ${fmt.int(D.meta.coverage.elo_candidates)} candidates in ${fmt.int(D.meta.coverage.local_contests)} local contests, primaries and generals both count, write-ins excluded. Firsts = first-place finishes in the contested local races counted here; the candidate cards also count unopposed and partisan races, so their totals can be higher. Sparklines share one scale (1996–2026). Candidate identity is matched by name, so two people with one name can share a rating. Click a name for the card.</p>
        <div id="dElo"></div></details></figure>

    <figure class="span2 more"><figcaption><h3>Local races have come down to a handful of votes</h3><p>Local races include a tie, ${bbV.filter(b => b.margin_votes === cv.margin_votes).length} races decided by ${cv.margin_votes} votes, and a supervisor seat won by ${fmt.int(sup2.margin_votes)}. The chart ranks the closest final contests for a single seat, 1996–2026, by the gap in percentage points or in votes.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div class="ctl"><div id="dBBseg"></div></div><div id="dBB"></div></div>
      <div>
        <div class="callout"><b>${esc(contestTc(cv.contest))}, ${dateTxt(cv.date)}.</b> ${esc(cv.winner)} ${fmt.int(cv.winner_votes)}, ${esc(cv.runner_up)} ${fmt.int(cv.runner_up_votes)}.</div>
        <div class="callout" style="margin-top:12px"><b>${esc(contestTc(tie.contest))}, ${dateTxt(tie.date)}.</b> A tie in the Registrar's file: ${esc(tie.winner)} and ${esc(tie.runner_up)}, ${fmt.int(tie.winner_votes)} votes each. The file lists ${esc(tie.winner)} first and does not say how the tie was resolved.</div>
        <div class="callout" style="margin-top:12px"><b>Supervisor district 2, ${dateTxt(sup2.date)}.</b> ${esc(sup2.winner)} ${fmt.int(sup2.winner_votes)}, ${esc(sup2.runner_up)} ${fmt.int(sup2.runner_up_votes)}: ${fmt.int(sup2.margin_votes)} votes, ${sup2.margin_pts.toFixed(3)} points. ${esc(surname(sup2.winner))} came out ahead in ${sup2.units_won_by_winner} neighborhoods. His largest net gains:</div>
        <div id="dSup2" style="margin-top:10px"></div>
      </div></div>
      <p class="note">Final contests (November generals and specials) for one seat with at least two candidates, 1996–2026; multi-seat races are left out, and so are contests where the top two had fewer than 1,000 votes between them (${bbDropP} of the 30 closest by points, ${bbDrop} of the 30 closest by votes). Net votes by neighborhood use the Registrar's precinct results placed on community planning areas, with absentee groups spread pro rata. 1996–2000 files give surnames only.</p></figure>

    <figure class="span2" id="dCards"><figcaption><h3>Every candidate's card</h3><p>Search any candidate who ran twice or more, or ever ran for mayor, council, supervisor, Congress or the Legislature. The card lists their races (which ones are covered is in the note below), results, WAR or Elo, coalition lean and the neighborhoods where they ran strongest and weakest.</p></figcaption>
      <input class="search" id="dQ" type="search" placeholder="Search candidates by name" aria-label="Search candidates by name" autocomplete="off">
      <div id="dSugg" class="ctl"></div>
      <div id="dHits" class="ctl"></div>
      <div id="dCard"></div>
      <p class="note">Partisan races (US House, State Senate, Assembly) are the November generals and, from 2012, the top-two primaries (March in 2020 and 2024, June in other years), with the candidate's party. Their share is of all votes cast in the San Diego County part of the district; their result is the district-wide place from the Secretary of State's and FEC district totals. Where a district extends beyond the county and the San Diego place differs, it is shown under the race; for the 2026 generals in those districts the district-wide counts are not in the files. Special elections for these seats and party primaries before 2012 are not included. Local offices are nonpartisan, and the card does not assign a party to them. Local shares are of all votes, write-ins included: where the Registrar's precinct files leave write-ins out, they come from the Registrar's results bulletins, except in November 2010 and March 2024, whose bulletins are not in the archive as text, so those shares count named candidates only. Results: "1st" is a first-place finish; in multi-seat races more than one candidate wins. Neighborhood index: the candidate's share in the neighborhood divided by their share overall, in their latest local race with neighborhood data (neighborhoods with at least 300 votes in the contest). Names are matched across races by spelling, and only between races that share ground: the same jurisdiction, a place named in both office titles, or neighborhoods in common. When one name's races share no jurisdiction, place name or neighborhoods, each group of races gets its own card (Mark Kersey's 2004 Solana Beach council race is not on the San Diego councilmember's card), so a card can still join two people or split one.</p></figure>
  </div>`;

  // ---------- 1. career WAR
  const top15 = CW.slice(0, 15), mx = top15[0].war;
  const GRID = 'grid-template-columns:min(15em,42%) minmax(0,1fr) max-content 3.4em';
  $('#dCareer').innerHTML = `<div class="rows"><div class="row" style="${GRID};font-size:12px;color:var(--ink2)"><span></span><span></span><span class="rv" style="font-weight:400">WAR</span><span style="text-align:right;line-height:1.1">without 2006</span></div>` + top15.map(c => {
    const sp = partySpan(c.name);
    return `<div class="row" style="${GRID}"><span class="rl"><button type="button" ${c.key ? `data-card="${esc(c.key)}"` : `data-card-name="${esc(c.name)}"`} style="all:unset;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${esc(c.name)}</button>${sp.length === 1 ? ' ' + pill(sp[0].p) : ''}<small>${c.races} race${c.races > 1 ? 's' : ''}, ${c.first}${c.last > c.first ? '–' + c.last : ''}${sp.length > 1 ? ': ' + sp.map(s => `${s.p === 'DEM' ? 'Democrat' : s.p === 'REP' ? 'Republican' : 'other'} ${s.from}${s.to > s.from ? '–' + s.to : ''}`).join(', ') : ''}</small></span><span class="rb"><i style="width:${c.war / mx * 100}%;background:var(--ink2)"></i></span><span class="rv">${sg(c.war, 2)}</span><span style="text-align:right;color:var(--ink2);font-variant-numeric:tabular-nums">${no06.has(c.key || c.name) ? sg(no06.get(c.key || c.name).war_without_2006, 2) : '–'}</span></div>`;
  }).join('') + '</div>';

  // ---------- 1b. per-race scatter
  let office = 'all';
  const drawWar = () => {
    const rows = W.filter(w => office === 'all' || w.office === office);
    const wv = w => w.war ?? -9;
    const lab = new Set([...[...rows].sort((a, b) => wv(b) - wv(a)).slice(0, 4), ...[...rows].sort((a, b) => b.over_perf - a.over_perf).slice(0, 2)]);
    const el2 = $('#dWar'); el2._drawn = 0;
    fig(el2, (svg, Wd, H) => {
      svg.selectAll('*').remove();
      const m = { t: 22, r: 14, b: 40, l: 44 };
      const x = d3.scaleLinear().domain([10, 90]).range([m.l, Wd - m.r]), y = d3.scaleLinear().domain([-30, 30]).range([H - m.b, m.t]);
      const rs = d3.scaleSqrt().domain([0, d3.max(W, w => w.two_party)]).range([0, Wd < 520 ? 7 : 10]);
      svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(6)).join('line').attr('x1', m.l).attr('x2', Wd - m.r).attr('y1', y).attr('y2', y);
      svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Wd < 520 ? 4 : 8).tickFormat(v => v + '%').tickSize(0).tickPadding(8));
      svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(6).tickFormat(v => sg(v, 0)).tickSize(0).tickPadding(6));
      svg.append('line').attr('class', 'ref').attr('x1', x(50)).attr('x2', x(50)).attr('y1', m.t).attr('y2', H - m.b);
      svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', Wd - m.r).attr('y1', y(0)).attr('y2', y(0));
      svg.append('text').attr('class', 'axlab').attr('x', Wd - m.r).attr('y', H - 6).attr('text-anchor', 'end').text('Replacement share: how friendly the turf was →');
      svg.append('text').attr('class', 'axlab').attr('x', m.l).attr('y', 12).text('↑ ran ahead of the top of the ticket (points)');
      svg.append('g').selectAll('circle').data([...rows].sort((a, b) => b.two_party - a.two_party)).join('circle')
        .attr('cx', w => x(w.repl_share)).attr('cy', w => y(w.over_perf)).attr('r', w => Math.max(2.5, rs(w.two_party)))
        .attr('fill', w => w.won_sd ? pcol(w.party) : 'var(--surface)').attr('fill-opacity', w => w.won_sd ? 0.75 : 1)
        .attr('stroke', w => w.won_sd ? 'var(--surface)' : pcol(w.party)).attr('stroke-width', w => w.won_sd ? 0.8 : 1.4)
        .on('mousemove click', (ev, w) => tip(`<b>${esc(w.name)} ${pill(w.party)}</b>${OFF[w.office]} ${w.district}, ${w.year}${w.partial_district ? ' (San Diego portion)' : ''}
          <div class="tr">Candidate's two-party share<span>${w.share}%</span></div><div class="tr">Replacement share<span>${w.repl_share}%</span></div><div class="tr">Over-performance<span>${sg(w.over_perf)}</span></div><div class="tr">Replacement win chance<span>${(w.p_repl * 100).toFixed(1)}%</span></div><div class="tr">WAR<span>${w.war == null ? '–' : sg(w.war, 2)}</span></div>
          <div class="sub">${w.won_sd ? 'Won' : 'Lost'} the San Diego portion${w.partial_district ? `; ${w.won == null ? 'district-wide result not in the files' : (w.won ? 'won' : 'lost') + ' the seat'}` : ''} · ${fmt.int(w.two_party)} two-party votes<br>Top of ticket: ${esc(w.top_of_ticket.replace(/^\w+ \d+: /, '').replace(/^Average of (\d+) statewide contests.*/, 'average of $1 statewide contests'))}</div>`, ev)).on('mouseleave', hideTip);
      // labels: try spots around each dot, keep the first that clears the plot edge and labels already placed, else drop it (the tooltip has it)
      const lg = svg.append('g').attr('pointer-events', 'none'), placed = [];
      const hit = (a, b) => a.x < b.x + b.width + 2 && b.x < a.x + a.width + 2 && a.y < b.y + b.height + 1 && b.y < a.y + a.height + 1;
      for (const w of [...lab].sort((a, b) => wv(b) - wv(a))) {
        const px = x(w.repl_share), py = y(w.over_perf), t = lg.append('text').attr('class', 'ptlab').text(`${surname(w.name)} ’${String(w.year).slice(2)}`);
        const ok = [[8, 4, 'start'], [-8, 4, 'end'], [8, -9, 'start'], [-8, -9, 'end'], [8, 17, 'start'], [-8, 17, 'end'], [0, -12, 'middle'], [0, 22, 'middle']].some(([dx, dy, a]) => {
          t.attr('x', px + dx).attr('y', py + dy).attr('text-anchor', a); const b = t.node().getBBox();
          if (b.x < m.l || b.x + b.width > Wd - 2 || b.y < m.t || b.y + b.height > H - m.b || placed.some(q => hit(b, q))) return false; placed.push(b); return true });
        if (!ok) t.remove();
      }
    }, { height: 440 });
  };
  seg('#dOffice', [{ v: 'all', label: 'All' }, { v: 'us_house', label: 'House' }, { v: 'state_senate', label: 'State Senate' }, { v: 'state_house', label: 'Assembly' }], office, v => { office = v; drawWar() });
  drawWar();

  // ---------- 1c. replacement level table (years x office)
  const RL = D.replacement_level, offs = ['us_house', 'state_senate', 'state_house'];
  $('#dRepl').innerHTML = `<table class="dt" style="max-width:760px"><thead><tr><th style="padding:8px">Year</th>${offs.map(o => `<th class="num" style="padding:8px">${{ us_house: 'House', state_senate: 'Senate', state_house: 'Assembly' }[o]}</th>`).join('')}<th class="num" style="padding:8px">Gap</th></tr></thead><tbody>` +
    years.map(y => `<tr><td>${y}</td>${offs.map(o => { const r = RL.find(q => q.office === o && q.year === y); return `<td class="num">${r ? r.mean_repl_dem.toFixed(1) + '% <small style="color:var(--ink2)">(' + r.contests + ')</small>' : '–'}</td>` }).join('')}<td class="num">${Y(y).rms.toFixed(1)}</td></tr>`).join('') + '</tbody></table>';

  // ---------- 2. RMS by year
  fig('#dRms', (svg, Wd, H) => {
    svg.selectAll('*').remove();
    const m = { t: 22, r: 16, b: 30, l: 40 };
    const x = d3.scaleLinear().domain([2001, 2027]).range([m.l, Wd - m.r]), y = d3.scaleLinear().domain([Math.floor(d3.min(dem, w => w.over_perf) / 5) * 5, Math.ceil(d3.max(dem, w => w.over_perf) / 5) * 5]).range([H - m.b, m.t]);
    svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', Wd - m.r).attr('y1', y).attr('y2', y);
    svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', Wd - m.r).attr('y1', y(0)).attr('y2', y(0));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(Wd < 520 ? [2002, 2010, 2018, 2026] : years.filter((v, i) => i % 2 === 0)).tickFormat(d => d).tickSize(0).tickPadding(8));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(v => sg(v, 0)).tickSize(0).tickPadding(6));
    svg.append('text').attr('class', 'axlab').attr('x', m.l).attr('y', 11).text('Democrat ran ahead of own ticket (points)');
    const jit = (w, i) => ((i * 37) % 11 - 5) * (Wd < 520 ? 0.7 : 1.2);
    svg.append('g').selectAll('circle').data(dem).join('circle').attr('cx', (w, i) => x(w.year) + jit(w, i)).attr('cy', w => y(w.over_perf)).attr('r', 3.2)
      .attr('fill', 'var(--ink2)').attr('fill-opacity', 0.45).attr('stroke', 'var(--surface)').attr('stroke-width', 0.5)
      .on('mousemove click', (ev, w) => tip(`<b>${esc(w.name)}</b>${OFF[w.office]} ${w.district}, ${w.year}<div class="tr">Over-performance<span>${sg(w.over_perf)}</span></div><div class="sub">${w.share}% vs ${w.repl_share}% for the top of the ticket</div>`, ev)).on('mouseleave', hideTip);
    svg.append('path').datum(byYear).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-width', 2.5).attr('d', d3.line().x(d => x(d.y)).y(d => y(d.rms)));
    svg.append('g').selectAll('circle').data(byYear).join('circle').attr('cx', d => x(d.y)).attr('cy', d => y(d.rms)).attr('r', 4.5).attr('fill', 'var(--ink)').attr('stroke', 'var(--surface)').attr('stroke-width', 1.5)
      .on('mousemove click', (ev, d) => tip(`<b>${d.y}</b><div class="tr">RMS gap<span>${d.rms.toFixed(2)}</span></div><div class="tr">Mean<span>${sg(d.mean, 2)}</span></div><div class="sub">${d.n} contested races</div>`, ev)).on('mouseleave', hideTip);
    svg.append('text').attr('class', 'ptlab').attr('x', x(pre18.y)).attr('y', y(pre18.rms) - 10).attr('text-anchor', 'middle').text(`${pre18.y}: ${pre18.rms.toFixed(1)}`);
    svg.append('text').attr('class', 'ptlab').attr('x', x(2026)).attr('y', y(r26.rms) - 10).attr('text-anchor', 'end').text(`2026: ${r26.rms.toFixed(1)}`);
    svg.append('text').attr('class', 'endlab').attr('x', x(2002) + 4).attr('y', y(r02.rms) - 10).style('fill', 'var(--ink)').text('RMS gap');
  }, { height: 400 });

  // ---------- 3. 2026 Democrats vs ticket
  dumbbell('#dPark', [...PA].sort((a, b) => b.vs_gov26 - a.vs_gov26).map(p => ({ label: `${distLabel(p.kind, p.district)} ${surname(p.candidate)}`, a: p.vs_pres24, b: p.vs_gov26, cb: 'var(--dem)', d: p.vs_gov26,
    html: `<b>${esc(p.candidate)} <span class="pill d">D</span></b>${esc(distLabel(p.kind, p.district))}<div class="tr">2026 margin<span>${fmt.margin(-p.margin)}</span></div><div class="tr">vs 2024 president<span>${sg(p.vs_pres24)}</span></div><div class="tr">vs 2026 governor<span>${sg(p.vs_gov26)}</span></div>` })),
    { ...DB, domain: [-10, 30], ref: 0, xFmt: v => sg(v, 0), val: r => sg(r.d), rowH: 26, labelW: 160, legend: '○ vs 2024 president   ● vs 2026 governor · right: vs governor' });

  // ---------- 4. seats timeline
  const SEATS = ['City of San Diego mayor', ...d3.range(1, 10).map(i => 'City of San Diego council ' + i), ...d3.range(1, 6).map(i => 'Board of Supervisors ' + i)];
  const seatLab = s => s === 'City of San Diego mayor' ? 'SD mayor' : s.replace('City of San Diego council', 'SD council').replace('Board of Supervisors', 'Supervisor');
  const segs = SEATS.map(s => { const rs = S.filter(r => r.seat === s).sort((a, b) => a.date < b.date ? -1 : 1); return rs.map((r, i) => ({ ...r, x0: yr(r.date), x1: rs[i + 1] ? yr(rs[i + 1].date) : 2027 })) });
  const seatTip = (ev, r) => tip(`<b>${esc(r.winner)}</b>${esc(seatLab(r.seat))}, ${fmt.date(r.date)} (${esc(r.decided_in)})<div class="tr">Winner's share<span>${fmt.pct(r.pct)}</span></div>${r.runner_up ? `<div class="tr">Runner-up<span>${esc(r.runner_up)}</span></div><div class="tr">Margin<span>${r.margin_pts.toFixed(1)} pts</span></div>` : '<div class="tr">Unopposed<span></span></div>'}<div class="tr">Coalition lean<span>${lean(r.coalition_lean)}</span></div><div class="sub">${r.incumbent ? 'Re-elected (won the seat last time)' : r.incumbent === false ? 'New office holder' : 'First result in the files'}</div>`, ev);
  // phones: the same winners as a list, one line per seat holder
  $('#dSeatsList').innerHTML = segs.map((rs, i) => `<div style="margin:12px 0 4px;font-weight:600;font-size:14px">${esc(seatLab(SEATS[i]))}</div>` + rs.map(r => `<div style="display:flex;gap:8px;align-items:center;font-size:13.5px;padding:2px 0"><i style="flex:none;width:12px;height:12px;border-radius:2px;background:${leanColor(r.coalition_lean)};${r.coalition_lean == null ? 'outline:1px solid var(--axis)' : ''}"></i><span style="flex:none;width:72px;white-space:nowrap;color:var(--ink2);font-variant-numeric:tabular-nums">${dateTxt(r.date)}</span><span>${esc(r.winner)}${r.incumbent ? ' <small style="color:var(--ink2)">re-elected</small>' : ''}</span><span style="margin-left:auto;color:var(--ink2);font-variant-numeric:tabular-nums">${lean(r.coalition_lean)}</span></div>`).join('')).join('');
  fig('#dSeats', (svg, Wd, H) => {
    svg.selectAll('*').remove();
    const lw = Wd < 520 ? 82 : 110, rh = 26, top = 24;
    const gy = i => top + i * rh + (i >= 1 ? 8 : 0) + (i >= 10 ? 8 : 0);
    const x = d3.scaleLinear().domain([1996, 2027]).range([lw, Wd - 4]);
    const tk = Wd < 520 ? [2000, 2010, 2020] : d3.range(1996, 2027, 4);
    svg.append('g').attr('class', 'grid').selectAll('line').data(tk).join('line').attr('x1', x).attr('x2', x).attr('y1', top - 4).attr('y2', gy(SEATS.length - 1) + rh);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${top - 6})`).call(d3.axisTop(x).tickValues(tk).tickFormat(d => d).tickSize(0).tickPadding(2));
    segs.forEach((rs, i) => {
      const y0 = gy(i);
      svg.append('text').attr('class', 'rowlab').attr('x', lw - 6).attr('y', y0 + rh / 2 + 4).attr('text-anchor', 'end').style('font-size', '12.5px').text(seatLab(SEATS[i]));
      const g = svg.append('g').selectAll('g').data(rs).join('g');
      g.append('rect').attr('x', r => x(r.x0)).attr('y', y0 + 2).attr('width', r => Math.max(1, x(r.x1) - x(r.x0) - 1.5)).attr('height', rh - 4).attr('rx', 2)
        .attr('fill', r => leanColor(r.coalition_lean)).attr('stroke', r => r.coalition_lean == null ? 'var(--axis)' : 'none').attr('stroke-width', 0.6).attr('pointer-events', 'none');
      g.append('rect').attr('x', r => x(r.x0) - 2).attr('y', y0).attr('width', r => Math.max(6, x(r.x1) - x(r.x0) + 2)).attr('height', rh).attr('fill', 'transparent')
        .on('mousemove click', (ev, r) => seatTip(ev, r)).on('mouseleave', hideTip);
      g.filter(r => r.incumbent).append('circle').attr('cx', r => x(r.x0) + 6).attr('cy', y0 + rh / 2).attr('r', 2.6).attr('fill', r => r.coalition_lean != null && Math.abs(r.coalition_lean) > 0.55 ? '#fff' : '#111').attr('stroke', 'none').attr('stroke-width', 1).attr('pointer-events', 'none');
      g.append('text').attr('x', r => x(r.x0) + (r.incumbent ? 12 : 4)).attr('y', y0 + rh / 2 + 4).style('font-size', '12px').attr('pointer-events', 'none')
        .style('fill', r => r.coalition_lean != null && Math.abs(r.coalition_lean) > 0.55 ? '#fff' : r.coalition_lean == null ? 'var(--ink)' : '#111') // data fills are pale in both themes, so dark text, not --ink.text(r => surname(r.winner))
        .each(function (r) { const room = x(r.x1) - x(r.x0) - (r.incumbent ? 14 : 6); if (this.getComputedTextLength() > room) d3.select(this).remove() });
    });
  }, { height: 24 + SEATS.length * 26 + 16 + 6 });
  $('#dSeatsLeg').innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px 28px;align-items:end"><div id="dLeanLeg" style="flex:1 1 260px;max-width:360px"></div>
    <div class="leg" style="display:flex;gap:16px;align-items:center"><span><svg width="10" height="10"><circle cx="5" cy="5" r="3" fill="var(--ink)"/></svg> re-elected incumbent</span><span><svg width="18" height="12"><rect x="0.5" y="0.5" width="17" height="11" rx="2" fill="var(--nodata)" stroke="var(--axis)"/></svg> no lean</span></div></div>`;
  leanLegend('#dLeanLeg');

  // ---------- 5a. Elo top 25
  const allH = eloTop.flatMap(e => eloHist.get(e.key) || []), hy = [d3.min(allH, h => h[1]), d3.max(allH, h => h[1])];
  const spark = key => {
    const h = eloHist.get(key) || []; if (!h.length) return '';
    const sx = v => ((yr(v) - 1996) / 31 * 116 + 2).toFixed(1), sy = v => (20 - (v - hy[0]) / (hy[1] - hy[0]) * 18).toFixed(1);
    return `<svg width="120" height="22" viewBox="0 0 120 22" aria-hidden="true" style="display:block"><line x1="2" x2="118" y1="${sy(1500)}" y2="${sy(1500)}" stroke="var(--axis)" stroke-dasharray="2 2"/><polyline fill="none" stroke="var(--ink2)" stroke-width="1.6" points="${h.map(p => sx(p[0]) + ',' + sy(p[1])).join(' ')}"/><circle cx="${sx(h[h.length - 1][0])}" cy="${sy(h[h.length - 1][1])}" r="2.2" fill="var(--ink2)"/></svg>`;
  };
  table('#dElo', { search: false, limit: 25, sort: { k: 'rating', dir: -1 }, rows: eloTop.map((e, i) => ({ ...e, rank: i + 1, firsts: e.wins / e.races })), cols: [
    { k: 'rank', label: '#', num: true },
    { k: 'name', label: 'Candidate', html: r => `<button type="button" data-card="${esc(r.key)}" style="all:unset;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${esc(r.name)}</button>` },
    { k: 'rating', label: 'Rating', num: true, f: v => v.toFixed(0) },
    { k: 'firsts', label: 'Firsts', num: true, f: (v, r) => `${r.wins} of ${r.races}` },
    { k: 'key', label: '1996–2026', html: r => spark(r.key) },
  ] });

  // ---------- 5b. field diversity
  const FK = [['council', 'City council', 'var(--ink)', true], ['mayor', 'Mayor', 'var(--ink2)'], ['school', 'School boards', 'var(--muted)'], ['special_district', innerWidth < 520 ? 'Special dist.' : 'Special districts', 'var(--axis)']]; // supervisor contests reach 5 in only one year, so no line to draw
  lines('#dField', { height: 340, labelEnds: true, yLabel: 'Median effective candidates per contest', yDomain: [1, 5], xTicks: [1996, 2000, 2004, 2008, 2012, 2016, 2020, 2024], yFmt: v => v.toFixed(1),
    series: FK.map(([k, label, color, emph]) => ({ id: k, label, color, emph: emph || undefined, width: emph ? 2.8 : 1.4, dots: !!emph, values: FD.filter(f => f.kind === k && f.contests >= 5).sort((a, b) => a.year - b.year).map(f => ({ x: f.year, y: f.median_enc })) })) });
  $('#dFieldLeg').innerHTML = FK.filter(([k]) => FD.some(f => f.kind === k && f.contests >= 5)).map(([, label, color, emph]) => `<span style="display:inline-flex;align-items:center;gap:6px"><i style="width:16px;height:${emph ? 3 : 2}px;background:${color};display:inline-block"></i>${label}</span>`).join('');

  // ---------- 6. closest races
  let bb = 'points';
  const drawBB = () => table('#dBB', { search: false, limit: 12, rows: (bb === 'votes' ? bbV : bbP).map(b => ({ ...b, yr: b.date.slice(0, 4), name: contestTc(b.contest) })), cols: [
    { k: 'yr', label: 'Year' },
    { k: 'name', label: 'Contest', html: r => `${esc(r.name)}<small style="display:block;color:var(--ink2)">${esc(r.winner)} over ${esc(r.runner_up)}</small>` },
    { k: 'margin_votes', label: 'Votes', num: true, f: (v, r) => r.tie ? 'tie' : fmt.int(v) },
    { k: 'margin_pts', label: 'Points', num: true, f: v => v < 1 ? v.toFixed(3) : v.toFixed(1) },
  ] });
  seg('#dBBseg', [{ v: 'points', label: 'Fewest points' }, { v: 'votes', label: 'Fewest votes' }], bb, v => { bb = v; drawBB() });
  drawBB();
  barRows('#dSup2', sup2.winner_top_units.map(([u, n]) => ({ label: L(u), value: n, color: 'var(--ink2)' })), { f: v => '+' + fmt.int(v) });

  // ---------- 7. candidate cards (lazy)
  let cards = null, byKey = null;
  const getCards = async () => { if (!cards) { const c = await load('ch_d_cards'); cards = c.cards.filter(k => k.key && !k.name.startsWith('(')); cards.forEach(k => k._f = fold(k.name)); byKey = new Map(cards.map(k => [k.key, k])); $('#dQ').placeholder = `Search ${fmt.int(cards.length)} candidates by name` } return cards };
  const resTxt = r => r == null ? '–' : r === 'W' ? '1st' : (([a, b]) => `${ord(+a)} of ${b}`)(r.split('/'));
  const yrs = rs => { const y = rs.map(r => r[0].slice(0, 4)).sort(); return y[0] + (y.at(-1) > y[0] ? '–' + y.at(-1) : '') };
  const pPill = p => p === 'DEM' || p === 'REP' ? pill(p) : p ? `<span class="pill n">${esc(p)}</span>` : '';
  // partisan rows carry r[6] = {p: party, sd: San Diego-portion place where it differs, part: district extends beyond the county, war, op}
  const partisanSub = (r, x) => [x.part ? `Share is the San Diego portion${x.sd ? `, where they placed ${resTxt(x.sd)}` : ''}${r[4] == null ? '; district-wide result not in the files' : ''}` : '',
    'war' in x ? `${x.war == null ? 'no WAR' : 'WAR ' + sg(x.war, 2)}, ran ${sg(x.op)} vs ticket` : ''].filter(Boolean).join(' · ');
  const SUGG = ['Brian Maienschein', 'Todd Gloria', 'Maria Nieto Senour', 'John McCann', 'Nathan Fletcher', 'Monica Montgomery Steppe', 'Joel Anderson', 'Darrell E. Issa'];
  $('#dSugg').innerHTML = `<span class="note" style="margin:0">Try:</span>` + SUGG.map(n => `<button type="button" class="btn" data-card-name="${esc(n)}">${esc(n)}</button>`).join('');
  const show = k => {
    const races = [...k.races].sort((a, b) => a[0] < b[0] ? -1 : 1);
    const units = (us, lbl) => us?.length ? `<div class="note" style="margin:10px 0 4px"><b>${lbl}</b></div>` + us.map(([u, v]) => `<div class="row"><span class="rl">${esc(L(u))}</span><span class="rb"><i style="width:${Math.min(100, v / 1.6 * 100)}%;background:var(--ink2)"></i></span><span class="rv">${v.toFixed(2)}×</span></div>`).join('') : '';
    $('#dCard').innerHTML = `<div class="card" style="margin-top:6px"><h4>${esc(k.name)}</h4><div class="meta">${k.offices.map(o => esc(KIND[o] || o)).join(' · ')} · ${races.length} race${races.length > 1 ? 's' : ''}, ${yrs(races)}</div>
      <div class="stats" style="margin:12px 0"><div><b>${k.career_war == null ? '–' : sg(k.career_war, 2)}</b><span>career WAR${k.career_war == null ? (k.races.some(r => r[6] && 'war' in r[6]) ? ' (seat result not in the files)' : ' (no contested partisan race)') : ''}</span></div><div><b>${k.elo == null ? '–' : k.elo.toFixed(0)}</b><span><span title="A rating from local races: every pair of candidates in a contest counts as a game won by the one with more votes; everyone starts at 1500." style="text-decoration:underline dotted;text-underline-offset:3px;cursor:help">local Elo</span>${k.elo_peak != null ? ', peak ' + k.elo_peak.toFixed(0) : ''}</span></div><div><b>${lean(k.coalition_lean)}</b><span>coalition lean, mean of local races (not party)</span></div><div><b>${races.filter(r => r[4] === 'W').length} of ${races.length}</b><span>first-place finishes</span></div></div>
      <div class="cols" style="margin-top:0;gap:18px 32px"><div class="scroll"><table class="dt"><thead><tr><th style="padding:6px">Date</th><th style="padding:6px">Race</th><th class="num" style="padding:6px">Share</th><th class="num" style="padding:6px">Result</th></tr></thead><tbody>${races.map(r => { const x = r[0].length === 7 ? r[6] || {} : null, sub = x ? partisanSub(r, x) : ''; return `<tr><td class="num" style="text-align:left;white-space:nowrap">${dateTxt(r[0])}</td><td>${esc(x ? r[1] : contestTc(r[1]))} ${x ? pPill(x.p) : pill()}${r[5] ? ' <small style="color:var(--ink2)">multi-seat</small>' : ''}${sub ? `<small style="display:block;color:var(--ink2)">${sub}</small>` : ''}</td><td class="num">${r[3] == null ? '–' : fmt.pct(r[3])}</td><td class="num">${resTxt(r[4])}</td></tr>` }).join('')}</tbody></table></div>
      <div>${units(k.best_units, 'Strongest neighborhoods (share vs overall)')}${units(k.worst_units, 'Weakest neighborhoods')}${k.best_units ? (k.best_units.length ? '' : '<p class="note">No strongest or weakest neighborhood: the latest local race with neighborhood data covers a single area.</p>') : `<p class="note">${k.offices.some(o => !OFF[o]) ? 'No neighborhood breakdown: none of the local races is in an election where the files place 95% of the votes.' : 'No local race, so no neighborhood breakdown.'}</p>`}</div></div></div>`;
  };
  const open = async (key, name) => {
    $('#dCard').innerHTML = '<p class="note">Loading cards…</p>';
    await getCards();
    const k = key ? byKey.get(key) : cards.find(c => c.name === name) || cards.find(c => c._f === fold(name));
    if (k) show(k); else $('#dCard').innerHTML = `<p class="note">No card for ${esc(name || key)}.</p>`;
  };
  const search = async q => {
    await getCards();
    const t = fold(q).split(/\s+/).filter(Boolean);
    if (!t.length) { $('#dHits').innerHTML = ''; return }
    const hits = cards.filter(c => t.every(w => c._f.includes(w))).sort((a, b) => (b._f.startsWith(t[0]) - a._f.startsWith(t[0])) || b.races.length - a.races.length).slice(0, 10);
    $('#dHits').innerHTML = hits.length ? hits.map(c => `<button type="button" class="btn" data-card="${esc(c.key)}">${esc(c.name)} <small style="color:var(--ink2)">${c.races.length} race${c.races.length > 1 ? 's' : ''}, ${yrs(c.races)}</small></button>`).join('') : '<p class="note" style="margin:0">No candidate matches.</p>';
  };
  $('#dQ').addEventListener('focus', () => getCards(), { once: true });
  $('#dQ').addEventListener('input', e => search(e.target.value));
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-card],[data-card-name]'); if (!b) return;
    const inCards = b.closest('#dCards');
    open(b.dataset.card, b.dataset.cardName);
    if (!inCards) $('#dCards').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
