import {
  Vector3D,
  Velocity3D,
  VolleyballEngineConfig,
  VolleyballLightingConfig,
  HitTimingQuality,
  Vector3,
  BallState
} from '../types';

export const COURT_WIDTH = 900;
export const COURT_LENGTH = 1600;
export const NET_HEIGHT = 330;
export const NET_Z = 800;
export const GRAVITY = 750;
export const BALL_RADIUS = 30;

export interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  visible: boolean;
}

export interface ShadowGeometry {
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  alpha: number;
  blur: number;
}

export class VolleyballMath {
  public config = {
    fov: 420,
    cameraX: 0,
    cameraY: 3.2,
    cameraZ: -14.5,
    horizonYRatio: 0.38,
    depthSlope: 0.65,
  };

  // Static Methods
  public static project(
    worldPos: Vector3D,
    config: VolleyballEngineConfig,
    canvasWidth: number,
    canvasHeight: number
  ): ProjectedPoint {
    const f = config.focalLength;
    const camDist = config.cameraDistanceZ ?? -260;
    const effectiveZ = worldPos.z - camDist;

    if (effectiveZ <= -f + 1.0) {
      return { x: 0, y: 0, scale: 0, visible: false };
    }

    const scale = f / (f + effectiveZ);
    const screenCenterX = canvasWidth * 0.5;
    const vanishingY = canvasHeight * config.vanishingPointY;

    const camX = config.cameraXOffset ?? 0;
    const screenX = screenCenterX + (worldPos.x - camX) * scale;
    const screenY = vanishingY + (config.cameraHeight - worldPos.y) * scale;

    let finalX = screenX;
    let finalY = screenY;

    if (config.cameraRoll && config.cameraRoll !== 0) {
      const rad = (config.cameraRoll * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rx = screenX - screenCenterX;
      const ry = screenY - vanishingY;
      finalX = screenCenterX + (rx * cos - ry * sin);
      finalY = vanishingY + (rx * sin + ry * cos);
    }

    return {
      x: finalX,
      y: finalY,
      scale,
      visible: true,
    };
  }

  public static calculateShadow(
    pos: Vector3D,
    baseRadius: number,
    config: VolleyballEngineConfig,
    lighting: VolleyballLightingConfig,
    canvasWidth: number,
    canvasHeight: number
  ): ShadowGeometry {
    const h = Math.max(0, pos.y);
    const radAzimuth = (lighting.azimuth * Math.PI) / 180;
    const radElevation = Math.max(0.15, (lighting.elevation * Math.PI) / 180);
    const shadowDisplacementFactor = 1.0 / Math.tan(radElevation);

    const groundX = pos.x + Math.cos(radAzimuth) * h * shadowDisplacementFactor * 0.28;
    const groundZ = pos.z + Math.sin(radAzimuth) * h * shadowDisplacementFactor * 0.20;

    const shadowPos: Vector3D = { x: groundX, y: 0, z: groundZ };
    const projected = this.project(shadowPos, config, canvasWidth, canvasHeight);

    const kSpread = 0.0022;
    const kFade = 0.0035;
    const spreadFactor = 1.0 + h * kSpread;
    const fadeFactor = 1.0 / (1.0 + h * kFade);

    const scaledRadius = baseRadius * projected.scale;
    const rx = scaledRadius * spreadFactor;
    const ry = scaledRadius * 0.42 * spreadFactor;

    return {
      x: projected.x,
      y: projected.y,
      radiusX: Math.max(2, rx),
      radiusY: Math.max(1, ry),
      alpha: Math.max(0.08, Math.min(0.68, 0.62 * fadeFactor)),
      blur: Math.min(22, h * 0.05),
    };
  }

  public static evaluateHitTiming(
    playerPos: Vector3D,
    ballPos: Vector3D,
    ballVel: Velocity3D,
    targetHitHeight: number = 90
  ): {
    quality: HitTimingQuality;
    distanceError: number;
    heightError: number;
    timingDeltaMs: number;
    actionText: string;
    scoreBonus: number;
    factor: number;
  } {
    const dx = playerPos.x - ballPos.x;
    const dz = playerPos.z - ballPos.z;
    const planarDist = Math.sqrt(dx * dx + dz * dz);
    const heightError = ballPos.y - targetHitHeight;

    let timingDeltaMs = 0;
    if (Math.abs(ballVel.vy) > 1e-3 && ballVel.vy < 0) {
      timingDeltaMs = ((ballPos.y - targetHitHeight) / Math.abs(ballVel.vy)) * 1000;
    } else {
      timingDeltaMs = (heightError / 200) * 1000;
    }

    const maxReach = 200;
    if (planarDist > maxReach) {
      return {
        quality: 'MISS',
        distanceError: planarDist,
        heightError,
        timingDeltaMs,
        actionText: 'OUT OF REACH!',
        scoreBonus: 0,
        factor: 0,
      };
    }

    const absTiming = Math.abs(timingDeltaMs);

    if (absTiming <= 90 && planarDist <= 110 && ballPos.y >= 25) {
      return {
        quality: 'PERFECT',
        distanceError: planarDist,
        heightError,
        timingDeltaMs,
        actionText: 'PERFECT! ⚡',
        scoreBonus: 100,
        factor: 1.0,
      };
    }

    if (absTiming <= 185 && planarDist <= 165 && ballPos.y >= 15) {
      return {
        quality: 'GOOD',
        distanceError: planarDist,
        heightError,
        timingDeltaMs,
        actionText: 'GREAT HIT! 👍',
        scoreBonus: 50,
        factor: 0.8,
      };
    }

    if (timingDeltaMs > 165 && planarDist <= maxReach) {
      return {
        quality: 'EARLY',
        distanceError: planarDist,
        heightError,
        timingDeltaMs,
        actionText: 'TOO EARLY ⏳',
        scoreBonus: 20,
        factor: 0.5,
      };
    }

    if (timingDeltaMs < -165 && planarDist <= maxReach && ballPos.y >= 15) {
      return {
        quality: 'LATE',
        distanceError: planarDist,
        heightError,
        timingDeltaMs,
        actionText: 'TOO LATE ⏱️',
        scoreBonus: 20,
        factor: 0.5,
      };
    }

    return {
      quality: 'MISS',
      distanceError: planarDist,
      heightError,
      timingDeltaMs,
      actionText: 'MISSED HIT ❌',
      scoreBonus: 0,
      factor: 0,
    };
  }

  public static solveVolleyballArc(
    startPos: Vector3D,
    targetPos: Vector3D,
    flightDuration: number,
    gravity: number,
    netZ: number,
    netHeight: number,
    requiredNetClearance: number = 25
  ): Velocity3D {
    let t = Math.max(0.35, flightDuration);
    const crossesNet = (startPos.z < netZ && targetPos.z > netZ) || (startPos.z > netZ && targetPos.z < netZ);

    if (crossesNet && Math.abs(targetPos.z - startPos.z) > 1e-3) {
      const alpha = (netZ - startPos.z) / (targetPos.z - startPos.z);
      if (alpha > 0 && alpha < 1) {
        const minNetY = netHeight + requiredNetClearance;
        const denom = 0.5 * gravity * alpha * (1 - alpha);
        const needed = minNetY - (1 - alpha) * startPos.y - alpha * targetPos.y;
        if (needed > 0 && denom > 1e-5) {
          const minT = Math.sqrt(needed / denom);
          t = Math.max(t, minT);
        }
      }
    }

    const vz = (targetPos.z - startPos.z) / t;
    const vx = (targetPos.x - startPos.x) / t;
    const vy = (targetPos.y - startPos.y + 0.5 * gravity * t * t) / t;

    return {
      vx,
      vy,
      vz,
    };
  }

  public static renderAnalyticalVolleyball(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    radius: number,
    rotation: number,
    lighting: VolleyballLightingConfig
  ) {
    if (radius <= 0.5) return;

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.clip();

    const radAz = (lighting.azimuth * Math.PI) / 180;
    const radEl = (lighting.elevation * Math.PI) / 180;
    const lightOffsetX = -Math.cos(radAz) * Math.cos(radEl) * radius * 0.45;
    const lightOffsetY = -Math.sin(radEl) * radius * 0.45;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(rotation);

    // Blue Swirl Panels
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, 0, Math.PI * 0.55);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, Math.PI, Math.PI * 1.55);
    ctx.closePath();
    ctx.fill();

    // Golden Yellow Swirl Panels
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, Math.PI * 0.55, Math.PI * 0.95);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, Math.PI * 1.55, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();

    // Leather Seams
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.lineWidth = Math.max(1, radius * 0.05);

    ctx.beginPath();
    ctx.arc(-radius * 0.3, 0, radius * 0.8, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(radius * 0.3, 0, radius * 0.8, Math.PI * 0.6, Math.PI * 1.4);
    ctx.stroke();

    ctx.restore();

    // Specular Highlight
    const grad = ctx.createRadialGradient(
      centerX + lightOffsetX,
      centerY + lightOffsetY,
      radius * 0.05,
      centerX,
      centerY,
      radius
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.15)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.55)');

    ctx.fillStyle = grad;
    ctx.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);

    ctx.restore();
  }

  // Instance methods for compatibility
  public project(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number
  ): { screenX: number; screenY: number; scale: number; depth: number } {
    const p = VolleyballMath.project(
      { x, y, z },
      {
        focalLength: this.config.fov,
        cameraHeight: this.config.cameraY * 80,
        cameraDistanceZ: this.config.cameraZ * 20,
        vanishingPointY: this.config.horizonYRatio,
        gravity: GRAVITY,
        restitution: 0.7,
        courtLength: COURT_LENGTH,
        courtWidth: COURT_WIDTH,
        netHeight: NET_HEIGHT,
        ballSpeedFactor: 1.0,
        spinInfluence: 1.0,
        courtTheme: 'indoor-arena',
      },
      width,
      height
    );
    return { screenX: p.x, screenY: p.y, scale: p.scale, depth: p.scale };
  }

  public predictBallPosition(ball: BallState, dtSec: number): Vector3 {
    return {
      x: ball.x + ball.vx * dtSec,
      y: ball.y + ball.vy * dtSec - 0.5 * 9.81 * dtSec * dtSec,
      z: ball.z + ball.vz * dtSec,
    };
  }

  public calculateLandingPoint(ball: BallState): { x: number; z: number; timeToImpact: number } | null {
    if (ball.vy >= 0 && ball.y <= 0) return { x: ball.x, z: ball.z, timeToImpact: 0 };
    const a = -0.5 * 9.81;
    const b = ball.vy;
    const c = ball.y - 0.2;
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return null;
    const t1 = (-b + Math.sqrt(discriminant)) / (2 * a);
    const t2 = (-b - Math.sqrt(discriminant)) / (2 * a);
    const timeToImpact = Math.max(t1, t2);
    if (timeToImpact < 0) return null;
    return {
      x: ball.x + ball.vx * timeToImpact,
      z: ball.z + ball.vz * timeToImpact,
      timeToImpact,
    };
  }

  public evaluateHitTiming(
    distanceToBall: number,
    ballY: number,
    targetY: number
  ) {
    return VolleyballMath.evaluateHitTiming(
      { x: 0, y: targetY, z: 0 },
      { x: distanceToBall, y: ballY, z: 0 },
      { vx: 0, vy: -5, vz: 0 }
    );
  }
}
