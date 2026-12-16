import React from 'react';
import {
  Box,
  Play,
  Pause,
  RotateCcw,
  Layers,
  Eye,
  Focus,
  ZoomIn,
  ZoomOut,
  Maximize,
  Minimize,
  Hand,
  AlertTriangle,
  X,
  RefreshCw,
} from 'lucide-react';
import { CameraPreset, DesignId } from '../types';
import { PROJECT_SUMMARY } from '../data/wingData';

interface ControlBarProps {
  designId: DesignId;
  onSelectDesign: (id: DesignId) => void;
  servoAngle: number;
  onServoAngleChange: (deg: number) => void;
  onOpenWings: () => void;
  onCloseWings: () => void;
  isAutoCycling: boolean;
  onToggleAutoCycle: () => void;
  isExploded: boolean;
  explodeProgress: number;
  onToggleExplode: () => void;
  onExplodeProgressChange: (val: number) => void;
  seeThrough: boolean;
  onToggleSeeThrough: () => void;
  wireframe: boolean;
  onToggleWireframe: () => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  onResetCamera: () => void;
  onSelectPreset: (preset: CameraPreset) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isGestureControlActive: boolean;
  onToggleGestureControl: () => void;
  gestureError: string | null;
  onDismissGestureError: () => void;
}

export const ControlBar: React.FC<ControlBarProps> = ({
  designId,
  onSelectDesign,
  servoAngle,
  onServoAngleChange,
  onOpenWings,
  onCloseWings,
  isAutoCycling,
  onToggleAutoCycle,
  isExploded,
  explodeProgress,
  onToggleExplode,
  onExplodeProgressChange,
  seeThrough,
  onToggleSeeThrough,
  wireframe,
  onToggleWireframe,
  autoRotate,
  onToggleAutoRotate,
  onResetCamera,
  onSelectPreset,
  onZoomIn,
  onZoomOut,
  isFullscreen,
  onToggleFullscreen,
  isGestureControlActive,
  onToggleGestureControl,
  gestureError,
  onDismissGestureError,
}) => {
  const sweepDeg = Math.round(90 - servoAngle);
  const phiRad = ((90 - servoAngle) * Math.PI) / 180;
  const spanMm = Math.round(2 * (PROJECT_SUMMARY.servoOffsetYMm + PROJECT_SUMMARY.wingRadiusMm * Math.cos(phiRad)));

  return (
    <div className="pointer-events-auto flex flex-col gap-2 p-2.5 md:p-3 bg-[#05070d]/85 backdrop-blur-xl border border-cyan-500/25 rounded-xl shadow-[0_0_25px_rgba(0,229,255,0.06),0_15px_30px_rgba(0,0,0,0.85)] relative">
      <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-tl-sm" />
      <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-tr-sm" />
      <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-bl-sm" />
      <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-br-sm" />

      {/* Top Row: Wing Servo Controls & Exploded View */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/55 border border-cyan-500/20 font-tech text-xs">
          <span className="text-[10px] text-cyan-400 uppercase tracking-wider">Wing Servo</span>
          <input
            aria-label="Servo angle"
            type="range"
            min="0"
            max="90"
            step="1"
            value={Math.round(servoAngle)}
            onChange={(e) => onServoAngleChange(Number(e.target.value))}
            className="hud-slider w-24 sm:w-32 cursor-pointer"
          />
          <span className="text-[#00E5FF] font-bold w-8 text-right">{Math.round(servoAngle)}°</span>
          <span className="hidden sm:inline text-slate-400 text-[11px]">
            Sweep {sweepDeg}° • Span {spanMm} mm
          </span>

          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={onOpenWings}
              className="px-2 py-1 rounded bg-cyan-950/50 hover:bg-cyan-500 hover:text-black border border-cyan-500/40 text-cyan-200 text-[11px] font-bold cursor-pointer transition-colors"
            >
              Open (90°)
            </button>
            <button
              type="button"
              onClick={onCloseWings}
              className="px-2 py-1 rounded bg-black/50 hover:bg-cyan-950/60 border border-cyan-500/30 text-slate-200 text-[11px] font-bold cursor-pointer transition-colors"
            >
              Close (0°)
            </button>
            <button
              type="button"
              onClick={onToggleAutoCycle}
              className={`px-2 py-1 rounded border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                isAutoCycling
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                  : 'bg-black/50 hover:bg-cyan-950/50 border-cyan-500/30 text-slate-300'
              }`}
            >
              <RefreshCw className={`w-3 h-3 ${isAutoCycling ? 'animate-spin' : ''}`} />
              <span>Auto-cycle</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleExplode}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-orbitron text-xs font-bold tracking-wider transition-all cursor-pointer ${
              isExploded
                ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-black shadow-[0_0_18px_rgba(0,229,255,0.6)] border border-cyan-200'
                : 'bg-cyan-950/35 hover:bg-cyan-900/45 text-cyan-200 border border-cyan-500/35'
            }`}
          >
            <Box className={`w-3.5 h-3.5 ${isExploded ? 'text-black' : 'text-[#00E5FF]'}`} />
            <span>{isExploded ? 'COLLAPSE' : 'EXPLODED VIEW'}</span>
          </button>

          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-black/55 border border-cyan-500/20 text-xs font-tech">
            <span className="text-[10px] text-cyan-400/80 uppercase">Explode</span>
            <input
              aria-label="Exploded view separation"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={explodeProgress}
              onChange={(e) => onExplodeProgressChange(parseFloat(e.target.value))}
              className="hud-slider w-20 sm:w-28 cursor-pointer"
            />
            <span className="text-[#00E5FF] font-bold w-8 text-right">{Math.round(explodeProgress * 100)}%</span>
          </div>
        </div>
      </div>

      {/* Middle Row: Two-button Segmented Design Switch + Camera Presets + View Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2 font-tech text-xs">
        {/* Segmented Design Switcher */}
        <div
          role="group"
          aria-label="Fuselage design switcher"
          title="Switch fuselage design (Hotkey: D)"
          className="inline-flex rounded-lg p-0.5 bg-black/70 border border-cyan-500/30 w-full sm:w-auto"
        >
          <button
            type="button"
            onClick={() => onSelectDesign('wind-tunnel')}
            className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
              designId === 'wind-tunnel'
                ? 'bg-[#00E5FF] text-black shadow-[0_0_12px_rgba(0,229,255,0.45)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Wind-tunnel fuselage
          </button>
          <button
            type="button"
            onClick={() => onSelectDesign('original')}
            className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
              designId === 'original'
                ? 'bg-[#00E5FF] text-black shadow-[0_0_12px_rgba(0,229,255,0.45)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Original box fuselage
          </button>
        </div>

        {/* Camera Presets */}
        <div className="flex items-center gap-1 overflow-x-auto py-0.5">
          <span className="text-[10px] uppercase text-cyan-400/60 px-1 hidden xl:inline">Camera:</span>
          <button
            type="button"
            onClick={() => onSelectPreset('fit')}
            title="Auto-Fit Bounding Box (Hotkey: 0)"
            className="px-2 py-1 rounded bg-black/45 hover:bg-cyan-950/40 text-slate-200 hover:text-[#00E5FF] border border-cyan-500/20 flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Focus className="w-3 h-3 text-[#00E5FF]" />
            <span>Fit (0)</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset('top')}
            title="Top View (Hotkey: 1)"
            className="px-2 py-1 rounded bg-black/45 hover:bg-cyan-950/40 text-slate-300 hover:text-[#00E5FF] border border-cyan-500/20 cursor-pointer shrink-0"
          >
            Top (1)
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset('side')}
            title="Side View (Hotkey: 2)"
            className="px-2 py-1 rounded bg-black/45 hover:bg-cyan-950/40 text-slate-300 hover:text-[#00E5FF] border border-cyan-500/20 cursor-pointer shrink-0"
          >
            Side (2)
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset('front')}
            title="Front View (Hotkey: 3)"
            className="px-2 py-1 rounded bg-black/45 hover:bg-cyan-950/40 text-slate-300 hover:text-[#00E5FF] border border-cyan-500/20 cursor-pointer shrink-0"
          >
            Front (3)
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset('servo-bay')}
            title="Servo Bay Close-up (Hotkey: 4)"
            className="px-2 py-1 rounded bg-black/45 hover:bg-cyan-950/40 text-slate-300 hover:text-[#00E5FF] border border-cyan-500/20 cursor-pointer shrink-0"
          >
            Servo Bay (4)
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset('wing-hub')}
            title={designId === 'original' ? 'Wing Hub on Servo Shaft (Hotkey: 5)' : 'Wing Hub & Link Close-up (Hotkey: 5)'}
            className="px-2 py-1 rounded bg-black/45 hover:bg-cyan-950/40 text-slate-300 hover:text-[#00E5FF] border border-cyan-500/20 cursor-pointer shrink-0"
          >
            Wing Hub (5)
          </button>

          <div className="flex items-center gap-1 border-l border-cyan-500/20 pl-1.5 ml-0.5 shrink-0">
            <button
              type="button"
              onClick={onZoomIn}
              title="Zoom In (+)"
              className="p-1.5 rounded bg-black/45 hover:bg-cyan-950/40 text-cyan-300 border border-cyan-500/20 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onZoomOut}
              title="Zoom Out (-)"
              className="p-1.5 rounded bg-black/45 hover:bg-cyan-950/40 text-cyan-300 border border-cyan-500/20 cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* View Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSeeThrough}
            title="See-through fuselage (Hotkey: S)"
            className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
              seeThrough
                ? 'bg-cyan-500/25 border-cyan-400 text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.35)]'
                : 'bg-black/45 border-cyan-500/20 text-slate-300 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>See-Through</span>
          </button>

          <button
            type="button"
            onClick={onToggleWireframe}
            title="Wireframe CAD mesh (Hotkey: W)"
            className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
              wireframe
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-black/45 border-cyan-500/20 text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Wireframe</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoRotate}
            title="Auto-rotate view (Hotkey: A)"
            className={`px-2 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
              autoRotate
                ? 'bg-cyan-500/25 border-cyan-400 text-[#00E5FF]'
                : 'bg-black/45 border-cyan-500/20 text-slate-400 hover:text-white'
            }`}
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Spin</span>
          </button>

          <div className="relative flex items-center">
            <button
              type="button"
              onClick={onToggleGestureControl}
              title="Enable optional webcam hand-gesture control"
              className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                isGestureControlActive
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.45)]'
                  : 'bg-black/45 border-cyan-500/20 text-slate-300 hover:text-white'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Gesture</span>
            </button>

            {gestureError && (
              <div className="absolute -top-10 right-0 whitespace-nowrap px-3 py-1 rounded-lg bg-red-950/95 border border-red-500/60 text-[10px] text-red-200 flex items-center gap-1.5 z-50">
                <AlertTriangle className="w-3 h-3 text-red-400" />
                <span>{gestureError}</span>
                <button type="button" onClick={onDismissGestureError} className="ml-1 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onResetCamera}
            title="Reset Camera (Hotkey: R)"
            className="px-2 py-1.5 rounded-lg bg-black/45 border border-cyan-500/20 text-slate-300 hover:text-[#00E5FF] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Toggle Fullscreen (Hotkey: F, Esc exits)"
            className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
              isFullscreen
                ? 'bg-cyan-500/25 border-cyan-300 text-[#00E5FF]'
                : 'bg-black/45 border-cyan-500/20 text-slate-300 hover:text-[#00E5FF]'
            }`}
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline font-bold">{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
