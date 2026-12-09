"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/*
  The CD digipak as a 3D object: front, back, printed spine and three paper
  edges in a preserve-3d box, with the disc sitting inside it.

  - The box tilts toward the mouse (window-wide, eased frame by frame). Directly
    over the case the tilt gets much stronger, so you see its thickness.
  - Clicking the case slides the disc out of its open edge; clicking again puts
    it back.
  - The round button to the right flips the case to show the back. Hovering
    that button starts the turn, as a hint of what it does.

  The tilt is a pointer affordance and is skipped on touch and for reduced
  motion; the click and the flip work everywhere (reduced motion just jumps).
*/

/** Rest pose: a slight 3/4 turn. Also the box's CSS transform, for no-JS. */
const REST_X = -3.5;
const REST_Y = 6;
/** Tilt (degrees) the pointer adds while it is near the case… */
const NEAR_TILT = 12;
/** …and on top of that while it is right over the case. */
const HOVER_TILT = 14;
/** Distance (in half-widths from center) where pointer influence reaches zero. */
const FALLOFF = 2.4;
/** Per-frame easing toward the target tilt. */
const EASE = 0.12;
/** How far hovering the flip button starts to turn the case (degrees). */
const PEEK = 26;

/** Panel proportions from the print file (5.5″ × 4.9″ digipak). */
const PANEL_W = 2191;
const PANEL_H = 1933;

type Props = {
  front: string;
  back: string;
  spine: string;
  disc: string;
  alt: string;
  className?: string;
};

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

export default function AlbumArt3D({
  front,
  back,
  spine,
  disc,
  alt,
  className,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const [flipped, setFlipped] = useState(false);
  const [discOut, setDiscOut] = useState(false);

  // Targets the animation loop eases toward; written from events and state.
  const target = useRef({ x: 0, y: 0, gx: 50, gy: 50, k: 0, hover: 0, peek: 0, flip: 0 });
  const wakeRef = useRef<() => void>(() => {});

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
      const tiltX = current.x * (1 + (HOVER_TILT / NEAR_TILT) * current.hover);
      const tiltY = current.y * (1 + (HOVER_TILT / NEAR_TILT) * current.hover);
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
      // The flip runs on a spring, so the case swings past and settles.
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

      const nx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const ny = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);

      // Full influence over the case itself, fading out as the cursor leaves.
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
  // case (mirrored) through the cover once an edge turns away.
  const opaque = "[backface-visibility:hidden]";
  const face = `absolute block ${opaque}`;
  const ease = "duration-700 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none";

  // With the disc out, the pair (case + disc) is wider than the case. Geometry,
  // in case widths: the disc is 0.85 wide and slides 0.68 (80% of itself), so
  // the pair spans 0 → 1.605, centred at 0.8025. Slide the case away from the
  // disc by that much over half, and shrink by --open-scale (smaller on phones)
  // so the pair fits. The disc leaves through the open edge, which is on the
  // left once flipped.
  const shift = discOut
    ? `translateX(${flipped ? 30.25 : -30.25}%) scale(var(--open-scale))`
    : "none";

  return (
    <div
      ref={rootRef}
      className={`relative [container-type:inline-size] [--depth:4.7cqw] [--open-scale:0.64] sm:[--open-scale:0.8] [--gx:50%] [--gy:50%] [--lift:0] [--shadow-x:0px] [--shadow-y:0px] ${className ?? ""}`}
    >
      <button
        type="button"
        onClick={() => setDiscOut((v) => !v)}
        aria-pressed={discOut}
        aria-label={discOut ? "Put the CD back in its case" : "Take the CD out of its case"}
        className={`relative block w-full cursor-pointer rounded-sm transition-transform [perspective:1400px] focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-blue ${ease}`}
        style={{ transform: shift }}
      >
        {/* Contact shadow, under the case and nudged opposite the tilt */}
        <span
          aria-hidden
          className="absolute inset-x-[4%] bottom-[-7%] block h-[14%] rounded-[50%] bg-ink/35 blur-2xl"
          style={{
            transform: "translate(var(--shadow-x), var(--shadow-y))",
            opacity: "calc(0.55 + var(--lift) * 0.35)",
          }}
        />

        <span
          ref={boxRef}
          className="relative block w-full [transform-style:preserve-3d] [transform:rotateX(-3.5deg)_rotateY(6deg)] [will-change:transform]"
          style={{ aspectRatio: `${PANEL_W} / ${PANEL_H}` }}
        >
          {/* The disc, between the covers. Front: the print. Back: the data side. */}
          <span
            className={`absolute left-1/2 top-1/2 block aspect-square w-[85%] transition-transform [transform-style:preserve-3d] ${ease}`}
            style={{
              transform: discOut
                ? "translate(-50%, -50%) translateX(80%) rotate(360deg)"
                : "translate(-50%, -50%)",
            }}
          >
            <Image
              src={disc}
              alt=""
              width={1100}
              height={1100}
              sizes="(max-width: 768px) 75vw, 360px"
              className={`absolute inset-0 h-full w-full rounded-full ${opaque}`}
            />
            <span
              aria-hidden
              className={`${face} inset-0 rounded-full`}
              style={{
                transform: "rotateY(180deg)",
                background:
                  "radial-gradient(circle, #f4f4f4 0 7%, transparent 7.5%), radial-gradient(circle, #d9dcde 0 17%, transparent 17.5%), conic-gradient(from 20deg, #c9ced3, #eef0f2, #b9c7d6, #f3e3ec, #cfd8c4, #eef0f2, #c3ccd6, #f0e6d6, #c9ced3)",
              }}
            />
          </span>

          {/* Back cover (turned to face outward from the back) */}
          <span
            className={`${face} inset-0 overflow-hidden rounded-[2px] bg-white`}
            style={{ transform: "rotateY(180deg) translateZ(calc(var(--depth) / 2))" }}
          >
            <Image
              src={back}
              alt={`${alt}, back cover with tracklist and credits`}
              width={1400}
              height={1235}
              sizes="(max-width: 768px) 90vw, 420px"
              className="h-full w-full object-cover"
            />
            <Lighting />
          </span>

          {/* Spine (left edge), with its printed title */}
          <span
            aria-hidden
            className={`${face} inset-y-0 left-0 w-[var(--depth)] overflow-hidden`}
            style={{ transform: "translateX(calc(var(--depth) / -2)) rotateY(-90deg)" }}
          >
            <Image
              src={spine}
              alt=""
              width={66}
              height={1235}
              sizes="40px"
              className="h-full w-full object-fill brightness-90"
            />
          </span>

          {/* Open edge (right), top and bottom: bare white board */}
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

          {/* Front cover */}
          <span
            className={`${face} inset-0 overflow-hidden rounded-[2px] bg-white shadow-lg`}
            style={{ transform: "translateZ(calc(var(--depth) / 2))" }}
          >
            <Image
              src={front}
              alt={`${alt}, front cover`}
              width={1400}
              height={1235}
              sizes="(max-width: 768px) 90vw, 420px"
              className="h-full w-full object-cover"
            />
            <Lighting />
          </span>
        </span>
      </button>

      {/* Flip button, to the right of the case (and of the disc, when it's out) */}
      <button
        type="button"
        onClick={flip}
        onPointerEnter={() => setPeek(true)}
        onPointerLeave={() => setPeek(false)}
        aria-label={flipped ? "Show the front cover" : "Show the back cover"}
        title={flipped ? "Show the front" : "Show the back"}
        className={`absolute left-full top-1/2 ml-3 flex h-11 w-11 items-center justify-center rounded-full border border-blue bg-paper text-blue shadow-sm transition-[background-color,color,transform] hover:bg-blue hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue sm:ml-4 ${ease}`}
        style={{
          // Keep clear of the disc: how far the shrunken pair overhangs the case.
          transform: discOut
            ? "translate(calc((0.8025 * var(--open-scale) - 0.5) * 100cqw), -50%)"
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
