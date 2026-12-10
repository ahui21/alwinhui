// Social exports: /walks/export/{all|<walk id>}/{square|story}/ -> PNG, prerendered at build.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { ImageResponse } from "next/og";
import { decodePolyline, type LatLng } from "@/lib/geo";
import { decodeAll, fmtDate, fmtDuration, fmtMi, fmtPct, frame, pct, walksData as d } from "@/lib/walks";

export const dynamic = "force-static";
export const dynamicParams = false;

// Stories keep ~250px clear top and bottom for Instagram's profile row and reply bar.
const SIZES = {
  square: { w: 1080, h: 1080, pad: "72px 72px 72px", mapH: 520 },
  story: { w: 1080, h: 1920, pad: "250px 72px 260px", mapH: 960 },
} as const;
type Size = keyof typeof SIZES;

export function generateStaticParams() {
  return ["all", ...d.walks.map((w) => w.id)].flatMap((id) =>
    (Object.keys(SIZES) as Size[]).map((size) => ({ id, size })),
  );
}

let streetsCache: LatLng[][] | null = null;
const allStreets = () =>
  (streetsCache ??= (JSON.parse(gunzipSync(readFileSync(join(process.cwd(), "data/streets.json.gz"))).toString())
    .ways as [number, string][]).map(([, e]) => decodePolyline(e)));
const font = (w: number) => readFileSync(join(process.cwd(), `data/fonts/Inter-${w}.ttf`));

const C = { cream: "#F7F3ED", creamDark: "#EDE8E0", ink: "#1A1A1A", muted: "#6B6259", rule: "#D9D3CA", street: "#CFC8BC", accent: "#C65D3A" };

export async function GET(_: Request, { params }: { params: Promise<{ id: string; size: string }> }) {
  const { id, size: s } = await params;
  if (!(s in SIZES)) return new Response("Not found", { status: 404 });
  const { w: W, h: H, pad, mapH } = SIZES[s as Size];
  const idx = d.walks.findIndex((w) => w.id === id);
  const walk = d.walks[idx];
  if (!walk && id !== "all") return new Response("Not found", { status: 404 });

  // A walk frames on its own route; the cumulative map always frames on the whole city,
  // so a series of posts lines up and fills in over time.
  const mapW = W - 2 * 72;
  const city = d.areas.flatMap((a) => a.rings.map(decodePolyline));
  const walked = walk ? [decodePolyline(walk.track)] : decodeAll(d.walked);
  const { path } = frame(walk ? walked : city, mapW, mapH, walk ? 36 : 24);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${mapW}" height="${mapH}" viewBox="0 0 ${mapW} ${mapH}">` +
    `<rect width="100%" height="100%" fill="${C.creamDark}"/>` +
    (walk ? "" : `<path d="${path(city)}" fill="${C.cream}" stroke="${C.rule}" stroke-width="1.5"/>`) +
    `<path d="${path(allStreets())}" fill="none" stroke="${walk ? C.street : C.rule}" stroke-width="${walk ? 2 : 0.8}" stroke-linecap="round"/>` +
    `<path d="${path(walked)}" fill="none" stroke="${C.accent}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`;

  const visited = d.areas.filter((a) => a.walked_m > 0).length;
  const title = walk ? walk.areas.slice(0, 2).join(" · ") || "San Diego" : `${fmtMi(d.walked_m)} miles walked`;
  const sub = walk
    ? `${fmtDate(walk.start_local)} · Walk ${d.walks.length - idx}`
    : `San Diego${d.updated ? ` · through ${fmtDate(d.updated, "short")}` : ""}`;
  const stats: [string, string, boolean?][] = walk
    ? [
        [`${fmtMi(walk.distance)} mi`, "walked"],
        [fmtDuration(walk.moving_time), "on foot"],
        [`+${fmtMi(walk.new_m)} mi`, "new streets", true],
      ]
    : [
        [fmtPct(pct(d.walked_m, d.total_m)), "of the city’s streets", true],
        [`${visited} of ${d.areas.length}`, "neighborhoods"],
        [`${fmtMi(d.distance_m, 0)} mi`, "on foot"],
      ];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.cream, padding: pad, color: C.ink, fontFamily: "Inter" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, fontWeight: 700 }}>
          <span style={{ color: C.accent, letterSpacing: 3 }}>ALL WALKS WITH ALWIN</span>
          <span style={{ color: C.muted, fontWeight: 400 }}>alwinhui.com/walks</span>
        </div>
        <div style={{ display: "flex", marginTop: 22, fontSize: 68, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>{title}</div>
        <div style={{ display: "flex", marginTop: 12, fontSize: 32, color: C.muted }}>{sub}</div>
        <div style={{ display: "flex", flexShrink: 0, marginTop: 40 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={mapW} height={mapH} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} style={{ borderRadius: 4 }} />
        </div>
        <div style={{ display: "flex", marginTop: "auto", borderTop: `2px solid ${C.rule}`, paddingTop: 28 }}>
          {stats.map(([v, l, hot]) => (
            <div key={l} style={{ display: "flex", flex: 1, flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 64, fontWeight: 700, letterSpacing: -1.5, color: hot ? C.accent : C.ink }}>{v}</div>
              <div style={{ display: "flex", fontSize: 30, color: C.muted, marginTop: 2 }}>{l}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Inter", data: font(400), weight: 400, style: "normal" },
        { name: "Inter", data: font(700), weight: 700, style: "normal" },
      ],
    },
  );
}
