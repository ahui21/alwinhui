import { esc, fmt, tryLoad } from './lib.js';
import { getter, PHRASE, gapBound } from './summary.js';

// What the record implies for the next campaigns. Numbers only from data/summary.json (nothing renders without it); every item
// links to the figure that carries the evidence. The data are neighborhood and district totals, so the advice is about
// places and electorates, never about how any individual voted.
export default async function (el) {
  const [S, money] = await Promise.all([tryLoad('summary'), tryLoad('ch_e_money')]);
  if (!S) { el.innerHTML = ''; return }
  const fec26 = money?.meta?.coverage?.fec_2026_through;
  const g = getter(S), cyc = money?.by_cycle?.map(c => c.cycle), yrs = cyc?.length ? `, ${cyc[0]}–${cyc[cyc.length - 1]},` : '';
  const cap = t => t[0].toUpperCase() + t.slice(1);
  const sb = g('south_bay_top7'), lt = g('late'), rt = g('rep_turnout_rate_higher'), ms = g('measures'), op = g('opening'), lk = g('lockouts'), mo = g('money');
  const gb = gapBound(g('rms_gap'));
  // [heading, text, [[figure id, link text], ...]]
  const items = [
    ['The South Bay swings both ways; pick the baseline that matches the race', `Among the ${sb.of} neighborhoods with at least ${fmt.int(sb.min_votes ?? 1000)} two-party votes in both 2016 and 2024, the seven largest moves toward Republicans from 2016 to 2024, ${Math.round(Math.abs(sb.min))} to ${Math.round(Math.abs(sb.max))} points, were in the South Bay, southeastern San Diego and City Heights. ${PHRASE.southBay}`,
      [['f-swing', 'Change in margin by neighborhood'], ['f-southbay', 'District lean, 2024 president against 2026 governor']]],
    ['Wait for the late count', `${fmt.pct(lt.share_pct)} of 2026 ballots were counted after the Registrar's semi-official count, and the late ballots moved toward the Democrat in ${lt.units_toward_d} of the ${lt.units_n} neighborhoods with at least 2,000 two-party votes; a few moved by under a point either way, so the exact count depends on how precincts are placed. However, not every 2026 race moved the same way, and this is one election's count, so a close race on the semi-official numbers was not settled.`,
      [['f-late', 'The late count by neighborhood']]],
    ['Plan for the electorate, not the registration rolls', `Republican registrants turned out at a higher rate than Democrats in ${rt.n === rt.of ? 'every general election' : rt.n + ' of ' + rt.of + ' general elections'} from ${rt.first ?? 2002} to ${rt.last ?? 2024}, so the Democratic lead over Republicans is smaller among the people who vote than on the rolls. Turnout is higher in census tracts with larger shares of college graduates and lower in tracts with larger Hispanic shares.`,
      [['f-tracts', 'Turnout by census tract']]],
    ['In partisan races the baseline sets the range', `Democratic legislative and House candidates have typically run within ${gb.lim} points of two-party share of their party's top of the ticket in every election since 2018, and the higher spender won ${mo.won} of ${mo.n} House races${yrs} but only ${mo.close_won} of the ${mo.close_n} close ones${fec26 ? ` (2026 spending from FEC reports through ${fmt.date(fec26)}; 2026 votes for CD-48 and CD-49 are the San Diego County portion only)` : ''}. ${cap(PHRASE.ticket)}`,
      [['f-gap', 'Candidates against their ticket, by year'], ['f-money', 'Money and the result']]],
    ['Measures cross party lines in some places', `One left-right axis explains ${fmt.pct0(ms.pc1_pct)} of how neighborhoods vote on measures, but not everywhere: ${PHRASE.measures}`,
      [['f-upwell', 'Measures against candidates']]],
    ['Count the primary field before filing', `A party lost both November slots in a San Diego district ${lk.district} times since 2012 while holding more combined primary votes than the second finalist. A primary lead decides most races, but leads under 5 points held only ${op.close_wins} of ${op.close_n} times.`,
      [['f-lockout', 'Lockouts'], ['f-lookup', 'Runoff look-up']]],
  ];
  el.innerHTML = `<div class="kick">For the next campaigns</div>
  <h2>Start from the right baseline, wait for the late count, and count the primary field</h2>
  <div class="lede"><p>This is what the certified record implies for anyone planning a 2028 race in San Diego County, and each point links to the figure it rests on.</p>
  <p>The results are neighborhood and district totals. They describe places and electorates, not how any one voter decided.</p></div>
  <div class="cards" style="margin-top:26px">${items.map(([h, t, links]) => `<div class="card"><h4>${esc(h)}</h4><p style="font-size:15px;margin:6px 0 8px">${esc(t)}</p>${links.map(([id, l]) => `<a class="go" href="#${id}">${esc(l)} →</a>`).join('<br>')}</div>`).join('')}</div>`;
}
