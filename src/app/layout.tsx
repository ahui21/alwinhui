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

export const metadata: Metadata = {
  title: "Alwin Hui — Technology for Good",
  description:
    "I build things that help people — from cancer diagnostics to climate resilience to walking every street in San Diego.",
  openGraph: {
    title: "Alwin Hui",
    description:
      "I build things that help people — and I'm most interested in what we build next.",
    url: "https://alwinhui.com",
    type: "profile",
  },
  twitter: {
    card: "summary_large_image",
    title: "Alwin Hui",
    description:
      "I build things that help people — and I'm most interested in what we build next.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <Nav />
        <main className="flex-1">{children}</main>
        <Footer />
        <SiteAnalytics />
      </body>
    </html>
  );
}
