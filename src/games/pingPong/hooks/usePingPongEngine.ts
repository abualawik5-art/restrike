import { useState, useRef, useEffect, useCallback } from 'react';
import { 
  BallState, 
  PaddleState, 
  EngineConfig, 
  LightingConfig, 
  RenderToggles, 
  TelemetryMetrics, 
  CourtZone 
} from '../types';
import { 
  getThreePointTarget, 
  createInitialBallState 
} from '../utils/gameUtils';
import { AIEngine } from '../engine/AIEngine';
import { Pseudo3DMath } from '../engine/Pseudo3DMath';
import { audioEngine } from '../engine/AudioEngine';
import { cartoonyAudio } from '../../../utils/cartoonyAudio';

interface UsePingPongEngineProps {
  config: EngineConfig;
  toggles: RenderToggles;
  controlMode: 'camera-motion' | 'mouse-touch' | 'dual-ai';
  hasConfirmedAge: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  mediaPipeLite: any; // Using any for now to avoid complex type import if not easily available
  lastVideoTimeRef: React.RefObject<number>;
  isHandTracked: boolean;
  setIsHandTracked: (tracked: boolean) => void;
  drawCameraOverlay: (hand: any) => void;
  onScoreUpdate: (score: { player: number; opponent: number; rally: number }) => void;
  onGameOver: (winner: 'player' | 'opponent') => void;
  onMessage: (message: string) => void;
  targetPoints?: number;
}

export const usePingPongEngine = ({
  config,
  toggles,
  controlMode,
  hasConfirmedAge,
  videoRef,
  mediaPipeLite,
  lastVideoTimeRef,
  isHandTracked,
  setIsHandTracked,
  drawCameraOverlay,
  onScoreUpdate,
  onGameOver,
  onMessage,
  targetPoints = 10,
}: UsePingPongEngineProps) => {
  const targetPointsRef = useRef<number>(targetPoints);
  useEffect(() => {
    targetPointsRef.current = targetPoints;
  }, [targetPoints]);

  const ballRef = useRef<BallState>(createInitialBallState());
  const playerPaddleRef = useRef<PaddleState>({
    x: 0,
    y: 80,
    z: 60,
    width: 170,
    height: 110,
    depthThickness: 55,
    tiltAngle: 0,
    actionCooldown: 0,
  });

  const opponentPaddleRef = useRef<PaddleState>({
    x: 0,
    y: 70,
    z: 1220,
    width: 150,
    height: 100,
    depthThickness: 55,
    tiltAngle: 0,
    actionCooldown: 0,
  });

  const trailsRef = useRef<Array<{ x: number; y: number; scale: number; alpha: number }>>([]);
  const scoreRef = useRef({ player: 0, opponent: 0, rally: 0 });
  const cpuMissThresholdRef = useRef<number>(AIEngine.getRandomMissThreshold());
  const playerSaveCountRef = useRef<number>(0);
  const activeZoneRef = useRef<CourtZone>('mid');
  const isGameOverRef = useRef<boolean>(false);
  const isServingCountdownRef = useRef<boolean>(false);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [activeZone, setActiveZone] = useState<CourtZone>('mid');
  const [playerSaveCount, setPlayerSaveCount] = useState<number>(0);
  const [cpuMissThreshold, setCpuMissThreshold] = useState<number>(cpuMissThresholdRef.current);

  const [simulationMode, setSimulationMode] = useState<boolean>(false);
  const simulationModeRef = useRef<boolean>(false);
  const [simulationPace, setSimulationPace] = useState<'normal' | 'fast' | 'hyper'>('normal');
  const simulationPaceRef = useRef<'normal' | 'fast' | 'hyper'>('normal');

  useEffect(() => {
    simulationModeRef.current = simulationMode;
  }, [simulationMode]);

  useEffect(() => {
    simulationPaceRef.current = simulationPace;
  }, [simulationPace]);

  const serveBall = useCallback((towardOpponent: boolean = true) => {
    const startX = towardOpponent ? (Math.random() - 0.5) * 60 : opponentPaddleRef.current.x;
    const startY = towardOpponent ? 130 : 120;
    const startZ = towardOpponent ? 100 : config.tableLength + 30;

    let chosenZone: CourtZone;
    if (!towardOpponent) {
      const px = playerPaddleRef.current.x;
      if (px > 25) {
        chosenZone = Math.random() < 0.8 ? 'left' : 'mid';
      } else if (px < -25) {
        chosenZone = Math.random() < 0.8 ? 'right' : 'mid';
      } else {
        chosenZone = Math.random() < 0.5 ? 'left' : 'right';
      }
    } else {
      const targetZones: CourtZone[] = ['left', 'mid', 'right'];
      chosenZone = targetZones[Math.floor(Math.random() * targetZones.length)];
    }

    const zoneMultipliers: Record<CourtZone, number> = {
      left: -0.34,
      mid: 0,
      right: 0.34,
    };

    const aimX = zoneMultipliers[chosenZone] * config.tableWidth;
    const aimZ = towardOpponent ? config.tableLength * 0.72 : config.tableLength * 0.16;

    activeZoneRef.current = chosenZone;
    setActiveZone(chosenZone);

    const spinY = chosenZone === 'left' ? -1.4 : chosenZone === 'right' ? 1.4 : 0;
    const startPos = { x: startX, y: startY, z: startZ };
    const perfectVel = Pseudo3DMath.calculatePerfectReturnVelocity(
      startPos,
      aimX,
      aimZ,
      towardOpponent,
      config,
      spinY
    );

    ballRef.current = {
      x: startX,
      y: startY,
      z: startZ,
      vx: perfectVel.vx,
      vy: perfectVel.vy,
      vz: perfectVel.vz,
      spinX: 1.2,
      spinY,
      radius: 18,
    };
    trailsRef.current = [];
  }, [config]);

  const triggerServeWithCountdown = useCallback((towardOpponent: boolean = true) => {
    if (countdownTimerRef.current) {
      clearTimeout(countdownTimerRef.current);
    }

    const startX = towardOpponent ? 0 : opponentPaddleRef.current.x;
    const startY = towardOpponent ? 125 : 120;
    const startZ = towardOpponent ? 100 : config.tableLength + 30;

    ballRef.current = {
      x: startX,
      y: startY,
      z: startZ,
      vx: 0,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinY: 0,
      radius: 18,
    };
    trailsRef.current = [];
    isServingCountdownRef.current = true;

    setCountdown(3);
    cartoonyAudio.playCountdown(3);

    countdownTimerRef.current = setTimeout(() => {
      setCountdown(2);
      cartoonyAudio.playCountdown(2);

      countdownTimerRef.current = setTimeout(() => {
        setCountdown(1);
        cartoonyAudio.playCountdown(1);

        countdownTimerRef.current = setTimeout(() => {
          setCountdown(0);
          cartoonyAudio.playCountdown(0);
          serveBall(towardOpponent);
          isServingCountdownRef.current = false;

          countdownTimerRef.current = setTimeout(() => {
            setCountdown(null);
          }, 600);
        }, 650);
      }, 650);
    }, 650);
  }, [config.tableLength, serveBall]);

  const resetGame = useCallback(() => {
    scoreRef.current = { player: 0, opponent: 0, rally: 0 };
    playerSaveCountRef.current = 0;
    const nextThreshold = AIEngine.getRandomMissThreshold();
    cpuMissThresholdRef.current = nextThreshold;
    setPlayerSaveCount(0);
    setCpuMissThreshold(nextThreshold);
    isGameOverRef.current = false;
    ballRef.current = createInitialBallState();
    trailsRef.current = [];
    playerPaddleRef.current.x = 0;
    playerPaddleRef.current.y = 80;
    opponentPaddleRef.current.x = 0;
    opponentPaddleRef.current.y = 70;
  }, []);

  const updatePhysics = useCallback((dt: number, currentTime: number) => {
    const ball = ballRef.current;
    const playerPad = playerPaddleRef.current;
    const opponentPad = opponentPaddleRef.current;

    // Decrement action cooldowns
    if (playerPad.actionCooldown && playerPad.actionCooldown > 0) playerPad.actionCooldown--;
    if (opponentPad.actionCooldown && opponentPad.actionCooldown > 0) opponentPad.actionCooldown--;

    const paceMultiplier =
      simulationPaceRef.current === 'hyper' ? 1.55 : simulationPaceRef.current === 'fast' ? 1.25 : 1.0;
    const effectiveDt = dt * paceMultiplier * (config.gameSpeed ?? 1.0);

    // AI Tracking for Opponent
    if (ball.vz > 0) {
      const pred = Pseudo3DMath.predictTrajectoryIntercept(
        ball,
        { vx: ball.vx, vy: ball.vy, vz: ball.vz },
        { spinX: ball.spinX, spinY: ball.spinY },
        opponentPad.z,
        config
      );

      const shouldCpuMiss = playerSaveCountRef.current >= cpuMissThresholdRef.current;
      if (shouldCpuMiss) {
        const missDirection = pred.targetX >= 0 ? -1 : 1;
        const missTargetX = pred.targetX + missDirection * 280;
        opponentPad.x += (missTargetX - opponentPad.x) * Math.min(0.85, effectiveDt * 10);
        opponentPad.y += ((pred.targetY + 120) - opponentPad.y) * Math.min(0.85, effectiveDt * 10);
        const maxOpponentX = config.tableWidth * 0.85;
        opponentPad.x = Math.max(-maxOpponentX, Math.min(maxOpponentX, opponentPad.x));
        opponentPad.tiltAngle += (Math.max(-0.6, Math.min(0.6, missDirection * 0.5)) - opponentPad.tiltAngle) * 0.12;
      } else {
        const dx = pred.targetX - opponentPad.x;
        const dy = pred.targetY - opponentPad.y;
        const distZ = Math.abs(opponentPad.z - ball.z);
        const urgency = distZ < 320 ? 1.0 : Math.min(1.0, (1200 - distZ) / 800);
        let gain = Math.min(0.85, Math.max(0.15, urgency * 0.65 + effectiveDt * 15));
        if (distZ <= 85) gain = Math.min(0.96, gain + (1.0 - distZ / 85) * 0.4);
        opponentPad.x += dx * gain;
        opponentPad.y += dy * gain;
        const maxOpponentX = config.tableWidth * 0.85;
        opponentPad.x = Math.max(-maxOpponentX, Math.min(maxOpponentX, opponentPad.x));
        opponentPad.tiltAngle += (Math.max(-0.45, Math.min(0.45, (dx / 90) * 0.35)) - opponentPad.tiltAngle) * 0.12;
      }
    } else {
      opponentPad.x += (0 - opponentPad.x) * 0.06;
      opponentPad.y += (70 - opponentPad.y) * 0.06;
      opponentPad.tiltAngle *= 0.8;
    }

    // Player Paddle Control
    if (controlMode === 'camera-motion') {
      const hand = mediaPipeLite.getLatestRightHand();
      if (hand) {
        if (!isHandTracked) setIsHandTracked(true);
        const mirroredX = 1 - hand.x;
        const normX = mirroredX - 0.5;
        let targetWorldX = normX * config.tableWidth * 1.15;
        const normY = Math.max(0, Math.min(1, (hand.y - 0.10) / 0.65));
        const targetWorldY = 220 - normY * 205;
        if (ball.vz < 0 && ball.z < config.tableLength * 0.55 && Math.abs(ball.x) > config.tableWidth * 0.15) {
          const sameSide = (normX < -0.05 && ball.x < 0) || (normX > 0.05 && ball.x > 0);
          if (sameSide) {
            const edgeDistX = ball.x - targetWorldX;
            if (Math.abs(edgeDistX) < 180) targetWorldX += edgeDistX * 0.35;
          }
        }
        const maxReach = config.tableWidth * 0.58;
        playerPad.x += (Math.max(-maxReach, Math.min(maxReach, targetWorldX)) - playerPad.x) * 0.82;
        playerPad.y += (Math.max(15, Math.min(220, targetWorldY)) - playerPad.y) * 0.82;
      } else {
        if (isHandTracked) setIsHandTracked(false);
      }
    } else if (controlMode === 'dual-ai') {
      if (ball.vz < 0) {
        const pred = Pseudo3DMath.predictTrajectoryIntercept(ball, ball, { spinX: ball.spinX, spinY: ball.spinY }, playerPad.z, config);
        const dx = pred.targetX - playerPad.x;
        const dy = pred.targetY - playerPad.y;
        const distZ = Math.abs(playerPad.z - ball.z);
        const urgency = distZ < 320 ? 1.0 : Math.min(1.0, (1200 - distZ) / 800);
        let gain = Math.min(0.85, Math.max(0.15, urgency * 0.65 + effectiveDt * 15));
        if (distZ <= 85) gain = Math.min(0.96, gain + (1.0 - distZ / 85) * 0.4);
        playerPad.x += dx * gain;
        playerPad.y += dy * gain;
        const maxPlayerX = config.tableWidth * 0.85;
        playerPad.x = Math.max(-maxPlayerX, Math.min(maxPlayerX, playerPad.x));
        playerPad.tiltAngle += (Math.max(-0.45, Math.min(0.45, (dx / 90) * 0.35)) - playerPad.tiltAngle) * 0.12;
      } else {
        playerPad.x += (0 - playerPad.x) * 0.06;
        playerPad.y += (80 - playerPad.y) * 0.06;
        playerPad.tiltAngle *= 0.8;
      }
    }

    // Ball Physics
    if (isGameOverRef.current) {
      ball.vx = ball.vy = ball.vz = 0;
    } else if (isServingCountdownRef.current || (controlMode === 'camera-motion' && !hasConfirmedAge)) {
      ball.y = 125 + Math.sin(currentTime * 0.007) * 7;
    } else {
      ball.x += ball.vx * effectiveDt;
      ball.z += ball.vz * effectiveDt;
      ball.vy -= config.gravity * effectiveDt;
      ball.y += ball.vy * effectiveDt;
      ball.vx += ball.spinY * config.spinInfluence * 15 * effectiveDt;
      ball.vy -= ball.spinX * config.spinInfluence * 10 * effectiveDt;

      const halfW = config.tableWidth * 0.5;
      const isOverTable = ball.z >= 0 && ball.z <= config.tableLength && Math.abs(ball.x) <= halfW * 1.08;
      const surfaceContactY = isOverTable ? ball.radius : -35;

      if (ball.y <= surfaceContactY) {
        ball.y = surfaceContactY;
        ball.vy = Math.abs(ball.vy) * (isOverTable ? config.restitution : config.restitution * 0.88);
        ball.vx *= 0.97;
        ball.vz *= 0.98;
        audioEngine.playTableBounce(ball.vy / 250);
      } else if (ball.z < playerPad.z - 80 || ball.z > opponentPad.z + 80 || ball.y < -250) {
        if (!isServingCountdownRef.current && !isGameOverRef.current) {
          isServingCountdownRef.current = true;
          const playerScored = ball.z > config.tableLength * 0.5;
          if (playerScored) {
            scoreRef.current.player += 1;
            audioEngine.playScoreCheer(true);
          } else {
            scoreRef.current.opponent += 1;
            audioEngine.playScoreCheer(false);
          }
          scoreRef.current.rally = 0;
          onScoreUpdate({ ...scoreRef.current });

          if (scoreRef.current.player >= targetPointsRef.current || scoreRef.current.opponent >= targetPointsRef.current) {
            const matchWinner = scoreRef.current.player >= targetPointsRef.current ? 'player' : 'opponent';
            isGameOverRef.current = true;
            onGameOver(matchWinner);
            if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
            setCountdown(null);
            if (matchWinner === 'player') cartoonyAudio.playVictory();
            else cartoonyAudio.playDefeat();
            return;
          }

          playerSaveCountRef.current = 0;
          const nextThreshold = AIEngine.getRandomMissThreshold();
          cpuMissThresholdRef.current = nextThreshold;
          setPlayerSaveCount(0);
          setCpuMissThreshold(nextThreshold);

          setTimeout(() => {
            if (!isGameOverRef.current) triggerServeWithCountdown(true);
          }, 600);
        }
      }
    }

    // Collisions
    const isMotionMode = controlMode === 'camera-motion';
    const playerHit = Pseudo3DMath.checkPaddleCollision(
      ball, ball.radius * (config.ballSizeMultiplier ?? 1.0), ball,
      playerPad, playerPad.width * (config.paddleSizeMultiplier ?? 1.0) * (isMotionMode ? 1.15 : 1.0),
      playerPad.height * (config.paddleSizeMultiplier ?? 1.0) * (isMotionMode ? 1.10 : 1.0),
      playerPad.depthThickness
    );

    if (playerHit.hit && !isGameOverRef.current) {
      scoreRef.current.rally += 1;
      const currentRally = scoreRef.current.rally;
      onScoreUpdate({ ...scoreRef.current });
      playerSaveCountRef.current += 1;
      setPlayerSaveCount(playerSaveCountRef.current);

      const target = getThreePointTarget(currentRally, config.tableWidth, activeZoneRef.current);
      activeZoneRef.current = target.zone;
      setActiveZone(target.zone);
      const returnVel = Pseudo3DMath.calculatePerfectReturnVelocity(ball, target.aimX, config.tableLength * (0.66 + ((currentRally * 7) % 4) * 0.05), true, config, target.zone === 'left' ? -1.8 : target.zone === 'right' ? 1.8 : 0, currentRally);
      ball.vx = returnVel.vx; ball.vy = returnVel.vy; ball.vz = returnVel.vz;
      ball.spinY = target.zone === 'left' ? -1.8 : target.zone === 'right' ? 1.8 : 0;
      ball.spinX = returnVel.shotType === 'power_drive' ? 0.4 : returnVel.shotType === 'topspin_loop' ? 2.2 : 1.2;
      ball.z = playerPad.z + playerPad.depthThickness * 0.5 + ball.radius + 1;
      playerPad.actionCooldown = 25;
      audioEngine.playPaddleHit(1.2);
      if (currentRally % 8 === 0) onMessage(`🔥 Flawless 3-Point Rally: ${currentRally} Consecutive Strikes!`);
    }

    const opponentHit = Pseudo3DMath.checkPaddleCollision(ball, ball.radius * (config.ballSizeMultiplier ?? 1.0), ball, opponentPad, opponentPad.width * (config.paddleSizeMultiplier ?? 1.0), opponentPad.height * (config.paddleSizeMultiplier ?? 1.0), opponentPad.depthThickness);
    if (opponentHit.hit && !isGameOverRef.current) {
      scoreRef.current.rally += 1;
      const currentRally = scoreRef.current.rally;
      onScoreUpdate({ ...scoreRef.current });
      const px = playerPad.x;
      let chosenZone: CourtZone = px > 25 ? (Math.random() < 0.85 ? 'left' : 'mid') : (px < -25 ? (Math.random() < 0.85 ? 'right' : 'mid') : (Math.random() < 0.5 ? 'left' : 'right'));
      activeZoneRef.current = chosenZone; setActiveZone(chosenZone);
      const multipliers: Record<CourtZone, number> = { left: -0.35, mid: 0, right: 0.35 };
      const returnVel = Pseudo3DMath.calculatePerfectReturnVelocity(ball, multipliers[chosenZone] * config.tableWidth, config.tableLength * (0.18 + ((currentRally * 11) % 4) * 0.05), false, config, chosenZone === 'left' ? 1.8 : chosenZone === 'right' ? -1.8 : 0, currentRally);
      ball.vx = returnVel.vx; ball.vy = returnVel.vy; ball.vz = returnVel.vz;
      ball.spinY = chosenZone === 'left' ? 1.8 : chosenZone === 'right' ? -1.8 : 0;
      ball.spinX = returnVel.shotType === 'power_drive' ? 0.4 : returnVel.shotType === 'topspin_loop' ? 2.0 : 1.0;
      ball.z = opponentPad.z - opponentPad.depthThickness * 0.5 - ball.radius - 1;
      opponentPad.actionCooldown = 25;
      audioEngine.playPaddleHit(returnVel.shotType === 'power_drive' ? 1.25 : 0.95);
      if (currentRally % 8 === 0) onMessage(`🔥 Flawless 3-Point Rally: ${currentRally} Consecutive Strikes!`);
    }

    if (Math.abs(ball.x) > config.tableWidth * 0.72) {
      ball.vx = -ball.vx * 0.8;
      ball.x = Math.sign(ball.x) * config.tableWidth * 0.72;
    }
  }, [config, controlMode, hasConfirmedAge, videoRef, mediaPipeLite, lastVideoTimeRef, isHandTracked, setIsHandTracked, drawCameraOverlay, onScoreUpdate, onGameOver, onMessage, triggerServeWithCountdown]);

  return {
    ballRef,
    playerPaddleRef,
    opponentPaddleRef,
    trailsRef,
    scoreRef,
    countdown,
    activeZone,
    playerSaveCount,
    cpuMissThreshold,
    isGameOverRef,
    isServingCountdownRef,
    simulationMode,
    setSimulationMode,
    simulationPace,
    setSimulationPace,
    serveBall,
    triggerServeWithCountdown,
    resetGame,
    updatePhysics,
    countdownTimerRef,
  };
};
