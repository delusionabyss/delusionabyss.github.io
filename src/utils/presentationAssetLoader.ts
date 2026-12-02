import {
  DEFAULT_RANGE_CHUNK_BYTES,
  computeLoadProgressPercent,
  parseContentRangeHeader,
} from './presentationLogic';
import { convertSrtToVtt } from './subtitleConverter';

export interface PresentationAssetDescriptor {
  key: string;
  url: string;
  mimeType: string;
  isSubtitle?: boolean;
}

export interface PresentationAssetProgress {
  progressPercent: number;
  completedCount: number;
  totalCount: number;
  loadedBytes: number;
  totalBytes: number;
  isReady: boolean;
}

const SLICE_TIMEOUT_MS = 35000;
const MAX_SLICE_RETRIES = 2;

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  outerSignal: AbortSignal,
  timeoutMs = SLICE_TIMEOUT_MS
): Promise<Response> {
  const timeoutController = new AbortController();
  const timer = window.setTimeout(() => timeoutController.abort(), timeoutMs);

  const onOuterAbort = () => timeoutController.abort();
  outerSignal.addEventListener('abort', onOuterAbort, { once: true });

  try {
    return await fetch(url, {
      ...init,
      signal: timeoutController.signal,
    });
  } finally {
    window.clearTimeout(timer);
    outerSignal.removeEventListener('abort', onOuterAbort);
  }
}

async function readStreamWithProgress(
  response: Response,
  signal: AbortSignal,
  onDeltaBytes: (delta: number) => void
): Promise<Uint8Array<ArrayBuffer>[]> {
  if (!response.body) {
    const buf = new Uint8Array(await response.arrayBuffer());
    onDeltaBytes(buf.byteLength);
    return [buf];
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];

  try {
    while (true) {
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        const copy = new Uint8Array(value.byteLength);
        copy.set(value);
        chunks.push(copy);
        onDeltaBytes(value.byteLength);
      }
    }
    return chunks;
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore
    }
  }
}

async function probeHeadContentLength(
  url: string,
  signal: AbortSignal
): Promise<number> {
  try {
    const res = await fetchWithTimeout(url, { method: 'HEAD' }, signal, 8000);
    if (!res.ok) return 0;
    const len = Number(res.headers.get('Content-Length') ?? '0');
    return Number.isFinite(len) && len > 0 ? len : 0;
  } catch {
    return 0;
  }
}

async function fetchRangeSliceWithRetry(
  url: string,
  start: number,
  end: number,
  signal: AbortSignal
): Promise<Response> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= MAX_SLICE_RETRIES; attempt++) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      const response = await fetchWithTimeout(
        url,
        {
          headers: {
            Range: `bytes=${start}-${end}`,
          },
        },
        signal
      );
      if (!response.ok && response.status !== 206) {
        throw new Error(`HTTP ${response.status} loading ${url}`);
      }
      return response;
    } catch (err) {
      lastError = err;
      if (signal.aborted) throw err;
      if (attempt < MAX_SLICE_RETRIES) {
        await new Promise((r) => window.setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Failed loading chunk ${start}-${end} of ${url}`);
}

async function loadSingleAssetIntoBlobUrl(
  item: PresentationAssetDescriptor,
  signal: AbortSignal,
  onBytesLoaded: (loadedForItem: number, totalForItem: number) => void
): Promise<string> {
  if (item.isSubtitle) {
    const response = await fetchWithTimeout(item.url, {}, signal);
    if (!response.ok) {
      throw new Error(`Failed to load subtitle ${item.url} (${response.status})`);
    }
    const rawText = await response.text();
    const vttText = convertSrtToVtt(rawText);
    const vttBlob = new Blob([vttText], { type: 'text/vtt' });
    onBytesLoaded(vttBlob.size, vttBlob.size);
    return URL.createObjectURL(vttBlob);
  }

  const chunkParts: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  let knownTotal = 0;

  // Request first 6 MiB slice via HTTP Range so files > 32 MiB (like 9_eeaa2442.mp4)
  // never exceed reverse-proxy single-response size limits on Cloud Run.
  const firstEnd = DEFAULT_RANGE_CHUNK_BYTES - 1;
  const firstRes = await fetchRangeSliceWithRetry(item.url, 0, firstEnd, signal);

  if (firstRes.status === 206) {
    const parsedRange = parseContentRangeHeader(firstRes.headers.get('Content-Range'));
    if (parsedRange) {
      knownTotal = parsedRange.total;
      onBytesLoaded(0, knownTotal);
    }
    const firstChunks = await readStreamWithProgress(firstRes, signal, (delta) => {
      loaded += delta;
      onBytesLoaded(loaded, Math.max(knownTotal, loaded));
    });
    chunkParts.push(...firstChunks);

    if (knownTotal === 0) {
      // Fallback if 206 omitted Content-Range total
      const blob = new Blob(chunkParts, { type: item.mimeType });
      chunkParts.length = 0;
      return URL.createObjectURL(blob);
    }

    // Sequentially fetch remaining 6 MiB slices cleanly
    while (loaded < knownTotal) {
      const nextStart = loaded;
      const nextEnd = Math.min(knownTotal - 1, nextStart + DEFAULT_RANGE_CHUNK_BYTES - 1);
      const sliceRes = await fetchRangeSliceWithRetry(item.url, nextStart, nextEnd, signal);

      if (sliceRes.status !== 206) {
        // Server returned full 200 on subsequent request; read fresh full copy and break
        loaded = 0;
        chunkParts.length = 0;
        const fullChunks = await readStreamWithProgress(sliceRes, signal, (delta) => {
          loaded += delta;
          onBytesLoaded(loaded, Math.max(knownTotal, loaded));
        });
        chunkParts.push(...fullChunks);
        break;
      }

      const sliceChunks = await readStreamWithProgress(sliceRes, signal, (delta) => {
        loaded += delta;
        onBytesLoaded(loaded, Math.max(knownTotal, loaded));
      });
      chunkParts.push(...sliceChunks);
    }
  } else {
    // Server ignored Range header and sent 200 OK full body
    const headerLen = Number(firstRes.headers.get('Content-Length') ?? '0');
    if (Number.isFinite(headerLen) && headerLen > 0) {
      knownTotal = headerLen;
    }
    const fullChunks = await readStreamWithProgress(firstRes, signal, (delta) => {
      loaded += delta;
      onBytesLoaded(loaded, Math.max(knownTotal, loaded));
    });
    chunkParts.push(...fullChunks);
  }

  const finalBlob = new Blob(chunkParts, { type: item.mimeType });
  chunkParts.length = 0;
  onBytesLoaded(finalBlob.size, finalBlob.size);
  return URL.createObjectURL(finalBlob);
}

/**
 * Probes total asset sizes upfront and downloads every presentation asset into
 * in-memory Blob Object URLs using 6 MiB HTTP Range chunks (with automatic retries
 * and full cleanup on abort).
 */
export async function preloadPresentationAssets(
  manifest: PresentationAssetDescriptor[],
  signal: AbortSignal,
  onProgress: (progress: PresentationAssetProgress) => void
): Promise<{ urlMap: Record<string, string>; createdUrls: string[] }> {
  const perAssetLoaded = new Array<number>(manifest.length).fill(0);
  const perAssetTotal = new Array<number>(manifest.length).fill(0);
  let completedCount = 0;

  const emitProgress = () => {
    if (signal.aborted) return;
    const loadedBytes = perAssetLoaded.reduce((sum, n) => sum + n, 0);
    const totalBytes = perAssetTotal.reduce((sum, n) => sum + n, 0);
    onProgress({
      progressPercent: computeLoadProgressPercent(
        loadedBytes,
        totalBytes,
        completedCount,
        manifest.length
      ),
      completedCount,
      totalCount: manifest.length,
      loadedBytes,
      totalBytes,
      isReady: completedCount >= manifest.length,
    });
  };

  // Fast HEAD probe so total MB (e.g. ~101.4 MB) is accurate immediately before streaming starts
  await Promise.all(
    manifest.map(async (item, idx) => {
      const probed = await probeHeadContentLength(item.url, signal);
      if (probed > 0) {
        perAssetTotal[idx] = probed;
      }
    })
  );
  emitProgress();

  const urlMap: Record<string, string> = {};
  const createdUrls: string[] = [];

  try {
    // Load up to 4 assets concurrently with 6 MiB Range slices so images, audio, and video load swiftly
    let cursor = 0;
    const workerCount = Math.min(4, manifest.length);

    const runWorker = async () => {
      while (cursor < manifest.length) {
        const index = cursor++;
        const item = manifest[index];
        const blobUrl = await loadSingleAssetIntoBlobUrl(
          item,
          signal,
          (loadedForItem, totalForItem) => {
            perAssetLoaded[index] = loadedForItem;
            if (totalForItem > perAssetTotal[index]) {
              perAssetTotal[index] = totalForItem;
            }
            emitProgress();
          }
        );
        urlMap[item.key] = blobUrl;
        createdUrls.push(blobUrl);
        completedCount += 1;
        emitProgress();
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    return { urlMap, createdUrls };
  } catch (err) {
    for (const url of createdUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore
      }
    }
    throw err;
  }
}
