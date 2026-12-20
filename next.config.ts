import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

/** Hosts the site used to live on; they 308 to NEXT_PUBLIC_SITE_URL so old links and search results keep working. */
const LEGACY_HOSTS = ["global-ad-solutions.vercel.app"];

const siteUrl = (() => {
  try {
    return process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : null;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  async redirects() {
    if (!siteUrl) return [];
    return LEGACY_HOSTS.filter((host) => host !== siteUrl.hostname).map((host) => ({
      source: "/:path*",
      has: [{ type: "host" as const, value: host }],
      destination: `${siteUrl.origin}/:path*`,
      permanent: true,
    }));
  },
  serverExternalPackages: ["@react-pdf/renderer", "pptxgenjs"],
  outputFileTracingIncludes: {
    "/api/admin/proposals/[id]/[format]": ["./public/brand/**"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      ...(supabaseHost
        ? [{ protocol: "https" as const, hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
        : []),
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
};

export default nextConfig;
