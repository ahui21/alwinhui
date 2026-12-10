import { decodePolyline } from "@/lib/geo";
import { fmtDate, fmtDuration, fmtMi, frame, type WalkEntry } from "@/lib/walks";

const GENERIC = /^(Morning|Afternoon|Lunch|Evening|Night) (Walk|Hike)$/;

export function WalkCard({ walk }: { walk: WalkEntry }) {
  const W = 400, H = 260;
  const route = decodePolyline(walk.track);
  const { path } = frame([route], W, H, 22);
  const title = GENERIC.test(walk.name) ? fmtDate(walk.start_local) : walk.name;

  return (
    <article className="flex flex-col rounded-sm border border-rule bg-cream overflow-hidden">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full bg-cream-dark" role="img" aria-label={`Route of the walk on ${fmtDate(walk.start_local)}`}>
        <path d={path([route])} fill="none" stroke="#C65D3A" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs uppercase tracking-wide text-muted">
          {GENERIC.test(walk.name) ? walk.name : fmtDate(walk.start_local, "short")}
        </p>
        <h3 className="mt-1 text-charcoal font-semibold tracking-[-0.01em] leading-snug">{title}</h3>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
          <div>
            <dt className="text-muted text-xs">Distance</dt>
            <dd className="text-charcoal font-medium tabular-nums">{fmtMi(walk.distance)} mi</dd>
          </div>
          <div>
            <dt className="text-muted text-xs">Time</dt>
            <dd className="text-charcoal font-medium tabular-nums">{fmtDuration(walk.moving_time)}</dd>
          </div>
          <div>
            <dt className="text-muted text-xs">New streets</dt>
            <dd className="text-terracotta font-medium tabular-nums">+{fmtMi(walk.new_m)} mi</dd>
          </div>
        </dl>
        {walk.areas.length > 0 && (
          <p className="mt-4 text-sm text-charcoal-light leading-snug">{walk.areas.join(", ")}</p>
        )}
        <p className="mt-auto pt-5 flex gap-4 text-xs text-muted">
          <span>Download</span>
          <a className="underline underline-offset-4 decoration-rule hover:text-charcoal" href={`/walks/export/${walk.id}/square/`} download={`walk-${walk.start_local.slice(0, 10)}-square.png`}>
            Square
          </a>
          <a className="underline underline-offset-4 decoration-rule hover:text-charcoal" href={`/walks/export/${walk.id}/story/`} download={`walk-${walk.start_local.slice(0, 10)}-story.png`}>
            Story
          </a>
        </p>
      </div>
    </article>
  );
}
