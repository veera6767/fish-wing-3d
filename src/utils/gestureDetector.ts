import { GestureState, LandmarkPoint, GestureDetectionResult } from '../types/gesture';

export async function loadMediaPipeHands(): Promise<void> {
  if (typeof (window as unknown as { Hands?: unknown }).Hands !== 'undefined') {
    return;
  }

  const loadScript = (src: string): Promise<void> =>
    new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if ((existing as HTMLScriptElement).dataset.loaded === 'true') {
          resolve();
        } else {
          existing.addEventListener('load', () => resolve());
          existing.addEventListener('error', (e) => reject(e));
        }
        return;
      }

      const script = document.createElement('script');
      script.src = src;
      script.crossOrigin = 'anonymous';
      script.async = true;
      script.onload = () => {
        script.dataset.loaded = 'true';
        resolve();
      };
      script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
      document.head.appendChild(script);
    });

  await Promise.all([
    loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js'),
    loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js'),
  ]);
}

function dist(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.5);
}

export function dist2D(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function getPalmCentroid(landmarks: LandmarkPoint[]): LandmarkPoint {
  const indices = [0, 5, 9, 13, 17];
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (const idx of indices) {
    sumX += landmarks[idx].x;
    sumY += landmarks[idx].y;
    sumZ += landmarks[idx].z;
  }
  return { x: sumX / 5, y: sumY / 5, z: sumZ / 5 };
}

export function classifyHandGesture(
  landmarks: LandmarkPoint[] | null | undefined,
  prevWristX: number | null,
  prevHandSize: number | null,
  baselineHandSize: number
): GestureDetectionResult {
  if (!landmarks || landmarks.length < 21) {
    return {
      state: 'NO HAND',
      extendedCount: 0,
      isIndexExtended: false,
      isMiddleExtended: false,
      isRingExtended: false,
      isPinkyExtended: false,
      isThumbExtended: false,
      wristX: 0.5,
      wristDeltaX: 0,
      apparentHandSize: baselineHandSize,
      sizeDelta: 0,
    };
  }

  const palmCentroid = getPalmCentroid(landmarks);
  const isThumbExtended = dist(landmarks[4], palmCentroid) > dist(landmarks[3], palmCentroid);
  const isIndexExtended = dist(landmarks[8], palmCentroid) > dist(landmarks[6], palmCentroid);
  const isMiddleExtended = dist(landmarks[12], palmCentroid) > dist(landmarks[10], palmCentroid);
  const isRingExtended = dist(landmarks[16], palmCentroid) > dist(landmarks[14], palmCentroid);
  const isPinkyExtended = dist(landmarks[20], palmCentroid) > dist(landmarks[18], palmCentroid);

  const extendedCount = [
    isThumbExtended,
    isIndexExtended,
    isMiddleExtended,
    isRingExtended,
    isPinkyExtended,
  ].filter(Boolean).length;

  const mirroredWristX = 1.0 - landmarks[0].x;
  const wristDeltaX = prevWristX !== null ? mirroredWristX - prevWristX : 0;
  const apparentHandSize = dist2D(landmarks[0], landmarks[9]);
  const sizeDelta = prevHandSize !== null ? apparentHandSize - prevHandSize : 0;

  let state: GestureState = 'OTHER';
  if (extendedCount === 0 || (!isIndexExtended && !isMiddleExtended && !isRingExtended && !isPinkyExtended)) {
    state = 'FIST';
  } else if (extendedCount >= 4) {
    state = 'OPEN HAND';
  }

  return {
    state,
    extendedCount,
    isIndexExtended,
    isMiddleExtended,
    isRingExtended,
    isPinkyExtended,
    isThumbExtended,
    wristX: mirroredWristX,
    wristDeltaX,
    apparentHandSize,
    sizeDelta,
    landmarks,
  };
}

export function sampleFrameBrightness(ctx: CanvasRenderingContext2D, width = 320, height = 240): number {
  try {
    const data = ctx.getImageData(0, 0, width, height).data;
    let sumLuma = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 64) {
      sumLuma += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      count++;
    }
    return count > 0 ? sumLuma / count : 128;
  } catch {
    return 128;
  }
}
