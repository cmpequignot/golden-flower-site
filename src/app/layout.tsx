import type { Metadata } from "next";
import { Fraunces, Inter, Newsreader, Space_Grotesk } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import { sharedOpenGraph, sharedTwitter, siteUrl } from "@/lib/site";
import { musicGroupJsonLd, webSiteJsonLd } from "@/lib/structured-data";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

// Serif that echoes the album wordmark — reserved for the brand name.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
  axes: ["opsz", "SOFT", "WONK"],
});

// Reading serif for long-form copy (the bio): sturdy at text sizes, and
// close enough in spirit to Fraunces to sit under it.
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  display: "swap",
  style: ["normal", "italic"],
  axes: ["opsz"],
});

/** Kept under ~160 characters so search engines show it without truncating. */
const description =
  "Progressive jazz band from Orlando, Florida — prog rock, funk, and South American and South Asian influences. Debut album Are You Even Awake? out now.";

export const metadata: Metadata = {
  // Lets every other metadata field below use a relative path.
  metadataBase: new URL(siteUrl),
  title: {
    default: "Golden Flower — Orlando Progressive Jazz Band",
    template: "%s — Golden Flower",
  },
  description,
  applicationName: "Golden Flower",
  keywords: [
    "Golden Flower",
    "progressive jazz",
    "prog jazz",
    "jazz fusion",
    "Orlando jazz",
    "Orlando live music",
    "Florida jazz band",
    "Are You Even Awake?",
  ],
  // No canonical here on purpose: the layout's value is inherited by every
  // page that doesn't set its own (including the 404), which would declare
  // them all duplicates of the home page. Each page sets its own canonical.
  openGraph: {
    ...sharedOpenGraph,
    url: "/",
    title: "Golden Flower — Orlando Progressive Jazz Band",
    description,
  },
  twitter: {
    ...sharedTwitter,
    title: "Golden Flower — Orlando Progressive Jazz Band",
    description,
  },
  // No index/follow here: those are the default, and stating them in the root
  // layout leaks into the 404 page, which then says both "index" and the
  // "noindex" Next.js adds for 404s. Only the Google preview limits are set.
  robots: {
    // Let Google use a full-size image and an unclipped snippet — both feed
    // rich results and AI overviews.
    googleBot: {
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${fraunces.variable} ${newsreader.variable} h-full`}
    >
      <body className="min-h-full flex flex-col">
        {/* Site-wide entity data: who the band is, and what this site is. */}
        <JsonLd data={musicGroupJsonLd()} />
        <JsonLd data={webSiteJsonLd()} />
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
