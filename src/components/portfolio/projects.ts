export type Project = {
  id: string;
  name: string;
  tagline: string;
  blurb: string;
  role: string;
  detail: string;
  links?: { label: string; href: string }[];
  screenshots?: { src: string; caption: string }[];
  accent: "terracotta" | "sage" | "charcoal" | "indigo";
  years?: string;
};

export const projects: Project[] = [
  {
    id: "almunakh",
    name: "Almunakh",
    tagline: "Turning climate uncertainty into business resilience.",
    blurb:
      "AI platform translating climate data into operational decisions for airlines, retail, and tourism.",
    role: "Co-founder",
    years: "2025 — present",
    accent: "sage",
    detail:
      "Almunakh is a climate-intelligence platform that turns satellite, weather, and historical loss data into real-time risk assessments for businesses with physical exposure. We started with airlines — where a single weather event can cascade into millions in delays — and have expanded into retail and tourism. The product pairs predictive modeling with an executive dashboard that shows how exposure changes day-to-day, surfaces early warnings, and recommends adaptive strategies. I'm building this from the ground up: shaping the product, the early model architecture, and the first customer relationships.",
    links: [
      { label: "almunakh.com", href: "https://almunakh.com" },
    ],
  },
  {
    id: "proscia",
    name: "Proscia",
    tagline: "Rewiring pathology for precision medicine.",
    blurb:
      "AI-powered digital pathology platform used by 12,000+ pathologists and 16 of the top 20 pharmas.",
    role: "Early founding team",
    years: "2014 — 2018",
    accent: "terracotta",
    detail:
      "Proscia builds Concentriq — an enterprise digital pathology platform that helps pathologists and life-sciences teams find cancer faster and more accurately. As an early member of the founding team, I helped take the company from a Hopkins dorm-room idea to an FDA-cleared diagnostic product used daily across major pharmas, CROs, and academic medical centers. My work spanned product, early engineering, and the first commercial relationships. Proscia was rated #1 by customers in the 2026 Best in KLAS awards.",
    links: [
      { label: "proscia.com", href: "https://proscia.com" },
    ],
  },
  {
    id: "pokeredge",
    name: "PokerEdgeAI",
    tagline: "A live edge for the poker games I'm in.",
    blurb:
      "Personal hand-history analytics dashboard — leak detection, opponent profiles, live game tracking.",
    role: "Solo build",
    years: "2025 — present",
    accent: "charcoal",
    detail:
      "PokerEdgeAI is a personal analytics tool I built to crush the home games and live cash games I play. It ingests hand histories from PokerNow and PokerStars, parses them into a Postgres schema, and surfaces the things that actually move win-rate: opponent tendency profiles, leak identification across positions and street types, profit curves, and a live hand-replayer for post-session review. The stack is React/Vite + Express + Prisma on Railway. I treat it as both a useful product and a sandbox for trying new ideas — it's where I try the next pattern before introducing it elsewhere.",
    links: [
      { label: "Open the dashboard", href: "/pokeredge/" },
    ],
  },
  {
    id: "kubanda",
    name: "Kubanda Cryotherapy",
    tagline: "Breast cancer treatment for the rest of the world.",
    blurb:
      "Low-cost cryoablation device for women in rural communities — under 6% the cost of existing options.",
    role: "Co-founder",
    years: "2016 — 2018",
    accent: "indigo",
    detail:
      "Kubanda — Zulu for \"cold\" — is a cryotherapy device designed to make breast cancer treatment accessible in low-resource settings, where most women diagnosed with breast cancer never reach a treatment option that exists in the developed world. We engineered a system that uses widely available carbon-dioxide cartridges instead of liquid nitrogen, delivering effective tumor ablation at under 6% the cost of existing devices. The work won the Lemelson-MIT student prize, and the technology has continued through clinical trials and field deployment in sub-Saharan Africa. I worked on the founding team across engineering, clinical strategy, and early partnerships.",
  },
];
