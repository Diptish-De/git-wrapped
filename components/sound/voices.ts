/**
 * The sound effects, synthesised from oscillators and filtered noise: nothing to download,
 * nothing to license. Each voice schedules itself at `t` on `out`, so it sounds the same live
 * or rendered offline. Kept free of imports so it can be checked in a bare page.
 */
export type Voice = { c: BaseAudioContext; out: AudioNode; noise: AudioBuffer; t: number };

/** A semitone offset from C5 (523 Hz). */
export const note = (semis: number) => 523.25 * 2 ** (semis / 12);
const PENTA = [0, 2, 4, 7, 9];
/** The i-th step up a major pentatonic scale: no sour notes, whatever order they come in. */
export const penta = (i: number) => 12 * Math.floor(i / 5) + PENTA[((i % 5) + 5) % 5];

/** Overall level. Voices peak around -12 dBFS at this, the ta-da a little higher. */
export const VOLUME = 0.7;

/**
 * The output stage: a master gain into a gentle tanh clipper. Below about -6 dBFS it's
 * transparent; above, it rounds off, so a few sounds landing at once never crack. (Not a
 * DynamicsCompressor: its automatic make-up gain makes the loudness depend on what came before.)
 */
export function output(c: BaseAudioContext, volume = VOLUME) {
  const master = c.createGain();
  master.gain.value = volume;
  const clip = c.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 1.2) / Math.tanh(1.2);
  clip.curve = curve;
  clip.oversample = "2x";
  master.connect(clip).connect(c.destination);
  return master;
}

/** One second of white noise, looped by every hiss. */
export function whiteNoise(c: BaseAudioContext) {
  const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function envelope(p: AudioParam, t: number, peak: number, attack: number, dur: number) {
  p.setValueAtTime(0.0001, t);
  p.exponentialRampToValueAtTime(peak, t + attack);
  p.exponentialRampToValueAtTime(0.0001, t + dur);
}

type ToneOpts = {
  f: number;
  /** Start here and glide to `f`. */
  from?: number;
  glide?: number;
  at?: number;
  dur?: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
};

function tone(v: Voice, o: ToneOpts) {
  const t = v.t + (o.at ?? 0);
  const dur = o.dur ?? 0.15;
  const osc = v.c.createOscillator();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.from ?? o.f, t);
  if (o.from) osc.frequency.exponentialRampToValueAtTime(o.f, t + (o.glide ?? Math.min(0.06, dur * 0.4)));
  const g = v.c.createGain();
  envelope(g.gain, t, o.gain ?? 0.1, o.attack ?? 0.004, dur);
  osc.connect(g).connect(v.out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

type HissOpts = {
  at?: number;
  dur?: number;
  gain?: number;
  attack?: number;
  filter?: BiquadFilterType;
  f?: number;
  /** Sweep the filter to here. */
  to?: number;
  q?: number;
};

function hiss(v: Voice, o: HissOpts) {
  const t = v.t + (o.at ?? 0);
  const dur = o.dur ?? 0.08;
  const src = v.c.createBufferSource();
  src.buffer = v.noise;
  src.loop = true;
  const filter = v.c.createBiquadFilter();
  filter.type = o.filter ?? "bandpass";
  filter.frequency.setValueAtTime(o.f ?? 2000, t);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  filter.Q.value = o.q ?? 1;
  const g = v.c.createGain();
  envelope(g.gain, t, o.gain ?? 0.05, o.attack ?? 0.002, dur);
  src.connect(filter).connect(g).connect(v.out);
  src.start(t, Math.random() * 0.9);
  src.stop(t + dur + 0.05);
}

/* ------------------------------------------------------------------ voices */

/**
 * Moving to slide `i`: a bubbly pop on the i-th note up the scale (so tapping through the
 * story plays a little tune) and a soft whoosh that travels the way you went.
 */
export function step(v: Voice, i: number, forward: boolean) {
  const f = note(penta(i) - 12);
  tone(v, { f, from: f * 0.5, glide: 0.035, dur: 0.22, type: "triangle", gain: 0.26 });
  tone(v, { f: f * 2, at: 0.01, dur: 0.12, gain: 0.06 });
  hiss(v, { f: forward ? 600 : 2400, to: forward ? 2400 : 600, dur: 0.26, gain: 0.045, q: 0.8, attack: 0.03 });
}

/** One digit of a count-up: a dry click that climbs with the number. */
export function tick(v: Voice, progress: number) {
  tone(v, { f: 900 + Math.min(1, progress) * 900, dur: 0.035, type: "square", gain: 0.065, attack: 0.001 });
}

/** The count lands: a small bell. */
export function ding(v: Voice) {
  tone(v, { f: note(12), dur: 0.9, gain: 0.13, attack: 0.002 });
  tone(v, { f: note(19), dur: 0.6, gain: 0.06, attack: 0.002 });
  tone(v, { f: note(12) * 2.76, dur: 0.25, gain: 0.025, attack: 0.001 });
}

/** A snare roll that speeds up and swells for `seconds`. */
export function drumroll(v: Voice, seconds: number) {
  // It stops just short of the end, so the reveal lands on a beat of silence.
  for (let at = 0.02; at < seconds - 0.07; ) {
    const p = at / seconds;
    hiss(v, { at, dur: 0.09, gain: 0.06 + 0.26 * p * p, f: 2200, q: 0.6 });
    tone(v, { at, f: 180, from: 260, glide: 0.02, dur: 0.05, gain: 0.05 + 0.1 * p });
    at += 0.12 - 0.088 * p; // 120 ms apart, closing to about 32 ms
  }
}

/** The reveal: a kick, a crash and a quick major arpeggio. */
export function tada(v: Voice) {
  tone(v, { f: 55, from: 150, glide: 0.08, dur: 0.4, gain: 0.24 });
  hiss(v, { filter: "highpass", f: 4500, dur: 1.6, gain: 0.08, q: 0.4 });
  hiss(v, { f: 9000, dur: 0.9, gain: 0.04, q: 0.5 });
  [0, 4, 7, 12].forEach((s, k) => tone(v, { f: note(s), at: 0.03 + k * 0.07, dur: 0.9, type: "triangle", gain: 0.08 }));
}

/** A letter of the personality's name flicking over. */
export function flick(v: Voice) {
  hiss(v, { filter: "highpass", f: 3000, dur: 0.025, gain: 0.055 });
}

/** A key in the username box: a drop of water, a step higher with each letter. */
export function key(v: Voice, length: number, grew: boolean) {
  const f = note(penta(Math.min(14, length)) - 5) * (grew ? 1 : 0.75);
  tone(v, { f, from: f * 0.6, glide: 0.03, dur: 0.12, gain: 0.16 });
}

/** Off we go: a whoosh up and a run up the scale. */
export function launch(v: Voice) {
  hiss(v, { f: 300, to: 4000, dur: 0.5, gain: 0.15, q: 1, attack: 0.08 });
  [0, 2, 4, 7, 9, 12].forEach((s, k) => tone(v, { f: note(s - 5), at: k * 0.04, dur: 0.25, type: "triangle", gain: 0.18 }));
}

/** Something went wrong: a kind little "uh-oh", never a buzzer. */
export function uhoh(v: Voice) {
  tone(v, { f: note(-5), dur: 0.22, type: "triangle", gain: 0.2 });
  tone(v, { f: note(-9), from: note(-8), glide: 0.2, at: 0.2, dur: 0.5, type: "triangle", gain: 0.2 });
}

/** Done (your image is saved): three bright notes. */
export function chime(v: Voice) {
  [7, 12, 16].forEach((s, k) => tone(v, { f: note(s), at: k * 0.08, dur: 0.6, gain: 0.145 }));
}

/** A small yes (link copied, sound switched on). */
export function blip(v: Voice) {
  const f = note(16);
  tone(v, { f, from: f * 0.7, glide: 0.025, dur: 0.12, gain: 0.18 });
}

/** Your year has arrived: a soft rising shimmer. */
export function arrive(v: Voice) {
  [0, 7, 12, 19].forEach((s, k) => tone(v, { f: note(s - 12), at: k * 0.06, dur: 0.7, gain: 0.09 }));
  hiss(v, { filter: "highpass", f: 6000, dur: 0.8, gain: 0.025, attack: 0.2 });
}
