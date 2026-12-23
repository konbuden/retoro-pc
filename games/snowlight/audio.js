// Wind and distant traffic are synthesized locally; footsteps use bundled CC0
// recordings. Only a user gesture opens/resumes the context. See assets/audio/recordings.json.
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
    this.stepBuffers = {};
    this.stepsReady = false;
    this.stepsLoading = null;
    this.stepLoadError = null;
    this.stepVoices = new Map();
    this.lastSample = {snow: -1, slush: -1};
    this.stepHistory = [];
    this.wasMoving = false;
    this.auditionActive = false;
    this.auditionToken = 0;
    this.recordingDestination = null;
    this.stepLayout = {stride: .64, duration: .52, lead: .085, snow: 10, slush: 8};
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
      await this._loadSteps();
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
    // A video capture receives the same post-limiter mix heard by the player.
    if (typeof ctx.createMediaStreamDestination === 'function') {
      this.recordingDestination = ctx.createMediaStreamDestination();
      limiter.connect(this.recordingDestination);
    }
    this.ambience = ctx.createGain();
    this.ambience.gain.value = 1;
    this.ambience.connect(this.master);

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
    this.windGain.gain.value = 0.035;
    wind.connect(this.windHigh).connect(this.windFilter).connect(this.windGain).connect(this.ambience);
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
    tires.connect(this.tireFilter).connect(this.carGain).connect(this.carPan).connect(this.ambience);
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
    this.master.gain.setTargetAtTime(this.enabled && (!this.paused || this.auditionActive) ? 0.75 : 0, now, 0.035);
    if (this.ambience) {
      this.ambience.gain.cancelScheduledValues(now);
      this.ambience.gain.setTargetAtTime(this.enabled && !this.paused && !this.auditionActive ? 1 : 0, now, .035);
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) this._stopFootsteps(.035);
    this._fade();
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (this.paused) this._stopFootsteps(.035);
    this._fade();
  }

  update(dt, state = {}) {
    this.time += Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    this.surface = state.surface || this.surface;
    if (state.moving === false && this.wasMoving && !this.auditionActive) this._stopFootsteps(.07);
    if (typeof state.moving === 'boolean') this.wasMoving = state.moving;
    if (!this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const shelter = clamp(Number(state.shelter) || 0);
    const force = Number.isFinite(state.wind) ? clamp(state.wind, 0, 2) : 0.65;
    const gust = 0.66 + Math.sin(this.time * 0.31) * 0.18 + Math.sin(this.time * 0.83 + 1.7) * 0.12;
    const exposure = 1 - shelter * 0.78;
    this.windGain.gain.setTargetAtTime((0.025 + force * 0.045) * gust * exposure, now, 0.4);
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

  async _loadSteps() {
    if (this.stepsLoading) return this.stepsLoading;
    this.stepsLoading = (async () => {
      try {
        const manifestURL = new URL('./assets/audio/recordings.json', import.meta.url);
        const response = await fetch(manifestURL);
        if (!response.ok) throw new Error('Footstep manifest unavailable');
        const manifest = await response.json();
        this.stepLayout.stride = manifest.stride;
        this.stepLayout.duration = manifest.stepDuration;
        this.stepLayout.lead = manifest.runtimeContactCropSeconds ?? .085;
        await Promise.all(['snow', 'slush'].map(async name => {
          const entry = manifest.recordings[name];
          const result = await fetch(new URL(entry.atlas, manifestURL));
          if (!result.ok) throw new Error(name + ' footstep recording unavailable');
          this.stepBuffers[name] = await this.context.decodeAudioData(await result.arrayBuffer());
          this.stepLayout[name] = entry.count;
        }));
        this.stepsReady = Boolean(this.stepBuffers.snow && this.stepBuffers.slush);
      } catch (error) {
        this.stepLoadError = String(error.message || error);
        this.stepsReady = false;
      }
      return this.stepsReady;
    })();
    return this.stepsLoading;
  }

  getRecordingStream() {
    return this.recordingDestination?.stream || null;
  }

  getDiagnostics() {
    return {
      recordedReady: this.stepsReady,
      loadError: this.stepLoadError,
      counts: {snow: this.stepLayout.snow, slush: this.stepLayout.slush},
      activeSteps: this.stepVoices.size,
      history: this.stepHistory.map(step => ({...step})),
      contextState: this.context?.state || 'unopened'
    };
  }

  _stopFootsteps(fade = .07) {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.auditionToken++;
    this.auditionActive = false;
    for (const [source, voice] of this.stepVoices) {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setTargetAtTime(0, now, Math.max(.008, fade / 3));
      try { source.stop(now + fade); } catch { /* Already finished. */ }
    }
  }

  _fallbackFootfall(surface) {
    // A quiet pressure/friction fallback only; it never invents a tonal impact.
    const ctx = this.context, duration = .39;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate;
      const white = Math.random() * 2 - 1;
      low = low * .88 + white * .12;
      const pressure = Math.sin(Math.min(1, t / .22) * Math.PI) * Math.exp(-t * 6);
      const grains = Math.pow(Math.max(0, Math.sin(t * 370 + Math.sin(t * 101) * 7)), 9);
      data[i] = (low * .62 + white * grains * .12) * pressure * (surface === 'slush' ? .75 : 1);
    }
    return buffer;
  }

  _woodFootfall() {
    // A shoe settling onto a dry floor: short, softly damped pressure and a
    // little sole friction. Reuse the ambient noise, with no snowy grain layer.
    const ctx = this.context, duration = .23;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0), noise = this.noise.getChannelData(0);
    const offset = Math.floor(Math.random() * (noise.length - data.length));
    let pressureNoise = 0, frictionNoise = 0, peak = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate, sample = noise[offset + i];
      pressureNoise += (sample - pressureNoise) * .045;
      frictionNoise += (sample - frictionNoise) * .14;
      const pressure = Math.min(1, t / .016) * Math.exp(-Math.max(0, t - .016) / .043);
      const friction = Math.min(1, t / .04) * Math.exp(-Math.max(0, t - .04) / .046);
      const tail = Math.min(1, (duration - t) / .02);
      data[i] = (pressureNoise * pressure + frictionNoise * friction * .12) * tail;
      peak = Math.max(peak, Math.abs(data[i]));
    }
    const level = peak > 0 ? .42 / peak : 0;
    for (let i = 0; i < data.length; i++) data[i] *= level;
    return buffer;
  }

  _playFootfall(surface, speed, when = this.context.currentTime, preview = false) {
    const wood = surface === 'wood';
    const ctx = this.context, group = wood ? 'wood' : surface === 'slush' ? 'slush' : 'snow';
    const recorded = !wood && Boolean(this.stepBuffers[group]);
    const count = this.stepLayout[group];
    const previous = this.lastSample[group];
    // Pick uniformly from every sample except the immediately preceding one.
    const index = wood ? 0 : previous < 0 ? Math.floor(Math.random() * count) : (previous + 1 + Math.floor(Math.random() * (count - 1))) % count;
    if (!wood) this.lastSample[group] = index;
    const source = ctx.createBufferSource();
    source.buffer = wood ? this._woodFootfall() : recorded ? this.stepBuffers[group] : this._fallbackFootfall(surface);
    source.playbackRate.value = .985 + Math.random() * .03;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = wood ? 1750 : surface === 'packed' ? 5900 : surface === 'slush' ? 7000 : 8600;
    filter.Q.value = .38;
    const gain = ctx.createGain();
    const level = (wood ? .29 : surface === 'packed' ? .43 : surface === 'slush' ? .59 : .55) * clamp(speed, .7, 1.2);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(level, when + .006);
    const pan = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
    this.stepSide *= -1;
    if (pan.pan) pan.pan.value = this.stepSide * .085;
    source.connect(filter).connect(gain).connect(pan).connect(this.master);
    this.voices.add(source);
    const duration = recorded ? this.stepLayout.duration - this.stepLayout.lead : source.buffer.duration;
    const offset = recorded ? index * this.stepLayout.stride + this.stepLayout.lead : 0;
    this.stepHistory.push({surface, group, sample: index, recorded, contactTime: when, pressurePeakDelay: wood ? .016 : recorded ? .035 : .1, preview});
    if (this.stepHistory.length > 120) this.stepHistory.shift();
    let complete;
    const ended = new Promise(resolve => { complete = resolve; });
    this.stepVoices.set(source, {gain, preview});
    source.onended = () => {
      source.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();
      this.voices.delete(source);this.stepVoices.delete(source);complete();
    };
    source.start(when, offset, duration);
    return ended;
  }

  step(surface = this.surface, speed = 1) {
    if (!this._ready() || this.auditionActive) return false;
    const now = this.context.currentTime;
    if (now - this.lastStep < .24 || this.stepVoices.size > 5) return false;
    this.lastStep = now;
    this._playFootfall(surface, speed);
    return true;
  }

  async audition(surface = 'snow') {
    if (!await this.unlock()) return false;
    this._stopFootsteps(.025);
    const token = ++this.auditionToken;
    this.auditionActive = true;this._fade();
    const now = this.context.currentTime + .04;
    await Promise.all([0, .62, 1.24].map(delay => this._playFootfall(surface, 1, now + delay, true)));
    if (token === this.auditionToken) { this.auditionActive = false;this._fade(); }
    return true;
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
    this._stopFootsteps(.01);
    for (const source of [...this.loops, ...this.voices]) {
      try { source.stop(); } catch { /* A transient voice may already be over. */ }
      try { source.disconnect(); } catch { /* Context may already be closed. */ }
    }
    this.loops.length = 0;
    this.voices.clear();
    this.stepVoices.clear();
    if (this.recordingDestination) {
      this.recordingDestination.stream.getTracks().forEach(track => track.stop());
      this.recordingDestination.disconnect();
    }
    if (this.context && this.context.state !== 'closed') this.context.close().catch(() => {});
  }
}

export default SnowAudio;
