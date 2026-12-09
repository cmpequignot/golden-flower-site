/*
  The disc's clicks, synthesised with Web Audio (no sound file to license or
  ship): a sharp plastic tick from filtered noise over a soft low knock.
  "eject" is the rosette letting go, a touch brighter; "seat" is the disc
  snapping back on, a double tick.

  Browsers only allow audio after a user gesture, so call `unlockClicks()`
  from one (the play button) before the first click is needed.
*/

let ctx: AudioContext | null = null;

export function unlockClicks() {
  if (typeof window === "undefined") return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}

function tick(at: number, bright: number, gain: number) {
  if (!ctx) return;
  // Plastic tick: a few ms of noise through a band-pass, fast decay.
  const length = Math.floor(ctx.sampleRate * 0.03);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 6);
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = bright;
  band.Q.value = 1.4;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = gain;
  noise.connect(band).connect(noiseGain).connect(ctx.destination);
  noise.start(at);

  // Body: a short sine knock, pitched down quickly.
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(320, at);
  osc.frequency.exponentialRampToValueAtTime(90, at + 0.05);
  const body = ctx.createGain();
  body.gain.setValueAtTime(gain * 0.5, at);
  body.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
  osc.connect(body).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + 0.07);
}

export function playClick(kind: "eject" | "seat") {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime + 0.005;
  if (kind === "eject") {
    tick(now, 3800, 0.55);
  } else {
    tick(now, 3000, 0.45);
    tick(now + 0.045, 4200, 0.3);
  }
}
