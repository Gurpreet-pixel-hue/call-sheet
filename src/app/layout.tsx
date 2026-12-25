import type { Metadata, Viewport } from "next";
import { Archivo, Big_Shoulders, Hanken_Grotesk } from "next/font/google";
import { DESIGN } from "@/lib/design";
import "./globals.css";

const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-text" });
const poster = Big_Shoulders({ subsets: ["latin"], variable: "--font-poster", adjustFontFallback: false });
const wide = Archivo({ subsets: ["latin"], variable: "--font-wide", axes: ["wdth"], preload: false });

const description = "What goes out next, and what is still missing. A release tracker for films and songs.";
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(site ? `https://${site}` : "http://localhost:3000"),
  title: { default: "Call Sheet", template: "%s, Call Sheet" },
  description,
  openGraph: { title: "Call Sheet", description, type: "website", images: [`/og-${DESIGN}.png`] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: DESIGN === "b" ? "#1a191a" : "#b93320" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-design={DESIGN} className={`${hanken.variable} ${poster.variable} ${wide.variable}`}>
      <body>{children}</body>
    </html>
  );
}
