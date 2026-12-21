import {
  Vector3D,
  Velocity3D,
  VolleyballState,
  VolleyballPlayer,
  VolleyballEngineConfig,
  HitTimingQuality,
  VolleyballAction
} from '../types';
import { VolleyballMath } from './Pseudo3DMath';
import { volleyballAudio } from './AudioEngine';

export class VolleyballPhysicsEngine {
  public static createDefaultPlayers(config: VolleyballEngineConfig): VolleyballPlayer[] {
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
        z: 150,
        vx: 0,
        vy: 0,
        targetX: 0,
        targetZ: 150,
        isJumping: false,
        state: 'idle',
        actionCooldown: 0,
        color: '#10b981',
        jerseyNumber: 7,
      },
      {
        id: 'teammate',
        name: 'Alex (Teammate)',
        isPlayerControlled: false,
        team: 'TEAM_A',
        role: 'setter',
        x: 0,
        y: 0,
        z: 600,
        vx: 0,
        vy: 0,
        targetX: 0,
        targetZ: 600,
        isJumping: false,
        state: 'idle',
        actionCooldown: 0,
        color: '#059669',
        jerseyNumber: 10,
      },
      {
        id: 'opp_front',
        name: 'Kuro (Setter)',
        isPlayerControlled: false,
        team: 'TEAM_B',
        role: 'setter',
        x: -halfW * 0.25,
        y: 0,
        z: 1150,
        vx: 0,
        vy: 0,
        targetX: -halfW * 0.25,
        targetZ: 1150,
        isJumping: false,
        state: 'idle',
        actionCooldown: 0,
        color: '#0ea5e9',
        jerseyNumber: 1,
      },
      {
        id: 'opp_back',
        name: 'Ken (Spiker)',
        isPlayerControlled: false,
        team: 'TEAM_B',
        role: 'spiker',
        x: halfW * 0.25,
        y: 0,
        z: 1500,
        vx: 0,
        vy: 0,
        targetX: halfW * 0.25,
        targetZ: 1500,
        isJumping: false,
        state: 'idle',
        actionCooldown: 0,
        color: '#0284c7',
        jerseyNumber: 4,
      },
    ];
  }

  public static updateBallState(
    ball: VolleyballState,
    config: VolleyballEngineConfig,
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
    const netThickness = 20;
    const halfW = config.courtWidth * 0.5;

    const netMeshH = config.netMeshHeight || 140;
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
      volleyballAudio.playBlockDeflection();
    }
  }

  public static updatePlayersAI(
    players: VolleyballPlayer[],
    ball: VolleyballState,
    config: VolleyballEngineConfig,
    dt: number,
    shouldCpuMiss?: boolean
  ) {
    const netZ = config.courtLength * 0.5;
    const halfW = config.courtWidth * 0.5;

    players.forEach((player) => {
      if (player.isPlayerControlled) return;

      const isOpponent = player.team === 'TEAM_B';
      const isBallOnMySide = isOpponent ? ball.z >= netZ - 40 : ball.z <= netZ + 40;

      if (isBallOnMySide) {
        // Accurately predict where the ball will be at target hit height (y ≈ 90)
        const vy = ball.vy;
        const g = config.gravity;
        const y = Math.max(0, ball.y);
        const targetH = 90;

        let tIntercept = 0;
        const disc = vy * vy + 2 * g * (y - targetH);
        if (disc >= 0) {
          tIntercept = (vy + Math.sqrt(disc)) / g;
        } else {
          tIntercept = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * y))) / g;
        }
        tIntercept = Math.max(0, tIntercept);

        const predictedX = ball.x + ball.vx * tIntercept;
        const predictedZ = ball.z + ball.vz * tIntercept;

        if (isOpponent) {
          if (shouldCpuMiss) {
            // CPU is supposed to miss! Intentionally move away from ball trajectory.
            player.targetX = player.id === 'opp_front' ? halfW * 0.65 : -halfW * 0.65;
            player.targetZ = player.id === 'opp_front' ? 1450 : 1050;
          } else {
            // TEAM B TWO-TOUCH TEAMWORK (SET -> SPIKE):
            // Touch 0: Ball coming from Player/Team A -> Kuro (Setter) intercepts and sets to Ken
            // Touch 1: Ball set by Kuro -> Ken (Spiker) attacks and spikes over net
            const isTouch0 = ball.lastHitBy === 'PLAYER' || ball.lastHitBy === 'TEAMMATE';
            const isTouch1 = ball.lastHitBy === 'OPPONENT_1';

            if (isTouch0) {
              if (player.id === 'opp_front') {
                // Kuro (Setter) tracks the incoming ball to execute Touch 1 (Set)
                player.targetX = Math.max(-halfW + 40, Math.min(halfW - 40, predictedX));
                player.targetZ = Math.max(netZ + 100, Math.min(config.courtLength - 100, predictedZ));
              } else {
                // Ken (Spiker) positions ready in the backcourt
                player.targetX = halfW * 0.25;
                player.targetZ = 1450;
              }
            } else if (isTouch1) {
              if (player.id === 'opp_back') {
                // Ken (Spiker) tracks the set to execute Touch 2 (Spike)
                player.targetX = Math.max(-halfW + 40, Math.min(halfW - 40, predictedX));
                player.targetZ = Math.max(netZ + 150, Math.min(config.courtLength - 50, predictedZ));
              } else {
                // Kuro clears out to front-left home position
                player.targetX = -halfW * 0.25;
                player.targetZ = 1150;
              }
            } else {
              // Any other ball state on CPU side: nearest player tracks it
              player.targetX = Math.max(-halfW + 40, Math.min(halfW - 40, predictedX));
              player.targetZ = Math.max(netZ + 100, Math.min(config.courtLength - 60, predictedZ));
            }
          }
        } else {
          // TEAM A (Alex Teammate):
          const isTeammate = player.id === 'teammate';
          const isTouch0 = ball.lastHitBy === 'OPPONENT_2' || ball.lastHitBy === 'NONE';

          if (isTeammate) {
            if (isTouch0) {
              // Alex tracks incoming ball for Touch 1 (Set to Player)
              player.targetX = Math.max(-halfW + 40, Math.min(halfW - 40, predictedX));
              player.targetZ = Math.max(100, Math.min(netZ - 100, predictedZ));
            } else {
              // Alex clears out to home position
              player.targetX = 0;
              player.targetZ = 550;
            }
          }
        }
      } else {
        // Return to default positions when ball is away
        if (isOpponent) {
          player.targetX = player.id === 'opp_front' ? -halfW * 0.25 : halfW * 0.25;
          player.targetZ = player.id === 'opp_front' ? 1150 : 1500;
        } else {
          player.targetX = 0;
          player.targetZ = player.id === 'teammate' ? 550 : 150;
        }
      }

      // Smooth movement towards target with high responsiveness
      const dx = player.targetX - player.x;
      const dz = player.targetZ - player.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const aiSpeed = 850 * dt;

      if (dist > 10) {
        player.x += (dx / dist) * Math.min(dist, aiSpeed);
        player.z += (dz / dist) * Math.min(dist, aiSpeed);
        player.state = player.isJumping ? 'spiking' : 'running';
      } else if (!player.isJumping) {
        player.state = 'idle';
      }

      // Jump & Hit Execution AI Logic
      const dxBall = player.x - ball.x;
      const dzBall = player.z - ball.z;
      const distToBall = Math.sqrt(dxBall * dxBall + dzBall * dzBall);

      if (isBallOnMySide && distToBall < 270 && ball.y <= 250 && ball.y >= 20 && player.actionCooldown <= 0) {
        if (isOpponent) {
          if (shouldCpuMiss) {
            // CPU is supposed to miss! Prevent hit execution so ball falls or misses.
            return;
          }
          const isTouch0 = ball.lastHitBy === 'PLAYER' || ball.lastHitBy === 'TEAMMATE';
          const isTouch1 = ball.lastHitBy === 'OPPONENT_1';

          // 1. OPPONENT TOUCH 1 (SET / PASS): Kuro sets up high to Ken
          if (player.id === 'opp_front' && isTouch0) {
            const sweetSpotY = 90;
            if (Math.abs(ball.y - sweetSpotY) < 75 || distToBall < 160) {
              player.actionCooldown = 30;
              player.state = 'prep_receive';

              const spiker = players.find((p) => p.id === 'opp_back');
              const setTargetX = spiker ? spiker.x : halfW * 0.25;
              const setTargetZ = spiker ? Math.max(netZ + 200, spiker.z - 60) : 1420;

              const solved = VolleyballMath.solveVolleyballArc(
                { x: ball.x, y: ball.y, z: ball.z },
                { x: setTargetX, y: 150, z: setTargetZ },
                1.35, // High smooth set
                config.gravity,
                netZ,
                config.netHeight,
                65
              );

              ball.vx = solved.vx;
              ball.vy = solved.vy;
              ball.vz = solved.vz;
              ball.lastHitBy = 'OPPONENT_1';
              ball.teamTouchCount = 1;
              volleyballAudio.playOverheadSet();
              return;
            }
          }

          // 2. OPPONENT TOUCH 2 (SPIKE / ATTACK): Ken jumps and spikes across net
          if (player.id === 'opp_back' && isTouch1) {
            // Auto-jump for spike when ball drops into hit range
            if (ball.y > 95 && !player.isJumping) {
              player.isJumping = true;
              player.vy = 420;
              player.state = 'prep_spike';
            }

            const sweetSpotY = player.isJumping ? player.y + 90 : 90;
            if (Math.abs(ball.y - sweetSpotY) < 85 || (ball.y <= 130 && distToBall < 200)) {
              player.actionCooldown = 30;
              player.state = 'spiking';

              // Target Alex or court on Team A side
              const zones = [-halfW * 0.55, 0, halfW * 0.55];
              const targetX = zones[Math.floor(Math.random() * zones.length)];
              const targetZ = 520; // Alex's home area

              const solved = VolleyballMath.solveVolleyballArc(
                { x: ball.x, y: ball.y, z: ball.z },
                { x: targetX, y: 0, z: targetZ },
                1.40, // Clean flight across net
                config.gravity,
                netZ,
                config.netHeight,
                45
              );

              ball.vx = solved.vx;
              ball.vy = solved.vy;
              ball.vz = solved.vz;
              ball.spinX = 3.5;
              ball.lastHitBy = 'OPPONENT_2';
              ball.teamTouchCount = 0; // Ready for Team A
              volleyballAudio.playSpikeSmash(1.2);
              return;
            }
          }

          // 3. FAILSAFE DIRECT RETURN: Whichever opponent is closest returns the ball if dropping low or on touch 1
          if (distToBall < 210 && (ball.y <= 115 || isTouch1)) {
            player.actionCooldown = 30;
            player.state = 'spiking';

            const zones = [-halfW * 0.5, 0, halfW * 0.5];
            const targetX = zones[Math.floor(Math.random() * zones.length)];
            const targetZ = 500;

            const solved = VolleyballMath.solveVolleyballArc(
              { x: ball.x, y: ball.y, z: ball.z },
              { x: targetX, y: 0, z: targetZ },
              1.45,
              config.gravity,
              netZ,
              config.netHeight,
              50
            );

            ball.vx = solved.vx;
            ball.vy = solved.vy;
            ball.vz = solved.vz;
            ball.spinX = 2.5;
            ball.lastHitBy = 'OPPONENT_2';
            ball.teamTouchCount = 0;
            volleyballAudio.playBumpReceive(1.1);
            return;
          }
        } else {
          // TEAM A TEAMMATE (Alex): Receives incoming ball and sets up high to Player
          const isTouch0 = ball.lastHitBy === 'OPPONENT_2' || ball.lastHitBy === 'NONE';
          if (player.id === 'teammate' && isTouch0) {
            const sweetSpotY = 90;
            if (Math.abs(ball.y - sweetSpotY) < 75 || distToBall < 160) {
              player.actionCooldown = 30;
              player.state = 'spiking';

              // Define 3 horizontal lanes across the backcourt (Left, Center, Right)
              const lanes = [-halfW * 0.55, 0, halfW * 0.55];
              const playerX = players[0].x;

              // Identify which of the 3 lanes the player is currently closest to
              let closestLaneIdx = 1;
              let minDistance = Infinity;
              lanes.forEach((lx, idx) => {
                const d = Math.abs(playerX - lx);
                if (d < minDistance) {
                  minDistance = d;
                  closestLaneIdx = idx;
                }
              });

              // Exclude player's current lane and choose randomly from the other 2 lanes
              const otherLanes = lanes.filter((_, idx) => idx !== closestLaneIdx);
              const setTargetX = otherLanes[Math.floor(Math.random() * otherLanes.length)];
              const setTargetZ = 220; // Hitting lane depth in front of player baseline (z = 150)

              const solved = VolleyballMath.solveVolleyballArc(
                { x: ball.x, y: ball.y, z: ball.z },
                { x: setTargetX, y: 220, z: setTargetZ },
                1.65, // High, floating flight allowing player time to reposition
                config.gravity,
                netZ,
                config.netHeight,
                75
              );

              ball.vx = solved.vx;
              ball.vy = solved.vy;
              ball.vz = solved.vz;
              ball.lastHitBy = 'TEAMMATE';
              ball.teamTouchCount = 1;
              volleyballAudio.playOverheadSet();
              return;
            }
          }
        }
      }

      // Jump gravity update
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
