import { $, $$, esc, load, tryLoad } from './lib.js';
import { hero } from './hero.js';

// Five pages share this script; each page's <body data-page> picks its chapters. Chapters render lazily, in reading order.
export const PAGES = [
  { id: 'history', nav: 'Election History', short: 'History', chapters: ['map'],
    kick: 'San Diego · Election history', title: 'Fifty years of San Diego at the ballot box',
    dek: 'Every general election for president and governor since 1976 is here, and every one since 1996 sits on the same map of 104 cities and neighborhoods. Press play to watch a Republican county turn Democratic, and then to watch the South Bay swing back.' },
  { id: '2026', nav: '2026 and Lessons Learned', short: '2026', chapters: ['y2026', 'findings', 'closing'],
    kick: 'San Diego · 2026 and lessons learned', title: 'What the 2026 election changed, and what thirty years of results teach',
    dek: 'This page covers the certified November 3, 2026 general, neighborhood by neighborhood, and compares the ballots counted after the Registrar\'s semi-official count with those counted before it. Ten findings follow, along with what they mean for the next campaigns.' },
  { id: 'geography', nav: 'Geographical Breakdown', short: 'Geography', chapters: ['explore', 'voters', 'measures'],
    kick: 'San Diego · Geographical breakdown', title: 'Every neighborhood, every election',
    dek: 'Pick any city or San Diego neighborhood to see its whole record, and then see who turns out where and how places vote when there is no party label on the ballot.' },
  { id: 'candidates', nav: 'Candidate Breakdown', short: 'Candidates', chapters: ['candidates', 'rules'],
    kick: 'San Diego · Candidate breakdown', title: 'Which candidates beat their party, and how the rules pick the winners',
    dek: 'Thirty years of legislative, congressional and local candidates are measured here against their party\'s baseline, followed by the runoffs, lockouts and money that shape who gets elected.' },
  { id: 'methods', nav: 'Methodology and Sources', short: 'Methods', chapters: ['methods'],
    kick: 'San Diego · Methodology and sources', title: 'Sources, methods and checks',
    dek: 'Where the results come from, how precinct votes were placed on neighborhoods, and the checks that every figure passed against the certified count.' },
];
const CH = {
  findings: { nav: 'Ten findings', mod: './summary.js', h: 1330 }, map: { nav: 'The map moved', mod: './ch_a.js', h: 3480 },
  y2026: { nav: '2026, certified', mod: './ch_f.js', h: 7370 }, voters: { nav: 'Who votes', mod: './ch_b.js', h: 6430 },
  measures: { nav: 'Ballot measures', mod: './ch_c.js', h: 6650 }, candidates: { nav: 'Candidates', mod: './ch_d.js', h: 7110 },
  rules: { nav: 'Rules of the game', mod: './ch_e.js', h: 5910 }, explore: { nav: 'Neighborhood explorer', mod: './ch_g.js', h: 3470 },
  closing: { nav: 'For the next campaigns', mod: './closing.js', h: 900 }, methods: { nav: 'Methods', mod: './methods.js', h: 2050 },
};
// Anchors inside a chapter (findings and closing link to these): the chapter that has to render before the jump lands.
const IN = { hx: 'map', 'f-hero': 'map', 'f-gov50': 'map', 'f-swing': 'map', 'f-late': 'y2026', 'f-gov': 'y2026', 'f-southbay': 'y2026', 'f-tracts': 'voters', 'f-upwell': 'measures',
  'f-war': 'candidates', 'f-gap': 'candidates', dCards: 'candidates', 'f-book': 'rules', 'f-lookup': 'rules', 'f-lockout': 'rules', 'f-money': 'rules' };
const pageOf = id => { const c = IN[id] || id; return PAGES.find(p => p.chapters.includes(c)) || null };
const PAGE = PAGES.find(p => p.id === document.body.dataset.page) || PAGES[0];

// A link to a figure on another page goes there (../page/#id); links on this page stay as they are.
function fixLinks(root) {
  for (const a of $$('a[href^="#"]', root)) { const id = a.getAttribute('href').slice(1), p = pageOf(id); if (p && p !== PAGE) a.setAttribute('href', `../${p.id}/#${id}`) }
}

function shell() {
  const i = PAGES.indexOf(PAGE);
  document.title = `${PAGE.nav} · San Diego elections · Alwin Hui`;
  $('#pagenav').innerHTML = PAGES.map((p, k) => `<a href="../${p.id}/"${p === PAGE ? ' aria-current="page"' : ''}><span class="n">${k + 1}</span><span class="l">${esc(p.nav)}</span><span class="s">${esc(p.short)}</span></a>`).join('');
  $('#kick').textContent = PAGE.kick; $('#title').textContent = PAGE.title; $('#dek').textContent = PAGE.dek;
  const chs = PAGE.chapters;
  if (chs.length > 1) $('#chapnav').innerHTML = `<span>On this page</span>` + chs.map(c => `<a href="#${c}">${esc(CH[c].nav)}</a>`).join('');
  else $('#chapnav').remove();
  $('#pagenav [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' }); // phones: the current tab in view
  $('#chapters').innerHTML = chs.map(c => `<section class="ch band pending" id="${c}" aria-label="${esc(CH[c].nav)}" style="--h:${CH[c].h}"><div class="wrap"><p class="note">Loading…</p></div></section>`).join('');
  const prev = PAGES[i - 1], next = PAGES[i + 1];
  $('#pager').innerHTML = (prev ? `<a class="pg prev" href="../${prev.id}/"><small>← Previous</small><b>${esc(prev.nav)}</b></a>` : `<a class="pg prev" href="../../"><small>← All elections</small><b>Elections home</b></a>`)
    + (next ? `<a class="pg next" href="../${next.id}/"><small>Next →</small><b>${esc(next.nav)}</b></a>` : `<a class="pg next" href="../../"><small>Back to →</small><b>Elections home</b></a>`);
}

// Editorial rule: each chapter keeps its core figures in the story; `figure.more` ones move into one closed <details> at its end.
function moreFigs(el) {
  const fs = $$('figure.more', el); if (!fs.length) return;
  const d = document.createElement('details'); d.className = 'more-figs';
  d.innerHTML = `<summary>More charts on this topic (${fs.length})</summary><div class="cols"></div>`;
  fs.forEach(f => d.lastChild.appendChild(f)); el.appendChild(d);
}

async function main() {
  shell();
  let target = location.hash.slice(1) || null, busy = 0;
  const done = new Map();
  const land = () => { if (!target) return; const t = document.getElementById(target); t?.closest('details')?.setAttribute('open', '');
    (t || document.getElementById(IN[target]))?.scrollIntoView({ behavior: 'instant' }) }; // instant: a smooth scroll is cut short when a chapter above it grows
  const onGeo = PAGE.id === 'geography';
  const ctx = {};
  // the explorer lives on the geography page; elsewhere a click on a place goes there with the place in the URL
  ctx.explore = u => { if (!onGeo) return location.assign(`../geography/?place=${encodeURIComponent(u)}#explore`); ctx.pendingExplore = u; target = 'explore'; land(); render('explore') };
  if (onGeo) ctx.pendingExplore = new URLSearchParams(location.search).get('place') || undefined;
  if (PAGE.id === 'history') { $('#heroWrap').hidden = false; hero($('#hx'), { onUnit: u => ctx.explore(u), lineEl: $('#heroLine') }).catch(e => console.error(e)) }

  const [geo, a, ctxGeo, f, gov] = await Promise.all([load('geo_units'), load('ch_a'), load('geo_context'), tryLoad('ch_f'), tryLoad('ch_f_governor')]);
  Object.assign(ctx, { geo, a, f, gov, ctxGeo, cityOutline: { type: 'FeatureCollection', features: ctxGeo.features.filter(x => x.properties.layer === 'city' || x.properties.layer === 'county') } });
  const label = new Map(geo.features.map(ft => [ft.properties.unit, ft.properties.label]));
  ctx.label = u => (label.get(u) || u).replace(/^Mid-City:\s*/, '').replace(/ Neighborhoods$/, '').replace(/^RESERVE AREAS/, 'Reserve areas');
  if (PAGE.id === 'history') import('./head.js').then(h => h.default(ctx)).catch(e => console.warn(e));
  $('#loadbar').textContent = '';

  const render = id => {
    if (!PAGE.chapters.includes(id)) return Promise.resolve();
    if (!done.has(id)) done.set(id, (async () => {
      const sec = $('#' + id), el = $('.wrap', sec); busy++;
      try { const m = await import(CH[id].mod); el.innerHTML = ''; await m.default(el, ctx); moreFigs(el); fixLinks(el) }
      catch (e) { console.error(id, e); el.innerHTML = `<p class="err">This section did not load (${esc(e.message)}).</p>` }
      sec.classList.remove('pending'); if (!--busy) $('#loadbar').textContent = ''; land();
    })());
    return done.get(id);
  };
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); render(e.target.id) } }), { rootMargin: '1500px 0px' });
  $$('section.ch').forEach(s => io.observe(s));
  const go = id => { target = id; render(IN[id] || id); land() };
  addEventListener('hashchange', () => go(location.hash.slice(1) || null));
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash.length > 1) setTimeout(() => go(a.hash.slice(1))) });
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { target = null }, { passive: true });
  const ro = new ResizeObserver(() => land()); ro.observe($('#chapters')); if ($('#heroWrap')) ro.observe($('#heroWrap')); // the hero grows above the chapters
  if (target) go(target);
  setTimeout(async () => { for (const c of PAGE.chapters) { await render(c); await new Promise(r => setTimeout(r, 30)) } }, 1200);
}
main().catch(e => { console.error(e); $('#loadbar').textContent = 'Loading failed: ' + e.message });
