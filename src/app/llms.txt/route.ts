import { projects } from "@/components/portfolio/projects";
import { fmtMi, fmtPct, pct, walksData as d } from "@/lib/walks";

export const dynamic = "force-static";

// Plain-text summary for AI agents (llmstxt.org). Built from the same data as the site.
export function GET() {
  const visited = d.areas.filter((a) => a.walked_m > 0).length;
  const body = `# Alwin Hui

> Alwin Hui is a climate founder and community advocate born and raised in San Diego. Alwin co-founded Almunakh (climate risk data for businesses) and Kubanda Cryotherapy (low-cost breast cancer treatment), was on the early founding team at Proscia (digital pathology), and is walking every street in San Diego.

- Born and raised in San Diego, California.
- Education: Biomedical Engineering and Computer Science, Johns Hopkins University. MBA, Stanford Graduate School of Business (2022). Master's in Environment and Resources, Stanford Doerr School of Sustainability (2023).
- Co-led the Global Aviation Practice at Deloitte Consulting (170+ airline clients across 30+ countries).
- Advised venture funds on climate portfolios; sat on investment committees that evaluated 250+ climate startups; built the first climate thesis and strategy for an international fund with more than $300M under management.
- Contact: alwin@alwinhui.com
- LinkedIn: https://www.linkedin.com/in/alwin-hui

## Work

${projects.map((p) => `- [${p.name}](${new URL(p.links?.[0]?.href ?? "/#portfolio", "https://alwinhui.com")}): ${p.role}, ${p.years}. ${p.detail}`).join("\n")}

## Walks

- [All Walks with Alwin](https://alwinhui.com/walks/): Alwin is walking every street in San Diego. So far: ${fmtMi(d.walked_m)} miles of streets across ${visited} neighborhoods (${fmtPct(pct(d.walked_m, d.total_m))} of the city's street miles), from ${d.walks.length} walks. Updated nightly from Strava.

## Pages

- [Home](https://alwinhui.com/): background, work, and contact
- [Now](https://alwinhui.com/now/): what Alwin is working on right now
- [LinkedIn](https://www.linkedin.com/in/alwin-hui)
- [San Diego elections](https://alwinhui.com/elections/san-diego/): how San Diego County has voted since 1976, across 104 cities and neighborhoods
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
