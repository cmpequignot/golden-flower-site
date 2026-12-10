"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { gallery } from "@/lib/site";

/*
  Editorial photo strip: one row of photos at a shared height, each in a wide
  or tall frame, running edge to edge of the page and butting up against the
  sections above and below. Arrows sit at the vertical middle of each side,
  over a soft dark gradient, and step one photo at a time (the strip also
  swipes and scrolls); scroll-snap keeps a photo's left edge on the page edge.
*/

export default function Gallery() {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  // The current photo is the one whose left edge is nearest the strip's.
  const sync = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const edge = el.getBoundingClientRect().left;
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((child, i) => {
      const d = Math.abs(child.getBoundingClientRect().left - edge);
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
    const target = el.children[
      Math.max(0, Math.min(gallery.length - 1, index + dir))
    ] as HTMLElement;
    el.scrollBy({
      left: target.getBoundingClientRect().left - el.getBoundingClientRect().left,
      behavior: "smooth",
    });
  };

  const arrow =
    "absolute top-1/2 z-10 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/60 text-white backdrop-blur-[2px] transition-[background-color,color,opacity] hover:bg-white hover:text-ink disabled:pointer-events-none disabled:opacity-0";

  return (
    <section aria-label="Photos of Golden Flower performing" className="relative bg-ink">
      <ul
        ref={track}
        tabIndex={0}
        className="flex snap-x snap-mandatory gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:outline-none [&::-webkit-scrollbar]:hidden"
      >
        {gallery.map((photo) => (
          <li
            key={photo.src}
            className={`relative h-[min(64vh,95vw,38rem)] flex-none snap-start ${
              photo.shape === "wide" ? "aspect-[3/2]" : "aspect-[4/5]"
            }`}
          >
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              sizes={photo.shape === "wide" ? "(max-width: 640px) 145vw, 57rem" : "(max-width: 640px) 76vw, 30rem"}
              className="object-cover"
              style={{ objectPosition: photo.focus }}
            />
          </li>
        ))}
      </ul>

      {/* Darkened edges behind the arrows. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-20 bg-linear-to-r from-black/45 to-transparent sm:w-32"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-20 bg-linear-to-l from-black/45 to-transparent sm:w-32"
      />

      <button
        type="button"
        onClick={() => go(-1)}
        disabled={atStart}
        aria-label="Previous photo"
        className={`${arrow} left-3 sm:left-6`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => go(1)}
        disabled={atEnd}
        aria-label="Next photo"
        className={`${arrow} right-3 sm:right-6`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </section>
  );
}
