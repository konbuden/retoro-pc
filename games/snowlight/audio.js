// The soundscape is synthesized locally. The context is opened only by unlock()
// from a user gesture; movement and animation never attempt an automatic resume.
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));

export class SnowAudio {
  constructor() {
    this.enabled = false;
    this.paused = false;
    this.context = null;
    this.master = null;
    this.loops = [];
    this.voices = new Set();
    this.lastStep = -10;
    this.lastDiscovery = -10;
    this.surface = 'snow';
    this.time = 0;
    this.stepSide = 1;
    this.disposed = false;
  }

  async unlock() {
    if (this.disposed) return false;
    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) return false;
    try {
      if (!this.context) {
        try {
          if (navigator.audioSession) navigator.audioSession.type = 'playback';
        } catch { /* Older Safari does not expose Audio Session. */ }
        this.context = new AudioContext({ latencyHint: 'interactive' });
        this._build();
      }
      this.enabled = true;
      // Start a silent buffer in this same gesture as a Safari audio unlock.
      const silent = this.context.createBufferSource();
      silent.buffer = this.context.createBuffer(1, 1, this.context.sampleRate);
      silent.connect(this.master);
      silent.onended = () => silent.disconnect();
      silent.start();
      await this.context.resume();
      this._fade();
      return this.context.state === 'running';
    } catch {
      this.enabled = false;
      this._fade();
      return false;
    }
  }

  _build() {
    const ctx = this.context;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -18;
    limiter.knee.value = 16;
    limiter.ratio.value = 3;
    limiter.attack.value = 0.015;
    limiter.release.value = 0.25;
    this.master.connect(limiter);
    limiter.connect(ctx.destination);
    this.limiter = limiter;

    const duration = 6;
    const noise = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = noise.getChannelData(channel);
      let brown = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + white * 0.035) / 1.035;
        data[i] = white * 0.46 + brown * 1.9;
      }
      // Crossfade the ends so the wind has no repeating boundary click.
      const blend = Math.floor(ctx.sampleRate * 0.08);
      for (let i = 0; i < blend; i++) {
        const factor = i / blend;
        const end = data[data.length - blend + i];
        const start = data[i];
        data[data.length - blend + i] = end * (1 - factor) + start * factor;
      }
    }
    this.noise = noise;

    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    this.windHigh = ctx.createBiquadFilter();
    this.windHigh.type = 'highpass';
    this.windHigh.frequency.value = 85;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 1150;
    this.windFilter.Q.value = 0.35;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.10;
    wind.connect(this.windHigh).connect(this.windFilter).connect(this.windGain).connect(this.master);
    wind.start();
    this.loops.push(wind);

    // Tires on wet packed snow are heard before a slow car draws alongside.
    const tires = ctx.createBufferSource();
    tires.buffer = noise;
    tires.loop = true;
    this.tireFilter = ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 460;
    this.tireFilter.Q.value = 0.5;
    this.carGain = ctx.createGain();
    this.carGain.gain.value = 0;
    this.carPan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
    tires.connect(this.tireFilter).connect(this.carGain).connect(this.carPan).connect(this.master);
    tires.start(0, 2.3);
    this.loops.push(tires);

    const engine = ctx.createOscillator();
    engine.type = 'triangle';
    engine.frequency.value = 53;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 190;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    engine.connect(engineFilter).connect(this.engineGain).connect(this.carPan);
    engine.start();
    this.engine = engine;
    this.loops.push(engine);
  }

  _fade() {
    if (!this.master || !this.context || this.context.state === 'closed') return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled && !this.paused ? 0.75 : 0, now, 0.055);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this._fade();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    this._fade();
  }

  update(dt, state = {}) {
    this.time += Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    this.surface = state.surface || this.surface;
    if (!this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const shelter = clamp(Number(state.shelter) || 0);
    const force = Number.isFinite(state.wind) ? clamp(state.wind, 0, 2) : 0.65;
    const gust = 0.66 + Math.sin(this.time * 0.31) * 0.18 + Math.sin(this.time * 0.83 + 1.7) * 0.12;
    const exposure = 1 - shelter * 0.78;
    this.windGain.gain.setTargetAtTime((0.065 + force * 0.12) * gust * exposure, now, 0.4);
    this.windFilter.frequency.setTargetAtTime(650 + force * 1300 * gust * exposure, now, 0.4);
    const distance = Number.isFinite(state.carDistance) ? Math.max(0, state.carDistance) : Infinity;
    const proximity = clamp(1 - distance / 32);
    const carLevel = proximity * proximity;
    this.carGain.gain.setTargetAtTime(carLevel * 0.18 * exposure, now, 0.12);
    this.engineGain.gain.setTargetAtTime(carLevel * 0.048 * exposure, now, 0.12);
    this.engine.frequency.setTargetAtTime(51 + Math.sin(this.time * 0.7) * 3 + carLevel * 8, now, 0.15);
    if (this.carPan.pan) {
      // Optional carBearing is in world radians, matching player yaw.
      const bearing = Number.isFinite(state.carBearing) ? state.carBearing : 0;
      this.carPan.pan.setTargetAtTime(clamp(Math.sin(bearing - (state.yaw || 0)), -0.85, 0.85), now, 0.12);
    }
  }

  _ready() {
    return this.enabled && !this.paused && this.context && this.context.state === 'running';
  }

  step(surface = this.surface, speed = 1) {
    if (!this._ready()) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    // A rate guard also keeps accidental duplicated touch events bounded.
    if (now - this.lastStep < 0.16 || this.voices.size > 12) return;
    this.lastStep = now;
    this.stepSide *= -1;
    const slush = surface === 'slush';
    const packed = surface === 'packed';
    const length = slush ? 0.29 : packed ? 0.19 : 0.34;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    const grainCount = packed ? 13 : 26;
    // Small irregular impacts spread through a footfall make snow compress and
    // break apart, rather than sounding like a single burst of white noise.
    for (let grain = 0; grain < grainCount; grain++) {
      const start = Math.floor(Math.pow(Math.random(), 1.55) * (samples.length * 0.77));
      const size = Math.floor(ctx.sampleRate * (0.0015 + Math.random() * 0.007));
      const level = 0.2 + Math.random() * 0.6;
      for (let i = 0; i < size && start + i < samples.length; i++) {
        samples[start + i] += (Math.random() * 2 - 1) * Math.exp(-i / (size * 0.24)) * level;
      }
    }
    let smooth = 0;
    for (let i = 0; i < samples.length; i++) {
      const time = i / ctx.sampleRate;
      const envelope = Math.min(1, time / 0.012) * Math.exp(-time / (slush ? 0.095 : 0.075));
      const white = Math.random() * 2 - 1;
      smooth = smooth * 0.86 + white * 0.14;
      const body = Math.sin(time * Math.PI * 2 * (packed ? 105 : 74)) * Math.exp(-time * 32);
      samples[i] = clamp((samples[i] * 0.55 + (slush ? smooth * 1.2 : white * 0.13) + body * 0.4) * envelope, -1, 1);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.92 + Math.random() * 0.14;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = slush ? 1750 : packed ? 2400 : 4400;
    filter.Q.value = 0.45;
    const gain = ctx.createGain();
    gain.gain.value = (packed ? 0.34 : 0.42) * clamp(speed, 0.45, 1.5);
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
    if (pan.pan) pan.pan.value = this.stepSide * 0.13;
    source.connect(filter).connect(gain).connect(pan).connect(this.master);
    this.voices.add(source);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      pan.disconnect();
      this.voices.delete(source);
    };
    source.start();
  }

  discover() {
    if (!this._ready()) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    if (now - this.lastDiscovery < 0.8) return;
    this.lastDiscovery = now;
    // One quiet, short glass resonance; there is no background music.
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(740, now);
    tone.frequency.exponentialRampToValueAtTime(690, now + 0.35);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    tone.connect(gain).connect(this.master);
    this.voices.add(tone);
    tone.onended = () => {
      tone.disconnect();
      gain.disconnect();
      this.voices.delete(tone);
    };
    tone.start(now);
    tone.stop(now + 0.7);
  }

  dispose() {
    this.disposed = true;
    this.enabled = false;
    for (const source of [...this.loops, ...this.voices]) {
      try { source.stop(); } catch { /* A transient voice may already be over. */ }
      try { source.disconnect(); } catch { /* Context may already be closed. */ }
    }
    this.loops.length = 0;
    this.voices.clear();
    if (this.context && this.context.state !== 'closed') this.context.close().catch(() => {});
  }
}

export default SnowAudio;
