import { PresentationSectionTheme } from './presentationLogic';
import { PRESENTATION_MUSIC_BY_THEME } from '../data/presentationContent';

interface SectionSynthProfile {
  waveformA: OscillatorType;
  waveformB: OscillatorType;
  chordsHz: number[][];
  stepMs: number;
  filterCutoff: number;
}

const SYNTH_PROFILES: Record<PresentationSectionTheme, SectionSynthProfile> = {
  green: {
    waveformA: 'sine',
    waveformB: 'triangle',
    // Warm D Dorian pads
    chordsHz: [
      [146.83, 220.0, 261.63],
      [164.81, 246.94, 293.66],
      [130.81, 196.0, 246.94],
    ],
    stepMs: 3600,
    filterCutoff: 620,
  },
  orange: {
    waveformA: 'triangle',
    waveformB: 'sine',
    // Gentle F Lydian Rhodes shimmer
    chordsHz: [
      [174.61, 261.63, 329.63],
      [196.0, 293.66, 392.0],
      [164.81, 246.94, 349.23],
    ],
    stepMs: 3200,
    filterCutoff: 780,
  },
  red: {
    waveformA: 'sawtooth',
    waveformB: 'sine',
    // Moody muted C# minor pads
    chordsHz: [
      [138.59, 207.65, 246.94],
      [123.47, 185.0, 246.94],
      [110.0, 164.81, 220.0],
    ],
    stepMs: 4000,
    filterCutoff: 410,
  },
  magenta: {
    waveformA: 'sine',
    waveformB: 'triangle',
    // Dreamy G#m9 nocturne
    chordsHz: [
      [155.56, 233.08, 293.66],
      [146.83, 220.0, 277.18],
      [130.81, 196.0, 261.63],
    ],
    stepMs: 3800,
    filterCutoff: 540,
  },
};

class PresentationMusicController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private oscNodes: OscillatorNode[] = [];
  private chordTimer: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private fadeTimer: number | null = null;
  private activeTheme: PresentationSectionTheme | null = null;
  private isPlaybackPending = false;
  private chordStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 600;
      this.filter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private clearFadeTimer(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private clearAudioElement(): void {
    this.clearFadeTimer();
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.removeAttribute('src');
        this.audioEl.load();
      } catch {
        // Ignore
      }
      this.audioEl = null;
    }
  }

  private clearSynthNodes(): void {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    for (const osc of this.oscNodes) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore
      }
    }
    this.oscNodes = [];
  }

  public stop(): void {
    this.activeTheme = null;
    this.isPlaybackPending = false;
    this.clearAudioElement();
    this.clearSynthNodes();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  public playTheme(
    theme: PresentationSectionTheme,
    resolvedUrls?: Record<string, string>
  ): void {
    if (this.activeTheme === theme) {
      if (this.isPlaybackPending && this.audioEl) {
        this.audioEl
          .play()
          .then(() => {
            this.isPlaybackPending = false;
          })
          .catch(() => {});
      }
      return;
    }

    this.stop();
    this.activeTheme = theme;

    const config = PRESENTATION_MUSIC_BY_THEME[theme];
    if (config.mp3Src) {
      const src = resolvedUrls?.[config.mp3Src] ?? config.mp3Src;
      const el = new Audio(src);
      el.loop = true;
      el.volume = 0;
      el.preload = 'auto';
      this.audioEl = el;
      this.isPlaybackPending = false;

      const startFade = () => {
        this.clearFadeTimer();
        const targetVol = config.volume;
        const steps = 12;
        let step = 0;
        this.fadeTimer = window.setInterval(() => {
          if (this.audioEl !== el) {
            this.clearFadeTimer();
            return;
          }
          step += 1;
          const progress = Math.min(1, step / steps);
          el.volume = targetVol * progress;
          if (progress >= 1) {
            this.clearFadeTimer();
          }
        }, 30);
      };

      el.play()
        .then(() => {
          if (this.audioEl === el) {
            this.isPlaybackPending = false;
            startFade();
          }
        })
        .catch(() => {
          if (this.audioEl === el) {
            this.isPlaybackPending = true;
            el.volume = config.volume;
          }
        });
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.filter) return;

    const profile = SYNTH_PROFILES[theme];
    this.chordStep = 0;

    const now = ctx.currentTime;
    this.filter.frequency.setTargetAtTime(profile.filterCutoff, now, 0.25);

    const initialChord = profile.chordsHz[0];
    this.oscNodes = initialChord.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? profile.waveformA : profile.waveformB;
      osc.frequency.setValueAtTime(freq, now);
      if (idx > 0) {
        osc.detune.setValueAtTime(idx === 1 ? -4 : 5, now);
      }
      osc.connect(this.filter!);
      osc.start(now);
      return osc;
    });

    // Very quiet ambient background level (~0.045 master gain) so text slides stay calm
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.0001, now);
    this.masterGain.gain.linearRampToValueAtTime(0.045, now + 0.55);

    this.chordTimer = window.setInterval(() => {
      if (!this.ctx || this.oscNodes.length === 0) return;
      this.chordStep = (this.chordStep + 1) % profile.chordsHz.length;
      const chord = profile.chordsHz[this.chordStep];
      const t = this.ctx.currentTime;
      this.oscNodes.forEach((osc, idx) => {
        const nextFreq = chord[idx % chord.length];
        osc.frequency.setTargetAtTime(nextFreq, t, 0.45);
      });
    }, profile.stepMs);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      const oldCtx = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.filter = null;
      oldCtx.close().catch(() => {});
    }
  }
}

export const presentationMusic = new PresentationMusicController();
