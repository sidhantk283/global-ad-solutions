import type { Metadata, Viewport } from "next";
import { Inter, Oswald } from "next/font/google";
import { SITE_URL } from "@/lib/env";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Global Ad Solution | Billboard & Hoarding Advertising in Goa",
    template: "%s | Global Ad Solution",
  },
  description:
    "Explore premium billboard and hoarding advertising locations across Goa. Check live availability, sizes, prices and photos, and enquire instantly.",
  keywords: ["billboard advertising Goa", "hoardings Goa", "outdoor advertising Goa", "OOH Goa", "bus stop advertising Goa", "Global Ad Solution"],
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Global Ad Solution",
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
