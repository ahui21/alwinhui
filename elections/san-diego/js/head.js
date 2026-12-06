import { $, esc, fmt, tryLoad } from './lib.js';
import { getter } from './summary.js';

// Title, dek and key figures. Every number is read from data/summary.json; until it exists, from the chapter data files.
export default async function (ctx) {
  const [S, b, c] = await Promise.all([tryLoad('summary'), tryLoad('ch_b'), tryLoad('ch_c')]);
  const g = getter(S), h = ctx.f?.headline;
  const cm = y => g('pres_margin.' + y, ctx.a.series.find(d => d.unit === 'County' && d.year === y)?.margin_r);
  const r26 = b?.registration?.county_2026, r04s = b?.registration_2004_sos;
  const reg04 = g('reg_lead.2004_sos', r04s && (r04s.republican - r04s.democratic) / r04s.registered * 100);
  const reg26 = g('reg_lead.2026', r26 && (r26.reg_rep - r26.reg_dem) / r26.registered * 100);
  const gov = g('gov_margin.2026', ctx.gov?.governor?.find(d => d.year === 2026 && d.unit_type === 'county')?.margin_r);
  const to = g('turnout_2026', h && { pct: h.turnout_pct, ballots: h.ballots });
  const ms = g('measures', c && { total: c.measures.length }), g50 = g('gov50');
  const kf = [
    [`${fmt.margin(cm(2004))} → ${fmt.margin(cm(2024))}`, 'county presidential margin, 2004 → 2024'],
    gov != null && [fmt.margin(gov), g50 ? `2026 governor: the widest Democratic margin in the ${g50.n} general elections for governor since ${g50.first}` : '2026 governor: the widest Democratic governor margin of 2018, 2022 and 2026'],
    reg04 != null && reg26 != null && [`${fmt.margin(reg04)} → ${fmt.margin(reg26)}`, 'party registration lead, October 2004 → October 2026'],
    to && [fmt.pct(to.pct), `turnout in November 2026: ${fmt.int(to.ballots)} ballots`],
    ms && [fmt.int(ms.total), ms.mapped != null ? `ballot measures and local recall questions, 1996–2026, ${fmt.int(ms.mapped)} mapped by neighborhood` : 'ballot measures and local recall questions, 1996–2026'],
  ].filter(Boolean);
  $('#kf').innerHTML = kf.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');
}
