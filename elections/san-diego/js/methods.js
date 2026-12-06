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
  const nog = y => cov[y].nogeo_999_share + cov[y].nogeo_other_share; // absentee groups plus precinct ids with no map
  // Chapter notes are written for the build; at display time drop the build-process remarks and turn identifiers into words.
  // ponytail: a fixed list for today's notes; a new note with a new identifier needs a line here.
  const DROP = [/no title in any source.*: none/, /^County yes\/no of \d+ Registrar measures with precinct rows equal/];
  const WORDS = [
    [/Own adjacency build used \(geo_adjacency\.json not awaited\)\.\s*/, ''],
    [/\s*\(see sorting\.votes_share_in_shared_margin_tracts; 2024 ([\d.]+%)\)/, ' (in 2024, $1 of votes)'],
    [/\s*\(registered_source '\w+'\)/g, ''], [/; registered_source 'registrar'\)/, ')'], [/\s*registered_registrar keeps the Registrar's figure on every row\./, ''],
    [/\s*\(src 'swdb'\)/, ''], [/use src 'rov' where available/, "the Registrar's counts are used where available"],
    [/ \(see pulses\.over_100\)/g, ''], [/;? ?see pulses\.over_100/g, ''],
    [/majority_yes means/, "A majority yes means"], [/does NOT say/, 'does not say'], [/threshold_pct is only/, 'The threshold shown is only'],
    [/SUBJECT_RULES in ch_c\.py; /, ''],
    [/ty-council-district-no-2-recall-election:/, 'Poway council recall:'], [/CA-2025-11-04-sd-rov-california-50:/, 'Prop 50:'],
    [/are in `measures`/, 'are listed'], [/`/g, ''],
    [/carry partial_district = true and sd_share_of_district/, "are marked as partial, with San Diego's share of the district"],
    [/\s*\(see ch_d\.md for merges\)/, ''], [/, see ch_d\.md;/, ';'],
    [/shut_out lists a major party \(DEM or REP\) that fielded candidates but has no finalist; would_have_advanced is true when that party's/, "A major party (DEM or REP) is shut out when it fielded candidates but has no finalist; it would have advanced when its"],
    [/in sd_party_shares/, 'in its party shares'], [/; sd_pct_of_district shows/, '; the tables show'],
    [/sets electorate_change, and those pairs/, 'marks a change of electorate, and those pairs'], [/\s*\(listed in meta\.coverage\.electorate_change_pairs and flagged in the tablebase and upsets\)/, ''],
    [/\s*\(votes_alloc\)/, ''], [/\s*\(CONSNUM\)/, ''], [/\s*\(?,? ?vote_mode total\)?/g, ''], [/\(sd-rov\)/, ''], [/have has_geo = false/, 'have no neighborhood shares'],
    [/n_contests undercounts/, 'the contest count undercounts'], [/\bSWDB\b/g, 'Statewide Database'],
    [/ \(sd-rov, pairs/, '; pairs'], [/ \(pulses\.coverage ballots_over_registered\)/, ''],
    [/the ROV file has no yes votes for them \(parse gap\)/, 'the Registrar file as archived has no yes votes for them'],
    [/WAR uses sigma = [\d.]+ points \(SD of/, 'WAR uses a standard deviation of about 4.5 points (the spread of'],
  ];
  const plain = t => DROP.some(r => r.test(t)) ? null : WORDS.reduce((s, [r, w]) => s.replace(r, w), t);
  const ex = (await tryLoad('ch_e'))?.meta?.coverage?.electorate_change_pairs?.length;
  el.innerHTML = `
  <div class="kick">Methods and sources</div>
  <h2>Every number starts from the certified count and is checked back against it</h2>
  <div class="methods">
  <p>Vote counts come from official certified results, not polls. Neighborhood and tract figures are estimates, made by splitting precinct counts by 2020 block population, and demographics are American Community Survey 5-year estimates. Where a figure is a model (Wins Above Replacement, ratings, ecological flows), the method is stated both beside it and below.</p>

  <h3>Sources</h3>
  <ul>
    <li><b>San Diego County Registrar of Voters.</b> Statements of votes cast by precinct, 1996–2026, and the November 3, 2026 general election from the Registrar's official results site (precinct file and <a href="https://www.livevoterturnout.com/ENR/sandiegocaenr/25/summary_25.csv">contest summary</a>; official results posted November 30, 2026). <a href="https://www.sdvote.com/content/dam/rov/en/reports/202611.pdf">Registration report</a> of October 31, 2026.</li>
    <li><b><a href="https://statewidedatabase.org/">California Statewide Database</a> (UC Berkeley).</b> Precinct statements of vote and voter registration, 1996–2024, with party, age and surname-based ethnicity counts, and precinct maps.</li>
    <li><b>California Secretary of State.</b> Statements of vote, used as the certified reference for county totals (files linked in the table below; for 1996 and 1998 the reference is the Registrar's final bulletin, because the Secretary of State's volumes for those years are scans). The Supplement to the Statement of Vote gives the official totals for each city and the unincorporated area, used to fit the neighborhoods of every election it covers (president 1996–2024, governor 1998–2022).</li>
    <li><b>U.S. Census Bureau.</b> 2020 block and tract boundaries and population (<a href="https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html">TIGER/Line</a>), tract relationship files, American Community Survey 5-year estimates and citizen voting-age population.</li>
    <li><b>SANDAG and the City and County of San Diego.</b> Community plan areas, subregional areas, election precincts for November 2026, council districts.</li>
    <li><b>Algara &amp; Amlani, county election returns 1872–2020</b> (<a href="https://doi.org/10.7910/DVN/DGUMFI">Harvard Dataverse</a>). San Diego County totals for president 1976–1992 and governor 1978–1994, the years before the neighborhood series starts. Where we hold the certified figure (president 1996–2020, governor 1998–2018) the dataset matches it exactly in 12 of 13 elections (for president 2016 it is 11,588 Democratic and 6,695 Republican votes below the certified count); these pages use the certified figure wherever it has one. Every pre-1996 San Diego figure used here (president 1976–1992, governor 1978–1994) was also read from the Secretary of State's Statement of Vote for that year (scans at the Internet Archive for 1976–1988, e.g. <a href="https://archive.org/details/statementofvote1976cali">1976</a>; <a href="https://elections.cdn.sos.ca.gov/sov/1990-general/governor.pdf">1990</a> onward from the Secretary of State) and matches exactly.</li>
    <li><b>Federal Election Commission.</b> <a href="https://www.fec.gov/data/">Candidate receipts</a> and spending for House races.</li>
  </ul>

  <h3>Putting thirty years on one map</h3>
  <p>Precinct lines change at almost every election. To compare years, each precinct's votes are spread over the 2020 census blocks inside it in proportion to their population, then summed into today's 104 neighborhoods (City of San Diego community plan areas, the other 17 cities, and the county's unincorporated community planning areas) and 736 populated census tracts; in a given year a few of them have no votes. Elections without precinct maps go through the Census tract relationship files. Absentee and mail-ballot groups without a location are spread over located precincts in proportion to their votes. They held 25% of the presidential vote in 1996 and 31% in 2004, and 22% to 28% of the governor vote in 1998, 2002 and 2006; from 2008 on, about 1% or less. (The 2000 presidential file arrives already spread over census tracts.) Every neighborhood (and, for president, every tract) is then scaled, party by party, to the Secretary of State's official totals for its city, for every election the Secretary of State has published by city (president 1996–2024, governor 1998–2022): each city, the City of San Diego as a whole and the unincorporated area match the official count exactly. Inside the City of San Diego and the unincorporated area, differences between neighborhoods in 1996–2006 are still understated. However, the Secretary of State has not yet published its 2026 city breakdown. Each city other than San Diego is therefore set to the Registrar's 2026 governor votes in the precincts and mail-ballot groups of its own citywide contest, so those 17 cities match the Registrar's count exactly; the City of San Diego and the unincorporated area together take the rest of the certified county total, and their split, and the neighborhoods inside them, rest on precinct placement alone. The boundaries are today's, so a neighborhood's history describes the place, not necessarily the same people.</p>

  <h3>Fifty years, two depths</h3>
  <p>County totals cover every race for president (1976–2024) and governor (1978–2026). Neighborhood results start in 1996 for president and 1998 for governor. The archive also holds Statewide Database precinct files for 1992 and 1994, but they are built on 1990 census geography and are not placed here, so earlier races are county totals only. The governor series uses the Registrar's precinct file for 1998, the Statewide Database for 2002–2022 and the Registrar's certified precinct file for 2026; each year's county total equals the certified count. In 1998, 2002 and 2006 roughly a quarter of governor votes were cast in absentee groups with no location (${['1998', '2002', '2006'].map(y => Math.round((1 - (ctx.gov?.meta?.coverage?.[y]?.share_located_direct ?? NaN)) * 100) + '%').join(', ')}); like every year through 2022, they are fitted to the official city totals as described above.</p>

  <h3>Checked against the certified totals</h3>
  <p>The table compares the county totals of the presidential series, after placement, with the certified canvass:</p>
  <div class="scroll"><table class="dt"><thead><tr><th>Year</th><th class="num">Certified Dem.</th><th class="num">Certified Rep.</th><th class="num">Dem. diff.</th><th class="num">Rep. diff.</th><th>Reference</th></tr></thead><tbody>${certRows}</tbody></table></div>
  <p class="note">2000: the source tract file is short 586 Democratic and 782 Republican votes, and the tract crosswalk loses 262 Democratic and 99 Republican more (848 and 881 in all). Every other year is within 0.04%. The fit to official city totals then brings every year to the certified count exactly. Share of votes with no location, spread pro rata: ${['1996', '2004', '2008'].map(y => `${y} ${(nog(y) * 100).toFixed(1)}%`).join(', ')}, under ${Math.ceil(d3.max(years.filter(y => ![1996, 2004, 2008].includes(y)), y => nog(y)) * 1000) / 10}% in the other years.</p>
  <p>The November 2026 precinct file reproduces the Registrar's official contest totals exactly: 55,342,196 votes across 220 contests and 2,994 precincts.</p>

  <h3>Definitions</h3>
  <ul>
    <li><b>Margin</b>: Republican share minus Democratic share of the two-party vote, in points: (Republican votes − Democratic votes) ÷ (Republican votes + Democratic votes) × 100. R+5 means a 5-point Republican lead; D+5 a Democratic lead. Charts put Republican margins up or to the right.</li>
    <li><b>Neighborhood counts</b>: charts show only neighborhoods with enough votes for that measure, so counts vary by chart (the number is in each caption).</li>
    <li><b>Shift</b>: change in margin between two elections. "Relative" shift subtracts the county's own shift over the same span.</li>
    <li><b>Primary leader and runoffs</b>: the Rules of the game section (Candidate Breakdown page) compares each two-finalist primary with its November result. ${ex ? `${ex} school and college board pairs are left out because the electorate changed between rounds (San Diego Unified and San Diego Community College District board seats nominated by trustee sub-district in the primary and elected district-wide in November); one also lacks a matched finalist.` : ''}</li>
    <li><b>Turnout</b>: ballots cast ÷ registered voters × 100: the Secretary of State's close-of-registration count where it exists, otherwise the Registrar's count for that election (2,034,153 for November 2026; the October 31 close-of-registration report shows 2,035,744; both give 62.0%).</li>
    <li><b>Wins Above Replacement</b>: for each race, 1 if the candidate won the seat (0 if not), minus the chance that a generic candidate of the same party would have won it, given that party's top-of-ticket share in the same San Diego precincts (a normal curve with a standard deviation of about 4.5 points). It is fractional, can be negative and adds up across races. Defined fully on the Candidate Breakdown page.</li>
    <li><b>Measure axis</b>: a principal components analysis of neighborhood yes shares on the ballot measures of ${g('measures.pca_first_year', 2008)}–${g('measures.pca_last_year', 2026)} (earlier precinct files place too few votes directly to include). The first axis is the left-right one the Ballot measures section (Geographical Breakdown page) describes.</li>
    <li><b>Coalition lean</b>: for nonpartisan offices, the correlation across census tracts between a winner's share of the vote and the Democratic share for president or governor at the nearest November general. Positive means the winner's vote follows the Democratic map: +1 means it rose exactly where the Democratic top-of-ticket vote rose, and −1 means it rose where the Republican vote rose. The district briefings use the same sign. It describes a coalition, not anyone's party registration.</li>
  </ul>

  <h3>Caveats by section</h3>
  ${Object.entries(metas).map(([k, m]) => `<details><summary><b>${esc(names[k])}</b> (${(m.notes || []).map(plain).filter(Boolean).length} notes)</summary><ul>${(m.notes || []).map(plain).filter(Boolean).map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>`).join('')}

  <h3>How to cite</h3>
  <p>Alwin Hui, “San Diego elections, 1976–2026: certified results by neighborhood,” alwinhui.com/elections. Version of December 5, 2026.</p>

  <h3>Changes</h3>
  <ul><li>December 3, 2026: first public version.</li><li>December 3, 2026 (update): every governor's race since 1978 and every presidential race since 1976 at county level; governor results by neighborhood for all eight races since 1998.</li><li>December 4, 2026: moved to alwinhui.com/elections as five pages; the history map now covers every president and governor race since 1976, with an office toggle, play button and shift view.</li><li>December 5, 2026: neighborhood results fitted to the Secretary of State's official city totals for every election it has published by city (president 1996–2024, governor 1998–2022). Before, absentee votes with no location were spread over their assembly district or, where that was unknown, the whole county (president), or over the whole county (governor), which put some cities up to 12 points off in 1996–2006 (National City, 2002 governor: D+22.5 against the official D+34.7); from 2008 cities were within about a point; the history map's count of places carried leaves out places with no votes and counts places within 0.05 points (shown as Even) for neither side.</li><li>December 5, 2026 (update): local race shares now include write-in votes, taken from the Registrar's results bulletins where the precinct files leave them out (every election except November 2010 and March 2024, whose bulletins are not in the archive as text); coalition lean is now shown Democratic-positive, the same sign as the district briefings; the bellwether contests no longer include the November 2004 county fire-service advisory (Prop C), which was on the ballot in only 643 of 2,235 precincts.</li></ul>

  <h3>Reproducibility</h3>
  <p>Every chart is generated by a script that ends with assertions, which cover county totals against certified references, coverage thresholds, and the recomputation of derived figures. Figures in chart captions are read from the same data files the charts use; the few figures typed into this page's text were checked against the same sources.</p>
  </div>`;
}
