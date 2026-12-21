import { Vector3D, Velocity3D, EngineConfig, LightingConfig } from '../types';

/**
 * Senior Graphics & Game Optimization:
 * Mathematical & Physics transformations for 2.5D Pseudo-3D simulation.
 * Minimizes CPU cycles and avoids matrix allocation overhead by using scalar Math functions.
 */

export interface ProjectedPoint {
  x: number; // Pixel X on canvas
  y: number; // Pixel Y on canvas
  scale: number; // Perspective scale multiplier (f / (f + z))
  visible: boolean; // False if behind camera near clip
}

export interface ShadowGeometry {
  x: number; // Canvas X center
  y: number; // Canvas Y center
  radiusX: number; // Scaled horizontal radius
  radiusY: number; // Perspective-squashed vertical radius
  alpha: number; // Attenuated opacity (fades as ball elevates)
  blur: number; // Visual soft-shadow spread
}

export class Pseudo3DMath {
  /**
   * Project a 3D point (X, Height, Depth) to 2D screen coordinates.
   * Camera is positioned at (0, cameraHeight, -focalLength) looking down the +Z axis.
   */
  public static project(
    worldPos: Vector3D,
    config: EngineConfig,
    canvasWidth: number,
    canvasHeight: number
  ): ProjectedPoint {
    const f = config.focalLength;
    const tableZOffset = config.tableZOffset ?? 0;
    const z = worldPos.z + tableZOffset;

    // Near-plane clipping to prevent division by zero or flipping behind the camera
    if (z <= -f + 1.0) {
      return { x: 0, y: 0, scale: 0, visible: false };
    }

    // Perspective scale calculation: S = f / (f + Z)
    const scale = f / (f + z);

    // Screen projection origins
    const screenCenterX = canvasWidth * 0.5;
    const vanishingY = canvasHeight * config.vanishingPointY;

    // Horizontal mapping: centers around screen center with camera manual panning
    const camX = config.cameraXOffset ?? 0;
    const screenX = screenCenterX + (worldPos.x - camX) * scale;

    // Vertical mapping: table surface baseline descends with perspective scale,
    // while height (Y) lifts the object upwards (-Y on screen coordinate system)
    const screenY = vanishingY + (config.cameraHeight - worldPos.y) * scale;

    // Apply Camera Roll / Tilt Side rotation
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

  /**
   * Calculate fake contact shadow on the table surface (Y=0) directly beneath the ball.
   * Uses elevation 'h' to dynamically expand shadow size (penumbra blur) and attenuate alpha.
   */
  public static calculateShadow(
    ballPos: Vector3D,
    ballRadius: number,
    config: EngineConfig,
    lighting: LightingConfig,
    canvasWidth: number,
    canvasHeight: number
  ): ShadowGeometry {
    const h = Math.max(0, ballPos.y); // Height above table
    const f = config.focalLength;
    const z = ballPos.z;
    const scale = f / (f + z);

    // Light directional displacement for shadow casting
    const radAzimuth = (lighting.azimuth * Math.PI) / 180;
    const radElevation = Math.max(0.1, (lighting.elevation * Math.PI) / 180);
    const shadowDisplacementFactor = 1.0 / Math.tan(radElevation);

    // Ground position offset caused by light source angle
    const groundX = ballPos.x + Math.cos(radAzimuth) * h * shadowDisplacementFactor * 0.35;
    const groundZ = ballPos.z + Math.sin(radAzimuth) * h * shadowDisplacementFactor * 0.25;

    // Project the shadow position onto the table plane (Y=0)
    const shadowPos: Vector3D = { x: groundX, y: 0, z: groundZ };
    const projected = this.project(shadowPos, config, canvasWidth, canvasHeight);

    // Height attenuation coefficients (calibrated for natural optical depth cue)
    const kSpread = 0.003; // Radius spreads slightly with height
    const kFade = 0.004; // Opacity drops as altitude increases

    const spreadFactor = 1.0 + h * kSpread;
    const fadeFactor = 1.0 / (1.0 + h * kFade);

    const baseRadius = ballRadius * scale;
    const rx = baseRadius * spreadFactor;
    // Perspective foreshortening flattens the circle into an ellipse on the ground plane
    const ry = baseRadius * 0.38 * spreadFactor;

    return {
      x: projected.x,
      y: projected.y,
      radiusX: Math.max(2, rx),
      radiusY: Math.max(1, ry),
      alpha: Math.max(0.08, Math.min(0.65, 0.6 * fadeFactor)),
      blur: Math.min(16, h * 0.04),
    };
  }

  /**
   * Fast 2.5D Swept AABB & Sphere collision test against paddle.
   * Checks depth slice overlap Z in [z_pad - d/2, z_pad + d/2]
   * combined with width X and height Y bounding check.
   * Expanded collision area and generous hit tolerances make returning and hitting the ball smooth and effortless.
   */
  public static checkPaddleCollision(
    ballPos: Vector3D,
    ballRadius: number,
    ballVel: Velocity3D,
    paddlePos: Vector3D,
    paddleWidth: number,
    paddleHeight: number,
    paddleDepth: number
  ): { hit: boolean; normalX: number; normalY: number; normalZ: number } {
    // Continuous swept depth (Z) tolerance ensures high-speed or frame-delta balls never tunnel past the paddle
    const halfDepth = paddleDepth * 0.7;
    // Generous Z sweep tolerance for ultra-forgiving depth catches
    const sweepToleranceZ = Math.max(35, Math.abs(ballVel.vz) * 0.08);
    const zMin = paddlePos.z - halfDepth - ballRadius - sweepToleranceZ;
    const zMax = paddlePos.z + halfDepth + ballRadius + sweepToleranceZ;

    if (ballPos.z < zMin || ballPos.z > zMax) {
      return { hit: false, normalX: 0, normalY: 0, normalZ: 0 };
    }

    // Check moving direction: ensure ball is moving towards the paddle face
    const isMovingTowardsPaddle =
      (ballPos.z < paddlePos.z && ballVel.vz > 0) ||
      (ballPos.z > paddlePos.z && ballVel.vz < 0);

    if (!isMovingTowardsPaddle) {
      return { hit: false, normalX: 0, normalY: 0, normalZ: 0 };
    }

    // Check Width (X) and Height (Y) bounding overlap with extra generous collision area margins
    // Boosted margin padding (+ ballRadius * 1.8 + 45px for width, + ballRadius * 1.8 + 40px for height)
    // makes hitting the ball significantly easier and more forgiving!
    const halfWidth = paddleWidth * 0.65 + ballRadius * 1.8 + 45;
    const halfHeight = paddleHeight * 0.65 + ballRadius * 1.8 + 40;

    const dx = ballPos.x - paddlePos.x;
    const dy = ballPos.y - paddlePos.y;

    if (Math.abs(dx) <= halfWidth && Math.abs(dy) <= halfHeight) {
      // Calculate contact normal based on hit offset from paddle center
      const normalX = dx / (halfWidth * 1.15);
      const normalY = dy / (halfHeight * 1.15);
      const normalZ = ballVel.vz > 0 ? -1 : 1;

      return { hit: true, normalX, normalY, normalZ };
    }

    return { hit: false, normalX: 0, normalY: 0, normalZ: 0 };
  }

  /**
   * Predictive Trajectory Solver:
   * Forecasts the exact 3D position (X, Y) where the ball will arrive at target plane Z.
   * Runs forward discrete integration taking into account velocity, gravity, table surface bounces,
   * ground floor bounces for wide side balls, spin curvature, and lateral wall damping.
   * Allows full lateral reach so side balls are never out of reach.
   */
  public static predictTrajectoryIntercept(
    ballPos: Vector3D,
    ballVel: Velocity3D,
    spin: { spinX: number; spinY: number },
    targetZ: number,
    config: EngineConfig,
    maxSimSteps: number = 48
  ): { targetX: number; targetY: number; timeToArrival: number; willReach: boolean } {
    const dz = targetZ - ballPos.z;
    if (dz * ballVel.vz <= 0 || Math.abs(ballVel.vz) < 1e-4) {
      return { targetX: ballPos.x, targetY: Math.max(20, ballPos.y), timeToArrival: 0, willReach: false };
    }

    const totalTime = dz / ballVel.vz;
    if (totalTime <= 0 || totalTime > 4.0) {
      return { targetX: ballPos.x, targetY: Math.max(20, ballPos.y), timeToArrival: 0, willReach: false };
    }

    const steps = Math.min(maxSimSteps, Math.max(12, Math.round(totalTime * 60)));
    const dt = totalTime / steps;

    let simX = ballPos.x;
    let simY = ballPos.y;
    let simZ = ballPos.z;
    let simVx = ballVel.vx;
    let simVy = ballVel.vy;
    let simVz = ballVel.vz;
    const halfTableW = config.tableWidth * 0.5;

    for (let i = 0; i < steps; i++) {
      simVx += spin.spinY * config.spinInfluence * 15 * dt;
      simX += simVx * dt;
      simZ += simVz * dt;

      simVy -= config.gravity * dt;
      simY += simVy * dt;

      // Table bounce simulation (Y <= 18 on table) or ground bounce (Y <= -40 outside table)
      const onTable = simZ >= 0 && simZ <= config.tableLength && Math.abs(simX) <= halfTableW * 1.08;
      const surfaceY = onTable ? 18 : -40;

      if (simY <= surfaceY) {
        simY = surfaceY;
        simVy = Math.abs(simVy) * (onTable ? config.restitution : config.restitution * 0.9);
        simVx *= 0.96;
      }

      // Lateral boundary damping - synchronized with engine's 0.75 * tableWidth
      const wallLimitX = config.tableWidth * 0.75;
      if (Math.abs(simX) > wallLimitX) {
        simVx = -simVx * 0.85;
        simX = Math.sign(simX) * wallLimitX;
      }
    }

    // Extended lateral paddle reach allows intercepting wide side balls right up to outer boundaries
    const maxPaddleReachX = config.tableWidth * 0.78;
    const boundedX = Math.max(-maxPaddleReachX, Math.min(maxPaddleReachX, simX));
    const boundedY = Math.max(15, Math.min(220, simY));

    return {
      targetX: boundedX,
      targetY: boundedY,
      timeToArrival: totalTime,
      willReach: true,
    };
  }

  /**
   * Perfect Return Shot Calculator (Regular Rally):
   * Ping Pong Rule: In regular rally play, the ball is struck directly across the net,
   * clearing the net at a steady, consistent height and landing cleanly on the opponent's table half.
   * Uses an exact closed-form analytical formula (zero loops, zero allocations) for ultra-fast performance on low-end devices.
   */
  public static calculatePerfectReturnVelocity(
    startPos: Vector3D,
    aimX: number,
    aimZ: number,
    towardOpponent: boolean,
    config: EngineConfig,
    spinY: number = 0,
    rallyCount: number = 0,
    forcedShotType?: 'power_drive' | 'topspin_loop' | 'controlled_arc'
  ): Velocity3D & { shotType: 'power_drive' | 'topspin_loop' | 'controlled_arc' } {
    const netZ = config.tableLength * 0.5;
    const netHeight = (config.netHeight ?? 38) * (config.netHeightMultiplier ?? 1.0);
    const g = config.gravity;

    // Determine shot style: fast low drive, topspin loop, or high tactical arc
    let style: 'power_drive' | 'topspin_loop' | 'controlled_arc';
    if (forcedShotType) {
      style = forcedShotType;
    } else if (rallyCount % 3 === 0) {
      style = 'power_drive';
    } else if (rallyCount % 3 === 1) {
      style = 'topspin_loop';
    } else {
      style = 'controlled_arc';
    }

    let netClearanceMargin = 8;
    let speedMult = 1.0;

    switch (style) {
      case 'power_drive':
        speedMult = 1.25;
        netClearanceMargin = 10.0;
        break;
      case 'topspin_loop':
        speedMult = 1.05;
        netClearanceMargin = 18.0;
        break;
      case 'controlled_arc':
        speedMult = 0.95;
        netClearanceMargin = 26.0;
        break;
    }

    // Geometry ratio of net distance relative to full target distance
    const dzFull = aimZ - startPos.z;
    const dzNet = netZ - startPos.z;
    const baseVz = towardOpponent ? 780 : -680;
    const rawVz = baseVz * (config.ballSpeedFactor ?? 1.0) * speedMult;
    const timeToBounce = Math.max(0.08, Math.abs(dzFull / rawVz));

    const targetNetY = netHeight + netClearanceMargin;
    const timeToNet = Math.max(0.04, Math.abs(dzNet / rawVz));

    // Calculate required vertical velocity to ensure clean net clearance and consistent table bounce landing
    const vyForNet = (targetNetY - startPos.y + 0.5 * g * timeToNet * timeToNet) / timeToNet;
    const vyForTable = (18 - startPos.y + 0.5 * g * timeToBounce * timeToBounce) / timeToBounce;

    const chosenVy = Math.max(vyForNet, vyForTable);
    const finalVy = Math.max(90, Math.min(360, chosenVy));

    // Spin drift compensation (Magnus effect)
    const spinAccelX = spinY * (config.spinInfluence ?? 1.2) * 15;
    const spinDriftX = 0.5 * spinAccelX * timeToBounce * timeToBounce;
    const vx = (aimX - startPos.x - spinDriftX) / timeToBounce;

    return {
      vx: Math.max(-650, Math.min(650, vx)),
      vy: finalVy,
      vz: rawVz,
      shotType: style,
    };
  }

  /**
   * Official Ping Pong Serve Calculator:
   * Ping Pong Rule: On serve, the ball MUST first bounce on the server's side of the table,
   * clear the net at a steady consistent height, and then bounce on the receiver's side.
   * Closed-form analytical solver (O(1), zero loops) for optimal execution on all devices.
   */
  public static calculateServeVelocity(
    startPos: Vector3D,
    aimX: number,
    aimZ: number,
    towardOpponent: boolean,
    config: EngineConfig,
    spinY: number = 0
  ): Velocity3D {
    const netHeight = (config.netHeight ?? 38) * (config.netHeightMultiplier ?? 1.0);
    const g = config.gravity;
    const restitution = config.restitution ?? 0.82;

    // 1. Position of first bounce on server's table half (well into server's territory)
    const serverBounceZ = towardOpponent ? config.tableLength * 0.25 : config.tableLength * 0.75;

    // 2. Flight from server bounce (y=18) to receiver table (y=18) over the net (apex at netHeight + 25)
    const desiredApexY = netHeight + 25;
    const vyAfterBounce = Math.sqrt(2 * g * Math.max(10, desiredApexY - 18));
    const tFlightToReceiver = (2 * vyAfterBounce) / g;

    // 3. Forward velocity (vz) needed to travel from server bounce to receiver target in tFlightToReceiver
    const dzAfterBounce = aimZ - serverBounceZ;
    const vz = dzAfterBounce / Math.max(0.1, tFlightToReceiver);

    // 4. Backward solve from startPos to server bounce:
    // Vertical velocity needed at impact before bounce is vyImpact = -vyAfterBounce / restitution
    const vyImpact = -vyAfterBounce / restitution;
    const dy = 18 - startPos.y; // Negative height delta

    // Energy equation: vy_start^2 = vyImpact^2 + 2*g*dy (since g pulls downward)
    const vyStartSq = vyImpact * vyImpact + 2 * g * dy;
    const vy1 = vyStartSq > 0 ? -Math.sqrt(vyStartSq) : vyImpact;
    const tFlightToServerBounce = Math.max(0.04, (vy1 - vyImpact) / g);

    // 5. Lateral velocity (vx) across the full serve duration
    const totalFlightTime = tFlightToServerBounce + tFlightToReceiver;
    const spinAccelX = spinY * (config.spinInfluence ?? 1.2) * 15;
    const spinDriftX = 0.5 * spinAccelX * totalFlightTime * totalFlightTime;
    const vx = (aimX - startPos.x - spinDriftX) / Math.max(0.1, totalFlightTime);

    return {
      vx: Math.max(-550, Math.min(550, vx)),
      vy: vy1,
      vz,
    };
  }

  /**
   * Analytical Normal & Lighting calculation for 2D sphere sprite billboard.
   * Returns RGB multiplier or gradient stop values simulating 3D curvature
   * without needing a single texture read or 3D vertex pass.
   */
  public static getAnalyticalSphereLighting(
    normalizedX: number, // -1 to 1 across sprite
    normalizedY: number, // -1 to 1 across sprite
    lighting: LightingConfig
  ): { diffuse: number; specular: number; rim: number } {
    const distSq = normalizedX * normalizedX + normalizedY * normalizedY;
    if (distSq > 1.0) {
      return { diffuse: 0, specular: 0, rim: 0 };
    }

    // Analytical sphere normal: Nz = sqrt(1 - x^2 - y^2)
    const nz = Math.sqrt(1.0 - distSq);
    const nx = normalizedX;
    const ny = -normalizedY; // Flip screen Y to 3D Up vector

    // Light vector from spherical coordinates
    const az = (lighting.azimuth * Math.PI) / 180;
    const el = (lighting.elevation * Math.PI) / 180;
    const lx = Math.cos(az) * Math.cos(el);
    const ly = Math.sin(el);
    const lz = Math.sin(az) * Math.cos(el);

    // Diffuse = N dot L
    const NdotL = Math.max(0, nx * lx + ny * ly + nz * lz);
    const diffuse = NdotL * lighting.diffuseIntensity + lighting.ambientIntensity;

    // Half-way vector H for Blinn-Phong specular (View vector V is approximately (0, 0, 1))
    const hx = lx;
    const hy = ly;
    const hz = lz + 1.0;
    const hLen = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1.0;
    const NdotH = Math.max(0, (nx * hx + ny * hy + nz * hz) / hLen);
    const specular = Math.pow(NdotH, lighting.specularPower);

    // Fresnel Rim light: (1 - N dot V)^2
    const NdotV = nz; // since V is (0, 0, 1)
    const rim = Math.pow(1.0 - NdotV, 2.5) * lighting.rimIntensity;

    return { diffuse, specular, rim };
  }
}
