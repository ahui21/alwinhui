import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { SiteAnalytics } from "@/components/SiteAnalytics";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const description =
  "Alwin Hui is a climate founder and community advocate born and raised in San Diego. Co-founder of Almunakh, early team at Proscia, and walking every street in the city.";

export const metadata: Metadata = {
  metadataBase: new URL("https://alwinhui.com"),
  title: {
    default: "Alwin Hui | Climate founder and community advocate in San Diego",
    template: "%s | Alwin Hui",
  },
  description,
  authors: [{ name: "Alwin Hui", url: "https://alwinhui.com" }],
  alternates: { canonical: "/" },
  openGraph: {
    title: "Alwin Hui",
    description,
    url: "/",
    siteName: "Alwin Hui",
    type: "profile",
    firstName: "Alwin",
    lastName: "Hui",
  },
  twitter: {
    card: "summary_large_image",
    title: "Alwin Hui",
    description,
  },
};

const person = {
  "@type": "Person",
  "@id": "https://alwinhui.com/#person",
  name: "Alwin Hui",
  url: "https://alwinhui.com",
  image: "https://alwinhui.com/images/GSBphoto-og.jpg",
  email: "mailto:alwin@alwinhui.com",
  sameAs: ["https://www.linkedin.com/in/alwin-hui"],
  jobTitle: "Co-founder",
  worksFor: { "@type": "Organization", name: "Almunakh", url: "https://almunakh.com" },
  homeLocation: { "@type": "Place", name: "San Diego, California" },
  alumniOf: [
    { "@type": "CollegeOrUniversity", name: "Johns Hopkins University" },
    { "@type": "CollegeOrUniversity", name: "Stanford University" },
  ],
  knowsAbout: ["Climate risk", "Climate tech venture capital", "Digital pathology", "Medical devices", "Aviation", "Public-private partnerships", "San Diego"],
  description,
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    person,
    { "@type": "WebSite", "@id": "https://alwinhui.com/#website", url: "https://alwinhui.com", name: "Alwin Hui", publisher: { "@id": "https://alwinhui.com/#person" } },
    { "@type": "ProfilePage", "@id": "https://alwinhui.com/#profile", url: "https://alwinhui.com", name: "Alwin Hui", mainEntity: { "@id": "https://alwinhui.com/#person" }, isPartOf: { "@id": "https://alwinhui.com/#website" } },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:bg-charcoal focus:text-cream focus:px-4 focus:py-2 focus:rounded-sm"
        >
          Skip to content
        </a>
        <Nav />
        <main id="main" className="flex-1">{children}</main>
        <Footer />
        <SiteAnalytics />
      </body>
    </html>
  );
}
