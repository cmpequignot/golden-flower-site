/** Central site content / config. */

/**
 * Canonical origin, used for metadataBase, canonical links, the sitemap, and
 * structured data. Override per-environment with NEXT_PUBLIC_SITE_URL (e.g. a
 * Vercel preview URL); the trailing slash is stripped so callers can always
 * append a path.
 */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.goldenflowermusic.com"
).replace(/\/+$/, "");

export const site = {
  name: "Golden Flower",
  tagline: "Orlando Progressive Jazz",
  bandcamp: "https://goldenflower.bandcamp.com/",
  spotify: "https://open.spotify.com/artist/5qjQkxkRMu89SMi5DinqAd",
  appleMusic: "https://music.apple.com/us/artist/golden-flower/567630055",
  socials: {
    instagram: "http://instagram.com/goldenflowermusic",
    facebook: "https://www.facebook.com/goldenflowermusic",
    youtube: "https://www.youtube.com/@GoldenFlowerMusic22",
  },
} as const;

/**
 * Canonical prose about the band, shared by the meta description, the
 * MusicGroup structured data, and /llms.txt so every consumer — search engine,
 * social card, or AI crawler — gets the same answer.
 */
export const bandDescription =
  "Golden Flower is a progressive jazz band based in Orlando, Florida, blending progressive rock, jazz, funk, South American and South Asian music, and electronic dance music into a sound of its own.";

/** The 1200x630 social share card (regenerate with scripts/make-og.mjs). */
export const ogImage = {
  url: "/og-band.jpg",
  width: 1200,
  height: 630,
  alt: "Golden Flower, a five-piece progressive jazz band from Orlando, Florida",
} as const;

/**
 * Open Graph fields every page should carry. Next.js does not deep-merge
 * metadata: a page that sets its own `openGraph` replaces the layout's whole
 * object, so pages must spread this in or they lose the share image.
 */
export const sharedOpenGraph = {
  type: "website" as const,
  siteName: site.name,
  locale: "en_US",
  images: [ogImage],
};

/** Same idea for X/Twitter, which is also replaced wholesale per page. */
export const sharedTwitter = {
  card: "summary_large_image" as const,
  images: [ogImage.url],
};

/** Facts used to build the MusicGroup structured data. */
export const bandFacts = {
  genre: "Progressive jazz",
  hometown: { city: "Orlando", state: "FL", region: "Florida", country: "US" },
  /** Venues and series the band is associated with — real-world anchors that
   *  help search engines and AI assistants place the band in a local scene. */
  venues: [
    "The Nook on Robinson",
    "Dr. Phillips Center for the Performing Arts",
    "City Arts Orlando",
    "Orlando Fringe Festival",
    "Timucua Arts Foundation",
  ],
} as const;

export const members = [
  { name: "Caitlin Pequignot", role: "Violin, Effects" },
  { name: "Shawn Villanueva", role: "Trumpet, Flugelhorn, Effects" },
  { name: "Patrick Moreno", role: "Rhodes, Piano, Effects" },
  { name: "Brandon Kyle Miller", role: "Upright Bass, Electric Bass, Effects" },
  { name: "Cameron Gholami", role: "Drums, Percussion" },
] as const;

export const album = {
  title: "Are You Even Awake?",
  year: 2025,
  label: "Romantic Poker Records",
  buyUrl: "https://goldenflower.bandcamp.com/album/are-you-even-awake",
  /**
   * The track the home page player plays (the CD spins along). `src` is the
   * MP3 in /public; with none set, there is no player.
   */
  featuredTrack: {
    title: "Who Are the People?",
    src: "/album/who-are-the-people.mp3" as string | null,
  },
} as const;

/**
 * Photos for the home page gallery, in order. Files live in /public/gallery.
 * Each is cropped in the strip to a wide (3:2) or tall (4:5) frame, set by
 * `shape`; alternate them for an editorial rhythm. `focus` is the CSS
 * object-position that keeps the subject in frame.
 */
export const gallery: {
  src: string;
  shape: "wide" | "tall";
  focus?: string;
  alt: string;
}[] = [
  { src: "/gallery/bow.webp", shape: "wide", focus: "50% 70%", alt: "The five members of Golden Flower taking a bow on stage, the pianist waving" },
  { src: "/gallery/stage-violin.webp", shape: "tall", focus: "50% 30%", alt: "Golden Flower's violinist in a gold sequined dress playing violin on stage" },
  { src: "/gallery/keys.webp", shape: "wide", focus: "55% 30%", alt: "Golden Flower's keyboardist in sunglasses playing a Hohner Pianet outdoors" },
  { src: "/gallery/stage-bass.webp", shape: "tall", focus: "45% 30%", alt: "Golden Flower's bassist playing electric bass beside his upright bass" },
  { src: "/gallery/blue-bamboo.webp", shape: "wide", focus: "50% 60%", alt: "Golden Flower performing under blue stage lights" },
  { src: "/gallery/drums.webp", shape: "tall", focus: "60% 35%", alt: "Golden Flower's drummer playing an outdoor set at sunset" },
  { src: "/gallery/stage-trumpet.webp", shape: "wide", focus: "60% 40%", alt: "Golden Flower's trumpeter playing a muted trumpet, the violinist behind him" },
  { src: "/gallery/fringe.webp", shape: "tall", focus: "60% 45%", alt: "Golden Flower performing in a tent under purple and red lights" },
  { src: "/gallery/stage-keys.webp", shape: "wide", focus: "50% 35%", alt: "Golden Flower's keyboardist playing a Hohner Pianet in front of a grand piano" },
  { src: "/gallery/bass.webp", shape: "tall", focus: "50% 25%", alt: "Golden Flower's bassist playing a six-string electric bass outdoors" },
  { src: "/gallery/listening-room.webp", shape: "wide", focus: "50% 55%", alt: "Golden Flower playing in a small venue under string lights" },
  { src: "/gallery/violin.webp", shape: "tall", focus: "45% 25%", alt: "Golden Flower's violinist playing electric violin outdoors" },
  { src: "/gallery/stage-drums.webp", shape: "wide", focus: "60% 40%", alt: "Golden Flower's drummer playing between a blue curtain and a wood-panelled wall" },
];
