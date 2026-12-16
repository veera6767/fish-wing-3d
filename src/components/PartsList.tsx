import React, { useState } from 'react';
import {
  Layers,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Box,
  Cpu,
  Feather,
  Crosshair,
} from 'lucide-react';
import { DESIGN_CONFIGS, PROJECT_SUMMARY } from '../data/wingData';
import { CameraPreset, DesignId, WingPartId } from '../types';

interface PartsListProps {
  designId: DesignId;
  selectedPartId: WingPartId | null;
  onSelectPart: (partId: WingPartId | null) => void;
  onFocusPreset?: (preset: CameraPreset) => void;
  partVisibility: Partial<Record<WingPartId, boolean>>;
  onTogglePartVisibility: (partId: WingPartId) => void;
}

export const PartsList: React.FC<PartsListProps> = ({
  designId,
  selectedPartId,
  onSelectPart,
  onFocusPreset,
  partVisibility,
  onTogglePartVisibility,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const cfg = DESIGN_CONFIGS[designId];
  const parts = cfg.parts;

  const getIcon = (cat: 'fuselage' | 'actuation' | 'wing') => {
    if (cat === 'fuselage') return <Box className="w-3.5 h-3.5 text-cyan-300" />;
    if (cat === 'actuation') return <Cpu className="w-3.5 h-3.5 text-amber-300" />;
    return <Feather className="w-3.5 h-3.5 text-[#00E5FF]" />;
  };

  return (
    <aside className="pointer-events-auto w-full md:w-80 bg-[#05070d]/85 backdrop-blur-xl border border-cyan-500/25 rounded-xl shadow-[0_0_25px_rgba(0,229,255,0.06),0_15px_30px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[calc(100vh-220px)] relative">
      <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-tl-sm" />
      <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-tr-sm" />
      <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-cyan-400/60 pointer-events-none rounded-bl-sm" />
      <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-cyan-400/60 pointer-events-none rounded-br-sm" />

      <div className="p-3 border-b border-cyan-500/20 flex items-center justify-between bg-black/40">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#00E5FF]" />
          <h2 className="font-orbitron font-bold text-xs tracking-wider text-slate-100 uppercase glow-cyan-text">
            Assembly Tree
          </h2>
          <span className="text-[10px] font-tech text-cyan-400 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-500/30">
            {parts.length} Parts
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand assembly tree' : 'Collapse assembly tree'}
          className="text-slate-400 hover:text-cyan-300 p-1 rounded hover:bg-cyan-950/30 cursor-pointer"
        >
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="p-2 space-y-1.5 overflow-y-auto custom-scrollbar flex-1 text-xs">
          {selectedPartId && (
            <div className="px-2.5 py-1.5 mb-1 flex items-center justify-between text-[11px] font-tech text-slate-400 bg-black/50 rounded border border-cyan-500/20">
              <span className="flex items-center gap-1.5 text-cyan-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-pulse" />
                Inspector Active
              </span>
              <button
                type="button"
                onClick={() => onSelectPart(null)}
                className="text-cyan-400 hover:text-cyan-200 underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}

          {parts.map((part) => {
            const isSelected = selectedPartId === part.id;
            const visible = partVisibility[part.id] !== false;

            return (
              <div
                key={part.id}
                onClick={() => onSelectPart(isSelected ? null : part.id)}
                className={`group relative p-2 rounded-lg border transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-950/40 border-cyan-400 shadow-[0_0_16px_rgba(0,229,255,0.3)]'
                    : 'bg-black/40 border-cyan-500/10 hover:bg-cyan-950/20 hover:border-cyan-500/30'
                }`}
              >
                {isSelected && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#00E5FF] rounded-r shadow-[0_0_8px_#00E5FF]" />
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-tech text-[10px] text-cyan-400/70 w-4 shrink-0">
                      0{part.order}
                    </span>
                    <div className="p-1 rounded bg-black/60 border border-cyan-500/20 shrink-0">
                      {getIcon(part.category)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100 truncate">
                        {part.name}
                      </div>
                      <div className="text-[10px] font-tech text-slate-400 truncate">
                        {part.assembly}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {onFocusPreset && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPart(part.id);
                          onFocusPreset(part.preset);
                        }}
                        title={`Focus camera on ${part.name}`}
                        className="p-1 rounded text-slate-400 hover:text-[#00E5FF] hover:bg-cyan-950/40 cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePartVisibility(part.id);
                      }}
                      title={visible ? `Hide ${part.name}` : `Show ${part.name}`}
                      className={`p-1 rounded cursor-pointer ${
                        visible
                          ? 'text-cyan-400 hover:text-cyan-200 hover:bg-cyan-950/40'
                          : 'text-slate-600 hover:text-slate-400'
                      }`}
                    >
                      {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="mt-2 p-2.5 rounded-lg bg-black/50 border border-cyan-500/20 font-tech text-[11px] space-y-1 text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">Open Span (est.):</span>
              <span className="text-[#00E5FF] font-bold">~{PROJECT_SUMMARY.spanOpenMm} mm</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Wing Plane Height:</span>
              <span className="text-slate-100 font-bold">{cfg.wingPlaneY} mm</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Rough BOM Total:</span>
              <span className="text-amber-300 font-bold">{PROJECT_SUMMARY.bomTotalInr} INR</span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
