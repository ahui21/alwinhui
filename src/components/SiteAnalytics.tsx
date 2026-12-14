"use client";

import { Analytics } from "@vercel/analytics/next";

// Visit any page with ?notrack once on a device to stop counting it; ?track undoes it.
const KEY = "alwinhui-notrack";

export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const params = new URLSearchParams(window.location.search);
        if (params.has("notrack")) localStorage.setItem(KEY, "1");
        if (params.has("track")) localStorage.removeItem(KEY);
        return localStorage.getItem(KEY) ? null : event;
      }}
    />
  );
}
