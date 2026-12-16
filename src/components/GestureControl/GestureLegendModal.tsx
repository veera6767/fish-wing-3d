import React from 'react';
import { X, Hand } from 'lucide-react';

interface GestureLegendModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GestureLegendModal: React.FC<GestureLegendModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md pointer-events-auto">
      <div className="w-full max-w-md bg-[#05070d]/95 border border-cyan-500/35 rounded-2xl shadow-[0_0_40px_rgba(0,229,255,0.2)] p-5 relative font-tech text-slate-100">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-cyan-500/20">
          <div className="flex items-center gap-2">
            <Hand className="w-4 h-4 text-[#00E5FF]" />
            <h3 className="font-orbitron font-bold text-sm text-cyan-200 uppercase">Hand Gesture Control</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 mb-4 text-xs">
          <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/25">
            <div className="font-orbitron font-bold text-[#00E5FF]">OPEN HAND — MOVE</div>
            <p className="text-slate-300 mt-1">Move your open hand left/right to rotate the 3D view; move closer/farther to zoom.</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/25">
            <div className="font-orbitron font-bold text-amber-300">FIST — HOLD 300 MS</div>
            <p className="text-slate-300 mt-1">Hold a closed fist for 300 ms to close the wings (servo 0°).</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/25">
            <div className="font-orbitron font-bold text-emerald-300">OPEN PALM — HOLD 300 MS</div>
            <p className="text-slate-300 mt-1">Hold a steady open palm for 300 ms to open the wings (servo 90°).</p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-orbitron font-bold text-xs uppercase cursor-pointer"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
