"use client";

import Image from "next/image";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Digipak, DigipakImages } from "@/components/digipak-scene";

/*
  The CD digipak as a real 3D model (three.js, in ./digipak-scene): matte
  paperboard with the print art, a clear plastic tray, and the disc.

  This component keeps the page side: layout, the buttons, the pointer tilt
  and flip, and the order of events. The canvas is wider and taller than the
  album's own box (it spans the section), so the open spread and the turn
  have room; the box itself stays the closed album's size, as before.

  - The box tilts toward the mouse (window-wide, eased frame by frame). Right
    over the album the tilt gets much stronger, so you see its thickness.
  - Hovering the closed album tints it blue and shows a flat LISTEN button
    over it (always shown on touch screens).
  - Clicking the album opens it; clicking the open cover closes it. The spine
    and cover move in one motion, and the open album tilts about the middle
    of the spread.
  - `playing` asks for the disc: it clicks out of the tray toward the viewer,
    slides toward the spine, spins up, and then `onSpunUp` fires (the parent
    starts the audio then). When `playing` goes false the disc spins down,
    slides back over the well and clicks in. Closing waits for that.
  - The round button flips the album over (spring, so it swings past and
    settles). If it's open, it closes, turns over, then opens again.

  The tilt is a pointer affordance, skipped on touch and for reduced motion;
  everything else works everywhere (reduced motion just jumps).
*/

/** Rest pose: a slight 3/4 turn. */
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
/** Opening/closing (ms), as in the scene. */
const OPEN_MS = 1000;
/** The flip's spring: about 20% slower than before, and less bounce. */
const FLIP_K = 0.017;
const FLIP_DAMP = 0.86;
/** Flip while open: time for the turn to settle before reopening (ms). */
const TURN_MS = 1500;
/** Room kept on each side of the album for the flip button (px). */
const BUTTON_ROOM = 56;

/** Panel proportions from the print file (5.5″ × 4.9″ digipak). */
const PANEL_W = 2191;
const PANEL_H = 1933;

export type AlbumImages = DigipakImages;

type Props = {
  images: AlbumImages;
  alt: string;
  open: boolean;
  onToggleOpen: () => void;
  /** Wants the disc out and spinning. */
  playing: boolean;
  /** The disc is out and up to speed: start the sound. */
  onSpunUp?: () => void;
  /** The disc leaves / seats back into its tray (for the click). */
  onEject?: () => void;
  onSeat?: () => void;
  className?: string;
  ref?: Ref<AlbumArtHandle>;
};

export type AlbumArtHandle = {
  /** If the album shows its back, turn it face up; when it is opening too,
      it stays shut through the turn and opens after. */
  faceUp: () => void;
  /** The playhead jumped by `seconds`: turn the disc with it. */
  scrub: (seconds: number) => void;
};

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

export default function AlbumArt3D({
  images,
  alt,
  open,
  onToggleOpen,
  playing,
  onSpunUp,
  onEject,
  onSeat,
  className,
  ref,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Digipak | null>(null);
  const [ready, setReady] = useState(false);
  // The flat cover shows until the 3D scene exists (and stays without WebGL).
  const [flat, setFlat] = useState(true);
  // The 3D scene could not be built: nothing will spin, so don't wait for it.
  const [noScene, setNoScene] = useState(false);
  const [flipped, setFlipped] = useState(false);
  // Closed for the length of a flip, so the album turns over shut.
  const [shutForFlip, setShutForFlip] = useState(false);
  const isOpen = open && !shutForFlip;

  // What the hinge shows lags `isOpen`: the disc only comes out once the
  // album has finished opening (`settled`), and closing waits until the disc
  // is back in its tray (`seated`), so the cover never meets it.
  const [hinge, setHinge] = useState(isOpen);
  const [settled, setSettled] = useState(isOpen);
  const [seated, setSeated] = useState(true);
  const discWanted = playing && hinge && settled;
  // The LISTEN prompt: whenever the album sits shut, face up.
  const showListen = !open && !hinge && !flipped;
  const [hovering, setHovering] = useState(false);
  const [touch, setTouch] = useState(false);

  // Callbacks change every render; the scene keeps the latest via a ref.
  const handlers = useRef({ onSpunUp, onEject, onSeat });
  useEffect(() => {
    handlers.current = { onSpunUp, onEject, onSeat };
  });

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    if (isOpen) {
      later(() => setHinge(true), 0);
      later(() => setSettled(true), reduced ? 0 : OPEN_MS);
    } else {
      later(() => setSettled(false), 0);
      if (seated) later(() => setHinge(false), 0);
    }
    return () => timers.forEach(clearTimeout);
  }, [isOpen, seated]);

  // Targets the pointer loop eases toward; written from events and state.
  const target = useRef({ x: 0, y: 0, gx: 50, gy: 50, k: 0, hover: 0, peek: 0, flip: 0 });
  const wakeRef = useRef<() => void>(() => {});
  const openRef = useRef(hinge);
  useEffect(() => {
    openRef.current = hinge;
  }, [hinge]);

  // Open, the album is two panels wide: shrink it (never grow) so the spread
  // and the flip button fit the space the album is centred in. Also sizes
  // the canvas to span that space.
  const openScale = useRef(0.5);
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const parent = root?.parentElement;
    if (!root || !parent || !canvas) return;
    const fit = () => {
      const style = getComputedStyle(parent);
      const inner =
        parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const scale = Math.max(0.3, Math.min(1, (inner - BUTTON_ROOM * 2) / (2 * root.offsetWidth)));
      openScale.current = scale;
      root.style.setProperty("--open-scale", scale.toFixed(3));

      // Canvas: the section's full width, and the album's height again
      // above and below (room for the turn and the entrance from below).
      const p = parent.getBoundingClientRect();
      const r = root.getBoundingClientRect();
      const width = p.width;
      const height = r.height * 3;
      canvas.style.left = `${p.left - r.left}px`;
      canvas.style.top = `${(r.height - height) / 2}px`;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      sceneRef.current?.setLayout({
        width,
        height,
        albumWidth: r.width,
        dx: r.left + r.width / 2 - (p.left + width / 2),
        dy: 0,
      });
      sceneRef.current?.set({ openScale: scale });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    observer.observe(root);

    // Build the scene (three.js loads on demand, off the main bundle).
    let disposed = false;
    import("@/components/digipak-scene")
      .then(({ createDigipak }) => {
      if (disposed) return;
      try {
        sceneRef.current = createDigipak(canvas, images, {
          onEject: () => {
            setSeated(false);
            handlers.current.onEject?.();
          },
          onSeat: () => {
            setSeated(true);
            handlers.current.onSeat?.();
          },
          onSpunUp: () => handlers.current.onSpunUp?.(),
          onReady: () => setReady(true),
        });
        setFlat(false);
        sceneRef.current.set({
          reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        });
        fit();
        wakeRef.current();
      } catch {
        // No WebGL: the flat cover stays, with its shadow.
        root.style.setProperty("--intro", "1");
        setNoScene(true);
      }
      })
      .catch(() => {
        // three.js failed to load (a dropped connection): same as no WebGL.
        if (disposed) return;
        root.style.setProperty("--intro", "1");
        setNoScene(true);
      });
    return () => {
      disposed = true;
      observer.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // The images are fixed for the page's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [inView, setInView] = useState(false);
  // Entrance: once half the section is on screen (or, for a section taller
  // than the screen, once it fills half of it), the album rises into place.
  useEffect(() => {
    const section = rootRef.current?.closest("section");
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const seen =
          entry.intersectionRatio >= 0.5 ||
          entry.intersectionRect.height >= window.innerHeight * 0.5;
        if (!seen) return;
        setInView(true);
        observer.disconnect();
      },
      { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  // Without a scene there is no spin-up to wait for: the music starts now.
  useEffect(() => {
    if (noScene && playing) handlers.current.onSpunUp?.();
  }, [noScene, playing]);

  // State the scene follows directly.
  useEffect(() => {
    sceneRef.current?.set({
      open: hinge,
      disc: discWanted,
      tint: showListen && (hovering || touch),
      intro: inView,
    });
  }, [hinge, discWanted, showListen, hovering, touch, ready, inView]);

  useEffect(() => {
    const mq = window.matchMedia("(hover: none)");
    const update = () => setTouch(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Pointer tilt and the flip spring.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const t = target.current;
    const current = { ...t };
    let flipVelocity = 0;
    let raf = 0;
    let last = performance.now();

    const draw = () => {
      const boost = 1 + (HOVER_TILT / NEAR_TILT) * current.hover;
      const tiltX = current.x * boost;
      const tiltY = current.y * boost;
      const peek = current.peek * (t.flip ? -1 : 1);
      sceneRef.current?.set({
        rotX: REST_X + tiltY,
        rotY: REST_Y + tiltX + current.flip + peek,
        k: current.k,
        gx: current.gx,
        gy: current.gy,
      });
      const turn = Math.abs(Math.sin((current.flip * Math.PI) / 180));
      root.style.setProperty("--lift", Math.max(current.k, turn).toFixed(3));
      root.style.setProperty("--shadow-x", `${(-tiltX * 0.9).toFixed(2)}px`);
      root.style.setProperty("--shadow-y", `${(tiltY * 0.6).toFixed(2)}px`);
    };

    const tick = (now: number) => {
      // Frame-rate independent: the constants were tuned at 60 fps.
      const steps = Math.min(4, ((now - last) / 1000) * 60);
      last = now;
      let settled = true;
      const ease = 1 - Math.pow(1 - EASE, steps);
      for (const key of ["x", "y", "gx", "gy", "k", "hover", "peek"] as const) {
        const delta = t[key] - current[key];
        if (Math.abs(delta) > 0.001) settled = false;
        current[key] += delta * ease;
      }
      if (reduced.matches) {
        current.flip = t.flip;
        flipVelocity = 0;
      } else {
        for (let i = 0; i < Math.max(1, Math.round(steps)); i++) {
          flipVelocity = (flipVelocity + (t.flip - current.flip) * FLIP_K) * FLIP_DAMP;
          current.flip += flipVelocity;
        }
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
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    wakeRef.current = wake;

    const onPointerMove = (event: PointerEvent) => {
      if (!fine.matches || reduced.matches) return;
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      // Open, the album is two panels wide (shrunk by the open scale) and
      // centred on this element; closed, it is exactly this element.
      const scale = openScale.current;
      const halfW = openRef.current ? rect.width * scale : rect.width / 2;
      const halfH = openRef.current ? (rect.height / 2) * scale : rect.height / 2;
      const nx = (event.clientX - (rect.left + rect.width / 2)) / halfW;
      const ny = (event.clientY - (rect.top + rect.height / 2)) / halfH;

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
    wake();

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("pointerleave", onLeave);
      wakeRef.current = () => {};
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Flip. Open: close (the disc goes in first), turn once shut, then reopen.
  const flipping = useRef(false);
  const nextFlip = useRef(false);
  const turn = (next: boolean) => {
    setFlipped(next);
    target.current.flip = next ? 180 : 0;
    target.current.peek = 0;
    wakeRef.current();
  };
  const flip = (opening = false) => {
    if (flipping.current) return;
    const next = !flipped;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if ((!open && !opening) || reduced) {
      turn(next);
      return;
    }
    flipping.current = true;
    nextFlip.current = next;
    target.current.peek = 0;
    wakeRef.current();
    setShutForFlip(true);
  };
  useEffect(() => {
    if (!shutForFlip || hinge) return;
    // Shutting: let the cover land, turn, then reopen.
    const timers = [
      window.setTimeout(() => turn(nextFlip.current), OPEN_MS),
      window.setTimeout(() => {
        setShutForFlip(false);
        flipping.current = false;
      }, OPEN_MS + TURN_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [shutForFlip, hinge]);

  useImperativeHandle(ref, () => ({
    faceUp: () => {
      if (flipped) flip(true);
    },
    scrub: (seconds: number) => sceneRef.current?.scrub(seconds),
  }));

  const setPeek = (on: boolean) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    target.current.peek = on ? PEEK : 0;
    wakeRef.current();
  };

  const glide = "duration-[1000ms] ease-[cubic-bezier(0.65,0,0.25,1)] motion-reduce:transition-none";

  return (
    <div
      ref={rootRef}
      className={`relative [container-type:inline-size] [--lift:0] [--shadow-x:0px] [--shadow-y:0px] [--open-scale:0.5] ${className ?? ""}`}
    >
      <div
        className="group/album relative"
        style={{ aspectRatio: `${PANEL_W} / ${PANEL_H}` }}
      >
        {/* Contact shadow under the album, nudged opposite the tilt */}
        <span
          aria-hidden
          className={`absolute bottom-[-7%] block h-[14%] rounded-[50%] bg-black/60 blur-2xl transition-[left,right] ${glide}`}
          style={{
            // Open, the spread is centred here, two (scaled) panels wide.
            left: hinge ? "calc(50% - var(--open-scale) * 96%)" : "4%",
            right: hinge ? "calc(50% - var(--open-scale) * 96%)" : "4%",
            transform: "translate(var(--shadow-x), var(--shadow-y))",
            opacity: "calc((0.55 + var(--lift) * 0.35) * var(--intro, 0))",
          }}
        />

        {/* Until the model has loaded (or without WebGL): the flat cover. */}
        <Image
          src={images.front}
          alt={`${alt}, front cover`}
          width={1400}
          height={1235}
          sizes="(max-width: 768px) 70vw, 544px"
          className={`absolute inset-0 h-full w-full ${flat ? "" : "invisible"}`}
        />

        {/* The scene fades it in as the album rises. */}
        <canvas
          ref={canvasRef}
          aria-hidden
          className="pointer-events-none absolute"
          style={{ opacity: 0 }}
        />

        {/* LISTEN: a flat overlay centred on the closed album (the click
            lands on the open/close button below). */}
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
            the disc and the player stay clickable. */}
        <button
          type="button"
          onClick={onToggleOpen}
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
          onFocus={(e) => setHovering(e.currentTarget.matches(":focus-visible"))}
          onBlur={() => setHovering(false)}
          aria-expanded={isOpen}
          aria-label={isOpen ? "Close the album" : "Listen: open the album"}
          title={isOpen ? "Close" : "Open"}
          className="absolute block cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-blue"
          style={
            hinge
              ? {
                  // The open cover: one (scaled) panel beside the spine.
                  width: "calc(var(--open-scale) * 100%)",
                  height: "calc(var(--open-scale) * 100%)",
                  top: "calc((1 - var(--open-scale)) * 50%)",
                  left: flipped ? "50%" : "calc(50% - var(--open-scale) * 100%)",
                }
              : { left: 0, top: 0, width: "100%", height: "100%" }
          }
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
        className={`absolute left-full top-1/2 ml-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-white/5 text-white shadow-sm transition-[background-color,color,transform] hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:ml-4 ${glide}`}
        style={{
          // Arrives with the album.
          opacity: "var(--intro, 0)",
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
