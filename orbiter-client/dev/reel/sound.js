// The reel's sound: the game's music under sound effects made here (the game has only a beep and a
// click of its own). Everything is laid on one timeline and rendered once, offline, into a single
// buffer: the preview plays that buffer from wherever the picture is, and the final video gets the
// very same samples (reel.js `wav`).
const RATE = 48000

function noise(ctx, seconds, seed) {
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * RATE), RATE)
  const data = buffer.getChannelData(0)
  let a = seed >>> 0
  for (let i = 0; i < data.length; i++) {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    data[i] = (((t ^ (t >>> 14)) >>> 0) / 2147483648) - 1
  }
  return buffer
}

// Each effect: (ctx, out, at, cue) → schedules its nodes. Gains are before the mix's own level.
const EFFECTS = {
  /** Air that isn't there: a band of noise sweeping past. */
  whoosh(ctx, out, at, { seconds = 1, from = 300, to = 1800, gain = 0.5, seed = 1 }) {
    const source = new AudioBufferSourceNode(ctx, { buffer: noise(ctx, seconds, seed) })
    const band = new BiquadFilterNode(ctx, { type: 'bandpass', Q: 0.9 })
    band.frequency.setValueAtTime(from, at)
    band.frequency.exponentialRampToValueAtTime(to, at + seconds)
    const level = new GainNode(ctx, { gain: 0 })
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(gain, at + seconds * 0.45)
    level.gain.linearRampToValueAtTime(0, at + seconds)
    source.connect(band).connect(level).connect(out)
    source.start(at)
  },
  /** Engines: low noise and a deep tone, swelling and falling away. */
  rumble(ctx, out, at, { seconds = 2, gain = 0.5, peak = 0.4, seed = 2, tone = 52 }) {
    const source = new AudioBufferSourceNode(ctx, { buffer: noise(ctx, seconds, seed) })
    const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 170, Q: 0.6 })
    const hum = new OscillatorNode(ctx, { type: 'sawtooth', frequency: tone })
    const soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 150 })
    const level = new GainNode(ctx, { gain: 0 })
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(gain, at + seconds * peak)
    level.gain.linearRampToValueAtTime(0, at + seconds)
    source.connect(low).connect(level)
    hum.connect(soft).connect(new GainNode(ctx, { gain: 0.5 })).connect(level)
    level.connect(out)
    source.start(at)
    hum.start(at)
    hum.stop(at + seconds)
  },
  /** Metal meeting metal. */
  clunk(ctx, out, at, { gain = 0.8, tone = 95 }) {
    const thud = new OscillatorNode(ctx, { type: 'sine', frequency: tone })
    thud.frequency.setValueAtTime(tone, at)
    thud.frequency.exponentialRampToValueAtTime(tone * 0.45, at + 0.22)
    const level = new GainNode(ctx, { gain: 0 })
    level.gain.setValueAtTime(gain, at)
    level.gain.exponentialRampToValueAtTime(0.001, at + 0.32)
    thud.connect(level).connect(out)
    thud.start(at)
    thud.stop(at + 0.35)
    const click = new AudioBufferSourceNode(ctx, { buffer: noise(ctx, 0.05, 7) })
    const high = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 1800 })
    const tick = new GainNode(ctx, { gain: 0 })
    tick.gain.setValueAtTime(gain * 0.5, at)
    tick.gain.exponentialRampToValueAtTime(0.001, at + 0.05)
    click.connect(high).connect(tick).connect(out)
    click.start(at)
  },
  /** A motor: the clamp's boom, its fingers. */
  servo(ctx, out, at, { seconds = 1, gain = 0.12, from = 150, to = 230 }) {
    const motor = new OscillatorNode(ctx, { type: 'sawtooth', frequency: from })
    motor.frequency.setValueAtTime(from, at)
    motor.frequency.linearRampToValueAtTime(to, at + seconds * 0.3)
    motor.frequency.linearRampToValueAtTime(from * 0.8, at + seconds)
    const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 620, Q: 2.5 })
    const level = new GainNode(ctx, { gain: 0 })
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(gain, at + 0.06)
    level.gain.setValueAtTime(gain, at + seconds - 0.08)
    level.gain.linearRampToValueAtTime(0, at + seconds)
    motor.connect(band).connect(level).connect(out)
    motor.start(at)
    motor.stop(at + seconds)
  },
  /** A tone climbing: the jump winding up. */
  charge(ctx, out, at, { seconds = 1.5, gain = 0.3, from = 70, to = 1100 }) {
    const tone = new OscillatorNode(ctx, { type: 'sawtooth', frequency: from })
    tone.frequency.setValueAtTime(from, at)
    tone.frequency.exponentialRampToValueAtTime(to, at + seconds)
    const soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 400 })
    soft.frequency.setValueAtTime(300, at)
    soft.frequency.exponentialRampToValueAtTime(5000, at + seconds)
    const level = new GainNode(ctx, { gain: 0 })
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(gain, at + seconds * 0.9)
    level.gain.linearRampToValueAtTime(0, at + seconds)
    tone.connect(soft).connect(level).connect(out)
    tone.start(at)
    tone.stop(at + seconds)
  },
  /** The floor dropping out: the jump itself, the title's hit. */
  boom(ctx, out, at, { gain = 0.9, seconds = 1.4, tone = 62 }) {
    const sub = new OscillatorNode(ctx, { type: 'sine', frequency: tone })
    sub.frequency.setValueAtTime(tone, at)
    sub.frequency.exponentialRampToValueAtTime(tone * 0.42, at + seconds)
    const level = new GainNode(ctx, { gain: 0 })
    level.gain.setValueAtTime(gain, at)
    level.gain.exponentialRampToValueAtTime(0.001, at + seconds)
    sub.connect(level).connect(out)
    sub.start(at)
    sub.stop(at + seconds)
    const burst = new AudioBufferSourceNode(ctx, { buffer: noise(ctx, 0.5, 11) })
    const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900 })
    low.frequency.setValueAtTime(2400, at)
    low.frequency.exponentialRampToValueAtTime(120, at + 0.5)
    const crack = new GainNode(ctx, { gain: 0 })
    crack.gain.setValueAtTime(gain * 0.6, at)
    crack.gain.exponentialRampToValueAtTime(0.001, at + 0.5)
    burst.connect(low).connect(crack).connect(out)
    burst.start(at)
  }
}

/**
 * Renders the whole soundtrack.
 * @param {object} mix
 * @param {number} mix.seconds
 * @param {{ at: number, kind: string }[]} mix.cues  the effects (the rest of each cue is the effect's own)
 * @param {{ music: ArrayBuffer | null, at: number, until: number, from?: number, fadeIn?: number, fadeOut?: number }[]} mix.tracks
 *   the music: each encoded track, when it plays (seconds of the reel), where in the track it starts, and its fades
 * @param {number} mix.musicLevel
 * @param {number} mix.effectsLevel
 * @returns {Promise<AudioBuffer>}
 */
export async function soundtrack({ seconds, cues, tracks = [], musicLevel = 0.8, effectsLevel = 0.7 }) {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE)
  const master = new DynamicsCompressorNode(ctx, { threshold: -10, ratio: 4, attack: 0.004, release: 0.2 })
  master.connect(ctx.destination)
  for (const { music, at, until, from = 0, fadeIn = 0.35, fadeOut = 1.2 } of tracks) {
    if (!music) continue
    const track = new AudioBufferSourceNode(ctx, { buffer: await ctx.decodeAudioData(music.slice(0)) })
    const level = new GainNode(ctx, { gain: 0 })
    const end = Math.min(until, seconds)
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(musicLevel, at + fadeIn)
    level.gain.setValueAtTime(musicLevel, end - fadeOut)
    level.gain.linearRampToValueAtTime(0, end)
    track.connect(level).connect(master)
    track.start(at, from)
    track.stop(end + 0.05)
  }
  const effects = new GainNode(ctx, { gain: effectsLevel })
  effects.connect(master)
  for (const cue of cues) EFFECTS[cue.kind]?.(ctx, effects, cue.at, cue)
  return ctx.startRendering()
}

/** A buffer as a WAV file's bytes (16 bit), for the final video's sound. */
export function wav(buffer) {
  const channels = buffer.numberOfChannels
  const frames = buffer.length
  const bytes = new DataView(new ArrayBuffer(44 + frames * channels * 2))
  const text = (at, s) => [...s].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  bytes.setUint32(4, 36 + frames * channels * 2, true)
  text(8, 'WAVEfmt ')
  bytes.setUint32(16, 16, true)
  bytes.setUint16(20, 1, true)
  bytes.setUint16(22, channels, true)
  bytes.setUint32(24, buffer.sampleRate, true)
  bytes.setUint32(28, buffer.sampleRate * channels * 2, true)
  bytes.setUint16(32, channels * 2, true)
  bytes.setUint16(34, 16, true)
  text(36, 'data')
  bytes.setUint32(40, frames * channels * 2, true)
  const data = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c))
  for (let i = 0, at = 44; i < frames; i++) for (let c = 0; c < channels; c++, at += 2) bytes.setInt16(at, Math.max(-1, Math.min(1, data[c][i])) * 32767, true)
  return bytes.buffer
}
