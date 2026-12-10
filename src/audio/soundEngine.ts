import { Howler } from 'howler';
import { DynastyKey } from '../assets/manifest';
import { MaterialId } from '../data/materials';
import { PlayerSettings } from '../store/useGameStore';

/**
 * Procedural Web Audio synthesizer for medieval siege soundscapes and impact foley.
 * Zero external MP3/WAV dependencies — guaranteed 0 404s and instant latency.
 */
class SiegeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private activeAmbienceProfile: DynastyKey | 'menu' | null = null;
  private ambienceNodes: AudioNode[] = [];
  private thunderTimer: number | null = null;

  private masterVol = 0.72;
  private musicVol = 0.45;
  private sfxVol = 0.8;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyGains();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (Howler.ctx && Howler.ctx.state === 'suspended') {
      Howler.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public syncSettings(settings: PlayerSettings): void {
    this.masterVol = settings.masterVolume;
    this.musicVol = settings.musicVolume;
    this.sfxVol = settings.sfxVolume;
    this.muted = settings.muted;
    Howler.mute(settings.muted);
    Howler.volume(settings.masterVolume);
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.06);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.03);
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink/brown tint for natural wind & stone rumble
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 3.2;
    }
    return buffer;
  }

  public startAmbience(profile: DynastyKey | 'menu'): void {
    if (this.activeAmbienceProfile === profile) return;
    this.stopAmbience();

    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.activeAmbienceProfile = profile;
    const created: AudioNode[] = [];

    // 1. Environmental filtered noise bed (forest wind / mountain gale / river / storm)
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = this.createNoiseBuffer(ctx, 4);
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    const envGain = ctx.createGain();

    if (profile === 'princess' || profile === 'menu') {
      filter.type = 'bandpass';
      filter.frequency.value = 380;
      filter.Q.value = 1.6;
      envGain.gain.value = 0.08;
    } else if (profile === 'dragon') {
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 2.4;
      envGain.gain.value = 0.13;
    } else if (profile === 'river') {
      filter.type = 'lowpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.8;
      envGain.gain.value = 0.14;
    } else {
      // shadow storm
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.2;
      envGain.gain.value = 0.18;
    }

    // Slow LFO breathing for natural wind/water swell
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = profile === 'river' ? 0.18 : 0.11;
    lfoGain.gain.value = profile === 'shadow' ? 120 : 85;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    noiseSource.connect(filter);
    filter.connect(envGain);
    envGain.connect(this.musicGain);
    noiseSource.start();
    created.push(noiseSource, filter, envGain, lfo, lfoGain);

    // 2. Restrained cinematic medieval modal drone (D Dorian / E Aeolian / C Minor)
    const rootNotes: Record<DynastyKey | 'menu', number[]> = {
      menu: [146.83, 220.0, 293.66], // D3, A3, D4
      princess: [146.83, 220.0, 329.63], // D3, A3, E4 (airy pastoral fifth + ninth)
      dragon: [130.81, 196.0, 261.63], // C3, G3, C4 (mountain fifth)
      river: [164.81, 246.94, 329.63], // E3, B3, E4
      shadow: [110.0, 164.81, 233.08], // A2, E3, Bb3 (brooding Phrygian)
    };

    const chord = rootNotes[profile];
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 620;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.042;

    padFilter.connect(padGain);
    padGain.connect(this.musicGain);
    created.push(padFilter, padGain);

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1) * 4;
      osc.connect(padFilter);
      osc.start();
      created.push(osc);
    });

    this.ambienceNodes = created;

    // 3. Occasional distant thunder for Shadow Dynasty
    if (profile === 'shadow') {
      const scheduleThunder = () => {
        if (this.activeAmbienceProfile !== 'shadow') return;
        this.playThunder();
        this.thunderTimer = window.setTimeout(scheduleThunder, 11000 + Math.random() * 9000);
      };
      this.thunderTimer = window.setTimeout(scheduleThunder, 5500);
    }
  }

  public stopAmbience(): void {
    if (this.thunderTimer !== null) {
      window.clearTimeout(this.thunderTimer);
      this.thunderTimer = null;
    }
    for (const node of this.ambienceNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.ambienceNodes = [];
    this.activeAmbienceProfile = null;
  }

  private playThunder(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain || this.muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 2.8);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(170, now);
    filter.frequency.exponentialRampToValueAtTime(48, now + 2.4);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.7);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(now);
    src.stop(now + 2.8);
  }

  public playLaunch(powerRatio: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    // Wooden trebuchet arm release creak + heavy air whoosh
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110 + powerRatio * 45, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.28, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(oscGain);
    oscGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.27);

    const whoosh = ctx.createBufferSource();
    whoosh.buffer = this.createNoiseBuffer(ctx, 0.35);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(280, now);
    band.frequency.exponentialRampToValueAtTime(920 + powerRatio * 400, now + 0.14);
    band.frequency.exponentialRampToValueAtTime(240, now + 0.33);
    band.Q.value = 1.8;

    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.01, now);
    wGain.gain.linearRampToValueAtTime(0.32, now + 0.08);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    whoosh.connect(band);
    band.connect(wGain);
    wGain.connect(this.sfxGain);
    whoosh.start(now);
    whoosh.stop(now + 0.35);
  }

  public playImpact(material: MaterialId, intensity: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const clamped = Math.max(0.15, Math.min(1, intensity));
    const now = ctx.currentTime;

    if (material === 'iron') {
      // Metallic ring
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(340 + Math.random() * 60, now);
      osc.frequency.exponentialRampToValueAtTime(185, now + 0.22);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 880;
      filter.Q.value = 4.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24 * clamped, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.26);
      return;
    }

    if (material === 'wood' || material === 'roof_slate') {
      // Crisp timber crack
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 0.18);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 760 + Math.random() * 240;
      filter.Q.value = 2.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.36 * clamped, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.17);
      return;
    }

    // Heavy masonry / stone thud
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105 + Math.random() * 20, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.38 * clamped, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playBlockBreak(material: MaterialId, isMajorCollapse = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const dur = isMajorCollapse ? 0.65 : 0.34;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = material === 'wood' ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(material === 'wood' ? 980 : 420, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(isMajorCollapse ? 0.5 : 0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public playSpecialEffect(kind: 'fire' | 'frost'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;

    if (kind === 'fire') {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 0.55);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(600, now);
      filter.frequency.exponentialRampToValueAtTime(190, now + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.54);
    } else {
      // Crystalline frost shockwave chime
      [660, 990, 1320].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.03);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.42);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.14, now + i * 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + i * 0.03);
        osc.stop(now + 0.46);
      });
    }
  }

  public playOutcome(victory: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const notes = victory ? [293.66, 369.99, 440.0, 587.33] : [220.0, 196.0, 164.81];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      const start = now + idx * 0.11;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.18, start + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  }
}

export const soundEngine = new SiegeSoundEngine();
