import type { GameSettings } from '../shared/types.ts';

/**
 * Procedural Web Audio synthesizer for cartoon party SFX & upbeat background groove.
 * Zero external audio files required (no 404s).
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private beatIdx = 0;
  private settings: Pick<GameSettings, 'masterVolume' | 'sfxVolume' | 'musicVolume' | 'muted'> = {
    masterVolume: 0.7,
    sfxVolume: 0.85,
    musicVolume: 0.45,
    muted: false,
  };
  private musicPlaying = false;
  private mode: 'menu' | 'match' = 'menu';

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.musicPlaying) {
      this.startMusic(this.mode);
    }
  }

  public updateSettings(s: Pick<GameSettings, 'masterVolume' | 'sfxVolume' | 'musicVolume' | 'muted'>): void {
    this.settings = { ...s };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.masterVolume, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.24, now, 0.06);
  }

  public startMusic(mode: 'menu' | 'match'): void {
    this.mode = mode;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicPlaying = true;
    const bpm = mode === 'match' ? 132 : 108;
    const stepMs = (60 / bpm / 2) * 1000;
    const bassLine =
      mode === 'match'
        ? [130.8, 0, 130.8, 164.8, 174.6, 0, 196.0, 146.8]
        : [130.8, 0, 146.8, 0, 164.8, 0, 196.0, 0];
    const leadLine =
      mode === 'match'
        ? [523.3, 659.3, 587.3, 784.0, 659.3, 523.3, 698.5, 587.3]
        : [523.3, 0, 659.3, 587.3, 523.3, 0, 392.0, 0];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.settings.muted) return;
      const now = this.ctx.currentTime;
      const idx = this.beatIdx++ % 8;

      const bassF = bassLine[idx];
      if (bassF > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassF, now);
        g.gain.setValueAtTime(0.28, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.18);
      }

      const leadF = leadLine[idx];
      if (leadF > 0 && (mode === 'match' || idx % 2 === 0)) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = mode === 'match' ? 'square' : 'sine';
        osc.frequency.setValueAtTime(leadF, now);
        g.gain.setValueAtTime(mode === 'match' ? 0.08 : 0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    }, stepMs);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume = 0.25,
    delay = 0,
  ): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running' || this.settings.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public click(): void {
    this.unlock();
    this.playTone(540, 740, 0.07, 'sine', 0.18);
  }

  public jump(): void {
    this.playTone(210, 520, 0.16, 'sine', 0.22);
    this.playTone(300, 620, 0.12, 'triangle', 0.09, 0.02);
  }

  public bounce(): void {
    this.playTone(150, 740, 0.28, 'sine', 0.28);
    this.playTone(240, 920, 0.22, 'triangle', 0.14, 0.04);
  }

  public footstep(): void {
    this.playTone(95 + Math.random() * 25, 55, 0.05, 'triangle', 0.07);
  }

  public bonk(): void {
    this.playTone(280, 90, 0.13, 'sawtooth', 0.24);
    this.playTone(520, 140, 0.11, 'square', 0.12);
  }

  public hit(): void {
    this.playTone(180, 75, 0.12, 'triangle', 0.22);
  }

  public slip(): void {
    this.playTone(900, 260, 0.26, 'sine', 0.24);
    this.playTone(300, 700, 0.18, 'sine', 0.15, 0.18);
  }

  public explosion(): void {
    this.playTone(120, 32, 0.42, 'sawtooth', 0.34);
    this.playTone(75, 25, 0.5, 'square', 0.2);
  }

  public pickup(): void {
    this.playTone(440, 660, 0.1, 'sine', 0.22);
    this.playTone(660, 880, 0.14, 'triangle', 0.2, 0.08);
  }

  public score(): void {
    this.playTone(587.3, 880, 0.1, 'triangle', 0.24);
    this.playTone(880, 1174.7, 0.16, 'sine', 0.22, 0.07);
  }

  public countdown(val: number): void {
    this.playTone(val <= 1 ? 880 : 520, val <= 1 ? 990 : 520, 0.18, 'triangle', 0.28);
  }

  public matchStart(): void {
    this.playTone(523.3, 523.3, 0.1, 'triangle', 0.28, 0);
    this.playTone(659.3, 659.3, 0.1, 'triangle', 0.28, 0.1);
    this.playTone(784.0, 1046.5, 0.32, 'triangle', 0.32, 0.2);
  }

  public disasterWarning(): void {
    this.playTone(620, 880, 0.24, 'sawtooth', 0.22, 0);
    this.playTone(880, 620, 0.24, 'sawtooth', 0.22, 0.26);
    this.playTone(620, 880, 0.24, 'sawtooth', 0.22, 0.52);
  }

  public emote(): void {
    this.playTone(480, 720, 0.1, 'sine', 0.2, 0);
    this.playTone(680, 960, 0.12, 'sine', 0.2, 0.09);
  }

  public victory(): void {
    const notes = [523.3, 659.3, 784.0, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.01, 0.24, 'triangle', 0.26, i * 0.11);
    });
  }

  public eliminate(): void {
    this.playTone(460, 120, 0.45, 'sawtooth', 0.22);
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const soundManager = new SoundManager();
