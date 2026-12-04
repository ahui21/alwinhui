import { esc, fmt, tryLoad } from './lib.js';
import { getter } from './summary.js';

// Methods, sources and checks. Every chapter's meta.notes is printed here, so caveats live in one place as well as beside their charts.
export default async function (el, ctx) {
  const names = { ch_a: 'The map moved', ch_b: 'Who votes', ch_c: 'Ballot measures', ch_d: 'Candidates', ch_e: 'Rules of the game', ch_f: '2026, certified' };
  const metas = {};
  for (const k of Object.keys(names)) { const d = k === 'ch_a' ? ctx.a : await tryLoad(k); if (d?.meta) metas[k] = d.meta }
  const cc = ctx.a.meta.certified_check;
  const years = [1996, 2000, 2004, 2008, 2012, 2016, 2020, 2024];
  // archive path -> the file's public URL (from the archive's manifest.jsonl; each checked with curl -I on Dec 3, 2026)
  const src = p => { const f = p.replace(/^.*\//, ''), u = p.startsWith('states/ca/sov/') ? 'https://elections.cdn.sos.ca.gov/sov/' + p.slice(14) : p.endsWith('199611bull.txt') ? 'https://www.sdvote.com/content/dam/rov/en/archive/199611bull.txt' : null;
    return u ? `<a href="${esc(u)}">${esc(f)}</a>` : esc(f) };
  const certRows = years.map(y => { const c = cc[y + '_cpa']; return c ? `<tr><td>${y}</td><td class="num">${fmt.int(c.certified_dem)}</td><td class="num">${fmt.int(c.certified_rep)}</td><td class="num">${c.dem_diff_pct.toFixed(3).replace("-", "−")}%</td><td class="num">${c.rep_diff_pct.toFixed(3).replace("-", "−")}%</td><td>${src(c.source)}</td></tr>` : '' }).join('');
  const cov = ctx.a.meta.coverage, g = getter(await tryLoad('summary'));
  // Chapter notes are written for the build; at display time drop the build-process remarks and turn identifiers into words.
  // ponytail: a fixed list for today's notes; a new note with a new identifier needs a line here.
  const DROP = [/no title in any source.*: none/, /^County yes\/no of \d+ Registrar measures with precinct rows equal/];
  const WORDS = [
    [/Own adjacency build used \(geo_adjacency\.json not awaited\)\.\s*/, ''],
    [/\s*\(see sorting\.votes_share_in_shared_margin_tracts; 2024 ([\d.]+%)\)/, ' (in 2024, $1 of votes)'],
    [/\s*\(registered_source '\w+'\)/g, ''], [/; registered_source 'registrar'\)/, ')'], [/\s*registered_registrar keeps the Registrar's figure on every row\./, ''],
    [/\s*\(src 'swdb'\)/, ''], [/use src 'rov' where available/, "the Registrar's counts are used where available"],
    [/;? ?(\()?see pulses\.over_100\)?/, ''],
    [/majority_yes means/, "A majority yes means"], [/does NOT say/, 'does not say'], [/threshold_pct is only/, 'The threshold shown is only'],
    [/SUBJECT_RULES in ch_c\.py; /, ''],
    [/ty-council-district-no-2-recall-election:/, 'Poway council recall:'], [/CA-2025-11-04-sd-rov-california-50:/, 'Prop 50:'],
    [/are in `measures`/, 'are listed'], [/`/g, ''],
    [/carry partial_district = true and sd_share_of_district/, "are marked as partial, with San Diego's share of the district"],
    [/\s*\(see ch_d\.md for merges\)/, ''], [/, see ch_d\.md;/, ';'],
    [/shut_out lists a major party \(DEM or REP\) that fielded candidates but has no finalist; would_have_advanced is true when that party's/, "a major party (DEM or REP) is shut out when it fielded candidates but has no finalist; it would have advanced when its"],
    [/in sd_party_shares/, 'in its party shares'], [/; sd_pct_of_district shows/, '; the tables show'],
    [/sets electorate_change, and those pairs/, 'marks a change of electorate, and those pairs'], [/\s*\(listed in meta\.coverage\.electorate_change_pairs and flagged in the tablebase and upsets\)/, ''],
    [/\s*\(votes_alloc\)/, ''], [/\s*\(CONSNUM\)/, ''], [/\s*\(?,? ?vote_mode total\)?/g, ''], [/\(sd-rov\)/, ''], [/have has_geo = false/, 'have no neighborhood shares'],
    [/n_contests undercounts/, 'the contest count undercounts'], [/\bSWDB\b/g, 'Statewide Database'],
  ];
  const plain = t => DROP.some(r => r.test(t)) ? null : WORDS.reduce((s, [r, w]) => s.replace(r, w), t);
  const ex = (await tryLoad('ch_e'))?.meta?.coverage?.electorate_change_pairs?.length;
  el.innerHTML = `
  <div class="kick">Methods and sources</div>
  <h2>Every number starts from the certified count and is checked back against it</h2>
  <div class="methods">
  <p>These pages are built from official results, not polls or estimates. Where a figure is a model (Wins Above Replacement, ratings, ecological flows), the method is stated beside it and below.</p>

  <h3>Sources</h3>
  <ul>
    <li><b>San Diego County Registrar of Voters.</b> Statements of votes cast by precinct for every election 1996–2026, and the November 3, 2026 general election from the Registrar's official results site (precinct file and <a href="https://www.livevoterturnout.com/ENR/sandiegocaenr/25/summary_25.csv">contest summary</a>; official results posted November 30, 2026). <a href="https://www.sdvote.com/content/dam/rov/en/reports/202611.pdf">Registration report</a> of October 31, 2026.</li>
    <li><b><a href="https://statewidedatabase.org/">California Statewide Database</a> (UC Berkeley).</b> Precinct statements of vote and voter registration, 2000–2024, with party, age and surname-based ethnicity counts, and precinct maps.</li>
    <li><b>California Secretary of State.</b> Statements of vote, used as the certified reference for county totals (files linked in the table below).</li>
    <li><b>U.S. Census Bureau.</b> 2020 block and tract boundaries and population (<a href="https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html">TIGER/Line</a>), tract relationship files, American Community Survey 5-year estimates and citizen voting-age population.</li>
    <li><b>SANDAG and the City and County of San Diego.</b> Community plan areas, subregional areas, election precincts for November 2026, council districts.</li>
    <li><b>Algara &amp; Amlani, county election returns 1872–2020</b> (<a href="https://doi.org/10.7910/DVN/DGUMFI">Harvard Dataverse</a>). San Diego County totals for president 1976–1992 and governor 1978–1994, the years before precinct records exist. Where we hold the certified figure (president 1996–2020, governor 1998–2018) the dataset matches it exactly in 12 of 13 elections (2016 president is a pre-certification count); these pages use the certified figure wherever it has one. Every pre-1996 San Diego figure used here (president 1976–1992, governor 1978–1994) was also read from the Secretary of State's Statement of Vote for that year (scans at the Internet Archive for 1976–1988, e.g. <a href="https://archive.org/details/statementofvote1976cali">1976</a>; <a href="https://elections.cdn.sos.ca.gov/sov/1990-general/governor.pdf">1990</a> onward from the Secretary of State) and matches exactly.</li>
    <li><b>Federal Election Commission.</b> <a href="https://www.fec.gov/data/">Candidate receipts</a> and spending for House races.</li>
  </ul>

  <h3>Putting thirty years on one map</h3>
  <p>Precinct lines change at almost every election. To compare years, each precinct's votes are spread over the 2020 census blocks inside it in proportion to their population, then summed into today's 104 neighborhoods (City of San Diego community plan areas, the other 17 cities, and the county's unincorporated community planning areas) and 736 census tracts. Elections without precinct maps go through the Census tract relationship files. Mail-ballot groups without a location are spread over the located precincts of the same area in proportion to each precinct's own vote. The boundaries are today's, so a neighborhood's history describes the place, not necessarily the same people.</p>

  <h3>Fifty years, two depths</h3>
  <p>County totals cover every race for president (1976–2024) and governor (1978–2026). Neighborhood results start where precinct records start: 1996 for president and 1998 for governor. The governor series uses the Registrar's precinct file for 1998, the Statewide Database for 2002–2022 and the Registrar's certified precinct file for 2026; each year's county total equals the certified count. In 1998, 2002 and 2006 roughly a quarter of governor votes were cast in absentee groups with no location (${['1998', '2002', '2006'].map(y => Math.round((1 - (ctx.gov?.meta?.coverage?.[y]?.share_located_direct ?? NaN)) * 100) + '%').join(', ')}); they are spread over the neighborhoods pro rata, which pulls those years' neighborhood margins toward the county's.</p>

  <h3>Checked against the certified totals</h3>
  <p>County totals of the presidential series after placement, against the certified canvass:</p>
  <div class="scroll"><table class="dt"><thead><tr><th>Year</th><th class="num">Certified Dem.</th><th class="num">Certified Rep.</th><th class="num">Dem. diff.</th><th class="num">Rep. diff.</th><th>Reference</th></tr></thead><tbody>${certRows}</tbody></table></div>
  <p class="note">2000: the source tract file is short by 848 Democratic and 881 Republican votes; 361 more are lost in the tract crosswalk. Every other year is within 0.04%. Share of votes that needed pro rata placement: 1996 ${(cov['1996'].nogeo_999_share * 100).toFixed(1)}%, 2004 ${(cov['2004'].nogeo_999_share * 100).toFixed(1)}%, under 1% in all other years.</p>
  <p>The November 2026 precinct file reproduces the Registrar's official contest totals exactly: 55,342,196 votes across 220 contests and 2,994 precincts.</p>

  <h3>Definitions</h3>
  <ul>
    <li><b>Margin</b>: Republican share minus Democratic share of the two-party vote, in points: (Republican votes − Democratic votes) ÷ (Republican votes + Democratic votes) × 100. R+5 means a 5-point Republican lead; D+5 a Democratic lead. Charts put Republican margins up or to the right.</li>
    <li><b>Neighborhood counts</b>: charts show only neighborhoods with enough votes for that measure, so counts vary by chart (the number is in each caption).</li>
    <li><b>Shift</b>: change in margin between two elections. "Relative" shift subtracts the county's own shift over the same span.</li>
    <li><b>Primary leader and runoffs</b>: the Rules of the game section (Candidate Breakdown page) compares each two-finalist primary with its November result. ${ex ? `${ex} school and college board pairs are left out because the electorate changed between rounds (San Diego Unified and San Diego Community College District board seats nominated by trustee sub-district in the primary and elected district-wide in November); one also lacks a matched finalist.` : ''}</li>
    <li><b>Turnout</b>: ballots cast ÷ registered voters × 100: the Secretary of State's close-of-registration count where it exists, otherwise the Registrar's count for that election (2,034,153 for November 2026; the October 31 close-of-registration report shows 2,035,744; both give 62.0%).</li>
    <li><b>Wins Above Replacement</b>: how many races a candidate won that a generic candidate of the same party would have lost, given how the same precincts voted for the top of the ticket. Defined fully on the Candidate Breakdown page.</li>
    <li><b>Measure axis</b>: a principal components analysis of neighborhood yes shares on the ballot measures of ${g('measures.pca_first_year', 2008)}–${g('measures.pca_last_year', 2026)} (earlier precinct files place too few votes directly to include). The first axis is the left-right one the Ballot measures section (Geographical Breakdown page) describes.</li>
    <li><b>Coalition lean</b>: for nonpartisan offices, how closely a winner's neighborhood-by-neighborhood vote tracks the Democratic top-of-ticket vote. It describes a coalition, not anyone's party registration.</li>
  </ul>

  <h3>Caveats by section</h3>
  ${Object.entries(metas).map(([k, m]) => `<details><summary><b>${esc(names[k])}</b> (${(m.notes || []).map(plain).filter(Boolean).length} notes)</summary><ul>${(m.notes || []).map(plain).filter(Boolean).map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>`).join('')}

  <h3>How to cite</h3>
  <p>Alwin Hui, “San Diego elections: fifty years of certified results by neighborhood,” alwinhui.com/elections. Version of December 4, 2026.</p>

  <h3>Changes</h3>
  <ul><li>December 3, 2026: first public version.</li><li>December 3, 2026 (update): every governor's race since 1978 and every presidential race since 1976 at county level; governor results by neighborhood for all eight races since 1998.</li><li>December 4, 2026: moved to alwinhui.com/elections as five pages; the history map now covers every president and governor race since 1976, with an office toggle, play button and shift view.</li></ul>

  <h3>Reproducibility</h3>
  <p>Every chart is generated by a script that ends with assertions: county totals against certified references, coverage thresholds, and recomputation of derived figures. Figures in the text are read from the same data files the charts use.</p>
  </div>`;
}
