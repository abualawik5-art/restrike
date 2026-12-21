import {
  BallState,
  PaddleState,
  EngineConfig,
  CourtZone,
  Vector3D,
  Velocity3D
} from '../types';
import { Pseudo3DMath } from './Pseudo3DMath';
import { audioEngine } from './AudioEngine';
import { getThreePointTarget } from '../utils/gameUtils';

/**
 * PingPongPhysicsEngine
 * 
 * High-performance, modular physics engine for 2.5D Table Tennis / Ping Pong.
 * Handles:
 * - 3D trajectory integration (velocity, gravity, Magnus spin acceleration)
 * - Table surface and floor bounce mechanics with restitution damping
 * - Swept paddle collision detection with hit zones (left, mid, right)
 * - Dynamic return velocity solver with structured shot styles (power drive, topspin loop, arc)
 * - Lateral boundary wall bounces
 * - Predictive AI opponent tracking and dual-AI automated paddle steering
 */

export interface BallPhysicsUpdateResult {
  bounced: boolean;
  surfaceContactY: number;
  isOverTable: boolean;
  bounceVolume: number;
}

export interface PaddleHitResult {
  hit: boolean;
  targetZone?: CourtZone;
  shotType?: 'power_drive' | 'topspin_loop' | 'controlled_arc';
}

export class PingPongPhysicsEngine {
  /**
   * Advances the 3D ball simulation forward by effectiveDt.
   * Computes position integration, gravity, Magnus side-spin / top-spin curvature,
   * table bounce restitution, and side floor bounces.
   */
  public static updateBallState(
    ball: BallState,
    config: EngineConfig,
    dt: number
  ): BallPhysicsUpdateResult {
    // 1. Advance linear position in X & Z
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;

    // 2. Vertical gravity acceleration: dy/dt = v_y - g*dt
    ball.vy -= config.gravity * dt;
    ball.y += ball.vy * dt;

    // 3. Magnus effect (sidespin curves X, topspin curves Y)
    const spinFactor = config.spinInfluence ?? 1.2;
    ball.vx += ball.spinY * spinFactor * 15 * dt;
    ball.vy -= ball.spinX * spinFactor * 10 * dt;

    // 4. Table & Side Surface Bounce (Y = ball.radius on table, Y = -35 for wide side balls)
    const halfW = config.tableWidth * 0.5;
    const onTableZ = ball.z >= 0 && ball.z <= config.tableLength;
    const isOverTable = onTableZ && Math.abs(ball.x) <= halfW * 1.08;
    const surfaceContactY = isOverTable ? ball.radius : -35;

    let bounced = false;
    let bounceVolume = 0;

    if (ball.y <= surfaceContactY) {
      ball.y = surfaceContactY;
      const baseRestitution = config.restitution ?? 0.82;
      ball.vy = Math.abs(ball.vy) * (isOverTable ? baseRestitution : baseRestitution * 0.88);
      ball.vx *= 0.97;
      ball.vz *= 0.98;
      bounced = true;
      bounceVolume = Math.min(1.0, Math.max(0.1, ball.vy / 250));
      audioEngine.playTableBounce(bounceVolume);
    }

    // 5. Boundary wall rebounds on lateral outer limits
    this.handleWallRebounds(ball, config);

    return {
      bounced,
      surfaceContactY,
      isOverTable,
      bounceVolume,
    };
  }

  /**
   * Lateral wall bounce boundary check to keep stray side balls inside the playable court.
   */
  public static handleWallRebounds(ball: BallState, config: EngineConfig): void {
    const wallLimitX = config.tableWidth * 0.72;
    if (Math.abs(ball.x) > wallLimitX) {
      ball.vx = -ball.vx * 0.8;
      ball.x = Math.sign(ball.x) * wallLimitX;
    }
  }

  /**
   * Official Table Tennis Serve Calculation:
   * Strikes the ball down towards the server's table half first, then bounces upward
   * over the net at consistent height and lands on the receiver's court.
   */
  public static calculateServe(
    startPos: Vector3D,
    aimX: number,
    aimZ: number,
    towardOpponent: boolean,
    config: EngineConfig,
    spinY: number = 0
  ): Velocity3D {
    return Pseudo3DMath.calculateServeVelocity(
      startPos,
      aimX,
      aimZ,
      towardOpponent,
      config,
      spinY
    );
  }

  /**
   * Checks if the ball has passed the player or opponent defense lines or fallen too deep.
   */
  public static checkBallOutOfBounds(
    ball: BallState,
    playerPadZ: number,
    opponentPadZ: number,
    tableLength: number
  ): { isOut: boolean; playerScored: boolean } {
    if (ball.z < playerPadZ - 80 || ball.z > opponentPadZ + 80 || ball.y < -250) {
      const playerScored = ball.z > tableLength * 0.5;
      return { isOut: true, playerScored };
    }
    return { isOut: false, playerScored: false };
  }

  /**
   * Steers the AI opponent paddle using predictive trajectory intercept.
   * If shouldCpuMiss is true, moves the paddle away from intercept point.
   */
  public static updateOpponentAI(
    opponentPad: PaddleState,
    ball: BallState,
    config: EngineConfig,
    effectiveDt: number,
    shouldCpuMiss: boolean
  ): void {
    if (ball.vz > 0) {
      // Refresh trajectory intercept calculation every 4 frames or when not yet cached (saves 75% simulation steps)
      opponentPad.predictFrameCounter = (opponentPad.predictFrameCounter ?? 0) - 1;
      if (
        opponentPad.predictFrameCounter <= 0 ||
        opponentPad.targetInterceptX === undefined ||
        opponentPad.targetInterceptY === undefined
      ) {
        opponentPad.predictFrameCounter = 4;
        const pred = Pseudo3DMath.predictTrajectoryIntercept(
          ball,
          { vx: ball.vx, vy: ball.vy, vz: ball.vz },
          { spinX: ball.spinX, spinY: ball.spinY },
          opponentPad.z,
          config
        );
        opponentPad.targetInterceptX = pred.targetX;
        opponentPad.targetInterceptY = pred.targetY;
      }

      const targetX = opponentPad.targetInterceptX;
      const targetY = opponentPad.targetInterceptY;

      if (shouldCpuMiss) {
        // Intentional Whiff: CPU misjudges ball position and moves away from targetX
        const missDirection = targetX >= 0 ? -1 : 1;
        const missTargetX = targetX + missDirection * 280;
        const dx = missTargetX - opponentPad.x;
        const dy = (targetY + 120) - opponentPad.y;

        opponentPad.x += dx * Math.min(0.85, effectiveDt * 10);
        opponentPad.y += dy * Math.min(0.85, effectiveDt * 10);

        const maxOpponentX = config.tableWidth * 0.85;
        opponentPad.x = Math.max(-maxOpponentX, Math.min(maxOpponentX, opponentPad.x));

        const targetTilt = Math.max(-0.6, Math.min(0.6, missDirection * 0.5));
        opponentPad.tiltAngle += (targetTilt - opponentPad.tiltAngle) * 0.12;
      } else {
        // High-precision tracking
        const dx = targetX - opponentPad.x;
        const dy = targetY - opponentPad.y;

        const distZ = opponentPad.z - ball.z;
        let gain = Math.min(0.85, effectiveDt * 12);
        if (distZ < 220) {
          const terminalBoost = 1.0 - Math.max(0, distZ) / 220;
          gain = Math.min(0.95, gain + terminalBoost * 0.35);
        }

        opponentPad.x += dx * gain;
        opponentPad.y += dy * gain;

        const maxOpponentX = config.tableWidth * 0.85;
        opponentPad.x = Math.max(-maxOpponentX, Math.min(maxOpponentX, opponentPad.x));

        const targetTilt = Math.max(-0.6, Math.min(0.6, (dx / 120) * 0.5));
        opponentPad.tiltAngle += (targetTilt - opponentPad.tiltAngle) * 0.14;
      }
    } else {
      // Ball moving away: return smoothly towards center baseline
      opponentPad.predictFrameCounter = 0;
      opponentPad.targetInterceptX = undefined;
      opponentPad.targetInterceptY = undefined;
      opponentPad.x += (0 - opponentPad.x) * 0.05;
      opponentPad.y += (80 - opponentPad.y) * 0.05;
      opponentPad.tiltAngle *= 0.85;
    }
  }

  /**
   * Dual-AI automated steering for the player paddle when in simulation mode.
   */
  public static updatePlayerDualAI(
    playerPad: PaddleState,
    ball: BallState,
    config: EngineConfig,
    effectiveDt: number
  ): void {
    if (ball.vz < 0) {
      playerPad.predictFrameCounter = (playerPad.predictFrameCounter ?? 0) - 1;
      if (
        playerPad.predictFrameCounter <= 0 ||
        playerPad.targetInterceptX === undefined ||
        playerPad.targetInterceptY === undefined
      ) {
        playerPad.predictFrameCounter = 4;
        const pred = Pseudo3DMath.predictTrajectoryIntercept(
          ball,
          { vx: ball.vx, vy: ball.vy, vz: ball.vz },
          { spinX: ball.spinX, spinY: ball.spinY },
          playerPad.z,
          config
        );
        playerPad.targetInterceptX = pred.targetX;
        playerPad.targetInterceptY = pred.targetY;
      }

      const dx = playerPad.targetInterceptX - playerPad.x;
      const dy = playerPad.targetInterceptY - playerPad.y;

      const distZ = ball.z - playerPad.z;
      let gain = Math.min(0.85, effectiveDt * 14);
      if (distZ < 85) {
        const terminalBoost = 1.0 - distZ / 85;
        gain = Math.min(0.96, gain + terminalBoost * 0.4);
      }

      playerPad.x += dx * gain;
      playerPad.y += dy * gain;

      const maxPlayerX = config.tableWidth * 0.85;
      playerPad.x = Math.max(-maxPlayerX, Math.min(maxPlayerX, playerPad.x));

      const targetTilt = Math.max(-0.45, Math.min(0.45, (dx / 90) * 0.35));
      playerPad.tiltAngle += (targetTilt - playerPad.tiltAngle) * 0.12;
    } else {
      playerPad.predictFrameCounter = 0;
      playerPad.targetInterceptX = undefined;
      playerPad.targetInterceptY = undefined;
      playerPad.x += (0 - playerPad.x) * 0.06;
      playerPad.y += (80 - playerPad.y) * 0.06;
      playerPad.tiltAngle *= 0.8;
    }
  }

  /**
   * Processes collision and returns calculation between the player's paddle and the ball.
   */
  public static processPlayerHit(
    ball: BallState,
    playerPad: PaddleState,
    config: EngineConfig,
    currentRally: number,
    isMotionMode: boolean,
    isSimulationMode: boolean,
    activeZone?: CourtZone
  ): PaddleHitResult {
    const motionWidthMult = isMotionMode ? 1.15 : 1.0;
    const motionHeightMult = isMotionMode ? 1.10 : 1.0;

    const playerHit = Pseudo3DMath.checkPaddleCollision(
      ball,
      ball.radius * (config.ballSizeMultiplier ?? 1.0),
      { vx: ball.vx, vy: ball.vy, vz: ball.vz },
      playerPad,
      playerPad.width * (config.paddleSizeMultiplier ?? 1.0) * motionWidthMult,
      playerPad.height * (config.paddleSizeMultiplier ?? 1.0) * motionHeightMult,
      playerPad.depthThickness
    );

    if (!playerHit.hit) {
      return { hit: false };
    }

    let targetZone: CourtZone;

    if (isSimulationMode) {
      // 3-point deterministic targets: Left, Mid, Right
      const target = getThreePointTarget(currentRally, config.tableWidth, activeZone);
      targetZone = target.zone;

      const aimX = target.aimX;
      const aimZ = config.tableLength * (0.76 + ((currentRally * 7) % 4) * 0.04);
      const spinY = target.zone === 'left' ? -1.8 : target.zone === 'right' ? 1.8 : 0;
      const returnVel = Pseudo3DMath.calculatePerfectReturnVelocity(
        ball,
        aimX,
        aimZ,
        true,
        config,
        spinY,
        currentRally
      );

      ball.vx = returnVel.vx;
      ball.vy = returnVel.vy;
      ball.vz = returnVel.vz;
      ball.spinY = spinY;
      ball.spinX = returnVel.shotType === 'power_drive' ? 0.4 : returnVel.shotType === 'topspin_loop' ? 2.2 : 1.2;

      ball.z = playerPad.z + playerPad.depthThickness * 0.5 + ball.radius + 1;
      playerPad.actionCooldown = 25;
      audioEngine.playPaddleHit(1.2);

      return { hit: true, targetZone, shotType: returnVel.shotType };
    } else {
      // Manual player return mapped to left/mid/right based on paddle contact normal
      targetZone = playerHit.normalX < -0.15 ? 'left' : playerHit.normalX > 0.15 ? 'right' : 'mid';

      const multipliers: Record<CourtZone, number> = {
        left: -0.32,
        mid: 0,
        right: 0.32,
      };

      const jitter = Math.sin(currentRally * 2.37) * 4;
      const aimX = multipliers[targetZone] * config.tableWidth + (targetZone === 'mid' ? jitter * 0.4 : jitter);
      const aimZ = config.tableLength * (0.76 + ((currentRally * 7) % 4) * 0.04);

      const spinY = targetZone === 'left' ? -1.8 : targetZone === 'right' ? 1.8 : 0;
      const returnVel = Pseudo3DMath.calculatePerfectReturnVelocity(
        ball,
        aimX,
        aimZ,
        true, // isPlayer
        config,
        spinY,
        currentRally
      );

      ball.vx = returnVel.vx;
      ball.vy = returnVel.vy;
      ball.vz = returnVel.vz;
      ball.spinY = spinY;
      ball.spinX = returnVel.shotType === 'power_drive' ? 0.4 : returnVel.shotType === 'topspin_loop' ? 2.2 : 1.2;

      ball.z = playerPad.z + playerPad.depthThickness * 0.5 + ball.radius + 1;
      playerPad.actionCooldown = 25;
      audioEngine.playPaddleHit(1.2);

      return { hit: true, targetZone, shotType: returnVel.shotType };
    }
  }

  /**
   * Processes collision and returns calculation between the opponent's paddle and the ball.
   */
  public static processOpponentHit(
    ball: BallState,
    opponentPad: PaddleState,
    playerPadX: number,
    config: EngineConfig,
    currentRally: number
  ): PaddleHitResult {
    const opponentHit = Pseudo3DMath.checkPaddleCollision(
      ball,
      ball.radius * (config.ballSizeMultiplier ?? 1.0),
      { vx: ball.vx, vy: ball.vy, vz: ball.vz },
      opponentPad,
      opponentPad.width * (config.paddleSizeMultiplier ?? 1.0),
      opponentPad.height * (config.paddleSizeMultiplier ?? 1.0),
      opponentPad.depthThickness
    );

    if (!opponentHit.hit) {
      return { hit: false };
    }

    // CPU aims into open court away from current player position
    let chosenZone: CourtZone;
    if (playerPadX > 25) {
      chosenZone = Math.random() < 0.85 ? 'left' : 'mid';
    } else if (playerPadX < -25) {
      chosenZone = Math.random() < 0.85 ? 'right' : 'mid';
    } else {
      chosenZone = Math.random() < 0.5 ? 'left' : 'right';
    }

    const multipliers: Record<CourtZone, number> = {
      left: -0.35,
      mid: 0,
      right: 0.35,
    };

    const aimX = multipliers[chosenZone] * config.tableWidth;
    const aimZ = config.tableLength * (0.15 + ((currentRally * 11) % 4) * 0.03);
    const spinY = chosenZone === 'left' ? 1.8 : chosenZone === 'right' ? -1.8 : 0;
    const returnVel = Pseudo3DMath.calculatePerfectReturnVelocity(
      ball,
      aimX,
      aimZ,
      false,
      config,
      spinY,
      currentRally
    );

    ball.vx = returnVel.vx;
    ball.vy = returnVel.vy;
    ball.vz = returnVel.vz;
    ball.spinY = spinY;
    ball.spinX = returnVel.shotType === 'power_drive' ? 0.4 : returnVel.shotType === 'topspin_loop' ? 2.0 : 1.0;
    ball.z = opponentPad.z - opponentPad.depthThickness * 0.5 - ball.radius - 1;
    opponentPad.actionCooldown = 25;

    audioEngine.playPaddleHit(returnVel.shotType === 'power_drive' ? 1.25 : 0.95);

    return { hit: true, targetZone: chosenZone, shotType: returnVel.shotType };
  }
}
