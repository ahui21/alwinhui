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
  image: { src: string; alt: string; position?: string };
};

export const projects: Project[] = [
  {
    id: "almunakh",
    name: "Almunakh",
    tagline: "Climate risk data for businesses exposed to the weather.",
    blurb: "Climate risk platform that turns climate data into operating decisions for airlines, retail, and tourism.",
    role: "Co-founder",
    years: "2025–present",
    accent: "sage",
    image: { src: "/projects/almunakh.webp", alt: "A field worker in a hard hat taking notes on a clipboard under storm clouds", position: "30% center" },
    detail: "Almunakh turns satellite, weather, and historical loss data into risk assessments for businesses whose operations are exposed to the weather. We started with airlines, where a single weather event can cascade into millions of dollars in delays, and have since expanded into retail and tourism. The product pairs predictive models with an executive dashboard that shows how exposure changes day to day, flags early warnings, and recommends ways to adapt. As a co-founder, I’m building it from the ground up, from the product and early model architecture to our first customer relationships.",
    links: [{"label": "almunakh.com", "href": "https://almunakh.com"}],
  },
  {
    id: "proscia",
    name: "Proscia",
    tagline: "Digital pathology for faster, more accurate cancer diagnosis.",
    blurb: "AI-powered digital pathology platform used by 12,000+ pathologists and 16 of the top 20 pharma companies.",
    role: "Early founding team",
    years: "2014–2018",
    accent: "terracotta",
    image: { src: "/projects/proscia.webp", alt: "Proscia’s Concentriq platform scoring PD-L1 expression on a tissue sample" },
    detail: "Proscia builds Concentriq, an enterprise digital pathology platform that helps pathologists and life sciences teams detect cancer faster and more accurately. As part of the early founding team, I helped take the company from an idea in a Johns Hopkins dorm room to an FDA-cleared product used every day by pharma companies, CROs, and academic medical centers. My work spanned product, early engineering, and the first commercial relationships. In 2026, customers rated Proscia #1 in the Best in KLAS awards.",
    links: [{"label": "proscia.com", "href": "https://proscia.com"}],
  },
  {
    id: "elections",
    name: "San Diego Elections",
    tagline: "How San Diego votes, and how that has changed since 1976.",
    blurb: "A data project that places certified precinct results on 104 San Diego cities and neighborhoods, from 1976 to 2026.",
    role: "Creator",
    years: "2026",
    accent: "charcoal",
    image: { src: "/projects/elections.webp", alt: "Bubble map of San Diego County cities and neighborhoods, shaded by two-party vote margin", position: "left center" },
    detail: "This data project starts from certified results, places precinct votes on real neighborhoods, traces them across decades, and checks every total against the official count. In 2004, San Diego County voted Republican for president. By 2024, it gave the Democrat a double-digit win, and in 2026, it produced the widest Democratic margin for governor of the 13 general elections since 1978. Across five pages, I follow that change through 104 cities and neighborhoods, then go down the ballot to turnout, local measures, and individual candidates.",
    links: [{ label: "Explore the project", href: "/elections/" }],
  },
  {
    id: "kubanda",
    name: "Kubanda Cryotherapy",
    tagline: "Low-cost breast cancer treatment for low-resource settings.",
    blurb: "Cryoablation device for women in rural communities, at under 6% of the cost of existing options.",
    role: "Co-founder",
    years: "2016–2018",
    accent: "indigo",
    image: { src: "/projects/kubanda.webp", alt: "A clinician using the Kubanda Cryotherapy device while two team members watch", position: "center 30%" },
    detail: "Kubanda (Zulu for “cold”) is a cryotherapy device designed to make breast cancer treatment accessible in low-resource settings, where most women diagnosed with breast cancer never reach the treatment options available in wealthier countries. Instead of liquid nitrogen, our system uses widely available carbon dioxide cartridges, which brings the cost of tumor ablation to under 6% of existing devices. The work won the Lemelson-MIT Student Prize, and the technology has since moved through clinical trials and field deployment in sub-Saharan Africa. I worked on the founding team across engineering, clinical strategy, and early partnerships.",
  },
];
