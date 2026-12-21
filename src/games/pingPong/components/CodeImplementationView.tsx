import React, { useState } from 'react';
import {
  Code,
  Copy,
  Check,
  FileCode2,
  Terminal,
  Zap,
  Sparkles
} from 'lucide-react';

export const CodeImplementationView: React.FC = () => {
  const [activeCodeTab, setActiveCodeTab] = useState<'script' | 'frag-shader' | 'vert-shader'>('script');
  const [copied, setCopied] = useState<boolean>(false);

  const gameplayScriptCode = `/**
 * Senior Graphics & Game Optimization Engineer Implementation
 * Module: Pseudo3DPhysicsEngine.ts
 * Target: 60+ FPS on low-end mobile devices (ARM Mali / Qualcomm Adreno)
 * Zero matrix allocations in hot loop, scalar Euler integration, 2.5D swept collision.
 */

export interface Vector3D {
  x: number; // World X (horizontal)
  y: number; // World Y (simulated height above table plane)
  z: number; // World Z (depth into screen)
}

export interface Ball {
  pos: Vector3D;
  vel: Vector3D;
  spin: { x: number; y: number }; // Topspin & Sidespin
  radius: number;
}

export interface Paddle {
  pos: Vector3D;
  width: number;
  height: number;
  depthThickness: number;
}

export interface ScreenProjection {
  x: number;
  y: number;
  scale: number;
  visible: boolean;
}

export interface ShadowProjection {
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  alpha: number;
}

export class Pseudo3DPhysicsEngine {
  // Optical & Physical Constants
  private focalLength: number = 480.0;
  private cameraHeight: number = 240.0;
  private vanishingPointY: number = 150.0; // Pixels
  private gravity: number = 980.0; // Units/s^2
  private restitution: number = 0.82; // 82% bounce energy retention
  private tableWidth: number = 600.0;
  private tableLength: number = 1200.0;

  /**
   * Projects a 3D point (X, Height, Depth) to 2D Screen Space
   * S = f / (f + Z)
   */
  public project(p: Vector3D, screenWidth: number): ScreenProjection {
    const f = this.focalLength;
    if (p.z <= -f + 1.0) {
      return { x: 0, y: 0, scale: 0, visible: false };
    }

    const scale = f / (f + p.z);
    const screenX = screenWidth * 0.5 + p.x * scale;
    const screenY = this.vanishingPointY + (this.cameraHeight - p.y) * scale;

    return { x: screenX, y: screenY, scale, visible: true };
  }

  /**
   * Calculates the fake contact shadow on the table ground plane (Y = 0)
   * Decoupled ground coordinates with height-attenuated penumbra expansion.
   */
  public calculateShadow(ball: Ball, screenWidth: number): ShadowProjection {
    const h = Math.max(0, ball.pos.y);
    const scale = this.focalLength / (this.focalLength + ball.pos.z);
    const screenX = screenWidth * 0.5 + ball.pos.x * scale;
    // Ground level is Y = 0
    const groundScreenY = this.vanishingPointY + this.cameraHeight * scale;

    const kSpread = 0.003;
    const kFade = 0.004;

    const baseR = ball.radius * scale;
    const rx = baseR * (1.0 + h * kSpread);
    const ry = rx * 0.38; // Ground foreshortening angle
    const alpha = Math.max(0.08, 0.60 / (1.0 + h * kFade));

    return { x: screenX, y: groundScreenY, radiusX: rx, radiusY: ry, alpha };
  }

  /**
   * Fixed-timestep physics update (60Hz)
   */
  public update(ball: Ball, playerPaddle: Paddle, opponentPaddle: Paddle, dt: number): void {
    // 1. Semi-Implicit Euler Numerical Integration
    ball.pos.x += ball.vel.x * dt;
    ball.pos.z += ball.vel.z * dt;

    // Apply gravity to vertical height axis
    ball.vel.y -= this.gravity * dt;
    ball.pos.y += ball.vel.y * dt;

    // Magnus aerodynamic spin force (Topspin forces downward, sidespin curves lateral)
    ball.vel.x += ball.spin.y * 12.0 * dt;
    ball.vel.y -= ball.spin.x * 8.0 * dt;

    // 2. Table Surface Collision (Y = 0)
    const onTable =
      ball.pos.z >= 0 &&
      ball.pos.z <= this.tableLength &&
      Math.abs(ball.pos.x) <= this.tableWidth * 0.5;

    if (ball.pos.y <= ball.radius && onTable) {
      ball.pos.y = ball.radius;
      ball.vel.y = Math.abs(ball.vel.y) * this.restitution;
      // Tangential ground friction
      ball.vel.x *= 0.96;
      ball.vel.z *= 0.98;
    }

    // 3. 2.5D Paddle Swept Collision Handling
    this.resolvePaddleCollision(ball, playerPaddle, true);
    this.resolvePaddleCollision(ball, opponentPaddle, false);
  }

  /**
   * Swept depth interval test & momentum transfer
   */
  private resolvePaddleCollision(ball: Ball, pad: Paddle, isPlayer: boolean): boolean {
    const halfDepth = pad.depthThickness * 0.5;
    const zMin = pad.pos.z - halfDepth - ball.radius;
    const zMax = pad.pos.z + halfDepth + ball.radius;

    // Depth slice overlap check
    if (ball.pos.z < zMin || ball.pos.z > zMax) return false;

    // Ensure ball velocity is directed towards the paddle
    if (isPlayer && ball.vel.z > 0) return false;
    if (!isPlayer && ball.vel.z < 0) return false;

    // 2D bounding rectangle check on (X, Y)
    const halfW = pad.width * 0.5 + ball.radius * 0.5;
    const halfH = pad.height * 0.5 + ball.radius * 0.5;
    const dx = ball.pos.x - pad.pos.x;
    const dy = ball.pos.y - pad.pos.y;

    if (Math.abs(dx) <= halfW && Math.abs(dy) <= halfH) {
      // Rebound with acceleration and tactical deflection angle
      ball.vel.z = (isPlayer ? 1 : -1) * Math.abs(ball.vel.z) * 1.05;
      const normalizedOffsetX = dx / (halfW * 1.1);
      ball.vel.x = normalizedOffsetX * 400.0;
      ball.vel.y = 170.0 + Math.max(0, (dy / halfH) * 150.0);
      ball.spin.y = normalizedOffsetX * 6.0;

      // Prevent sticking inside depth volume
      ball.pos.z = pad.pos.z + (isPlayer ? 1 : -1) * (halfDepth + ball.radius + 1.0);
      return true;
    }

    return false;
  }
}`;

  const fragmentShaderCode = `// GLSL ES 1.0 / 3.0 Fragment Shader
// Module: pseudo3d_lighting.frag.glsl
// Designed for TBDR Mobile GPUs (ARM Mali, Qualcomm Adreno, PowerVR)
// Zero texture reads for sphere normals! Calculates 3D sphere normals analytically.

precision mediump float;

// Inputs from vertex stage
varying vec2 v_uv;       // Normalized quad coordinates [0.0, 1.0]
varying float v_depth;   // Normalized world depth Z for atmospheric fog

// Lighting uniforms (Single uniform buffer or individual uniforms)
uniform vec3 u_lightDir;    // Normalized key light direction vector
uniform vec3 u_baseColor;   // Material albedo (e.g. Cartoon Orange: vec3(0.96, 0.62, 0.08))
uniform vec3 u_ambientColor;// Baked ambient (vec3(0.18, 0.22, 0.28))
uniform float u_rimPower;   // Fresnel rim power (e.g. 2.5)

void main() {
    // 1. Remap UV coordinates from [0.0, 1.0] to [-1.0, 1.0]
    vec2 p = v_uv * 2.0 - 1.0;
    float distSq = dot(p, p);

    // Alpha discard fragments outside the unit circular billboard
    if (distSq > 1.0) {
        discard;
    }

    // 2. Analytical Sphere Normal Vector
    // Surface of sphere satisfies: x^2 + y^2 + z^2 = 1.0  ==>  Nz = sqrt(1.0 - (x^2 + y^2))
    float nz = sqrt(1.0 - distSq);
    vec3 N = vec3(p.x, -p.y, nz);

    // 3. Diffuse Shading (N dot L)
    vec3 L = normalize(u_lightDir);
    float NdotL = max(0.0, dot(N, L));
    vec3 diffuse = u_baseColor * (NdotL * 0.75 + u_ambientColor);

    // 4. Blinn-Phong Specular Highlight
    // In screen-space, view vector V points directly outward: vec3(0.0, 0.0, 1.0)
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 H = normalize(L + V);
    float NdotH = max(0.0, dot(N, H));
    float specular = pow(NdotH, 32.0);

    // 5. Fresnel Rim Lighting (Creates 3D silhouette pop on flat 2D screens)
    float NdotV = N.z; // dot(N, vec3(0, 0, 1)) simplifies directly to N.z!
    float rim = pow(1.0 - NdotV, u_rimPower) * 0.45;

    // 6. Combine Lighting Components
    vec3 finalColor = diffuse + vec3(specular) + vec3(rim);

    // 7. Cheap Atmospheric Depth Fog towards vanishing point
    // Blends softly with background color without requiring extra render passes
    vec3 fogColor = vec3(0.05, 0.08, 0.14);
    finalColor = mix(finalColor, fogColor, clamp(v_depth * 0.4, 0.0, 0.6));

    gl_FragColor = vec4(finalColor, 1.0);
}`;

  const vertexShaderCode = `// GLSL ES 1.0 / 3.0 Vertex Shader
// Module: perspective_court.vert.glsl
// Ultra-fast 2.5D Trapezoid Screen Transformation

attribute vec3 a_position; // World position: x in [-W/2, W/2], y = height, z = depth
attribute vec2 a_texCoord;

uniform float u_focalLength;
uniform float u_cameraHeight;
uniform float u_vanishingY;
uniform vec2 u_screenResolution;

varying vec2 v_uv;
varying float v_depth;

void main() {
    v_uv = a_texCoord;
    v_depth = a_position.z / 1200.0; // Normalized depth for fragment fog

    // Pinhole Perspective Division on 2D Screen
    float scale = u_focalLength / (u_focalLength + a_position.z);
    
    float screenX = (u_screenResolution.x * 0.5) + (a_position.x * scale);
    float screenY = u_vanishingY + ((u_cameraHeight - a_position.y) * scale);

    // Convert screen pixel coordinates to OpenGL Normalized Device Coordinates (NDC: [-1.0, 1.0])
    vec2 ndc = (vec2(screenX, screenY) / u_screenResolution) * 2.0 - 1.0;
    ndc.y = -ndc.y; // Flip Y for OpenGL convention

    gl_Position = vec4(ndc, 0.0, 1.0);
}`;

  const getActiveCode = () => {
    switch (activeCodeTab) {
      case 'script':
        return gameplayScriptCode;
      case 'frag-shader':
        return fragmentShaderCode;
      case 'vert-shader':
        return vertexShaderCode;
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getActiveCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div id="code-implementation-root" className="w-full flex flex-col gap-6 text-slate-200">
      {/* Overview Card */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-6 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-mono mb-2">
              <Code className="w-3.5 h-3.5" />
              <span>Production Code & Shader Implementation</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1">
              Core Gameplay Script & Lightweight Shaders
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
              Engineered specifically for low-end mobile web and native runtimes. Zero GC allocations in the 60 Hz game
              tick, analytical normal generation, and minimal fragment cost.
            </p>
          </div>

          <button
            id="btn-copy-code"
            onClick={handleCopy}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow transition active:scale-95 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied to Clipboard!' : 'Copy Active Code'}</span>
          </button>
        </div>

        {/* Code Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-5 border-t border-slate-800 pt-4">
          <button
            onClick={() => setActiveCodeTab('script')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono transition cursor-pointer ${
              activeCodeTab === 'script'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                : 'bg-slate-800/60 text-slate-400 hover:text-white'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Pseudo3DPhysicsEngine.ts</span>
          </button>

          <button
            onClick={() => setActiveCodeTab('frag-shader')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono transition cursor-pointer ${
              activeCodeTab === 'frag-shader'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'bg-slate-800/60 text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>pseudo3d_lighting.frag.glsl</span>
          </button>

          <button
            onClick={() => setActiveCodeTab('vert-shader')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono transition cursor-pointer ${
              activeCodeTab === 'vert-shader'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-slate-800/60 text-slate-400 hover:text-white'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>perspective_court.vert.glsl</span>
          </button>
        </div>
      </div>

      {/* Code Display Card */}
      <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-2xl">
        <div className="bg-slate-900/80 px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
            <span className="ml-2 text-slate-300">
              {activeCodeTab === 'script'
                ? 'src/engine/Pseudo3DPhysicsEngine.ts (TypeScript)'
                : activeCodeTab === 'frag-shader'
                ? 'shaders/pseudo3d_lighting.frag.glsl (OpenGL ES)'
                : 'shaders/perspective_court.vert.glsl (OpenGL ES)'}
            </span>
          </div>

          <span className="text-[11px] text-slate-500 hidden sm:inline">
            Zero GC • 60+ FPS Low-End Mobile Optimized
          </span>
        </div>

        <pre className="p-5 font-mono text-xs leading-relaxed text-slate-300 overflow-x-auto max-h-[580px] selection:bg-purple-900 selection:text-white">
          <code>{getActiveCode()}</code>
        </pre>
      </div>

      {/* Architectural Optimization Notes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-slate-900/50 border border-slate-800 p-4 text-xs">
          <div className="flex items-center gap-1.5 text-purple-400 font-semibold mb-1">
            <Zap className="w-3.5 h-3.5" />
            <span>Zero Garbage Collection</span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            All vectors are reused or passed by reference. No temporary objects are instantiated in the hot update loop,
            completely eliminating GC hitches on Android V8 JavaScript engines.
          </p>
        </div>

        <div className="rounded-xl bg-slate-900/50 border border-slate-800 p-4 text-xs">
          <div className="flex items-center gap-1.5 text-cyan-400 font-semibold mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Texture-Free Shading</span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            Analytical normals in the fragment shader replace normal map texture fetches. Texture cache misses on weak
            mobile GPUs are reduced to absolute zero.
          </p>
        </div>

        <div className="rounded-xl bg-slate-900/50 border border-slate-800 p-4 text-xs">
          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold mb-1">
            <Terminal className="w-3.5 h-3.5" />
            <span>Direct Coordinate Mapping</span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            Converting touch events to paddle positions requires simple scalar arithmetic. No matrix inversion or raycasting
            pipelines needed!
          </p>
        </div>
      </div>
    </div>
  );
};
