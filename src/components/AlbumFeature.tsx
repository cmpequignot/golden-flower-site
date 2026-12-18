"use client";

import { useEffect, useRef, useState } from "react";
import AlbumArt3D, { type AlbumArtHandle } from "@/components/AlbumArt3D";
import TrackPlayer from "@/components/TrackPlayer";
import { album } from "@/lib/site";
import { playClick, unlockClicks } from "@/lib/disc-click";

/*
  The album feature on the home page, on a near-black stage: the 3D digipak,
  centred, with a player for the featured track (an MP3 served by the site)
  under it, then the Bandcamp link.

  Pressing play runs in order: the album opens (turning face up first if
  needed), the disc clicks out of its tray, slides over, spins up, and only
  then does the music start. Pausing stops the music at once; the disc spins
  down, slides back and clicks in. Closing the album stops the music.

  Browsers only let audio start from a click, and the music starts a couple
  of seconds after it, so the click starts it muted and the spun-up disc
  rewinds and unmutes it. If the disc never gets there (no WebGL, a stalled
  animation), a timer unmutes it anyway, so the song always plays.

  On iPhones the page also uses Web Audio (the disc clicks), which puts it in
  the "ambient" audio session: the ring/silent switch then silences the song
  too. Pressing play claims the "playback" session, like a music app.
*/

/** Longest the music waits for the disc before it plays regardless. */
const SPIN_UP_TIMEOUT_MS = 7000;

/**
  Tell the OS this is music: the audio session (iOS 16.4+, Safari's Audio
  Session API, not in TypeScript's DOM types yet) and the lock-screen info.
*/
const announcePlayback = () => {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "playback";
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: album.featuredTrack.title,
      artist: "Golden Flower",
      album: album.title,
      artwork: [{ src: "/album-cover.png", sizes: "1400x1400", type: "image/png" }],
    });
  }
};

const images = {
  front: "/album/front.webp",
  back: "/album/back.webp",
  spine: "/album/spine.webp",
  insideCover: "/album/inside-cover.webp",
  insideTray: "/album/inside-tray.webp",
  disc: "/album/disc.webp",
};

export default function AlbumFeature() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const artRef = useRef<AlbumArtHandle>(null);
  const [open, setOpen] = useState(false);
  // Wants to play: the disc runs its sequence, the player shows "pause".
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(NaN);
  // Muted head start while the disc comes out: where to resume from.
  const priming = useRef<number | null>(null);
  const spinUpTimer = useRef<number | undefined>(undefined);
  const track = album.featuredTrack;

  // The <audio> element is the source of truth once it is audible, so the
  // disc and the player also follow the end of the song and the phone's/OS
  // media controls.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => {
      if (priming.current !== null) return;
      // Started from outside the page (media keys): show the disc.
      setPlaying(true);
      artRef.current?.faceUp();
      setOpen(true);
    };
    const onStop = () => {
      window.clearTimeout(spinUpTimer.current);
      if (priming.current !== null) {
        audio.currentTime = priming.current;
        audio.muted = false;
        priming.current = null;
      }
      setPlaying(false);
    };
    const onTime = () => {
      if (priming.current === null) setCurrent(audio.currentTime);
    };
    const onMeta = () => setDuration(audio.duration);
    const events: [string, () => void][] = [
      ["play", onPlay],
      ["pause", onStop],
      ["ended", onStop],
      ["timeupdate", onTime],
      ["seeked", onTime],
      ["loadedmetadata", onMeta],
      ["durationchange", onMeta],
    ];
    for (const [type, fn] of events) audio.addEventListener(type, fn);
    if (audio.readyState >= 1) onMeta();
    return () => {
      window.clearTimeout(spinUpTimer.current);
      for (const [type, fn] of events) audio.removeEventListener(type, fn);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!playing) announcePlayback();
    unlockClicks();
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    artRef.current?.faceUp();
    setOpen(true);
    // Start silently inside this click, so the browser allows it.
    priming.current = audio.currentTime;
    audio.muted = true;
    audio.play().catch(() => {
      priming.current = null;
      audio.muted = false;
      setPlaying(false);
    });
    window.clearTimeout(spinUpTimer.current);
    spinUpTimer.current = window.setTimeout(() => {
      if (priming.current !== null) startMusic();
    }, SPIN_UP_TIMEOUT_MS);
  };

  // The disc is out and up to speed: now the music.
  const onSpunUp = () => {
    if (playing) startMusic();
  };

  const startMusic = () => {
    window.clearTimeout(spinUpTimer.current);
    const audio = audioRef.current;
    if (!audio) return;
    if (priming.current !== null) {
      audio.currentTime = priming.current;
      priming.current = null;
    }
    audio.muted = false;
    if (audio.paused) audio.play().catch(() => setPlaying(false));
  };

  const seek = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    // The disc turns with the playhead, like a record under a finger.
    artRef.current?.scrub(seconds - (priming.current ?? audio.currentTime));
    if (priming.current !== null) priming.current = seconds;
    else audio.currentTime = seconds;
    setCurrent(seconds);
  };

  const toggleOpen = () => {
    // The disc goes back in the case: the music stops with it.
    if (open) {
      audioRef.current?.pause();
      setPlaying(false);
    }
    unlockClicks();
    setOpen(!open);
  };

  return (
    <section className="bg-[#141414] text-paper">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-5 py-16 text-center sm:px-8 sm:py-24">
        <h2 className="sr-only">Debut Studio Album: {album.title}</h2>

        <AlbumArt3D
          ref={artRef}
          images={images}
          alt={`${album.title} CD`}
          open={open}
          onToggleOpen={toggleOpen}
          playing={playing}
          onSpunUp={onSpunUp}
          onEject={() => playClick("eject")}
          onSeat={() => playClick("seat")}
          className="w-[calc(100%-7rem)] max-w-[34rem]"
        />

        {/* Player and the store link side by side (stacked on phones). */}
        <div className="mt-14 flex w-full flex-wrap items-center justify-center gap-4 sm:mt-16 sm:gap-5">
          {track.src && (
            <TrackPlayer
              title={track.title}
              artist="Golden Flower"
              playing={playing}
              current={current}
              duration={duration}
              onToggle={togglePlay}
              onSeek={seek}
              className="w-full max-w-sm"
            />
          )}
          <a
            href={album.buyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 rounded-full bg-blue px-7 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-paper transition-colors hover:bg-blue-deep"
          >
            Buy on Bandcamp
          </a>
        </div>

        {track.src && <audio ref={audioRef} src={track.src} preload="metadata" />}
      </div>
    </section>
  );
}
