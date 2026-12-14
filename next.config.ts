import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  // Match the old GitHub Pages site: /dir -> /dir/. The legacy folders copied into public/ at
  // build (see "prebuild") use relative links that need the trailing slash.
  trailingSlash: true,
  async headers() {
    // Keep the standalone /pokeredge/ app out of search results for Alwin's name.
    // Also keep the District 5 and 6 briefings and the pre-2020 site (/OLD/) out of search; the rest of /elections/ stays public.
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return ["/pokeredge/:path*", "/elections/d5/:path*", "/elections/kentlee/:path*", "/OLD/:path*"].map((source) => ({ source, headers: noindex }));
  },
  async rewrites() {
    // after pages and public files: /x/ or /x/y/ -> public/x/y/index.html
    // iOS and some crawlers ask for these fixed paths before reading the page's icon tags.
    const touchIcon = ["/apple-touch-icon.png", "/apple-touch-icon-precomposed.png"].map((source) => ({ source, destination: "/apple-icon.png" }));
    return { beforeFiles: [], afterFiles: touchIcon, fallback: [{ source: "/:path+/", destination: "/:path+/index.html" }] };
  },
};

export default nextConfig;
