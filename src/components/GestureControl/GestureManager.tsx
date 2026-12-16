import React, { useEffect, useRef, useState } from 'react';
import { GestureState, LandmarkPoint, GestureCameraInput } from '../../types/gesture';
import {
  loadMediaPipeHands,
  classifyHandGesture,
  sampleFrameBrightness,
} from '../../utils/gestureDetector';
import { WebcamPreviewHUD } from './WebcamPreviewHUD';
import { GestureLegendModal } from './GestureLegendModal';

interface GestureManagerProps {
  isActive: boolean;
  onDeactivate: () => void;
  onWingCommand: (open: boolean) => void;
  gestureInputRef: React.MutableRefObject<GestureCameraInput | null>;
  onError: (msg: string) => void;
}

export const GestureManager: React.FC<GestureManagerProps> = ({
  isActive,
  onDeactivate,
  onWingCommand,
  gestureInputRef,
  onError,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handsRef = useRef<any>(null);

  const [showLegend, setShowLegend] = useState(false);
  const [currentGestureState, setCurrentGestureState] = useState<GestureState>('NO HAND');
  const [extendedCount, setExtendedCount] = useState(0);
  const [landmarks, setLandmarks] = useState<LandmarkPoint[] | undefined>(undefined);
  const [holdProgress, setHoldProgress] = useState(0);
  const [lowLightDetected, setLowLightDetected] = useState(false);

  const prevWristXRef = useRef<number | null>(null);
  const prevHandSizeRef = useRef<number | null>(null);
  const smoothedRotateRef = useRef(0);
  const smoothedZoomRef = useRef(0);

  const fistStartRef = useRef<number | null>(null);
  const palmStartRef = useRef<number | null>(null);
  const fistArmedRef = useRef(true);
  const palmArmedRef = useRef(true);

  const onDeactivateRef = useRef(onDeactivate);
  const onWingCommandRef = useRef(onWingCommand);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onDeactivateRef.current = onDeactivate;
    onWingCommandRef.current = onWingCommand;
    onErrorRef.current = onError;
  }, [onDeactivate, onWingCommand, onError]);

  useEffect(() => {
    if (!isActive) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      try {
        handsRef.current?.close();
      } catch {
        // ignore
      }
      handsRef.current = null;
      if (gestureInputRef.current) {
        gestureInputRef.current.active = false;
        gestureInputRef.current.rotateDeltaX = 0;
        gestureInputRef.current.zoomDelta = 0;
      }
      setCurrentGestureState('NO HAND');
      setLandmarks(undefined);
      return;
    }

    let mounted = true;
    let rafId = 0;

    const setup = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Webcam media API not supported in this browser.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
          audio: false,
        });

        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        await loadMediaPipeHands();
        if (!mounted) return;

        const HandsClass = (window as unknown as { Hands?: any }).Hands;
        if (!HandsClass) throw new Error('MediaPipe Hands library failed to load.');

        const hands = new HandsClass({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        });
        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 0,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        handsRef.current = hands;

        const offscreen = document.createElement('canvas');
        offscreen.width = 320;
        offscreen.height = 240;
        const ctx = offscreen.getContext('2d', { willReadFrequently: true });

        hands.onResults((results: any) => {
          if (!mounted) return;
          const raw: LandmarkPoint[] | undefined = results.multiHandLandmarks?.[0];

          if (raw && raw.length >= 21) {
            setLandmarks(raw);
            const res = classifyHandGesture(raw, prevWristXRef.current, prevHandSizeRef.current, 0.18);
            prevWristXRef.current = res.wristX;
            prevHandSizeRef.current = res.apparentHandSize;
            setExtendedCount(res.extendedCount);
            setCurrentGestureState(res.state);

            const now = performance.now();

            if (res.state === 'FIST') {
              palmStartRef.current = null;
              palmArmedRef.current = true;
              if (fistArmedRef.current) {
                if (fistStartRef.current === null) fistStartRef.current = now;
                const elapsed = now - fistStartRef.current;
                setHoldProgress(Math.min(1, elapsed / 300));
                if (elapsed >= 300) {
                  onWingCommandRef.current(false);
                  fistArmedRef.current = false;
                  setHoldProgress(1);
                }
              }
            } else if (res.state === 'OPEN HAND') {
              fistStartRef.current = null;
              fistArmedRef.current = true;

              const isMoving = Math.abs(res.wristDeltaX) > 0.008;
              if (isMoving) {
                palmStartRef.current = null;
                setHoldProgress(0);
              } else if (palmArmedRef.current) {
                if (palmStartRef.current === null) palmStartRef.current = now;
                const elapsed = now - palmStartRef.current;
                setHoldProgress(Math.min(1, elapsed / 300));
                if (elapsed >= 300) {
                  onWingCommandRef.current(true);
                  palmArmedRef.current = false;
                  setHoldProgress(1);
                }
              }
            } else {
              fistStartRef.current = null;
              palmStartRef.current = null;
              setHoldProgress(0);
            }

            if (res.state === 'OPEN HAND') {
              // Dead zone + low-pass smoothing to prevent jitter
              const deadRot = Math.abs(res.wristDeltaX) > 0.004 ? res.wristDeltaX : 0;
              const targetRot = THREEClamp(deadRot * 4.2, -0.15, 0.15);
              const normSize = res.sizeDelta / 0.18;
              const deadZoom = Math.abs(normSize) > 0.008 ? normSize : 0;
              const targetZoom = THREEClamp(-deadZoom * 1.8, -0.12, 0.12);
              smoothedRotateRef.current += (targetRot - smoothedRotateRef.current) * 0.2;
              smoothedZoomRef.current += (targetZoom - smoothedZoomRef.current) * 0.2;
              if (gestureInputRef.current) {
                gestureInputRef.current.active = true;
                gestureInputRef.current.rotateDeltaX = smoothedRotateRef.current;
                gestureInputRef.current.zoomDelta = smoothedZoomRef.current;
              }
            } else {
              smoothedRotateRef.current *= 0.5;
              smoothedZoomRef.current *= 0.5;
              if (gestureInputRef.current) {
                gestureInputRef.current.rotateDeltaX = smoothedRotateRef.current;
                gestureInputRef.current.zoomDelta = smoothedZoomRef.current;
              }
            }
          } else {
            setLandmarks(undefined);
            setCurrentGestureState('NO HAND');
            prevWristXRef.current = null;
            prevHandSizeRef.current = null;
            fistStartRef.current = null;
            palmStartRef.current = null;
            fistArmedRef.current = true;
            palmArmedRef.current = true;
            setHoldProgress(0);
            if (gestureInputRef.current) {
              gestureInputRef.current.active = false;
              gestureInputRef.current.rotateDeltaX = 0;
              gestureInputRef.current.zoomDelta = 0;
            }
          }
        });

        let busy = false;
        let frame = 0;
        const tick = async () => {
          if (!mounted || document.hidden || !videoRef.current || !handsRef.current) {
            rafId = 0;
            return;
          }
          if (videoRef.current.readyState >= 2 && !busy && ctx) {
            busy = true;
            try {
              ctx.drawImage(videoRef.current, 0, 0, 320, 240);
              frame++;
              if (frame % 45 === 0) {
                setLowLightDetected(sampleFrameBrightness(ctx, 320, 240) < 38);
              }
              await handsRef.current.send({ image: offscreen });
            } catch {
              // drop busy frame
            } finally {
              busy = false;
            }
          }
          if (mounted && !document.hidden) {
            rafId = requestAnimationFrame(tick);
          }
        };

        const onVis = () => {
          if (document.hidden) {
            if (rafId) {
              cancelAnimationFrame(rafId);
              rafId = 0;
            }
            if (gestureInputRef.current) {
              gestureInputRef.current.active = false;
              gestureInputRef.current.rotateDeltaX = 0;
              gestureInputRef.current.zoomDelta = 0;
            }
          } else if (mounted && !rafId) {
            rafId = requestAnimationFrame(tick);
          }
        };
        document.addEventListener('visibilitychange', onVis);

        if (!document.hidden) {
          rafId = requestAnimationFrame(tick);
        }
        setShowLegend(true);

        return () => {
          document.removeEventListener('visibilitychange', onVis);
        };
      } catch (err: any) {
        onErrorRef.current(
          err?.name === 'NotAllowedError'
            ? 'Webcam permission denied.'
            : err?.message || 'Could not start webcam gesture control.'
        );
        onDeactivateRef.current();
      }
    };

    let cleanupVis: (() => void) | undefined;
    setup().then((fn) => {
      if (typeof fn === 'function') cleanupVis = fn;
    });

    return () => {
      mounted = false;
      cleanupVis?.();
      if (rafId) cancelAnimationFrame(rafId);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      try {
        handsRef.current?.close();
      } catch {
        // ignore
      }
      handsRef.current = null;
    };
  }, [isActive, gestureInputRef]);

  if (!isActive) return null;

  return (
    <>
      <WebcamPreviewHUD
        videoRef={videoRef}
        gestureState={currentGestureState}
        extendedCount={extendedCount}
        holdProgress={holdProgress}
        landmarks={landmarks}
        lowLightDetected={lowLightDetected}
        onOpenLegend={() => setShowLegend(true)}
        onClose={onDeactivate}
      />
      <GestureLegendModal isOpen={showLegend} onClose={() => setShowLegend(false)} />
    </>
  );
};

function THREEClamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
