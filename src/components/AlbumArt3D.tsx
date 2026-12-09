"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/*
  The CD digipak as a 3D object, built from the print file: a base (back cover
  outside, "GOLDEN FLOWER" panel inside, with the disc in its tray), a printed
  spine and paper edges, and a front cover hinged at the spine that swings open
  like a book.

  - The box tilts toward the mouse (window-wide, eased frame by frame). Right
    over the album the tilt gets much stronger, so you see its thickness.
  - Clicking the album opens it; clicking the open cover closes it.
  - With it open, the round button on the disc plays/pauses, and the disc spins
    while playing. What "playing" means is up to the parent.
  - The round button to the right flips the whole thing over. Hovering it
    starts the turn, as a hint of what it does.

  The tilt is a pointer affordance, skipped on touch and for reduced motion;
  everything else works everywhere (reduced motion just jumps).
*/

/** Rest pose: a slight 3/4 turn. Also the box's CSS transform, for no-JS. */
const REST_X = -3.5;
const REST_Y = 6;
/** Tilt (degrees) the pointer adds while it is near the album… */
const NEAR_TILT = 12;
/** …and on top of that while it is right over the album. */
const HOVER_TILT = 14;
/** Distance (in half-widths from center) where pointer influence reaches zero. */
const FALLOFF = 2.4;
/** Per-frame easing toward the target tilt. */
const EASE = 0.12;
/** How far hovering the flip button starts to turn the album (degrees). */
const PEEK = 26;

/** Panel proportions from the print file (5.5″ × 4.9″ digipak). */
const PANEL_W = 2191;
const PANEL_H = 1933;

export type AlbumImages = {
  front: string;
  back: string;
  spine: string;
  insideLeft: string;
  insideRight: string;
  disc: string;
};

type Props = {
  images: AlbumImages;
  alt: string;
  open: boolean;
  onToggleOpen: () => void;
  playing: boolean;
  onTogglePlay: () => void;
  trackTitle: string;
  className?: string;
};

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

export default function AlbumArt3D({
  images,
  alt,
  open,
  onToggleOpen,
  playing,
  onTogglePlay,
  trackTitle,
  className,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const [flipped, setFlipped] = useState(false);

  // Targets the animation loop eases toward; written from events and state.
  const target = useRef({ x: 0, y: 0, gx: 50, gy: 50, k: 0, hover: 0, peek: 0, flip: 0 });
  const wakeRef = useRef<() => void>(() => {});
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const root = rootRef.current;
    const box = boxRef.current;
    if (!root || !box) return;

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const t = target.current;
    const current = { ...t };
    let flipVelocity = 0;
    let raf = 0;

    const draw = () => {
      const turn = Math.abs(Math.sin((current.flip * Math.PI) / 180));
      const boost = 1 + (HOVER_TILT / NEAR_TILT) * current.hover;
      const tiltX = current.x * boost;
      const tiltY = current.y * boost;
      const peek = current.peek * (t.flip ? -1 : 1);
      box.style.transform =
        `rotateX(${(REST_X + tiltY).toFixed(3)}deg) ` +
        `rotateY(${(REST_Y + tiltX + current.flip + peek).toFixed(3)}deg) ` +
        `scale(${(1 + current.k * 0.015 + turn * 0.08).toFixed(4)})`;
      root.style.setProperty("--gx", `${current.gx.toFixed(2)}%`);
      root.style.setProperty("--gy", `${current.gy.toFixed(2)}%`);
      root.style.setProperty("--lift", Math.max(current.k, turn).toFixed(3));
      root.style.setProperty("--shadow-x", `${(-tiltX * 0.9).toFixed(2)}px`);
      root.style.setProperty("--shadow-y", `${(tiltY * 0.6).toFixed(2)}px`);
    };

    const tick = () => {
      let settled = true;
      for (const key of ["x", "y", "gx", "gy", "k", "hover", "peek"] as const) {
        const delta = t[key] - current[key];
        if (Math.abs(delta) > 0.001) settled = false;
        current[key] += delta * EASE;
      }
      // The flip runs on a spring, so the album swings past and settles.
      if (reduced.matches) {
        current.flip = t.flip;
        flipVelocity = 0;
      } else {
        flipVelocity = (flipVelocity + (t.flip - current.flip) * 0.045) * 0.8;
        current.flip += flipVelocity;
        if (Math.abs(t.flip - current.flip) > 0.01 || Math.abs(flipVelocity) > 0.01) {
          settled = false;
        } else {
          current.flip = t.flip;
        }
      }
      draw();
      raf = settled ? 0 : requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    wakeRef.current = wake;

    const onPointerMove = (event: PointerEvent) => {
      if (!fine.matches || reduced.matches) return;
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      // Open, the album is two panels wide (shrunk by --open-scale) and centred
      // on this element; closed, it is exactly this element.
      const scale =
        parseFloat(getComputedStyle(root).getPropertyValue("--open-scale")) || 1;
      const halfW = openRef.current ? rect.width * scale : rect.width / 2;
      const halfH = openRef.current ? (rect.height / 2) * scale : rect.height / 2;
      const nx = (event.clientX - (rect.left + rect.width / 2)) / halfW;
      const ny = (event.clientY - (rect.top + rect.height / 2)) / halfH;

      // Full influence over the album itself, fading out as the cursor leaves.
      const distance = Math.max(Math.abs(nx), Math.abs(ny));
      const k = clamp((FALLOFF - distance) / (FALLOFF - 1), 0, 1);

      t.k = k;
      t.hover = distance <= 1 ? 1 : 0;
      t.x = clamp(nx, -1, 1) * NEAR_TILT * k;
      t.y = -clamp(ny, -1, 1) * NEAR_TILT * k;
      t.gx = clamp(50 + nx * 50, -20, 120);
      t.gy = clamp(50 + ny * 50, -20, 120);
      wake();
    };

    const onLeave = () => {
      Object.assign(t, { x: 0, y: 0, k: 0, hover: 0, gx: 50, gy: 50 });
      wake();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", onLeave);
    document.addEventListener("pointerleave", onLeave);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("pointerleave", onLeave);
      wakeRef.current = () => {};
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const flip = () => {
    const next = !flipped;
    setFlipped(next);
    target.current.flip = next ? 180 : 0;
    target.current.peek = 0;
    wakeRef.current();
  };

  const setPeek = (on: boolean) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    target.current.peek = on ? PEEK : 0;
    wakeRef.current();
  };

  // Cardboard is opaque: without hidden backfaces you see the inside of the
  // album (mirrored) through the cover once an edge turns away.
  const opaque = "[backface-visibility:hidden]";
  const face = `absolute block ${opaque}`;
  const glide = "duration-[1100ms] ease-[cubic-bezier(0.65,0,0.25,1)] motion-reduce:transition-none";

  // Open, the album is two panels wide: the cover lies to the left of the
  // spine (to the right once flipped). Centre the spine and shrink by
  // --open-scale (smaller on narrow screens) so the spread fits.
  const shift = open
    ? `scale(var(--open-scale)) translateX(${flipped ? -50 : 50}%)`
    : "none";
  const discPlayable = open && !flipped;

  return (
    <div
      ref={rootRef}
      className={`relative [container-type:inline-size] [--depth:4.7cqw] [--gx:50%] [--gy:50%] [--lift:0] [--shadow-x:0px] [--shadow-y:0px] [--open-scale:0.5] sm:[--open-scale:0.7] md:[--open-scale:0.85] lg:[--open-scale:1] ${className ?? ""}`}
    >
      <div
        className={`relative transition-transform [perspective:1600px] ${glide}`}
        style={{ transform: shift }}
      >
        {/* Contact shadow under the album, nudged opposite the tilt */}
        <span
          aria-hidden
          className={`absolute bottom-[-7%] block h-[14%] rounded-[50%] bg-ink/35 blur-2xl transition-[left,right] ${glide}`}
          style={{
            left: open && !flipped ? "-96%" : "4%",
            right: open && flipped ? "-96%" : "4%",
            transform: "translate(var(--shadow-x), var(--shadow-y))",
            opacity: "calc(0.55 + var(--lift) * 0.35)",
          }}
        />

        <span
          ref={boxRef}
          className="relative block w-full [transform-style:preserve-3d] [transform:rotateX(-3.5deg)_rotateY(6deg)] [will-change:transform]"
          style={{ aspectRatio: `${PANEL_W} / ${PANEL_H}` }}
        >
          {/* ── Base: back cover outside, inside panel + disc on top ── */}
          <span
            className={`${face} inset-0 overflow-hidden rounded-[2px] bg-white`}
            style={{ transform: "rotateY(180deg) translateZ(calc(var(--depth) / 2))" }}
          >
            <Image
              src={images.back}
              alt={`${alt}, back cover with tracklist and credits`}
              width={1400}
              height={1235}
              sizes="(max-width: 768px) 60vw, 352px"
              className="h-full w-full object-cover"
            />
            <Lighting />
          </span>

          <span
            aria-hidden
            className={`${face} inset-y-0 left-0 w-[var(--depth)] overflow-hidden`}
            style={{ transform: "translateX(calc(var(--depth) / -2)) rotateY(-90deg)" }}
          >
            <Image
              src={images.spine}
              alt=""
              width={66}
              height={1235}
              sizes="40px"
              className="h-full w-full object-fill brightness-90"
            />
          </span>
          <span
            aria-hidden
            className={`${face} inset-y-0 right-0 w-[var(--depth)] bg-gradient-to-l from-[#c9c7c1] via-[#e6e4df] to-[#f3f2ee]`}
            style={{ transform: "translateX(calc(var(--depth) / 2)) rotateY(90deg)" }}
          />
          <span
            aria-hidden
            className={`${face} inset-x-0 top-0 h-[var(--depth)] bg-gradient-to-r from-[#e9e7e2] via-[#f7f6f2] to-[#d8d6d0]`}
            style={{ transform: "translateY(calc(var(--depth) / -2)) rotateX(90deg)" }}
          />
          <span
            aria-hidden
            className={`${face} inset-x-0 bottom-0 h-[var(--depth)] bg-gradient-to-r from-[#cfcdc7] via-[#dfddd8] to-[#bdbab3]`}
            style={{ transform: "translateY(calc(var(--depth) / 2)) rotateX(-90deg)" }}
          />

          {/* Inside right panel, under the tray */}
          <span
            className={`${face} inset-0 overflow-hidden bg-ink`}
            style={{ transform: "translateZ(calc(var(--depth) / 2 - 3px))" }}
          >
            <Image
              src={images.insideRight}
              alt=""
              width={1400}
              height={1235}
              sizes="(max-width: 768px) 60vw, 352px"
              className="h-full w-full object-cover"
            />
            <Lighting />
          </span>

          {/* The disc in its tray, with the play button at its centre */}
          <span
            className="absolute left-1/2 top-1/2 block aspect-square w-[85%] [transform-style:preserve-3d]"
            style={{ transform: "translate(-50%, -50%) translateZ(calc(var(--depth) / 2 - 2px))" }}
          >
            <span
              className={`absolute inset-0 block rounded-full shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${opaque} animate-[spin_1.8s_linear_infinite] motion-reduce:animate-none`}
              style={{ animationPlayState: playing ? "running" : "paused" }}
            >
              <Image
                src={images.disc}
                alt=""
                width={1100}
                height={1100}
                sizes="(max-width: 768px) 50vw, 300px"
                className="h-full w-full rounded-full"
              />
            </span>
            <button
              type="button"
              onClick={onTogglePlay}
              tabIndex={discPlayable ? 0 : -1}
              aria-hidden={!discPlayable}
              aria-pressed={playing}
              aria-label={playing ? `Pause “${trackTitle}”` : `Play “${trackTitle}”`}
              title={playing ? "Pause" : `Play “${trackTitle}”`}
              className={`absolute left-1/2 top-1/2 flex aspect-square w-[calc(min(3.5rem/var(--open-scale),32cqw))] cursor-pointer items-center justify-center rounded-full bg-blue text-paper shadow-[0_4px_14px_rgba(0,0,0,0.45)] ring-4 ring-paper/90 transition-colors hover:bg-blue-deep focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-paper ${opaque} ${discPlayable ? "" : "pointer-events-none"}`}
              style={{ transform: "translate(-50%, -50%) translateZ(2px)" }}
            >
              <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-[42%] w-[42%]">
                {playing ? (
                  <>
                    <rect x="5.5" y="4" width="4.5" height="16" rx="1.2" />
                    <rect x="14" y="4" width="4.5" height="16" rx="1.2" />
                  </>
                ) : (
                  <path d="M7 4.2v15.6a1 1 0 0 0 1.5.86l12.6-7.8a1 1 0 0 0 0-1.72L8.5 3.34A1 1 0 0 0 7 4.2Z" />
                )}
              </svg>
            </button>
          </span>

          {/* ── Front cover: hinged at the spine, swings open to the left ── */}
          <span
            className={`absolute inset-0 block origin-left transition-transform [transform-style:preserve-3d] ${glide}`}
            style={{
              transform: `translateZ(calc(var(--depth) / 2)) rotateY(${open ? -180 : 0}deg)`,
            }}
          >
            <span className={`${face} inset-0 overflow-hidden rounded-[2px] bg-white shadow-lg`}>
              <Image
                src={images.front}
                alt={`${alt}, front cover`}
                width={1400}
                height={1235}
                sizes="(max-width: 768px) 60vw, 352px"
                className="h-full w-full object-cover"
              />
              <Lighting />
            </span>
            <span
              className={`${face} inset-0 overflow-hidden rounded-[2px] bg-ink`}
              style={{ transform: "rotateY(180deg)" }}
            >
              <Image
                src={images.insideLeft}
                alt=""
                width={1400}
                height={1235}
                sizes="(max-width: 768px) 60vw, 352px"
                className="h-full w-full object-cover"
              />
              <Lighting />
            </span>
          </span>
        </span>

        {/* Open/close: over the closed album, or over the open cover only, so
            the disc and its play button stay clickable. */}
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          aria-label={open ? "Close the album" : "Open the album"}
          title={open ? "Close" : "Open"}
          className="absolute inset-y-0 block w-full cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-blue"
          style={{ left: open ? (flipped ? "100%" : "-100%") : "0%" }}
        />
      </div>

      {/* Flip button, to the right of the album (open or closed) */}
      <button
        type="button"
        onClick={flip}
        onPointerEnter={() => setPeek(true)}
        onPointerLeave={() => setPeek(false)}
        aria-label={flipped ? "Turn the album face up" : "Turn the album over"}
        title={flipped ? "Turn face up" : "Turn over"}
        className={`absolute left-full top-1/2 ml-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-blue bg-paper text-blue shadow-sm transition-[background-color,color,transform] hover:bg-blue hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue sm:ml-4 ${glide}`}
        style={{
          // Open, the spread overhangs this element by (scale − ½) widths.
          transform: open
            ? "translate(calc((var(--open-scale) - 0.5) * 100cqw), -50%)"
            : "translate(0px, -50%)",
        }}
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-5 w-5 transition-transform duration-500 motion-reduce:transition-none ${flipped ? "-scale-x-100" : ""}`}
        >
          {/* An arrow swinging around a vertical axis: "turn it over" */}
          <ellipse cx="12" cy="12" rx="9" ry="3.5" opacity="0.35" />
          <path d="M12 3v18" opacity="0.35" />
          <path d="M5.2 9.4A9 3.5 0 0 1 21 12a9 3.5 0 0 1-6 3.3" />
          <path d="m17.5 13.6-2.5 1.7 2.6 1.6" />
        </svg>
      </button>
    </div>
  );
}

/** Light that follows the cursor, plus a laminate sheen sliding across. */
function Lighting() {
  return (
    <>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 block"
        style={{
          background:
            "radial-gradient(130% 130% at var(--gx) var(--gy), rgba(255,255,255,0.3) 0%, rgba(23,48,60,0) 45%, rgba(23,48,60,0.15) 100%)",
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-[-30%] block mix-blend-soft-light"
        style={{
          background:
            "linear-gradient(105deg, transparent 38%, rgba(255,255,255,0.9) 50%, transparent 62%)",
          transform: "translateX(calc((var(--gx) - 50%) * 0.9))",
          opacity: "calc(0.25 + var(--lift) * 0.6)",
        }}
      />
    </>
  );
}
