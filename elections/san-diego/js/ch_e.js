import { $, esc, fmt, load, barRows, scatter, lines, dumbbell, seg, fig, tip, hideTip, table } from './lib.js';

const OFFICE = { us_house: 'US House', state_senate: 'State Senate', state_house: 'Assembly', us_senate: 'US Senate', governor: 'Governor', lt_governor: 'Lt. governor', attorney_general: 'Attorney general', secretary_of_state: 'Secretary of state', treasurer: 'Treasurer', controller: 'Controller', insurance_commissioner: 'Insurance commissioner', school_board: 'School board', city_council: 'City council', mayor: 'Mayor', trial_court: 'Superior Court', county_legislature: 'Supervisor', sheriff: 'Sheriff', other_local: 'Local office' };
const SHORT = { us_house: 'CD', state_senate: 'SD', state_house: 'AD', insurance_commissioner: 'Ins. comm.', lt_governor: 'Lt. gov.', us_senate: 'US Senate' };
const num = (n, d = 1) => d3.format(',.' + d + 'f')(n);
const usd = v => v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : '$' + Math.round(v / 1e3) + 'k';
// fig() keeps one resize observer bound to its first draw closure; reset it when the data changes.
const reset = e => { if (typeof e === 'string') e = $(e); e._ro?.disconnect(); e._ro = null; e._drawn = 0; return e };
// surname particles (De Leon) stay with the surname; the SOV spells de León without the accent
const lastName = n => { const t = n.replace(/\s+(Jr\.?|III|II)$/i, '').split(/\s+/); let i = t.length - 1; while (i > 1 && /^(de|del|la|van|von|di|da)$/i.test(t[i - 1])) i--; return t.slice(i).join(' ').replace(/^De Leon$/, 'de León'); };

// Name of a primary-to-November pair or upset record, as a contest.
// Local offices: office + place + district ("San Diego City Council 7", "Chula Vista Mayor", "Supervisor 3"). Some older
// Registrar rows carry the office in the jurisdiction field; the rest of "other_local" only names the city or county.
const city = j => j.replace(/^City of /, '');
const LOCAL = {
  'Board of Supervisors 5Th District': r => 'Supervisor ' + r.district, 'Chula Vista Council': r => 'Chula Vista City Council ' + r.district,
  'San Diego Council': r => 'San Diego City Council ' + r.district, 'San Diego City Attorney': () => 'San Diego City Attorney',
  'San Diego Municipal Court Judge': r => 'Municipal Court seat ' + r.district, 'Treasurer/Tax Collector': () => 'County Treasurer-Tax Collector',
  // build/ch_e_findings.md: the 2010 county Assessor/Recorder/County Clerk race
  'San Diego County': r => r.year === 2010 ? 'County Assessor/Recorder/Clerk' : 'Countywide office',
};
const localName = r => {
  const d = r.district ? ' ' + r.district : '';
  switch (r.office) {
    case 'city_council': return `${city(r.jur)} City Council${d}`;
    case 'mayor': return `${city(r.jur)} Mayor`;
    case 'county_legislature': return 'Supervisor' + d;
    case 'sheriff': return 'County Sheriff';
    case 'trial_court': return 'Superior Court seat' + d;
    case 'school_board': return r.jur.replace(/^Dist\. (\w) (.*)$/, '$2 $1').replace(' Unified School District', ' Unified board').replace(' Community College District', ' College District').replace('San Diego County Office of Education', 'County Board of Education') + d;
    default: return LOCAL[r.jur] ? LOCAL[r.jur](r) : `${city(r.jur)} citywide office`;
  }
};
const contestName = r => r.partisan ? (r.office === 'state_house' || r.office === 'state_senate' || r.office === 'us_house' ? `${OFFICE[r.office]} ${r.district}` : OFFICE[r.office] || r.office) : localName(r);

// Vertical bars with a 0-100 percent axis. items: [{label, sub, value, top, color, html}], bands: [{from, to, value, label}] (period averages)
function vbars(el, items, { height = 320, yMax = 100, ref, refLabel, bands = [] } = {}) {
  return fig(reset(el), (svg, W, H) => {
    svg.selectAll('*').remove();
    const m = { t: 26, r: 10, b: 50, l: 40 };
    const x = d3.scaleBand().domain(d3.range(items.length)).range([m.l, W - m.r]).padding(0.28);
    const y = d3.scaleLinear().domain([0, yMax]).range([H - m.b, m.t]);
    svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y);
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d => d + '%').tickSize(0).tickPadding(6));
    if (ref != null) {
      svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(ref)).attr('y2', y(ref));
      if (refLabel) svg.append('text').attr('class', 'axlab').attr('x', m.l + 4).attr('y', y(ref) - 5).text(refLabel);
    }
    const bw = Math.min(x.bandwidth(), 96), off = (x.bandwidth() - bw) / 2;
    const narrow = x.step() < 40;
    const g = svg.append('g').selectAll('g').data(items).join('g');
    g.append('rect').attr('x', (d, i) => x(i) + off).attr('width', bw).attr('y', d => y(d.value)).attr('height', d => Math.max(1, y(0) - y(d.value))).attr('rx', 2).attr('fill', d => d.color || 'var(--ink2)')
      .on('mousemove click', (ev, d) => tip(d.html, ev)).on('mouseleave', hideTip);
    g.append('rect').attr('x', (d, i) => x(i)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove click', (ev, d) => tip(d.html, ev)).on('mouseleave', hideTip);
    if (!narrow || items.length < 9) g.append('text').attr('x', (d, i) => x(i) + x.bandwidth() / 2).attr('y', d => y(d.value) - 5).attr('text-anchor', 'middle').style('font-weight', 600).style('fill', 'var(--ink)').style('font-size', '13px').style('font-variant-numeric', 'tabular-nums').text(d => d.top ?? fmt.pct0(d.value)).attr('pointer-events', 'none');
    g.append('text').attr('class', 'collab').attr('x', (d, i) => x(i) + x.bandwidth() / 2).attr('y', H - m.b + 17).attr('text-anchor', 'middle').style('font-size', '12.5px').text(d => narrow ? "'" + d.label.slice(-2) : d.label).attr('pointer-events', 'none');
    if (!narrow) g.append('text').attr('class', 'collab').attr('x', (d, i) => x(i) + x.bandwidth() / 2).attr('y', H - m.b + 33).attr('text-anchor', 'middle').text(d => d.sub || '').attr('pointer-events', 'none');
    for (const b of bands) {
      const x0 = x(b.from) + off - 2, x1 = x(b.to) + off + bw + 2;
      svg.append('line').attr('x1', x0).attr('x2', x1).attr('y1', y(b.value)).attr('y2', y(b.value)).attr('stroke', 'var(--ink)').attr('stroke-width', 1.6).attr('stroke-dasharray', '5 3');
      svg.append('text').attr('class', 'endlab').attr('x', (x0 + x1) / 2).attr('y', y(b.value) - 7).attr('text-anchor', 'middle').text(b.label);
    }
  }, { height });
}

export default async function (el, ctx) {
  // ponytail: the data spell one surname "Demaio"; fixed on a copy (cached JSON is shared with other chapters)
  const fixNames = o => JSON.parse(JSON.stringify(o).replace(/\bDemaio\b/g, 'DeMaio'));
  const [E, T, G, M] = (await Promise.all([load('ch_e'), load('ch_e_tablebase'), load('ch_e_geo'), load('ch_e_money')])).map(fixNames);
  const AG = E.opening_book.aggregates, lock = E.lockouts, nm = u => (ctx.label ? ctx.label(u) : u).replace(/^City of San Diego: /, '');

  // ---------- derived numbers used in the text
  const pPart = AG.partisan.by_primary_rank[0], pLoc = AG.local.by_primary_rank[0], gapAll = AG.all.leader_by_gap;
  const distr = lock.contests.filter(c => c.scope === 'district' && c.lockout), state = lock.contests.filter(c => c.scope === 'statewide' && c.lockout);
  const splitD = distr.filter(c => c.shut_out.length), splitS = state.filter(c => c.shut_out.length), noOpp = distr.filter(c => !c.shut_out.length);
  const nState = d3.sum(lock.summary.filter(s => s.scope === 'statewide'), s => s.contests), nDistr = d3.sum(lock.summary.filter(s => s.scope === 'district'), s => s.contests);
  const single = E.rules.single_candidate_primaries.filter(m => SHORT[m.office]);
  const gen = E.rules.san_diego_partisan_contests.filter(d => d.stage === 'general');
  const preGen = gen.filter(d => d.year < 2012), postGen = gen.filter(d => d.year >= 2012);
  const wavg = (rs, k) => d3.sum(rs, d => d[k] * d.contests) / d3.sum(rs, d => d.contests);
  // regular (even-year) elections only: the 2025 special is left out, as the chart note says
  const byYear = d3.rollup(E.rules.local_primary_outcomes_by_year.filter(d => d.year % 2 === 0), v => ({ out: d3.sum(v, d => d.outright), run: d3.sum(v, d => d.runoff) }), d => d.year);
  const PER = [['1998 to 2016', 1998, 2016], ['2018 to 2022', 2018, 2022], ['2024 and 2026', 2024, 2026]].map(([label, a, b]) => {
    const ys = [...byYear.keys()].filter(y => y >= a && y <= b), out = d3.sum(ys, y => byYear.get(y).out), run = d3.sum(ys, y => byYear.get(y).run);
    return { label, a, b, out, run, pct: out / (out + run) * 100 };
  });
  // a local pair with no primary leader among the finalists would make leader rates count fewer contests than the total (none since the contest fixes)
  const noFirst = T.rows.find(r => r[1] !== 'partisan_top_two' && r[7] && r[8] && !r[10] && r[9].length === 2 && r[9].every(f => f[2] !== 1));
  const noFirstTxt = noFirst ? ` In one local race, ${noFirst[0]} ${esc(contestName({ year: noFirst[0], office: noFirst[2], jur: noFirst[3], district: noFirst[4] }))}, the primary leader did not appear in the November contest, so leader rates count ${AG.local.by_primary_rank[0].n} local contests, not ${AG.local.contests}.` : '';
  const gap0 = gapAll[0], gap3 = gapAll[3];
  const supNo = E.rules.majority_rule_by_local_jurisdiction.find(r => r.office === 'trial_court').no_majority_to_november;
  const cd48 = plan => G.redistricting.by_district.find(d => d.plan === plan && d.district === 48).pres2024.margin_r;
  const bw = G.bellwethers, top2 = bw.top15.slice(0, 2), sp = G.splits.summary, spy = y => sp.find(s => s.year === y).house.mean_idx;
  const dc = M.district_cycles, assoc = M.association;
  // look-up pool: pairs with both finalists found and a complete result, minus the sub-district-to-whole-district pairs (r[10])
  const cases = T.rows.filter(r => r[7] && r[8] && !r[10]).map(r => {
    const [a, b] = r[9]; return { year: r[0], partisan: r[1] === 'partisan_top_two', office: r[2], jur: r[3], district: r[4], lname: a[0], rname: b[0], share: a[3], lead: +(a[3] - b[3]).toFixed(1), g1: a[4], g2: b[4], won: a[5] === 1 };
  });
  const nEc = T.rows.filter(r => r[10]).length, nEcNoMatch = T.rows.filter(r => r[10] && !(r[7] && r[8])).length;
  const upsets = E.opening_book.upsets.filter(u => !u.electorate_change);
  // comebacks among all the left-out sub-district pairs (r[9][0] is the primary leader, [5] = won)
  const ecCome = T.rows.filter(r => r[10] && r[7] && r[8] && r[9].length === 2 && r[9][0][5] === 0).length;

  el.innerHTML = `
  <div class="kick">Rules of the game</div>
  <h2>Primary leaders usually win in November, local leaders less often</h2>
  <div class="lede"><p>Since 2012, every regular California congressional, legislative and statewide partisan election has sent its top two primary finishers to November, whatever their party, and that rule shapes who wins. The primary leader won ${Math.round(pPart.wins / pPart.n * 100)}% of partisan races (district and statewide) and ${Math.round(pLoc.wins / pLoc.n * 100)}% of local runoffs, and a lead under 5 points held ${Math.round(gap0.wins / gap0.n * 100)}% of the time. In the ${AG.partisan.contests} partisan races where two finalists could be compared, the first-place finisher won ${pPart.wins}. In the ${AG.local.contests} local runoffs the leader won ${pLoc.wins} of ${pLoc.n}.${noFirstTxt} In addition, ${(E.meta.coverage.electorate_change_pairs || []).length} school and college board pairs are left out of these rates because the primary electorate was a sub-district and the November one the whole district. The size of the lead matters most: leaders ahead by 20 points or more won ${Math.round(gap3.win_pct)}% of the time.</p>
  <p>The same rule can lock a party out of November. Since 2012, vote splitting kept a party that fielded candidates off the ballot in ${splitD.length} San Diego district contests, and in ${splitS.length} of ${nState} regular statewide contests. In each case that party's combined primary vote was larger than the second finalist's. Local rules, on the other hand, differ by office. For example, San Diego Unified held every race with a primary majority over to November, while a Superior Court race won with a primary majority ended there (the ${supNo} without one went to November).</p></div>

  <div class="cols">
    <figure id="f-book"><figcaption><h3>Big primary leads hold in November; small ones often do not</h3><p id="eBookRead"></p></figcaption>
      <div class="ctl"><div id="eBookMetric"></div><div id="eBookScope"></div></div>
      <div class="fig" id="eBookFig"></div>
      <p class="note" id="eBookNote"></p>
      <h3 style="font-size:18px;margin-top:22px">The biggest comebacks</h3>
      <div id="eUpsets"></div>
      <p class="note">The largest primary leads overturned in November. School and college board pairs whose primary was held in a sub-district and November across the whole district are left out; ${ecCome} of those ${nEc} pairs were comebacks.</p>
    </figure>

    <figure id="f-lookup"><figcaption><h3>Runoff look-up: how often did a leader like this win?</h3><p>Set a leader's share of the primary vote and the lead over the other finalist. The tool finds the closest past cases among the ${fmt.int(cases.length)} contests we hold, and it describes what happened rather than forecasting what will.</p></figcaption>
      <div class="ctl"><label for="eTbShare">Leader's primary share <b id="eTbShareV"></b></label><input type="range" id="eTbShare" min="15" max="80" step="0.5" value="38"></div>
      <div class="ctl"><label for="eTbLead">Lead over the other finalist <b id="eTbLeadV"></b></label><input type="range" id="eTbLead" min="0" max="40" step="0.5" value="8"></div>
      <div class="ctl"><div id="eTbScope"></div></div>
      <div class="callout" id="eTbOut" role="status" aria-live="polite"></div>
      <div class="fig" id="eTbFig" style="margin-top:12px"></div>
      <div id="eTbLeg" class="note"></div>
      <div id="eTbTab" style="margin-top:10px"></div>
      <p class="note">Each point is one past contest with two November finalists: the finalist with the higher primary share is the leader. Shares are percent of all primary votes, not of the two finalists. Partisan cases are California Secretary of State district or statewide totals; local cases are Registrar precinct sums, with write-in votes from the Registrar's results bulletins where the precinct files leave them out (the March 2024 and November 2010 bulletins are not in the archive as text, so those contests count named candidates only). "Away" is the straight-line distance in points, share and lead weighted equally. The 15 closest cases are shown, and they can sit far from the point you chose when few contests resemble it. In the 2004 San Diego mayor race, write-in votes nearly matched the winner in November (Murphy 157,959, write-ins 157,663, Roberts 141,884), and the race is kept as a two-finalist case, with shares of all votes. ${nEc} school and college board pairs are left out because the primary was held in a sub-district and November across the whole district${nEcNoMatch ? ` (${nEcNoMatch === 1 ? 'one also lacks' : nEcNoMatch + ' also lack'} a matched finalist)` : ''}.</p>
    </figure>

    <figure class="span2" id="f-lockout"><figcaption><h3>Vote splitting has locked parties out of November</h3><p>${splitD.length} district primaries since 2012 left a party that had candidates off the November ballot, and ${noOpp.length} more had no candidate from the other party on the ballot. Each bar is the whole primary vote in a district contest where both November finalists shared a party. Outlined segments mark the party that was shut out, with its combined share and number of candidates, and the finalists are named under each bar. Statewide, ${splitS.length} of ${nState} regular primaries did the same.</p></figcaption>
      <div class="fig" id="eLockFig"></div>
      <div id="eLockLeg" class="note" style="display:flex;flex-wrap:wrap;gap:6px 16px"></div>
      <p class="note">California Secretary of State statement of vote. ${nDistr} contested district primaries (US House, State Senate, Assembly) with San Diego voters, 2012 to 2026 (${single.length} more had a single candidate: ${single.map(m => `${m.year} ${SHORT[m.office]} ${m.district}`).join(' and ')}), and ${nState} regular statewide primaries (the 2022 and 2024 special US Senate primaries are not included; neither sent two candidates of one party to November); all November pairs checked equal to the primary's top two. Candidate counts are names on the primary ballot; shares include write-in votes, and a party whose only candidate was a write-in is not counted as shut out. A shut-out party "would have advanced" when its combined share beat the second finalist's, which is true in every case shown. In these ${state.length} statewide contests San Diego County cast ${d3.min(state, c => c.sd_pct_of_district)}% to ${d3.max(state, c => c.sd_pct_of_district)}% of the vote. Combined share is not a prediction that one candidate would have won.</p>
    </figure>

    <figure id="eRules" class="more"><figcaption><h3>November became a two-candidate contest in 2012</h3><p id="eRulesRead"></p></figcaption>
      <div class="ctl"><div id="eRulesSeg"></div></div>
      <div id="eRulesStats"></div>
      <div class="fig" id="eRulesFig"></div>
      <p class="note" id="eRulesNote"></p>
    </figure>

    <figure class="span2 more" id="eGeo"><figcaption><h3>Navajo and Tierrasanta are the county's best bellwethers</h3><p>Each matched the county winner in ${top2[0].matches} of ${top2[0].contests} contests. Meanwhile, split tickets narrowed from ${spy(2016).toFixed(1)} points in 2016 to ${spy(2024).toFixed(1)} in 2024. <span id="eGeoRead"></span></p></figcaption>
      <div class="ctl"><div id="eGeoSeg"></div></div>
      <div id="eGeoBody"></div>
      <p class="note" id="eGeoNote"></p>
    </figure>

    <figure class="span2" id="f-money"><figcaption><h3>The higher spender usually wins House races, by less in close ones</h3><p>The higher spender won ${assoc.all.higher_spender_won} of ${assoc.all.district_cycles} San Diego House races, but only ${assoc.competitive_margin_under_10.higher_spender_won} of the closest ${assoc.competitive_margin_under_10.district_cycles}. Each dot is a November House race between a Democrat and a Republican who both filed with the FEC. Right of center, the Republican spent more; above the line, the Republican won. Money tracks margins, likely because strong candidates and safe seats attract both spending and votes.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="eMoneyFig"></div><div class="note" id="eMoneyLeg" style="display:flex;gap:16px"></div></div><div id="eMoneySide" style="padding-left:28px"></div></div>
      <p class="note" id="eMoneyNote"></p>
    </figure>
  </div>`;

  // ---------- 1. opening book
  {
    const opts = { rank: 'Primary rank', share: 'Own primary share', gap: 'Lead' };
    const text = {
      rank: 'Share of finalists who won, by where they finished in the primary.',
      share: 'Share of finalists who won, by their own share of all primary votes.',
      gap: 'How often the primary leader won, by the leader\'s lead over the other finalist in the primary.',
    };
    const labels = { rank: { '1st': '1st in primary', '2nd': '2nd in primary' }, share: { '<30': 'Under 30%', '30-40': '30 to 40%', '40-50': '40 to 50%', '50+': '50% or more' }, gap: { '0-5': 'Under 5', '5-10': '5 to 10', '10-20': '10 to 20', '20+': '20 or more' } };
    let metric = 'gap', scope = 'all';
    const draw = () => {
      const a = AG[scope], rows = ({ rank: a.by_primary_rank, share: a.by_primary_share, gap: a.leader_by_gap })[metric].filter(r => labels[metric][r.bucket]);
      $('#eBookRead').textContent = text[metric] + (metric === 'gap' ? ' Points of the primary vote.' : '');
      // teal: leaders winning; amber: second-place finishers coming from behind; gray: finalists by own share
      const items = rows.map(r => ({ label: labels[metric][r.bucket], sub: `${r.wins} of ${r.n}`, value: r.win_pct ?? 0, top: r.win_pct == null ? '–' : Math.round(r.wins / r.n * 100) + '%', color: metric === 'share' ? 'var(--ink2)' : r.bucket === '2nd' ? 'var(--no)' : 'var(--yes)',
        html: `<b>${esc(labels[metric][r.bucket])}</b>${r.wins} of ${r.n} won${r.win_pct != null ? ' (' + r.win_pct.toFixed(1) + '%)' : ''}<div class="sub">${scope === 'all' ? 'Partisan and local' : scope === 'partisan' ? 'Partisan races (district and statewide)' : 'Local runoffs'}</div>` }));
      vbars('#eBookFig', items, { height: 330, ref: 50, refLabel: 'even odds' });
      const small = rows.filter(r => r.n < 15);
      $('#eBookNote').textContent = `${a.contests} contests with two November finalists and a complete result (${AG.partisan.contests} partisan races, district and statewide, and ${AG.local.contests} local), ${scope === 'all' ? 'together' : scope === 'partisan' ? 'partisan only' : 'local only'}. Share is of all votes, write-ins included, except in the March 2024 primaries and November 2010 generals, which count named candidates only.${noFirstTxt}` + (small.length ? ` Bars with fewer than 15 contests (${small.map(r => labels[metric][r.bucket] + ': ' + r.n).join(', ')}) are noisy.` : '');
    };
    seg('#eBookMetric', Object.entries(opts).map(([v, label]) => ({ v, label })), metric, v => { metric = v; draw() });
    seg('#eBookScope', [{ v: 'all', label: 'All' }, { v: 'partisan', label: 'Partisan races' }, { v: 'local', label: 'Local' }], scope, v => { scope = v; draw() });
    draw();
    table('#eUpsets', { search: false, limit: 5, rows: upsets.slice(0, 5).map(u => ({ year: u.year, c: contestName({ ...u, partisan: u.kind === 'partisan_top_two' }), who: `${u.winner} (${u.winner_p.toFixed(1)}% in the primary) beat ${u.leader} (${u.leader_p.toFixed(1)}%), ${u.winner_g.toFixed(1)}% in November` })),
      cols: [{ k: 'year', label: 'Year' }, { k: 'c', label: 'Contest' }, { k: 'who', label: 'Comeback' }] });
  }

  // ---------- 2. tablebase
  {
    let scope = 'all'; const K = 15;
    const sh = $('#eTbShare'), ld = $('#eTbLead');
    const x = d3.scaleLinear(), y = d3.scaleLinear();
    const draw = () => {
      const s = +sh.value, l = +ld.value;
      $('#eTbShareV').textContent = s.toFixed(1) + '%'; $('#eTbLeadV').textContent = l.toFixed(1) + ' points';
      const pool = cases.filter(c => scope === 'all' || (scope === 'partisan') === c.partisan);
      pool.forEach(c => { c.d = Math.hypot(c.share - s, c.lead - l) }); // on the case itself, so set.has() below matches the drawn dots
      const near = [...pool].sort((p, q) => p.d - q.d).slice(0, K);
      const won = near.filter(c => c.won).length, dk = near[near.length - 1].d;
      $('#eTbOut').innerHTML = `A leader with <b>${s.toFixed(1)}%</b> and a <b>${l.toFixed(1)}-point</b> lead (the other finalist at about ${(s - l).toFixed(1)}%): in the ${K} closest past cases the leader won <b>${won}</b> (${Math.round(won / K * 100)}%). The farthest of the ${K} is ${dk.toFixed(1)} points away.`;
      $('#eTbLeg').innerHTML = `<span style="color:var(--yes)">Teal</span>: the leader won. <span style="color:var(--no)">Amber</span>: the other finalist came from behind. Gray: other cases. The ellipse holds the ${K} nearest.`;
      const set = new Set(near);
      fig(reset('#eTbFig'), (svg, W, H) => {
        svg.selectAll('*').remove();
        const m = { t: 14, r: 14, b: 38, l: 46 };
        x.domain([10, 80]).range([m.l, W - m.r]); y.domain([0, d3.max(cases, c => c.lead)]).nice().range([H - m.b, m.t]);
        svg.append('g').attr('class', 'grid').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y).attr('y2', y);
        svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 520 ? 5 : 8).tickFormat(d => d + '%').tickSize(0).tickPadding(8));
        svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(0).tickPadding(6));
        svg.append('text').attr('class', 'axlab').attr('x', W - m.r).attr('y', H - 5).attr('text-anchor', 'end').text('Leader\'s share of primary votes');
        svg.append('text').attr('class', 'axlab').attr('x', m.l).attr('y', 9).text('Lead in points');
        svg.append('ellipse').attr('cx', x(s)).attr('cy', y(l)).attr('rx', dk * (x(1) - x(0))).attr('ry', dk * (y(0) - y(1))).attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-dasharray', '4 3');
        svg.append('g').selectAll('circle').data(pool.filter(c => c.share <= 80).sort((p, q) => set.has(p) - set.has(q))).join('circle').attr('cx', c => x(c.share)).attr('cy', c => y(c.lead)).attr('r', c => set.has(c) ? 5 : 3)
          .attr('fill', c => set.has(c) ? (c.won ? 'var(--yes)' : 'var(--no)') : 'var(--axis)').attr('fill-opacity', c => set.has(c) ? 0.9 : 0.7).attr('stroke', 'var(--surface)').attr('stroke-width', 0.8)
          .on('mousemove click', (ev, c) => tip(`<b>${c.year} ${esc(contestName(c))}</b>${esc(c.lname)} ${c.share}% led ${esc(c.rname)} by ${c.lead} points<div class="sub">${c.won ? 'Leader won' : 'Came from behind: ' + esc(c.rname) + ' won'}, ${(c.won ? c.g1 : c.g2)}% in November</div>`, ev)).on('mouseleave', hideTip);
        svg.append('path').attr('d', `M${x(s) - 7},${y(l)}h14M${x(s)},${y(l) - 7}v14`).attr('stroke', 'var(--ink)').attr('stroke-width', 2.2).attr('pointer-events', 'none');
      }, { height: 300 });
      table('#eTbTab', { search: false, limit: K, rows: near.map(c => ({ c: `${c.year} ${contestName(c)}`, sh: c.share, ld: c.lead, d: c.d, res: c.won ? 'Leader won' : 'Came from behind' })),
        cols: [{ k: 'c', label: 'Contest' }, { k: 'sh', label: 'Leader', num: 1, f: v => v.toFixed(1) + '%' }, { k: 'ld', label: 'Lead', num: 1, f: v => v.toFixed(1) }, { k: 'd', label: 'Away', num: 1, f: v => v.toFixed(1) },
          { k: 'res', label: 'November', html: r => `<span class="pill ${r.res === 'Leader won' ? 'n' : 'r'}" style="${r.res === 'Leader won' ? 'background:color-mix(in srgb,var(--yes) 16%,transparent);color:var(--yes)' : 'background:color-mix(in srgb,var(--no) 16%,transparent);color:var(--no)'}">${r.res}</span>` }], sort: { k: 'd', dir: 1 } });
    };
    const run = draw;
    sh.addEventListener('input', run); ld.addEventListener('input', run);
    seg('#eTbScope', [{ v: 'all', label: 'All contests' }, { v: 'partisan', label: 'Partisan races' }, { v: 'local', label: 'Local' }], scope, v => { scope = v; run() });
    run();
  }

  // ---------- 3. lockouts
  {
    const rows = [{ g: `Vote splitting, district contests (${splitD.length})`, rs: splitD }, { g: `Vote splitting, statewide contests (${splitS.length} of ${nState})`, rs: splitS }, { g: `No candidate from the other party on the ballot, district contests (${noOpp.length})`, rs: noOpp }];
    const flat = rows.flatMap(r => [{ hdr: r.g }, ...r.rs.map(c => ({ c }))]);
    const label = c => `${c.year} ${SHORT[c.office] ? SHORT[c.office] + (c.district ? ' ' + c.district : '') : OFFICE[c.office] || c.office}`;
    const col = p => p === 'DEM' ? 'var(--dem)' : p === 'REP' ? 'var(--rep)' : 'var(--muted)';
    const rowH = 42, hdrH = 30, bh = 20; // bar on top, finalists' names under it
    const H = flat.reduce((h, r) => h + (r.hdr ? hdrH : rowH), 8);
    fig('#eLockFig', (svg, W) => {
      svg.selectAll('*').remove();
      const narrow = W < 520, lw = narrow ? 110 : 150, x = d3.scaleLinear().domain([0, 100]).range([lw, W - 4]);
      let yy = 4;
      for (const r of flat) {
        if (r.hdr) { svg.append('text').attr('x', 0).attr('y', yy + 20).style('font-weight', 600).style('fill', 'var(--ink)').style('font-size', '13.5px').text(r.hdr); yy += hdrH; continue }
        const c = r.c, lp = c.lockout_party, so = c.shut_out[0], f = c.finalists;
        const own = Math.max(0, (c.parties[lp]?.share ?? 0) - f[0].share - f[1].share), oth = Math.max(0, 100 - (c.parties[lp]?.share ?? 0) - (so?.share ?? 0));
        const segs = [{ w: f[0].share, fill: col(lp), t: 'f' }, { w: f[1].share, fill: col(lp), t: 'f' }, { w: own, fill: col(lp), op: 0.3 }, { w: so?.share ?? 0, fill: 'var(--surface)', stroke: col(so?.party), t: 'so' }, { w: oth, fill: 'var(--panel)' }];
        const g = svg.append('g').attr('transform', `translate(0,${yy})`);
        g.append('text').attr('class', 'rowlab').attr('x', lw - 8).attr('y', 3 + bh / 2 + 4).attr('text-anchor', 'end').style('font-size', '13px').text(label(c));
        g.append('text').attr('x', lw).attr('y', bh + 17).style('font-size', '12px').style('fill', 'var(--ink2)').attr('pointer-events', 'none').text(f.map(z => `${lastName(z.name)} ${z.share.toFixed(1)}%`).join(' · '));
        let x0 = 0;
        segs.forEach((s, i) => {
          if (s.w > 0.05) {
            const wpx = x(s.w) - x(0);
            g.append('rect').attr('x', x(x0) + 0.5).attr('y', 3).attr('width', Math.max(0, wpx - 1)).attr('height', bh).attr('fill', s.fill).attr('fill-opacity', s.op ?? 1).attr('stroke', s.stroke || 'none').attr('stroke-width', s.stroke ? 1.6 : 0).attr('rx', 2);
            const txt = s.t === 'f' ? (wpx > 36 ? s.w.toFixed(0) + '%' : '') : s.t === 'so' ? (wpx > 74 ? (so.party === 'REP' ? 'R ' : 'D ') + s.w.toFixed(1) + '% (' + so.n + ')' : '') : '';
            if (txt) g.append('text').attr('x', x(x0) + wpx / 2).attr('y', 3 + bh / 2 + 4).attr('text-anchor', 'middle').style('font-size', '12px').style('font-weight', 600).style('fill', s.t === 'so' ? col(so.party) : '#fff').attr('pointer-events', 'none').text(txt);
          }
          x0 += s.w;
        });
        g.append('rect').attr('x', 0).attr('width', W).attr('height', rowH).attr('fill', 'transparent')
          .on('mousemove click', ev => tip(`<b>${c.year} ${esc(OFFICE[c.office])}${c.district ? ' ' + c.district : ''}</b>${f.map(z => `<div class="tr"><i style="background:${col(z.party)}"></i>${esc(z.name)}<span>${z.share.toFixed(1)}%</span></div>`).join('')}`
            + (so ? `<div class="sub">${so.party === 'REP' ? 'Republicans' : 'Democrats'} shut out: ${so.share}% across ${so.n} candidate${so.n === 1 ? '' : 's'}, best ${so.best}%</div>` : `<div class="sub">No candidate from the other major party on the ballot${c.writein_only_other_party?.length ? ' (write-in: ' + c.writein_only_other_party.map(w => `${esc(w.name)} ${w.share}%`).join(', ') + ')' : ''}</div>`) + `<div class="sub">${c.n_cands} candidate${c.n_cands === 1 ? '' : 's'} on the ballot${c.n_writein ? `, ${c.n_writein} write-in${c.n_writein === 1 ? '' : 's'}` : ''}, ${fmt.int(c.votes)} votes</div>`, ev)).on('mouseleave', hideTip);
        yy += rowH;
      }
    }, { height: H });
    $('#eLockLeg').innerHTML = `<span><i style="display:inline-block;width:12px;height:12px;background:var(--dem);border-radius:2px;vertical-align:-1px"></i> Democratic finalist</span><span><i style="display:inline-block;width:12px;height:12px;background:var(--rep);border-radius:2px;vertical-align:-1px"></i> Republican finalist</span><span><i style="display:inline-block;width:12px;height:12px;background:var(--ink2);opacity:.3;border-radius:2px;vertical-align:-1px"></i> same party, other candidates</span><span><i style="display:inline-block;width:12px;height:12px;border:1.6px solid var(--ink2);border-radius:2px;vertical-align:-1px"></i> shut-out party, combined</span>`;
  }

  // ---------- 4. how the rules changed
  {
    let view = 'size';
    const views = { size: 'November field size', out: 'Primaries decided outright', office: 'By office' };
    const draw = () => {
      const f = reset('#eRulesFig'); f.innerHTML = ''; f.style.height = '';
      $('#eRulesStats').innerHTML = '';
      if (view === 'size') {
        $('#eRulesRead').textContent = 'Share of San Diego US House, State Senate and Assembly contests that had exactly two candidates in November.';
        const items = gen.map(d => ({ label: String(d.year), sub: `max ${d.max_candidates}`, value: d.pct_with_exactly_two, color: d.year >= 2012 ? 'var(--ink)' : 'var(--muted)', html: `<b>${d.year}</b>${d.pct_with_exactly_two}% of ${d.contests} contests had exactly two candidates<div class="sub">Average ${d.avg_candidates.toFixed(1)}, most in one race ${d.max_candidates}</div>` }));
        $('#eRulesStats').innerHTML = `<div class="stats"><div><b>${wavg(preGen, 'avg_candidates').toFixed(1)}</b><span>average November candidates, ${preGen[0].year} to ${preGen.at(-1).year}</span></div><div><b>${wavg(postGen, 'avg_candidates').toFixed(1)}</b><span>average, ${postGen[0].year} to ${postGen.at(-1).year}</span></div><div><b>${d3.max(preGen, d => d.max_candidates)} to ${d3.max(postGen, d => d.max_candidates)}</b><span>most candidates in one November race, before and after</span></div></div>`;
        vbars(f, items, { height: 210 });
        const one = postGen.filter(d => d.one_candidate?.length);
        $('#eRulesNote').textContent = `Light bars are before 2012, dark from 2012. Contests are San Diego districts (${d3.min(gen, d => d.contests)} to ${d3.max(gen, d => d.contests)} a year): from 2012 the Secretary of State statement of vote, all certified candidates; before 2012 the Statewide Database precinct files, which leave out write-in candidates. ${one.length ? 'The only November contests with one candidate: ' + one.map(d => d.one_candidate.join(', ') + ' in ' + d.year).join(' and ') + '.' : ''} The data show the change, not the rule behind it.`;
      } else if (view === 'out') {
        $('#eRulesRead').textContent = 'Share of local primary contests in the Registrar files that ended at the primary because the leader held more than half the vote.';
        const ys = PER.flatMap(p => d3.range(p.a, p.b + 1).filter(y => byYear.has(y)));
        const items = ys.map(y => { const v = byYear.get(y), n = v.out + v.run; return { label: String(y), sub: `${v.out} of ${n}`, value: v.out / n * 100, html: `<b>${y}</b>${v.out} of ${n} local primaries decided outright (${(v.out / n * 100).toFixed(1)}%)<div class="sub">${v.run} went to a November runoff</div>` } });
        const bands = PER.map(p => ({ from: ys.indexOf(ys.find(y => y >= p.a)), to: ys.indexOf(ys.filter(y => y <= p.b).at(-1)), value: p.pct, label: fmt.pct(p.pct) }));
        $('#eRulesStats').innerHTML = `<div class="stats">${PER.map(p => `<div><b>${fmt.pct(p.pct)}</b><span>${p.label}: ${p.out} outright, ${p.run} to a runoff</span></div>`).join('')}</div>`;
        vbars(f, items, { height: 210, bands });
        $('#eRulesNote').textContent = `Dashed lines are the average for each period. Regular elections only. Contests are those the Registrar files hold, so coverage varies by year (${d3.min(ys, y => byYear.get(y).out + byYear.get(y).run)} to ${d3.max(ys, y => byYear.get(y).out + byYear.get(y).run)} contests). 1996 (4 contests) and special elections are left out: San Diego's 2013 City Council District 4 and 2013-14 mayor specials (2) and the 2025 Supervisor District 1 special (1); ${E.meta.coverage.local_unresolved} primaries with no majority and no November contest found are not counted.`;
      } else {
        $('#eRulesRead').textContent = 'Of the contested local primaries where the leader held more than half the vote, the share that still went to November.';
        const NAMES = { 'San Diego Unified School District': 'San Diego Unified school board', 'San Diego Community College District': 'San Diego community college board', 'Grossmont-Cuyamaca Community College District': 'Grossmont-Cuyamaca college board', 'City of San Diego|city_council': 'City of San Diego council', 'San Diego County Office of Education': 'County Office of Education board', 'San Diego County|county_legislature': 'County Board of Supervisors', 'San Diego County Superior Court': 'Superior Court judgeships' };
        const rs = E.rules.majority_rule_by_local_jurisdiction.map(r => ({ ...r, total: r.majority_ended_it + r.majority_still_went_to_november })).filter(r => r.total >= 9)
          .map(r => ({ label: NAMES[r.jurisdiction] || NAMES[r.jurisdiction + '|' + r.office] || r.jurisdiction, value: r.majority_still_went_to_november / r.total * 100, went: r.majority_still_went_to_november, total: r.total, color: 'var(--ink2)', title: `${r.majority_still_went_to_november} of ${r.total} primary majorities went on to November` })).sort((a, b) => b.value - a.value);
        f.style.height = 'auto'; f.innerHTML = '<div id="eRulesRows"></div>';
        barRows('#eRulesRows', rs, { max: 100, f: (v, r) => `${r.went} of ${r.total}` });
        $('#eRulesNote').textContent = 'Jurisdictions with at least 9 contested primaries where the leader held more than 50%. Unopposed candidates are left out, since a lone candidate ends the race at the primary anywhere. A bar of 100% means every majority winner still faced a November contest. Derived from the Registrar files; the data do not say why offices differ.';
      }
    };
    seg('#eRulesSeg', Object.entries(views).map(([v, label]) => ({ v, label })), view, v => { view = v; draw() });
    draw();
  }

  // ---------- 6. bellwethers and split tickets
  {
    let view = 'bell', yr = 2024;
    const body = $('#eGeoBody');
    const draw = () => {
      if (view === 'bell') {
        $('#eGeoRead').textContent = 'Share of countywide contests (statewide offices and countywide measures) in which the neighborhood\'s own vote went to the county\'s winner. The 15 best bellwethers.';
        const worst = [...bw.all_units].sort((a, b) => a.match_pct - b.match_pct).slice(0, 2);
        body.innerHTML = '<div class="fig" id="eBell" style="max-width:760px"></div>';
        // dot plot on a zoomed axis: open and filled dot sit together, so each row reads as one dot
        dumbbell('#eBell', bw.top15.map(u => ({ label: nm(u.unit), a: u.match_pct, b: u.match_pct, cb: 'var(--ink2)',
          html: `<b>${esc(nm(u.unit))}</b><div class="tr">Matched the county winner<span>${u.matches} of ${u.contests}</span></div><div class="tr">Share<span>${u.match_pct.toFixed(1)}%</span></div><div class="tr">Average gap<span>${u.mad_pts.toFixed(1)} pts</span></div><div class="sub">Longest streak ${u.longest_streak} contests, ending ${fmt.date(u.longest_streak_ends)}</div>` })),
          { domain: [Math.floor(d3.min(bw.top15, u => u.match_pct)) - 1, 100], xFmt: v => v + '%', val: r => r.a.toFixed(1) + '%', rowH: 24, labelW: 200, narrowLabelW: 130, legend: 'Share of contests matching the county winner' });
        $('#eGeoNote').textContent = `${bw.contests.length} countywide contests, 2004 to 2026 (statewide candidate contests and countywide measures held in the archive; 2002 is dropped because its precinct file is 3.4% short of the canvass, and the November 2004 county fire-service advisory, Prop C, because it was on the ballot in only 643 of 2,235 precincts). A neighborhood matches when its top vote-getter among the county's top two is the county winner. "Gap" is the average distance in margin points. Neighborhoods need ${bw.min_votes_per_contest} votes in a contest and ${bw.min_contests} contests: ${bw.all_units.length} of ${ctx.geo.features.length} neighborhoods with enough votes. The axis starts at ${Math.floor(d3.min(bw.top15, u => u.match_pct)) - 1}%, not zero. Least aligned: ${worst.map(u => `${nm(u.unit)} ${u.matches} of ${u.contests} (${u.match_pct.toFixed(1)}%)`).join(', ')}. Navajo's longest streak was ${top2[0].longest_streak} contests, ending ${fmt.date(top2[0].longest_streak_ends)}.`;
      } else {
        $('#eGeoRead').textContent = 'Average distance between a neighborhood\'s US House margin and its margin at the top of the ticket (president or governor), weighted by votes. A smaller number means fewer split tickets.';
        body.innerHTML = `<div class="cols" style="margin-top:0"><div><div class="fig" id="eSplitLine"></div></div><div><div class="ctl"><div id="eSplitYr"></div></div><div id="eSplitBars"></div></div></div>`;
        const pts = t => sp.filter(s => s.top_of_ticket === t).map(s => ({ x: s.year, y: s.house.mean_idx }));
        lines('#eSplitLine', { height: 300, yDomain: [0, 12], yFmt: d => d, yLabel: 'Points between House and top-of-ticket margin', xTicks: [2016, 2018, 2020, 2022, 2024, 2026], hover: true,
          series: [{ id: 'p', label: 'President', color: 'var(--ink)', emph: true, dots: true, values: pts('president') }, { id: 'g', label: 'Governor', color: 'var(--ink2)', emph: true, dots: true, values: pts('governor') }] });
        const bars = () => {
          const s = sp.find(z => z.year === yr);
          barRows('#eSplitBars', s.house.largest.slice(0, 8).map(u => ({ label: nm(u.unit), sub: `House ${fmt.margin(u.margin_r)}, ${s.top_of_ticket} ${fmt.margin(u.top_margin_r)}`, value: u.index, color: 'var(--ink2)' })), { f: v => v.toFixed(1) + ' pts', max: 25 });
        };
        seg('#eSplitYr', sp.map(s => ({ v: s.year, label: String(s.year) })), yr, v => { yr = +v; bars() });
        bars();
        $('#eGeoNote').textContent = `Neighborhood two-party margin, R minus D, in contests where both parties ran, for neighborhoods with at least 2,000 top-of-ticket two-party votes (${d3.min(sp, s => s.units)} to ${d3.max(sp, s => s.units)} of ${ctx.geo.features.length} neighborhoods with enough votes, by year). Presidential years run from ${spy(2016).toFixed(1)} (2016) to ${spy(2024).toFixed(1)} (2024); governor years from ${spy(2018).toFixed(1)} (2018) to ${spy(2026).toFixed(1)} (2026). The bars on the right show the most split neighborhoods in the chosen year. A gap mixes ticket splitting with district and candidate effects, and the 2026 House pairs use the new districts.`;
      }
    };
    seg('#eGeoSeg', [{ v: 'bell', label: 'Bellwether neighborhoods' }, { v: 'split', label: 'Split tickets' }], view, v => { view = v; draw() });
    draw();
  }

  // ---------- 7. money
  {
    const pts = dc.map(d => ({ x: -d.disb_advantage_dem, y: -d.dem_margin, id: d.cycle + '-' + d.district, label: d.cycle === 2026 ? `CD-${d.district}*` : `CD-${d.district} ${d.cycle}`, color: d.dem_margin > 0 ? 'var(--dem)' : 'var(--rep)',
      html: `<b>CD-${d.district}, ${d.cycle}</b>${esc(d.dem)} (D) ${usd(d.dem_disb)} vs ${esc(d.rep)} (R) ${usd(d.rep_disb)}<div class="sub">${fmt.margin(-d.dem_margin)}; the higher spender ${d.higher_spender_won ? 'won' : 'lost'}${d.cycle === 2026 ? '. FEC data through ' + fmt.date(M.meta.coverage.fec_2026_through) : ''}${d.vote_scope !== 'district total' ? '; votes are the San Diego portion' : '; whole-district vote'}</div>` }));
    const sdPart = dc.filter(d => d.vote_scope !== 'district total');
    const odd = dc.filter(d => !d.higher_spender_won), noted = new Set([...odd.map(d => d.cycle + '-' + d.district), ...dc.filter(d => d.cycle === 2026).map(d => d.cycle + '-' + d.district)]);
    scatter('#eMoneyFig', { pts, height: 400, xLabel: 'Republican spending advantage (%) →', yLabel: '↑ Republican margin (points)', xDomain: [-100, 100], zeroLines: true, fit: true, labels: [...noted], xFmt: d => (d > 0 ? '+' : '') + d, yFmt: d => (d > 0 ? 'R+' : d < 0 ? 'D+' : '') + Math.abs(d) });
    $('#eMoneyLeg').innerHTML = `<span style="color:var(--dem)">Democrat won</span><span style="color:var(--rep)">Republican won</span><span>Dashed line: best fit</span>`;
    const A = assoc.competitive_margin_under_10;
    const drop = M.dropped_no_fec_record?.rows || [], dropWon = drop.filter(d => (d.dem_margin > 0) === !d.no_fec_record.includes('DEM')).length;
    $('#eMoneySide').innerHTML = `<div class="stats"><div><b>${assoc.all.higher_spender_won} of ${assoc.all.district_cycles}</b><span>races won by the higher spender (${assoc.all.higher_spender_won_pct}%)</span></div><div><b>${assoc.all.correlation.toFixed(2)}</b><span>correlation, spending split and margin</span></div><div><b>${A.higher_spender_won} of ${A.district_cycles}</b><span>in races decided by under 10 points; correlation ${A.correlation.toFixed(2)}</span></div></div>
      <p>The three exceptions: ${odd.map(d => { const w = d.dem_margin > 0 ? d.dem : d.rep; return `${d.cycle} CD-${d.district}, where ${lastName(d.dem_disb > d.rep_disb ? d.dem : d.rep)} outspent ${lastName(d.dem_disb > d.rep_disb ? d.rep : d.dem)} ${usd(Math.max(d.dem_disb, d.rep_disb))} to ${usd(Math.min(d.dem_disb, d.rep_disb))} and lost by ${Math.abs(d.dem_margin).toFixed(1)} points` }).join('; ')}.</p>
      ${odd.some(d => d.cycle === 2006 && d.district === 50) ? '<p>The 2006 CD-50 totals cover the whole 2005-2006 cycle, which includes the special election for the same seat that spring, so much of that money was not spent on the November race.</p>' : ''}
      <p>The 2026 races (marked *) use FEC reports only through ${fmt.date(M.meta.coverage.fec_2026_through)}, before the final weeks, and votes for ${sdPart.map(d => 'CD-' + d.district).join(' and ')} are the San Diego portion only.</p>`;
    $('#eMoneyNote').innerHTML = `${assoc.all.district_cycles} November House races in San Diego districts between a Democrat and a Republican who both filed with the FEC, ${d3.min(dc, d => d.cycle)}–${d3.max(dc, d => d.cycle)}. Spending is each candidate's FEC disbursements for the two-year cycle, primary and general together; margin is Republican share minus Democratic share of the vote, plotted with Republican up, and the Republican's spending advantage to the right. Votes are whole-district totals from the Secretary of State, including any part of a district outside the county (so historical CD-49 margins are the whole district), except ${sdPart.map(d => `CD-${d.district} in ${d.cycle}`).join(' and ')}, which are the San Diego portion from the Registrar. Candidates join to FEC records by name, district and cycle. The chart covers races where both nominees have an FEC record; ${drop.length} more Democrat-vs-Republican races are left out because one nominee had none (${drop.map(d => `${d.cycle} CD-${d.district}, ${d.no_fec_record.includes('REP') ? d.rep : d.dem}`).join('; ')}), and in ${dropWon === drop.length ? 'all ' + drop.length : dropWon + ' of ' + drop.length} the nominee with a record won. Third-party candidates under the FEC threshold are missing too. Incumbency and safe seats drive both money and margin, so this does not show that spending causes a margin. The 2026 redistricting, which moves the San Diego County part of CD-48 from ${fmt.margin(cd48('2022-2024 plan'))} to ${fmt.margin(cd48('2026 plan'))} in 2024 presidential vote, is covered in <a href="#y2026">the 2026 page</a>.`;
  }
}
