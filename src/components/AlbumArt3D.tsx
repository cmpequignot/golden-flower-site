"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

/*
  The CD digipak as a 3D object, built from the print file: a base (back cover
  outside, circle-eye panel inside, with the disc in its tray), a printed spine
  and paper edges, and a front cover hinged at the spine that swings open like
  a book to show the "GOLDEN FLOWER" panel on its inside.

  - The box tilts toward the mouse (window-wide, eased frame by frame). Right
    over the album the tilt gets much stronger, so you see its thickness.
  - Hovering the closed album tints it blue and shows a LISTEN button, drawn
    flat over the album rather than on the cover (always shown on touch
    screens, which can't hover), whenever it is closed face up, including
    after it has been opened and closed again.
  - Clicking the album opens it; clicking the open cover closes it. The cover
    and spine move in one motion: the spine folds down off the back panel's
    edge while the cover swings off the spine's top edge at twice the angle,
    which keeps the cover clear of the case the whole way. Open, the album
    tilts around the middle of the spread, not the right panel.
  - Inside, the disc sits in a clear plastic tray (raised surface, a round
    well with two finger notches, a rosette hub) glued over the artwork.
  - While `playing`, the disc spins, lifts out of the tray toward the viewer
    and slides toward the spine; on pause it slides back over the well and
    drops in. Closing waits for the disc to go back in first. The audio and its player belong to the
    parent, which can call `faceUp()` (via ref) to turn the album face up
    before it opens, so the disc shows.
  - The round button to the right flips the whole thing over. Hovering it
    starts the turn, as a hint of what it does. If the album is open, it
    closes first, turns over, then opens again, rather than swinging the
    whole open spread around.

  The tilt is a pointer affordance, skipped on touch and for reduced motion;
  everything else works everywhere (reduced motion just jumps).
*/

/** Rest pose: a slight 3/4 turn. Also the box's CSS transform, for no-JS. */
const REST_X = -3.5;
const REST_Y = 6;
/** Tilt (degrees) the pointer adds while it is near the album… */
const NEAR_TILT = 9.6;
/** …and on top of that while it is right over the album. */
const HOVER_TILT = 11.2;
/** Distance (in half-widths from center) where pointer influence reaches zero. */
const FALLOFF = 2.4;
/** Per-frame easing toward the target tilt. */
const EASE = 0.12;
/** How far hovering the flip button starts to turn the album (degrees). */
const PEEK = 26;
/** Opening or closing, cover and spine together (ms). Matches `glide`. */
const OPEN_MS = 1000;
/** The disc lifting out of the tray, then sliding toward the spine (ms). */
const DISC_POP_MS = 350;
const DISC_SLIDE_MS = 550;
const DISC_MS = DISC_POP_MS + DISC_SLIDE_MS;
const DISC_EASE = "cubic-bezier(0.33,1,0.68,1)";
/** How far the playing disc lifts and slides (cqw: panel widths / 100). */
const DISC_LIFT = "calc(var(--depth) * 1.3)";
const DISC_SLIDE = "-16cqw";
/** Flip while open: the turn to settle after the album closes (ms). */
const TURN_MS = 1250;
/** Room kept on each side of the album for the flip button (px). */
const BUTTON_ROOM = 56;

/** Panel proportions from the print file (5.5″ × 4.9″ digipak). */
const PANEL_W = 2191;
const PANEL_H = 1933;

export type AlbumImages = {
  front: string;
  back: string;
  spine: string;
  /** Inside of the front cover: on the left when open. */
  insideCover: string;
  /** Inside of the back, under the disc: on the right when open. */
  insideTray: string;
  disc: string;
};

type Props = {
  images: AlbumImages;
  alt: string;
  open: boolean;
  onToggleOpen: () => void;
  playing: boolean;
  className?: string;
  ref?: Ref<AlbumArtHandle>;
};

export type AlbumArtHandle = {
  /** If the album shows its back, turn it face up; when it is opening too,
      it stays shut through the turn and opens after. */
  faceUp: () => void;
};

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

export default function AlbumArt3D({
  images,
  alt,
  open,
  onToggleOpen,
  playing,
  className,
  ref,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const [flipped, setFlipped] = useState(false);
  // Closed for the length of a flip, so the album turns over shut.
  const [shutForFlip, setShutForFlip] = useState(false);
  const isOpen = open && !shutForFlip;
  const flipTimers = useRef<number[]>([]);

  // What the hinge shows lags `isOpen` a little: the disc only lifts out once
  // the album has finished opening (`settled`), and closing waits until the
  // disc is back in its tray, so the cover never meets it.
  const [hinge, setHinge] = useState(isOpen);
  const [settled, setSettled] = useState(isOpen);
  const discOut = playing && hinge && settled;
  // The LISTEN prompt: whenever the album sits shut, face up (not while it is
  // shut only for the length of a flip, nor while the disc is going back in).
  const showListen = !open && !hinge && !flipped;
  const discOutRef = useRef(discOut);
  useEffect(() => {
    discOutRef.current = discOut;
  }, [discOut]);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    if (isOpen) {
      later(() => setHinge(true), 0);
      later(() => setSettled(true), reduced ? 0 : OPEN_MS);
    } else {
      later(() => setSettled(false), 0);
      later(() => setHinge(false), discOutRef.current && !reduced ? DISC_MS : 0);
    }
    return () => timers.forEach(clearTimeout);
  }, [isOpen]);

  // Targets the animation loop eases toward; written from events and state.
  const target = useRef({ x: 0, y: 0, gx: 50, gy: 50, k: 0, hover: 0, peek: 0, flip: 0 });
  const wakeRef = useRef<() => void>(() => {});
  const openRef = useRef(hinge);
  useEffect(() => {
    openRef.current = hinge;
  }, [hinge]);

  // Open, the album is two panels wide: shrink it (never grow) so the spread
  // and the flip button fit the space the album is centred in.
  useEffect(() => {
    const root = rootRef.current;
    const parent = root?.parentElement;
    if (!root || !parent) return;
    const fit = () => {
      const style = getComputedStyle(parent);
      const room =
        parent.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        BUTTON_ROOM * 2;
      const scale = Math.min(1, room / (2 * root.offsetWidth));
      root.style.setProperty("--open-scale", Math.max(0.3, scale).toFixed(3));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => flipTimers.current.forEach(clearTimeout), []);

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
        flipVelocity = (flipVelocity + (t.flip - current.flip) * 0.0266) * 0.846;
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

  // `opening`: the parent is opening the album in the same moment, so treat
  // it as open (closed now, it turns first and opens once face up).
  const flip = (opening = false) => {
    if (flipTimers.current.length) return; // mid-flip
    const next = !flipped;
    const turn = () => {
      setFlipped(next);
      target.current.flip = next ? 180 : 0;
      target.current.peek = 0;
      wakeRef.current();
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ((!open && !opening) || reduced) {
      turn();
      return;
    }
    // Open: close, turn over, then open again.
    target.current.peek = 0;
    wakeRef.current();
    setShutForFlip(true);
    const done = () => {
      setShutForFlip(false);
      flipTimers.current = [];
    };
    const closing = open ? OPEN_MS + (discOutRef.current ? DISC_MS : 0) : 0;
    flipTimers.current = [
      window.setTimeout(turn, closing),
      window.setTimeout(done, closing + TURN_MS),
    ];
  };

  useImperativeHandle(ref, () => ({
    faceUp: () => {
      if (flipped) flip(true);
    },
  }));

  const setPeek = (on: boolean) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    target.current.peek = on ? PEEK : 0;
    wakeRef.current();
  };

  // Cardboard is opaque: without hidden backfaces you see the inside of the
  // album (mirrored) through the cover once an edge turns away.
  const opaque = "[backface-visibility:hidden]";
  const face = `absolute block ${opaque}`;
  const glide = "duration-[1000ms] ease-[cubic-bezier(0.65,0,0.25,1)] motion-reduce:transition-none";

  // Open, the album is two panels wide: the cover lies to the left of the
  // spine (to the right once flipped). Centre the spine and shrink by
  // --open-scale (smaller on narrow screens) so the spread fits.
  const shift = hinge
    ? `scale(var(--open-scale)) translateX(calc(${flipped ? -50 : 50}% ${flipped ? "-" : "+"} var(--depth) / 2))`
    : "none";
  // Open, the middle of the spread (the spine) is half a depth left of the
  // box's own left edge, in the box's coordinates, whichever way up it is.
  const pivot = hinge ? "calc(var(--depth) / -2) 50%" : "50% 50%";

  // The playing disc: lift, then slide; on pause, slide back, then drop in.
  const discMotion = (step: "pop" | "slide") => {
    const ms = step === "pop" ? DISC_POP_MS : DISC_SLIDE_MS;
    const first = discOut ? step === "pop" : step === "slide";
    const delay = first ? 0 : discOut ? DISC_POP_MS : DISC_SLIDE_MS;
    return `${ms}ms ${DISC_EASE} ${delay}ms`;
  };

  // The plastic tray's surface: a round well for the disc, with a finger
  // notch on each side, cut out of it.
  const well = "44cqw";
  const notch = "6.5cqw";
  const cutouts = [
    `radial-gradient(circle ${well} at 50% 50%, transparent 99.5%, #000 100%)`,
    `radial-gradient(circle ${notch} at calc(50% - ${well}) 50%, transparent 98%, #000 100%)`,
    `radial-gradient(circle ${notch} at calc(50% + ${well}) 50%, transparent 98%, #000 100%)`,
  ].join(", ");

  return (
    <div
      ref={rootRef}
      className={`relative [container-type:inline-size] [--depth:4.7cqw] [--gx:50%] [--gy:50%] [--lift:0] [--shadow-x:0px] [--shadow-y:0px] [--open-scale:0.5] ${className ?? ""}`}
    >
      <div
        className={`group/album relative transition-[transform,perspective-origin] [perspective:1600px] ${glide}`}
        style={{ transform: shift, perspectiveOrigin: pivot }}
      >
        {/* Contact shadow under the album, nudged opposite the tilt */}
        <span
          aria-hidden
          className={`absolute bottom-[-7%] block h-[14%] rounded-[50%] bg-ink/35 blur-2xl transition-[left,right] ${glide}`}
          style={{
            left: hinge && !flipped ? "-96%" : "4%",
            right: hinge && flipped ? "-96%" : "4%",
            transform: "translate(var(--shadow-x), var(--shadow-y))",
            opacity: "calc(0.55 + var(--lift) * 0.35)",
          }}
        />

        <span
          ref={boxRef}
          className={`relative block w-full transition-[transform-origin] [transform-style:preserve-3d] [transform:rotateX(-3.5deg)_rotateY(6deg)] [will-change:transform] ${glide}`}
          style={{ aspectRatio: `${PANEL_W} / ${PANEL_H}`, transformOrigin: `${pivot} 0` }}
        >
          {/* ── Base: back cover outside, inside panel + tray + disc on top ── */}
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

          {/* The tray's side wall, just inside the spine: shows once it folds
              away. Dark, like the inside panels, so no light strip flashes. */}
          <span
            aria-hidden
            className={`${face} inset-y-0 left-0 w-[var(--depth)] bg-gradient-to-r from-[#111] via-[#1b1b1b] to-[#262626]`}
            style={{ transform: "translateX(calc(var(--depth) / -2 + 0.5px)) rotateY(-90deg)" }}
          />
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

          {/* Inside right panel (circle eye), under the clear tray */}
          <span
            className={`${face} inset-0 overflow-hidden bg-ink`}
            style={{ transform: "translateZ(calc(var(--depth) / 2 - 6px))" }}
          >
            <Image
              src={images.insideTray}
              alt=""
              width={1400}
              height={1235}
              sizes="(max-width: 768px) 60vw, 352px"
              className="h-full w-full object-cover"
            />
            <Lighting />
          </span>

          {/* Floor of the tray's well and its finger notches, a step below
              the tray surface: faint moulding rings and a shaded rim. */}
          {[
            { size: `calc(${well} * 2)`, x: "0px" },
            { size: `calc(${notch} * 2)`, x: `calc(${well} * -1)` },
            { size: `calc(${notch} * 2)`, x: well },
          ].map((part, i) => (
            <span
              key={i}
              aria-hidden
              className={`${face} left-1/2 top-1/2 rounded-full`}
              style={{
                width: part.size,
                height: part.size,
                transform: `translate(-50%, -50%) translateX(${part.x}) translateZ(calc(var(--depth) / 2 - 5px))`,
                background:
                  "radial-gradient(circle closest-side, transparent 0 88%, rgba(0,0,0,0.28) 96%, rgba(255,255,255,0.35) 99%, transparent 100%), " +
                  "repeating-radial-gradient(circle, rgba(255,255,255,0.05) 0 1px, transparent 1px 6px), " +
                  "rgba(255,255,255,0.06)",
              }}
            />
          ))}

          {/* The disc in its tray: spins while the track plays, and lifts out
              and slides toward the spine (both nested, so each step has its
              own timing). */}
          <span
            className="absolute left-1/2 top-1/2 block aspect-square w-[85%] [transform-style:preserve-3d]"
            style={{ transform: "translate(-50%, -50%) translateZ(calc(var(--depth) / 2 - 4px))" }}
          >
            {/* Its shadow on the tray surface, once it is out */}
            <span
              aria-hidden
              className={`${face} inset-[2%] rounded-full bg-black/50 blur-lg motion-reduce:transition-none`}
              style={{
                // Offset down and right, as if lit from the upper left.
                transform: discOut
                  ? `translate(calc(${DISC_SLIDE} + 2cqw), 3cqw) translateZ(3px)`
                  : "translate(0px, 0px) translateZ(3px)",
                opacity: discOut ? 1 : 0,
                transition: `transform ${discMotion("slide")}, opacity ${discMotion("pop")}`,
              }}
            />
            <span
              className="absolute inset-0 block [transform-style:preserve-3d] motion-reduce:transition-none"
              style={{
                transform: `translateZ(${discOut ? DISC_LIFT : "0px"})`,
                transition: `transform ${discMotion("pop")}`,
              }}
            >
              <span
                className="absolute inset-0 block [transform-style:preserve-3d] motion-reduce:transition-none"
                style={{
                  transform: `translateX(${discOut ? DISC_SLIDE : "0px"})`,
                  transition: `transform ${discMotion("slide")}`,
                }}
              >
                <span
                  className={`absolute inset-0 block rounded-full shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${opaque} animate-[spin_1.8s_linear_infinite] motion-reduce:animate-none`}
                  style={{
                    animationPlayState: playing ? "running" : "paused",
                    // The disc's centre hole, so the hub shows through.
                    maskImage: "radial-gradient(circle closest-side, transparent 12.5%, #000 13.2%)",
                    WebkitMaskImage: "radial-gradient(circle closest-side, transparent 12.5%, #000 13.2%)",
                  }}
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
              </span>
            </span>
          </span>

          {/* The rosette hub the disc clips onto */}
          <span
            aria-hidden
            className={`${face} left-1/2 top-1/2 aspect-square w-[19%]`}
            style={{ transform: "translate(-50%, -50%) translateZ(calc(var(--depth) / 2 - 3px))" }}
          >
            <Rosette />
          </span>

          {/* The clear tray's raised surface, with the well cut out of it:
              a faint frosting, a bright moulded edge, and a sheen that
              follows the light. */}
          <span
            aria-hidden
            className={`${face} inset-[2.5%] overflow-hidden rounded-[3%]`}
            style={{
              transform: "translateZ(calc(var(--depth) / 2 - 1.5px))",
              background:
                "linear-gradient(160deg, rgba(255,255,255,0.18), rgba(255,255,255,0.05) 35%, rgba(255,255,255,0.03) 65%, rgba(255,255,255,0.12))",
              boxShadow:
                "inset 0 0 0 1px rgba(255,255,255,0.45), inset 0 0 0 3px rgba(255,255,255,0.08), inset 0 0 6px rgba(0,0,0,0.25)",
              maskImage: cutouts,
              WebkitMaskImage: cutouts,
              maskComposite: "intersect",
              WebkitMaskComposite: "source-in",
            }}
          >
            <span
              className="pointer-events-none absolute inset-[-30%] block mix-blend-screen"
              style={{
                background:
                  "linear-gradient(115deg, transparent 40%, rgba(255,255,255,0.35) 48%, rgba(255,255,255,0.08) 53%, transparent 60%)",
                transform: "translateX(calc((var(--gx) - 50%) * 1.1))",
                opacity: "calc(0.35 + var(--lift) * 0.65)",
              }}
            />
          </span>

          {/* ── Spine and front cover, one hinged chain (click-through: the
              open/close button handles clicks). The spine pivots on the back
              panel's left edge, folding from upright to flat beside it; the
              cover pivots on the spine's far edge. Both turn 90° relative to
              their parent in the same timing, so the cover turns 180° in all
              while its hinge drops: one motion, clear of the case. ── */}
          <span
            className={`pointer-events-none absolute inset-0 block origin-left transition-transform [transform-style:preserve-3d] ${glide}`}
            style={{
              transform: `translateZ(calc(var(--depth) / -2)) rotateY(${hinge ? -90 : 0}deg)`,
            }}
          >
            {/* Spine, outside: the album's left edge when closed. */}
            <span
              aria-hidden
              className={`${face} inset-y-0 left-0 w-[var(--depth)] origin-left overflow-hidden`}
              style={{ transform: "rotateY(-90deg)" }}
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
            {/* Its inside, seen between the panels when open. Hidden when
                closed: it would share a plane with the tray's side wall. */}
            <span
              aria-hidden
              className={`${face} inset-y-0 left-0 w-[var(--depth)] origin-left bg-[#1b1b1b] motion-reduce:transition-none ${hinge ? "visible" : "invisible"}`}
              style={{
                transform: "translateX(0.5px) rotateY(-90deg) translateX(100%) rotateY(180deg)",
                transition: `visibility 0s linear ${hinge ? 0 : OPEN_MS}ms`,
              }}
            />

            {/* Front cover, hinged on the spine's far edge */}
            <span
              className={`absolute inset-0 block origin-left transition-transform [transform-style:preserve-3d] ${glide}`}
              style={{ transform: `translateZ(var(--depth)) rotateY(${hinge ? -90 : 0}deg)` }}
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
                {/* Blue tint on hover; its LISTEN button is drawn flat, below */}
                <span
                  aria-hidden
                  className={`absolute inset-0 block bg-gradient-to-t from-blue/60 via-blue/30 to-blue-deep/10 transition-opacity duration-300 motion-reduce:transition-none ${
                    showListen
                      ? "opacity-0 group-hover/album:opacity-100 group-has-[:focus-visible]/album:opacity-100 [@media(hover:none)]:opacity-100"
                      : "opacity-0"
                  }`}
                />
              </span>
              <span
                className={`${face} inset-0 overflow-hidden rounded-[2px] bg-ink`}
                style={{ transform: "rotateY(180deg)" }}
              >
                <Image
                  src={images.insideCover}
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
        </span>

        {/* LISTEN: a flat overlay centred on the closed album, not part of
            the 3D cover (the click lands on the open/close button below). */}
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-300 motion-reduce:transition-none ${
            showListen
              ? "opacity-0 group-hover/album:opacity-100 group-has-[:focus-visible]/album:opacity-100 [@media(hover:none)]:opacity-100"
              : "opacity-0"
          }`}
        >
          <span className="rounded-full border-2 border-white px-7 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-white shadow-[0_2px_12px_rgba(23,48,60,0.25)] [text-shadow:0_1px_6px_rgba(23,48,60,0.35)]">
            Listen
          </span>
        </span>

        {/* Open/close: over the closed album, or over the open cover only, so
            the disc and its play button stay clickable. */}
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          aria-label={isOpen ? "Close the album" : "Listen: open the album"}
          title={isOpen ? "Close" : "Open"}
          className="absolute inset-y-0 block w-full cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-blue"
          style={{ left: hinge ? (flipped ? "100%" : "-100%") : "0%" }}
        />
      </div>

      {/* Flip button, to the right of the album (open or closed) */}
      <button
        type="button"
        onClick={() => flip()}
        onPointerEnter={() => setPeek(true)}
        onPointerLeave={() => setPeek(false)}
        aria-label={flipped ? "Turn the album face up" : "Turn the album over"}
        title={flipped ? "Turn face up" : "Turn over"}
        className={`absolute left-full top-1/2 ml-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-blue bg-paper text-blue shadow-sm transition-[background-color,color,transform] hover:bg-blue hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue sm:ml-4 ${glide}`}
        style={{
          // Open, the spread overhangs this element by (scale − ½) widths.
          transform: hinge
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

/** The tray's centre hub: a clear moulded ring of flexible teeth. */
function Rosette() {
  const teeth = Array.from({ length: 10 }, (_, i) => i * 36);
  return (
    <svg viewBox="-50 -50 100 100" className="block h-full w-full">
      <circle r="47" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
      <circle r="47" fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth="1" transform="translate(0.8 0.8)" />
      {teeth.map((deg) => (
        <path
          key={deg}
          transform={`rotate(${deg})`}
          d="M -4 -14 L -6 -33 Q 0 -36 6 -33 L 4 -14 Z"
          fill="rgba(255,255,255,0.16)"
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      ))}
      <circle r="12" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
    </svg>
  );
}
