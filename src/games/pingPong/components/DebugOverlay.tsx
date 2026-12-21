import React from 'react';
import { Sparkles, Eye, Sun, Layers } from 'lucide-react';
import { RenderToggles } from '../types';

interface DebugOverlayProps {
  showTrajectoryForecast: boolean;
  setShowTrajectoryForecast: React.Dispatch<React.SetStateAction<boolean>>;
  toggles: RenderToggles;
  setToggles: React.Dispatch<React.SetStateAction<RenderToggles>>;
}

export const DebugOverlay: React.FC<DebugOverlayProps> = ({
  showTrajectoryForecast,
  setShowTrajectoryForecast,
  toggles,
  setToggles,
}) => {
  return (
    <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
      <div className="flex flex-wrap items-center gap-1.5 bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl p-1.5 text-xs">
        {/* Trajectory Reticle Toggle */}
        <button
          onClick={() => setShowTrajectoryForecast((f) => !f)}
          className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium transition cursor-pointer ${
            showTrajectoryForecast
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'bg-slate-800/80 text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>AI Trajectory Reticle: {showTrajectoryForecast ? 'ON' : 'OFF'}</span>
        </button>

        {/* Fake Shadow Toggle */}
        <button
          onClick={() => setToggles((t) => ({ ...t, enableFakeShadow: !t.enableFakeShadow }))}
          className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium transition cursor-pointer ${
            toggles.enableFakeShadow
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-slate-800/80 text-slate-400 hover:text-white'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Fake Shadow: {toggles.enableFakeShadow ? 'ON' : 'OFF'}</span>
        </button>

        {/* Normal-Mapped 2D Sprite Lighting Toggle */}
        <button
          onClick={() => setToggles((t) => ({ ...t, enableNormalLighting: !t.enableNormalLighting }))}
          className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium transition cursor-pointer ${
            toggles.enableNormalLighting
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
              : 'bg-slate-800/80 text-slate-400 hover:text-white'
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
          <span>3D Normal Shading: {toggles.enableNormalLighting ? 'ON' : 'OFF'}</span>
        </button>

        {/* Frustum & Depth Grid Slices */}
        <button
          onClick={() => setToggles((t) => ({ ...t, enableWireframeFrustum: !t.enableWireframeFrustum }))}
          className={`px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-medium transition cursor-pointer ${
            toggles.enableWireframeFrustum
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              : 'bg-slate-800/80 text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Depth Slices: {toggles.enableWireframeFrustum ? 'ON' : 'OFF'}</span>
        </button>
      </div>
    </div>
  );
};
