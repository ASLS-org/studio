/**
 * A song's tempo and first downbeat, estimated from its audio, as a DAW does on import:
 *
 * - **Onsets:** the song split into eight bands (band-pass filters from 50 Hz to 6.4 kHz), each
 *   band's energy 200 times a second; the onset curve sums each band's rises in loudness (log
 *   energy), less a local mean, so kicks, snares and hats all count.
 * - **Tempo:** the curve's autocorrelation scored at a beat's period and its multiples (2 and 4
 *   beats: a tempo must also repeat by the bar, which rules out 3/2 errors), leaning towards
 *   120 BPM between a tempo and its double; then a comb over the whole song refines it to a
 *   hundredth of a BPM (a whole BPM when it fits as well) and finds where the beats fall.
 * - **Downbeat:** the beat of four where the harmony changes most (the bands' mean levels over
 *   the bar after it against the bar before), the low end hits hardest and the snare bands fall
 *   a beat and three beats later. Beats are placed with the low end counted twice (beats fall on
 *   kicks more than on snares).
 *
 * An estimate: the clip panel confirms it, halves or doubles it, or the operator drags it.
 *
 * @module models/audio/audio.tempo
 */

/** Onset frames a second */
const RATE = 200;
/** Tempi looked for (BPM) */
const RANGE = [60, 200];
/** The tempo most songs are near (BPM), and how far the lean reaches (octaves) */
const CENTRE = 120;
const LEAN = 1;
/** Songs shorter than this (s) get no estimate */
const SHORTEST = 6;
/** Band centres (Hz): low end, low mids (snare body), highs (snare, hats) */
const BANDS = [50, 100, 200, 400, 800, 1600, 3200, 6400];
const LOW_BANDS = [0, 1];
const SNARE_BANDS = [3, 4, 5];

/**
 * Each band's energy per frame (mono)
 *
 * @param {AudioBuffer} buffer
 * @returns {Array<Float32Array>}
 */
function bandEnergies(buffer) {
  const channels = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
  const { sampleRate } = buffer;
  const hop = sampleRate / RATE;
  const count = Math.floor(buffer.length / hop);
  const nb = BANDS.length;
  // Band-pass biquads (constant peak gain), Q 1.2
  const b0 = new Float64Array(nb);
  const a1 = new Float64Array(nb);
  const a2 = new Float64Array(nb);
  BANDS.forEach((f, b) => {
    const w = (2 * Math.PI * Math.min(f, sampleRate / 2.5)) / sampleRate;
    const alpha = Math.sin(w) / (2 * 1.2);
    const a0 = 1 + alpha;
    b0[b] = alpha / a0;
    a1[b] = (-2 * Math.cos(w)) / a0;
    a2[b] = (1 - alpha) / a0;
  });
  const x1 = new Float64Array(nb);
  const x2 = new Float64Array(nb);
  const y1 = new Float64Array(nb);
  const y2 = new Float64Array(nb);
  const out = BANDS.map(() => new Float32Array(count));
  const sums = new Float64Array(nb);
  for (let i = 0; i < count; i++) {
    sums.fill(0);
    const end = Math.floor((i + 1) * hop);
    for (let s = Math.floor(i * hop); s < end; s++) {
      let v = 0;
      for (let c = 0; c < channels.length; c++) v += channels[c][s];
      v /= channels.length;
      for (let b = 0; b < nb; b++) {
        const y = b0[b] * (v - x2[b]) - a1[b] * y1[b] - a2[b] * y2[b];
        x2[b] = x1[b];
        x1[b] = v;
        y2[b] = y1[b];
        y1[b] = y;
        sums[b] += y * y;
      }
    }
    for (let b = 0; b < nb; b++) out[b][i] = sums[b];
  }
  return out;
}

/**
 * Rises of a band's log energy (never below 0)
 *
 * @param {Float32Array} energy
 * @returns {Float32Array}
 */
function rises(energy) {
  const n = energy.length;
  const out = new Float32Array(n);
  let prev = Math.log(1e-10 + energy[0]);
  for (let i = 1; i < n; i++) {
    const l = Math.log(1e-10 + energy[i]);
    out[i] = Math.max(0, l - prev);
    prev = l;
  }
  return out;
}

/**
 * A curve less its mean over a tenth of a second each side, never below 0
 *
 * @param {Float32Array} curve
 * @returns {Float32Array}
 */
function peaks(curve) {
  const n = curve.length;
  const half = Math.round(RATE / 10);
  const out = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < Math.min(n, half); i++) sum += curve[i];
  for (let i = 0; i < n; i++) {
    if (i + half < n) sum += curve[i + half];
    if (i - half - 1 >= 0) sum -= curve[i - half - 1];
    const width = Math.min(n - 1, i + half) - Math.max(0, i - half) + 1;
    out[i] = Math.max(0, curve[i] - sum / width);
  }
  return out;
}

/**
 * Sum of some bands' curves
 *
 * @param {Array<Float32Array>} curves
 * @param {Array<Number>} which band indexes
 * @returns {Float32Array}
 */
function sumOf(curves, which) {
  const out = new Float32Array(curves[0].length);
  which.forEach((b) => {
    const c = curves[b];
    for (let i = 0; i < out.length; i++) out[i] += c[i];
  });
  return out;
}

/**
 * A curve read between its frames
 *
 * @param {Float32Array} curve
 * @param {Number} frame
 * @returns {Number}
 */
function at(curve, frame) {
  const i = Math.floor(frame);
  if (i < 0 || i + 1 >= curve.length) return 0;
  const f = frame - i;
  return curve[i] * (1 - f) + curve[i + 1] * f;
}

/**
 * The beat's period (frames) the autocorrelation likes best: scored at the period, 2 and 4
 * beats (and half a beat), leaning towards `CENTRE`
 *
 * @param {Float32Array} curve
 * @returns {Number}
 */
function period(curve) {
  const n = curve.length;
  const shortest = Math.floor((60 * RATE) / RANGE[1]);
  const longest = Math.ceil((60 * RATE) / RANGE[0]);
  // Less its mean: the autocorrelation then says how much more alike than chance
  let mean = 0;
  for (let i = 0; i < n; i++) mean += curve[i];
  mean /= n;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = curve[i] - mean;
  const ac = new Float32Array(longest * 4 + 2);
  for (let lag = Math.floor(shortest / 2); lag < ac.length; lag++) {
    let sum = 0;
    for (let i = 0; i + lag < n; i++) sum += c[i] * c[i + lag];
    ac[lag] = Math.max(0, sum / (n - lag));
  }
  // Between frames: the curve's value at a fractional lag
  const acAt = (lag) => {
    const i = Math.floor(lag);
    const f = lag - i;
    return i + 1 < ac.length ? ac[i] * (1 - f) + ac[i + 1] * f : 0;
  };
  let best = shortest;
  let bestScore = -1;
  for (let lag = shortest; lag <= longest; lag += 0.25) {
    const bpm = (60 * RATE) / lag;
    const lean = Math.exp(-0.5 * (Math.log2(bpm / CENTRE) / LEAN) ** 2);
    const score = (acAt(lag) + 0.75 * acAt(lag * 2) + 0.75 * acAt(lag * 4)
      + 0.25 * acAt(lag / 2)) * lean;
    if (score > bestScore) {
      bestScore = score;
      best = lag;
    }
  }
  return best;
}

/**
 * How well beats of a period, from a phase, fall on onsets over the whole song
 *
 * @param {Float32Array} curve
 * @param {Number} p period (frames)
 * @param {Number} phase first beat (frames)
 * @returns {Number}
 */
function comb(curve, p, phase) {
  let sum = 0;
  for (let t = phase; t < curve.length; t += p) sum += at(curve, t);
  return sum;
}

/**
 * The best phase of a period (frames) and its score
 *
 * @param {Float32Array} curve
 * @param {Number} p
 * @returns {{phase: Number, score: Number}}
 */
function phaseOf(curve, p) {
  let phase = 0;
  let score = -1;
  for (let f = 0; f < p; f += 0.5) {
    const s = comb(curve, p, f);
    if (s > score) {
      score = s;
      phase = f;
    }
  }
  return { phase, score };
}

/**
 * The mean of a curve, at least a tiny bit (to divide by)
 *
 * @param {Array<Number>} values
 * @returns {Number}
 */
const meanOf = (values) => Math.max(1e-9, values.reduce((a, b) => a + b, 0) / values.length);

/**
 * Which beat of four is the downbeat (0 to 3), from the beats found
 *
 * @param {Array<Float32Array>} energy each band's energy per frame
 * @param {Float32Array} low the low end's onsets
 * @param {Float32Array} snare the snare bands' onsets
 * @param {Number} phase the first beat (frames)
 * @param {Number} p the beat's period (frames)
 * @returns {Number}
 */
function downbeatOf(energy, low, snare, phase, p) {
  const n = energy[0].length;
  const beats = [];
  for (let t = phase; t + p < n; t += p) beats.push(t);
  if (beats.length < 8) return 0;
  // Per beat: each band's mean log level (the harmony), the onsets on the beat
  const levels = beats.map((t) => energy.map((band) => {
    let sum = 0;
    const from = Math.floor(t);
    const to = Math.floor(t + p);
    for (let i = from; i < to; i++) sum += Math.log(1e-10 + band[i]);
    return sum / Math.max(1, to - from);
  }));
  // How much the harmony changes going into each beat: the bar before against the bar after
  // (a whole bar each, so a drum pattern repeating by the bar cancels out)
  const change = beats.map((_, k) => {
    if (k < 4 || k + 4 > beats.length) return 0;
    let d = 0;
    for (let b = 0; b < energy.length; b++) {
      let before = 0;
      let after = 0;
      for (let j = 0; j < 4; j++) {
        before += levels[k - 4 + j][b];
        after += levels[k + j][b];
      }
      d += Math.abs(after - before) / 4;
    }
    return d;
  });
  const lows = beats.map((t) => Math.max(at(low, t), at(low, t + 1), at(low, t - 1)));
  const snares = beats.map((t) => Math.max(at(snare, t), at(snare, t + 1), at(snare, t - 1)));
  const [mc, ml, ms] = [meanOf(change), meanOf(lows), meanOf(snares)];
  let best = 0;
  let bestScore = -Infinity;
  for (let m = 0; m < 4; m++) {
    let score = 0;
    for (let k = m; k < beats.length; k += 4) {
      score += change[k] / mc + lows[k] / ml;
      // Snares on 2 and 4, rarely on 1 and 3
      const two = snares[k + 1] ?? 0;
      const four = snares[k + 3] ?? 0;
      score += 0.5 * ((two + four) / ms - (snares[k] + (snares[k + 2] ?? 0)) / ms);
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/**
 * A song's tempo and first downbeat, or null when it is too short or has no beat to find
 *
 * @param {AudioBuffer} buffer
 * @returns {?{bpm: Number, downbeat: Number}} downbeat in seconds into the file
 */
export default function detectTempo(buffer) {
  if (!buffer || buffer.duration < SHORTEST) return null;
  const energy = bandEnergies(buffer);
  const bandRises = energy.map(rises);
  const curve = peaks(sumOf(bandRises, BANDS.map((_, b) => b)));
  if (!curve.some((v) => v > 0)) return null;
  const low = peaks(sumOf(bandRises, LOW_BANDS));
  const snare = peaks(sumOf(bandRises, SNARE_BANDS));
  // Where beats fall: the onsets, the low end counted twice
  const beatCurve = new Float32Array(curve.length);
  for (let i = 0; i < curve.length; i++) beatCurve[i] = curve[i] + 2 * low[i];
  // Refined around the autocorrelation's period: twentieths of a BPM, then hundredths
  let bpm = (60 * RATE) / period(curve);
  let best = { phase: 0, score: -1 };
  const search = (from, to, step) => {
    const around = bpm;
    for (let b = Math.max(RANGE[0], around + from); b <= Math.min(RANGE[1], around + to);
      b += step) {
      const found = phaseOf(beatCurve, (60 * RATE) / b);
      if (found.score > best.score) {
        best = found;
        bpm = b;
      }
    }
  };
  search(-1.5, 1.5, 0.05);
  search(-0.05, 0.05, 0.01);
  // Most songs are on a whole BPM: taken when it fits nearly as well
  const whole = Math.round(bpm);
  const wholeFit = phaseOf(beatCurve, (60 * RATE) / whole);
  if (wholeFit.score >= best.score * 0.98) {
    bpm = whole;
    best = wholeFit;
  } else {
    bpm = Math.round(bpm * 100) / 100;
  }
  const p = (60 * RATE) / bpm;
  const bar = downbeatOf(energy, low, snare, best.phase, p);
  const downbeat = Math.round(((best.phase + bar * p) / RATE) * 1000) / 1000;
  return { bpm, downbeat };
}
