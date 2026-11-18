/**
 * Converts standard SubRip (.srt) subtitle text (or already-valid WebVTT) into
 * browser-native WebVTT (.vtt) format so HTML5 <video><track> elements can render it.
 */
export function convertSrtToVtt(rawContent: string): string {
  const normalized = rawContent
    .replace(/^\uFEFF/, '') // Strip UTF-8 BOM if present
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  if (!normalized) {
    return 'WEBVTT\n\n';
  }

  // Already WebVTT
  if (/^WEBVTT(?:\s|$)/.test(normalized)) {
    return `${normalized}\n`;
  }

  const blocks = normalized.split(/\n{2,}/);
  const vttBlocks: string[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l, idx) => !(idx === 0 && /^\d+$/.test(l.trim())));

    if (lines.length === 0) continue;

    // Normalize SRT comma decimal timestamps (00:01:23,456 --> 00:01:26,789)
    // and MM:SS,mmm timestamps (01:23,456) to WebVTT dot format.
    const timingLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingLineIdx === -1) continue;

    const formattedTiming = lines[timingLineIdx].replace(
      /(\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}/g,
      (ts) => {
        const dotTs = ts.replace(',', '.');
        // Pad single-hour or missing hour segment cleanly to HH:MM:SS.mmm
        const parts = dotTs.split(':');
        if (parts.length === 2) {
          return `00:${parts[0].padStart(2, '0')}:${parts[1]}`;
        }
        return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:${parts[2]}`;
      }
    );

    const payloadLines = lines.slice(timingLineIdx + 1).map((line) =>
      // Strip ASS/SSA inline override tags like {\an8} while preserving WebVTT/basic <i><b><u>
      line.replace(/\{\\[^}]+\}/g, '')
    );

    if (payloadLines.length === 0) continue;
    vttBlocks.push([formattedTiming, ...payloadLines].join('\n'));
  }

  return `WEBVTT\n\n${vttBlocks.join('\n\n')}\n`;
}

/**
 * Fetches a subtitle file (.srt or .vtt) and resolves to a browser-playable WebVTT URL.
 * Returns an Object URL that should be revoked with URL.revokeObjectURL when unmounted.
 */
export async function loadSubtitleTrackUrl(
  src: string,
  signal?: AbortSignal
): Promise<{ url: string; revoke: boolean } | null> {
  try {
    const response = await fetch(src, { signal });
    if (!response.ok) return null;
    const raw = await response.text();
    const vttText = convertSrtToVtt(raw);
    const blob = new Blob([vttText], { type: 'text/vtt' });
    return { url: URL.createObjectURL(blob), revoke: true };
  } catch {
    return null;
  }
}
