// Social exports: /walks/export/{all|<walk id>}/{square|story} -> PNG, prerendered at build.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { ImageResponse } from "next/og";
import { decodePolyline, type LatLng } from "@/lib/geo";
import { decodeAll, fmtDate, fmtDuration, fmtMi, fmtPct, frame, pct, walksData as d } from "@/lib/walks";

export const dynamic = "force-static";
export const dynamicParams = false;

const SIZES = { square: [1080, 1080], story: [1080, 1920] } as const;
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

const C = { cream: "#F7F3ED", creamDark: "#EDE8E0", ink: "#1A1A1A", muted: "#6B6259", rule: "#D9D3CA", accent: "#C65D3A" };

export async function GET(_: Request, { params }: { params: Promise<{ id: string; size: string }> }) {
  const { id, size: s } = await params;
  if (!(s in SIZES)) return new Response("Not found", { status: 404 });
  const size = s as Size;
  const [W, H] = SIZES[size];
  const walk = d.walks.find((w) => w.id === id);
  if (!walk && id !== "all") return new Response("Not found", { status: 404 });

  const focus = walk ? [decodePolyline(walk.track)] : decodeAll(d.walked);
  const mapW = W - 2 * 72, mapH = size === "story" ? 1250 : 500;
  const { path } = frame(focus, mapW, mapH, 36);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${mapW}" height="${mapH}" viewBox="0 0 ${mapW} ${mapH}">` +
    `<rect width="100%" height="100%" fill="${C.creamDark}"/>` +
    `<path d="${path(allStreets())}" fill="none" stroke="${C.rule}" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="${path(focus)}" fill="none" stroke="${C.accent}" stroke-width="${walk ? 5 : 3}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`;

  const title = walk ? fmtDate(walk.start_local) : `${fmtMi(d.walked_m)} miles of San Diego streets`;
  const stats: [string, string][] = walk
    ? [
        [`${fmtMi(walk.distance)}\u00a0mi`, "walked"],
        [fmtDuration(walk.moving_time), "on foot"],
        [`+${fmtMi(walk.new_m)}\u00a0mi`, "new streets"],
      ]
    : [
        [fmtPct(pct(d.walked_m, d.total_m)), "of the city's streets"],
        [`${d.areas.filter((a) => a.walked_m > 0).length}`, "neighborhoods"],
        [`${d.walks.length}`, "walks"],
      ];
  const sub = walk ? walk.areas.slice(0, 3).join(" · ") : d.updated ? `Through ${fmtDate(d.updated)}` : "";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.cream, padding: 72, color: C.ink, fontFamily: "Inter" }}>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, color: C.accent, fontWeight: 600 }}>ALL WALKS WITH ALWIN</div>
        <div style={{ display: "flex", marginTop: 18, fontSize: size === "story" ? 84 : 60, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05, flexShrink: 0 }}>
          {title}
        </div>
        {sub && <div style={{ display: "flex", marginTop: 14, fontSize: 30, color: C.muted }}>{sub}</div>}
        <div style={{ display: "flex", flexShrink: 0, marginTop: 40, marginBottom: 40 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={mapW} height={mapH} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} style={{ borderRadius: 4 }} />
        </div>
        <div style={{ display: "flex", flexShrink: 0, justifyContent: "space-between", borderTop: `2px solid ${C.rule}`, paddingTop: 28 }}>
          {stats.map(([v, l]) => (
            <div key={l} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 52, fontWeight: 700, letterSpacing: -1 }}>{v}</div>
              <div style={{ display: "flex", fontSize: 26, color: C.muted, marginTop: 4 }}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: "auto", fontSize: 26, color: C.muted }}>alwinhui.com/walks</div>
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
