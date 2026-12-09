"use client";

import { useState } from "react";
import AlbumArt3D from "@/components/AlbumArt3D";
import { album } from "@/lib/site";

/*
  The album feature on the home page: the 3D digipak, centred, which opens to
  a disc with a play button. Pressing play spins the disc and brings up
  Bandcamp's player for the featured track, with a "Now Playing" line above
  it; pressing pause (or closing the album) stops the spin and removes the
  player, which also stops its audio.

  Bandcamp's player lives in a cross-origin iframe with no API, so this page
  can't see whether it is actually playing: the CD's play/pause is the switch.
*/

const images = {
  front: "/album/front.webp",
  back: "/album/back.webp",
  spine: "/album/spine.webp",
  insideLeft: "/album/inside-left.webp",
  insideRight: "/album/inside-right.webp",
  disc: "/album/disc.webp",
};

/** Brand colors without the leading # (Bandcamp's URL format). */
const PLAYER_BG = "faf7f1"; // --gf-paper
const PLAYER_LINK = "2e6d9e"; // --gf-blue

function playerUrl(albumId: number, trackId: number) {
  return (
    "https://bandcamp.com/EmbeddedPlayer/" +
    `album=${albumId}/size=large/bgcol=${PLAYER_BG}/linkcol=${PLAYER_LINK}/` +
    `tracklist=false/artwork=none/track=${trackId}/transparent=true/`
  );
}

export default function AlbumFeature() {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const track = album.featuredTrack;
  const src =
    track.bandcampAlbumId && track.bandcampTrackId
      ? playerUrl(track.bandcampAlbumId, track.bandcampTrackId)
      : null;

  const toggleOpen = () => {
    // The disc goes back in the case: the music stops with it.
    if (open) setPlaying(false);
    setOpen(!open);
  };

  return (
    <section className="mx-auto flex max-w-6xl flex-col items-center px-5 py-16 text-center sm:px-8 sm:py-24">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-rose">
        Debut Studio Album
      </p>
      <h2 className="sr-only">{album.title}</h2>

      <AlbumArt3D
        images={images}
        alt={`${album.title} CD`}
        open={open}
        onToggleOpen={toggleOpen}
        playing={playing}
        onTogglePlay={() => setPlaying((p) => !p)}
        trackTitle={track.title}
        className="mt-10 w-[calc(100%-7rem)] max-w-[22rem] sm:mt-12"
      />

      <div aria-live="polite" className="mt-14 w-full max-w-xl sm:mt-16">
        {playing && (
          <div className="animate-[fade-up_400ms_ease-out] motion-reduce:animate-none">
            <p className="text-sm uppercase tracking-[0.2em] text-ink-soft">
              Now Playing:{" "}
              <span className="font-semibold text-blue">{track.title}</span>
            </p>
            {src && (
              <iframe
                title={`Bandcamp player: ${track.title}`}
                src={src}
                allow="autoplay; encrypted-media"
                seamless
                className="mt-4 h-[120px] w-full rounded-md border border-line"
              />
            )}
          </div>
        )}
      </div>

      <a
        href={album.buyUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`rounded-full bg-blue px-7 py-3 text-sm font-semibold uppercase tracking-[0.15em] text-paper transition-colors hover:bg-blue-deep ${playing ? "mt-6" : ""}`}
      >
        Buy on Bandcamp
      </a>
    </section>
  );
}
