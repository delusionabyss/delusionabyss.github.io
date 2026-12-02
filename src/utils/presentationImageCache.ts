export interface CachedPresentationImages {
  slideUrls: Record<string, string>;
  thumbUrls: Record<string, string>;
  pinnedImages: HTMLImageElement[];
  createdObjectUrls: string[];
}

export function computeCachedImageDimensions(
  naturalWidth: number,
  naturalHeight: number,
  maxDimension: number
): { width: number; height: number; shouldResize: boolean } {
  if (
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0 ||
    maxDimension <= 0
  ) {
    return { width: Math.max(1, naturalWidth || 1), height: Math.max(1, naturalHeight || 1), shouldResize: false };
  }

  const longest = Math.max(naturalWidth, naturalHeight);
  if (longest <= maxDimension) {
    return { width: naturalWidth, height: naturalHeight, shouldResize: false };
  }

  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(naturalWidth * scale)),
    height: Math.max(1, Math.round(naturalHeight * scale)),
    shouldResize: true,
  };
}

function loadDecodedImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Ignore decode rejection if image already loaded
      }
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function canvasToObjectUrl(
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  mimeType: string
): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const outputMime = mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          resolve(URL.createObjectURL(blob));
        },
        outputMime,
        0.9
      );
    } catch {
      resolve(null);
    }
  });
}

/**
 * Pre-decodes and caches all presentation images in memory during loading:
 * - Generates lightweight 400px card thumbnails for Honorable Mentions so Slide 14
 *   uses ~4 MB of GPU textures instead of ~90 MB, while keeping full-res URLs for the lightbox.
 * - Pre-scales oversized slide photos to viewport resolution so sliding onto any
 *   slide never triggers an expensive main-thread PNG/JPEG decode or texture eviction.
 */
export async function buildCachedPresentationImages(
  slideSources: Array<{ src: string; mimeType: string }>,
  honorableSources: Array<{ src: string; mimeType: string }>,
  urlMap: Record<string, string>,
  viewportWidth: number,
  viewportHeight: number,
  signal?: AbortSignal
): Promise<CachedPresentationImages> {
  const slideUrls: Record<string, string> = {};
  const thumbUrls: Record<string, string> = {};
  const pinnedImages: HTMLImageElement[] = [];
  const createdObjectUrls: string[] = [];

  const maxSlideDim = Math.max(960, Math.min(1600, Math.round(Math.max(viewportWidth, viewportHeight))));
  const maxThumbDim = 400;

  // Deduplicate source lists
  const uniqueSlides = Array.from(
    new Map(slideSources.map((s) => [s.src, s])).values()
  );
  const uniqueHonorables = Array.from(
    new Map(honorableSources.map((s) => [s.src, s])).values()
  );

  // Process in small batches of 3 to avoid memory spikes on 4GB machines
  for (let i = 0; i < uniqueSlides.length; i += 3) {
    if (signal?.aborted) break;
    const batch = uniqueSlides.slice(i, i + 3);
    await Promise.all(
      batch.map(async (item) => {
        const resolved = urlMap[item.src] ?? item.src;
        const decoded = await loadDecodedImage(resolved);
        if (!decoded || signal?.aborted) {
          slideUrls[item.src] = resolved;
          return;
        }
        const target = computeCachedImageDimensions(
          decoded.naturalWidth,
          decoded.naturalHeight,
          maxSlideDim
        );
        if (target.shouldResize) {
          const resizedUrl = await canvasToObjectUrl(
            decoded,
            target.width,
            target.height,
            item.mimeType
          );
          if (resizedUrl && !signal?.aborted) {
            createdObjectUrls.push(resizedUrl);
            slideUrls[item.src] = resizedUrl;
            const pinnedScaled = await loadDecodedImage(resizedUrl);
            if (pinnedScaled) pinnedImages.push(pinnedScaled);
            return;
          }
        }
        slideUrls[item.src] = resolved;
        pinnedImages.push(decoded);
      })
    );
  }

  for (let i = 0; i < uniqueHonorables.length; i += 3) {
    if (signal?.aborted) break;
    const batch = uniqueHonorables.slice(i, i + 3);
    await Promise.all(
      batch.map(async (item) => {
        const resolved = urlMap[item.src] ?? item.src;
        const decoded = await loadDecodedImage(resolved);
        if (!decoded || signal?.aborted) {
          thumbUrls[item.src] = resolved;
          return;
        }
        const target = computeCachedImageDimensions(
          decoded.naturalWidth,
          decoded.naturalHeight,
          maxThumbDim
        );
        if (target.shouldResize) {
          const thumbUrl = await canvasToObjectUrl(
            decoded,
            target.width,
            target.height,
            item.mimeType
          );
          if (thumbUrl && !signal?.aborted) {
            createdObjectUrls.push(thumbUrl);
            thumbUrls[item.src] = thumbUrl;
            const pinnedThumb = await loadDecodedImage(thumbUrl);
            if (pinnedThumb) pinnedImages.push(pinnedThumb);
            return;
          }
        }
        thumbUrls[item.src] = resolved;
        pinnedImages.push(decoded);
      })
    );
  }

  return {
    slideUrls,
    thumbUrls,
    pinnedImages,
    createdObjectUrls,
  };
}
