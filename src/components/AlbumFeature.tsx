"use client";

import { useEffect, useRef, useState } from "react";
import AlbumArt3D from "@/components/AlbumArt3D";
import { album } from "@/lib/site";

/*
  The album feature on the home page: the 3D digipak, centred, which opens to
  a disc with a play button. The disc plays the featured track (an MP3 served
  by the site) and spins exactly while it plays; a "Now Playing" line shows
  above the Bandcamp link meanwhile.
*/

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
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const track = album.featuredTrack;

  // The <audio> element is the source of truth, so the disc and "Now Playing"
  // also follow the end of the song and the phone's/OS media controls.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => setPlaying(true);
    const onStop = () => setPlaying(false);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onStop);
    audio.addEventListener("ended", onStop);
    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onStop);
      audio.removeEventListener("ended", onStop);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: "Golden Flower",
        album: album.title,
        artwork: [{ src: "/album-cover.png", sizes: "1400x1400", type: "image/png" }],
      });
    }
    audio.play().catch(() => setPlaying(false));
  };

  const toggleOpen = () => {
    // The disc goes back in the case: the music stops with it.
    if (open) audioRef.current?.pause();
    setOpen(!open);
  };

  return (
    <section className="mx-auto flex max-w-6xl flex-col items-center px-5 py-16 text-center sm:px-8 sm:py-24">
      <h2 className="text-xs font-semibold uppercase tracking-[0.3em] text-rose sm:text-sm">
        Debut Studio Album: {album.title}
      </h2>

      <AlbumArt3D
        images={images}
        alt={`${album.title} CD`}
        open={open}
        onToggleOpen={toggleOpen}
        playing={playing}
        onTogglePlay={track.src ? togglePlay : undefined}
        trackTitle={track.title}
        className="mt-10 w-[calc(100%-7rem)] max-w-[28.5rem] sm:mt-12"
      />

      {/* Space is kept for this line so the button doesn't jump when it appears */}
      <p
        aria-live="polite"
        className={`mt-14 text-sm uppercase tracking-[0.2em] text-ink-soft transition-opacity duration-300 sm:mt-16 ${playing ? "opacity-100" : "invisible opacity-0"}`}
      >
        {playing ? (
          <>
            Now Playing:{" "}
            <span className="font-semibold text-blue">{track.title}</span>
          </>
        ) : (
          <span aria-hidden>&nbsp;</span>
        )}
      </p>
      <a
        href={album.buyUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 rounded-full bg-blue px-7 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-paper transition-colors hover:bg-blue-deep"
      >
        Buy on Bandcamp
      </a>

      {track.src && <audio ref={audioRef} src={track.src} preload="none" />}
    </section>
  );
}
