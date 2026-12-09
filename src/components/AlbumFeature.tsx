"use client";

import { useEffect, useRef, useState } from "react";
import AlbumArt3D, { type AlbumArtHandle } from "@/components/AlbumArt3D";
import TrackPlayer from "@/components/TrackPlayer";
import { album } from "@/lib/site";

/*
  The album feature on the home page: the 3D digipak, centred, with a player
  for the featured track (an MP3 served by the site) under it, then the
  Bandcamp link.

  Playing always means the album is open: pressing play opens it (turning it
  face up first if needed) and the disc spins while the track plays. Pausing
  only stops the disc; closing the album stops the music.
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
  const artRef = useRef<AlbumArtHandle>(null);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(NaN);
  const track = album.featuredTrack;

  // The <audio> element is the source of truth, so the disc and the player
  // also follow the end of the song and the phone's/OS media controls.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onPlay = () => {
      setPlaying(true);
      // However playback started, show the disc it's coming from.
      artRef.current?.faceUp();
      setOpen(true);
    };
    const onStop = () => setPlaying(false);
    const onTime = () => setCurrent(audio.currentTime);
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
      for (const [type, fn] of events) audio.removeEventListener(type, fn);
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

  const seek = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = seconds;
    setCurrent(seconds);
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
        ref={artRef}
        images={images}
        alt={`${album.title} CD`}
        open={open}
        onToggleOpen={toggleOpen}
        playing={playing}
        className="mt-10 w-[calc(100%-7rem)] max-w-[28.5rem] sm:mt-12"
      />

      {track.src && (
        <TrackPlayer
          title={track.title}
          artist="Golden Flower"
          playing={playing}
          current={current}
          duration={duration}
          onToggle={togglePlay}
          onSeek={seek}
          className="mt-14 max-w-sm sm:mt-16"
        />
      )}
      <a
        href={album.buyUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`${track.src ? "mt-6" : "mt-14 sm:mt-16"} rounded-full bg-blue px-7 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-paper transition-colors hover:bg-blue-deep`}
      >
        Buy on Bandcamp
      </a>

      {track.src && <audio ref={audioRef} src={track.src} preload="metadata" />}
    </section>
  );
}
