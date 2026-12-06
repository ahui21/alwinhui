import { $, esc, fmt, load, sentence, METRO, marginColor, leanColor, divLegend, seqLegend, seqColor, choropleth, barRows, scatter, table, seg, fig, tip, hideTip, titleCase } from './lib.js';

const TEAL = '#00806a';
// yes/no colours (never party blue/red): amber = no led, teal = yes led, light grey at 50%
const yesDiv = d3.interpolateRgbBasis(['#b25d00', '#e8b97d', '#ececec', '#7fcfbd', '#00806a']);
// measure-to-measure correlation is neither yes/no nor party: one slate hue for strength |r|; the sign is a glyph in the cell
const MAG = ['#f1f3f5', '#2f3e4e'];
const magColor = r => r == null ? 'var(--nodata)' : seqColor(Math.abs(r), ...MAG);
// the four groups are slices of one continuum, so they share one light-to-dark ramp in axis-1 order
const CLUSTER_COL = ['light-dark(#aab3be,#3e4752)', 'light-dark(#7b8796,#66717e)', 'light-dark(#4f5c6c,#98a3b0)', 'light-dark(#232e3b,#d3d9e0)'];
const dv = (v, cap) => v == null ? 'var(--nodata)' : yesDiv(0.5 + Math.max(-1, Math.min(1, (v - 50) / cap)) / 2);
const sgn = v => d3.format('+.2f')(v).replace('-', '−');
const numOf = m => String(m.number || m.title.match(/\b(?:Meas(?:ure)?|Prop)[\s\-–]+([A-Z0-9]{1,3})\b/i)?.[1] || m.id.match(/-([a-z0-9]{1,2})$/)?.[1] || '').toUpperCase();
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
let dupName = new Set(); // "2010 County A" names two measures (Jun and Nov): those get the month
const shortName0 = m => m.level === 'state' ? `${m.date.slice(0, 4)} Prop ${m.number}` : `${m.date.slice(0, 4)} County ${numOf(m)}`.trim();
const shortName = m => (dupName.has(shortName0(m)) ? MON[+m.date.slice(5, 7) - 1] + ' ' : '') + shortName0(m);
const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// "City Encinitas Measure L – Cannabis Business Tax" (a jurisdiction field that swallowed the title) -> "City Encinitas"
// Recall rows carry the question in the jurisdiction field ("Rainbow Municipal Water District Division #3 Shall ..."): cut it.
export const place = m => m.jurisdiction.replace(/ Of /g, ' of ').replace(/\s+(Prop|Meas(ure)?)\b.*$/i, '').replace(/\s*(\bDiv(ision)?\.?\s.*)?\bShall\b.*$/i, '').replace(/^City (?!of\b)/, 'City of ').replace(/^(?:Increase|Shall|Adopt)\b.*?\b((?:(?!(?:Members|Board|Seats)\b)[A-Z][\w-]*\s)+(?:Hospital|Water|Fire Protection|School) District)\b.*$/, '$1').replace(/ School Board Member$/, ' District').trim();
// Registrar abbreviations, spelled out for display (applied after sentence case; ordered, specific before general)
const ABBR = [[/\bCo\.? of S\.D\./gi, 'County of San Diego'], [/\b(S\.D\.|SD) Co(unty)?\.?(?=\s|$)/gi, 'San Diego County'], [/\bTrans\. Comm\./gi, 'Transportation Commission'],
  [/\bCh\.(?=\s)/gi, 'Charter'], [/\b(Amdmt|Amd)\.|\bAm\.(?=\s*-)/gi, 'Amendment'], [/\bEm\. Domain/gi, 'Eminent Domain'], [/\bTerm Serv\./gi, 'Term of Service'],
  [/\bReg\.(?=\s+Med)/gi, 'Regulate'], [/\bReg\.(?=\s)/gi, 'Regional'], [/\bMed\.(?=\s)|\bMed(?= Marijuana)/gi, 'Medical'], [/\bBus\.(?=\s|$)/gi, 'Business'],
  [/\bComm?\.?\s+Col(l\.|lege|\.)?(?=\s|$)/gi, 'Community College'], [/\bSchl?\.?(?=[\s,]|$)/gi, 'School'], [/\bDist\.?(?=\s|$)/gi, 'District'], [/\bElem\.?(?=\s)|\bElementry\b/gi, 'Elementary'],
  [/\bUn(?=\s+(High|School|Hs|Elementary)\b)/gi, 'Union'], [/\bHs\b/g, 'High School'], [/\bCc District/g, 'Community College District'], [/\bSD(?= (Union|High|Unified)\b)/g, 'San Diego'],
  [/\bRan(?= Santa Fe)/g, 'Rancho'], [/\bLib\.\//g, 'Library/'], [/\bPub\b/g, 'Public'], [/\bAuth\b/gi, 'Authority'], [/\bAirpt\b/gi, 'Airport'], [/\bImp\.?(?=\s|$)/gi, 'Improvement'], [/\bFac\b/gi, 'Facilities'],
  [/\bSpe\./gi, 'Special'], [/\bOrd\./gi, 'Ordinance'], [/\bRef\./gi, 'Referendum'], [/\bGolf Est\./gi, 'Golf Estates'], [/\bEst\./gi, 'Establish'], [/\bYr\.?(?=\s)/gi, 'Year'],
  [/\bTrms\b/gi, 'Terms'], [/\bElects\./gi, 'Elections'], [/\bAtty\b/gi, 'Attorney'], [/\bPref\./gi, 'Preference'], [/\bDep\./gi, 'Deputy'], [/\bQualif\./gi, 'Qualifications'],
  [/\bReq\. on\b/gi, 'Required on'], [/\bReq\.(?=\s)/gi, 'Requiring'], [/\bRe\.(?=\s)/gi, 'Regarding'], [/\bRev(?= Police)/gi, 'Review of'], [/\bPract\./gi, 'Practices'], [/\bRev\. Fr\./gi, 'Revenue from'], [/\bPk\./gi, 'Park'],
  [/\bServ\b\.?/gi, 'Services'], [/\bBd\.|\bBd\b(?= Members)/gi, 'Board'], [/\bMt\./gi, 'Mount'], [/\bMtn\b/gi, 'Mountain'], [/\bSpgs\b/gi, 'Springs'], [/\bWtr\b/gi, 'Water'], [/\bSys\./gi, 'System'],
  [/\bMwd\b/g, 'Municipal Water District'], [/\bCons\./gi, 'Consolidated'], [/\bGovt\./gi, 'Government'], [/\bAppt\./gi, 'Appointment'], [/\bAudit Com\b/gi, 'Audit Committee'],
  [/\bComp\./gi, 'Compensation'], [/\bDisc\./gi, 'Disclosure'], [/\bRep\. Uninc\./gi, 'Representation of Unincorporated'], [/\bUninc\./gi, 'Unincorporated'], [/\bOblig\./gi, 'Obligation'],
  [/\bTemp\./gi, 'Temporary'], [/\bElec\b/gi, 'Electric'], [/\bCsd\b\.?/gi, 'Community Services District'], [/\bDiv\./gi, 'Division'], [/\$(\d[\d.,]*)\s*M\.(?=\s|$)/g, '$$$1 million']];
const expand = t => ABBR.reduce((s, [re, to]) => s.replace(re, to), t);
// display place: a jurisdiction field that swallowed the title is cut back to the body that holds the vote
const placeName = m => expand(place(m).replace(/^Co of S\.D\..*$|^County$/i, 'County of San Diego').replace(/\bCsd\b.*$/i, 'CSD'));
// recall questions: keep the person's name capitalized ("Shall ROBERT GLICK be recalled" -> "Shall Robert Glick be recalled")
const recallName = t => t.replace(/\b([Ss]hall\s+)([A-Z][A-Z.'’ -]+?)(\s+[Bb]e\s+[Rr]ecalled)/g, (x, a, nm, b) => a + titleCase(nm) + b);
// Display title without the letter, jurisdiction or vote threshold: "MEAS N - CITY OF SAN DIEGO Non-Medical Cannabis Bus. Tax" ->
// "Non-Medical Cannabis Bus. Tax"; "Measure S, City Of Oceanside" -> "Measure S". Works for any measure row, Prop 50 included.
export function measureName(m) {
  const num = m.number || numOf(m), word = m.level === 'state' ? 'Prop' : 'Measure', pl = place(m);
  const clean = strip => {
    let t = String(m.title ?? '');
    // "City Encinitas - Measure L – Cannabis Business Tax", "SD City - Measure C - ...": the place before the letter goes with it
    if (num && m.level !== 'state') t = t.replace(new RegExp('^.{0,60}?\\bmeas(ure)?\\.?\\s*' + reEsc(num) + '\\s*[-–]\\s*', 'i'), '');
    for (const j of new Set(strip)) if (j && j.length > 3) t = t.replace(new RegExp('(?<!of the )' + reEsc(j), 'ig'), ' ');
    t = recallName(t).replace(/\(\s*req\b[^)]*\)?/ig, ' ').replace(/[-–\s]*\breq\.?\s*(\d+%|2\/3)/ig, ' ').replace(/\b(\d+%|2\/3|majority)[- ]+required[- ]to[- ]pass\b/ig, ' ');
    if (num) t = t.replace(new RegExp('\\b(prop(osition)?|meas(ure)?)\\.?[\\s\\-–]*' + reEsc(num) + '\\b', 'ig'), ' ').replace(new RegExp('^\\s*' + reEsc(num) + '\\s+'), ' ');
    return t.replace(/^\s*(prop(osition)?|meas(ure)?)\s+[A-Z0-9]{1,3}\b/i, ' ').replace(/\b(\w*[a-z]\w*)'S\b/g, "$1's").replace(/\s+/g, ' ').replace(/(\s*[-–,:;]\s*){2,}/g, ' - ').replace(/^[\s\-–,:.;]+|[\s\-–,:;]+$/g, '');
  };
  // a jurisdiction field that holds the whole title would strip it all: then strip only the place
  // state props: the jurisdiction is 'California', which is also part of titles ("under California but not federal law"): strip nothing
  // jurisdiction_raw: the Registrar's own short form ("Cv City", "Csa 112-Campo"), which is what the title repeats
  const raw = m.jurisdiction_raw ? [m.jurisdiction_raw, place({ jurisdiction: m.jurisdiction_raw })] : [];
  let t = m.level === 'state' ? clean([]) : clean([...raw, m.jurisdiction, pl, /county/i.test(m.jurisdiction) ? 'County of San Diego' : '']) || clean([...raw.slice(1), pl]);
  // Title Case Titles ("Funding For School And Health Care") get the small words lower case, like the other propositions
  t = t.replace(/(?<=\S\s)(For|And|Of|On|To|The|In|An|Or|By|From|With|That|At)\b(?=\s)/g, w => w.toLowerCase());
  return t ? expand(sentence(t, [pl, pl.replace(/^City of | (Union |Unified |Elementary |High )?(School|Water|Fire Protection) District$/g, ''), pl.replace(/\s+(Union|Unified|Elementary|High|School)\b.*$/, '')])) : num ? `${word} ${num}` : expand(sentence(recallName(m.title)));
}
const lbl = m => m.level === 'state' ? `Prop ${m.number}` : numOf(m) ? `${placeName(m)} Measure ${numOf(m)}` : placeName(m) ? `${placeName(m)} ${/recall/i.test(m.title) ? 'recall' : 'question'}` : /recall/i.test(m.title) ? 'Recall' : 'Question';
// level as shown: a "city" row whose place is not a city (Tri-City Healthcare) is a special district
const lev = m => m.level === 'city' && /Tri-City|\bDistrict\b/.test(place(m)) ? 'special district' : m.level;
const cap1 = s => s.length > 70 ? s.slice(0, 68) + '…' : s;

export default async function (el, ctx) {
  const [C, U, H, K, UP] = await Promise.all([load('ch_c'), load('ch_c_units'), load('ch_c_harmony'), load('ch_c_constellations'), load('ch_c_upwelling')]);
  const L = u => titleCase(ctx.label(u));
  const M = C.measures, byId = new Map(M.map(m => [m.id, m]));
  // display names go in their own field, computed from the raw title, so the shared data cache is never rewritten
  const name = id => byId.get(id)?.name ?? '';
  for (const m of M) { m.name = measureName(m); m.untitled = /^(Measure|Prop) [A-Z0-9]{1,3}$/.test(m.name) }
  const cwNames = d3.rollup(M.filter(m => m.countywide), v => new Set(v.map(m => m.date)).size, shortName0);
  dupName = new Set([...cwNames].filter(([, n]) => n > 1).map(([k]) => k));
  const untitled = M.filter(m => m.untitled), untitledYears = [...new Set(untitled.map(m => m.year))].sort();
  // the PCA and harmony measures: their years come from the data
  const pcaYears = d3.extent(Object.keys(H.r_pres_all), id => byId.get(id)?.year);
  for (const m of H.measures) m.name = name(m.id) || sentence(m.title);
  const pc1 = K.variance_explained[0], pc2 = K.variance_explained[1], rM = K.corr_pc_margin2024.PC1;
  const rAll = Object.values(H.r_pres_all), nAll = rAll.length, nStrong = rAll.filter(o => Math.abs(o.r) >= 0.8).length;
  const nUnits = H.n_units, fit = UP.fit, NU = ctx.geo.features.length;
  const hm = H.measures, hmId = new Map(hm.map((m, i) => [m.id, i]));
  const cut = hm.filter(m => m.unit_sd >= 5 && Math.abs(m.r_pres) < 0.5).sort((a, b) => Math.abs(a.r_pres) - Math.abs(b.r_pres));
  const nGeo = M.filter(m => U.measures[m.id]).length;
  // strong measures where every neighborhood (100+ votes) was on one side of 50%: correlated, but not split
  const nSame = Object.entries(H.r_pres_all).filter(([id, o]) => { const y = Math.abs(o.r) >= 0.8 && U.measures[id]?.y.filter(v => v != null); return y?.length && (y.every(v => v > 50) || y.every(v => v < 50)) }).length;
  const cutLand = cut.filter(m => m.subject === 'housing & land use').length;
  const selN = H.meta.notes.join(' ').match(/(\d+) general-election measures.*?plus (\d+) measures/);
  // countywide measures in the PCA years that the located-share rule leaves out (Feb 2008 and May 2009 props)
  const locPct = H.meta.notes.join(' ').match(/located share >= (\d+)%/)?.[1] ?? '98';
  const cwOut = M.filter(m => m.countywide && m.has_geo && m.year >= pcaYears[0] && !H.r_pres_all[m.id]);
  const cwOutTxt = d3.groups(cwOut, m => m.date).map(([d, v]) => `${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)} ${v.every(m => m.level === 'state') ? 'Props' : 'measures'} ${v.map(numOf).join(', ')}`).join(' and ');
  // recall questions on local officials are ballot questions in the Registrar files and are counted (the 2021 governor recall is not)
  const nRecall = M.filter(m => m.level !== 'state' && /recall/i.test(m.title)).length;

  // upwelling rows
  const uc = UP.unit_cols, up = UP.units.map(r => Object.fromEntries(uc.map((c, i) => [c, r[i]]))).filter(u => u.residual != null && u.two_party_2024 >= 500);
  const upBy = new Map(up.map(u => [u.unit, u]));
  const upSorted = up.filter(u => u.two_party_2024 >= 5000).sort((a, b) => b.residual - a.residual);
  const within = up.filter(u => Math.abs(u.residual) <= fit.resid_sd).length;
  const sbNames = ['San Ysidro', 'Otay Mesa', 'National City', 'Imperial Beach'];
  const top = upSorted[0], bot = upSorted[upSorted.length - 1], inland = upSorted.slice(-3).reverse().map(u => L(u.unit).replace(/^City of San Diego: /, ''));

  // constellations rows
  const kc = K.unit_cols, ku = K.units.map(r => Object.fromEntries(kc.map((c, i) => [c, r[i]]))), kuBy = new Map(ku.map(u => [u.unit, u]));
  const clusters = [...K.clusters].sort((a, b) => a.mean_pc1 - b.mean_pc1);
  // named by place on the measure axis, not by presidential vote (Poway is in the right-end group but voted D+5 for president in 2024)
  const CNAME = ['Left end of the axis', 'Left of center', 'Right of center', 'Right end of the axis'];
  const cInfo = new Map(clusters.map((c, i) => [c.cluster, { ...c, short: CNAME[i], color: CLUSTER_COL[i] }]));

  // cannabis
  const can = M.filter(m => m.subject === 'cannabis').map(m => ({ ...m, kind: m.level === 'state' ? 'state' : (/\btax\b/i.test(m.title) && m.year >= 2016 ? 'tax' : 'rules') }));
  const cTax = can.filter(m => m.kind === 'tax'), cRules = can.filter(m => m.kind === 'rules');
  const rOld = cRules.filter(m => m.year <= 2014), rNew = cRules.filter(m => m.year >= 2016), rNewLed = rNew.filter(m => m.yes_pct > 50);
  const oldTax = cRules.filter(m => /\btax\b/i.test(m.title));
  const ymin = d3.min(cTax, m => m.yes_pct), ymax = d3.max(cTax, m => m.yes_pct);
  const xFrom = 2010, early = can.filter(m => m.year < xFrom);

  const defaultId = M.find(m => m.id === 'CA-2016-11-08-sd-rov-san-diego-county-b')?.id || hm[0].id;
  const subjects = [...new Set(M.map(m => m.subject))].sort();
  const levels = [...new Set(M.map(lev))].sort();
  const years = [...new Set(M.map(m => m.year))].sort((a, b) => b - a);

  el.innerHTML = `
  <div class="kick">Ballot measures</div>
  <h2>One left-right axis explains ${(pc1 * 100).toFixed(0)}% of how neighborhoods vote on measures, and a few measures break from it</h2>
  <div class="lede"><p>Comparing how the ${ku.length} of ${NU} neighborhoods with enough votes voted on ${fmt.int(K.meta.coverage.measures)} of the ${fmt.int(K.meta.coverage.measures + cwOut.length)} countywide measures from ${pcaYears[0]} to ${pcaYears[1]} (those with nearly every vote placed by precinct), the first dimension takes in ${(pc1 * 100).toFixed(1)}% of the variation, and it tracks the 2024 presidential margin closely (r = ${rM.toFixed(3)}). For ${nStrong} of ${nAll} measures, yes % rose or fell with the presidential vote across neighborhoods, with a correlation of 0.8 or more in one direction or the other. That is a shared ordering, though, and not always a split: on ${nSame} of those ${nStrong}, every neighborhood landed on the same side of 50%.</p>
  <p>However, a few measures break from that pattern. ${cutLand ? `${cutLand === cut.length ? 'All' : cutLand + ' of the'} ${cut.length} measures with real neighborhood spread and a weak link to the presidential vote are county land-use fights. ` : ''}In addition, the South Bay votes more conservatively for president than its ballot-measure votes predict. Below are ${fmt.int(M.length)} measures in one atlas, the structure they share, and the neighborhoods that break from it.</p></div>

  <div class="cols">
    <figure class="span2"><figcaption><h3>Every measure, one atlas: ${fmt.int(M.length)} measures, ${fmt.int(nGeo)} with neighborhood results</h3><p>Filter or search the table (words, a year, a letter: "2016 N cannabis"), then press Map on a row to see where yes votes were strongest. Teal means yes led, amber means no led; the colors say nothing about party.</p></figcaption>
      <div class="cols" style="margin-top:6px">
        <div><div class="ctl"><label>Level <select id="cLevel"><option value="">All</option>${levels.map(l => `<option>${esc(l)}</option>`).join('')}</select></label>
          <label>Subject <select id="cSubj"><option value="">All</option>${subjects.map(l => `<option>${esc(l)}</option>`).join('')}</select></label>
          <label>Year <select id="cYear"><option value="">All</option>${years.map(l => `<option>${l}</option>`).join('')}</select></label></div>
          <input id="cFind" class="search" type="search" placeholder="Search measures, places, years, letters" aria-label="Search measures">
          <div id="cTable" style="max-height:640px;overflow:auto"></div></div>
        <div><div id="cSel" class="callout" style="margin-bottom:8px"></div>
          <div class="ctl"><div id="cMode"></div><div id="cGeoSeg"></div></div>
          <div class="fig" id="cMap"></div><div id="cLeg"></div></div>
      </div>
      <p class="note">Yes % = yes / (yes + no) across the measure's own jurisdiction. "Yes led" means yes votes exceeded no votes; it does not say the measure passed, because thresholds are a majority, 55% (school bonds) or two-thirds (special taxes). Neighborhood shares split precinct votes by 2020 block population; a neighborhood with under 100 yes and no votes is left blank, and local measures color only their own jurisdiction. ${nRecall ? `The ${fmt.int(M.length)} include ${nRecall} recall questions on local officials, such as school board members and water district directors; the 2021 governor recall is left out. ` : ''}${fmt.int(M.length - nGeo)} measures have no neighborhood map (no precinct file, or no matching geography). Subject tags are keyword matches on the title and are coarse. ${untitled.length ? `${untitled.length} measures${untitledYears.length > 1 ? `, ${untitled.filter(m => m.year === untitledYears[untitledYears.length - 1]).length} of them from ${untitledYears[untitledYears.length - 1]},` : ''} have no title in the Registrar's results files, so they are listed by letter and place only.` : ''} Tract view is available for the ${K.meta.coverage.measures} countywide measures only.</p></figure>

    <figure class="span2"><figcaption><h3>Most measures split neighborhoods the way the presidential vote does</h3><p>For ${nStrong} of ${nAll} countywide measures from ${pcaYears[0]} to ${pcaYears[1]}, yes % and the presidential vote correlate at 0.8 or more across neighborhoods, in one direction or the other. The bars show ${hm.length} selected measures; short bars are the ones that cut across party. Hover or tap a bar for the title.</p></figcaption>
      <div class="cols" style="margin-top:6px">
        <div><div id="cPresLeg"></div><div style="display:flex;justify-content:space-between;font-size:13px;color:var(--ink2);margin:4px 0 6px"><span>← yes in Democratic areas</span><span>yes in Republican areas →</span></div>
          <div id="cPres" style="max-height:520px;overflow:auto;padding-right:6px"></div></div>
        <div><div class="stats" style="margin-top:0"><div><b>${nStrong} of ${nAll}</b><span>countywide measures whose yes % correlates with the presidential vote at |r| of 0.8 or more</span></div></div>
          <div class="callout" style="margin-top:10px">${cut.length ? `Measures with real neighborhood spread (weighted SD of at least 5 points) and a weak party link (|r| under 0.5): ${cut.map(m => `<b>${esc(shortName(m))}</b> (${esc(cap1(m.name))}, r = ${sgn(m.r_pres)})`).join('; ')}.` : ''}</div></div>
      </div>
      <p class="note">r = correlation across ${nUnits} of ${NU} neighborhoods with enough votes, weighted by votes, between each measure's yes % and the Republican share of the two-party presidential vote in the measure's year (or the nearest presidential year). Selection: the ${hm.length} measures are not a random sample${selN ? `; they are the ${selN[1]} general-election measures with a county yes % between 35 and 65 and the most spread across neighborhoods, plus the ${selN[2]} with at least 5 points of spread and the weakest presidential link` : ''}. That choice makes the bars look less partisan than the full set. Countywide means state propositions and county measures from ${pcaYears[0]} onward with at least ${locPct}% of votes placed directly by precinct (earlier shares are mostly allocated, not located)${cwOut.length ? `; that rule also leaves out ${cwOut.length} later ones, the ${cwOutTxt}` : ''}.</p></figure>

    <figure class="span2 more"><figcaption><h3>Measures that move together across neighborhoods</h3><p>Each cell is the correlation between two of ${hm.length} selected measures across ${nUnits} of ${NU} neighborhoods with enough votes, ordered so measures that move together sit side by side. Darker cells are stronger; a dash marks pairs that clearly move apart. Hover or tap for titles.</p></figcaption>
      <div class="cols" style="margin-top:6px">
        <div><div class="fig" id="cHeat"></div><div id="cHeatLeg"></div></div>
        <div><div class="ctl"><div id="cPairSeg"></div></div><div id="cPairs"></div></div>
      </div>
      <p class="note">Pearson r across ${nUnits} neighborhoods, weighted by votes; the same ${hm.length} measures as the bars above. The ordering uses average-linkage clustering; ${H.k} clusters had the best silhouette (${H.silhouette[H.k]}).</p></figure>

    <figure class="span2 more"><figcaption><h3>Neighborhoods sit on one left-right continuum; four groups are slices of it</h3><p>Each dot is one of ${ku.length} of ${NU} neighborhoods with enough votes, placed by its votes on the ${K.meta.coverage.measures} countywide measures. Left to right is the main axis (more Republican on the right); height is the second axis, which separates the South Bay from the northern coast. Shades mark four slices of the axis; with a silhouette of ${K.silhouette_by_k[K.k]} they overlap and shade into each other. Hover or tap a dot.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="cPCA"></div><div id="cClusterLeg" class="ctl" style="gap:6px 16px;font-size:13.5px"></div></div><div><div class="fig" id="cClusterMap"></div></div></div>
      <div class="cols" style="margin-top:20px"><div><div class="ctl"><div id="cPCSeg"></div></div><p class="note" style="margin:0 0 8px" id="cPCNote"></p><div id="cLoad"></div></div><div><div class="cards" id="cClusterCards" style="grid-template-columns:minmax(0,1fr)"></div></div></div>
      <p class="note">Principal components of z-scored yes % across neighborhoods (units unweighted). Axis 1 explains ${(pc1 * 100).toFixed(1)}% of variance and correlates ${rM.toFixed(2)} with the 2024 presidential margin. ${K.meta?.axis2_description ?? `Axis 2 explains ${(pc2 * 100).toFixed(1)}% and correlates ${K.demographic_corr.hispanic_surname_of_registered.PC2.toFixed(2)} with Hispanic-surname share of registered voters.`} Loadings are correlations between each measure and the axis. Clusters are k-means; k = ${K.k} had the best silhouette of 4 to 7 (${K.silhouette_by_k[4]}, a weak structure). Groups are named for their place on the measure axis, not for how they voted for president; each card gives the group's mean 2024 margin.</p></figure>

    <figure class="span2" id="f-upwell"><figcaption><h3>The South Bay votes further right for president than on measures</h3><p>Measure lean is predicted from the main axis and compared with the 2024 presidential margin in ${fit.n} of ${NU} neighborhoods with enough votes. Red neighborhoods voted more Republican for president than their ballot-measure votes suggest; blue ones, more Democratic. The South Bay leads one end; at the other are the City of San Diego's inland suburbs, such as ${esc(inland.join(', '))}.</p></figcaption>
      <div class="cols" style="margin-top:6px"><div><div class="fig" id="cUpMap"></div><div id="cUpLeg"></div></div>
        <div><div class="stats"><div><b>${fmt.signed(top.residual)}</b><span>${esc(L(top.unit))}, furthest right of what measures imply among the ${upSorted.length} neighborhoods with 5,000+ two-party votes</span></div><div><b>${fmt.signed(bot.residual)}</b><span>${esc(L(bot.unit))}, furthest left of what measures imply among the same ${upSorted.length}</span></div></div>
          <div id="cUpBars" style="max-height:520px;overflow:auto;padding-right:6px"></div></div></div>
      <p class="note">Residual = 2024 two-party presidential margin (Republican minus Democratic, points) minus the margin predicted from the main measure axis: margin = ${String(fit.intercept).replace('-', '−')} ${fit.slope < 0 ? '−' : '+'} ${Math.abs(fit.slope)} × axis score, R&sup2; = ${fit.r2}, across ${fit.n} neighborhoods with at least 500 two-party votes. Residual standard deviation ${fit.resid_sd} points; ${within} of ${fit.n} neighborhoods fall within one. The 2024 and 2020 residuals correlate ${fit.corr_resid_2024_vs_2020}, but the South Bay gaps were smaller in 2020, which fits the 2020–2024 shift. The ranked list keeps the ${upSorted.length} neighborhoods with at least 5,000 two-party votes, because in smaller ones a few hundred votes move the margin several points; the map colors only those ${upSorted.length} and shows the rest in light gray (hover or tap for their values). Positive does not mean voters are conservative on measures: it means the presidential vote is further right than measures predict. Neighborhood margins come from precinct votes split by 2020 block population and fitted to the Secretary of State's official city totals, so a whole city shows its certified result; residuals are computed before rounding, so one can differ by 0.1 from the shown margin minus the shown prediction.</p></figure>

    <figure class="span2"><figcaption><h3>${cTax.every(m => m.majority_yes) ? `All ${cTax.length} cannabis business taxes since 2016 led` : 'Cannabis business taxes since 2016 did better than rules measures'}</h3><p>Each dot is a cannabis measure from ${xFrom} on; hover or tap for its title. Business taxes led with ${ymin.toFixed(1)}% to ${ymax.toFixed(1)}% yes; ${cRules.filter(m => m.yes_pct < 47).length} of ${cRules.length} local permit and regulation measures drew under 47%. The era matters, since only measures from 2016 on count as taxes here${oldTax.length ? ` (the earlier ${oldTax.map(m => `${lbl(m)}, ${m.year}, ${fmt.pct(m.yes_pct)} yes`).join('; ')}, which also changed a tax, is counted with the rules measures)` : ''}, while ${rOld.length} of the ${cRules.length} rules measures are from ${d3.min(rOld, m => m.year)}–${d3.max(rOld, m => m.year)}, the medical-only era. Since 2016 the rules measures led in ${rNewLed.length} of ${rNew.length}.</p></figcaption>
      <div class="fig" id="cCan"></div>
      <div class="ctl" style="gap:6px 16px;font-size:13.5px"><span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--ink)"></i> Local business tax</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--muted)"></i> Local rules or permits</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--axis)"></i> State proposition (county vote)</span></div>
      <p class="note">Tax or rules is decided by the word "tax" in the title (2016 and later), so it is approximate, and the comparison mixes two eras: before 2016 only medical cannabis was legal in California, and ${rOld.every(m => !m.majority_yes) ? 'every rules measure' : rOld.filter(m => !m.majority_yes).length + ' of ' + rOld.length + ' rules measures'} from that time lost.${early.length ? ` Not shown: ${early.map(m => `${m.year} ${lbl(m)} (${fmt.pct(m.yes_pct)} yes)`).join(', ')}.` : ''} The tax-versus-rules gap is partly a before-and-after gap. Local measures were voted on by one city's voters${can.some(m => m.level === 'county') ? `; ${can.filter(m => m.level === 'county').map(m => `the ${m.year} county Measure ${numOf(m)}`).join(' and ')} went to every county voter` : ''}. "Yes led" is not "passed": thresholds vary.</p></figure>
  </div>`;

  // ================= Figure 1: atlas
  let sel = defaultId, mode = 'div', geoMode = 'unit', fLevel = '', fSubj = '', fYear = '';
  let tractGeo = null, tractData = null;
  const unitName = U.units;
  const drawSel = () => {
    const m = byId.get(sel);
    const thr = m.threshold_pct != null && m.threshold_pct !== 50 ? `; stated threshold ${m.threshold_pct}%` : '';
    $('#cSel').innerHTML = `<b>${esc(lbl(m))}${m.untitled ? '' : ': ' + esc(m.name)}</b><div class="sub" style="color:var(--ink2);font-size:14px">${esc(placeName(m) || lev(m))} · ${esc(fmt.date(m.date))} · ${esc(lev(m))} · ${esc(m.subject)}</div>
      <div style="margin-top:6px"><b style="font-size:22px">${fmt.pct(m.yes_pct)} yes</b> <span class="pill ${m.majority_yes ? 'n' : 'n'}">${m.majority_yes ? 'yes led' : 'no led'}</span> <span style="color:var(--ink2);font-size:14px">${fmt.int(m.yes)} yes, ${fmt.int(m.no)} no${thr}</span></div>`;
  };
  const drawMap = async () => {
    const m = byId.get(sel), d = U.measures[sel];
    let geo = ctx.geo, key = f => f.properties.unit, val, nm = u => L(u);
    if (geoMode === 'tract') {
      if (!tractGeo) { $('#cMap').style.opacity = .4; [tractGeo, tractData] = await Promise.all([load('geo_tracts'), load('ch_c_tracts')]); $('#cMap').style.opacity = 1 }
      const td = tractData.measures[sel];
      if (!td) { geoMode = 'unit'; $$g(); return drawMap() }
      geo = tractGeo; key = f => f.properties.tract;
      const mp = new Map(td.i.map((ix, j) => [tractData.tracts[ix], td.y[j]])); val = t => mp.get(t);
    } else {
      const mp = d ? new Map(d.i.map((ix, j) => [unitName[ix], d.y[j]])) : new Map(); val = u => mp.get(u);
    }
    const vals = (d ? d.y : []).filter(v => v != null);
    const capv = Math.max(10, Math.ceil((d3.max(vals, v => Math.abs(v - 50)) || 10) / 5) * 5);
    const lo = d3.min(vals) ?? 0, hi = d3.max(vals) ?? 100;
    const colorFn = mode === 'div' ? v => dv(v, capv) : v => v == null ? 'var(--nodata)' : seqColor((v - lo) / Math.max(1, hi - lo), '#e6f1ee', TEAL);
    if (mode === 'div') {
      const t = [50 - capv, 50 - capv / 2, 50, 50 + capv / 2, 50 + capv], stops = d3.range(0, 1.0001, .1).map(s => `${dv(50 + (s - .5) * 2 * capv, capv)} ${Math.round(s * 100)}%`).join(',');
      $('#cLeg').innerHTML = `<div class="leg"><span class="lt">Yes %</span><div class="ramp" style="background:linear-gradient(90deg,${stops})"></div><div class="ticks">${t.map(v => `<span style="left:${(v - t[0]) / (2 * capv) * 100}%">${Math.round(v)}%</span>`).join('')}</div><div class="ends"><span>no led</span><span>yes led</span></div></div>`;
    } else seqLegend('#cLeg', { title: 'Yes %', min: lo, max: hi, from: '#e6f1ee', to: TEAL, f: v => v.toFixed(0) + '%' });
    $('#cMap')._drawn = 0;
    choropleth('#cMap', { geo, fitTo: METRO, height: 470, key, value: val, color: colorFn,
      label: (id, v, f) => `<b>${esc(geoMode === 'tract' ? L(f.properties.unit) + ', tract ' + id.slice(5) : nm(id))}</b>${v == null ? 'no result (outside this measure or under 100 votes)' : fmt.pct(v) + ' yes<div class="sub">' + esc(shortName2(m)) + '</div>'}`,
      context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.35 }], onClick: geoMode === 'unit' ? u => ctx.explore?.(u) : undefined });
    if (!d) $('#cLeg').insertAdjacentHTML('afterbegin', '<p class="note" style="margin:0 0 6px">No neighborhood results exist for this measure.</p>');
  };
  const shortName2 = m => `${lbl(m)} · ${m.date.slice(0, 4)}`;
  const $$g = () => d3.selectAll('#cGeoSeg button').attr('aria-pressed', function () { return this.dataset.v === geoMode });
  seg('#cMode', [{ v: 'div', label: 'Around 50%' }, { v: 'seq', label: 'Yes % scale' }], mode, v => { mode = v; drawMap() });
  seg('#cGeoSeg', [{ v: 'unit', label: 'Neighborhoods' }, { v: 'tract', label: 'Tracts' }], geoMode, v => { geoMode = v; drawMap() });
  // token search: every word must match; short tokens (a year's "16", a letter "N") must be whole words, longer ones match word starts
  let fq = '';
  const hay = m => `${m.date} ${m.year} ${lbl(m)} ${place(m)} prop measure ${m.name} ${m.title} ${lev(m)} ${m.subject}`.toLowerCase();
  const hit = (h, toks) => { const words = new Set(h.split(/[^a-z0-9]+/)); return toks.every(t => t.length <= 2 ? words.has(t) : new RegExp('(^|[^a-z0-9])' + reEsc(t)).test(h)) };
  const rows = () => { const toks = fq.toLowerCase().split(/[^a-z0-9%/]+/).filter(Boolean);
    return M.filter(m => (!fLevel || lev(m) === fLevel) && (!fSubj || m.subject === fSubj) && (!fYear || String(m.year) === fYear) && (!toks.length || hit(hay(m), toks)))
      .map(m => ({ id: m.id, date: m.date, name: m.untitled ? lbl(m) : m.name, level: lev(m), subject: m.subject, yes_pct: m.yes_pct, m, geo: !!U.measures[m.id] })) };
  const drawTable = () => table('#cTable', { rows: rows(), limit: 30, search: false, sort: { k: 'date', dir: -1 },
    cols: [{ k: 'date', label: 'Date', f: d => d.slice(0, 7), html: r => `<span style="white-space:nowrap">${esc(r.date.slice(0, 7))}</span>` },
      { k: 'name', label: 'Measure', html: r => `${esc(cap1(r.name))}<br><small style="color:var(--ink2)">${r.m.untitled ? '' : esc(lbl(r.m)) + ' · '}${esc(r.level)} · ${esc(r.subject)}</small>` },
      { k: 'yes_pct', label: 'Yes %', num: true, html: r => `${r.yes_pct.toFixed(1)}${r.m.majority_yes ? '' : ' <small style="color:var(--ink2)">no led</small>'}` },
      { k: 'geo', label: 'Map', html: r => r.geo ? `<button type="button" class="btn" style="min-height:36px;padding:4px 10px" data-id="${esc(r.id)}">Map</button>` : '<small style="color:var(--ink2)" aria-label="no map">–</small>' }] });
  $('#cTable').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; sel = b.dataset.id; if (geoMode === 'tract' && !tractData?.measures[sel]) { geoMode = 'unit'; $$g() } drawSel(); drawMap(); $('#cSel').scrollIntoView({ block: 'nearest' }) });
  $('#cFind').addEventListener('input', e => { fq = e.target.value.trim(); drawTable() });
  for (const [id, f] of [['cLevel', v => fLevel = v], ['cSubj', v => fSubj = v], ['cYear', v => fYear = v]]) $('#' + id).addEventListener('change', e => { f(e.target.value); drawTable() });
  drawTable(); drawSel(); drawMap();

  // ================= Figure 2: harmony
  const n = hm.length, ord = H.order;
  const tipFor = (i, j, v) => `<b>r = ${sgn(v)}</b>${esc(cap1(hm[i].name))}<div class="sub">${esc(shortName(hm[i]))} (${fmt.pct(hm[i].yes_pct)} yes)</div><br>${esc(cap1(hm[j].name))}<div class="sub">${esc(shortName(hm[j]))} (${fmt.pct(hm[j].yes_pct)} yes)</div>`;
  // single-hue strength matrix; negative pairs carry a dash glyph (a third diverging palette would clash with party and lean colours)
  const hc = 13;
  fig('#cHeat', (svg, W) => {
    svg.selectAll('*').remove();
    const lw = W < 520 ? 118 : 130, cw = Math.max(3, (W - lw - 8) / n), g = svg.append('g').attr('transform', `translate(${lw},40)`);
    ord.forEach((r, i) => {
      svg.append('text').attr('class', 'rowlab').attr('x', lw - 6).attr('y', 40 + i * hc + hc * 0.74).attr('text-anchor', 'end').text(shortName(hm[r]));
      ord.forEach((c, j) => {
        const v = H.corr[r][c];
        g.append('rect').attr('x', j * cw).attr('y', i * hc).attr('width', Math.max(1, cw - 1)).attr('height', hc - 1).attr('fill', magColor(v))
          .on('mousemove', ev => tip(tipFor(r, c, v), ev)).on('mouseleave', hideTip);
        if (v <= -0.2) g.append('rect').attr('x', j * cw + (cw - 1) * 0.2).attr('y', i * hc + hc / 2 - 1.3).attr('width', Math.max(1.5, (cw - 1) * 0.6)).attr('height', 1.6)
          .attr('fill', Math.abs(v) > 0.45 ? '#fff' : 'var(--ink)').attr('pointer-events', 'none');
      });
    });
    const step = Math.max(1, Math.ceil(36 / cw));
    svg.append('g').selectAll('text').data(ord.map((c, j) => [c, j]).filter(([, j]) => j % step === 0)).join('text').attr('class', 'collab')
      .attr('x', ([, j]) => lw + j * cw + cw / 2).attr('y', 32).attr('text-anchor', 'middle').text(([c]) => "'" + hm[c].date.slice(2, 4));
  }, { height: n * hc + 44 });
  $('#cHeatLeg').innerHTML = `<div class="leg"><span class="lt">Strength of correlation across neighborhoods</span><div class="ramp" style="background:linear-gradient(90deg,${MAG[0]},${MAG[1]})"></div><div class="ticks"><span style="left:0%">0</span><span style="left:50%">0.5</span><span style="left:100%">1</span></div><div class="ends"><span>unrelated</span><span>in step</span></div></div><p class="note" style="margin:4px 0 0"><svg width="16" height="10" aria-hidden="true"><rect width="15" height="9" fill="${seqColor(0.7, ...MAG)}"/><rect x="3" y="3.7" width="9" height="1.6" fill="#fff"/></svg> A dash in a cell: the two measures move apart (r of −0.2 or below).</p>`;
  const pName = (id, t) => name(id) || sentence(String(t).split(': ').slice(1).join(': ') || t), pShort = (id, t) => byId.get(id) ? shortName(byId.get(id)) : String(t).split(':')[0];
  const pairRows = arr => arr.map(p => ({ label: `${pShort(p.a, p.a_title)} and ${pShort(p.b, p.b_title)}`, sub: cap1(pName(p.a, p.a_title) + ' / ' + pName(p.b, p.b_title)), value: p.r, title: pName(p.a, p.a_title) + ' | ' + pName(p.b, p.b_title), color: 'var(--ink2)' }));
  const drawPairs = v => barRows('#cPairs', pairRows(v === 'opp' ? H.top_anticorrelated : H.top_correlated), { max: 1, diverging: true, f: sgn });
  seg('#cPairSeg', [{ v: 'with', label: 'Most aligned pairs' }, { v: 'opp', label: 'Most opposed pairs' }], 'with', drawPairs); drawPairs('with');
  // r with the Republican share: positive = yes rises with the Republican vote, so the lean colour (purple = Democratic side) takes -r
  const pr = [...hm].sort((a, b) => a.r_pres - b.r_pres).map(m => ({ label: shortName(m), sub: cap1(m.name), value: m.r_pres, title: m.name, color: leanColor(-m.r_pres) }));
  barRows('#cPres', pr, { max: 1, diverging: true, f: sgn });
  // the bars are a correlation with the presidential vote, so the legend says that (one framing, not 'not party' next to party labels)
  $('#cPresLeg').innerHTML = `<div class="leg"><span class="lt">Correlation of yes % with the presidential vote</span><div class="ramp" style="background:linear-gradient(90deg,${d3.range(0, 1.0001, 0.1).map(t => leanColor(1 - 2 * t) + ' ' + Math.round(t * 100) + '%').join(',')})"></div><div class="ends"><span>−1</span><span>+1</span></div></div>`;

  // ================= Figure 3: constellations
  const lab3 = ['San Ysidro', 'National City', 'Torrey Pines', 'La Jolla', 'University', 'Lakeside', 'Ramona', 'Uptown'];
  const nm3 = u => L(u);
  const pts = ku.map(u => ({ id: u.unit, x: u.pc1, y: u.pc2, r: u.weight_votes, color: cInfo.get(u.cluster).color, label: nm3(u.unit),
    html: `<b>${esc(nm3(u.unit))}</b>${esc(cInfo.get(u.cluster).short)}<div class="sub">2024 margin ${fmt.margin(u.margin_r_2024)}</div>` }));
  const labIds = ku.filter(u => lab3.some(s => nm3(u.unit).includes(s))).map(u => u.unit);
  scatter('#cPCA', { pts, height: 420, xLabel: 'Axis 1: more Republican on the right', yLabel: '↑ Axis 2: South Bay side', xFmt: d3.format('.0f'), yFmt: d3.format('.0f'), zeroLines: true, labels: labIds, onClick: p => ctx.explore?.(p.id) });
  $('#cClusterLeg').innerHTML = clusters.map(c => { const i = cInfo.get(c.cluster); return `<span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${i.color}"></i> ${esc(i.short)}</span>` }).join('');
  choropleth('#cClusterMap', { geo: ctx.geo, fitTo: METRO, height: 420, key: f => f.properties.unit, value: u => kuBy.get(u)?.cluster, color: c => c == null ? 'var(--nodata)' : cInfo.get(c).color,
    label: (u, c) => `<b>${esc(L(u))}</b>${c == null ? 'not in the analysis (under 100 votes on some measure)' : esc(cInfo.get(c).short)}`, context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.35 }], onClick: u => ctx.explore?.(u) });
  const pcNote = { PC1: `Axis 1 (${(pc1 * 100).toFixed(1)}%): correlation of each measure with the main axis. Positive: yes votes rise toward the Republican side.`, PC2: `Axis 2 (${(pc2 * 100).toFixed(1)}%): positive loads on the South Bay side; negative on the northern coast.`, PC3: `Axis 3 (${(K.variance_explained[2] * 100).toFixed(1)}%): a smaller axis; its strongest loadings are ${[...K.loadings.PC3.positive, ...K.loadings.PC3.negative].sort((a, b) => Math.abs(b.loading) - Math.abs(a.loading)).slice(0, 5).map(o => byId.get(o.id) ? shortName(byId.get(o.id)) : o.id).join(', ').replace(/, ([^,]*)$/, ' and $1')}.` };
  const drawLoad = pc => {
    $('#cPCNote').textContent = pcNote[pc] + ' The six strongest loadings each way.';
    const L2 = K.loadings[pc], top6 = a => [...a].sort((p, q) => Math.abs(q.loading) - Math.abs(p.loading)).slice(0, 6);
    const rs = [...top6(L2.positive), ...top6(L2.negative)].sort((a, b) => b.loading - a.loading).map(o => { const m = byId.get(o.id), t = pName(o.id, o.title); return { label: m ? shortName(m) : o.id, sub: cap1(t), value: o.loading, title: t, color: 'var(--ink2)' } });
    barRows('#cLoad', rs, { max: 1, diverging: true, f: sgn });
  };
  seg('#cPCSeg', [{ v: 'PC1', label: 'Axis 1' }, { v: 'PC2', label: 'Axis 2' }, { v: 'PC3', label: 'Axis 3' }], 'PC1', drawLoad); drawLoad('PC1');
  $('#cClusterCards').innerHTML = clusters.map(c => { const i = cInfo.get(c.cluster), sz = Object.entries(c.subject_z).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3);
    return `<div class="card" style="border-color:${i.color}"><h4>${esc(i.short)}</h4><div class="meta">${c.n_units} neighborhoods · mean 2024 margin ${fmt.margin(c.mean_margin_2024)} · Hispanic-surname registration ${c.hispanic_surname_share_registered}%</div>
      <p style="margin:6px 0 4px;font-size:14px">${esc(c.largest_units.map(u => L(u)).join(', '))}</p>
      <p style="margin:0;font-size:13.5px;color:var(--ink2)">Most distinctive subjects (z): ${sz.map(([s, z]) => `${esc(s)} ${z > 0 ? '+' : '−'}${Math.abs(z).toFixed(2)}`).join(', ')}</p></div>` }).join('');

  // ================= Figure 4: upwelling
  // under the 5,000-vote floor of the ranked list: light gray, value in the tooltip only (a few hundred votes swing these)
  const upVal = u => { const r = upBy.get(u); return r == null ? null : r.two_party_2024 >= 5000 ? r.residual : 'small' };
  choropleth('#cUpMap', { geo: ctx.geo, fitTo: METRO, height: 480, key: f => f.properties.unit, value: upVal, color: v => v == null ? 'var(--nodata)' : v === 'small' ? 'light-dark(#e4e4e4,#3a3a3a)' : marginColor(v, 25),
    label: u => { const r = upBy.get(u); return `<b>${esc(L(u))}</b>${r == null ? 'under 500 two-party votes' : fmt.signed(r.residual) + ' points vs measure lean<div class="sub">2024 margin ' + fmt.margin(r.margin_r_2024) + ', measures predict ' + fmt.margin(r.predicted_margin) + (r.two_party_2024 < 5000 ? '<br>under 5,000 two-party votes: not colored' : '') + '</div>'}` },
    context: [{ geo: ctx.cityOutline, width: 0.5, opacity: 0.35 }], onClick: u => ctx.explore?.(u) });
  divLegend('#cUpLeg', { cap: 25, title: 'Residual (points)', left: 'more Democratic than measures imply', right: 'more Republican than measures imply', ticks: [-25, -12.5, 0, 12.5, 25] });
  barRows('#cUpBars', upSorted.map(u => ({ label: L(u.unit), value: u.residual, sub: `2024 ${fmt.margin(u.margin_r_2024)}, predicted ${fmt.margin(u.predicted_margin)}` })), { diverging: true, f: fmt.signed, max: 25 });

  // ================= Figure 5b: cannabis
  const yr = m => { const [y, mo, d] = m.date.split('-').map(Number); return y + (mo - 1) / 12 + (d - 1) / 365 };
  const cpts = can.filter(m => m.year >= xFrom).map(m => ({ id: m.id, x: yr(m), y: m.yes_pct, color: m.kind === 'tax' ? 'var(--ink)' : m.kind === 'rules' ? 'var(--muted)' : 'var(--axis)', label: lbl(m).replace(/^City of /, ''),
    html: `<b>${esc(lbl(m))}</b>${esc(cap1(m.name))}<div class="sub">${esc(fmt.date(m.date))} · ${fmt.pct(m.yes_pct)} yes · ${m.majority_yes ? 'yes led' : 'no led'}</div>` }));
  scatter('#cCan', { pts: cpts, height: 290, xLabel: 'Election date', yLabel: '↑ Yes %', xFmt: d => String(Math.round(d)), yFmt: d => d + '%', xDomain: [xFrom, d3.max(can, m => m.year) + 1], yDomain: [30, 80], labels: cpts.filter(p => p.y > 73).map(p => p.id) });
}
