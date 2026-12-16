import React, { useState } from 'react';
import { X, Wind, Package, Download, AlertTriangle, CheckCircle2, GitCompare } from 'lucide-react';
import {
  AERO_LOAD_ESTIMATES,
  BOM_ROWS,
  DESIGN_COMPARISON_ROWS,
  DOWNLOAD_ASSETS,
  PROJECT_SUMMARY,
  TUNNEL_SECTION_ESTIMATES,
} from '../data/wingData';
import { DesignId } from '../types';
import { EngineeringModalTab } from './HudHeader';

interface EngineeringModalProps {
  designId: DesignId;
  isOpen: boolean;
  activeTab: EngineeringModalTab;
  onTabChange: (tab: EngineeringModalTab) => void;
  onClose: () => void;
}

export const EngineeringModal: React.FC<EngineeringModalProps> = ({
  designId,
  isOpen,
  activeTab,
  onTabChange,
  onClose,
}) => {
  const [tunnelWidthMm, setTunnelWidthMm] = useState<string>('450');
  const [tunnelHeightMm, setTunnelHeightMm] = useState<string>('450');

  if (!isOpen) return null;

  const widthNum = Math.max(1, parseFloat(tunnelWidthMm) || 0);
  const heightNum = Math.max(1, parseFloat(tunnelHeightMm) || 0);
  const validDims = parseFloat(tunnelWidthMm) > 0 && parseFloat(tunnelHeightMm) > 0;

  const spanWidthRatio = validDims ? PROJECT_SUMMARY.spanOpenMm / widthNum : 0;
  const areaMm2 = validDims ? widthNum * heightNum : 1;
  const blockage0Pct = validDims ? (PROJECT_SUMMARY.frontalAreaMm2 / areaMm2) * 100 : 0;
  const projectedArea10DegMm2 =
    PROJECT_SUMMARY.frontalAreaMm2 + PROJECT_SUMMARY.wingAreaOpenCm2 * 100 * Math.sin((10 * Math.PI) / 180);
  const blockage10Pct = validDims ? (projectedArea10DegMm2 / areaMm2) * 100 : 0;

  const baseUrl = import.meta.env.BASE_URL || '/';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/80 backdrop-blur-md pointer-events-auto">
      <div className="w-full max-w-4xl max-h-[88vh] bg-[#05070d]/95 border border-cyan-500/35 rounded-2xl shadow-[0_0_45px_rgba(0,229,255,0.18),0_25px_60px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden relative">
        <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-cyan-400 pointer-events-none rounded-tl-sm" />
        <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-cyan-400 pointer-events-none rounded-tr-sm" />
        <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-cyan-400 pointer-events-none rounded-bl-sm" />
        <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-cyan-400 pointer-events-none rounded-br-sm" />

        <div className="p-4 border-b border-cyan-500/20 bg-black/50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-orbitron font-bold text-base md:text-lg text-slate-100 uppercase tracking-wider glow-cyan-text">
              Engineering Reference & Downloads
            </h2>
            <p className="text-[11px] font-tech text-amber-300 mt-0.5">
              {PROJECT_SUMMARY.statusNotice}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-cyan-950/50 border border-transparent hover:border-cyan-500/30 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 pt-3 border-b border-cyan-500/15 bg-black/30 flex items-center gap-2 overflow-x-auto font-orbitron text-xs">
          <button
            type="button"
            onClick={() => onTabChange('comparison')}
            className={`px-3.5 py-2 rounded-t-lg border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
              activeTab === 'comparison'
                ? 'border-[#00E5FF] text-[#00E5FF] bg-cyan-950/30 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Design Comparison</span>
          </button>

          {designId === 'wind-tunnel' && (
            <button
              type="button"
              onClick={() => onTabChange('wind-tunnel')}
              className={`px-3.5 py-2 rounded-t-lg border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                activeTab === 'wind-tunnel'
                  ? 'border-[#00E5FF] text-[#00E5FF] bg-cyan-950/30 font-bold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wind className="w-3.5 h-3.5" />
              <span>Wind-Tunnel Estimates</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onTabChange('bom')}
            className={`px-3.5 py-2 rounded-t-lg border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
              activeTab === 'bom'
                ? 'border-[#00E5FF] text-[#00E5FF] bg-cyan-950/30 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>BOM (Rough Estimates)</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('downloads')}
            className={`px-3.5 py-2 rounded-t-lg border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
              activeTab === 'downloads'
                ? 'border-[#00E5FF] text-[#00E5FF] bg-cyan-950/30 font-bold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Downloads (STL / STEP / Firmware / PDF)</span>
          </button>
        </div>

        <div className="p-4 md:p-5 overflow-y-auto custom-scrollbar space-y-5 flex-1 text-xs">
          {activeTab === 'comparison' && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-cyan-950/25 border border-cyan-500/30 text-slate-200 font-tech">
                Comparison between the <strong>Wind-tunnel fuselage</strong> (current default) and the <strong>Original box fuselage</strong> (first prototype).
                {designId === 'original' && (
                  <span className="block text-amber-300 mt-1">
                    Note: Wind-tunnel estimates apply to the wind-tunnel fuselage.
                  </span>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-cyan-500/20">
                <table className="w-full text-left font-tech text-xs">
                  <thead className="bg-black/60 text-cyan-300 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Parameter</th>
                      <th className="p-3 text-[#00E5FF]">Wind-tunnel design</th>
                      <th className="p-3 text-amber-300">Original box design</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cyan-500/10 bg-black/30">
                    {DESIGN_COMPARISON_ROWS.map((r) => (
                      <tr key={r.aspect}>
                        <td className="p-3 font-bold text-slate-100 whitespace-nowrap">{r.aspect}</td>
                        <td className="p-3 text-slate-200">{r.windTunnel}</td>
                        <td className="p-3 text-slate-300">{r.original}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'wind-tunnel' && designId === 'original' && (
            <div className="p-4 rounded-xl bg-amber-950/25 border border-amber-500/35 text-amber-200 font-tech">
              Wind-tunnel estimates apply to the wind-tunnel fuselage. Switch to <strong>Wind-tunnel fuselage</strong> at the bottom of the screen to use the tunnel calculator.
            </div>
          )}

          {activeTab === 'wind-tunnel' && designId === 'wind-tunnel' && (
            <>
              <div className="p-3 rounded-lg bg-amber-950/25 border border-amber-500/35 text-amber-200 font-tech flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  All figures below are <strong>design estimates</strong> from <code>docs/DESIGN_NOTES.md</code> (assumes air 1.2 kg/m³, CL about 0.6, aspect ratio about 2.8, about 10° AoA). Nothing has been printed, built, or tested yet.
                </div>
              </div>

              <div className="p-4 rounded-xl bg-black/55 border border-cyan-500/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-orbitron font-bold text-xs text-[#00E5FF] uppercase tracking-wider">
                    Tunnel Section Calculator (Estimates)
                  </h3>
                  <span className="text-[10px] font-tech px-2 py-0.5 rounded bg-cyan-950/50 border border-cyan-400/30 text-cyan-200">
                    Guide: blockage &lt; ~5%, span/width &lt; ~0.8
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-tech">
                  <label className="block">
                    <span className="text-[10px] text-slate-400 uppercase block mb-1">Tunnel Section Width (mm)</span>
                    <input
                      type="number"
                      min="1"
                      value={tunnelWidthMm}
                      onChange={(e) => setTunnelWidthMm(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#05070d] border border-cyan-500/30 text-slate-100 focus:border-[#00E5FF] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-slate-400 uppercase block mb-1">Tunnel Section Height (mm)</span>
                    <input
                      type="number"
                      min="1"
                      value={tunnelHeightMm}
                      onChange={(e) => setTunnelHeightMm(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#05070d] border border-cyan-500/30 text-slate-100 focus:border-[#00E5FF] focus:outline-none"
                    />
                  </label>
                </div>

                {validDims && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 font-tech">
                    <div className="p-3 rounded-lg bg-[#05070d] border border-cyan-500/20">
                      <span className="text-[10px] text-slate-400 uppercase block">Span / Width (Estimate)</span>
                      <span className={`text-base font-bold ${spanWidthRatio <= 0.8 ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {spanWidthRatio.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {spanWidthRatio <= 0.8 ? 'Within ~0.8 guide (estimate)' : 'Exceeds ~0.8 guide (estimate)'}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#05070d] border border-cyan-500/20">
                      <span className="text-[10px] text-slate-400 uppercase block">Blockage at 0° AoA (Estimate)</span>
                      <span className={`text-base font-bold ${blockage0Pct <= 5 ? 'text-[#00E5FF]' : 'text-amber-300'}`}>
                        {blockage0Pct.toFixed(1)}%
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Frontal area ~1,306 mm²</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#05070d] border border-cyan-500/20">
                      <span className="text-[10px] text-slate-400 uppercase block">Blockage at 10° AoA (Estimate)</span>
                      <span className={`text-base font-bold ${blockage10Pct <= 5 ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {blockage10Pct.toFixed(1)}%
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {blockage10Pct <= 5 ? 'Under ~5% guide (estimate)' : 'Above ~5% guide (estimate)'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-orbitron font-bold text-xs text-slate-200 uppercase tracking-wider">
                  Aerodynamic Load Estimates (DESIGN_NOTES.md)
                </h3>
                <div className="overflow-x-auto rounded-xl border border-cyan-500/20">
                  <table className="w-full text-left font-tech text-xs">
                    <thead className="bg-black/60 text-cyan-300 uppercase text-[10px]">
                      <tr>
                        <th className="p-2.5">Speed (Estimate)</th>
                        <th className="p-2.5">Dynamic Pressure (Estimate)</th>
                        <th className="p-2.5">Total Lift (Estimate)</th>
                        <th className="p-2.5">Root Bending / Wing (Estimate)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cyan-500/10 bg-black/30">
                      {AERO_LOAD_ESTIMATES.map((r) => (
                        <tr key={r.speed}>
                          <td className="p-2.5 font-bold text-slate-100">{r.speed}</td>
                          <td className="p-2.5 text-slate-300">{r.dynamicPressure}</td>
                          <td className="p-2.5 text-[#00E5FF] font-bold">{r.totalLift}</td>
                          <td className="p-2.5 text-slate-200">{r.rootBendingPerWing}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="font-orbitron font-bold text-xs text-slate-200 uppercase tracking-wider">
                  Reference Tunnel Sections (DESIGN_NOTES.md Estimates)
                </h3>
                <div className="overflow-x-auto rounded-xl border border-cyan-500/20">
                  <table className="w-full text-left font-tech text-xs">
                    <thead className="bg-black/60 text-cyan-300 uppercase text-[10px]">
                      <tr>
                        <th className="p-2.5">Tunnel Section</th>
                        <th className="p-2.5">Span / Width (Estimate)</th>
                        <th className="p-2.5">Blockage at 0° (Estimate)</th>
                        <th className="p-2.5">Blockage at 10° (Estimate)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cyan-500/10 bg-black/30">
                      {TUNNEL_SECTION_ESTIMATES.map((r) => (
                        <tr key={r.section}>
                          <td className="p-2.5 font-bold text-slate-100">{r.section}</td>
                          <td className="p-2.5 text-slate-300">{r.spanToWidth}</td>
                          <td className="p-2.5 text-[#00E5FF]">{r.blockage0Deg}</td>
                          <td className="p-2.5 text-amber-300">{r.blockage10Deg}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] font-tech text-slate-400">
                  Guide: blockage under about 5% and span under about 0.8 of tunnel width. Start at 6–8 m/s. Reynolds number about 60,000–150,000 (chord 150 mm).
                </p>
              </div>
            </>
          )}

          {activeTab === 'bom' && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-amber-950/25 border border-amber-500/35 text-amber-200 font-tech flex items-center justify-between gap-2 flex-wrap">
                <span>Source: <code>docs/BOM.csv</code> — Rough estimates; not checked against current listings.</span>
                <span className="font-bold text-amber-300">Total: {PROJECT_SUMMARY.bomTotalInr} INR (rough estimate)</span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-cyan-500/20">
                <table className="w-full text-left font-tech text-xs">
                  <thead className="bg-black/60 text-cyan-300 uppercase text-[10px]">
                    <tr>
                      <th className="p-2.5">Item</th>
                      <th className="p-2.5">Qty</th>
                      <th className="p-2.5">Est. Cost (INR, rough)</th>
                      <th className="p-2.5">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cyan-500/10 bg-black/30">
                    {BOM_ROWS.map((row) => (
                      <tr key={row.item}>
                        <td className="p-2.5 text-slate-100">{row.item}</td>
                        <td className="p-2.5 text-slate-300 whitespace-nowrap">{row.qty}</td>
                        <td className="p-2.5 text-[#00E5FF] font-bold whitespace-nowrap">{row.estCostInr}</td>
                        <td className="p-2.5 text-slate-400">{row.notes}</td>
                      </tr>
                    ))}
                    <tr className="bg-cyan-950/30 font-bold">
                      <td className="p-2.5 text-white">TOTAL (Rough estimates)</td>
                      <td className="p-2.5 text-slate-300">—</td>
                      <td className="p-2.5 text-amber-300">{PROJECT_SUMMARY.bomTotalInr} INR</td>
                      <td className="p-2.5 text-amber-200">Rough estimates; not checked against current listings</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'downloads' && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-cyan-950/25 border border-cyan-500/25 text-slate-300 font-tech flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#00E5FF] shrink-0" />
                <span>Direct downloads for CAD meshes (STL/STEP), CadQuery script, Arduino firmware, design PDFs, and documentation.</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DOWNLOAD_ASSETS.map((asset) => (
                  <a
                    key={asset.filename}
                    href={`${baseUrl}downloads/${asset.filename}`}
                    download={asset.filename}
                    className="p-3 rounded-xl bg-black/50 hover:bg-cyan-950/30 border border-cyan-500/20 hover:border-cyan-400/60 transition-all flex items-start justify-between gap-3 group"
                  >
                    <div>
                      <span className="text-[9px] font-tech uppercase px-1.5 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/25">
                        {asset.category}
                      </span>
                      <div className="font-semibold text-slate-100 group-hover:text-[#00E5FF] mt-1">
                        {asset.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{asset.description}</div>
                      <div className="text-[10px] font-tech text-slate-500 mt-1">{asset.filename}</div>
                    </div>
                    <Download className="w-4 h-4 text-cyan-400 shrink-0 mt-1 group-hover:translate-y-0.5 transition-transform" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
