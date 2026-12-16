import React from 'react';
import {
  X,
  Info,
  Wrench,
  CheckCircle2,
  ChevronRight,
  FileCode2,
  Package,
  Wind,
  Download,
  GitCompare,
} from 'lucide-react';
import { DESIGN_CONFIGS, PROJECT_SUMMARY } from '../data/wingData';
import { CameraPreset, DesignId, WingPartId } from '../types';
import { EngineeringModalTab } from './HudHeader';

interface PartInfoPanelProps {
  designId: DesignId;
  selectedPartId: WingPartId | null;
  onClose: () => void;
  onFocusCameraPreset: (preset: CameraPreset) => void;
  onOpenModal: (tab: EngineeringModalTab) => void;
}

export const PartInfoPanel: React.FC<PartInfoPanelProps> = ({
  designId,
  selectedPartId,
  onClose,
  onFocusCameraPreset,
  onOpenModal,
}) => {
  const cfg = DESIGN_CONFIGS[designId];
  const selectedPart = cfg.parts.find((p) => p.id === selectedPartId);

  if (!selectedPart) {
    return (
      <div className="pointer-events-auto w-full md:w-96 bg-[#05070d]/85 backdrop-blur-xl border border-cyan-500/25 rounded-xl shadow-[0_0_25px_rgba(0,229,255,0.06),0_15px_30px_rgba(0,0,0,0.85)] p-4 flex flex-col gap-3 relative max-h-[calc(100vh-220px)] overflow-y-auto custom-scrollbar">
        <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-tl-sm" />
        <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-tr-sm" />
        <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-bl-sm" />
        <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-br-sm" />

        <div className="flex items-center gap-2 pb-2 border-b border-cyan-500/20">
          <Info className="w-4 h-4 text-[#00E5FF]" />
          <h3 className="font-orbitron font-bold text-sm tracking-wider text-slate-100 uppercase glow-cyan-text">
            Subsystem Inspector
          </h3>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Click any 3D component or choose a part from the Assembly Tree to inspect its material, dimensions, role, source file, and BOM reference.
        </p>

        <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/30 text-[11px] font-tech text-amber-200">
          {PROJECT_SUMMARY.statusNotice}
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs font-tech">
          <div className="p-2.5 rounded-lg bg-black/50 border border-cyan-500/15">
            <span className="text-[10px] text-slate-400 block uppercase">Fuselage</span>
            <span className="font-bold text-slate-100">{cfg.fuselageDimsLabel}</span>
          </div>
          <div className="p-2.5 rounded-lg bg-black/50 border border-cyan-500/15">
            <span className="text-[10px] text-slate-400 block uppercase">Wing Radius</span>
            <span className="font-bold text-slate-100">150 mm (3 panels)</span>
          </div>
          <div className="p-2.5 rounded-lg bg-black/50 border border-cyan-500/15">
            <span className="text-[10px] text-slate-400 block uppercase">Open Span (est.)</span>
            <span className="font-bold text-[#00E5FF]">~314 mm</span>
          </div>
          <div className="p-2.5 rounded-lg bg-black/50 border border-cyan-500/15">
            <span className="text-[10px] text-slate-400 block uppercase">Wing Plane Height</span>
            <span className="font-bold text-[#00E5FF]">{cfg.wingPlaneY} mm</span>
          </div>
        </div>

        {designId === 'wind-tunnel' ? (
          <div className="p-3 rounded-lg bg-black/50 border border-cyan-500/20 text-xs font-tech space-y-1.5">
            <div className="text-[10px] text-cyan-400 uppercase font-bold tracking-wider">
              Kinematics & Drive (DESIGN_NOTES.md)
            </div>
            <div className="text-[11px] text-slate-300 space-y-1">
              <div>• Sweep φ = 90° − servo angle (0° closed, 90° open)</div>
              <div>• Servo shafts: x = 0, y = ±7.2 mm (14.4 mm apart)</div>
              <div>• Wing pivots: x = 20 mm, y = ±7.2 mm (M3 + 2× MR83ZZ)</div>
              <div>• Parallelogram: 10 mm horn, 10 mm hub arm, 20 mm link</div>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-lg bg-black/50 border border-amber-500/25 text-xs font-tech space-y-1.5">
            <div className="text-[10px] text-amber-300 uppercase font-bold tracking-wider">
              Original Box Design (Direct Drive)
            </div>
            <div className="text-[11px] text-slate-300 space-y-1">
              <div>• Box fuselage 200 × 32 × 24 mm with a servo deck for two SG90s (shafts 14.4 mm apart)</div>
              <div>• Wings are mounted straight on the servo shafts (z = 0), so lift loads go into the SG90 output bearings</div>
              <div>• Why it changed: the wind-tunnel design moved the wings onto their own bearings (z = 20 mm) with a drive link</div>
              <div className="text-amber-200/90 pt-1">Wind-tunnel estimates apply to the wind-tunnel fuselage.</div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-1">
          {designId === 'wind-tunnel' ? (
            <button
              type="button"
              onClick={() => onOpenModal('wind-tunnel')}
              className="py-2 px-2 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-400/40 text-cyan-200 text-[11px] font-tech font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Wind className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span>Tunnel</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenModal('comparison')}
              className="py-2 px-2 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-400/40 text-cyan-200 text-[11px] font-tech font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span>Compare</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenModal('bom')}
            className="py-2 px-2 rounded-lg bg-black/50 hover:bg-cyan-950/40 border border-cyan-500/30 text-slate-200 text-[11px] font-tech font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Package className="w-3.5 h-3.5 text-cyan-300" />
            <span>BOM</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('downloads')}
            className="py-2 px-2 rounded-lg bg-black/50 hover:bg-cyan-950/40 border border-cyan-500/30 text-slate-200 text-[11px] font-tech font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-300" />
            <span>Files</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto w-full md:w-96 bg-[#05070d]/85 backdrop-blur-xl border border-cyan-500/25 rounded-xl shadow-[0_0_25px_rgba(0,229,255,0.06),0_15px_30px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[calc(100vh-220px)] relative">
      <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-tl-sm" />
      <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-tr-sm" />
      <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-bl-sm" />
      <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-br-sm" />

      <div className="p-3.5 border-b border-cyan-500/20 bg-black/40 flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-1.5 py-0.5 text-[9px] font-tech font-bold rounded bg-cyan-500/15 text-[#00E5FF] border border-cyan-400/30 uppercase">
              Part 0{selectedPart.order} of 0{cfg.parts.length}
            </span>
            <span className="text-[10px] font-tech text-slate-400">{selectedPart.id}</span>
          </div>
          <h3 className="font-orbitron font-bold text-base tracking-wide text-slate-100 glow-cyan-text">
            {selectedPart.name}
          </h3>
          <span className="text-xs font-tech text-cyan-300">{selectedPart.assembly}</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Close inspector"
          className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-cyan-950/40 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5 space-y-3.5 overflow-y-auto custom-scrollbar flex-1 text-xs">
        <div className="p-2.5 rounded-lg bg-black/50 border border-cyan-500/20 space-y-1.5 font-tech">
          <div>
            <span className="text-[10px] text-slate-400 uppercase block">Material</span>
            <span className="text-slate-100 font-bold">{selectedPart.material}</span>
          </div>
          <div className="h-px bg-cyan-500/15" />
          <div>
            <span className="text-[10px] text-slate-400 uppercase block">Dimensions</span>
            <span className="text-cyan-200">{selectedPart.dimensions}</span>
          </div>
        </div>

        <div>
          <h4 className="text-[10px] font-tech text-cyan-400/80 uppercase tracking-widest mb-1 flex items-center gap-1">
            <Info className="w-3 h-3 text-[#00E5FF]" />
            Engineering Role
          </h4>
          <p className="text-slate-200 leading-relaxed text-xs">{selectedPart.role}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 font-tech">
          {selectedPart.specs.map((spec, i) => (
            <div key={i} className="p-2 rounded bg-black/40 border border-cyan-500/15">
              <span className="text-[9px] text-slate-400 block uppercase">{spec.label}</span>
              <span className="text-[11px] font-bold text-slate-100">{spec.value}</span>
            </div>
          ))}
        </div>

        <div className="p-2.5 rounded-lg bg-black/45 border border-cyan-500/15 font-tech space-y-1.5">
          <div className="flex items-start gap-2">
            <FileCode2 className="w-3.5 h-3.5 text-[#00E5FF] shrink-0 mt-0.5" />
            <div>
              <span className="text-[9px] text-slate-400 uppercase block">Source File</span>
              <span className="text-[11px] text-cyan-200">{selectedPart.sourceFile}</span>
            </div>
          </div>
          <div className="h-px bg-cyan-500/10" />
          <div className="flex items-start gap-2">
            <Package className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <span className="text-[9px] text-slate-400 uppercase block">BOM Row (Rough Estimate)</span>
              <span className="text-[11px] text-amber-200">{selectedPart.bomRef}</span>
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-[10px] font-tech text-cyan-400/80 uppercase tracking-widest mb-1.5 flex items-center gap-1">
            <Wrench className="w-3 h-3 text-cyan-400" />
            Design Notes
          </h4>
          <ul className="space-y-1.5">
            {selectedPart.notes.map((note, idx) => (
              <li key={idx} className="flex items-start gap-2 text-slate-300 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00E5FF] shrink-0 mt-0.5" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          onClick={() => onFocusCameraPreset(selectedPart.preset)}
          className="w-full py-2 px-3 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/50 border border-cyan-500/30 hover:border-cyan-400/60 text-cyan-200 hover:text-white text-xs font-tech font-bold tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <span>Focus Camera on Part</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#00E5FF]" />
        </button>
      </div>
    </div>
  );
};
