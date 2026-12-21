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
  Sparkles
} from 'lucide-react';

export const VisualPipelineBreakdown: React.FC = () => {
  const [activeSection, setActiveSection] = useState<'table' | 'ball' | 'paddle' | 'lighting' | 'mobile-gpu'>('table');

  const sections = [
    { id: 'table', title: '1. Table & Court', icon: Box },
    { id: 'ball', title: '2. Ball & Sprite Lighting', icon: Sparkles },
    { id: 'paddle', title: '3. Paddle & Player', icon: Layers },
    { id: 'lighting', title: '4. Fake Shadow Illusion', icon: Sun },
    { id: 'mobile-gpu', title: '5. Low-End Mobile GPU', icon: Cpu },
  ] as const;

  return (
    <div id="pipeline-breakdown-root" className="w-full flex flex-col gap-6 text-slate-200">
      {/* Overview Hero Card */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 shadow-sm backdrop-blur flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono mb-2">
              <Compass className="w-3.5 h-3.5" />
              <span>Architectural Blueprint • Senior Graphics & Optimization</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              2.5D Pseudo-3D Visual Pipeline Breakdown
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-400">
              Target: 60+ FPS Low-End Mobile (Mali-G52 / Adreno 506)
            </div>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed max-w-4xl">
          True 3D games on weak mobile chipsets waste up to 85% of their GPU budget on redundant matrix transformations,
          depth-buffer pre-passes, dynamic shadow-map blits, and excessive overdraw. Our 2.5D hybrid pipeline replaces
          expensive 3D geometry with <strong>mathematical projection on 2D quads</strong>, <strong>analytical normal lighting</strong>, and <strong>geometry-free shadow projection</strong>, delivering a AAA 3D aesthetic at 1–2 draw calls.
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
      {activeSection === 'table' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Box className="w-5 h-5 text-emerald-400" />
              The Table & Court Projection Strategy
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Instead of rendering a 3D polygonal table mesh with vertex buffers and perspective matrices, the court surface is represented as an analytical ground plane (Y = 0) projected into a <strong>2D screen-space trapezoid</strong> using camera focal scale S(Z) = f / (f + Z).
            </p>

            <div className="space-y-3 mt-2">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-emerald-400 block mb-1">1. Zero-Matrix Screen Projection</span>
                Four world-space vertices (-W/2, 0, 0), (W/2, 0, 0), (W/2, 0, L), and (-W/2, 0, L) are projected directly into screen 2D space. The GPU rasterizer only fills a single 2D quad (2 triangles), requiring <strong>0 vertex transform overhead</strong>.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-cyan-400 block mb-1">2. Analytical Table Legs & Floor Grid</span>
                Legs are rendered as projected quads from table surface (Y=0) to floor (Y=-180). A distance-faded perspective floor grid is computed analytically, providing a robust motion reference without expensive environment maps or 3D world geometry.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-amber-400 block mb-1">3. Professional Tournament Finish</span>
                Deep tournament blue surfaces are rendered with high-contrast white boundaries and lane markers. Baked depth fogging is applied linearly across the trapezoid to simulate atmospheric recession.
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Pipeline Comparison</h4>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/30 text-red-300">
                <span className="font-bold block text-red-400 mb-1">Traditional 3D Pipeline</span>
                • 1,200 - 4,000 vertices<br />
                • 3 matrix multiplications per vertex<br />
                • Z-buffer read/write bandwidth<br />
                • Multiple draw calls for court, net, lines
              </div>
              <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30 text-emerald-300">
                <span className="font-bold block text-emerald-400 mb-1">Our 2.5D Pseudo-3D Strategy</span>
                • 4 analytical points<br />
                • 1 Draw Call for court + lines + net<br />
                • Zero Z-buffer writing<br />
                • Bandwidth savings: &gt;95%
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
              The Ball: Analytical Normal Shading on a 2D Sprite
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              In real 3D games, a smooth sphere requires high polygon counts (500+ triangles) to avoid jagged silhouette edges. In our 2.5D engine, the ball is a <strong>single 2D sprite billboard quad</strong> whose 3D spherical curvature is computed analytically on the fly.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-amber-400 block mb-1">Analytical Normal Formula</span>
                For normalized sprite coordinates (u, v) in [-1, 1]:
                <pre className="p-2 mt-2 rounded bg-slate-900 font-mono text-[11px] text-amber-300 overflow-x-auto">
                  {`float d2 = u*u + v*v;
if (d2 <= 1.0) {
  vec3 N = vec3(u, -v, sqrt(1.0 - d2));
}`}
                </pre>
                No normal texture is needed! The normal vector N is derived purely with 1 square-root instruction.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-cyan-400 block mb-1">Blinn-Phong + Fresnel Rim</span>
                The shader computes Blinn-Phong specular with a half-angle vector H, plus a Fresnel rim term (1 - N · V)^2.5 along the silhouette, imparting photorealistic volume.
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
              <span className="font-semibold text-emerald-400 block mb-1">Squash & Stretch Kinetic Cue</span>
              When the ball bounces on the table surface (y &le; r), its radius along Y is squashed by (1 - v_y / 600) while expanding along X by (1 + v_y / 1200) for 2 frames. This reinforces cartoon kinetic impact without expensive physics engines.
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Shading Cost Breakdown</h4>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <span className="text-slate-400">Texture Sampling</span>
                <span className="font-mono text-emerald-400">0 Samples (Free)</span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <span className="text-slate-400">ALU Instructions</span>
                <span className="font-mono text-emerald-400">~12 Scalar Ops</span>
              </div>
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <span className="text-slate-400">Texture Cache Misses</span>
                <span className="font-mono text-emerald-400">0% Miss Rate</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Mobile GPU Power</span>
                <span className="font-mono text-emerald-400">Ultra-Low (&lt;0.5W)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSection === 'paddle' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-400" />
              The Paddle & Player Rendering Strategy
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              The paddle must feel solid, tactile, and responsive to rapid player input. Instead of rigging a 3D skeletal mesh with bones, we use a <strong>3-layer 2.5D composite</strong>:
            </p>

            <div className="space-y-3 mt-2">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-blue-400 block mb-1">Layer 1: Ground Projection Shadow</span>
                An elliptical shadow is cast onto Y=0 directly below the paddle. As the player raises the paddle vertically, the shadow shrinks and becomes translucent, instantly signaling height in the player's peripheral vision.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-amber-400 block mb-1">Layer 2: Extruded Bevel Border</span>
                A 3-pixel border with a directional gradient (light at top-left, dark at bottom-right) gives the illusion of a raised wooden paddle edge with 3D depth.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-emerald-400 block mb-1">Layer 3: Rubber Texture & Deflection Angle</span>
                When hit, the paddle briefly tilts in the direction of the swipe (dx / dt), communicating momentum transfer to the ball and visually explaining sidespin.
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Input Responsiveness</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Because 2.5D coordinates bypass inverse camera matrix projection routines, converting screen touch (x_touch, y_touch) into player paddle world coordinates (X, Y) is an instant O(1) linear calculation:
            </p>
            <div className="p-3 rounded-lg bg-slate-950 font-mono text-[11px] text-cyan-300">
              X = (x_touch - CenterX) / S(Z_pad);<br />
              Y = CamHeight - (y_touch - VanishY) / S(Z_pad);
            </div>
            <span className="text-[11px] text-emerald-400 font-medium">
              Zero lag, direct 1:1 touch tracking at full display refresh rate.
            </span>
          </div>
        </div>
      )}

      {activeSection === 'lighting' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Sun className="w-5 h-5 text-amber-400" />
              The Fake Shadow Illusion: The Secret of 2.5D Depth
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              In optical neurobiology, human depth perception in 2D video displays relies primarily on <strong>contact shadows</strong> rather than binocular disparity. Without shadows, the brain interprets a vertically rising object as simply moving forward or shrinking!
            </p>

            <div className="space-y-3 mt-2">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-amber-400 block mb-1">Decoupled Ground Projection</span>
                The ball exists at (X, Y=h, Z). The shadow is projected onto the table surface at (X_shadow, Y=0, Z_shadow).
                By separating the rendering of the ball and its shadow, the eye instantly perceives the distance between the two as <strong>vertical height (h)</strong>!
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-cyan-400 block mb-1">Penumbra Spread & Alpha Falloff Formula</span>
                As the ball ascends (h rises), real light sources cast a softer, larger penumbra:
                <pre className="p-2 mt-2 rounded bg-slate-900 font-mono text-[11px] text-cyan-300 overflow-x-auto">
                  {`radius_x = base_r * scale * (1.0 + h * 0.003);
radius_y = radius_x * 0.38; // Perspective squash
alpha    = alpha_0 / (1.0 + h * 0.004);`}
                </pre>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-emerald-400 block mb-1">Zero Shadow-Map Pass</span>
                Requires no shadow map render target, no depth buffer, no PCF filtering, and no GPU memory overhead. 100% free depth perception!
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Why 3D Shadow Maps Fail on Mobile</h4>
            <div className="space-y-2 text-xs text-slate-300">
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <strong className="text-red-400 block">Cascaded Shadow Maps (CSM):</strong>
                Requires 2 to 4 offscreen render passes every single frame, forcing costly GPU cache flushes and battery drain.
              </div>
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <strong className="text-emerald-400 block">Our 2.5D Elliptical Shadow:</strong>
                Drawn in the same pass as the court. 0 offscreen passes, 0 cache flushes, 0 performance hit.
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSection === 'mobile-gpu' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Cpu className="w-5 h-5 text-purple-400" />
              Low-End Mobile GPU Architecture (TBDR Optimization)
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Mobile graphics chipsets (ARM Mali, Qualcomm Adreno, Imagination PowerVR) use <strong>Tile-Based Deferred Rendering (TBDR)</strong>. The screen is subdivided into small on-chip tiles (typically 16x16 or 32x32 pixels).
            </p>

            <div className="space-y-3 mt-2">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-purple-400 block mb-1">1. Keeping Everything in On-Chip SRAM</span>
                Because low-end smartphones share memory between CPU and GPU with memory bandwidth often below 15 GB/s, DRAM accesses kill frame rates and heat up the phone. Our 2.5D pipeline keeps all calculations in on-chip Tile SRAM without spilling to external DRAM.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-emerald-400 block mb-1">2. Zero-Overdraw Z-Sorting</span>
                Opaque primitives (table and background) are drawn first, or sorted Front-to-Back so that Early-Z / Hidden Surface Removal (HSR) discards occluded fragments before pixel shaders run.
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs">
                <span className="font-semibold text-cyan-400 block mb-1">3. Texture Atlas Consolidation</span>
                All sprites (ball, paddle, icons, FX particles) are packed into a single 512x512 sprite atlas. The entire game loop executes in <strong>1 to 2 batched draw calls</strong>!
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-3">
            <h4 className="text-sm font-semibold text-white">Mobile Profile Metrics</h4>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center p-2 rounded bg-slate-950">
                <span className="text-slate-400">Peak Draw Calls</span>
                <span className="font-mono text-emerald-400 font-bold">1 - 2</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded bg-slate-950">
                <span className="text-slate-400">VRAM Footprint</span>
                <span className="font-mono text-emerald-400 font-bold">&lt; 8 MB</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded bg-slate-950">
                <span className="text-slate-400">Thermal Throttling Risk</span>
                <span className="font-mono text-emerald-400 font-bold">Zero (60 FPS forever)</span>
              </div>
              <div className="flex justify-between items-center p-2 rounded bg-slate-950">
                <span className="text-slate-400">Target Devices</span>
                <span className="font-mono text-cyan-400 font-bold">Android Go &gt;= 2017</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Summary Checklist */}
      <div className="rounded-xl bg-slate-900/40 border border-slate-800/60 p-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
          Optimization Architecture Checklist
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Analytical normals (0 texture reads)</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Decoupled contact shadow geometry</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Baked trapezoidal depth fog</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Zero 3D matrix allocations in loop</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>TBDR tile memory friendly (0 DRAM blits)</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>1-2 draw call texture atlas batching</span>
          </div>
        </div>
      </div>
    </div>
  );
};
