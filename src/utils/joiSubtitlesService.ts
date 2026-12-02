import {
  JOI_AUDIO_CONFIG,
  MicrophoneDeviceOption,
  TranslationLruCache,
  computeTimeDomainRms,
  encodePcm16Wav,
  mergeFloat32Chunks,
  normalizeMicrophoneDevices,
  sanitizeTranscriptSegment,
  updateNoiseFloor,
} from './joiSubtitlesLogic';

export interface SubtitleCaptionState {
  englishText: string;
  romanianText: string;
  isInterim: boolean;
  error: string | null;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export async function enumerateAvailableMicrophones(): Promise<MicrophoneDeviceOption[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return normalizeMicrophoneDevices([]);
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return normalizeMicrophoneDevices(devices);
  } catch {
    return normalizeMicrophoneDevices([]);
  }
}

/**
 * Prompts once for mic permission (if needed) to unlock hardware mic names, then
 * immediately stops the temporary stream so zero capture resources remain open.
 */
export async function requestMicrophonePermission(): Promise<{
  granted: boolean;
  devices: MicrophoneDeviceOption[];
  error: string | null;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      granted: false,
      devices: await enumerateAvailableMicrophones(),
      error: 'Microphone capture is unavailable in this browser.',
    };
  }

  let tempStream: MediaStream | null = null;
  try {
    tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return {
      granted: true,
      devices: await enumerateAvailableMicrophones(),
      error: null,
    };
  } catch (err) {
    return {
      granted: false,
      devices: await enumerateAvailableMicrophones(),
      error: err instanceof Error ? err.message : 'Microphone permission declined.',
    };
  } finally {
    if (tempStream) {
      for (const track of tempStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      }
      tempStream = null;
    }
  }
}

export async function translateEnglishToRomanian(
  text: string,
  signal?: AbortSignal
): Promise<{ englishText: string; romanianText: string }> {
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal,
  });

  const payload = (await res.json().catch(() => ({}))) as {
    englishText?: string;
    romanianText?: string;
    romanian?: string;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(payload.error || `Translation error (${res.status})`);
  }

  return {
    englishText: sanitizeTranscriptSegment(payload.englishText ?? text),
    romanianText: (payload.romanianText ?? payload.romanian ?? '').trim(),
  };
}

async function uploadWavSegmentForTranslation(
  wavBytes: Uint8Array,
  contextHint: string,
  signal?: AbortSignal
): Promise<{ englishText: string; romanianText: string }> {
  const headers: Record<string, string> = {
    'Content-Type': 'audio/wav',
  };
  if (contextHint) {
    headers['x-speech-context'] = contextHint;
  }

  const blob = new Blob([wavBytes.slice().buffer], { type: 'audio/wav' });
  const res = await fetch('/api/speech-translate', {
    method: 'POST',
    headers,
    body: blob,
    signal,
  });

  const payload = (await res.json().catch(() => ({}))) as {
    englishText?: string;
    romanianText?: string;
    transcript?: string;
    romanian?: string;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(payload.error || `Speech translation error (${res.status})`);
  }

  return {
    englishText: sanitizeTranscriptSegment(payload.englishText ?? payload.transcript ?? ''),
    romanianText: (payload.romanianText ?? payload.romanian ?? '').trim(),
  };
}

export interface LiveSubtitleSessionCallbacks {
  onCaption: (caption: SubtitleCaptionState) => void;
  onStatusChange: (listening: boolean) => void;
  onLevelChange?: (level: number) => void;
  onDevicesUpdated?: (devices: MicrophoneDeviceOption[]) => void;
}

/**
 * Exact JOI Subtitles 3.0 live captioning engine integrated natively in one tab:
 * 1. Web Audio PCM stream capture (createMediaStreamSource + createScriptProcessor(2048) -> ctx.destination)
 *    with adaptive noise floor VAD, 4-chunk pre-roll, 80Hz high-pass filter, 16kHz PCM16 WAV encoding,
 *    and fallback upload to /api/speech-translate whenever Web Speech doesn't emit first.
 * 2. Browser SpeechRecognition (`en-US`, interim + final) for instant responsiveness.
 * 3. Bounded 250-phrase translation LRU cache + deterministic 100% resource cleanup on stop().
 */
export class LiveSubtitleSession {
  private callbacks: LiveSubtitleSessionCallbacks;
  private lruCache = new TranslationLruCache(250);
  private isActive = false;
  private recognition: SpeechRecognitionInstance | null = null;
  private recognitionRestartTimer: number | null = null;
  private recognitionBlocked = false;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private activeAbortControllers = new Set<AbortController>();
  private lastEnglishText = '';
  private lastRomanianText = '';
  private speechContext = '';
  private lastSpeechApiAt = 0;
  private lastCompletedSeq = 0;
  private activeUploads = 0;

  constructor(callbacks: LiveSubtitleSessionCallbacks) {
    this.callbacks = callbacks;
  }

  public async start(selectedDeviceId: string): Promise<void> {
    this.stop();
    this.isActive = true;
    this.recognitionBlocked = false;
    this.callbacks.onStatusChange(true);
    this.callbacks.onLevelChange?.(0);

    // Unlock / create AudioContext synchronously inside user click gesture handler
    let createdAudioCtx: AudioContext | null = null;
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        : null;

    if (AudioCtx) {
      try {
        createdAudioCtx = new AudioCtx();
        this.audioCtx = createdAudioCtx;
        if (createdAudioCtx.state === 'suspended') {
          createdAudioCtx.resume().catch(() => {});
        }
      } catch {
        createdAudioCtx = null;
      }
    }

    let micStreamReady = false;

    // 1. Acquire selected microphone FIRST so permissions are resolved before starting SpeechRecognition
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const preferredConstraints: MediaTrackConstraints =
          selectedDeviceId && selectedDeviceId !== 'default'
            ? {
                deviceId: { ideal: selectedDeviceId },
                channelCount: 1,
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              }
            : {
                channelCount: 1,
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: preferredConstraints });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        }

        if (!this.isActive) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        this.stream = stream;
        micStreamReady = true;

        // Refresh hardware labels now that mic permission is unlocked
        void enumerateAvailableMicrophones().then((devices) => {
          if (this.isActive) {
            this.callbacks.onDevicesUpdated?.(devices);
          }
        });

        const ctx = createdAudioCtx ?? (AudioCtx ? new AudioCtx() : null);
        if (ctx) {
          this.audioCtx = ctx;
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => {});
          }

          const source = ctx.createMediaStreamSource(stream);
          const scriptNode = ctx.createScriptProcessor(
            JOI_AUDIO_CONFIG.scriptBufferSize,
            1,
            1
          );

          this.sourceNode = source;
          this.scriptNode = scriptNode;

          let preRollChunks: Float32Array[] = [];
          let speechChunks: Float32Array[] = [];
          let totalSpeechSamples = 0;
          let inSpeech = false;
          let lastSpeechAt = Date.now();
          let seqCounter = 0;
          let noiseFloor = 0.0008;
          let peakRmsInSegment = 0;
          let lastLevelEmitAt = 0;

          const flushWavSegment = async (
            samples: Float32Array,
            sampleRate: number,
            seq: number
          ) => {
            if (
              !this.isActive ||
              samples.length < sampleRate * JOI_AUDIO_CONFIG.minSpeechSeconds ||
              Date.now() - this.lastSpeechApiAt < 900 ||
              this.activeUploads >= JOI_AUDIO_CONFIG.maxConcurrentUploads
            ) {
              return;
            }

            this.activeUploads += 1;
            const wavBytes = encodePcm16Wav(samples, sampleRate, 16000);
            const controller = new AbortController();
            const timeoutId = window.setTimeout(() => controller.abort(), 12000);
            this.activeAbortControllers.add(controller);

            try {
              const result = await uploadWavSegmentForTranslation(
                wavBytes,
                this.speechContext,
                controller.signal
              );
              if (!this.isActive || controller.signal.aborted) return;

              if (
                result.englishText &&
                seq >= this.lastCompletedSeq &&
                Date.now() - this.lastSpeechApiAt >= 700
              ) {
                this.lastCompletedSeq = seq;
                if (result.romanianText) {
                  this.commitCaption(result.englishText, result.romanianText);
                } else {
                  void this.translateEnglishText(result.englishText);
                }
              }
            } catch (err) {
              if (!controller.signal.aborted && this.isActive) {
                this.callbacks.onCaption({
                  englishText: this.lastEnglishText,
                  romanianText: this.lastRomanianText,
                  isInterim: false,
                  error: err instanceof Error ? err.message : 'Live translation unavailable',
                });
              }
            } finally {
              window.clearTimeout(timeoutId);
              this.activeAbortControllers.delete(controller);
              this.activeUploads = Math.max(0, this.activeUploads - 1);
            }
          };

          scriptNode.onaudioprocess = (event) => {
            if (!this.isActive) return;
            if (ctx.state === 'suspended') {
              ctx.resume().catch(() => {});
            }

            // Guarantee strictly silent output while keeping the pull-graph active
            if (event.outputBuffer.numberOfChannels > 0) {
              event.outputBuffer.getChannelData(0).fill(0);
            }

            const input = event.inputBuffer.getChannelData(0);
            const rms = computeTimeDomainRms(input);
            const now = Date.now();

            if (now - lastLevelEmitAt >= 75) {
              lastLevelEmitAt = now;
              const visualLevel = Math.min(100, Math.round(Math.sqrt(rms) * 190));
              this.callbacks.onLevelChange?.(visualLevel);
            }

            const chunkCopy = new Float32Array(input.length);
            chunkCopy.set(input);

            const startThresh = Math.max(
              JOI_AUDIO_CONFIG.speechRmsThreshold,
              noiseFloor * 2.4
            );
            const keepThresh = Math.max(
              JOI_AUDIO_CONFIG.speechRmsThreshold * 0.75,
              noiseFloor * 1.65
            );

            if (inSpeech ? rms > keepThresh : rms > startThresh) {
              if (inSpeech) {
                if (rms > peakRmsInSegment) peakRmsInSegment = rms;
              } else {
                inSpeech = true;
                peakRmsInSegment = rms;
                for (const pre of preRollChunks) {
                  speechChunks.push(pre);
                  totalSpeechSamples += pre.length;
                }
                preRollChunks = [];
              }
              lastSpeechAt = now;
            } else if (!inSpeech) {
              noiseFloor = updateNoiseFloor(noiseFloor, rms);
            }

            if (inSpeech) {
              speechChunks.push(chunkCopy);
              totalSpeechSamples += chunkCopy.length;

              const speechSeconds = totalSpeechSamples / ctx.sampleRate;
              const silenceMs = now - lastSpeechAt;
              const pauseReached =
                speechSeconds >= JOI_AUDIO_CONFIG.minSpeechSeconds &&
                silenceMs >= JOI_AUDIO_CONFIG.pauseSilenceMs;
              const softDipSplit =
                speechSeconds >= JOI_AUDIO_CONFIG.softDipSplitSeconds &&
                rms < Math.max(0.001, noiseFloor * 1.85);
              const maxLenReached =
                speechSeconds >= JOI_AUDIO_CONFIG.maxContinuousSpeechSeconds;

              if (pauseReached || softDipSplit || maxLenReached) {
                const voiced = peakRmsInSegment > Math.max(0.0011, noiseFloor * 2.1);
                const merged = mergeFloat32Chunks(speechChunks, totalSpeechSamples);
                speechChunks = [];
                totalSpeechSamples = 0;
                inSpeech = false;
                peakRmsInSegment = 0;

                if (voiced) {
                  seqCounter += 1;
                  void flushWavSegment(merged, ctx.sampleRate, seqCounter);
                }
              }
            } else {
              preRollChunks.push(chunkCopy);
              if (preRollChunks.length > JOI_AUDIO_CONFIG.preRollMaxChunks) {
                preRollChunks.shift();
              }
            }
          };

          // Connect direct to destination (matching JOI Subtitles 3.0) with zeroed outputBuffer so Chromium never optimizes away onaudioprocess
          source.connect(scriptNode);
          scriptNode.connect(ctx.destination);
        }
      } catch (err) {
        if (!this.isActive) return;
        const msg = err instanceof Error ? err.message : 'Could not open selected microphone.';
        const isPermError =
          err instanceof DOMException &&
          (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
        if (isPermError) {
          this.callbacks.onCaption({
            englishText: this.lastEnglishText,
            romanianText: this.lastRomanianText,
            isInterim: false,
            error: 'Microphone permission denied. Allow microphone access in browser settings.',
          });
          this.stop();
          return;
        }
        // If no Web Speech API exists either, report error cleanly and stop
        if (!getSpeechRecognitionCtor()) {
          this.callbacks.onCaption({
            englishText: this.lastEnglishText,
            romanianText: this.lastRomanianText,
            isInterim: false,
            error: msg,
          });
          this.stop();
          return;
        }
      }
    }

    if (!this.isActive) return;

    // 2. Start Web Speech Recognition concurrently after mic permission is settled
    const RecognitionCtor = getSpeechRecognitionCtor();
    if (RecognitionCtor && !this.recognitionBlocked) {
      try {
        const rec = new RecognitionCtor();
        rec.lang = 'en-US';
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = (event) => {
          if (!this.isActive) return;
          let interim = '';
          let finalSegment = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const transcript = res[0]?.transcript ?? '';
            if (res.isFinal) {
              finalSegment += ' ' + transcript;
            } else {
              interim += ' ' + transcript;
            }
          }

          const cleanInterim = sanitizeTranscriptSegment(interim);
          if (cleanInterim) {
            this.lastEnglishText = cleanInterim;
            this.callbacks.onCaption({
              englishText: cleanInterim,
              romanianText: this.lastRomanianText,
              isInterim: true,
              error: null,
            });
          }

          const cleanFinal = sanitizeTranscriptSegment(finalSegment);
          if (cleanFinal) {
            this.lastSpeechApiAt = Date.now();
            void this.translateEnglishText(cleanFinal);
          }
        };

        rec.onerror = (ev) => {
          const code = ev?.error ?? '';
          if (
            code === 'not-allowed' ||
            code === 'service-not-allowed' ||
            code === 'audio-capture'
          ) {
            // Stop restarting Web Speech on hard failure; rely on Web Audio PCM WAV capture
            this.recognitionBlocked = true;
          }
        };

        rec.onend = () => {
          if (this.isActive && this.recognition === rec && !this.recognitionBlocked) {
            if (this.recognitionRestartTimer !== null) {
              window.clearTimeout(this.recognitionRestartTimer);
            }
            this.recognitionRestartTimer = window.setTimeout(() => {
              this.recognitionRestartTimer = null;
              if (this.isActive && this.recognition === rec && !this.recognitionBlocked) {
                try {
                  rec.start();
                } catch {
                  // Ignore rapid restart race
                }
              }
            }, 140);
          }
        };

        this.recognition = rec;
        rec.start();
      } catch {
        this.recognition = null;
        if (!micStreamReady) {
          this.callbacks.onCaption({
            englishText: this.lastEnglishText,
            romanianText: this.lastRomanianText,
            isInterim: false,
            error: 'Could not start speech recognition or microphone capture.',
          });
          this.stop();
        }
      }
    }
  }

  private commitCaption(englishText: string, romanianText: string): void {
    this.lruCache.set(englishText, romanianText);
    this.speechContext = englishText.slice(-140);
    this.lastEnglishText = englishText;
    this.lastRomanianText = romanianText;
    this.callbacks.onCaption({
      englishText,
      romanianText,
      isInterim: false,
      error: null,
    });
  }

  private async translateEnglishText(englishText: string): Promise<void> {
    if (!this.isActive) return;

    const cached = this.lruCache.get(englishText);
    if (cached !== undefined) {
      this.commitCaption(englishText, cached);
      return;
    }

    this.lastEnglishText = englishText;
    this.callbacks.onCaption({
      englishText,
      romanianText: this.lastRomanianText,
      isInterim: true,
      error: null,
    });

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);
    this.activeAbortControllers.add(controller);

    try {
      const translated = await translateEnglishToRomanian(englishText, controller.signal);
      if (!this.isActive || controller.signal.aborted) return;
      if (translated.romanianText) {
        this.commitCaption(translated.englishText || englishText, translated.romanianText);
      }
    } catch (err) {
      if (!this.isActive) return;
      if (controller.signal.aborted) {
        this.callbacks.onCaption({
          englishText,
          romanianText: this.lastRomanianText,
          isInterim: false,
          error: 'Translation request timed out. Please try again.',
        });
        return;
      }
      this.callbacks.onCaption({
        englishText,
        romanianText: this.lastRomanianText,
        isInterim: false,
        error: err instanceof Error ? err.message : 'Translation failed',
      });
    } finally {
      window.clearTimeout(timeoutId);
      this.activeAbortControllers.delete(controller);
    }
  }

  public stop(): void {
    const wasActive = this.isActive;
    this.isActive = false;
    this.lastCompletedSeq = 0;
    this.activeUploads = 0;

    if (this.recognitionRestartTimer !== null) {
      window.clearTimeout(this.recognitionRestartTimer);
      this.recognitionRestartTimer = null;
    }

    for (const controller of this.activeAbortControllers) {
      controller.abort();
    }
    this.activeAbortControllers.clear();

    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        try {
          rec.abort();
        } catch {
          // Ignore
        }
      }
    }

    if (this.scriptNode) {
      try {
        this.scriptNode.onaudioprocess = null;
        this.scriptNode.disconnect();
      } catch {
        // Ignore
      }
      this.scriptNode = null;
    }

    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore
      }
      this.sourceNode = null;
    }

    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      ctx.close().catch(() => {});
    }

    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      }
      this.stream = null;
    }

    this.callbacks.onLevelChange?.(0);
    if (wasActive) {
      this.callbacks.onStatusChange(false);
    }
  }

  public dispose(): void {
    this.stop();
    this.lruCache.clear();
    this.speechContext = '';
    this.lastEnglishText = '';
    this.lastRomanianText = '';
  }
}
