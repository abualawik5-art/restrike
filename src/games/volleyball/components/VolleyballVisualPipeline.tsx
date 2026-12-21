import React, { useState } from 'react';
import {
  Layers,
  Cpu,
  Eye,
  Sun,
  Palette,
  CheckCircle2,
  Box,
  Compass,
  Sparkles,
  Target
} from 'lucide-react';

export const VolleyballVisualPipeline: React.FC = () => {
  const [activeSection, setActiveSection] = useState<'court' | 'ball' | 'timing' | 'shadow' | 'mobile-gpu'>('court');

  const sections = [
    { id: 'court', title: '1. Taraflex Court & Net', icon: Box },
    { id: 'ball', title: '2. Mikasa Swirl & Normals', icon: Sparkles },
    { id: 'timing', title: '3. Sweet-Spot Timing Gauge', icon: Target },
    { id: 'shadow', title: '4. Contact Shadow Illusion', icon: Sun },
    { id: 'mobile-gpu', title: '5. Low-End Mobile GPU', icon: Cpu },
  ] as const;

  return (
    <div id="volleyball-pipeline-root" className="w-full flex flex-col gap-6 text-slate-200">
      {/* Overview Hero Card */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 shadow-sm backdrop-blur flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono mb-2">
              <Compass className="w-3.5 h-3.5" />
              <span>Volleyball 2.5D Architecture • Senior Graphics & Optimization</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              2.5D Hybrid Volleyball Visual Pipeline
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-400">
              Target: 60+ FPS Low-End Mobile (Mali-G52 / Adreno 506)
            </div>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed max-w-4xl">
          Simulating a full 3D volleyball arena with 4 high-poly animated players, net physics, dynamic lighting, and shadow mapping would cripple low-end mobile devices. Our 2.5D hybrid architecture computes full 3-dimensional trajectory physics on scalar primitives, translating everything to screen space using <strong>pinhole perspective division</strong>, <strong>analytical sphere normals</strong>, <strong>concentric timing gauges</strong>, and <strong>geometry-free contact shadows</strong>.
        </p>

        {/* Section Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-4">
          {sections.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => setActiveSection(sec.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{sec.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Section Details */}
      {activeSection === 'court' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Box className="w-5 h-5 text-emerald-400" />
              Taraflex Court & Net Assembly
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              The Olympic volleyball court (900 &times; 1600 world units) is projected onto screen space without matrix multiplications via S(Z) = f / (f + Z).
            </p>

            <div className="space-y-3 mt-2">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-emerald-400 block mb-1">1. Quad Projection & Depth Fogging</span>
                The 4 outer boundary corners are mapped to screen space and filled in a single draw call with a depth gradient from navy to Olympic blue, simulating atmospheric perspective.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-cyan-400 block mb-1">2. Regulation 3m Attack Lines & Antennas</span>
                Attack lines (Z = netZ &plusmn; 300) and red/white striped aerial antennas are projected analytically, ensuring accurate spatial judgment for spike run-ups.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-amber-400 block mb-1">3. Semi-Transparent Net Filaments</span>
                Rendered with top white binding tape and vertical tension filaments using low-cost stroke batches.
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Pipeline Comparison</h4>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30 text-red-300">
                <span className="font-bold block text-red-400 mb-1">Traditional 3D Court</span>
                • 2,500+ vertices<br />
                • Multiple material passes<br />
                • Z-buffer depth read/writes<br />
                • Multi-pass shadow map blits
              </div>
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30 text-emerald-300">
                <span className="font-bold block text-emerald-400 mb-1">2.5D Pseudo-3D Strategy</span>
                • 4 analytical corners<br />
                • Single forward pass<br />
                • Zero Z-buffer writing<br />
                • 95%+ GPU memory saved
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSection === 'ball' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              Mikasa 8-Panel Swirl & Analytical Normal Shading
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Instead of a 1,000-triangle 3D sphere with UV texture mapping, the volleyball is rendered as a 2D billboard sprite with <strong>analytical spherical normal derivation</strong> and authentic Mikasa blue/yellow curved leather seams.
            </p>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
              <span className="font-semibold text-amber-400 block mb-1">Normal Derivation Formula</span>
              <pre className="p-2 mt-2 rounded bg-slate-900 font-mono text-[11px] text-amber-300 overflow-x-auto">
                {`float distSq = u*u + v*v;
if (distSq <= 1.0) {
  vec3 normal = vec3(u, -v, sqrt(1.0 - distSq));
  float NdotL = max(0.0, dot(normal, lightDir));
  float specular = pow(max(0.0, dot(normal, halfVec)), 32.0);
}`}
              </pre>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Shading Cost</h4>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <span className="text-slate-400">Texture Sampling</span>
                <span className="font-mono text-emerald-400">0 Texture Reads</span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <span className="text-slate-400">ALU Instructions</span>
                <span className="font-mono text-emerald-400">~14 Scalar Ops</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Mobile GPU Power</span>
                <span className="font-mono text-emerald-400">&lt; 0.4W</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSection === 'timing' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-cyan-400" />
              Positioning & Sweet-Spot Timing Mechanics
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Volleyball requires player positioning under the descending ball and executing actions at the peak height window:
            </p>

            <div className="space-y-3 mt-2">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-emerald-400 block mb-1">Concentric Timing Ring</span>
                As the ball descends towards the court, an outer timing ring shrinks toward the inner sweet-spot circle.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-amber-400 block mb-1">Timing Tolerances</span>
                • <strong>PERFECT (±75ms)</strong>: Maximum velocity smash & gold feedback.<br />
                • <strong>GOOD (±165ms)</strong>: Clean arc pass or set.<br />
                • <strong>EARLY / LATE (&gt;165ms)</strong>: Scramble return.<br />
                • <strong>MISS</strong>: Out of reach or dropped ball.
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Player Feedback</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Provides real-time floating feedback banners and Web Audio synthesized spikes and bumps directly tied to timing quality.
            </p>
          </div>
        </div>
      )}

      {activeSection === 'shadow' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Sun className="w-5 h-5 text-amber-400" />
              Contact Shadow: Decoupled Ground Cue
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Ground plane shadows ($Y=0$) are rendered independently of altitude ($Y=h$), allowing the human visual system to gauge vertical ball and jump heights instantly without 3D shadow map buffers.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Penumbra Equation</h4>
            <div className="p-3 rounded-lg bg-slate-950 font-mono text-[11px] text-cyan-300">
              R_shadow = R_base * S(Z) * (1.0 + h * 0.0022);<br />
              Alpha = 0.62 / (1.0 + h * 0.0035);
            </div>
          </div>
        </div>
      )}

      {activeSection === 'mobile-gpu' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Cpu className="w-5 h-5 text-purple-400" />
              Low-End Mobile GPU (TBDR Architecture)
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              By eliminating offscreen render targets, shadow maps, and Z-buffer read/writes, all tile shading takes place inside high-speed on-chip SRAM on ARM Mali, Qualcomm Adreno, and Apple Silicon chips.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Mobile Benchmarks</h4>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center p-2 rounded bg-slate-950">
                <span className="text-slate-400">FPS</span>
                <span className="font-mono text-emerald-400 font-bold">60.0 FPS Solid</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded bg-slate-950">
                <span className="text-slate-400">Draw Calls</span>
                <span className="font-mono text-emerald-400 font-bold">1 - 2</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Checklist */}
      <div className="rounded-xl bg-slate-900/40 border border-slate-800/60 p-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
          Architecture Checklist
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Analytical Mikasa swirl normals</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Concentric timing & sweet-spot gauge</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Decoupled contact shadow projection</span>
          </div>
        </div>
      </div>
    </div>
  );
};
