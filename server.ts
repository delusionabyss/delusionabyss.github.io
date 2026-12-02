import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_TEXT_LENGTH = 2000;
const MAX_AUDIO_BASE64_LENGTH = 6 * 1024 * 1024;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const TRANSLATION_SYSTEM_INSTRUCTION =
  'You are JOI Subtitles, a real-time English-to-Romanian simultaneous presentation translator. ' +
  'Translate the provided English spoken phrase into concise, natural, idiomatic Romanian with proper Romanian diacritics (ă, â, î, ș, ț). ' +
  'Output ONLY the Romanian translation text with no quotes, brackets, notes, or explanations. ' +
  'Preserve the original tone and meaning accurately.';

function formatUpstreamError(err: unknown, fallback: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : fallback;
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: 'Server Gemini API key is not configured.' };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini quota reached. Try again shortly or switch to a billed key in Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API key permission denied. Check Settings > Secrets.',
    };
  }
  return { status: 502, message: raw || fallback };
}

function isRetryableModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : '';
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('404') ||
    msg.includes('NOT_FOUND')
  );
}

async function translateEnglishText(ai: GoogleGenAI, englishText: string): Promise<string> {
  const trimmed = englishText.trim();
  if (!trimmed) return '';

  const modelConfigs = [
    { model: 'gemini-3.1-flash-lite', config: { systemInstruction: TRANSLATION_SYSTEM_INSTRUCTION } },
    {
      model: 'gemini-4-hydrogen',
      config: {
        systemInstruction: TRANSLATION_SYSTEM_INSTRUCTION,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    },
  ];

  let lastErr: unknown;
  for (const entry of modelConfigs) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: entry.model,
          contents: trimmed,
          config: entry.config,
        });
        return (response.text ?? '').trim();
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : '';
        if (attempt === 0 && (msg.includes('503') || msg.includes('UNAVAILABLE'))) {
          await new Promise((r) => setTimeout(r, 300));
          continue;
        }
        if (isRetryableModelError(err)) {
          break;
        }
        throw err;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Translation failed.');
}

function cleanTranscriptionOutput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const stripped = trimmed
    .replace(/\[(?:silence|music|noise|inaudible|applause|laughter|blank_audio)\]/gi, '')
    .replace(/\((?:silence|music|noise|inaudible|no speech)\)/gi, '')
    .trim();
  if (!stripped || /^(?:silence|no speech|none|n\/a|\.+)$/i.test(stripped)) {
    return '';
  }
  return stripped;
}

async function transcribeAndTranslateAudio(
  ai: GoogleGenAI,
  mimeType: string,
  audioBase64: string,
  speechContext: string
): Promise<{ englishText: string; romanianText: string }> {
  const prompt = speechContext
    ? `Context: "${speechContext}". Output JSON:`
    : 'Output JSON:';

  const schema = {
    type: Type.OBJECT,
    properties: {
      englishText: { type: Type.STRING },
      romanianText: { type: Type.STRING },
    },
    required: ['englishText', 'romanianText'],
  };

  const parts = [
    {
      inlineData: {
        mimeType,
        data: audioBase64,
      },
    },
    { text: prompt },
  ];

  const audioSystemInstruction =
    'Analyze the attached audio clip. If and ONLY if clearly audible spoken English words exist in the audio, ' +
    'put the verbatim English words in "englishText" and a natural Romanian translation with diacritics (ă, â, î, ș, ț) in "romanianText". ' +
    'If the audio contains silence, tones, hum, clicks, background music, breathing, or unintelligible sound, return {"englishText":"","romanianText":""}. ' +
    'Never transcribe instructions or invent placeholder text.';

  const modelConfigs = [
    {
      model: 'gemini-3.1-flash-lite',
      config: {
        systemInstruction: audioSystemInstruction,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    },
    {
      model: 'gemini-4-hydrogen',
      config: {
        systemInstruction: audioSystemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    },
  ];

  let lastErr: unknown;
  for (const entry of modelConfigs) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai.models.generateContent({
          model: entry.model,
          contents: { parts },
          config: entry.config,
        });
        const rawJson = (res.text ?? '{}').trim();
        const parsed = JSON.parse(rawJson) as {
          englishText?: string;
          romanianText?: string;
        };
        const englishText = cleanTranscriptionOutput(parsed.englishText ?? '');
        const lower = englishText.toLowerCase();
        if (
          !englishText ||
          lower.includes('transcribe') ||
          lower.includes('microphone clip') ||
          lower.includes('output json') ||
          lower.includes('attached audio') ||
          lower.includes('spoken english')
        ) {
          return { englishText: '', romanianText: '' };
        }
        const romanianText = (parsed.romanianText ?? '').trim();
        return { englishText, romanianText };
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : '';
        if (attempt === 0 && (msg.includes('503') || msg.includes('UNAVAILABLE'))) {
          await new Promise((r) => setTimeout(r, 300));
          continue;
        }
        if (isRetryableModelError(err)) {
          break;
        }
        throw err;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Speech translation failed.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '7mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/translate', async (req: Request, res: Response) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
      const text = rawText.trim();
      if (!text) {
        res.status(400).json({ error: 'Missing English text to translate.' });
        return;
      }
      if (text.length > MAX_TEXT_LENGTH) {
        res.status(400).json({ error: 'Utterance exceeds maximum supported length.' });
        return;
      }

      const ai = getGeminiClient();
      const romanianText = await translateEnglishText(ai, text);
      res.json({ englishText: text, romanianText, romanian: romanianText });
    } catch (err) {
      const formatted = formatUpstreamError(err, 'Translation failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post(
    '/api/speech-translate',
    express.raw({ type: 'audio/*', limit: '6mb' }),
    async (req: Request, res: Response) => {
      try {
        let audioBase64 = '';
        let mimeType = 'audio/wav';

        if (Buffer.isBuffer(req.body) && req.body.length > 0) {
          audioBase64 = req.body.toString('base64');
          mimeType = (req.headers['content-type'] || 'audio/wav').split(';')[0].trim().toLowerCase();
        } else {
          audioBase64 =
            typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
          mimeType =
            typeof req.body?.mimeType === 'string'
              ? req.body.mimeType.split(';')[0].trim().toLowerCase()
              : 'audio/wav';
        }

        if (!audioBase64) {
          res.status(400).json({ error: 'Missing audio payload.' });
          return;
        }
        if (audioBase64.length > MAX_AUDIO_BASE64_LENGTH) {
          res.status(413).json({ error: 'Audio segment too large.' });
          return;
        }
        if (!/^audio\/[a-z0-9.+-]+$/i.test(mimeType)) {
          res.status(400).json({ error: 'Unsupported audio MIME type.' });
          return;
        }

        const speechContext =
          typeof req.headers['x-speech-context'] === 'string'
            ? req.headers['x-speech-context'].trim().slice(0, 160)
            : '';

        const ai = getGeminiClient();
        const { englishText, romanianText } = await transcribeAndTranslateAudio(
          ai,
          mimeType,
          audioBase64,
          speechContext
        );

        res.json({
          englishText,
          romanianText,
          transcript: englishText,
          romanian: romanianText,
        });
      } catch (err) {
        const formatted = formatUpstreamError(err, 'Speech translation failed.');
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
