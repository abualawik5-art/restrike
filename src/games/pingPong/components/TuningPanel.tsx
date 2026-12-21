import React from 'react';
import { Sun, Sparkles, Sliders, Activity } from 'lucide-react';
import { EngineConfig, LightingConfig } from '../types';

interface TuningPanelProps {
  config: EngineConfig;
  setConfig: React.Dispatch<React.SetStateAction<EngineConfig>>;
  lighting: LightingConfig;
  setLighting: React.Dispatch<React.SetStateAction<LightingConfig>>;
}

export const TuningPanel: React.FC<TuningPanelProps> = ({
  config,
  setConfig,
  lighting,
  setLighting,
}) => {
  return (
    <>
      <div
        id="engine-controls-grid"
        className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 text-xs"
      >
        {/* Light Angle Control */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-slate-300 font-medium">
            <span className="flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              Light Azimuth
            </span>
            <span className="font-mono text-amber-400">{lighting.azimuth}°</span>
          </div>
          <input
            id="slider-azimuth"
            type="range"
            min="0"
            max="360"
            value={lighting.azimuth}
            onChange={(e) => setLighting((l) => ({ ...l, azimuth: Number(e.target.value) }))}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>0° (East)</span>
            <span>180° (West)</span>
            <span>360°</span>
          </div>
        </div>

        {/* Light Elevation Control */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-slate-300 font-medium">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Light Elevation
            </span>
            <span className="font-mono text-amber-400">{lighting.elevation}°</span>
          </div>
          <input
            id="slider-elevation"
            type="range"
            min="10"
            max="85"
            value={lighting.elevation}
            onChange={(e) => setLighting((l) => ({ ...l, elevation: Number(e.target.value) }))}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>10° (Horizon)</span>
            <span>45°</span>
            <span>85° (Zenith)</span>
          </div>
        </div>

        {/* Camera Focal Length f */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-slate-300 font-medium">
            <span className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              Focal Length (f)
            </span>
            <span className="font-mono text-cyan-400">{config.focalLength} px</span>
          </div>
          <input
            id="slider-focal-length"
            type="range"
            min="260"
            max="750"
            step="10"
            value={config.focalLength}
            onChange={(e) => setConfig((c) => ({ ...c, focalLength: Number(e.target.value) }))}
            className="w-full accent-cyan-500 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>260 (Wide FOV)</span>
            <span>480 (Normal)</span>
            <span>750 (Telephoto)</span>
          </div>
        </div>

        {/* Gravity & Restitution */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-slate-300 font-medium">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              Table Restitution (e)
            </span>
            <span className="font-mono text-emerald-400">{config.restitution.toFixed(2)}</span>
          </div>
          <input
            id="slider-restitution"
            type="range"
            min="0.5"
            max="0.95"
            step="0.02"
            value={config.restitution}
            onChange={(e) => setConfig((c) => ({ ...c, restitution: Number(e.target.value) }))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>0.50 (Dull)</span>
            <span>0.82 (Standard)</span>
            <span>0.95 (High Bounce)</span>
          </div>
        </div>
      </div>

      {/* Senior Engineer Key Takeaway Pill */}
      <div className="w-full rounded-xl bg-slate-900/40 border border-slate-800/60 p-3.5 text-xs text-slate-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
          <span className="text-slate-300 font-semibold">Optical Proof:</span>
          <span>
            Toggle <strong>"Fake Shadow: OFF"</strong> to see how without contact shadows, the human brain instantly
            fails to determine ball altitude, proving that vertical depth perception in games is 90% shadow geometry!
          </span>
        </div>
      </div>
    </>
  );
};
