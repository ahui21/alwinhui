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
| Walks tracker | `src/app/walks/page.tsx` — replace placeholder div |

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
