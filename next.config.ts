import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  // Match the old GitHub Pages site: /dir -> /dir/. The legacy folders copied into public/ at
  // build (see "prebuild") use relative links that need the trailing slash.
  trailingSlash: true,
  async headers() {
    // Keep the standalone /pokeredge/ app out of search results for Alwin's name.
    return [{ source: "/pokeredge/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
  async rewrites() {
    // after pages and public files: /x/ or /x/y/ -> public/x/y/index.html
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/:path+/", destination: "/:path+/index.html" }] };
  },
};

export default nextConfig;
