import type { WorldId } from '../types/world';

export class WorldAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private hearthGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private currentWorld: WorldId = 'bedroom';
  private muted = false;
  private volume = 0.65;
  private birdInterval: number | null = null;
  private musicInterval: number | null = null;
  private musicStep = 0;
  private unlocked = false;

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.buildRainChannel();
      this.buildHearthChannel();
      this.buildWindChannel();
      this.unlocked = true;
      this.applyWorldMix(this.currentWorld, false);
    } catch {
      // Graceful silent fallback if browser blocks Web Audio
    }
  }

  private createNoiseBuffer(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.05;
    }
    return buffer;
  }

  private buildRainChannel(): void {
    if (!this.ctx || !this.masterGain) return;
    const buf = this.createNoiseBuffer(3);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.55;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;

    src.connect(filter);
    filter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    src.start();
  }

  private buildHearthChannel(): void {
    if (!this.ctx || !this.masterGain) return;
    const buf = this.createNoiseBuffer(2.5);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    this.hearthGain = this.ctx.createGain();
    this.hearthGain.gain.value = 0;

    src.connect(filter);
    filter.connect(this.hearthGain);
    this.hearthGain.connect(this.masterGain);
    src.start();
  }

  private buildWindChannel(): void {
    if (!this.ctx || !this.masterGain) return;
    const buf = this.createNoiseBuffer(4);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    src.start();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
  }

  setVolume(vol: number): void {
    this.volume = vol;
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.08);
    }
  }

  setWorld(world: WorldId, windowBoost = false): void {
    this.currentWorld = world;
    this.applyWorldMix(world, windowBoost);
  }

  private applyWorldMix(world: WorldId, windowBoost: boolean): void {
    if (!this.ctx || !this.rainGain || !this.hearthGain || !this.windGain) return;
    const t = this.ctx.currentTime;

    const rainTarget =
      world === 'bedroom' ? (windowBoost ? 0.55 : 0.28) : world === 'cottage' ? 0.14 : 0;
    const hearthTarget = world === 'cottage' ? 0.34 : 0;
    const windTarget = world === 'garden' ? 0.2 : world === 'birthday' ? 0.14 : 0;

    this.rainGain.gain.setTargetAtTime(rainTarget, t, 0.5);
    this.hearthGain.gain.setTargetAtTime(hearthTarget, t, 0.5);
    this.windGain.gain.setTargetAtTime(windTarget, t, 0.5);

    this.clearTimers();

    if (world === 'garden') {
      this.birdInterval = window.setInterval(() => {
        if (!this.muted && Math.random() < 0.72) {
          this.playBirdChirp();
        }
      }, 2800);
    } else if (world === 'birthday') {
      this.musicStep = 0;
      this.musicInterval = window.setInterval(() => {
        if (!this.muted) {
          this.playBirthdayNote();
        }
      }, 650);
    }
  }

  private clearTimers(): void {
    if (this.birdInterval !== null) {
      clearInterval(this.birdInterval);
      this.birdInterval = null;
    }
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const base = 1800 + Math.random() * 900;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.95, now + 0.18);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  private playBirthdayNote(): void {
    if (!this.ctx || !this.masterGain) return;
    // Gentle music-box arpeggio in F major / warm celebratory cadence
    const melody = [
      392.0, 392.0, 440.0, 392.0, 523.25, 493.88,
      392.0, 392.0, 440.0, 392.0, 587.33, 523.25,
      392.0, 392.0, 783.99, 659.25, 523.25, 493.88, 440.0,
      698.46, 698.46, 659.25, 523.25, 587.33, 523.25,
    ];
    const freq = melody[this.musicStep % melody.length];
    this.musicStep++;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  playMeow(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(740, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.42);

    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 1.4;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  playPurr(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.value = 54;
    lfo.frequency.value = 24;
    lfoGain.gain.value = 0.03;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.95);
    lfo.stop(now + 0.95);
  }

  playCandleSparkle(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.6);
    });
  }

  playSoftChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(659.25, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playCollectChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [587.33, 739.99, 880.0];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.38);
    });
  }

  playSurpriseSparkle(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const notes = [659.25, 783.99, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  playFireworkPop(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Soft warm whoosh-pop + twinkling bells
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);

    const bells = [880, 1174.66, 1396.91];
    bells.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + 0.08 + idx * 0.07;
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.value = f;
      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.linearRampToValueAtTime(0.045, t + 0.02);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      bOsc.connect(bGain);
      bGain.connect(this.masterGain);
      bOsc.start(t);
      bOsc.stop(t + 0.45);
    });
  }

  dispose(): void {
    this.clearTimers();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
