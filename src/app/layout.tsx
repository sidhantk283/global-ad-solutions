import type { Metadata, Viewport } from "next";
import { Inter, Oswald } from "next/font/google";
import { BRAND } from "@/lib/brand";
import { SITE_URL } from "@/lib/env";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${BRAND.name} | ${BRAND.tagline}`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Discover premium hoardings, billboards and bus shelter advertising across North and South Goa. Check availability, sizes, prices and photos, and enquire instantly.",
  keywords: [
    "outdoor advertising Goa",
    "hoardings Goa",
    "billboard advertising Goa",
    "bus shelter advertising Goa",
    "bus stop advertising Goa",
    "airport hoardings Goa",
    "OOH Goa",
    BRAND.name,
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: BRAND.name,
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${oswald.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
