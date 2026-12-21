import React, { useState } from 'react';
import { Code, Copy, Check, Terminal, FileCode } from 'lucide-react';

export const VolleyballCodeView: React.FC = () => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const snippets = [
    {
      id: 'math',
      title: 'Pseudo-3D Projection & Quadratic Landing Engine',
      filename: 'VolleyballMath.ts',
      code: `export class VolleyballMath {
  public project(x: number, y: number, z: number, width: number, height: number) {
    const relZ = z - this.config.cameraZ;
    if (relZ <= 0.1) return { screenX: -9999, screenY: -9999, scale: 0, depth: relZ };

    const scale = this.config.fov / relZ;
    const centerX = width / 2;
    const horizonY = height * this.config.horizonYRatio;

    const screenX = centerX + (x - this.config.cameraX) * scale;
    const groundScreenY = horizonY + (relZ - 2) * scale * this.config.depthSlope;
    const screenY = groundScreenY - (y - (this.config.cameraY - 3.2)) * scale;

    return { screenX, screenY, scale, depth: relZ };
  }

  public calculateLandingPoint(ball: BallState) {
    // Quadratic equation: -0.5*g*t^2 + vy*t + (y - targetY) = 0
    const a = -0.5 * 9.81;
    const b = ball.vy;
    const c = ball.y - 0.2;

    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return null;

    const timeToImpact = (-b - Math.sqrt(discriminant)) / (2 * a);
    return {
      x: ball.x + ball.vx * timeToImpact,
      z: ball.z + ball.vz * timeToImpact,
      timeToImpact,
    };
  }
}`,
    },
    {
      id: 'timing',
      title: 'Spacebar Action & Timing Error Evaluator',
      filename: 'InteractiveVolleyballSandbox.tsx',
      code: `const triggerPlayerAction = () => {
  const ball = ballRef.current;
  const player = playerRef.current;
  const math = mathRef.current;

  const distToBall = Math.hypot(player.x - ball.x, player.z - ball.z);
  const hitTiming = math.evaluateHitTiming(distToBall, ball.y + player.y, 2.2);

  if (hitTiming.quality !== 'MISS') {
    if (ball.y >= 2.0 && player.z >= -4.0) {
      // SPIKE ATTACK
      player.actionState = 'SPIKE';
      ball.vx = (Math.random() - 0.5) * 3.0 * hitTiming.factor;
      ball.vy = -1.2;
      ball.vz = 11.0 + hitTiming.factor * 5.0;
      audioEngine.playSpike();
    } else if (ball.y < 1.8) {
      // BUMP / DIG
      player.actionState = 'BUMP';
      ball.vy = 6.2 * hitTiming.factor;
      ball.vz = (player.z + 4.5) * 0.8;
      audioEngine.playBump();
    }
  }
};`,
    },
    {
      id: 'audio',
      title: 'Web Audio Synthesized Volleyball Sound Engine',
      filename: 'AudioEngine.ts',
      code: `public playSpike() {
  const t = this.ctx.currentTime;
  const osc = this.ctx.createOscillator();
  const gain = this.ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(280, t);
  osc.frequency.exponentialRampToValueAtTime(30, t + 0.18);

  gain.gain.setValueAtTime(1.0, t);
  gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

  osc.connect(gain);
  gain.connect(this.ctx.destination);

  osc.start(t);
  osc.stop(t + 0.18);
}`,
    },
  ];

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="w-full h-full bg-slate-950 p-6 flex flex-col gap-6 overflow-y-auto text-slate-100">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
        <div className="p-3 bg-purple-500/20 text-purple-400 rounded-xl border border-purple-500/30">
          <Code className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-wide">Core Engine Code Implementation</h2>
          <p className="text-xs text-slate-400">Low-Overhead TypeScript & HTML5 Canvas Source Code</p>
        </div>
      </div>

      <div className="space-y-6">
        {snippets.map((snip) => (
          <div key={snip.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800 text-xs">
              <div className="flex items-center gap-2 text-slate-300 font-mono font-bold">
                <FileCode className="w-4 h-4 text-amber-400" />
                <span>{snip.filename}</span>
                <span className="text-slate-500 font-sans font-normal">— {snip.title}</span>
              </div>

              <button
                onClick={() => handleCopy(snip.id, snip.code)}
                className="flex items-center gap-1.5 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors"
              >
                {copiedId === snip.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === snip.id ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <pre className="p-4 bg-slate-950/80 font-mono text-xs text-amber-300/90 overflow-x-auto leading-relaxed">
              <code>{snip.code}</code>
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
};
