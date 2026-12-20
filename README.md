# alwinhui.com

Personal website for Alwin Hui. Built with Next.js 16, Tailwind CSS 4, and Framer Motion.

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

1. Push this repo to GitHub
2. Import the repo at [vercel.com/new](https://vercel.com/new)
3. Vercel auto-detects Next.js — no config needed
4. Add custom domain `alwinhui.com` in Vercel project settings → Domains
5. Update DNS: point `alwinhui.com` A records to Vercel's IPs (Vercel will show the exact records)

## Where to update content

| Content | File |
|---------|------|
| Now page bullets | `src/app/now/page.tsx` — edit `NOW_ITEMS` array and `LAST_UPDATED` |
| Social URLs | `src/components/Contact.tsx` — replace `href="#"` placeholders |
| Email signup endpoint | `src/components/EmailSignup.tsx` — replace stub with ConvertKit/Buttondown |
| Portrait image | Replace `public/GSBphoto.jpg` and update `src/components/Hero.tsx` |
| Walks tracker | generated: `src/data/walks.json` (see Walks below) |

## Structure

```
src/
  app/
    page.tsx          Home (long-scroll: Hero → About → Walks → Contact)
    walks/page.tsx    Dedicated walks page
    now/page.tsx      /now page (easy to update)
    layout.tsx        Root layout (nav + footer)
    globals.css       Tailwind theme tokens + base styles
  components/
    Nav.tsx           Sticky nav with blur
    Hero.tsx          Hero section
    About.tsx         About section (Who I am, What I've built, What I believe)
    WalksPreview.tsx  Walks preview for home page
    Contact.tsx       Contact + social icons + email signup
    Footer.tsx        Minimal footer
    ScrollReveal.tsx  Framer Motion scroll-in wrapper
    ImagePlaceholder.tsx  Placeholder for images
    EmailSignup.tsx   Email capture form (stubbed backend)
```

## Walks

`/walks` shows every San Diego street walked, from Strava, with coverage per city community planning area, a card per walk, and PNG exports for social (`/walks/export/{all|<walk id>}/{square|story}/`, 1080×1080 and 1080×1920).

```
data/streets.json.gz        street network the coverage is measured against (committed)
src/data/walks.json         public output of the sync (committed, rewritten nightly)
scripts/walks/sync.ts       Strava -> coverage -> src/data/walks.json
scripts/walks/coverage.ts   matches tracks to street edges (25 m radius, 60% of an edge)
scripts/walks/check.ts      self-check: npm run walks:check
scripts/walks/hide.ts       hide walks on the site: npm run walks:hide -- list | <id>... | show <id>...
.github/workflows/walks-sync.yml   nightly sync; commits walks.json when it changes
```

**Nightly refresh.** Create a Strava API app (strava.com/settings/api), authorize it once with scope `activity:read` to get a refresh token, then add repo secrets `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_REFRESH_TOKEN`. The workflow runs at 10:17 UTC and on demand (`gh workflow run walks-sync.yml`). Raw tracks live only in the Actions cache and `.data/strava/` locally.

**Privacy.** Before anything is written: walks set to "Only You" on Strava are dropped, walks listed in the `WALKS_HIDDEN` secret are dropped, and 300 m is cut from both ends of every track. Hidden ids are never committed, since on a public repo they would point to the walk on Strava. Git history keeps earlier versions of `walks.json`, so a walk hidden after it was published stays in history.

**Rebuilding the street network** (rarely; OSM changes slowly):

```bash
curl -A agent-local --data-urlencode 'data=[out:json][timeout:300];way["highway"~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|primary_link|secondary_link|tertiary_link)$"]["access"!~"private|no"](32.53,-117.29,33.12,-116.90);out geom qt;' https://overpass-api.de/api/interpreter -o osm.json
curl -o cpa.geojson https://seshat.datasd.org/gis_community_planning_districts/cmty_plan_datasd.geojson
node scripts/walks/build-streets.ts osm.json cpa.geojson && npm run walks:sync
```

### Walk planner (`/walks/admin`, private)

Progress by street node, neighborhood by neighborhood, and a planner: pick a neighborhood and a time, get a loop back to the car with fire stations, city work yards and landmarks on the way.

```
data/graph.json.gz           walking graph and street nodes (scripts/walks/build-graph.ts)
data/places.json             fire stations, landmarks, neighborhood stories, each with its source (build-places.ts)
data/campaign.json.gz        the whole city split into loops of up to 11 miles (plan-city.ts, ~30 min)
src/lib/walkplan/solver.ts   the optimizer: one tour, cut into loops, refined by ruin and recreate
src/lib/walkplan/plan.ts     turns it into today's loop plus every loop needed after it
src/lib/walkAdmin/           sign-in, private storage, Strava sync, progress
npm run walks:check-plan     self-check; add a neighborhood and miles to test a real one: -- University 6
```

"Today's" loop is chosen for the least total walking, today and later, not just the most nodes today. Street nodes follow the rule CityStrides uses, worked out from OpenStreetMap tags (`counts` in `build-graph.ts`). Checked on 2026-12-19 against a one-time list collected with CityStrides' permission: 99.9% of its nodes are found, with 0.2% extra. The app never queries CityStrides.

Environment: `WALKS_ADMIN_PASSWORD` (12+ characters; the page stays locked without it), a Redis store (`KV_REST_API_URL`, `KV_REST_API_TOKEN`), and for the "Get most recent updates" button `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_REFRESH_TOKEN` (scope `activity:read_all`). Full tracks show where walks start, so they live only in Redis and in `.data/walks-admin/` locally, never in git. `node scripts/walks/upload-activities.ts` copies the local file to Redis.

**"Get most recent updates" button.** With the `STRAVA_*` variables it uses the Strava API. Without them, on a local copy with no Redis, it runs `npm run walks:pull`, which asks Strava through Claude's connection and adds new walks to the local file. The live site can't run Claude, so it needs the Strava API app.

**Parking and stations.** A parking spot you set is snapped to the nearest street corner, and today's loop is built around it (`park` in `plan.ts`, `pin` in `solver.ts`). Fire stations and city work yards count only when checked off by hand (Redis `walks:stations`, or `.data/walks-admin/stations.json` locally); walking past one doesn't count, so unvisited stations stay in the plans.

To rebuild the graph, get these from Overpass for the box `(32.53,-117.29,33.12,-116.90)`, then rerun `plan-city.ts`, because the plan refers to graph nodes by number:

- `osm.json`: `way["highway"~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|footway|path|steps|track|primary_link|secondary_link|tertiary_link)$"]`, with `out body;node(w);out skel;`
- `osm-extra.json`: `way["highway"~"^(service|trunk|road|busway|construction|raceway)$"]["name"]` and `way["highway"~"^(cycleway|bridleway)$"]`, same output
- `city.json`: `relation["boundary"="administrative"]["admin_level"="8"]["name"="San Diego"]`, with `out geom`
- `schools.json`: `way["amenity"="school"]`, with `out geom`

```
node scripts/walks/build-graph.ts cpa.geojson schools.json city.json osm.json osm-extra.json
```

City work yards come from the city's [Municipal Facilities Inventory](https://www.sandiego.gov/sites/default/files/appendix-iia-municipal-facilities-inventory.pdf) and [building data](https://data.sandiego.gov/datasets/fci-city-buildings/). They were added to `data/places.json` by hand on 2026-12-20, under `stations` with `kind` `yard`.

Divided roads mapped as two carriageways count twice. Streets on port, airport and military land belong to the nearest neighborhood. Streets with no public way in still count, but have no edges, so no route uses them; the page lists them.

## Legacy static site

The old GitHub Pages folders (`pokeredge/`, `elections/`, `CS448-*`, `OLD/`, …) stay at the repo root and are copied into `public/` by `npm run prebuild`, so their URLs keep working on Vercel.
