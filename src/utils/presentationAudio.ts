import {
  MAX_EFFECTIVE_AUDIO_GAIN,
  MUSIC_FADE_IN_DURATION_MS,
  PresentationSectionTheme,
  clampPresentationVolume,
  computeEffectiveAudioVolume,
  computeFadeInMultiplier,
} from './presentationLogic';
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
    chordsHz: [
      [138.59, 207.65, 246.94],
      [123.47, 185.0, 246.94],
      [110.0, 164.81, 220.0],
    ],
    stepMs: 4000,
    filterCutoff: 410,
  },
  ivory: {
    waveformA: 'sine',
    waveformB: 'sine',
    chordsHz: [
      [174.61, 261.63, 329.63],
      [196.0, 293.66, 392.0],
      [146.83, 220.0, 329.63],
    ],
    stepMs: 4200,
    filterCutoff: 460,
  },
  magenta: {
    waveformA: 'sine',
    waveformB: 'triangle',
    chordsHz: [
      [155.56, 233.08, 293.66],
      [146.83, 220.0, 277.18],
      [130.81, 196.0, 261.63],
    ],
    stepMs: 3800,
    filterCutoff: 540,
  },
};

interface PreloadedTrackEntry {
  src: string;
  el: HTMLAudioElement;
  source: MediaElementAudioSourceNode | null;
  gain: GainNode | null;
}

class PresentationMusicController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private activeEntry: PreloadedTrackEntry | null = null;
  private preloadedTracks = new Map<PresentationSectionTheme, PreloadedTrackEntry>();
  private oscNodes: OscillatorNode[] = [];
  private chordTimer: number | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private fadeRafId: number | null = null;
  private fadeProgress = 0;
  private lastAppliedVolume = -1;
  private activeTheme: PresentationSectionTheme | null = null;
  private isPlaybackPending = false;
  private chordStep = 0;
  private masterVolume = 1;
  private currentTrackVolume = 1;

  public getOrCreateSharedContext(): AudioContext | null {
    return this.ensureContext();
  }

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

  public unlock(): void {
    // Only resume an existing context if already initialized; native <audio> unlocks via play()
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private clearFadeTimer(): void {
    if (this.fadeRafId !== null) {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
  }

  private ensureEntryBoostPipeline(entry: PreloadedTrackEntry): void {
    if (entry.gain && entry.source) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const gain = ctx.createGain();
      gain.gain.value = entry.el.volume;
      const source = ctx.createMediaElementSource(entry.el);
      source.connect(gain);
      gain.connect(ctx.destination);
      entry.source = source;
      entry.gain = gain;
    } catch {
      entry.source = null;
      entry.gain = null;
    }
  }

  private applyElementGain(effectiveLinear: number, immediate = false): void {
    const entry = this.activeEntry;
    const el = this.audioEl;
    if (!el || !entry) return;

    const clamped = Math.max(0, Math.min(MAX_EFFECTIVE_AUDIO_GAIN, effectiveLinear));

    // Only attach Web Audio MediaElementSourceNode when user explicitly boosts volume above 100%,
    // keeping native hardware audio playback (zero software resampling / slowdown) at <= 100%.
    if (!entry.gain && this.masterVolume > 1.001 && clamped > 1.001) {
      this.ensureEntryBoostPipeline(entry);
    }

    if (entry.gain && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      el.volume = 1;
      const now = this.ctx.currentTime;
      if (immediate) {
        entry.gain.gain.cancelScheduledValues(now);
        entry.gain.gain.setValueAtTime(clamped, now);
      } else {
        entry.gain.gain.setTargetAtTime(clamped, now, 0.02);
      }
      this.lastAppliedVolume = clamped;
      return;
    }

    const nativeVol = Math.min(1, clamped);
    if (immediate || Math.abs(nativeVol - this.lastAppliedVolume) >= 0.004) {
      el.volume = nativeVol;
      this.lastAppliedVolume = nativeVol;
    }
  }

  private beginFadeIn(el: HTMLAudioElement): void {
    this.clearFadeTimer();
    this.fadeProgress = 0;
    this.lastAppliedVolume = -1;
    this.applyElementGain(0, true);
    const startMs = performance.now();
    let lastStepMs = startMs;

    const step = (now: number) => {
      if (this.audioEl !== el) {
        this.fadeRafId = null;
        return;
      }
      if (now - lastStepMs >= 33 || now - startMs >= MUSIC_FADE_IN_DURATION_MS) {
        lastStepMs = now;
        const elapsed = now - startMs;
        this.fadeProgress = computeFadeInMultiplier(elapsed, MUSIC_FADE_IN_DURATION_MS);
        const target =
          computeEffectiveAudioVolume(this.currentTrackVolume, this.masterVolume) *
          this.fadeProgress;
        this.applyElementGain(target, this.fadeProgress >= 1);
        if (this.fadeProgress >= 1) {
          this.fadeRafId = null;
          return;
        }
      }
      this.fadeRafId = window.requestAnimationFrame(step);
    };

    this.fadeRafId = window.requestAnimationFrame(step);
  }

  private getOrCreateTrackEntry(
    theme: PresentationSectionTheme,
    src: string
  ): PreloadedTrackEntry {
    const existing = this.preloadedTracks.get(theme);
    if (existing && existing.src === src) {
      return existing;
    }

    if (existing) {
      this.destroyTrackEntry(existing);
      this.preloadedTracks.delete(theme);
    }

    const el = new Audio(src);
    el.loop = true;
    el.volume = 0;
    el.preload = 'metadata';

    const entry: PreloadedTrackEntry = { src, el, source: null, gain: null };
    this.preloadedTracks.set(theme, entry);
    return entry;
  }

  private destroyTrackEntry(entry: PreloadedTrackEntry): void {
    if (entry.source) {
      try {
        entry.source.disconnect();
      } catch {
        // Ignore
      }
    }
    if (entry.gain) {
      try {
        entry.gain.disconnect();
      } catch {
        // Ignore
      }
    }
    try {
      entry.el.pause();
      entry.el.removeAttribute('src');
      entry.el.load();
    } catch {
      // Ignore
    }
  }

  private pauseActiveAudioElement(): void {
    this.clearFadeTimer();
    this.fadeProgress = 0;
    this.lastAppliedVolume = -1;
    if (this.activeEntry?.gain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.activeEntry.gain.gain.cancelScheduledValues(now);
        this.activeEntry.gain.gain.setValueAtTime(0, now);
      } catch {
        // Ignore
      }
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.audioEl.volume = 0;
      } catch {
        // Ignore
      }
      this.audioEl = null;
    }
    this.activeEntry = null;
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

  /**
   * Registers in-memory Blob URLs for every section MP3 without spawning 5
   * simultaneous Web Audio / software decoder pipelines on low-RAM CPUs.
   */
  public async warmThemes(resolvedUrls: Record<string, string>): Promise<void> {
    if (typeof window === 'undefined') return;
    const entries = (Object.entries(PRESENTATION_MUSIC_BY_THEME) as Array<
      [PresentationSectionTheme, (typeof PRESENTATION_MUSIC_BY_THEME)[PresentationSectionTheme]]
    >).filter(([, cfg]) => Boolean(cfg.mp3Src));

    await Promise.all(
      entries.map(([theme, cfg]) => {
        const rawSrc = cfg.mp3Src!;
        const resolved = resolvedUrls[rawSrc] ?? rawSrc;
        const entry = this.getOrCreateTrackEntry(theme, resolved);
        const el = entry.el;
        if (el.readyState >= 1) {
          return Promise.resolve();
        }
        return new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            el.removeEventListener('loadedmetadata', finish);
            el.removeEventListener('canplay', finish);
            el.removeEventListener('error', finish);
            window.clearTimeout(timer);
            resolve();
          };
          const timer = window.setTimeout(finish, 1200);
          el.addEventListener('loadedmetadata', finish, { once: true });
          el.addEventListener('canplay', finish, { once: true });
          el.addEventListener('error', finish, { once: true });
        });
      })
    );
  }

  public setMasterVolume(volume: number): void {
    this.masterVolume = clampPresentationVolume(volume);
    if (this.audioEl) {
      const target =
        computeEffectiveAudioVolume(this.currentTrackVolume, this.masterVolume) *
        this.fadeProgress;
      this.applyElementGain(target, true);
    }
    if (this.ctx && this.masterGain && this.oscNodes.length > 0) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.045 * this.masterVolume, now, 0.04);
    }
  }

  public stop(): void {
    this.activeTheme = null;
    this.isPlaybackPending = false;
    this.pauseActiveAudioElement();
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
        const pendingEl = this.audioEl;
        pendingEl
          .play()
          .then(() => {
            if (this.audioEl === pendingEl) {
              this.isPlaybackPending = false;
              this.beginFadeIn(pendingEl);
            }
          })
          .catch(() => {});
      }
      return;
    }

    this.stop();
    this.activeTheme = theme;

    const config = PRESENTATION_MUSIC_BY_THEME[theme];
    this.currentTrackVolume = config.volume;

    if (config.mp3Src) {
      const src = resolvedUrls?.[config.mp3Src] ?? config.mp3Src;
      const entry = this.getOrCreateTrackEntry(theme, src);
      const el = entry.el;
      try {
        el.currentTime = 0;
      } catch {
        // Ignore seek before metadata
      }
      this.activeEntry = entry;
      this.audioEl = el;
      this.isPlaybackPending = false;
      this.fadeProgress = 0;
      this.lastAppliedVolume = -1;
      this.applyElementGain(0, true);

      el.play()
        .then(() => {
          if (this.audioEl === el) {
            this.isPlaybackPending = false;
            this.beginFadeIn(el);
          }
        })
        .catch(() => {
          if (this.audioEl === el) {
            this.isPlaybackPending = true;
            this.fadeProgress = 0;
            this.applyElementGain(0, true);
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

    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.0001, now);
    this.masterGain.gain.linearRampToValueAtTime(
      0.045 * this.masterVolume,
      now + MUSIC_FADE_IN_DURATION_MS / 1000
    );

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
    for (const entry of this.preloadedTracks.values()) {
      this.destroyTrackEntry(entry);
    }
    this.preloadedTracks.clear();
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
