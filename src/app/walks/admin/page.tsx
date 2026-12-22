import type { Metadata } from "next";
import { Dashboard } from "@/components/walks/admin/Dashboard";
import { configured, isAdmin } from "@/lib/walkAdmin/auth";
import { progress } from "@/lib/walkAdmin/progress";
import { loadGraph } from "@/lib/walkplan/graph";
import { canPull, stravaReady } from "@/lib/walkAdmin/strava";

export const metadata: Metadata = { title: "Walk planner", robots: { index: false, follow: false }, alternates: { canonical: null } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ wrong?: string }> }) {
  if (!(await isAdmin())) {
    const { wrong } = await searchParams;
    return (
      <section className="mx-auto max-w-sm px-6 pt-40 pb-24">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Walk planner</h1>
        {configured() ? (
          <form action="/walks/admin/api/login/" method="post" className="mt-6 space-y-4">
            <label htmlFor="password" className="block text-sm text-muted">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required autoFocus aria-describedby={wrong ? "wrong" : undefined}
              className="h-11 w-full rounded-sm border border-rule bg-white px-3 text-base" />
            {wrong && <p id="wrong" role="alert" className="text-sm text-terracotta">That password didn&rsquo;t match. Try again.</p>}
            <button className="h-11 w-full rounded-sm bg-terracotta font-medium text-white hover:bg-terracotta-hover">Sign in</button>
          </form>
        ) : (
          <p className="mt-4 text-muted">Locked. Set WALKS_ADMIN_PASSWORD (12 characters or more) to open it.</p>
        )}
      </section>
    );
  }
  const p = await progress();
  return <Dashboard data={{ areas: p.areas, stations: p.stations, activities: p.activities, mph: p.mph, closed: loadGraph().closed ?? [] }} strava={stravaReady() || canPull()} />;
}
