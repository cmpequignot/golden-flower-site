"use client";

/*
  A compact audio player in the site's blue: play/pause, the track's title,
  a seek bar and the time. Presentational only: the <audio> element and its
  state live in the parent.
*/

type Props = {
  title: string;
  artist: string;
  playing: boolean;
  /** Seconds. */
  current: number;
  /** Seconds; NaN or 0 until the file's metadata has loaded. */
  duration: number;
  onToggle: () => void;
  onSeek: (seconds: number) => void;
  className?: string;
};

const clock = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return "–:––";
  const whole = Math.floor(s);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

export default function TrackPlayer({
  title,
  artist,
  playing,
  current,
  duration,
  onToggle,
  onSeek,
  className = "",
}: Props) {
  const known = Number.isFinite(duration) && duration > 0;
  const pct = known ? Math.min(100, (current / duration) * 100) : 0;

  return (
    <div
      className={`flex w-full items-center gap-4 rounded-2xl bg-blue px-4 py-3.5 text-left text-paper shadow-[0_10px_30px_-12px_rgba(23,48,60,0.55)] sm:gap-5 sm:px-5 ${className}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={playing ? `Pause “${title}”` : `Play “${title}”`}
        title={playing ? "Pause" : "Play"}
        className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-paper text-blue shadow-sm transition-[background-color,transform] hover:scale-105 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper motion-reduce:transition-none"
      >
        <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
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

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 truncate">
            <span aria-live="polite" className="sr-only">
              {playing ? `Now playing: ${title}` : ""}
            </span>
            <span className="block text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-paper/70">
              {playing ? "Now Playing" : artist}
            </span>
            <span className="block truncate font-semibold">{title}</span>
          </p>
          <span className="shrink-0 text-xs tabular-nums text-paper/75">
            {clock(current)} / {known ? clock(duration) : "–:––"}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={known ? duration : 1}
          step="any"
          value={known ? Math.min(current, duration) : 0}
          disabled={!known}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label={`Seek in “${title}”`}
          aria-valuetext={`${clock(current)} of ${clock(duration)}`}
          className="mt-2 block h-1.5 w-full cursor-pointer appearance-none rounded-full bg-transparent disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-paper [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-paper [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-paper [&::-webkit-slider-thumb]:shadow"
          style={{
            background: `linear-gradient(to right, var(--gf-paper) ${pct}%, rgb(250 247 241 / 0.3) ${pct}%)`,
          }}
        />
      </div>
    </div>
  );
}
