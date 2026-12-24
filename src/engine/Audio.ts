import type { AnimalType, Settings } from '../core/types';
import type { ZoneId } from '../world/map';

export interface AudioScene {
  zone: ZoneId;
  weather: string;
  hour: number;
  nearWater: number;
  season: number;
}

interface Loop {
  gain: GainNode;
  filter?: BiquadFilterNode;
  target: number;
}

/**
 * Entirely procedural Web Audio soundscape: layered ambient loops, a generative
 * gentle soundtrack and synthesized sound effects — no external audio assets.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private ambientBus!: GainNode;
  private sfxBus!: GainNode;
  private delay!: DelayNode;
  private noise!: AudioBuffer;
  private loops: Record<string, Loop> = {};
  private volumes: Settings | null = null;
  private scene: AudioScene = { zone: 'farm', weather: 'sunny', hour: 8, nearWater: 0, season: 0 };
  private birdTimer = 2;
  private thunderTimer = 5;
  private bgmTimer: number | null = null;
  private bgmNext = 0;
  private bgmStep = 0;
  private bgmSeed = 12345;
  initialized = false;
  private muted = false;

  get context(): AudioContext | null {
    return this.ctx;
  }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  init(): void {
    if (this.initialized) {
      void this.ctx?.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC();
      this.ctx = ctx;
      this.initialized = true;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.006;
      comp.release.value = 0.22;
      comp.connect(ctx.destination);

      this.master = ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(comp);

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.28;
      this.musicBus.connect(this.master);

      this.ambientBus = ctx.createGain();
      this.ambientBus.gain.value = 0.3;
      this.ambientBus.connect(this.master);

      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.6;
      this.sfxBus.connect(this.master);

      this.delay = ctx.createDelay(1.2);
      this.delay.delayTime.value = 0.37;
      const fb = ctx.createGain();
      fb.gain.value = 0.28;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 2100;
      this.delay.connect(damp);
      damp.connect(fb);
      fb.connect(this.delay);
      damp.connect(this.musicBus);

      this.noise = this.makeNoiseBuffer(2.4);
      this.buildLoops();
      if (this.volumes) this.setVolumes(this.volumes);
      this.applyScene();
      this.bgmNext = ctx.currentTime + 0.15;
      this.bgmTimer = window.setInterval(() => this.scheduleBgm(), 110);
      void ctx.resume();
    } catch (err) {
      console.warn('Audio unavailable', err);
      this.initialized = false;
    }
  }

  setVolumes(s: Settings): void {
    this.volumes = s;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : s.master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(s.music * 0.52, t, 0.08);
    this.ambientBus.gain.setTargetAtTime(s.ambient * 0.62, t, 0.08);
    this.sfxBus.gain.setTargetAtTime(s.sfx * 0.78, t, 0.05);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.volumes) this.setVolumes(this.volumes);
  }

  setScene(scene: AudioScene): void {
    this.scene = scene;
    this.applyScene();
  }

  private makeNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private makeLoop(name: string, type: BiquadFilterType, freq: number, q: number, gain: number, lfoRate = 0, lfoDepth = 0): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    // Base amplitude (controlled by scene) followed by an LFO-modulated stage.
    const mod = ctx.createGain();
    mod.gain.value = 0.72;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    src.connect(filter);
    filter.connect(mod);
    mod.connect(g);
    g.connect(this.ambientBus);
    src.start(0, Math.random() * 0.6);
    if (lfoRate > 0) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = lfoRate;
      const lg = ctx.createGain();
      lg.gain.value = lfoDepth;
      lfo.connect(lg);
      lg.connect(mod.gain);
      lfo.start();
    }
    this.loops[name] = { gain: g, filter, target: 0 };
  }

  private buildLoops(): void {
    this.makeLoop('wind', 'bandpass', 380, 0.6, 0, 0.07, 0.18);
    this.makeLoop('water', 'bandpass', 920, 0.73, 0, 0.5, 0.16);
    this.makeLoop('surf', 'lowpass', 520, 0.5, 0, 0.16, 0.24);
    this.makeLoop('rain', 'highpass', 1300, 0.5, 0);
    this.makeLoop('crickets', 'bandpass', 4300, 11, 0, 9, 0.34);
    this.makeLoop('cave', 'lowpass', 140, 0.6, 0, 0.09, 0.12);
    this.makeLoop('snowwind', 'bandpass', 270, 1.2, 0, 0.05, 0.2);
  }

  private setLoop(name: string, value: number): void {
    const l = this.loops[name];
    if (!l || !this.ctx) return;
    l.target = value;
    l.gain.gain.setTargetAtTime(Math.max(0.0001, value), this.ctx.currentTime, 0.9);
  }

  private applyScene(): void {
    if (!this.ctx) return;
    const s = this.scene;
    const h = s.hour;
    const night = h >= 20.5 || h < 5.2 ? 1 : h >= 19 ? (h - 19) / 1.5 : h < 6.2 ? 1 - (h - 5.2) : 0;
    const day = 1 - night;
    const mine = s.zone === 'mine';
    const w = s.weather;
    const stormy = w === 'storm';
    const rainy = w === 'rain' || stormy;
    const snowy = w === 'snow';
    const windBase = mine ? 0 : s.zone === 'forest' ? 0.18 : s.zone === 'meadow' ? 0.11 : s.zone === 'beach' ? 0.16 : 0.07;
    this.setLoop('wind', windBase + (stormy ? 0.22 : rainy ? 0.08 : 0.02));
    this.setLoop('snowwind', mine ? 0 : snowy ? 0.2 : 0);
    this.setLoop('water', mine ? 0 : Math.min(0.34, s.nearWater * 0.3 + (s.zone === 'lake' ? 0.04 : 0)));
    this.setLoop('surf', mine ? 0 : s.zone === 'beach' ? 0.24 + (stormy ? 0.1 : 0) : 0);
    this.setLoop('rain', mine ? 0.04 : rainy ? (stormy ? 0.34 : 0.22) : 0);
    this.setLoop('crickets', mine || rainy || snowy ? 0 : night * 0.055);
    this.setLoop('cave', mine ? 0.22 : 0);
    // Shift colours gently with time of day.
    if (this.loops.wind.filter) {
      this.loops.wind.filter.frequency.setTargetAtTime(s.zone === 'forest' ? 340 : 430, this.ctx.currentTime, 2);
    }
    void day;
    if (this.loops.crickets.gain && this.loops.crickets.target < 0.001) {
      this.loops.crickets.gain.gain.value = 0;
    }
  }

  /** Called each frame while the game is running (cheap timers only). */
  update(dt: number, hour: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const night = hour >= 20 || hour < 5.5;
    const rainy = this.scene.weather === 'rain' || this.scene.weather === 'storm';
    const snowy = this.scene.weather === 'snow';
    const mine = this.scene.zone === 'mine';
    // Birds
    if (!night && !rainy && !snowy && !mine) {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.birdTimer = (this.scene.zone === 'forest' ? 1.4 : 2.8) + Math.random() * 3.6;
        this.playBird();
      }
    } else {
      this.birdTimer = 1.5 + Math.random() * 2;
    }
    // Distant thunder
    if (this.scene.weather === 'storm' && !mine) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = 9 + Math.random() * 13;
        this.playThunder(0.7 + Math.random() * 0.35);
      }
    } else {
      this.thunderTimer = 4 + Math.random() * 5;
    }
  }

  private scheduleBgm(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const stepDur = 60 / 74 / 2; // eighth note
    if (this.bgmNext < ctx.currentTime - 0.6) this.bgmNext = ctx.currentTime + 0.08;
    let safety = 0;
    while (this.bgmNext < ctx.currentTime + 0.45 && safety < 12) {
      safety++;
      this.scheduleStep(this.bgmStep, this.bgmNext, stepDur);
      this.bgmNext += stepDur;
      this.bgmStep++;
    }
  }

  private rand(): number {
    this.bgmSeed = (this.bgmSeed * 1664525 + 1013904223) >>> 0;
    return this.bgmSeed / 4294967296;
  }

  private scheduleStep(step: number, time: number, dur: number): void {
    const ctx = this.ctx!;
    const bar = Math.floor(step / 16) % 4;
    const pos = step % 16;
    // Chord progression in F major: F – Dm – Bb – C
    const roots = [0, -3, -7, 7];
    const minor = [false, true, false, false];
    const base = 174.61;
    const hz = (semi: number, oct = 0) => base * Math.pow(2, semi / 12 + oct);
    const season = this.scene.season;
    if (pos === 0) {
      const root = roots[bar];
      const tones = minor[bar] ? [0, 3, 7, 12] : [0, 4, 7, 12];
      for (const t of tones) this.pad(hz(root + t, -1), time, dur * 16, 0.03);
      this.bass(hz(root, -2), time, 0.9);
      this.bass(hz(root + 7, -2), time + dur * 8, 0.55);
    }
    if (pos === 8) this.pad(hz(roots[(bar + 1) % 4] + 4, 0), time, dur * 7, 0.014);
    // Gentle arpeggio / melody.
    const scale = season === 3 ? [0, 2, 4, 7, 9, 12, 14, 16] : [0, 2, 4, 7, 9, 12, 14, 16, 19];
    const chance = season === 3 ? 0.34 : 0.56;
    if (pos % 2 === 0 && this.rand() < chance) {
      const deg = Math.floor(this.rand() * scale.length);
      const note = roots[bar] + scale[deg];
      const vel = 0.045 + this.rand() * 0.025;
      this.pluck(hz(note, 0), time, dur * 1.7, vel);
      if (this.rand() < 0.22) this.pluck(hz(note + 12, 0), time + dur * 0.5, dur * 1.3, vel * 0.55);
    } else if (pos % 4 === 1 && this.rand() < 0.2) {
      const note = roots[bar] + scale[Math.floor(this.rand() * 5)];
      this.pluck(hz(note, 1), time, dur * 1.2, 0.022);
    }
    // High twinkles in the evening.
    const night = this.scene.hour >= 19 || this.scene.hour < 5;
    if (night && pos % 8 === 4 && this.rand() < 0.5) {
      this.pluck(hz(24 + Math.floor(this.rand() * 5) * 2, 0), time, dur * 2.4, 0.018);
    }
    void ctx;
  }

  private pad(freq: number, time: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = freq * 1.003;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + Math.min(0.9, dur * 0.3));
    g.gain.linearRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    osc2.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  private bass(freq: number, time: number, dur: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.09, time + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private pluck(freq: number, time: number, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    osc.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.musicBus);
    g.connect(this.delay);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  // ── SFX primitives ───────────────────────────────────────
  private now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, freqEnd?: number, bus?: AudioNode): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (freqEnd !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(bus ?? this.sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noiseHit(dur: number, type: BiquadFilterType, freq: number, q: number, vol: number, when = 0, freqEnd?: number, attack = 0.006): void {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  // ── Ambient events ───────────────────────────────────────
  private playBird(): void {
    if (!this.ready()) return;
    const base = 1900 + Math.random() * 1700;
    const n = 2 + Math.floor(Math.random() * 3);
    const vol = (this.scene.zone === 'forest' ? 0.06 : 0.04) * (0.7 + Math.random() * 0.5);
    for (let i = 0; i < n; i++) {
      const f = base + Math.random() * 700;
      const when = i * (0.07 + Math.random() * 0.04);
      this.tone(f, 0.075, 'sine', vol, when, f * (1.15 + Math.random() * 0.3), this.ambientBus);
    }
  }

  private playThunder(strength: number): void {
    if (!this.ready()) return;
    this.noiseHit(1.8, 'lowpass', 190, 0.4, 0.42 * strength, 0, 55, 0.08);
    this.noiseHit(2.4, 'lowpass', 95, 0.5, 0.34 * strength, 0.4, 38, 0.2);
    this.tone(52, 1.5, 'sine', 0.16 * strength, 0, 30);
  }

  // ── Public SFX ───────────────────────────────────────────
  uiClick(): void { this.tone(680, 0.06, 'sine', 0.09, 0, 920); }
  uiOpen(): void { this.tone(440, 0.1, 'sine', 0.08, 0, 660); this.tone(660, 0.12, 'sine', 0.06, 0.06, 880); }
  uiClose(): void { this.tone(660, 0.1, 'sine', 0.07, 0, 440); }
  error(): void { this.tone(220, 0.1, 'triangle', 0.13); this.tone(180, 0.16, 'triangle', 0.12, 0.09); }
  pop(): void { this.tone(520, 0.07, 'sine', 0.1, 0, 980); }

  pickup(): void {
    this.tone(620, 0.08, 'triangle', 0.12, 0, 980);
    this.tone(980, 0.1, 'sine', 0.08, 0.06, 1250);
  }

  coin(): void {
    this.tone(1320, 0.09, 'square', 0.045);
    this.tone(1760, 0.16, 'square', 0.045, 0.07);
  }

  purchase(): void {
    this.tone(880, 0.08, 'triangle', 0.1, 0, 1100);
    this.tone(1320, 0.14, 'triangle', 0.09, 0.08);
    this.tone(1760, 0.2, 'sine', 0.08, 0.16);
  }

  step(surface: 'grass' | 'dirt' | 'stone' | 'sand' | 'wood' | 'cave'): void {
    const presets: Record<string, [number, BiquadFilterType, number, number]> = {
      grass: [520, 'lowpass', 0.8, 0.045],
      dirt: [380, 'lowpass', 0.8, 0.055],
      stone: [1300, 'bandpass', 1.2, 0.035],
      sand: [2200, 'highpass', 0.7, 0.028],
      wood: [310, 'bandpass', 2.4, 0.075],
      cave: [720, 'bandpass', 1.4, 0.05],
    };
    const p = presets[surface] ?? presets.grass;
    this.noiseHit(0.065, p[1], p[0] * (0.85 + Math.random() * 0.3), p[2], p[3]);
    if (surface === 'wood') this.tone(150 + Math.random() * 30, 0.06, 'sine', 0.04);
  }

  hoe(): void {
    this.noiseHit(0.12, 'lowpass', 1900, 0.7, 0.24, 0, 380);
    this.tone(120, 0.12, 'sine', 0.12, 0.02, 70);
  }

  water(): void {
    this.noiseHit(0.32, 'bandpass', 1700, 0.8, 0.11, 0, 900, 0.04);
    this.noiseHit(0.22, 'highpass', 3400, 0.6, 0.045, 0.05);
  }

  refill(): void {
    this.noiseHit(0.2, 'bandpass', 900, 1.0, 0.1, 0, 1500, 0.04);
    this.noiseHit(0.25, 'bandpass', 1300, 1.0, 0.09, 0.16, 700, 0.04);
  }

  plant(): void {
    this.tone(280, 0.07, 'sine', 0.07, 0, 190);
    this.noiseHit(0.08, 'lowpass', 700, 0.7, 0.07, 0.03);
  }

  harvest(): void {
    this.noiseHit(0.09, 'highpass', 1500, 0.7, 0.09);
    this.tone(520, 0.09, 'triangle', 0.11, 0.02, 880);
    this.tone(780, 0.12, 'sine', 0.09, 0.08, 1170);
  }

  chop(): void {
    this.noiseHit(0.085, 'bandpass', 720, 1.8, 0.26, 0, 280);
    this.tone(180, 0.09, 'triangle', 0.11, 0, 95);
  }

  treeFall(): void {
    this.noiseHit(0.7, 'lowpass', 500, 0.6, 0.2, 0, 130, 0.03);
    this.tone(90, 0.5, 'sine', 0.12, 0.25, 45);
    this.noiseHit(0.3, 'lowpass', 800, 0.6, 0.12, 0.45, 180);
  }

  rockHit(): void {
    this.noiseHit(0.06, 'bandpass', 2100, 2.4, 0.2, 0, 1200);
    this.tone(820, 0.05, 'triangle', 0.07, 0, 520);
  }

  rockBreak(): void {
    this.noiseHit(0.22, 'bandpass', 1400, 1.0, 0.26, 0, 350);
    this.noiseHit(0.16, 'lowpass', 420, 0.7, 0.18, 0.05);
    this.tone(190, 0.15, 'triangle', 0.1, 0, 80);
  }

  oreBreak(): void {
    this.rockBreak();
    this.tone(1180, 0.16, 'sine', 0.1, 0.04, 1660);
    this.tone(1660, 0.24, 'triangle', 0.08, 0.12);
  }

  fishCast(): void {
    this.noiseHit(0.24, 'bandpass', 1500, 0.7, 0.1, 0, 420, 0.05);
    this.tone(720, 0.12, 'sine', 0.05, 0, 380);
  }

  splash(): void {
    this.noiseHit(0.26, 'lowpass', 1500, 0.6, 0.2, 0, 320, 0.015);
    this.noiseHit(0.16, 'bandpass', 2400, 0.8, 0.07, 0.03);
  }

  bite(): void {
    this.tone(880, 0.08, 'triangle', 0.16, 0, 1320);
    this.tone(1320, 0.14, 'triangle', 0.16, 0.09, 1760);
  }

  reelTick(): void {
    this.tone(320 + Math.random() * 90, 0.035, 'square', 0.025);
  }

  fishCaught(): void {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => this.tone(n, 0.24, 'triangle', 0.1, i * 0.09));
    notes.forEach((n, i) => this.tone(n * 2, 0.2, 'sine', 0.045, i * 0.09 + 0.02));
    this.noiseHit(0.35, 'highpass', 3200, 0.5, 0.05, 0.1);
  }

  fishFail(): void {
    this.tone(392, 0.18, 'triangle', 0.1, 0, 330);
    this.tone(294, 0.25, 'triangle', 0.1, 0.15, 220);
    this.noiseHit(0.25, 'lowpass', 800, 0.6, 0.08, 0.15, 260);
  }

  eat(): void {
    for (let i = 0; i < 3; i++) this.noiseHit(0.07, 'bandpass', 1200 + Math.random() * 600, 1.4, 0.1, i * 0.13);
    this.tone(480, 0.14, 'sine', 0.06, 0.04, 620);
  }

  gift(): void {
    [784, 988, 1175, 1568].forEach((n, i) => this.tone(n, 0.22, 'sine', 0.075, i * 0.075));
  }

  talk(voice = 0.5): void {
    const base = 320 + voice * 260;
    this.tone(base + Math.random() * 90, 0.055, 'triangle', 0.045, 0, base * (1.08 + Math.random() * 0.14));
  }

  craft(): void {
    this.noiseHit(0.07, 'bandpass', 1600, 2, 0.18, 0, 700);
    this.tone(520, 0.08, 'triangle', 0.07, 0.01, 380);
    this.noiseHit(0.07, 'bandpass', 1400, 2, 0.15, 0.18, 640);
    this.tone(620, 0.12, 'sine', 0.07, 0.3, 880);
  }

  smelt(): void {
    this.noiseHit(0.5, 'bandpass', 600, 0.7, 0.14, 0, 1300, 0.08);
    this.tone(180, 0.46, 'sawtooth', 0.025, 0, 90);
  }

  dayChime(): void {
    [659, 784, 988, 1318].forEach((n, i) => this.tone(n, 0.5, 'sine', 0.075, i * 0.14));
  }

  animal(type: AnimalType): void {
    const map: Record<AnimalType, { f: number; d: number; n: number; gap: number; bend: number }> = {
      chicken: { f: 760, d: 0.1, n: 3, gap: 0.1, bend: 1.35 },
      duck: { f: 420, d: 0.14, n: 2, gap: 0.16, bend: 0.8 },
      cow: { f: 150, d: 0.7, n: 1, gap: 0, bend: 0.72 },
      sheep: { f: 380, d: 0.32, n: 2, gap: 0.36, bend: 0.92 },
      goat: { f: 520, d: 0.28, n: 2, gap: 0.3, bend: 1.12 },
    };
    const p = map[type];
    for (let i = 0; i < p.n; i++) {
      const when = i * p.gap;
      this.tone(p.f * (0.94 + Math.random() * 0.12), p.d, 'sawtooth', 0.055, when, p.f * p.bend);
      this.tone(p.f * 0.5, p.d * 1.1, 'triangle', 0.06, when, p.f * 0.5 * p.bend);
    }
  }
}

export const audio = new AudioEngine();
