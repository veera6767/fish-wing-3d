import React, { useRef, useEffect } from 'react';
import { LandmarkPoint, GestureState } from '../../types/gesture';
import { Camera, HelpCircle, X, AlertTriangle } from 'lucide-react';

interface WebcamPreviewHUDProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  gestureState: GestureState;
  extendedCount: number;
  holdProgress: number;
  landmarks?: LandmarkPoint[];
  lowLightDetected?: boolean;
  onOpenLegend: () => void;
  onClose: () => void;
}

export const WebcamPreviewHUD: React.FC<WebcamPreviewHUDProps> = ({
  videoRef,
  gestureState,
  extendedCount,
  holdProgress,
  landmarks,
  lowLightDetected = false,
  onOpenLegend,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (landmarks && landmarks.length >= 21) {
      const w = canvas.width;
      const h = canvas.height;
      const connections = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [0, 9], [9, 10], [10, 11], [11, 12],
        [0, 13], [13, 14], [14, 15], [15, 16],
        [0, 17], [17, 18], [18, 19], [19, 20],
        [5, 9], [9, 13], [13, 17],
      ];

      ctx.lineWidth = 2;
      ctx.strokeStyle =
        gestureState === 'OPEN HAND'
          ? 'rgba(0, 229, 255, 0.75)'
          : gestureState === 'FIST'
          ? 'rgba(255, 140, 0, 0.85)'
          : 'rgba(148, 163, 184, 0.5)';

      ctx.beginPath();
      for (const [s, e] of connections) {
        ctx.moveTo((1.0 - landmarks[s].x) * w, landmarks[s].y * h);
        ctx.lineTo((1.0 - landmarks[e].x) * w, landmarks[e].y * h);
      }
      ctx.stroke();

      for (let i = 0; i < landmarks.length; i++) {
        const pt = landmarks[i];
        ctx.beginPath();
        const isTip = [4, 8, 12, 16, 20].includes(i);
        ctx.arc((1.0 - pt.x) * w, pt.y * h, isTip ? 3.5 : 2, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#00E5FF' : '#FFFFFF';
        ctx.fill();
      }
    }
  }, [landmarks, gestureState]);

  const badge =
    gestureState === 'OPEN HAND'
      ? { label: 'Open Palm (Move=Orbit / Hold=Open)', cls: 'text-cyan-300 border-cyan-400/40 bg-cyan-950/40' }
      : gestureState === 'FIST'
      ? { label: holdProgress >= 1 ? 'Wings Closed (0°)' : 'Fist Held (Close)', cls: 'text-amber-300 border-amber-400/40 bg-amber-950/40' }
      : gestureState === 'OTHER'
      ? { label: `Tracking (${extendedCount} fingers)`, cls: 'text-slate-300 border-slate-500/30 bg-slate-900/40' }
      : { label: 'No Hand Detected', cls: 'text-slate-400 border-slate-600/30 bg-black/40' };

  return (
    <div className="fixed bottom-28 right-4 z-40 w-48 bg-[#05070d]/90 backdrop-blur-xl border border-cyan-500/30 rounded-xl shadow-[0_0_30px_rgba(0,229,255,0.12)] overflow-hidden font-tech select-none">
      <div className="px-2.5 py-1.5 bg-black/60 border-b border-cyan-500/20 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-cyan-300">
          <Camera className="w-3 h-3 text-[#00E5FF]" />
          <span>Hand HUD</span>
        </div>
        <div className="flex items-center gap-1 text-slate-400">
          <button type="button" onClick={onOpenLegend} title="Gesture Guide" className="p-1 hover:text-cyan-300 cursor-pointer">
            <HelpCircle className="w-3 h-3" />
          </button>
          <button type="button" onClick={onClose} title="Close Gesture Control" className="p-1 hover:text-red-400 cursor-pointer">
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="relative w-full aspect-[4/3] bg-black/80 overflow-hidden">
        <video ref={videoRef} playsInline muted autoPlay className="w-full h-full object-cover scale-x-[-1]" />
        <canvas ref={canvasRef} width={160} height={120} className="absolute inset-0 w-full h-full pointer-events-none" />
        {holdProgress > 0 && holdProgress < 1 && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/60">
            <div
              className={`h-full ${gestureState === 'FIST' ? 'bg-amber-400' : 'bg-[#00E5FF]'}`}
              style={{ width: `${Math.min(100, Math.round(holdProgress * 100))}%` }}
            />
          </div>
        )}
      </div>

      <div className="p-2 bg-black/70 space-y-1">
        <div className={`px-2 py-1 rounded text-[10px] font-bold border truncate ${badge.cls}`}>{badge.label}</div>
        {lowLightDetected && (
          <div className="flex items-center gap-1 text-[9px] text-amber-300 px-1">
            <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">Low lighting detected</span>
          </div>
        )}
      </div>
    </div>
  );
};
