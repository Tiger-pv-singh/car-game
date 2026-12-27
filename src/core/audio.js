/**
 * Procedural Web Audio synthesizer (zero external audio files).
 * Gated behind user gesture via unlock(), with global mute and per-layer sliders.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.unlocked = false;
    this.muted = false;

    this.volumes = {
      master: 0.72,
      rain: 0.12,
      birds: 0.25,
      lofi: 0.34
    };

    this.radioOn = true;
    this.masterGain = null;
    this.rainGain = null;
    this.lofiGain = null;

    this._birdTimer = null;
    this._lofiTimer = null;
    this._emberTimer = null;
    this._lofiLfo = null;
    this._lofiLfoGain = null;
    this._tapNoiseBuf = null;
    this._lastFootstepAt = -10;
    this._footstepSide = 0;
    this._chordStep = 0;
    this._listeners = [];
  }

  onChange(fn) {
    this._listeners.push(fn);
  }

  _emit() {
    for (const fn of this._listeners) fn(this.getState());
  }

  getState() {
    return {
      unlocked: this.unlocked,
      muted: this.muted,
      radioOn: this.radioOn,
      volumes: { ...this.volumes }
    };
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._buildGraph();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.unlocked) {
      this.unlocked = true;
      this._startLoops();
      this._applyGains();
      this._emit();
    }
  }

  _buildGraph() {
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.ctx.destination);

    // Analyser for mini-OS visualizer
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.masterGain.connect(this.analyser);

    // --- Rain bed (filtered brown/pink noise) ---
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 1150;
    const rainHigh = this.ctx.createBiquadFilter();
    rainHigh.type = 'highpass';
    rainHigh.frequency.value = 180;

    const bufLen = this.ctx.sampleRate * 3;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    rainSrc.connect(rainHigh);
    rainHigh.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // --- Lo-fi chord bus ---
    this.lofiGain = this.ctx.createGain();
    this.lofiGain.gain.value = 0;
    this.lofiFilter = this.ctx.createBiquadFilter();
    this.lofiFilter.type = 'lowpass';
    this.lofiFilter.frequency.value = 780;
    this.lofiFilter.Q.value = 0.65;
    this.lofiGain.connect(this.lofiFilter);
    this.lofiFilter.connect(this.masterGain);

    // Slow lush filter breath for warm, living lo-fi movement (~13s cycle)
    this._lofiLfo = this.ctx.createOscillator();
    this._lofiLfo.type = 'sine';
    this._lofiLfo.frequency.value = 0.075;
    this._lofiLfoGain = this.ctx.createGain();
    this._lofiLfoGain.gain.value = 210;
    this._lofiLfo.connect(this._lofiLfoGain);
    this._lofiLfoGain.connect(this.lofiFilter.frequency);
    this._lofiLfo.start();

    // Reusable short noise buffer for footsteps, ember pops, and page turns
    const tapLen = Math.floor(this.ctx.sampleRate * 0.2);
    this._tapNoiseBuf = this.ctx.createBuffer(1, tapLen, this.ctx.sampleRate);
    const tapData = this._tapNoiseBuf.getChannelData(0);
    for (let i = 0; i < tapLen; i++) {
      tapData[i] = Math.random() * 2 - 1;
    }
  }

  _startLoops() {
    if (this._lofiTimer) clearInterval(this._lofiTimer);
    if (this._birdTimer) clearInterval(this._birdTimer);
    if (this._emberTimer) clearTimeout(this._emberTimer);

    // Warm Rhodes-inspired jazzy lo-fi progression (Fmaj9 - Em7 - Dm9 - Cmaj9)
    const chords = [
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [164.81, 196.0, 246.94, 293.66],        // Em7
      [146.83, 220.0, 261.63, 329.63],        // Dm9
      [130.81, 196.0, 246.94, 293.66]         // Cmaj9
    ];

    const playChord = () => {
      if (!this.ctx || this.muted || !this.radioOn || this.volumes.lofi <= 0.01) return;
      const now = this.ctx.currentTime;
      const freqs = chords[this._chordStep % chords.length];
      this._chordStep++;

      // Subtle gentle soft bass warmth (root an octave lower)
      const bassOsc = this.ctx.createOscillator();
      const bassEnv = this.ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(freqs[0] * 0.5, now);
      bassEnv.gain.setValueAtTime(0.0001, now);
      bassEnv.gain.exponentialRampToValueAtTime(0.09, now + 0.26);
      bassEnv.gain.exponentialRampToValueAtTime(0.0006, now + 3.55);
      bassOsc.connect(bassEnv);
      bassEnv.connect(this.lofiGain);
      bassOsc.start(now);
      bassOsc.stop(now + 3.7);

      freqs.forEach((f, idx) => {
        const startAt = now + idx * 0.028;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f * (1 + (Math.random() - 0.5) * 0.004), startAt);
        env.gain.setValueAtTime(0.0001, startAt);
        env.gain.exponentialRampToValueAtTime(idx === 0 ? 0.115 : 0.052, startAt + 0.14);
        env.gain.exponentialRampToValueAtTime(0.0008, startAt + 3.45);
        osc.connect(env);
        env.connect(this.lofiGain);
        osc.start(startAt);
        osc.stop(startAt + 3.6);
      });
    };

    playChord();
    this._lofiTimer = setInterval(playChord, 3400);

    // Periodic ambient birdsong chirps
    this._birdTimer = setInterval(() => {
      if (!this.ctx || this.muted || this.volumes.birds <= 0.02) return;
      if (Math.random() < 0.58) this._playBirdChirp(this.volumes.birds * 0.22);
    }, 2900);

    // Rare cozy vinyl/hearth crackle when radio or rain is active
    const scheduleEmber = () => {
      const waitMs = 1700 + Math.random() * 3400;
      this._emberTimer = setTimeout(() => {
        const radioActive = this.radioOn && this.volumes.lofi > 0.02;
        const rainActive = this.volumes.rain > 0.04;
        if (this.ctx && this.unlocked && !this.muted && (radioActive || rainActive)) {
          if (Math.random() < 0.65) this.playCracklingEmber(0.8 + Math.random() * 0.4);
        }
        scheduleEmber();
      }, waitMs);
    };
    scheduleEmber();
  }

  _playBirdChirp(amp = 0.06) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const base = 1700 + Math.random() * 1400;
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const t = now + i * (0.11 + Math.random() * 0.05);
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * (1 + i * 0.08), t);
      osc.frequency.exponentialRampToValueAtTime(base * (1.28 + Math.random() * 0.18), t + 0.075);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(amp, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  _applyGains() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const master = this.muted ? 0 : this.volumes.master;
    this.masterGain.gain.setTargetAtTime(master, now, 0.08);
    this.rainGain.gain.setTargetAtTime(this.volumes.rain * 0.65, now, 0.25);
    this.lofiGain.gain.setTargetAtTime(this.radioOn ? this.volumes.lofi * 0.85 : 0, now, 0.15);
  }

  setVolume(channel, value) {
    if (!(channel in this.volumes)) return;
    this.volumes[channel] = Math.max(0, Math.min(1, Number(value)));
    if (channel === 'lofi' && this.volumes.lofi > 0.02) this.radioOn = true;
    this._applyGains();
    this._emit();
  }

  setMuted(muted) {
    this.muted = !!muted;
    this._applyGains();
    this._emit();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  toggleRadio() {
    this.radioOn = !this.radioOn;
    if (this.radioOn && this.volumes.lofi < 0.05) {
      this.volumes.lofi = 0.34;
    }
    this._applyGains();
    this._emit();
    return this.radioOn;
  }

  applyMoodMix(rainVol, birdVol) {
    this.volumes.rain = Math.max(0, Math.min(1, rainVol));
    this.volumes.birds = Math.max(0, Math.min(1, birdVol));
    this._applyGains();
    this._emit();
  }

  getVisualizerData() {
    if (!this.analyser) return null;
    const arr = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(arr);
    return arr;
  }

  // --- One-shot SFX ---
  _tone(freqStart, freqEnd, duration, type = 'sine', vol = 0.12) {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPickup() {
    this._tone(340, 560, 0.11, 'triangle', 0.14);
  }

  playPlace() {
    this._tone(520, 740, 0.12, 'sine', 0.13);
    setTimeout(() => this._tone(660, 880, 0.16, 'sine', 0.1), 70);
  }

  playWrong() {
    this._tone(210, 145, 0.18, 'sawtooth', 0.06);
  }

  playSwitch() {
    this._tone(680, 480, 0.055, 'triangle', 0.09);
  }

  playClick() {
    this._tone(780, 520, 0.04, 'sine', 0.07);
  }

  playTextBlip() {
    const f = 480 + Math.random() * 110;
    this._tone(f, f * 0.96, 0.025, 'sine', 0.025);
  }

  playPurr() {
    if (!this.ctx || !this.unlocked || this.muted) return;
    this._tone(95, 118, 0.34, 'triangle', 0.09);
    setTimeout(() => this._tone(560, 820, 0.14, 'sine', 0.06), 120);
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => setTimeout(() => this._tone(n, n, 0.28, 'sine', 0.12), i * 110));
  }

  playFootstep() {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const now = this.ctx.currentTime;
    // Cleanly gate footsteps so they never clip or spam
    if (now - this._lastFootstepAt < 0.26) return;
    this._lastFootstepAt = now;

    const side = this._footstepSide;
    this._footstepSide = 1 - side;
    const pitchBase = (side === 0 ? 118 : 132) + (Math.random() - 0.5) * 14;

    // Soft muffled woody tap
    const thump = this.ctx.createOscillator();
    const thumpEnv = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(pitchBase, now);
    thump.frequency.exponentialRampToValueAtTime(pitchBase * 0.45, now + 0.065);
    thumpEnv.gain.setValueAtTime(0.0001, now);
    thumpEnv.gain.linearRampToValueAtTime(0.062, now + 0.006);
    thumpEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    thump.connect(thumpEnv);
    thumpEnv.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.085);

    // Subtle filtered wood scuff
    if (this._tapNoiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._tapNoiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 540 + side * 85 + Math.random() * 110;
      filter.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.048, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      const offset = Math.random() * 0.1;
      src.start(now, offset, 0.06);
    }
  }

  playCracklingEmber(intensity = 1) {
    if (!this.ctx || !this.unlocked || this.muted || !this._tapNoiseBuf) return;
    const radioActive = this.radioOn && this.volumes.lofi > 0.02;
    const rainActive = this.volumes.rain > 0.04;
    if (!radioActive && !rainActive) return;

    const targetBus = radioActive ? this.lofiGain : (rainActive ? this.rainGain : this.masterGain);
    if (!targetBus) return;

    const now = this.ctx.currentTime;
    const popCount = Math.random() < 0.35 ? 2 : 1;
    const scale = Math.max(0.2, Math.min(1.5, Number(intensity) || 1));

    for (let i = 0; i < popCount; i++) {
      const t = now + i * (0.022 + Math.random() * 0.042);
      const dur = 0.012 + Math.random() * 0.014;
      const src = this.ctx.createBufferSource();
      src.buffer = this._tapNoiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1550 + Math.random() * 1750;
      filter.Q.value = 2.6 + Math.random() * 1.4;
      const g = this.ctx.createGain();
      const peak = (0.028 + Math.random() * 0.026) * scale * (i === 0 ? 1 : 0.65);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(targetBus);
      src.start(t, Math.random() * 0.14, dur + 0.004);
    }
  }

  playJournal() {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const now = this.ctx.currentTime;

    // Warm soft paper page-turn rustle
    if (this._tapNoiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this._tapNoiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(720, now);
      filter.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
      filter.Q.value = 0.9;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.095, now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now, 0, 0.18);
    }

    // Delicate warm chime interval (D5 -> A5)
    this._tone(587.33, 587.33, 0.24, 'sine', 0.065);
    setTimeout(() => this._tone(880.0, 880.0, 0.32, 'sine', 0.055), 85);
  }

  playUISuccess() {
    if (!this.ctx || !this.unlocked || this.muted) return;
    // Cozy warm ascending chime for discoveries & journal milestones (F5 - A5 - C6)
    const notes = [698.46, 880.0, 1046.5];
    notes.forEach((freq, i) => {
      setTimeout(() => {
        this._tone(freq, freq, 0.28 + i * 0.05, i === 2 ? 'sine' : 'triangle', i === 2 ? 0.08 : 0.055);
      }, i * 75);
    });
  }

  playShutter() {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.075);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.18));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  dispose() {
    if (this._lofiTimer) clearInterval(this._lofiTimer);
    if (this._birdTimer) clearInterval(this._birdTimer);
    if (this._emberTimer) clearTimeout(this._emberTimer);
    if (this._lofiLfo) {
      try { this._lofiLfo.stop(); } catch (_) {}
    }
    if (this.ctx) this.ctx.close().catch(() => {});
  }
}
