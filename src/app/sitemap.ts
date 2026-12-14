import type { MetadataRoute } from "next";
import { walksData } from "@/lib/walks";

const base = "https://alwinhui.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const walksUpdated = walksData.updated ? new Date(walksData.updated) : new Date();
  return [
    { url: `${base}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${base}/walks/`, lastModified: walksUpdated, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/now/`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/elections/`, changeFrequency: "monthly", priority: 0.7 },
    ...["", "2026/", "history/", "geography/", "candidates/", "methods/"].map((p) => ({
      url: `${base}/elections/san-diego/${p}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
