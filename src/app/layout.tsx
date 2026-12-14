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
    images: [{ url: "/images/GSBphoto-og.jpg", width: 1200, height: 1200, alt: "Alwin Hui" }],
  },
  twitter: {
    card: "summary",
    title: "Alwin Hui",
    description,
    images: ["/images/GSBphoto-og.jpg"],
  },
};

const person = {
  "@context": "https://schema.org",
  "@type": "Person",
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }}
        />
        <Nav />
        <main className="flex-1">{children}</main>
        <Footer />
        <SiteAnalytics />
      </body>
    </html>
  );
}
