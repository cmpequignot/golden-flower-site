import Image from "next/image";
import Link from "next/link";
import { site } from "@/lib/site";

function IconInstagram() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </svg>
  );
}
function IconFacebook() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden>
      <path d="M13.5 21v-7h2.4l.4-2.9h-2.8V9.2c0-.85.24-1.43 1.46-1.43H16V5.2A19 19 0 0 0 13.9 5c-2.1 0-3.5 1.28-3.5 3.63V11H8v2.9h2.4V21h3.1Z" />
    </svg>
  );
}
function IconYouTube() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden>
      <path d="M22 12s0-3.3-.42-4.88a2.55 2.55 0 0 0-1.8-1.8C18.2 4.9 12 4.9 12 4.9s-6.2 0-7.78.42a2.55 2.55 0 0 0-1.8 1.8C2 8.7 2 12 2 12s0 3.3.42 4.88a2.55 2.55 0 0 0 1.8 1.8C5.8 19.1 12 19.1 12 19.1s6.2 0 7.78-.42a2.55 2.55 0 0 0 1.8-1.8C22 15.3 22 12 22 12ZM10 15.1V8.9l5.2 3.1-5.2 3.1Z" />
    </svg>
  );
}

function IconSpotify() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.2 9.6c3.2-1 6.9-.7 9.6.9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7.8 12.6c2.7-.8 5.6-.5 7.9.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M8.4 15.4c2.1-.6 4.3-.4 6.1.6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
function IconAppleMusic() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10.5 15.5V8.2l5.5-1.2v7.2" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="9" cy="15.6" r="1.6" fill="currentColor" />
      <circle cx="14.5" cy="14.4" r="1.6" fill="currentColor" />
    </svg>
  );
}

export default function Header() {
  return (
    <header className="sticky top-0 z-50 h-[var(--header-h)] border-b border-line/70 bg-paper/85 backdrop-blur">
      {/* Three columns, the outer two equal: the logo sits at the page's
          centre whatever the widths of the links either side. */}
      <nav className="mx-auto grid h-full max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 sm:px-8">
        <Link
          href="/shows"
          className="justify-self-start text-xs font-semibold uppercase tracking-[0.2em] text-ink-soft transition-colors hover:text-blue"
        >
          Shows
        </Link>

        <Link href="/" aria-label="Golden Flower — home" className="shrink-0">
          <Image
            src="/logo.png"
            alt="Golden Flower"
            width={960}
            height={354}
            priority
            className="h-9 w-auto sm:h-10"
          />
        </Link>

        <div className="flex items-center gap-4 justify-self-end">
          <div className="hidden items-center gap-3 text-ink-soft sm:flex">
            <a
              href={site.socials.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="transition-colors hover:text-blue"
            >
              <IconInstagram />
            </a>
            <a
              href={site.socials.facebook}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="transition-colors hover:text-blue"
            >
              <IconFacebook />
            </a>
            <a
              href={site.socials.youtube}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              className="transition-colors hover:text-blue"
            >
              <IconYouTube />
            </a>
            <a
              href={site.spotify}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Spotify"
              className="transition-colors hover:text-blue"
            >
              <IconSpotify />
            </a>
            <a
              href={site.appleMusic}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Apple Music"
              className="transition-colors hover:text-blue"
            >
              <IconAppleMusic />
            </a>
          </div>
          <a
            href={site.bandcamp}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-blue px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-blue transition-colors hover:bg-blue hover:text-paper"
          >
            Listen
          </a>
        </div>
      </nav>
    </header>
  );
}
