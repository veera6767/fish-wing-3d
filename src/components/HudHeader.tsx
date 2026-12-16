import React from 'react';
import { Wind, Package, Download, Feather, GitCompare } from 'lucide-react';
import { DESIGN_CONFIGS, PROJECT_SUMMARY } from '../data/wingData';
import { DesignId } from '../types';

export type EngineeringModalTab = 'wind-tunnel' | 'comparison' | 'bom' | 'downloads';

interface HudHeaderProps {
  designId: DesignId;
  servoAngle: number;
  isExploded: boolean;
  selectedPartName?: string | null;
  onOpenModal: (tab: EngineeringModalTab) => void;
}

export const HudHeader: React.FC<HudHeaderProps> = ({
  designId,
  servoAngle,
  isExploded,
  selectedPartName,
  onOpenModal,
}) => {
  const cfg = DESIGN_CONFIGS[designId];
  const sweepDeg = Math.round(90 - servoAngle);
  const phiRad = ((90 - servoAngle) * Math.PI) / 180;
  const spanMm = Math.round(2 * (PROJECT_SUMMARY.servoOffsetYMm + PROJECT_SUMMARY.wingRadiusMm * Math.cos(phiRad)));

  return (
    <header className="pointer-events-auto flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 p-3 md:p-3.5 bg-[#05070d]/85 backdrop-blur-xl border border-cyan-500/25 rounded-xl shadow-[0_0_25px_rgba(0,229,255,0.06),0_15px_30px_rgba(0,0,0,0.85)] relative">
      <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-tl-sm" />
      <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-tr-sm" />
      <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-bl-sm" />
      <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-br-sm" />

      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-cyan-950/40 border border-cyan-400/40 flex items-center justify-center text-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.3)] shrink-0">
          <Feather className="w-5 h-5 drop-shadow-[0_0_6px_rgba(0,229,255,0.8)]" />
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-orbitron font-extrabold text-base md:text-xl tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-white to-cyan-400 glow-cyan-text uppercase">
              {PROJECT_SUMMARY.title}
            </span>
            <span className="text-[10px] font-tech px-2 py-0.5 rounded bg-amber-950/50 border border-amber-400/40 text-amber-300 uppercase">
              Design Stage • Estimates
            </span>
          </div>
          <p className="text-xs text-slate-400 font-sans tracking-wide">
            {cfg.fuselageTitle} • {PROJECT_SUMMARY.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 text-xs font-tech">
        <div className="px-2.5 py-1 rounded-lg bg-black/50 border border-cyan-500/15 flex flex-col shrink-0">
          <span className="text-[10px] text-slate-400 uppercase">Servo</span>
          <span className="font-bold text-[#00E5FF]">{Math.round(servoAngle)}°</span>
        </div>
        <div className="px-2.5 py-1 rounded-lg bg-black/50 border border-cyan-500/15 flex flex-col shrink-0">
          <span className="text-[10px] text-slate-400 uppercase">Sweep φ</span>
          <span className="font-bold text-slate-100">{sweepDeg}°</span>
        </div>
        <div className="px-2.5 py-1 rounded-lg bg-black/50 border border-cyan-500/15 flex flex-col shrink-0">
          <span className="text-[10px] text-slate-400 uppercase">Span</span>
          <span className="font-bold text-[#00E5FF]">{spanMm} mm</span>
        </div>
        <div className="px-2.5 py-1 rounded-lg bg-black/50 border border-cyan-500/15 hidden sm:flex flex-col shrink-0">
          <span className="text-[10px] text-slate-400 uppercase">Fuselage</span>
          <span className="font-bold text-slate-100">{cfg.fuselageDimsLabel}</span>
        </div>
        <div className="px-2.5 py-1 rounded-lg bg-black/50 border border-cyan-500/15 flex flex-col shrink-0">
          <span className="text-[10px] text-slate-400 uppercase">View</span>
          <span className={`font-bold ${isExploded ? 'text-amber-300' : 'text-[#00E5FF]'}`}>
            {isExploded ? 'Exploded' : 'Assembled'}
          </span>
        </div>

        {designId === 'wind-tunnel' && (
          <button
            type="button"
            onClick={() => onOpenModal('wind-tunnel')}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-400/45 text-cyan-200 hover:text-white flex items-center gap-1.5 shrink-0 transition-all cursor-pointer font-orbitron text-[11px] font-bold"
          >
            <Wind className="w-3.5 h-3.5 text-[#00E5FF]" />
            <span>TUNNEL</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenModal('comparison')}
          className="px-2.5 py-1.5 rounded-lg bg-black/50 hover:bg-cyan-950/40 border border-cyan-500/30 text-slate-200 hover:text-white flex items-center gap-1.5 shrink-0 transition-all cursor-pointer font-orbitron text-[11px] font-bold"
        >
          <GitCompare className="w-3.5 h-3.5 text-cyan-300" />
          <span>COMPARE</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('bom')}
          className="px-2.5 py-1.5 rounded-lg bg-black/50 hover:bg-cyan-950/40 border border-cyan-500/30 text-slate-200 hover:text-white flex items-center gap-1.5 shrink-0 transition-all cursor-pointer font-orbitron text-[11px] font-bold"
        >
          <Package className="w-3.5 h-3.5 text-cyan-300" />
          <span>BOM</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('downloads')}
          className="px-2.5 py-1.5 rounded-lg bg-black/50 hover:bg-cyan-950/40 border border-cyan-500/30 text-slate-200 hover:text-white flex items-center gap-1.5 shrink-0 transition-all cursor-pointer font-orbitron text-[11px] font-bold"
        >
          <Download className="w-3.5 h-3.5 text-cyan-300" />
          <span>FILES</span>
        </button>

        {selectedPartName && (
          <div className="px-2.5 py-1 rounded-lg bg-cyan-950/40 border border-cyan-400/50 hidden xl:flex flex-col shrink-0 shadow-[0_0_12px_rgba(0,229,255,0.2)]">
            <span className="text-[10px] text-cyan-300 uppercase">Selected</span>
            <span className="font-bold text-white flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-pulse" />
              {selectedPartName}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};
