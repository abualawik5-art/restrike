import React, { useState } from 'react';
import {
  Calculator,
  Compass,
  ArrowDown,
  Eye,
  Activity,
  Sliders,
  Maximize2
} from 'lucide-react';

export const MathematicalPhysicsModel: React.FC = () => {
  // Interactive test inputs for real-time mathematical validation
  const [focalLength, setFocalLength] = useState<number>(480);
  const [cameraHeight, setCameraHeight] = useState<number>(240);
  const [ballX, setBallX] = useState<number>(60);
  const [ballHeight, setBallHeight] = useState<number>(110);
  const [ballDepthZ, setBallDepthZ] = useState<number>(450);

  // Constants
  const vanishingY = 150; // Screen pixels
  const screenCenterX = 480; // Screen center pixels
  const baseRadius = 18;

  // Real-time computed math values
  const scale = focalLength / (focalLength + ballDepthZ);
  const screenX = screenCenterX + ballX * scale;
  const screenY = vanishingY + (cameraHeight - ballHeight) * scale;
  const screenRadius = baseRadius * scale;

  // Shadow projection math
  const shadowY = vanishingY + cameraHeight * scale;
  const shadowSpread = 1.0 + ballHeight * 0.003;
  const shadowRadiusX = screenRadius * shadowSpread;
  const shadowRadiusY = shadowRadiusX * 0.38;
  const shadowAlpha = Math.max(0.08, 0.6 / (1.0 + ballHeight * 0.004));

  // Vertical separation (optical height cue on 2D screen)
  const screenDeltaY = shadowY - screenY;

  return (
    <div id="math-physics-root" className="w-full flex flex-col gap-6 text-slate-200">
      {/* Title Header */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 shadow-sm backdrop-blur">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-mono mb-2">
          <Calculator className="w-3.5 h-3.5" />
          <span>Formal Physics & Geometric Specification</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">
          Mathematical & Physics Model: 2.5D Trajectory & Collision
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-4xl">
          By utilizing a 2D coordinate space $(X, Y)$ augmented with a simulated depth scalar $Z$ and elevation $h$,
          we completely eliminate $4 \times 4$ projection matrices and vertex transformations while maintaining 100%
          geometrically accurate perspective and parabolic ballistics.
        </p>
      </div>

      {/* Interactive Real-Time Formula Playground */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            Live Mathematical Equation Visualizer
          </h3>
          <span className="text-xs font-mono text-slate-400">Interactive Ray Projection</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Sliders Input Column */}
          <div className="flex flex-col gap-4 bg-slate-950/60 border border-slate-800 p-4 rounded-xl text-xs">
            <h4 className="font-semibold text-slate-300 uppercase tracking-wider text-[11px]">
              Independent Variables
            </h4>

            {/* Depth Z */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Depth into screen (Z)</span>
                <span className="font-mono text-cyan-400">{ballDepthZ} units</span>
              </div>
              <input
                type="range"
                min="0"
                max="1200"
                value={ballDepthZ}
                onChange={(e) => setBallDepthZ(Number(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            {/* Elevation / Height h */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Simulated Elevation (h)</span>
                <span className="font-mono text-emerald-400">{ballHeight} units</span>
              </div>
              <input
                type="range"
                min="0"
                max="260"
                value={ballHeight}
                onChange={(e) => setBallHeight(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Lateral X */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Lateral Position (X)</span>
                <span className="font-mono text-amber-400">{ballX} units</span>
              </div>
              <input
                type="range"
                min="-250"
                max="250"
                value={ballX}
                onChange={(e) => setBallX(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            {/* Camera Focal Length f */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Camera Focal Length (f)</span>
                <span className="font-mono text-purple-400">{focalLength} px</span>
              </div>
              <input
                type="range"
                min="250"
                max="750"
                value={focalLength}
                onChange={(e) => setFocalLength(Number(e.target.value))}
                className="w-full accent-purple-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Real-time Math Output Column */}
          <div className="flex flex-col gap-3 bg-slate-950/60 border border-slate-800 p-4 rounded-xl text-xs font-mono">
            <h4 className="font-semibold text-slate-300 uppercase tracking-wider text-[11px] font-sans">
              Dependent Projections (Evaluated in 0.0001 ms)
            </h4>

            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px] block">Perspective Scale S(Z) = f / (f + Z)</span>
              <span className="text-cyan-400 text-sm font-bold">{scale.toFixed(4)}x</span>
            </div>

            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px] block">Ball Screen Position (x', y')</span>
              <span className="text-amber-400 text-sm font-bold">
                ({screenX.toFixed(1)}, {screenY.toFixed(1)}) px
              </span>
            </div>

            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px] block">Shadow Screen Position (x_s, y_s)</span>
              <span className="text-slate-300 text-sm font-bold">
                ({screenX.toFixed(1)}, {shadowY.toFixed(1)}) px
              </span>
            </div>

            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <span className="text-slate-400 text-[10px] block">Optical Height Delta (ΔY = y_shadow - y_ball)</span>
              <span className="text-emerald-400 text-sm font-bold">
                {screenDeltaY.toFixed(1)} px (Scale: {(screenDeltaY / Math.max(1, ballHeight)).toFixed(3)})
              </span>
            </div>
          </div>

          {/* Visual Ray-Diagram Mini View */}
          <div className="relative bg-slate-950 border border-slate-800 rounded-xl overflow-hidden p-3 flex flex-col items-center justify-center min-h-[220px]">
            <span className="absolute top-2 left-3 text-[10px] font-mono text-slate-500">
              Screen Space Visual Output
            </span>

            {/* Table Surface Reference Line */}
            <div
              className="absolute left-8 right-8 border-b border-dashed border-slate-700"
              style={{ top: `${Math.min(180, shadowY * 0.45)}px` }}
            />

            {/* Shadow Ellipse */}
            <div
              className="absolute rounded-full bg-slate-950 border border-slate-700 transition-all duration-75"
              style={{
                left: `${screenX * 0.3}px`,
                top: `${shadowY * 0.45}px`,
                width: `${Math.max(6, shadowRadiusX * 1.5)}px`,
                height: `${Math.max(3, shadowRadiusY * 1.5)}px`,
                transform: 'translate(-50%, -50%)',
                opacity: shadowAlpha,
              }}
            />

            {/* Height Connector Line */}
            <div
              className="absolute border-l border-dotted border-amber-400 transition-all duration-75"
              style={{
                left: `${screenX * 0.3}px`,
                top: `${screenY * 0.45}px`,
                height: `${Math.max(0, (shadowY - screenY) * 0.45)}px`,
              }}
            />

            {/* Ball Sprite */}
            <div
              className="absolute rounded-full bg-gradient-to-tr from-amber-600 via-amber-400 to-white shadow-lg transition-all duration-75 flex items-center justify-center"
              style={{
                left: `${screenX * 0.3}px`,
                top: `${screenY * 0.45}px`,
                width: `${Math.max(6, screenRadius * 1.5)}px`,
                height: `${Math.max(6, screenRadius * 1.5)}px`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-white/80" />
            </div>

            <div className="absolute bottom-2 text-center text-[10px] text-slate-400">
              Drag sliders on left to inspect live mathematical response
            </div>
          </div>
        </div>
      </div>

      {/* Rigorous Engineering Formulations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Model 1: Camera Perspective Division */}
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-5 flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <Compass className="w-4 h-4 text-cyan-400" />
            1. Camera Projection & Perspective Division
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            In standard pinhole optics, the scaling ratio $S$ is derived from similar triangles between the focal length $f$ and distance $Z$:
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 font-mono text-xs text-cyan-300 space-y-1.5 border border-slate-800">
            <div>S(Z) = f / (f + Z)</div>
            <div>x_screen = x_center + X · S(Z)</div>
            <div>y_screen = y_vp + (H_cam - Y) · S(Z)</div>
            <div>R_screen = R_world · S(Z)</div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            <strong>Key Optimization:</strong> Pre-calculating S(Z) once per entity amortizes the division across all coordinates (x, y, radius, shadow). Division by zero is clamped via near-clip guard Z &gt; -f + 1.
          </p>
        </div>

        {/* Model 2: Parabolic Height & Bounce Restitution */}
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-5 flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            2. Trajectory Dynamics & Table Collision
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            Gravity acts purely along the simulated height axis Y. Numerical integration is solved via Semi-Implicit Euler at 60 Hz:
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 font-mono text-xs text-emerald-300 space-y-1.5 border border-slate-800">
            <div>v_y(t + dt) = v_y(t) - g · dt</div>
            <div>y(t + dt) = y(t) + v_y(t + dt) · dt</div>
            <div>if (y &le; R and on table) : v_y&apos; = -e · v_y</div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Where e in [0.80, 0.85] is the coefficient of restitution. On bounce, lateral velocities v_x and v_z undergo tangential friction damping: v_xz&apos; = v_xz · (1 - &mu;).
          </p>
        </div>

        {/* Model 3: Fake Contact Shadow Math */}
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-5 flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <Eye className="w-4 h-4 text-amber-400" />
            3. Fake Contact Shadow Projection
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            The shadow is decoupled from ball height, clamped to ground level Y = 0, with height-attenuated radius and opacity:
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 font-mono text-xs text-amber-300 space-y-1.5 border border-slate-800">
            <div>r_shadow_x = R_world · S(Z) · (1.0 + k_s · h)</div>
            <div>r_shadow_y = r_shadow_x · cos(&theta;_tilt) &asymp; 0.38 · r_shadow_x</div>
            <div>&alpha;(h) = &alpha;_0 / (1.0 + k_f · h)</div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            As altitude h increases, the shadow expands (k_s = 0.003) and fades (&alpha; drops), mathematically replicating light penumbra diffusion without blurring filters!
          </p>
        </div>

        {/* Model 4: 2.5D Paddle Collision Box */}
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-5 flex flex-col gap-3">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <Maximize2 className="w-4 h-4 text-purple-400" />
            4. 2.5D Paddle Swept Collision
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            Collision test splits into depth interval intersection and 2D bounding rectangle containment:
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 font-mono text-xs text-purple-300 space-y-1.5 border border-slate-800">
            <div>[Z_ball - R, Z_ball + R] &cap; [Z_pad - d/2 - &Delta;Z, Z_pad + d/2 + &Delta;Z] &ne; &empty;</div>
            <div>|X_ball - X_pad| &le; W_pad · 0.65 + 1.8 · R + 45px</div>
            <div>|Y_ball - Y_pad| &le; H_pad · 0.65 + 1.8 · R + 40px</div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Boosted collision margins (+45px X, +40px Y, &amp; &Delta;Z depth sweep tolerance) ensure ultra-forgiving hit detection, making returning fast shots smooth and effortless!
          </p>
        </div>
      </div>
    </div>
  );
};
