import React from 'react';
import { Calculator, Zap, Shield, Target, Activity } from 'lucide-react';

export const VolleyballPhysicsModel: React.FC = () => {
  return (
    <div id="volleyball-physics-model-root" className="w-full flex flex-col gap-6 text-slate-200">
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 shadow-sm backdrop-blur flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Calculator className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">
              Volleyball 2.5D Mathematical & Physics Model
            </h2>
            <p className="text-xs text-slate-400">
              Analytical Parabolic Trajectories, Sweet-Spot Timing Tolerance, and Magnus Aerodynamics
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
          {/* Formula 1: Parabolic Flight Trajectory */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-emerald-400 flex items-center gap-1.5">
              <Activity className="w-4 h-4" />
              1. 3D Parabolic Trajectory Solver
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Given launch position $(x_0, y_0, z_0)$ and target landing $(x_t, y_t, z_t)$ with flight duration $T$:
            </p>
            <div className="p-3 rounded-lg bg-slate-900 font-mono text-[11px] text-emerald-300 leading-relaxed">
              v_z = (z_t - z_0) / T<br />
              v_x = (x_t - x_0) / T<br />
              v_y = (y_t - y_0 + 0.5 * g * T^2) / T
            </div>
            <p className="text-[11px] text-slate-400">
              Guarantees clean clearance above the net (Y_net &ge; 165 + &Delta;h_margin).
            </p>
          </div>

          {/* Formula 2: Sweet-Spot Timing Window */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-1.5">
              <Target className="w-4 h-4" />
              2. Positioning & Timing Evaluation
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Evaluates planar court distance error D_planar and arrival delta time &Delta;t:
            </p>
            <div className="p-3 rounded-lg bg-slate-900 font-mono text-[11px] text-amber-300 leading-relaxed">
              D_planar = sqrt((x_player - x_ball)^2 + (z_player - z_ball)^2)<br />
              &Delta;t_arrival = (y_ball - y_sweet) / |v_y|<br />
              PERFECT: |&Delta;t| &le; 75ms AND D_planar &le; 75 units<br />
              GOOD:    |&Delta;t| &le; 165ms AND D_planar &le; 115 units
            </div>
          </div>

          {/* Formula 3: Magnus Aerodynamics */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-cyan-400 flex items-center gap-1.5">
              <Zap className="w-4 h-4" />
              3. Magnus Aerodynamic Topspin & Float
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Heavy topspin forces the spike to dive down rapidly over the blockers:
            </p>
            <div className="p-3 rounded-lg bg-slate-900 font-mono text-[11px] text-cyan-300 leading-relaxed">
              a_magnus_y = -spinX * k_magnus * 12<br />
              a_magnus_x = spinY * k_magnus * 18<br />
              dy/dt = v_y - (g + a_magnus_y) * dt
            </div>
          </div>

          {/* Formula 4: Zero-GC Ref Architecture */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-purple-400 flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              4. Zero Garbage Collection Ref Loop
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Entities are preserved inside persistent mutable references (`useRef`), executing 60 FPS physics without triggering React DOM diffing or garbage collection micro-stutter.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
