import { ElementType, SpecialGemType } from '../types';

export type MusicTrack =
  | 'ambient'
  | 'battle-fire'
  | 'battle-water'
  | 'battle-earth'
  | 'battle-spirit'
  | 'battle-light'
  | 'battle-multi'
  | 'boss-elevated'
  | 'transition'
  | 'victory';

interface ChordVoicing {
  bass: number;
  pad: number[];
  horn: (number | null)[];
}

/**
 * Procedural Web Audio API sound & music engine for Project Matchology.
 *
 * Organic, nature-inspired elemental move/match SFX (all warm & soft):
 *   - Earth (green):  natural soft rustling forest leaves
 *   - Water (blue):   natural water-droplet plop & gentle ripple
 *   - Spirit (purple): shimmering crystalline fairy/arcane magic
 *   - Light (yellow): warm soft ember heat / gentle sizzle crackle
 *   - Fire (red):     classic warm marimba / chime tone
 *
 * Calm Fantasy RPG Background Music:
 *   - ~71 BPM pastoral Enchanted Forest loop with warm twilight pad,
 *     rolling Celtic harp arpeggios, and gentle breathy woodland flute.
 */
class AudioSynth {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private guitarCurve: Float32Array<ArrayBuffer> | null = null;
  private musicMasterGain: GainNode | null = null;
  private musicMasterFilter: BiquadFilterNode | null = null;
  private sfxMasterGain: GainNode | null = null;
  private activeTrackGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private trackSwitchTimer: number | null = null;
  private transitionRevertTimer: number | null = null;
  private musicStep = 0;
  private musicCycle = 0;
  private musicStarted = false;
  private currentTrack: MusicTrack = 'ambient';
  private musicEnabled = true;
  private sfxEnabled = true;
  private musicVolume = 1.0;
  private sfxVolume = 1.0;
  private pausedMuted = false;
  /** World map transition music temporarily off (kept intact so we can re-enable anytime). */
  private transitionMusicEnabled = false;

  private readonly pentatonic = [
    293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66,
  ];

  /**
   * Tier 1 Peace Scene Chords (Elwynn Forest / Grizzly Hills / Teldrassil inspired):
   * Warm sustained low cellos, soft string pads, distant French horn swells, and gentle wind/rain.
   * ZERO sharp harp plucks or flute motifs during peaceful/exploration scenes.
   */
  private readonly musicChords: readonly ChordVoicing[] = [
    {
      bass: 73.42, // D2 warm cello
      pad: [146.83, 220.0, 293.66, 369.99],
      horn: [293.66, null, null, null, 329.63, null, null, null],
    },
    {
      bass: 61.74, // B1
      pad: [123.47, 185.0, 246.94, 329.63],
      horn: [null, null, 246.94, null, null, null, null, null],
    },
    {
      bass: 98.0, // G2
      pad: [146.83, 196.0, 246.94, 369.99],
      horn: [293.66, null, null, null, 246.94, null, null, null],
    },
    {
      bass: 55.0, // A1
      pad: [110.0, 164.81, 220.0, 277.18],
      horn: [null, null, 220.0, null, null, null, null, null],
    },
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.8);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.65;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.whiteNoiseBuffer && this.whiteNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.whiteNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = buffer;
    return buffer;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.musicStarted) {
      this.startBackgroundMusic(ctx);
    }
  }

  public isMuted(): boolean {
    return !this.musicEnabled && !this.sfxEnabled;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public isPausedMuted(): boolean {
    return this.pausedMuted;
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setMusicVolume(val: number): void {
    this.musicVolume = Math.max(0, Math.min(1, val));
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      const target = this.musicEnabled && !this.pausedMuted ? 0.22 * this.musicVolume : 0;
      this.musicMasterGain.gain.setTargetAtTime(target, now, 0.04);
    }
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setSfxVolume(val: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, val));
    if (this.ctx && this.sfxMasterGain) {
      const now = this.ctx.currentTime;
      this.sfxMasterGain.gain.cancelScheduledValues(now);
      const target = this.sfxEnabled && !this.pausedMuted ? this.sfxVolume : 0;
      this.sfxMasterGain.gain.setTargetAtTime(target, now, 0.03);
    }
  }

  /**
   * Temporarily mutes all music and SFX while the tab/game is paused without modifying
   * the player's saved Music / SFX toggle preferences.
   */
  public setPausedMute(paused: boolean): void {
    this.pausedMuted = paused;
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      const target = !paused && this.musicEnabled ? 0.22 * this.musicVolume : 0;
      this.musicMasterGain.gain.setTargetAtTime(target, now, 0.05);
    }
    if (this.ctx && this.sfxMasterGain) {
      const now = this.ctx.currentTime;
      this.sfxMasterGain.gain.cancelScheduledValues(now);
      this.sfxMasterGain.gain.setTargetAtTime(!paused && this.sfxEnabled ? this.sfxVolume : 0, now, 0.04);
    }
  }

  public toggleMusic(): boolean {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.unlock();
    }
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(
        this.musicEnabled && !this.pausedMuted ? 0.22 * this.musicVolume : 0,
        now,
        0.08
      );
    }
    return this.musicEnabled;
  }

  public toggleSfx(): boolean {
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxEnabled) {
      this.unlock();
    }
    if (this.ctx && this.sfxMasterGain) {
      const now = this.ctx.currentTime;
      this.sfxMasterGain.gain.cancelScheduledValues(now);
      this.sfxMasterGain.gain.setTargetAtTime(
        this.sfxEnabled && !this.pausedMuted ? this.sfxVolume : 0,
        now,
        0.05
      );
    }
    return this.sfxEnabled;
  }

  public toggleMute(): boolean {
    const nextMuted = !this.isMuted();
    this.musicEnabled = !nextMuted;
    this.sfxEnabled = !nextMuted;
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(
        this.musicEnabled && !this.pausedMuted ? 0.22 * this.musicVolume : 0,
        now,
        0.08
      );
    }
    if (this.ctx && this.sfxMasterGain) {
      const now = this.ctx.currentTime;
      this.sfxMasterGain.gain.cancelScheduledValues(now);
      this.sfxMasterGain.gain.setTargetAtTime(
        this.sfxEnabled && !this.pausedMuted ? this.sfxVolume : 0,
        now,
        0.05
      );
    }
    if (!nextMuted) {
      this.unlock();
    }
    return nextMuted;
  }

  public getCurrentTrack(): MusicTrack {
    return this.currentTrack;
  }

  /**
   * Guarantees strictly ONE active track at a time with click-free per-track GainNode
   * crossfades (~220ms fade-out & disconnect on old track, ~280ms fade-in on new track).
   */
  public setMusicTrack(track: MusicTrack): void {
    // Always cancel any pending switch or revert timer and stop the previous interval immediately
    if (this.trackSwitchTimer !== null) {
      window.clearTimeout(this.trackSwitchTimer);
      this.trackSwitchTimer = null;
    }
    if (this.transitionRevertTimer !== null) {
      window.clearTimeout(this.transitionRevertTimer);
      this.transitionRevertTimer = null;
    }
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    // World map transition track temporarily muted (sound effects only) — code kept intact!
    if (track === 'transition' && !this.transitionMusicEnabled) {
      this.currentTrack = 'ambient';
      if (this.activeTrackGain && this.ctx) {
        const g = this.activeTrackGain;
        this.activeTrackGain = null;
        const now = this.ctx.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
        g.gain.linearRampToValueAtTime(0.0001, now + 0.18);
        window.setTimeout(() => {
          try { g.disconnect(); } catch { /* ignore */ }
        }, 220);
      }
      return;
    }

    if (this.currentTrack === track && this.musicStarted && this.activeTrackGain) {
      if (track !== 'victory' && track !== 'transition') {
        this.restartTrackScheduler();
      }
      return;
    }

    this.currentTrack = track;

    const ctx = this.ctx;
    if (!ctx || !this.musicStarted || !this.musicMasterFilter) {
      return;
    }

    // Fade out & disconnect the outgoing track's GainNode so scheduled pads/oscillators never bleed
    const prevGain = this.activeTrackGain;
    this.activeTrackGain = null;
    if (prevGain) {
      const now = ctx.currentTime;
      prevGain.gain.cancelScheduledValues(now);
      prevGain.gain.setValueAtTime(Math.max(0.0001, prevGain.gain.value), now);
      prevGain.gain.linearRampToValueAtTime(0.0001, now + 0.22);
      window.setTimeout(() => {
        try {
          prevGain.disconnect();
        } catch {
          // Ignore already disconnected node
        }
      }, 260);
    }

    const startNewTrack = () => {
      this.trackSwitchTimer = null;
      if (!this.ctx || !this.musicMasterFilter) return;
      this.restartTrackScheduler();
    };

    if (prevGain && this.musicEnabled) {
      this.trackSwitchTimer = window.setTimeout(startNewTrack, 120);
    } else {
      startNewTrack();
    }

    if (track === 'transition') {
      this.transitionRevertTimer = window.setTimeout(() => {
        if (this.currentTrack === 'transition') {
          this.setMusicTrack('ambient');
        }
      }, 2600);
    }
  }

  private startBackgroundMusic(ctx: AudioContext): void {
    if (this.musicStarted) return;
    this.musicStarted = true;

    const masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.setValueAtTime(2200, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    if (this.musicEnabled && !this.pausedMuted) {
      masterGain.gain.linearRampToValueAtTime(0.22 * this.musicVolume, ctx.currentTime + 1.2);
    }

    const sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(this.sfxEnabled && !this.pausedMuted ? this.sfxVolume : 0, ctx.currentTime);
    sfxGain.connect(ctx.destination);
    this.sfxMasterGain = sfxGain;

    masterFilter.connect(masterGain);
    masterGain.connect(ctx.destination);
    this.musicMasterFilter = masterFilter;
    this.musicMasterGain = masterGain;

    this.restartTrackScheduler();
  }

  private restartTrackScheduler(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }

    this.musicStep = 0;
    const ctx = this.ctx;
    const masterFilter = this.musicMasterFilter;
    if (!ctx || !masterFilter) return;

    // Dedicated per-track GainNode fading cleanly in over ~280ms
    const trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    trackGain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.28);
    trackGain.connect(masterFilter);
    this.activeTrackGain = trackGain;

    if (this.currentTrack === 'victory') {
      this.playVictoryTrack(ctx, trackGain);
      return;
    }

    if (this.currentTrack === 'transition') {
      this.playTransitionMotif(ctx, trackGain);
      return;
    }

    const stepMs =
      this.currentTrack === 'boss-elevated'
        ? 440 // ~68 BPM — towering, heavy boss march
        : this.currentTrack === 'battle-multi'
          ? 415 // ~72 BPM — weighty marching pulse
          : this.currentTrack === 'battle-fire'
            ? 385 // ~78 BPM — heavy volcanic cadence
            : this.currentTrack === 'battle-light'
              ? 395 // ~76 BPM
              : this.currentTrack === 'battle-spirit'
                ? 405 // ~74 BPM
                : this.currentTrack === 'battle-earth'
                  ? 415 // ~72 BPM
                  : this.currentTrack === 'battle-water'
                    ? 415 // ~72 BPM
                    : 650; // Calm, meditative Peace scene

    // Deep, warm tonal filter matching each tier (mellow low-pass for Peace scenes)
    const cutoff =
      this.currentTrack === 'boss-elevated'
        ? 2550
        : this.currentTrack === 'battle-fire'
          ? 2400
          : this.currentTrack === 'battle-multi' || this.currentTrack === 'battle-light'
            ? 2350
            : this.currentTrack === 'battle-spirit'
              ? 2150
              : this.currentTrack === 'battle-earth'
                ? 1950
                : this.currentTrack === 'battle-water'
                  ? 1850
                  : 1250;
    masterFilter.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.22);

    const tickMusic = () => {
      if (!this.ctx || !this.musicMasterGain || !this.activeTrackGain || this.ctx.state !== 'running') return;
      if (!this.musicEnabled || this.pausedMuted) return;

      const now = this.ctx.currentTime + 0.02;
      switch (this.currentTrack) {
        case 'battle-fire':
          this.tickFireBattle(this.ctx, this.activeTrackGain, now);
          break;
        case 'battle-water':
          this.tickWaterBattle(this.ctx, this.activeTrackGain, now);
          break;
        case 'battle-earth':
          this.tickEarthBattle(this.ctx, this.activeTrackGain, now);
          break;
        case 'battle-spirit':
          this.tickSpiritBattle(this.ctx, this.activeTrackGain, now);
          break;
        case 'battle-light':
          this.tickLightBattle(this.ctx, this.activeTrackGain, now);
          break;
        case 'battle-multi':
          this.tickMultiBattle(this.ctx, this.activeTrackGain, now, false);
          break;
        case 'boss-elevated':
          this.tickMultiBattle(this.ctx, this.activeTrackGain, now, true);
          break;
        default:
          this.tickAmbientForest(this.ctx, this.activeTrackGain, now);
          break;
      }

      this.musicStep++;
      if (this.musicStep % 32 === 0) {
        this.musicCycle++;
      }
    };

    tickMusic();
    this.musicTimer = window.setInterval(tickMusic, stepMs);
  }

  /**
   * TIER 1 — Peace Scenes (Home, World Map, Sanctuary, Narrative):
   * Strictly warm, mellow, sustained orchestration (low cellos, string pads,
   * distant French horn swells, and gentle wind/rainfall bed).
   * NO sharp flute or harp plucks!
   */
  private tickAmbientForest(ctx: AudioContext, dest: AudioNode, now: number): void {
    const barIdx = Math.floor(this.musicStep / 8) % this.musicChords.length;
    const stepInBar = this.musicStep % 8;
    const chord = this.musicChords[barIdx];

    // Sustained low cello & warm string pad chords (slow attack, long release)
    if (stepInBar === 0) {
      this.playMusicPadNote(ctx, dest, chord.bass, 0.16, now, 5.9);
      this.playMusicPadNote(ctx, dest, chord.bass * 1.5, 0.08, now, 5.8);
      for (const freq of chord.pad) {
        this.playMusicPadNote(ctx, dest, freq, 0.052, now, 5.6);
      }
    }

    // Subtle wind / soft rainfall bed underneath
    if (stepInBar === 0 || stepInBar === 4) {
      this.playNoiseBurst(ctx, false, 420, 780, 0.7, 0.026, now, 2.9, dest);
    }

    // Distant, slightly muffled French horn swell drifting in gently
    const hornFreq = chord.horn[stepInBar];
    if (hornFreq && this.musicCycle % 2 === 0) {
      this.playFrenchHornNote(ctx, dest, hornFreq, 0.072, now, 3.2);
    }
  }

  /** Energetic traditional Warcraft-style fire combat (war-drums, low string ostinato, heroic horn, sharp accents). */
  private tickFireBattle(ctx: AudioContext, dest: AudioNode, now: number): void {
    const fireChords = [
      { bass: 146.83, fifth: 220.0, arp: [293.66, 349.23, 440.0, 587.33], mel: [587.33, null, 659.25, 587.33, 523.25, null, 440.0, 523.25] },
      { bass: 116.54, fifth: 174.61, arp: [233.08, 293.66, 349.23, 466.16], mel: [466.16, null, 587.33, null, 523.25, 466.16, 440.0, null] },
      { bass: 130.81, fifth: 196.0, arp: [261.63, 329.63, 392.0, 523.25], mel: [523.25, 587.33, 659.25, null, 587.33, null, 493.88, 440.0] },
      { bass: 110.0, fifth: 164.81, arp: [220.0, 277.18, 329.63, 440.0], mel: [440.0, null, 554.37, 587.33, 659.25, null, 587.33, null] },
    ];
    const barIdx = Math.floor(this.musicStep / 8) % fireChords.length;
    const step = this.musicStep % 8;
    const ch = fireChords[barIdx];

    // Steady driving war-drum / timpani pulse
    if (step === 0 || step === 2 || step === 4 || step === 6) {
      const startF = step === 0 ? 156 : 122;
      const gain = step === 0 ? 0.3 : step === 4 ? 0.24 : 0.18;
      this.playTone(ctx, startF, 40, 'sine', gain, now, 0.22, dest);
    } else if (step === 3 || step === 7) {
      this.playTone(ctx, 110, 46, 'sine', 0.15, now, 0.16, dest);
    }
    if (step === 2 || step === 6) {
      this.playNoiseBurst(ctx, false, 1100, 2600, 1.8, 0.075, now, 0.095, dest);
    }

    // Rhythmic low string ostinato driving forward
    const strFreq = step % 2 === 0 ? ch.bass : ch.fifth;
    this.playLowStringNote(ctx, dest, strFreq, step % 2 === 0 ? 0.115 : 0.08, now, 0.19);
    if (step === 0) {
      this.playMusicPadNote(ctx, dest, ch.bass / 2, 0.11, now, 1.78);
      this.playFrenchHornNote(ctx, dest, ch.bass * 2, 0.082, now, 1.25);
    }

    if (step % 2 === 1) {
      this.playHarpNote(ctx, dest, ch.arp[(step - 1) / 2], 0.078, now, 0.42);
    }

    const m = ch.mel[step];
    if (m) {
      this.playFluteNote(ctx, dest, m, 0.088, now, 0.34);
    }
  }

  /** Heroic flowing water battle theme (timpani pulse, low strings, stately horn, tide harp & flute). */
  private tickWaterBattle(ctx: AudioContext, dest: AudioNode, now: number): void {
    const waterChords = [
      { bass: 130.81, fifth: 196.0, arp: [261.63, 329.63, 392.0, 523.25, 659.25, 523.25, 392.0, 329.63], fl: [null, 783.99, null, null, 659.25, null, 587.33, null] },
      { bass: 110.0, fifth: 164.81, arp: [220.0, 261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 261.63], fl: [659.25, null, null, 523.25, null, 587.33, null, null] },
      { bass: 174.61, fifth: 261.63, arp: [261.63, 349.23, 440.0, 523.25, 698.46, 523.25, 440.0, 349.23], fl: [null, null, 698.46, null, 659.25, null, 523.25, null] },
      { bass: 146.83, fifth: 220.0, arp: [293.66, 349.23, 440.0, 587.33, 659.25, 587.33, 440.0, 349.23], fl: [587.33, null, null, 659.25, 783.99, null, null, null] },
    ];
    const barIdx = Math.floor(this.musicStep / 8) % waterChords.length;
    const step = this.musicStep % 8;
    const ch = waterChords[barIdx];

    if (step === 0 || step === 4 || step === 6) {
      this.playTone(ctx, step === 0 ? 114 : 92, 40, 'sine', step === 0 ? 0.22 : 0.14, now, 0.24, dest);
    }
    this.playLowStringNote(ctx, dest, step % 2 === 0 ? ch.bass : ch.fifth, 0.088, now, 0.26);
    if (step === 0) {
      this.playMusicPadNote(ctx, dest, ch.bass / 2, 0.11, now, 2.5);
      this.playFrenchHornNote(ctx, dest, ch.bass * 2, 0.075, now, 1.9);
    }
    this.playHarpNote(ctx, dest, ch.arp[step], 0.092, now, 0.72);
    const fl = ch.fl[step];
    if (fl) {
      this.playFluteNote(ctx, dest, fl, 0.084, now, 0.78);
    }
  }

  /** Grounded woodland earth battle theme (frame drum rumble, cello drone, warm harp & pastoral flute). */
  private tickEarthBattle(ctx: AudioContext, dest: AudioNode, now: number): void {
    const earthChords = [
      { bass: 98.0, arp: [196.0, 293.66, 392.0, 493.88, 392.0, 293.66, 246.94, 293.66], fl: [587.33, null, 493.88, null, 587.33, null, 659.25, null] },
      { bass: 110.0, arp: [220.0, 293.66, 329.63, 440.0, 329.63, 293.66, 220.0, 329.63], fl: [null, 659.25, null, 587.33, null, 493.88, 440.0, null] },
      { bass: 130.81, arp: [196.0, 261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63], fl: [523.25, null, null, 587.33, 659.25, null, 587.33, null] },
      { bass: 146.83, arp: [220.0, 293.66, 369.99, 440.0, 587.33, 440.0, 369.99, 293.66], fl: [739.99, null, 659.25, null, 587.33, null, null, null] },
    ];
    const barIdx = Math.floor(this.musicStep / 8) % earthChords.length;
    const step = this.musicStep % 8;
    const ch = earthChords[barIdx];

    if (step === 0 || step === 3 || step === 4 || step === 6) {
      this.playTone(ctx, step === 0 ? 116 : 92, 40, 'sine', step === 0 ? 0.22 : 0.14, now, 0.22, dest);
    }
    if (step === 0) {
      this.playMusicPadNote(ctx, dest, ch.bass, 0.13, now, 2.45);
      this.playFrenchHornNote(ctx, dest, ch.bass * 2, 0.055, now, 1.8);
    }
    this.playHarpNote(ctx, dest, ch.arp[step], 0.085, now, 0.62);
    const fl = ch.fl[step];
    if (fl) {
      this.playFluteNote(ctx, dest, fl, 0.08, now, 0.68);
    }
  }

  /** Mystical twilight spirit battle theme (timpani rumble, shimmering harp, ethereal woodwind). */
  private tickSpiritBattle(ctx: AudioContext, dest: AudioNode, now: number): void {
    const spiritChords = [
      { bass: 82.41, arp: [246.94, 329.63, 392.0, 493.88, 659.25, 493.88, 392.0, 329.63], fl: [659.25, null, 783.99, null, 739.99, null, 587.33, null] },
      { bass: 98.0, arp: [196.0, 293.66, 392.0, 493.88, 587.33, 493.88, 392.0, 293.66], fl: [null, 587.33, null, 659.25, null, 783.99, null, null] },
      { bass: 123.47, arp: [246.94, 293.66, 369.99, 493.88, 587.33, 493.88, 369.99, 293.66], fl: [739.99, null, 659.25, null, 587.33, null, 493.88, null] },
      { bass: 110.0, arp: [220.0, 261.63, 329.63, 493.88, 659.25, 493.88, 329.63, 261.63], fl: [null, null, 659.25, 587.33, 523.25, null, 493.88, null] },
    ];
    const barIdx = Math.floor(this.musicStep / 8) % spiritChords.length;
    const step = this.musicStep % 8;
    const ch = spiritChords[barIdx];

    if (step === 0 || step === 4) {
      this.playTone(ctx, step === 0 ? 110 : 96, 38, 'sine', 0.19, now, 0.28, dest);
    }
    if (step === 2 || step === 6) {
      this.playNoiseBurst(ctx, true, 2400, 4800, 2.2, 0.032, now, 0.075, dest);
    }
    if (step === 0) {
      this.playMusicPadNote(ctx, dest, ch.bass, 0.13, now, 2.35);
      this.playMusicPadNote(ctx, dest, ch.bass * 3, 0.04, now, 2.25);
    }
    this.playHarpNote(ctx, dest, ch.arp[step], 0.095, now, 0.72);
    const fl = ch.fl[step];
    if (fl) {
      this.playFluteNote(ctx, dest, fl, 0.084, now, 0.72);
    }
  }

  /** Radiant high-canopy light battle theme (buoyant drum pulse, soaring harp & sunlit flute). */
  private tickLightBattle(ctx: AudioContext, dest: AudioNode, now: number): void {
    const lightChords = [
      { bass: 110.0, arp: [220.0, 329.63, 440.0, 554.37, 659.25, 880.0, 659.25, 554.37], fl: [880.0, null, 739.99, null, 880.0, null, 1108.73, null] },
      { bass: 146.83, arp: [293.66, 369.99, 440.0, 587.33, 739.99, 587.33, 440.0, 369.99], fl: [null, 987.77, null, 880.0, null, 739.99, 659.25, null] },
      { bass: 92.5, arp: [185.0, 277.18, 369.99, 440.0, 554.37, 659.25, 554.37, 440.0], fl: [739.99, null, 880.0, null, 987.77, null, 880.0, null] },
      { bass: 164.81, arp: [246.94, 329.63, 415.3, 493.88, 659.25, 493.88, 415.3, 329.63], fl: [830.61, null, null, 739.99, 659.25, null, null, null] },
    ];
    const barIdx = Math.floor(this.musicStep / 8) % lightChords.length;
    const step = this.musicStep % 8;
    const ch = lightChords[barIdx];

    if (step === 0 || step === 2 || step === 4 || step === 6) {
      this.playTone(ctx, step === 0 ? 132 : 112, 46, 'sine', step === 0 ? 0.2 : 0.12, now, 0.18, dest);
    }
    if (step === 2 || step === 6) {
      this.playNoiseBurst(ctx, false, 1600, 3400, 1.8, 0.04, now, 0.065, dest);
    }
    if (step === 0) {
      this.playMusicPadNote(ctx, dest, ch.bass, 0.1, now, 2.05);
    }
    this.playHarpNote(ctx, dest, ch.arp[step], 0.095, now, 0.48);
    const fl = ch.fl[step];
    if (fl) {
      this.playFluteNote(ctx, dest, fl, 0.09, now, 0.54);
    }
  }

  /**
   * TIER 2 (`battle-multi`) & TIER 3 (`boss-elevated`):
   * High-energy orchestral combat combining low drum rumble, harp arpeggios,
   * and soaring flute. When `elevated` is true (Boss Phase 2!), swelling
   * electric guitar power-chord riffs & textures enter strictly for high stakes!
   */
  private tickMultiBattle(ctx: AudioContext, dest: AudioNode, now: number, elevated: boolean): void {
    const multiChords = [
      { bass: 146.83, fifth: 220.0, arp: [293.66, 440.0, 587.33, 440.0, 369.99, 440.0, 587.33, 659.25], fl: [739.99, null, 880.0, null, 783.99, null, 659.25, null] },
      { bass: 123.47, fifth: 185.0, arp: [246.94, 369.99, 493.88, 369.99, 293.66, 369.99, 493.88, 587.33], fl: [null, 659.25, null, 739.99, null, 587.33, null, null] },
      { bass: 196.0, fifth: 293.66, arp: [196.0, 293.66, 392.0, 493.88, 587.33, 493.88, 392.0, 293.66], fl: [783.99, null, 739.99, 659.25, 587.33, null, 659.25, null] },
      { bass: 110.0, fifth: 164.81, arp: [220.0, 329.63, 440.0, 554.37, 659.25, 554.37, 440.0, 329.63], fl: [880.0, null, 739.99, null, 659.25, null, 587.33, null] },
    ];
    const barIdx = Math.floor(this.musicStep / 8) % multiChords.length;
    const step = this.musicStep % 8;
    const ch = multiChords[barIdx];

    // Slow, heavy WoW-inspired war-drum / timpani heartbeat
    if (step === 0 || step === 4 || (elevated && step === 6)) {
      this.playTone(ctx, step === 0 ? 128 : 96, 36, 'sine', elevated ? 0.3 : 0.24, now, elevated ? 0.56 : 0.44, dest);
    }
    // Sparse forged anvil strike on strong phrase downbeats
    if (step === 0 && (barIdx % 2 === 0 || elevated)) {
      this.playAnvilStrike(ctx, dest, now, elevated ? 0.068 : 0.048);
    }
    // Broad tam-tam / resonant cymbal swell on major phrase turns
    if (step === 0 && barIdx === 0) {
      this.playTamTamSwell(ctx, dest, now, elevated ? 0.075 : 0.05, 2.8);
    }
    // Heavy sub-bass Moog drone + bowed low strings
    if (step === 0) {
      this.playSubDrone(ctx, dest, ch.bass / 2, elevated ? 0.16 : 0.125, now, elevated ? 3.5 : 3.25);
      this.playMusicPadNote(ctx, dest, ch.bass / 2, 0.11, now, elevated ? 3.4 : 3.15);
      // Low male-choir choral swell on boss phrases / heavy phrase anchors
      if (elevated || barIdx % 2 === 0) {
        this.playChoralSwell(ctx, dest, ch.bass, elevated ? 0.072 : 0.05, now, 3.1);
      }
      // Bowed metal tension drone (Boss only)
      if (elevated) {
        this.playBowedMetalTexture(ctx, dest, ch.bass * 1.5, 0.032, now, 3.2);
      }
    }
    // Gritty low trombone / tuba brass blasts cutting cleanly on off-beats
    if (step === 0 || step === 3 || (elevated && step === 5)) {
      this.playLowBrassBlast(ctx, dest, step === 0 ? ch.bass : ch.fifth * 0.5, elevated ? 0.095 : 0.07, now, step === 0 ? 0.92 : 0.52);
    }
    this.playLowStringNote(ctx, dest, step % 2 === 0 ? ch.bass : ch.fifth, elevated ? 0.115 : 0.095, now, 0.38);
    // Restrained harp & woodwind motif riding gently above the heavy low end
    if (step % 2 === 0) {
      this.playHarpNote(ctx, dest, ch.arp[step], 0.068, now, 0.72);
    }
    const fl = ch.fl[step];
    if (fl && (step === 0 || step === 4)) {
      this.playFluteNote(ctx, dest, fl, 0.072, now, 0.98);
    }

    // TIER 3 — Slow, heavy electric guitar power-chord swells reserved for Boss Phase 2!
    if (elevated) {
      if (step === 0 || step === 4) {
        this.playElectricGuitarNote(ctx, dest, ch.bass, 0.098, now, 1.55);
        this.playElectricGuitarNote(ctx, dest, ch.fifth, 0.08, now, 1.55);
      }
      if (step === 0 && barIdx % 2 === 0 && fl) {
        this.playElectricGuitarNote(ctx, dest, fl / 2, 0.062, now, 1.65);
      }
    }
  }

  /** Sparse metallic FM/inharmonic anvil strike evoking armor & forged steel. */
  private playAnvilStrike(ctx: AudioContext, dest: AudioNode, now: number, gain: number): void {
    const partials = [
      { f: 682, g: 0.45, d: 0.42 },
      { f: 1126, g: 0.34, d: 0.28 },
      { f: 1844, g: 0.2, d: 0.18 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.f, now);
      osc.frequency.exponentialRampToValueAtTime(p.f * 0.985, now + p.d);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain * p.g, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + p.d + 0.03);
    }
  }

  /** Broad tam-tam / cymbal noise swell with a long resonant tail. */
  private playTamTamSwell(ctx: AudioContext, dest: AudioNode, now: number, gain: number, dur: number): void {
    this.playNoiseBurst(ctx, false, 380, 1450, 0.85, gain, now, dur, dest);
  }

  /** Deep Moog-style sine/triangle sub-bass drone with slow low-pass sweep. */
  private playSubDrone(ctx: AudioContext, dest: AudioNode, freq: number, gain: number, now: number, dur: number): void {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(115, now);
    filt.frequency.linearRampToValueAtTime(210, now + dur * 0.45);
    filt.frequency.linearRampToValueAtTime(105, now + dur);
    filt.Q.setValueAtTime(1.8, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.18);
    g.gain.setValueAtTime(gain * 0.85, now + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  /** Aggressive, slightly gritty low trombone/tuba staccato brass blast. */
  private playLowBrassBlast(ctx: AudioContext, dest: AudioNode, freq: number, gain: number, now: number, dur: number): void {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(240, now);
    filt.frequency.exponentialRampToValueAtTime(760, now + 0.06);
    filt.frequency.exponentialRampToValueAtTime(260, now + dur);
    filt.Q.setValueAtTime(2.2, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.032);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  /** Formant-filtered low male-choir pad swell adding monumental weight on boss phrases. */
  private playChoralSwell(ctx: AudioContext, dest: AudioNode, baseFreq: number, gain: number, now: number, dur: number): void {
    const detunes = [-6, 6];
    for (const det of detunes) {
      const osc = ctx.createOscillator();
      const formant = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.detune.setValueAtTime(det, now);
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(460, now);
      formant.Q.setValueAtTime(2.4, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain * 0.55, now + dur * 0.3);
      g.gain.setValueAtTime(gain * 0.45, now + dur * 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(formant);
      formant.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
  }

  /** Eerie bowed-metal harmonic drone sitting quietly under boss phases. */
  private playBowedMetalTexture(ctx: AudioContext, dest: AudioNode, freq: number, gain: number, now: number, dur: number): void {
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    osc.detune.setValueAtTime(14, now);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq * 3.1, now);
    bp.Q.setValueAtTime(6.0, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + dur * 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(bp);
    bp.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  /** Calm, brief traveling/journey harp flourish between stages on WorldMapScene. */
  private playTransitionMotif(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime + 0.04;
    const notes = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 739.99, 587.33];
    notes.forEach((freq, idx) => {
      this.playHarpNote(ctx, dest, freq, idx === 5 ? 0.14 : 0.1, now + idx * 0.16, 1.25);
    });
    this.playMusicPadNote(ctx, dest, 146.83, 0.12, now, 2.2);
    this.playFluteNote(ctx, dest, 880.0, 0.085, now + 0.72, 1.3);
  }

  /** Uplifting celebratory fanfare / chime chord when a guardian is healed (Corruption 0%). */
  private playVictoryTrack(ctx: AudioContext, dest: AudioNode): void {
    const now = ctx.currentTime + 0.05;
    if (this.musicMasterGain && this.musicEnabled) {
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(0.24, now, 0.08);
    }
    const fanfare = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66];
    fanfare.forEach((freq, idx) => {
      this.playHarpNote(ctx, dest, freq, 0.12, now + idx * 0.11, 1.65);
    });
    this.playMusicPadNote(ctx, dest, 146.83, 0.15, now + 0.25, 2.4);
    this.playMusicPadNote(ctx, dest, 293.66, 0.09, now + 0.25, 2.4);
    this.playMusicPadNote(ctx, dest, 440.0, 0.08, now + 0.35, 2.3);
    this.playFluteNote(ctx, dest, 880.0, 0.11, now + 0.55, 1.8);
    this.playFluteNote(ctx, dest, 1174.66, 0.09, now + 0.9, 1.5);
  }

  public stopBackgroundMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicStarted = false;
  }

  /** Rhythmic bowed low string ostinato (cello/contrabass) for Warcraft-style combat drive. */
  private playLowStringNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    peakGain: number,
    startTime: number,
    duration: number
  ): void {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.003, startTime);

    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.2, startTime);
    filter.frequency.setValueAtTime(620, startTime);
    filter.frequency.exponentialRampToValueAtTime(280, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc2.start(startTime);
    osc.stop(startTime + duration + 0.04);
    osc2.stop(startTime + duration + 0.04);
  }

  /** Distant, slightly muffled French horn swell for peaceful Elwynn/Grizzly-inspired scenes. */
  private playFrenchHornNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    peakGain: number,
    startTime: number,
    duration: number
  ): void {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.002, startTime);

    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.1, startTime);
    filter.frequency.setValueAtTime(280, startTime);
    filter.frequency.linearRampToValueAtTime(540, startTime + duration * 0.42);
    filter.frequency.exponentialRampToValueAtTime(240, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + duration * 0.36);
    gain.gain.setValueAtTime(peakGain * 0.85, startTime + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc2.start(startTime);
    osc.stop(startTime + duration + 0.06);
    osc2.stop(startTime + duration + 0.06);
  }

  private getGuitarDistortionCurve(): Float32Array<ArrayBuffer> {
    if (this.guitarCurve) return this.guitarCurve;
    const samples = 256;
    const buf = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buf);
    const amount = 28;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
    }
    this.guitarCurve = curve;
    return curve;
  }

  /** Warm soft-overdriven electric guitar reserved strictly for elevated Boss Phase 2 scenes. */
  private playElectricGuitarNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    peakGain: number,
    startTime: number,
    duration: number
  ): void {
    const osc = ctx.createOscillator();
    const shaper = ctx.createWaveShaper();
    const cabFilter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);

    shaper.curve = this.getGuitarDistortionCurve();
    shaper.oversample = '2x';

    cabFilter.type = 'lowpass';
    cabFilter.frequency.setValueAtTime(1750, startTime);
    cabFilter.Q.setValueAtTime(0.85, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.045);
    gain.gain.setValueAtTime(peakGain * 0.78, startTime + duration * 0.58);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(shaper);
    shaper.connect(cabFilter);
    cabFilter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playMusicPadNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    peakGain: number,
    startTime: number,
    duration: number
  ): void {
    const osc = ctx.createOscillator();
    const oscDetune = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    oscDetune.type = 'triangle';
    oscDetune.frequency.setValueAtTime(freq * 1.003, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.85);
    gain.gain.setValueAtTime(peakGain * 0.85, startTime + duration - 0.9);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    oscDetune.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    oscDetune.start(startTime);
    osc.stop(startTime + duration + 0.05);
    oscDetune.stop(startTime + duration + 0.05);
  }

  private playHarpNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    peakGain: number,
    startTime: number,
    duration: number
  ): void {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, startTime);
    filter.frequency.exponentialRampToValueAtTime(480, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.28, startTime);

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + duration + 0.04);
    overtone.stop(startTime + duration + 0.04);
  }

  private playFluteNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    peakGain: number,
    startTime: number,
    duration: number
  ): void {
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(4.8, startTime);
    lfoGain.gain.setValueAtTime(freq * 0.006, startTime);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.18);
    gain.gain.setValueAtTime(peakGain * 0.8, startTime + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    lfo.start(startTime);
    osc.stop(startTime + duration + 0.04);
    lfo.stop(startTime + duration + 0.04);
  }

  public playSelect(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playTone(ctx, 520, 460, 'sine', 0.055, ctx.currentTime, 0.075);
  }

  public playElementMove(element: ElementType): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (element) {
      case 'earth':
        this.playLeafRustle(ctx, now, 1.0);
        break;
      case 'water':
        this.playWaterDroplet(ctx, now, 1.0);
        break;
      case 'spirit':
        this.playMagicShimmer(ctx, now, 1.0);
        break;
      case 'light':
        this.playHeatSizzle(ctx, now, 1.0);
        break;
      case 'fire':
      default:
        this.playTone(ctx, 520, 460, 'sine', 0.068, now, 0.088);
        this.playTone(ctx, 780, 740, 'triangle', 0.024, now, 0.068);
        break;
    }
  }

  private playLeafRustle(ctx: AudioContext, now: number, intensity: number): void {
    const bursts = [
      { delay: 0.0, f0: 2100, f1: 3600, q: 1.4, gain: 0.14 * intensity, dur: 0.065 },
      { delay: 0.028, f0: 3100, f1: 4800, q: 1.7, gain: 0.11 * intensity, dur: 0.075 },
      { delay: 0.058, f0: 1700, f1: 2900, q: 1.2, gain: 0.12 * intensity, dur: 0.085 },
      { delay: 0.09, f0: 2600, f1: 4200, q: 1.5, gain: 0.075 * intensity, dur: 0.08 },
    ];
    for (const b of bursts) {
      this.playNoiseBurst(ctx, true, b.f0, b.f1, b.q, b.gain, now + b.delay, b.dur);
    }
    this.playNoiseBurst(ctx, false, 850, 1450, 0.9, 0.055 * intensity, now, 0.14);
  }

  private playWaterDroplet(ctx: AudioContext, now: number, intensity: number): void {
    const base = 380 + Math.random() * 55;
    this.playTone(ctx, base, base * 2.45, 'sine', 0.12 * intensity, now, 0.062);
    const echo = base * 1.45;
    this.playTone(ctx, echo, echo * 1.85, 'sine', 0.06 * intensity, now + 0.058, 0.055);
    this.playNoiseBurst(ctx, false, 1100, 2600, 2.2, 0.065 * intensity, now + 0.008, 0.11);
  }

  private playMagicShimmer(ctx: AudioContext, now: number, intensity: number): void {
    const notes = [880.0, 1174.66, 1479.98, 1760.0];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.026;
      const g = (0.058 - idx * 0.008) * intensity;
      this.playTone(ctx, f, f * 1.015, 'sine', g, t, 0.21);
      this.playTone(ctx, f * 1.503, f * 1.5, 'triangle', g * 0.35, t + 0.008, 0.18);
    });
    this.playNoiseBurst(ctx, true, 3200, 5600, 2.0, 0.042 * intensity, now, 0.17);
  }

  private playHeatSizzle(ctx: AudioContext, now: number, intensity: number): void {
    this.playNoiseBurst(ctx, true, 3400, 5600, 0.9, 0.095 * intensity, now, 0.18);
    this.playNoiseBurst(ctx, false, 1600, 2800, 1.1, 0.06 * intensity, now, 0.16);
    const crackles = [0.012, 0.048, 0.088, 0.125];
    for (const dt of crackles) {
      const freq = 3800 + Math.random() * 2600;
      this.playNoiseBurst(ctx, true, freq, freq * 0.75, 2.8, 0.075 * intensity, now + dt, 0.018);
    }
    this.playWarmFilteredTone(ctx, 220, 246, 480, 0.06 * intensity, now, 0.19);
  }

  public playInvalidSwap(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playMatch(comboStep: number, matchSize: number, primaryElement: ElementType = 'fire'): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const baseIdx = Math.min(this.pentatonic.length - 3, Math.max(0, comboStep + 1));
    const rootFreq = this.pentatonic[baseIdx];
    const fifthFreq = this.pentatonic[Math.min(this.pentatonic.length - 1, baseIdx + 2)];

    this.playTone(ctx, rootFreq, rootFreq, 'sine', 0.115, now, 0.32);

    if (primaryElement === 'earth') {
      this.playLeafRustle(ctx, now, 0.9);
    } else if (primaryElement === 'water') {
      this.playWaterDroplet(ctx, now, 0.95);
    } else if (primaryElement === 'spirit') {
      this.playMagicShimmer(ctx, now, 0.95);
    } else if (primaryElement === 'light') {
      this.playHeatSizzle(ctx, now, 0.9);
    } else {
      this.playTone(ctx, rootFreq * 2, rootFreq * 2, 'triangle', 0.04, now, 0.19);
    }

    if (matchSize >= 4 || comboStep >= 1) {
      this.playTone(ctx, fifthFreq, fifthFreq, 'sine', 0.085, now + 0.055, 0.34);
    }
  }

  public playSpecialCreate(special: SpecialGemType): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes =
      special === 'warp-bomb'
        ? [369.99, 493.88, 739.99, 987.77, 1174.66]
        : [440.0, 587.33, 880.0];
    notes.forEach((f, idx) => {
      this.playTone(ctx, f, f * 1.01, 'sine', 0.085, now + idx * 0.045, 0.34);
    });
  }

  public playMissileBlast(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, false, 500, 2600, 1.8, 0.16, now, 0.32);
    this.playTone(ctx, 440, 980, 'sine', 0.11, now, 0.28);
    this.playTone(ctx, 660, 1320, 'triangle', 0.055, now + 0.03, 0.26);
  }

  public playWarpBomb(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, 260, 92, 'sine', 0.2, now, 0.42);
    this.playWarmFilteredTone(ctx, 180, 360, 720, 0.11, now + 0.04, 0.34);
    this.playNoiseBurst(ctx, false, 900, 2200, 1.1, 0.14, now + 0.05, 0.32);
    [587.33, 739.99, 987.77, 1174.66].forEach((f, i) => {
      this.playTone(ctx, f, f * 1.02, 'sine', 0.065, now + 0.08 + i * 0.04, 0.36);
    });
  }

  public playOrbImpact(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = this.pentatonic[7 + Math.floor(Math.random() * 3)];
    this.playTone(ctx, freq, freq * 1.01, 'sine', 0.065, now, 0.24);
  }

  public playSpell(element: ElementType): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chordMap: Record<ElementType, number[]> = {
      fire: [369.99, 440.0, 587.33, 739.99, 880.0],
      water: [329.63, 493.88, 659.25, 880.0, 987.77],
      earth: [293.66, 440.0, 587.33, 739.99, 880.0],
      spirit: [369.99, 493.88, 739.99, 987.77],
      light: [440.0, 587.33, 880.0, 1174.66],
    };

    if (element === 'fire') {
      this.playNoiseBurst(ctx, false, 450, 1900, 1.3, 0.14, now, 0.38);
    } else if (element === 'water') {
      this.playWaterDroplet(ctx, now, 1.2);
      this.playWaterDroplet(ctx, now + 0.11, 1.0);
    } else if (element === 'earth') {
      this.playLeafRustle(ctx, now, 1.35);
    }

    const notes = chordMap[element];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.05;
      this.playTone(ctx, freq, freq, 'sine', 0.1, start, 0.52);
      this.playTone(ctx, freq * 2, freq * 2, 'triangle', 0.03, start, 0.26);
    });
  }

  public playEnemyAttack(): void {
    if (!this.sfxEnabled || this.pausedMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoiseBurst(ctx, false, 350, 1200, 1.2, 0.14, now, 0.22);
    this.playTone(ctx, 175, 64, 'sine', 0.22, now + 0.06, 0.34);
    this.playWarmFilteredTone(ctx, 220, 105, 480, 0.1, now + 0.07, 0.26);
  }

  /**
   * Soft wooden snap + cozy vine-release chime when a Briar-entangled tile unravels.
   */
  public playBriarUnravel(): void {
    if (!this.sfxEnabled || this.pausedMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Soft hollow wooden snap
    this.playNoiseBurst(ctx, false, 620, 1650, 1.9, 0.085, now, 0.09);
    this.playWarmFilteredTone(ctx, 210, 118, 420, 0.09, now, 0.16);
    // Gentle unwinding emerald-gold release chime
    this.playTone(ctx, 440, 554.37, 'sine', 0.055, now + 0.05, 0.28);
    this.playTone(ctx, 659.25, 783.99, 'triangle', 0.04, now + 0.12, 0.34);
  }

  /**
   * GDD Section 9 procedural cozy guardian voice/SFX when damaged or attacking:
   *   - Mossy Dew Spirit: Bubbly, glassy water-drop notes
   *   - Canopy Ember Wisp: Quick, bright wood-chime ticks
   *   - Tangled Briar Golem: Low, hollow wooden thumps
   */
  public playGuardianVoice(guardianId: string, kind: 'damaged' | 'attack'): void {
    if (!this.sfxEnabled || this.pausedMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (guardianId === 'mossy-dew-spirit') {
      const notes = kind === 'damaged' ? [680, 880, 560] : [420, 540, 740, 480];
      notes.forEach((f, idx) => {
        const t = now + idx * (kind === 'damaged' ? 0.055 : 0.07);
        this.playTone(ctx, f * 0.85, f * 1.18, 'sine', kind === 'damaged' ? 0.08 : 0.1, t, 0.14);
      });
    } else if (guardianId === 'canopy-ember-wisp') {
      const notes = kind === 'damaged' ? [1046, 1318, 988] : [880, 1174, 1396, 1046];
      notes.forEach((f, idx) => {
        const t = now + idx * (kind === 'damaged' ? 0.042 : 0.055);
        this.playTone(ctx, f, f * 0.96, 'triangle', kind === 'damaged' ? 0.075 : 0.095, t, 0.085);
      });
    } else if (guardianId === 'tangled-briar-golem') {
      const notes = kind === 'damaged' ? [168, 128] : [136, 104, 88];
      notes.forEach((f, idx) => {
        const t = now + idx * 0.095;
        this.playWarmFilteredTone(ctx, f * 1.15, f * 0.72, 320, kind === 'damaged' ? 0.13 : 0.17, t, 0.18);
      });
    }
  }

  public playVictory(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const arpeggio = [440.0, 587.33, 739.99, 880.0, 1174.66];
    arpeggio.forEach((freq, idx) => {
      this.playTone(ctx, freq, freq, 'sine', 0.1, now + idx * 0.09, 0.55);
    });
  }

  public playDefeat(): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [493.88, 440.0, 369.99, 293.66];
    notes.forEach((freq, idx) => {
      this.playTone(ctx, freq, freq, 'sine', 0.09, now + idx * 0.13, 0.45);
    });
  }

  private playTone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    type: OscillatorType,
    peakGain: number,
    startTime: number,
    duration: number,
    dest?: AudioNode
  ): void {
    const targetDest = dest ?? this.sfxMasterGain ?? ctx.destination;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (startFreq !== endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(targetDest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playWarmFilteredTone(
    ctx: AudioContext,
    startFreq: number,
    endFreq: number,
    cutoffHz: number,
    peakGain: number,
    startTime: number,
    duration: number,
    dest?: AudioNode
  ): void {
    const targetDest = dest ?? this.sfxMasterGain ?? ctx.destination;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (startFreq !== endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(targetDest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    useWhite: boolean,
    startFreq: number,
    endFreq: number,
    q: number,
    peakGain: number,
    startTime: number,
    duration: number,
    dest?: AudioNode
  ): void {
    const targetDest = dest ?? this.sfxMasterGain ?? ctx.destination;
    const src = ctx.createBufferSource();
    src.buffer = useWhite ? this.getWhiteNoiseBuffer(ctx) : this.getPinkNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(startFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(100, endFreq), startTime + duration);

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.setValueAtTime(6800, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.018, duration * 0.28));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(warmth);
    warmth.connect(gain);
    gain.connect(targetDest);

    src.start(startTime, Math.random() * 0.2, duration + 0.03);
  }
}

export const audioSynth = new AudioSynth();
