import {
  Vector3D,
  Velocity3D,
  HeadballState,
  HeadballPlayer,
  HeadballEngineConfig,
  HitTimingQuality,
  HeadballAction
} from '../types';
import { HeadballMath } from './Pseudo3DMath';
import { headballAudio } from './AudioEngine';

export class HeadballPhysicsEngine {
  public static createDefaultPlayers(config: HeadballEngineConfig): HeadballPlayer[] {
    const halfW = config.courtWidth * 0.5;

    return [
      {
        id: 'player',
        name: 'Player 1 (You)',
        isPlayerControlled: true,
        team: 'TEAM_A',
        role: 'spiker',
        x: 0,
        y: 0,
        z: 220,
        vx: 0,
        vy: 0,
        targetX: 0,
        targetZ: 220,
        isJumping: false,
        state: 'idle',
        actionCooldown: 0,
        color: '#10b981',
        jerseyNumber: 7,
      },
      {
        id: 'opp_front',
        name: 'Rival (Pro)',
        isPlayerControlled: false,
        team: 'TEAM_B',
        role: 'spiker',
        x: 0,
        y: 0,
        z: 1550,
        vx: 0,
        vy: 0,
        targetX: 0,
        targetZ: 1550,
        isJumping: false,
        state: 'idle',
        actionCooldown: 0,
        color: '#0ea5e9',
        jerseyNumber: 1,
      },
    ];
  }

  public static updateBallState(
    ball: HeadballState,
    config: HeadballEngineConfig,
    dt: number
  ) {
    if (ball.currentPhase !== 'IN_PLAY') return;

    // Apply Magnus Aerodynamics
    const kMagnus = 12.0 * config.spinInfluence;
    const aMagnusY = -ball.spinX * kMagnus;
    const aMagnusX = ball.spinY * kMagnus * 1.5;

    ball.vx += aMagnusX * dt;
    ball.vy -= (config.gravity + aMagnusY) * dt;

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;

    // Ball visual spin rotation
    ball.rotation += (ball.spinX * 8 + (ball.vz / 150)) * dt;

    // Net collision check (Z = 800)
    const netZ = config.courtLength * 0.5;
    const netThickness = 20 + (ball.radius ? ball.radius * 0.35 : 20);
    const halfW = config.courtWidth * 0.5;

    const netMeshH = config.netMeshHeight || 196;
    if (
      Math.abs(ball.z - netZ) < netThickness &&
      Math.abs(ball.x) <= halfW &&
      ball.y <= config.netHeight &&
      ball.y >= config.netHeight - netMeshH
    ) {
      // Net bounce / deflection
      ball.vz = -ball.vz * 0.45;
      ball.vx *= 0.7;
      ball.vy = Math.max(80, ball.vy * 0.5);
      headballAudio.playBlockDeflection();
    }
  }

  public static updatePlayersAI(
    players: HeadballPlayer[],
    ball: HeadballState,
    config: HeadballEngineConfig,
    dt: number,
    shouldCpuMiss?: boolean
  ) {
    const netZ = config.courtLength * 0.5;
    const halfW = config.courtWidth * 0.5;

    players.forEach((player) => {
      if (player.isPlayerControlled) return;

      const isOpponent = player.team === 'TEAM_B';
      const isBallOnMySide = isOpponent ? ball.z > netZ : ball.z < netZ;
      const isBallMovingTowardMySide = isOpponent ? ball.vz > 0 : ball.vz < 0;

      if (isBallOnMySide && isBallMovingTowardMySide) {
        if (isOpponent && shouldCpuMiss) {
          // CPU is supposed to miss! Do not track predicted ball position. Move away instead.
          player.targetX = Math.max(-halfW + 40, Math.min(halfW - 40, ball.x >= 0 ? -halfW * 0.75 : halfW * 0.75));
          player.targetZ = 1550; // baseline home
        } else {
          // PERFECT TRACKING: Predict where the ball will land
          // Landing time calculation: solve 0 = y + vy*t - 0.5*g*t^2 for t
          const vy = ball.vy;
          const g = config.gravity;
          const y = ball.y;
          const tLanding = (vy + Math.sqrt(vy * vy + 2 * g * y)) / g;
          
          const predictedX = ball.x + ball.vx * tLanding;
          const predictedZ = ball.z + ball.vz * tLanding;
          
          // AI stays at the predicted X, but keeps a safe distance from the net or baseline
          player.targetX = Math.max(-halfW + 40, Math.min(halfW - 40, predictedX));
          player.targetZ = Math.max(netZ + 150, Math.min(config.courtLength - 50, predictedZ));
        }
      } else {
        // Return to home position
        player.targetX = 0;
        player.targetZ = isOpponent ? 1550 : 250;
      }

      // Smooth movement towards target - INCREASED SPEED FOR PERFECT AI
      const dx = player.targetX - player.x;
      const dz = player.targetZ - player.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const aiSpeed = 750 * dt; // Much faster AI movement

      if (dist > 10) {
        player.x += (dx / dist) * Math.min(dist, aiSpeed);
        player.z += (dz / dist) * Math.min(dist, aiSpeed);
        player.state = player.isJumping ? 'spiking' : 'running';
      } else if (!player.isJumping) {
        player.state = 'idle';
      }

      // Jump & Hit AI Logic
      const dxBall = player.x - ball.x;
      const dzBall = player.z - ball.z;
      const distToBall = Math.sqrt(dxBall * dxBall + dzBall * dzBall);

      // PERFECT HIT DETECTION: Increased range and better height checks
      if (
        isBallOnMySide &&
        distToBall < 250 && // Much larger horizontal reach for the AI
        ball.y <= 220 && // Can hit balls while they are still fairly high
        ball.y >= 20 &&
        player.actionCooldown <= 0
      ) {
        if (isOpponent && shouldCpuMiss) {
          // CPU is supposed to miss! Block jump and hit trigger!
          return;
        }

        // AUTO-JUMP: If ball is high, CPU jumps perfectly
        if (ball.y > 110 && !player.isJumping) {
          player.isJumping = true;
          player.vy = 450;
          player.state = 'prep_spike';
        }

        // Only strike when ball is in the "sweet spot" (at head level)
        const sweetSpotY = player.isJumping ? player.y + 94 : 94;
        const verticalGap = Math.abs(ball.y - sweetSpotY);

        if (verticalGap < 50) {
          player.actionCooldown = 45;
          player.state = 'spiking';
          
          if (isOpponent) {
            const isSpike = ball.y > 120 || player.isJumping;
            
            // AI Intelligence: Throw ball away from player position
            const playerEntity = players.find(p => p.isPlayerControlled);
            let targetX = 0;
            
            if (playerEntity) {
              if (playerEntity.x > 60) {
                targetX = -halfW * 0.45; // Safe Mid-Left instead of Far Left
              } else if (playerEntity.x < -60) {
                targetX = halfW * 0.45;  // Safe Mid-Right instead of Far Right
              } else {
                targetX = Math.random() > 0.5 ? halfW * 0.45 : -halfW * 0.45;
              }
            } else {
              targetX = 0;
            }

            const targetZ = 250; 
            const flightTime = 2.25; // Structured return like a perfect serve

            const solved = HeadballMath.solveHeadballArc(
              { x: ball.x, y: ball.y, z: ball.z },
              { x: targetX, y: 0, z: targetZ },
              flightTime,
              config.gravity,
              netZ,
              config.netHeight,
              55 // High arc for player to easily hit
            );

            ball.vx = solved.vx;
            ball.vy = solved.vy;
            ball.vz = solved.vz;
            ball.spinX = 3.0;
            ball.lastHitBy = 'OPPONENT_1';

            headballAudio.playBumpReceive(1.1);
          }
        }
      }

      // Jump gravity
      if (player.isJumping) {
        player.y += player.vy * dt;
        player.vy -= config.gravity * 1.6 * dt;
        if (player.y <= 0) {
          player.y = 0;
          player.vy = 0;
          player.isJumping = false;
        }
      }

      if (player.actionCooldown > 0) {
        player.actionCooldown--;
      }
    });
  }
}
