"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { gallery } from "@/lib/site";

/*
  Editorial photo strip: one row of photos at a shared height, each at its
  own aspect ratio, running edge to edge of the screen. The first photo lines
  up with the page's content column and the next ones peek in from the right.
  Arrows step one photo at a time (the strip also swipes and scrolls);
  scroll-snap keeps a photo's left edge on the column line.
*/

const pad = (n: number) => String(n).padStart(2, "0");

export default function Gallery() {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  // The current photo is the one whose left edge is nearest the snap line.
  const sync = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const line = el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).scrollPaddingLeft || "0");
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((child, i) => {
      const d = Math.abs(child.getBoundingClientRect().left - line);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 2;
    setIndex(end ? gallery.length - 1 : best);
    setAtStart(el.scrollLeft <= 2);
    setAtEnd(end);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      el.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [sync]);

  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const target = el.children[Math.max(0, Math.min(gallery.length - 1, index + dir))] as HTMLElement;
    const line = el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).scrollPaddingLeft || "0");
    el.scrollBy({ left: target.getBoundingClientRect().left - line, behavior: "smooth" });
  };

  const arrow =
    "grid h-11 w-11 place-items-center rounded-full border border-ink/25 text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-30";

  return (
    <section aria-labelledby="gallery-title" className="bg-paper py-16 sm:py-24">
      <div className="mx-auto flex max-w-6xl items-end justify-between gap-6 px-5 sm:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-teal">
            Gallery
          </p>
          <h2
            id="gallery-title"
            className="mt-2 font-serif text-4xl font-semibold text-blue sm:text-5xl"
          >
            On Stage
          </h2>
        </div>
        <div className="flex items-center gap-5">
          <p
            aria-live="polite"
            className="hidden font-serif text-lg tabular-nums text-ink-soft sm:block"
          >
            <span className="text-ink">{pad(index + 1)}</span>
            <span className="mx-1.5 text-ink/30">/</span>
            {pad(gallery.length)}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => go(-1)} disabled={atStart} aria-label="Previous photo" className={arrow}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <button type="button" onClick={() => go(1)} disabled={atEnd} aria-label="Next photo" className={arrow}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Left inset matches the max-w-6xl column (72rem) plus its padding. */}
      <ul
        ref={track}
        tabIndex={0}
        aria-label="Photos of Golden Flower performing"
        className="mt-10 flex items-start snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-[var(--inset)] [--inset:max(1.25rem,calc((100vw-72rem)/2+1.25rem))] [scroll-padding-inline:var(--inset)] [scrollbar-width:none] focus-visible:outline-none sm:gap-4 sm:[--inset:max(2rem,calc((100vw-72rem)/2+2rem))] [&::-webkit-scrollbar]:hidden"
      >
        {gallery.map((photo, i) => (
          <li key={photo.src} className="flex-none snap-start">
            <figure>
              {/* Phones: 4:3 or 4:5 frames sized to the screen width, so a
                  group shot isn't squeezed into a tall frame. Larger screens:
                  one shared height, 3:2 or 4:5 frames. */}
              <div
                className={`relative overflow-hidden bg-paper-alt sm:h-[min(64vh,36rem)] sm:w-auto ${
                  photo.shape === "wide"
                    ? "aspect-[4/3] w-[86vw] sm:aspect-[3/2]"
                    : "aspect-[4/5] w-[70vw] sm:aspect-[4/5]"
                }`}
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes={photo.shape === "wide" ? "(max-width: 640px) 86vw, 56rem" : "(max-width: 640px) 70vw, 30rem"}
                  className="object-cover"
                  style={{ objectPosition: photo.focus }}
                />
              </div>
              <figcaption className="mt-3 flex gap-3 text-xs uppercase tracking-[0.2em] text-ink-soft">
                <span className="font-semibold text-ink">{pad(i + 1)}</span>
                {photo.caption && <span>{photo.caption}</span>}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
