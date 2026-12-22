import { decodePolyline } from "@/lib/geo";
import { fmtDate, fmtDuration, fmtMi, staticMap, type WalkEntry } from "@/lib/walks";

export function WalkCard({ walk }: { walk: WalkEntry }) {
  const W = 480, H = 300;
  const route = decodePolyline(walk.track);
  const { tiles, path, pt } = staticMap([route], W, H, 28);
  const [sx, sy] = pt(route[0]).split(" ");
  const [ex, ey] = pt(route[route.length - 1]).split(" ");
  const day = walk.start_local.slice(0, 10);
  const pill = "rounded-full border border-rule px-2.5 py-1 text-charcoal-light hover:border-charcoal";

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-rule bg-white/60 shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-shadow hover:shadow-[0_8px_30px_rgb(0_0_0/0.08)]">
      <div className="relative aspect-[8/5] overflow-hidden bg-cream-dark">
        {tiles.map((t) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={t.src} src={t.src} alt="" loading="lazy" draggable={false} className="walks-tile absolute max-w-none select-none"
            style={{ left: `${(100 * t.x) / W}%`, top: `${(100 * t.y) / H}%`, width: `${(100 * t.size) / W}%`, height: `${(100 * t.size) / H}%` }} />
        ))}
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" role="img" aria-label={`Route of the walk on ${fmtDate(walk.start_local)}`}>
          <path d={path([route])} fill="none" stroke="white" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
          <path d={path([route])} fill="none" stroke="#C65D3A" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={sx} cy={sy} r={5.5} fill="#2F6B4F" stroke="white" strokeWidth={2} />
          <circle cx={ex} cy={ey} r={5.5} fill="#1A1A1A" stroke="white" strokeWidth={2} />
        </svg>
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-charcoal shadow-sm">
          {walk.areas.join(" · ") || "San Diego"}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-charcoal font-semibold tracking-[-0.01em]">{fmtDate(walk.start_local)}</h3>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div><dt className="text-muted text-xs">Distance</dt><dd className="text-charcoal text-lg font-semibold tabular-nums">{fmtMi(walk.distance)} mi</dd></div>
          <div><dt className="text-muted text-xs">Time</dt><dd className="text-charcoal text-lg font-semibold tabular-nums">{fmtDuration(walk.moving_time)}</dd></div>
          <div><dt className="text-muted text-xs">New streets</dt><dd className="text-terracotta text-lg font-semibold tabular-nums">+{fmtMi(walk.new_m)} mi</dd></div>
        </dl>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5 text-xs">
          <a href={`?walk=${walk.id}#explore`} className="rounded-full bg-charcoal px-3 py-1.5 font-medium text-cream transition-colors hover:bg-terracotta">
            Replay walk
          </a>
          <span className="ml-auto text-muted">Download</span>
          <a className={pill} href={`/walks/export/${walk.id}/square/`} download={`walk-${day}-square.png`}>Square</a>
          <a className={pill} href={`/walks/export/${walk.id}/story/`} download={`walk-${day}-story.png`}>Story</a>
        </div>
      </div>
    </article>
  );
}
