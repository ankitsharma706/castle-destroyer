import { Howler } from 'howler';
import { DynastyKey } from '../assets/manifest';
import { MaterialId } from '../data/materials';
import { MusicThemeId, PlayerSettings } from '../store/useGameStore';

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface BarHarmony {
  bassRoot: number;
  chord: number[];
}

interface SynthPatternSpec {
  bpm: number;
  bars: BarHarmony[];
  /** 32 eighth-note steps (4 bars * 8 eighths); null = rest */
  lead: Array<number | null>;
  leadHoldSteps: Record<number, number>;
  arpPattern: number[];
  fourOnFloor: boolean;
}

const MIAMI_SUNSHINE_PATTERN: SynthPatternSpec = {
  bpm: 108,
  bars: [
    // Fmaj7 -> G6 -> Em7 -> Am9 sunlit synth-pop progression
    { bassRoot: 41, chord: [53, 57, 60, 64] },
    { bassRoot: 43, chord: [55, 59, 62, 64] },
    { bassRoot: 40, chord: [52, 55, 59, 62] },
    { bassRoot: 45, chord: [57, 60, 64, 67] },
  ],
  lead: [
    // Bar 1 (Fmaj7)
    76, null, 72, 76, 79, null, 77, 76,
    // Bar 2 (G6)
    74, null, 71, 74, 76, null, 74, null,
    // Bar 3 (Em7)
    74, 76, 79, null, 76, null, 74, 71,
    // Bar 4 (Am9)
    72, null, 76, 79, 81, null, 79, 76,
  ],
  leadHoldSteps: { 0: 2, 4: 2, 8: 2, 12: 2, 18: 2, 20: 2, 24: 2, 28: 2 },
  arpPattern: [0, 1, 2, 3, 2, 1, 3, 2],
  fourOnFloor: false,
};

const HERE_IT_COMES_PATTERN: SynthPatternSpec = {
  bpm: 118,
  bars: [
    // C -> G -> Am7 -> Fmaj7 anthemic retro pop chorus
    { bassRoot: 36, chord: [60, 64, 67, 71] },
    { bassRoot: 43, chord: [59, 62, 67, 71] },
    { bassRoot: 45, chord: [57, 60, 64, 67] },
    { bassRoot: 41, chord: [57, 60, 64, 69] },
  ],
  lead: [
    // Bar 1 (C)
    76, 79, 84, null, 83, null, 79, 76,
    // Bar 2 (G)
    74, 79, 83, null, 81, null, 79, null,
    // Bar 3 (Am7)
    76, 79, 81, null, 79, 76, 74, 72,
    // Bar 4 (Fmaj7)
    77, null, 76, 74, 72, null, 74, 76,
  ],
  leadHoldSteps: { 2: 2, 4: 2, 10: 2, 12: 2, 18: 2, 24: 2, 28: 2 },
  arpPattern: [0, 2, 1, 3, 0, 2, 3, 1],
  fourOnFloor: true,
};

const DYNASTY_SEMITONE_SHIFT: Record<DynastyKey | 'menu', number> = {
  menu: 0,
  princess: 0,
  dragon: -2,
  river: 2,
  shadow: -4,
};

/**
 * Procedural Web Audio synthesizer delivering Miami Sunshine Synth-Pop,
 * Anthemic Retro Synth, and Medieval Soundscapes plus impact foley.
 * Zero external MP3/WAV dependencies — guaranteed 0 404s and instant latency.
 */
class SiegeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicCompressor: DynamicsCompressorNode | null = null;
  private musicDelay: DelayNode | null = null;
  private musicDelayWet: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private activeAmbienceProfile: DynastyKey | 'menu' | null = null;
  private ambienceNodes: AudioNode[] = [];
  private thunderTimer: number | null = null;
  private schedulerTimer: number | null = null;
  private noiseBufferCache = new Map<string, AudioBuffer>();

  private stepIndex = 0;
  private nextStepTime = 0;

  private masterVol = 0.72;
  private musicVol = 0.48;
  private sfxVol = 0.8;
  private muted = false;
  private musicTheme: MusicThemeId = 'miami_sunshine';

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

      // Studio-warm dynamics + lush tape echo bus for synth-pop instruments
      this.musicCompressor = this.ctx.createDynamicsCompressor();
      this.musicCompressor.threshold.value = -16;
      this.musicCompressor.knee.value = 18;
      this.musicCompressor.ratio.value = 3.2;
      this.musicCompressor.attack.value = 0.015;
      this.musicCompressor.release.value = 0.2;

      this.musicDelay = this.ctx.createDelay(1.0);
      this.musicDelay.delayTime.value = 0.28;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 1900;
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.value = 0.34;
      this.musicDelayWet = this.ctx.createGain();
      this.musicDelayWet.gain.value = 0.26;

      this.musicDelay.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(this.musicDelay);
      delayFilter.connect(this.musicDelayWet);
      this.musicDelayWet.connect(this.musicCompressor);

      this.musicCompressor.connect(this.musicGain);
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
    const prevTheme = this.musicTheme;
    this.masterVol = settings.masterVolume;
    this.musicVol = settings.musicVolume;
    this.sfxVol = settings.sfxVolume;
    this.muted = settings.muted;
    this.musicTheme = settings.musicTheme ?? 'miami_sunshine';
    Howler.mute(settings.muted);
    Howler.volume(settings.masterVolume);
    this.applyGains();

    // Hot-swap active soundtrack cleanly when theme changes in Settings
    if (prevTheme !== this.musicTheme && this.activeAmbienceProfile) {
      const profile = this.activeAmbienceProfile;
      this.stopAmbience();
      this.startAmbience(profile);
    }
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.06);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.03);
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const cacheKey = `${ctx.sampleRate}:${durationSec.toFixed(2)}`;
    const cached = this.noiseBufferCache.get(cacheKey);
    if (cached) return cached;

    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 3.2;
    }
    if (this.noiseBufferCache.size > 16) {
      this.noiseBufferCache.clear();
    }
    this.noiseBufferCache.set(cacheKey, buffer);
    return buffer;
  }

  public startAmbience(profile: DynastyKey | 'menu'): void {
    if (this.activeAmbienceProfile === profile) return;
    this.stopAmbience();

    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    this.activeAmbienceProfile = profile;

    if (this.musicTheme === 'medieval_ambient') {
      this.startMedievalAmbient(ctx, profile);
      return;
    }

    this.startSynthPopSequencer(ctx, profile);
  }

  private startSynthPopSequencer(ctx: AudioContext, profile: DynastyKey | 'menu'): void {
    const pattern =
      this.musicTheme === 'here_it_comes_again' ? HERE_IT_COMES_PATTERN : MIAMI_SUNSHINE_PATTERN;
    const semitoneShift = DYNASTY_SEMITONE_SHIFT[profile] ?? 0;
    const stepDuration = 60 / pattern.bpm / 2; // 8th-note grid

    // Soft coastal/castle atmospheric breeze layer well below the synth mix
    const breeze = ctx.createBufferSource();
    breeze.buffer = this.createNoiseBuffer(ctx, 4);
    breeze.loop = true;
    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = profile === 'shadow' ? 320 : 480;
    breezeFilter.Q.value = 1.2;
    const breezeGain = ctx.createGain();
    breezeGain.gain.value = profile === 'shadow' ? 0.045 : 0.022;
    breeze.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(this.musicCompressor!);
    breeze.start();
    this.ambienceNodes.push(breeze, breezeFilter, breezeGain);

    this.stepIndex = 0;
    this.nextStepTime = ctx.currentTime + 0.08;

    const scheduleStep = (step: number, when: number) => {
      if (!this.musicCompressor || !this.musicDelay) return;
      const barIdx = Math.floor(step / 8) % pattern.bars.length;
      const beatStep = step % 8;
      const harmony = pattern.bars[barIdx];

      // 1. Bar change: lush Juno-style chorus pad chord
      if (beatStep === 0) {
        this.triggerSynthPad(
          ctx,
          harmony.chord.map((m) => midiToHz(m + semitoneShift)),
          when,
          stepDuration * 7.8,
        );
      }

      // 2. Bouncy synth bassline on 8ths (syncopated sunshine groove)
      const bassOctaveBoost =
        beatStep === 2 || beatStep === 6 || beatStep === 7 ? 12 : 0;
      const shouldPlayBass =
        pattern.fourOnFloor || beatStep === 0 || beatStep === 2 || beatStep === 3 || beatStep === 4 || beatStep === 6 || beatStep === 7;
      if (shouldPlayBass) {
        this.triggerSynthBass(
          ctx,
          midiToHz(harmony.bassRoot + semitoneShift + bassOctaveBoost),
          when,
          stepDuration * (beatStep === 0 || beatStep === 4 ? 0.92 : 0.65),
          beatStep === 0 || beatStep === 4 ? 0.19 : 0.14,
        );
      }

      // 3. Shimmering sunny arpeggio pluck on every 8th note
      const arpSlot = pattern.arpPattern[beatStep] % harmony.chord.length;
      const arpMidi = harmony.chord[arpSlot] + 12 + semitoneShift;
      this.triggerSynthArp(
        ctx,
        midiToHz(arpMidi),
        when,
        stepDuration * 0.85,
        beatStep % 2 === 0 ? 0.075 : 0.055,
      );

      // 4. Uplifting synth-pop lead hook
      const leadMidi = pattern.lead[step % pattern.lead.length];
      if (leadMidi !== null) {
        const holdSteps = pattern.leadHoldSteps[step % pattern.lead.length] ?? 1;
        this.triggerSynthLead(
          ctx,
          midiToHz(leadMidi + semitoneShift),
          when,
          stepDuration * (holdSteps * 0.92),
        );
      }

      // 5. Soft retro gated drums
      if (beatStep === 0 || beatStep === 4 || (pattern.fourOnFloor && (beatStep === 2 || beatStep === 6))) {
        this.triggerRetroKick(ctx, when, beatStep === 0 ? 0.24 : 0.19);
      } else if (!pattern.fourOnFloor && beatStep === 5) {
        this.triggerRetroKick(ctx, when, 0.14);
      }

      if (beatStep === 2 || beatStep === 6) {
        this.triggerRetroSnare(ctx, when);
      }

      if (beatStep % 2 === 1) {
        this.triggerRetroHat(ctx, when, 0.042);
      } else {
        this.triggerRetroHat(ctx, when, 0.022);
      }
    };

    const lookahead = () => {
      if (this.activeAmbienceProfile !== profile || !this.ctx) return;
      while (this.nextStepTime < this.ctx.currentTime + 0.14) {
        scheduleStep(this.stepIndex, this.nextStepTime);
        this.nextStepTime += stepDuration;
        this.stepIndex = (this.stepIndex + 1) % (pattern.bars.length * 8);
      }
    };

    lookahead();
    this.schedulerTimer = window.setInterval(lookahead, 38);

    if (profile === 'shadow') {
      const scheduleThunder = () => {
        if (this.activeAmbienceProfile !== 'shadow') return;
        this.playThunder();
        this.thunderTimer = window.setTimeout(scheduleThunder, 13000 + Math.random() * 9000);
      };
      this.thunderTimer = window.setTimeout(scheduleThunder, 7000);
    }
  }

  private triggerSynthPad(ctx: AudioContext, freqs: number[], when: number, duration: number): void {
    if (!this.musicCompressor || !this.musicDelay) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(520, when);
    filter.frequency.linearRampToValueAtTime(1650, when + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(780, when + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(0.085, when + 0.24);
    env.gain.setValueAtTime(0.08, Math.max(when + 0.25, when + duration - 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, when + duration + 0.12);

    filter.connect(env);
    env.connect(this.musicCompressor);
    env.connect(this.musicDelay);

    freqs.forEach((freq, i) => {
      const oscA = ctx.createOscillator();
      oscA.type = i === 0 ? 'triangle' : 'sawtooth';
      oscA.frequency.setValueAtTime(freq, when);
      oscA.detune.setValueAtTime(-7 + i * 2, when);

      const oscB = ctx.createOscillator();
      oscB.type = 'sawtooth';
      oscB.frequency.setValueAtTime(freq, when);
      oscB.detune.setValueAtTime(7 - i * 2, when);

      const voiceGain = ctx.createGain();
      voiceGain.gain.value = 0.24 / freqs.length;

      oscA.connect(voiceGain);
      oscB.connect(voiceGain);
      voiceGain.connect(filter);

      oscA.start(when);
      oscB.start(when);
      oscA.stop(when + duration + 0.16);
      oscB.stop(when + duration + 0.16);
    });
  }

  private triggerSynthBass(
    ctx: AudioContext,
    freq: number,
    when: number,
    duration: number,
    level: number,
  ): void {
    if (!this.musicCompressor) return;
    const oscSaw = ctx.createOscillator();
    oscSaw.type = 'sawtooth';
    oscSaw.frequency.setValueAtTime(freq, when);

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.setValueAtTime(freq, when);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(1350, when);
    filter.frequency.exponentialRampToValueAtTime(210, when + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(level, when + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, when + duration);

    oscSaw.connect(filter);
    oscSub.connect(filter);
    filter.connect(env);
    env.connect(this.musicCompressor);

    oscSaw.start(when);
    oscSub.start(when);
    oscSaw.stop(when + duration + 0.03);
    oscSub.stop(when + duration + 0.03);
  }

  private triggerSynthArp(
    ctx: AudioContext,
    freq: number,
    when: number,
    duration: number,
    level: number,
  ): void {
    if (!this.musicCompressor || !this.musicDelay) return;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);

    const shimmer = ctx.createOscillator();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(freq * 2, when);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.8;
    filter.frequency.setValueAtTime(3600, when);
    filter.frequency.exponentialRampToValueAtTime(750, when + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(level, when + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0008, when + duration);

    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.28;

    osc.connect(filter);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(filter);
    filter.connect(env);
    env.connect(this.musicCompressor);
    env.connect(this.musicDelay);

    osc.start(when);
    shimmer.start(when);
    osc.stop(when + duration + 0.03);
    shimmer.stop(when + duration + 0.03);
  }

  private triggerSynthLead(ctx: AudioContext, freq: number, when: number, duration: number): void {
    if (!this.musicCompressor || !this.musicDelay) return;
    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, when);
    oscA.detune.value = -5;

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq, when);
    oscB.detune.value = 5;

    // Gentle analog vibrato
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 5.4;
    lfoGain.gain.value = 6.5;
    lfo.connect(lfoGain);
    lfoGain.connect(oscA.detune);
    lfoGain.connect(oscB.detune);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.0;
    filter.frequency.setValueAtTime(2600, when);
    filter.frequency.exponentialRampToValueAtTime(1400, when + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(0.095, when + 0.025);
    env.gain.setValueAtTime(0.082, Math.max(when + 0.03, when + duration * 0.68));
    env.gain.exponentialRampToValueAtTime(0.001, when + duration);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(env);
    env.connect(this.musicCompressor);
    env.connect(this.musicDelay);

    lfo.start(when);
    oscA.start(when);
    oscB.start(when);
    lfo.stop(when + duration + 0.04);
    oscA.stop(when + duration + 0.04);
    oscB.stop(when + duration + 0.04);
  }

  private triggerRetroKick(ctx: AudioContext, when: number, level: number): void {
    if (!this.musicCompressor) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, when);
    osc.frequency.exponentialRampToValueAtTime(44, when + 0.14);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, when);
    env.gain.linearRampToValueAtTime(level, when + 0.006);
    env.gain.exponentialRampToValueAtTime(0.001, when + 0.18);

    osc.connect(env);
    env.connect(this.musicCompressor);
    osc.start(when);
    osc.stop(when + 0.2);
  }

  private triggerRetroSnare(ctx: AudioContext, when: number): void {
    if (!this.musicCompressor || !this.musicDelay) return;
    // Snare noise burst (gated 80s warmth)
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.22);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 0.9;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.085, when);
    nGain.gain.exponentialRampToValueAtTime(0.001, when + 0.17);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.musicCompressor);
    nGain.connect(this.musicDelay);
    noise.start(when);
    noise.stop(when + 0.19);

    // Warm snare body thump
    const tone = ctx.createOscillator();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(195, when);
    tone.frequency.exponentialRampToValueAtTime(115, when + 0.09);
    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.075, when);
    tGain.gain.exponentialRampToValueAtTime(0.001, when + 0.1);
    tone.connect(tGain);
    tGain.connect(this.musicCompressor);
    tone.start(when);
    tone.stop(when + 0.12);
  }

  private triggerRetroHat(ctx: AudioContext, when: number, level: number): void {
    if (!this.musicCompressor) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.08);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, when);
    g.gain.exponentialRampToValueAtTime(0.0005, when + 0.055);
    noise.connect(hp);
    hp.connect(g);
    g.connect(this.musicCompressor);
    noise.start(when);
    noise.stop(when + 0.07);
  }

  private startMedievalAmbient(ctx: AudioContext, profile: DynastyKey | 'menu'): void {
    if (!this.musicGain) return;
    const created: AudioNode[] = [];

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
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.2;
      envGain.gain.value = 0.18;
    }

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

    const rootNotes: Record<DynastyKey | 'menu', number[]> = {
      menu: [146.83, 220.0, 293.66],
      princess: [146.83, 220.0, 329.63],
      dragon: [130.81, 196.0, 261.63],
      river: [164.81, 246.94, 329.63],
      shadow: [110.0, 164.81, 233.08],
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
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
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
    gain.gain.linearRampToValueAtTime(0.24, now + 0.22);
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

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + powerRatio * 48, now);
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
    // Uplifting synth-pop maj9 arpeggio for victory vs warm descending cadence for defeat
    const notes = victory
      ? [349.23, 440.0, 523.25, 659.25, 783.99]
      : [220.0, 196.0, 164.81, 146.83];

    notes.forEach((freq, idx) => {
      const oscA = ctx.createOscillator();
      oscA.type = victory ? 'triangle' : 'sine';
      oscA.frequency.value = freq;
      const oscB = ctx.createOscillator();
      oscB.type = 'sawtooth';
      oscB.frequency.value = freq;
      oscB.detune.value = 6;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = victory ? 2400 : 880;

      const g = ctx.createGain();
      const start = now + idx * 0.095;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(victory ? 0.16 : 0.14, start + 0.035);
      g.gain.exponentialRampToValueAtTime(0.001, start + 1.05);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain!);
      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + 1.1);
      oscB.stop(start + 1.1);
    });
  }
}

export const soundEngine = new SiegeSoundEngine();
