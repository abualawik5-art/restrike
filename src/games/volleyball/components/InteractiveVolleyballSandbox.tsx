import React, { useRef, useEffect, useState, useCallback } from 'react';
import volleyballBgUrl from '../../../assets/images/volleyball_empty_arena_bg_1790100395928.jpg';
import { warmupCamera } from '../../../utils/cameraWarmup';
import {
  Vector3D,
  Velocity3D,
  VolleyballState,
  VolleyballPlayer,
  VolleyballEngineConfig,
  VolleyballLightingConfig,
  TimingFeedback,
  VolleyballTelemetry,
  HitTimingQuality
} from '../types';
import { VolleyballMath } from '../engine/Pseudo3DMath';
import { VolleyballPhysicsEngine } from '../engine/VolleyballPhysics';
import { volleyballAudio } from '../engine/AudioEngine';
import { mediaPipeLite, setupMediaPipeLite } from '../../../utils/mediapipeLite';
import { cartoonyAudio } from '../../../utils/cartoonyAudio';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Zap,
  Activity,
  Trophy,
  Flame,
  ArrowLeft,
  Settings2,
  Sparkles,
  Sliders,
  ChevronRight,
  ShieldCheck,
  Target,
  X,
  HelpCircle,
  Sun,
  Compass,
  Camera,
  Video,
  VideoOff,
  UserCheck,
  Smile,
  Hand,
  Bot,
  Home,
  CameraOff
} from 'lucide-react';

import { Language, TRANSLATIONS } from '../../../utils/translations';
import { AgeSelectionOverlay } from '../../../components/home/AgeSelectionOverlay';
import { VolleyballCountdown } from './VolleyballCountdown';
import { VolleyballPoseCalibrationModal } from './VolleyballPoseCalibrationModal';

interface InteractiveVolleyballSandboxProps {
  isStandaloneGame?: boolean;
  isDebug?: boolean;
  onToggleDebug?: () => void;
  onExitGame?: () => void;
  initialControlMode?: 'keyboard-touch' | 'camera-motion';
  initialTargetPoints?: number;
  language?: Language;
}

const DEFAULT_CONFIG: VolleyballEngineConfig = {
  focalLength: 330,
  cameraHeight: 190,
  cameraDistanceZ: -280,
  vanishingPointY: 0.65,
  gravity: 720,
  restitution: 0.70,
  courtLength: 1800, // 0 to 1800 (Net at 900)
  courtWidth: 1200,   // -600 to +600
  netHeight: 320,     // Duplicated (2x from 160)
  netMeshHeight: 140, // Duplicated (2x from 70)
  ballSpeedFactor: 1.0,
  spinInfluence: 1.0,
  cameraXOffset: 0,
  cameraRoll: 0,
  courtTheme: 'indoor-arena',
};

const DEFAULT_LIGHTING: VolleyballLightingConfig = {
  azimuth: 45,
  elevation: 55,
  ambientIntensity: 0.35,
  diffuseIntensity: 0.75,
  specularPower: 32,
  rimIntensity: 0.4,
};

export function InteractiveVolleyballSandbox({
  isStandaloneGame = false,
  isDebug = false,
  onToggleDebug,
  onExitGame,
  initialControlMode = 'camera-motion',
  initialTargetPoints = 10,
  language = 'en',
}: InteractiveVolleyballSandboxProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const t = TRANSLATIONS[language];

  // Game UI State
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [score, setScore] = useState<{ player: number; opponent: number }>({ player: 0, opponent: 0 });
  const scoreRef = useRef<{ player: number; opponent: number }>({ player: 0, opponent: 0 });
  const [targetPoints, setTargetPoints] = useState<number>(initialTargetPoints);
  const targetPointsRef = useRef<number>(initialTargetPoints);
  const [gameOver, setGameOver] = useState<{ isOver: boolean; winner: 'player' | 'opponent' | null }>({
    isOver: false,
    winner: null,
  });
  const isGameOverRef = useRef<boolean>(false);
  const [dimensions, setDimensions] = useState({ width: 1080, height: 620 });
  const [rallyCount, setRallyCount] = useState<number>(0);

  // Age Group Selection State (Setup screen before match starts)
  const [hasConfirmedAge, setHasConfirmedAge] = useState<boolean>(false);
  const hasConfirmedAgeRef = useRef<boolean>(false);
  hasConfirmedAgeRef.current = hasConfirmedAge;
  const [selectedAge, setSelectedAge] = useState<string | null>(null);
  const selectedAgeRef = useRef<string | null>(null);
  selectedAgeRef.current = selectedAge;

  // Serve 3-2-1 countdown state
  const [countdown, setCountdown] = useState<number | null>(null);
  const isServingCountdownRef = useRef<boolean>(false);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Extra saves required before CPU intentional mistake based on player lead:
  // - Player leads by 1: +10 saves
  // - Player leads by 2: +20 saves
  // - Player leads by 3: +30 saves
  // - Player leads by 4: +40 saves
  // - Player leads by 5: +50 saves
  // - Player leads by 6: +60 saves
  // - Player leads by 7: +70 saves
  // - Player leads by 8: +80 saves
  // - Player leads by 9+: +90 saves
  // - Tied or CPU leading: +0 saves
  const getLeadBonus = (playerScore: number = 0, cpuScore: number = 0): number => {
    const lead = Math.max(0, playerScore - cpuScore);
    if (lead <= 0) return 0;
    return Math.min(lead, 9) * 10;
  };

  // CPU intentional miss state: CPU misses after player saves based on age group + lead bonus
  // Group 1 (6+): 5 to 10 base saves
  // Group 2 (9+): 10 to 20 base saves
  // Group 3 (16+): 20 to 30 base saves
  const getRandomMissThreshold = useCallback((age?: string | null, pScore: number = 0, cScore: number = 0) => {
    const ageVal = age || selectedAgeRef.current;
    let base = 10;
    if (ageVal === '6+') {
      base = Math.floor(Math.random() * (10 - 5 + 1)) + 5; // 5 to 10 saves
    } else if (ageVal === '16+') {
      base = Math.floor(Math.random() * (30 - 20 + 1)) + 20; // 20 to 30 saves
    } else {
      base = Math.floor(Math.random() * (20 - 10 + 1)) + 10; // 10 to 20 saves (9+ or default)
    }
    const bonus = getLeadBonus(pScore, cScore);
    return base + bonus;
  }, []);

  const cpuMissThresholdRef = useRef<number>(10);
  const playerSaveCountRef = useRef<number>(0);

  const [playerSaveCount, setPlayerSaveCount] = useState<number>(0);
  const [cpuMissThreshold, setCpuMissThreshold] = useState<number>(cpuMissThresholdRef.current);

  const [timingFeedback, setTimingFeedback] = useState<TimingFeedback | null>(null);
  const [difficulty, setDifficulty] = useState<'CASUAL' | 'NORMAL' | 'PRO'>('NORMAL');
  const [courtTheme, setCourtTheme] = useState<'indoor-arena' | 'beach-sand' | 'cyber-stadium'>('indoor-arena');
  const [enableShadows, setEnableShadows] = useState<boolean>(true);
  const [enableTrajectory, setEnableTrajectory] = useState<boolean>(true);
  const [cameraView, setCameraView] = useState<'BEHIND' | 'HIGH' | 'BROADCAST'>('BEHIND');

  // Control Mode: Keyboard/Touch vs Camera Motion (Nose + Raise Both Hands)
  const [controlMode, setControlMode] = useState<'keyboard-touch' | 'camera-motion'>(initialControlMode);
  const controlModeRef = useRef<'keyboard-touch' | 'camera-motion'>(initialControlMode);
  useEffect(() => {
    controlModeRef.current = controlMode;
  }, [controlMode]);

  // Calibration state
  const isMotionMode = initialControlMode === 'camera-motion';
  const [isCalibrating, setIsCalibrating] = useState<boolean>(isMotionMode);
  const isCalibratingRef = useRef<boolean>(isMotionMode);
  isCalibratingRef.current = isCalibrating;

  const [isCalibrated, setIsCalibrated] = useState<boolean>(!isMotionMode);
  const isCalibratedRef = useRef<boolean>(!isMotionMode);
  isCalibratedRef.current = isCalibrated;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isNoseTracked, setIsNoseTracked] = useState<boolean>(false);
  const [areBothHandsRaised, setAreBothHandsRaised] = useState<boolean>(false);
  const raiseHandCooldownRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsNoseTracked(false);
    setAreBothHandsRaised(false);
  }, []);

  const startCamera = useCallback(async () => {
    if (isGameOverRef.current) return;
    try {
      setupMediaPipeLite();
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { max: 30 },
        },
      });
      if (isGameOverRef.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      cameraStreamRef.current = s;
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        videoRef.current.play().catch(() => {});
        setIsCameraActive(true);
      }
    } catch (err) {
      console.warn('Camera motion error:', err);
      setIsCameraActive(false);
    }
  }, []);

  // Setup Camera Stream for Body Motion Tracking
  useEffect(() => {
    if (controlMode === 'camera-motion' && !gameOver.isOver) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [controlMode, gameOver.isOver, startCamera, stopCamera]);

  // Draw HUD Overlay for Live Camera & Pose Reticle
  const drawCameraOverlay = useCallback((pose: ReturnType<typeof mediaPipeLite.getLatestVolleyballPose>) => {
    const overlayCanvas = cameraCanvasRef.current;
    const video = videoRef.current;
    if (!overlayCanvas) return;
    const ctx = overlayCanvas.getContext('2d');
    if (!ctx) return;

    const w = overlayCanvas.width;
    const h = overlayCanvas.height;

    ctx.clearRect(0, 0, w, h);

    // Render Mirrored Camera Feed
    if (video && video.readyState >= 2) {
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.40)';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
    }

    if (pose) {
      ctx.save();

      // 1. Nose Movement Marker
      const noseX = (1 - pose.nose.x) * w;
      const noseY = pose.nose.y * h;

      ctx.beginPath();
      ctx.arc(noseX, noseY, 8, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(noseX, noseY, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NOSE 👃', noseX, noseY - 11);

      // 2. Wrists Tracking (Left & Right)
      if (pose.leftWrist) {
        const lx = (1 - pose.leftWrist.x) * w;
        const ly = pose.leftWrist.y * h;
        ctx.beginPath();
        ctx.arc(lx, ly, 5, 0, Math.PI * 2);
        ctx.fillStyle = pose.isBothHandsRaised ? '#34d399' : '#f59e0b';
        ctx.fill();
      }

      if (pose.rightWrist) {
        const rx = (1 - pose.rightWrist.x) * w;
        const ry = pose.rightWrist.y * h;
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fillStyle = pose.isBothHandsRaised ? '#34d399' : '#f59e0b';
        ctx.fill();
      }

      // Connect both hands when raised
      if (pose.leftWrist && pose.rightWrist && pose.isBothHandsRaised) {
        const lx = (1 - pose.leftWrist.x) * w;
        const ly = pose.leftWrist.y * h;
        const rx = (1 - pose.rightWrist.x) * w;
        const ry = pose.rightWrist.y * h;

        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(rx, ry);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ BOTH HANDS RAISED!', w * 0.5, 14);
      }

      ctx.restore();
    }
  }, []);

  // Real-time slider states for tuner
  const [focalLengthState, setFocalLengthState] = useState<number>(DEFAULT_CONFIG.focalLength);
  const [cameraHeightState, setCameraHeightState] = useState<number>(DEFAULT_CONFIG.cameraHeight);
  const [vanishingPointYState, setVanishingPointYState] = useState<number>(DEFAULT_CONFIG.vanishingPointY);
  const [restitutionState, setRestitutionState] = useState<number>(DEFAULT_CONFIG.restitution);
  const [courtWidthState, setCourtWidthState] = useState<number>(DEFAULT_CONFIG.courtWidth);
  const [ballSizeState, setBallSizeState] = useState<number>(30);
  const [athleteScaleState, setAthleteScaleState] = useState<number>(2.0); // Duplicated athlete size (2x)
  const [netHeightState, setNetHeightState] = useState<number>(DEFAULT_CONFIG.netHeight);
  const [netMeshHeightState, setNetMeshHeightState] = useState<number>(DEFAULT_CONFIG.netMeshHeight || 70);

  const [azimuthState, setAzimuthState] = useState<number>(DEFAULT_LIGHTING.azimuth);
  const [elevationState, setElevationState] = useState<number>(DEFAULT_LIGHTING.elevation);

  // Background Image State & Modern Cartoon Loading Screen
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const [isBgLoaded, setIsBgLoaded] = useState<boolean>(false);
  const [isImageLoaded, setIsImageLoaded] = useState<boolean>(false);
  const isImageLoadedRef = useRef<boolean>(false);
  isImageLoadedRef.current = isImageLoaded;

  const [loadingProgress, setLoadingProgress] = useState<number>(15);
  const [loadingStage, setLoadingStage] = useState<string>('Inflating 3D volleyballs... 🏐');

  // Preload Cartoon Arena Background Image with stage tracking
  useEffect(() => {
    warmupCamera();
    let isMounted = true;
    let progressTimer: NodeJS.Timeout;

    progressTimer = setInterval(() => {
      setLoadingProgress((prev) => {
        const next = prev < 88 ? prev + Math.floor(Math.random() * 12 + 6) : prev;
        if (next < 35) setLoadingStage(t.loadingStage2);
        else if (next < 70) setLoadingStage(t.loadingStage3);
        else if (next < 95) setLoadingStage(t.loadingStage4);
        return next;
      });
    }, 60);

    const img = new Image();
    img.src = volleyballBgUrl;

    img.onload = async () => {
      if (!isMounted) return;
      try {
        if ('decode' in img) {
          await img.decode();
        }
      } catch (e) {
        // Continue if decode isn't supported or errors
      }
      if (!isMounted) return;
      clearInterval(progressTimer);

      bgImageRef.current = img;
      setIsBgLoaded(true);
      setLoadingProgress(100);
      setLoadingStage(t.pitchReady);

      setTimeout(() => {
        if (isMounted) {
          setIsImageLoaded(true);
          isImageLoadedRef.current = true;
        }
      }, 180);
    };

    if (img.complete && img.naturalWidth !== 0) {
      clearInterval(progressTimer);
      bgImageRef.current = img;
      setIsBgLoaded(true);
      setLoadingProgress(100);
      setLoadingStage(t.pitchReady);
      setTimeout(() => {
        if (isMounted) {
          setIsImageLoaded(true);
          isImageLoadedRef.current = true;
        }
      }, 180);
    } else {
      img.onerror = () => {
        if (!isMounted) return;
        setLoadingStage(t.pitchReady);
        setLoadingProgress(100);
        setTimeout(() => {
          if (isMounted) {
            setIsImageLoaded(true);
            isImageLoadedRef.current = true;
          }
        }, 180);
      };
    }

    return () => {
      isMounted = false;
      clearInterval(progressTimer);
    };
  }, []);

  // Telemetry
  const [telemetry, setTelemetry] = useState<VolleyballTelemetry>({
    fps: 60,
    frameTimeMs: 16.6,
    drawCalls: 24,
    trianglesDrawn: 48,
    bandwidthSavedPercent: 94.2,
    fillRateEstimate: '0.45 Mpx/s',
    rallyLength: 0,
  });

  // Engine Refs (Zero GC loop)
  const configRef = useRef<VolleyballEngineConfig>({ ...DEFAULT_CONFIG });
  const lightingRef = useRef<VolleyballLightingConfig>({ ...DEFAULT_LIGHTING });
  const ballRef = useRef<VolleyballState>({
    x: 0,
    y: 180,
    z: 1400, // Starts at opponent baseline for serve
    vx: 0,
    vy: 0,
    vz: 0,
    spinX: 0,
    spinY: 0,
    radius: 30,
    lastHitBy: 'OPPONENT_2',
    teamTouchCount: 0,
    currentPhase: 'POINT_OVER',
    rotation: 0,
  });

  const playersRef = useRef<VolleyballPlayer[]>(
    VolleyballPhysicsEngine.createDefaultPlayers(DEFAULT_CONFIG)
  );

  const keysRef = useRef<{ [key: string]: boolean }>({});
  const touchStateRef = useRef<{ active: boolean; startX: number; startY: number; currX: number; currY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    currX: 0,
    currY: 0,
  });

  const animFrameIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(performance.now());
  const fpsFramesRef = useRef<number>(0);
  const fpsTimeRef = useRef<number>(performance.now());

  // Trigger Action / Hit
  const handlePlayerHitAction = useCallback(() => {
    if (!hasConfirmedAgeRef.current) return;
    const ball = ballRef.current;
    const players = playersRef.current;
    const player = players.find((p) => p.isPlayerControlled);
    if (!player || ball.currentPhase === 'POINT_OVER') return;

    // Check spatial proximity and timing
    const playerPos: Vector3D = { x: player.x, y: player.y, z: player.z };
    const ballPos: Vector3D = { x: ball.x, y: ball.y, z: ball.z };
    const ballVel: Velocity3D = { vx: ball.vx, vy: ball.vy, vz: ball.vz };

    // Optimal strike height
    const targetHeight = player.isJumping ? 145 : 75;
    const result = VolleyballMath.evaluateHitTiming(playerPos, ballPos, ballVel, targetHeight);

    if (result.quality !== 'MISS') {
      // Successful hit! Determine shot type (Spike vs Set/Bump)
      const isSpike = player.isJumping || ball.y > 110;
      player.state = isSpike ? 'spiking' : 'prep_receive';
      player.actionCooldown = 25; // Balanced for hit visibility and follow-through

      // VISUAL CONTACT: Snap ball position to player for the frame of impact
      // This ensures we see the ball touching the player.
      ball.x = player.x + (ball.x - player.x) * 0.25; 
      ball.z = player.z + (ball.z - player.z) * 0.25; 
      ball.y = targetHeight; 

      // STRUCTURED TARGETING: Aim for specific zones on opponent side (Left, Mid, Right)
      const halfW = configRef.current.courtWidth * 0.5;
      const zones = [
        -halfW * 0.45, // Left zone
        0,            // Mid zone
        halfW * 0.45   // Right zone
      ];
      
      const randomZone = zones[Math.floor(Math.random() * zones.length)];
      const targetX = randomZone; 
      
      // Target opponent setter area safely inside opponent court (net = 900, baseline = 1800)
      const targetZ = 1250; 
      
      // Structured flight duration for clear timing
      const flightDuration = isSpike ? 1.05 : 1.45; 

      const solvedVel = VolleyballMath.solveVolleyballArc(
        { x: ball.x, y: ball.y, z: ball.z },
        { x: targetX, y: 0, z: targetZ },
        flightDuration,
        configRef.current.gravity,
        configRef.current.courtLength * 0.5,
        configRef.current.netHeight,
        isSpike ? 30 : 55
      );

      ball.vx = solvedVel.vx;
      ball.vy = solvedVel.vy;
      ball.vz = solvedVel.vz;
      ball.spinX = isSpike ? 6.0 : -2.0;
      ball.lastHitBy = 'PLAYER';
      ball.teamTouchCount++;

      // Audio feedback
      if (isSpike) {
        volleyballAudio.playSpikeSmash(result.quality === 'PERFECT' ? 1.4 : 1.0);
      } else {
        volleyballAudio.playBumpReceive(1.0);
      }

      // Timing UI Feedback
      setTimingFeedback({
        quality: result.quality,
        actionText: isSpike ? `SPIKE! ${result.actionText}` : `BUMP! ${result.actionText}`,
        scoreBonus: result.scoreBonus,
        timestamp: Date.now(),
        x: 0,
        y: 0,
      });

      setRallyCount((prev) => prev + 1);
      playerSaveCountRef.current += 1;
      setPlayerSaveCount(playerSaveCountRef.current);
    } else {
      // Missed hit
      setTimingFeedback({
        quality: 'MISS',
        actionText: result.actionText,
        scoreBonus: 0,
        timestamp: Date.now(),
        x: 0,
        y: 0,
      });
    }
  }, []);

  // Sync canvas dimensions to container layout
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width, height } = entries[0].contentRect;
      setDimensions({
        width: Math.floor(width) || 1080,
        height: Math.floor(height) || 620
      });
    });

    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  // Player Jump
  const handlePlayerJump = useCallback(() => {
    if (!hasConfirmedAgeRef.current) return;
    const players = playersRef.current;
    const player = players.find((p) => p.isPlayerControlled);
    if (!player || player.isJumping) return;

    player.isJumping = true;
    player.vy = 420; // Jump impulse
    player.state = 'prep_spike';
  }, []);

  // Reset / Serve Ball
  const resetRally = useCallback((server: 'PLAYER' | 'OPPONENT_2' = 'OPPONENT_2') => {
    if (isGameOverRef.current) return;
    const ball = ballRef.current;

    if (server === 'OPPONENT_2') {
      ball.x = (Math.random() * 400 - 200);
      ball.y = 160;
      ball.z = 1450;
      ball.lastHitBy = 'OPPONENT_2';
      ball.teamTouchCount = 0;
      ball.currentPhase = 'IN_PLAY';
      ball.rotation = 0;

      // Solve trajectory to Alex (Teammate) - FRONT COURT
      const targetX = 0;
      const targetZ = 550; // Alex's home depth
      const solved = VolleyballMath.solveVolleyballArc(
        { x: ball.x, y: ball.y, z: ball.z },
        { x: targetX, y: 0, z: targetZ },
        1.65, // Structured flight
        configRef.current.gravity,
        configRef.current.courtLength * 0.5,
        configRef.current.netHeight,
        45
      );
      ball.vx = solved.vx;
      ball.vy = solved.vy;
      ball.vz = solved.vz;
      ball.spinX = 3.0;
    } else {
      ball.x = playersRef.current[0].x;
      ball.y = 140;
      ball.z = 180;
      ball.lastHitBy = 'PLAYER';
      ball.teamTouchCount = 0;
      ball.currentPhase = 'IN_PLAY';
      ball.rotation = 0;

      const solved = VolleyballMath.solveVolleyballArc(
        { x: ball.x, y: ball.y, z: ball.z },
        { x: Math.random() * 400 - 200, y: 0, z: 1300 },
        1.35,
        configRef.current.gravity,
        configRef.current.courtLength * 0.5,
        configRef.current.netHeight,
        35
      );
      ball.vx = solved.vx;
      ball.vy = solved.vy;
      ball.vz = solved.vz;
      ball.spinX = 4.0;
    }

    volleyballAudio.playRefereeWhistle();
  }, []);

  // Trigger 3-2-1 serve countdown
  const triggerServeWithCountdown = useCallback((isInitial = false) => {
    if (isGameOverRef.current || !hasConfirmedAgeRef.current) return;
    if (isServingCountdownRef.current) return;
    if (controlModeRef.current === 'camera-motion' && (isCalibratingRef.current || !isCalibratedRef.current)) return;

    if (isInitial) {
      scoreRef.current = { player: 0, opponent: 0 };
      setScore({ player: 0, opponent: 0 });
      playerSaveCountRef.current = 0;
      setPlayerSaveCount(0);
    }

    if (countdownTimerRef.current) {
      clearTimeout(countdownTimerRef.current);
    }

    isServingCountdownRef.current = true;

    // Reset ball to opponent server holding position
    ballRef.current.x = 0;
    ballRef.current.y = 160;
    ballRef.current.z = 1450;
    ballRef.current.vx = 0;
    ballRef.current.vy = 0;
    ballRef.current.vz = 0;
    ballRef.current.currentPhase = 'IN_PLAY';

    // Step 3
    setCountdown(3);
    cartoonyAudio.playCountdown(3);

    countdownTimerRef.current = setTimeout(() => {
      // Step 2
      setCountdown(2);
      cartoonyAudio.playCountdown(2);

      countdownTimerRef.current = setTimeout(() => {
        // Step 1
        setCountdown(1);
        cartoonyAudio.playCountdown(1);

        countdownTimerRef.current = setTimeout(() => {
          // Step 0: SERVE!
          setCountdown(0);
          cartoonyAudio.playCountdown(0);
          resetRally('OPPONENT_2');
          isServingCountdownRef.current = false;

          countdownTimerRef.current = setTimeout(() => {
            setCountdown(null);
          }, 600);
        }, 650);
      }, 650);
    }, 650);
  }, [resetRally]);

  // Calibration Handlers
  const handleCalibrationComplete = useCallback(() => {
    setIsCalibrated(true);
    isCalibratedRef.current = true;
    setIsCalibrating(false);
    isCalibratingRef.current = false;

    if (hasConfirmedAgeRef.current && !isGameOverRef.current) {
      setTimeout(() => {
        triggerServeWithCountdown(true);
      }, 150);
    }
  }, [triggerServeWithCountdown]);

  const handleCalibrationSkip = useCallback(() => {
    setIsCalibrated(true);
    isCalibratedRef.current = true;
    setIsCalibrating(false);
    isCalibratingRef.current = false;

    if (hasConfirmedAgeRef.current && !isGameOverRef.current) {
      setTimeout(() => {
        triggerServeWithCountdown(true);
      }, 150);
    }
  }, [triggerServeWithCountdown]);

  const handleCalibrationSwitchToMouse = useCallback(() => {
    setControlMode('keyboard-touch');
    controlModeRef.current = 'keyboard-touch';
    setIsCalibrated(true);
    isCalibratedRef.current = true;
    setIsCalibrating(false);
    isCalibratingRef.current = false;

    if (hasConfirmedAgeRef.current && !isGameOverRef.current) {
      setTimeout(() => {
        triggerServeWithCountdown(true);
      }, 150);
    }
  }, [triggerServeWithCountdown]);

  // Handle Age Selection from Setup Screen
  const handleSelectAge = useCallback((age: string) => {
    setSelectedAge(age);
    selectedAgeRef.current = age;
    setHasConfirmedAge(true);
    hasConfirmedAgeRef.current = true;

    const nextThreshold = getRandomMissThreshold(
      age,
      scoreRef.current.player,
      scoreRef.current.opponent
    );
    cpuMissThresholdRef.current = nextThreshold;
    setCpuMissThreshold(nextThreshold);

    if (controlModeRef.current !== 'camera-motion' || isCalibratedRef.current) {
      setIsCalibrating(false);
      isCalibratingRef.current = false;
      setIsCalibrated(true);
      isCalibratedRef.current = true;
      setTimeout(() => {
        triggerServeWithCountdown(true);
      }, 150);
    } else {
      setIsCalibrating(true);
      isCalibratingRef.current = true;
    }
  }, [getRandomMissThreshold, triggerServeWithCountdown]);

  // Action: Play Again
  const handlePlayAgain = useCallback(() => {
    cartoonyAudio.playCoin();

    // Reset score
    scoreRef.current = { player: 0, opponent: 0 };
    setScore({ player: 0, opponent: 0 });
    setRallyCount(0);

    // Reset CPU mistake states
    playerSaveCountRef.current = 0;
    setPlayerSaveCount(0);
    const nextThreshold = getRandomMissThreshold(selectedAgeRef.current, 0, 0);
    cpuMissThresholdRef.current = nextThreshold;
    setCpuMissThreshold(nextThreshold);

    // Reset game over flag
    isGameOverRef.current = false;
    setGameOver({ isOver: false, winner: null });

    // Reset players positions
    const players = playersRef.current;
    if (players && players.length >= 4) {
      players[0].x = 0;
      players[0].y = 0;
      players[0].z = 150;
      players[0].vx = 0;
      players[0].vy = 0;
      players[0].isJumping = false;
      players[0].state = 'idle';

      players[1].x = 0;
      players[1].y = 0;
      players[1].z = 550;
      players[1].vx = 0;
      players[1].vy = 0;
      players[1].isJumping = false;
      players[1].state = 'idle';
    }

    // Restart camera if in camera-motion mode
    if (controlModeRef.current === 'camera-motion') {
      startCamera();
    }

    // Serve next rally with 3-2-1 countdown
    setTimeout(() => {
      triggerServeWithCountdown(true);
    }, 200);
  }, [getRandomMissThreshold, startCamera, triggerServeWithCountdown]);

  // Action: Back to Home
  const handleBackToHome = useCallback(() => {
    cartoonyAudio.playPop();
    stopCamera();
    if (onExitGame) {
      onExitGame();
    }
  }, [onExitGame, stopCamera]);

  // Keyboard Event Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isGameOverRef.current) {
          handlePlayAgain();
        } else {
          handlePlayerHitAction();
        }
      } else if (e.code === 'Escape') {
        if (isGameOverRef.current) {
          handleBackToHome();
        }
      } else if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        // If pressing W or Up while running, jump if needed
      } else if (e.code === 'KeyF' || e.code === 'KeyJ') {
        e.preventDefault();
        handlePlayerJump();
      } else if (e.code === 'KeyR') {
        if (!isGameOverRef.current && hasConfirmedAgeRef.current) {
          resetRally('OPPONENT_2');
        }
      } else if (e.code === 'KeyM') {
        setIsMuted((prev) => {
          const next = !prev;
          volleyballAudio.setMuted(next);
          return next;
        });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (countdownTimerRef.current) {
        clearTimeout(countdownTimerRef.current);
      }
    };
  }, [handleBackToHome, handlePlayAgain, handlePlayerHitAction, handlePlayerJump, resetRally]);

  // Change Camera Preset
  useEffect(() => {
    if (cameraView === 'BEHIND') {
      configRef.current.focalLength = 330;
      configRef.current.cameraHeight = 190;
      configRef.current.cameraDistanceZ = -280;
      configRef.current.vanishingPointY = 0.65;
    } else if (cameraView === 'HIGH') {
      configRef.current.focalLength = 540;
      configRef.current.cameraHeight = 220;
      configRef.current.cameraDistanceZ = -320;
      configRef.current.vanishingPointY = 0.44;
    } else if (cameraView === 'BROADCAST') {
      configRef.current.focalLength = 500;
      configRef.current.cameraHeight = 190;
      configRef.current.cameraDistanceZ = -290;
      configRef.current.vanishingPointY = 0.46;
    }
    // Sync slider states with current preset values
    setFocalLengthState(configRef.current.focalLength);
    setCameraHeightState(configRef.current.cameraHeight);
    setVanishingPointYState(configRef.current.vanishingPointY);
  }, [cameraView]);

  // Main 60 FPS Render & Physics Loop
  useEffect(() => {
    let active = true;

    const renderLoop = (timestamp: number) => {
      if (!active) return;

      const rawDt = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;
      const dt = Math.min(rawDt, 0.05); // Clamp frame spike

      // FPS calculation
      fpsFramesRef.current++;
      if (timestamp - fpsTimeRef.current >= 500) {
        const currentFps = Math.round((fpsFramesRef.current * 1000) / (timestamp - fpsTimeRef.current));
        setTelemetry((prev) => ({
          ...prev,
          fps: currentFps,
          frameTimeMs: Number((1000 / Math.max(1, currentFps)).toFixed(1)),
          rallyLength: rallyCount,
        }));
        fpsFramesRef.current = 0;
        fpsTimeRef.current = timestamp;
      }

      const canvas = canvasRef.current;
      if (canvas && isPlaying) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          const width = canvas.width;
          const height = canvas.height;
          const config = configRef.current;
          const lighting = lightingRef.current;
          const ball = ballRef.current;
          const players = playersRef.current;
          const player = players.find((p) => p.isPlayerControlled);

          // ----------------------------------------------------
          // 1. UPDATE PLAYER CONTROLS (WASD / Touch vs Camera Motion)
          // ----------------------------------------------------
          if (player) {
            const courtHalfW = config.courtWidth * 0.5 - 40;

            if (controlModeRef.current === 'camera-motion' && hasConfirmedAgeRef.current && !isCalibratingRef.current) {
              // Feed frame to MediaPipe Lite
              if (videoRef.current && videoRef.current.readyState >= 2) {
                const landmarker = mediaPipeLite.getLandmarker();
                if (landmarker) {
                  try {
                    const res = landmarker.detectForVideo(videoRef.current, performance.now());
                    mediaPipeLite.setLatestResult(res);
                  } catch {
                    // Frame drop guard
                  }
                }
              }

              const pose = mediaPipeLite.getLatestVolleyballPose();
              if (pose) {
                if (!isNoseTracked) setIsNoseTracked(true);

                // Track nose position for 1:1 smooth left/right court movement
                const mirroredNoseX = 1 - pose.nose.x;
                const normNoseX = mirroredNoseX - 0.5;
                const targetPlayerX = normNoseX * config.courtWidth * 1.05;

                // Smooth exponential low-pass filter
                player.x += (targetPlayerX - player.x) * 0.82;
                player.x = Math.max(-courtHalfW, Math.min(courtHalfW, player.x));

                if (Math.abs(targetPlayerX - player.x) > 10) {
                  player.state = player.isJumping ? 'spiking' : 'running';
                } else if (!player.isJumping && player.actionCooldown <= 0) {
                  player.state = 'idle';
                }

                // Raise Both Hands Gesture -> Action Trigger (Jump & Spike/Bump)
                if (pose.isBothHandsRaised) {
                  if (!areBothHandsRaised) setAreBothHandsRaised(true);

                  if (raiseHandCooldownRef.current <= 0) {
                    if (!player.isJumping) {
                      handlePlayerJump();
                    }
                    handlePlayerHitAction();
                    raiseHandCooldownRef.current = 18; // 18 frames cooldown (~300ms)
                  }
                } else {
                  if (areBothHandsRaised) setAreBothHandsRaised(false);
                }

                if (raiseHandCooldownRef.current > 0) {
                  raiseHandCooldownRef.current--;
                }

                drawCameraOverlay(pose);
              } else {
                if (isNoseTracked) setIsNoseTracked(false);
                drawCameraOverlay(null);
              }
            } else {
              // Standard Keyboard / Touch controls
              const moveSpeed = 620 * dt;
              let moveX = 0;
              let moveZ = 0;

              if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) moveX -= 1;
              if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) moveX += 1;
              if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) moveZ += 1;
              if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) moveZ -= 1;

              // Touch virtual drag
              if (touchStateRef.current.active) {
                const tdx = touchStateRef.current.currX - touchStateRef.current.startX;
                const tdy = touchStateRef.current.currY - touchStateRef.current.startY;
                if (Math.abs(tdx) > 10) moveX += Math.sign(tdx);
                if (Math.abs(tdy) > 10) moveZ -= Math.sign(tdy);
              }

              if (moveX !== 0) {
                player.x += moveX * moveSpeed;
                player.state = player.isJumping ? 'spiking' : 'running';
              } else if (!player.isJumping && (player.state === 'running' || player.actionCooldown <= 0)) {
                player.state = 'idle';
              }

              // Court boundaries for player side
              player.x = Math.max(-courtHalfW, Math.min(courtHalfW, player.x));
            }

            player.z = 150; // FIXED Z POSITION (Backcourt)

            // Jump Physics
            if (player.isJumping) {
              player.y += player.vy * dt;
              player.vy -= config.gravity * 1.6 * dt;
              if (player.y <= 0) {
                player.y = 0;
                player.vy = 0;
                player.isJumping = false;
                player.state = 'idle';
              }
            }
          }

          // Global Cooldown Decrement for all players
          players.forEach(p => {
            if (p.actionCooldown > 0) p.actionCooldown--;
            if (p.actionCooldown <= 0 && !p.isJumping) {
              if (p.state === 'spiking' || p.state === 'prep_spike' || p.state === 'prep_receive' || p.state === 'prep_set') {
                p.state = 'idle';
              }
            }
          });

          if (player) {
            // Auto-Hit Detection when player has moved into range of the descending ball
            const dxBall = player.x - ball.x;
            const dzBall = player.z - ball.z;
            const targetH = player.isJumping ? 165 : 85;
            const dyBall = targetH - ball.y;
            
            const horizontalDist = Math.sqrt(dxBall * dxBall + dzBall * dzBall);
            const verticalDist = Math.abs(dyBall);
            
            const isSecondTouch = ball.teamTouchCount >= 1;
            const isDeepBall = ball.z < 250;
            const shouldAutoHit = isSecondTouch || isDeepBall;

            const hitReach = 190;
            const hitVertTol = 55;

            if (shouldAutoHit && horizontalDist < hitReach && verticalDist < hitVertTol && ball.vy < 0 && ball.lastHitBy !== 'PLAYER' && ball.currentPhase === 'IN_PLAY' && player.actionCooldown <= 0) {
              handlePlayerHitAction();
            }
          }

          // ----------------------------------------------------
          // 2. UPDATE BALL PHYSICS & AI
          // ----------------------------------------------------
          const shouldCpuMiss = playerSaveCountRef.current >= cpuMissThresholdRef.current;

          if (
            isServingCountdownRef.current ||
            !hasConfirmedAgeRef.current ||
            isCalibratingRef.current ||
            (controlModeRef.current === 'camera-motion' && !isCalibratedRef.current)
          ) {
            // Gentle floating bob while server prepares, user chooses age, or user is calibrating/hitting target balls
            ball.vx = 0;
            ball.vy = 0;
            ball.vz = 0;
            ball.x = 0;
            ball.y = 160 + Math.sin(timestamp * 0.007) * 7;
            ball.z = 1450;
            ball.currentPhase = 'IN_PLAY';
          } else if (!isGameOverRef.current) {
            VolleyballPhysicsEngine.updateBallState(ball, config, dt);
            VolleyballPhysicsEngine.updatePlayersAI(players, ball, config, dt, shouldCpuMiss);

            // Check if ball landed
            if (ball.y <= 0 && ball.currentPhase === 'IN_PLAY' && !isGameOverRef.current) {
              ball.currentPhase = 'POINT_OVER';
              volleyballAudio.playFloorBounce(1.2);

              const netZ = config.courtLength * 0.5;
              const halfW = config.courtWidth * 0.5;
              const isInsideCourt = Math.abs(ball.x) <= halfW && ball.z >= 0 && ball.z <= config.courtLength;

              let playerScored = false;
              if (ball.z < netZ) {
                // Landed on player side (Team A)
                if (isInsideCourt) {
                  // Ball landed inside court on player side -> Player failed to defend -> Opponent wins point
                  playerScored = false;
                } else {
                  // Ball landed out of bounds on player side -> Opponent hit it out -> Player wins point
                  playerScored = true;
                }
              } else {
                // Landed on opponent side (Team B)
                if (isInsideCourt) {
                  // Ball landed inside court on opponent side -> Opponent failed to return (miss / mistake) -> Player wins point
                  playerScored = true;
                } else {
                  // Ball landed out of bounds on opponent side:
                  // If opponent touched/hit it last, or opponent was executing an intentional mistake, Player wins point!
                  if (ball.lastHitBy === 'OPPONENT_1' || ball.lastHitBy === 'OPPONENT_2' || shouldCpuMiss) {
                    playerScored = true;
                  } else {
                    playerScored = false;
                  }
                }
              }

              if (playerScored) {
                scoreRef.current.player += 1;
                volleyballAudio.playScoreFanfare(true);
              } else {
                scoreRef.current.opponent += 1;
                volleyballAudio.playScoreFanfare(false);
              }
              setScore({ ...scoreRef.current });

              // Reset player save count and pick a new dynamic threshold based on age group and score lead
              playerSaveCountRef.current = 0;
              setPlayerSaveCount(0);
              const nextThreshold = getRandomMissThreshold(
                selectedAgeRef.current,
                scoreRef.current.player,
                scoreRef.current.opponent
              );
              cpuMissThresholdRef.current = nextThreshold;
              setCpuMissThreshold(nextThreshold);

              // Check if game finish condition reached (targetPoints points to win / loose)
              if (scoreRef.current.player >= targetPointsRef.current || scoreRef.current.opponent >= targetPointsRef.current) {
                const matchWinner = scoreRef.current.player >= targetPointsRef.current ? 'player' : 'opponent';
                isGameOverRef.current = true;
                setGameOver({ isOver: true, winner: matchWinner });

                // Switch off camera hardware immediately
                stopCamera();

                // Clear any pending countdown
                if (countdownTimerRef.current) {
                  clearTimeout(countdownTimerRef.current);
                  countdownTimerRef.current = null;
                }
                setCountdown(null);
                isServingCountdownRef.current = false;

                // Play victory / defeat audio
                if (matchWinner === 'player') {
                  cartoonyAudio.playVictory();
                } else {
                  cartoonyAudio.playDefeat();
                }
                return;
              }

              // Auto serve next rally with 3-2-1 countdown after short pause
              setTimeout(() => {
                if (!isGameOverRef.current) {
                  triggerServeWithCountdown(false);
                }
              }, 700);
            }
          }

          // ----------------------------------------------------
          // 3. RASTER PIPELINE: CLEAR & BACKGROUND ARENA
          // ----------------------------------------------------
          if (bgImageRef.current) {
            ctx.drawImage(bgImageRef.current, 0, 0, width, height);
          } else {
            // Arena Gradient (Navy stadium atmosphere) fallback
            const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
            if (courtTheme === 'beach-sand') {
              bgGrad.addColorStop(0, '#0284c7');
              bgGrad.addColorStop(0.38, '#38bdf8');
              bgGrad.addColorStop(0.39, '#e0f2fe');
              bgGrad.addColorStop(1, '#fde68a');
            } else if (courtTheme === 'cyber-stadium') {
              bgGrad.addColorStop(0, '#090d16');
              bgGrad.addColorStop(0.40, '#0f172a');
              bgGrad.addColorStop(1, '#020617');
            } else {
              // Olympic Indoor Arena
              bgGrad.addColorStop(0, '#0b1329');
              bgGrad.addColorStop(0.38, '#172554');
              bgGrad.addColorStop(0.39, '#1e293b');
              bgGrad.addColorStop(1, '#0f172a');
            }
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, width, height);

            // Stadium Floodlights & Crowd Rim
            const vanishingY = height * config.vanishingPointY;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
            ctx.fillRect(0, 0, width, vanishingY);
          }

          // ----------------------------------------------------
          // 4. RENDER TARAFLEX COURT SURFACE & MARKINGS
          // ----------------------------------------------------
          const halfW = config.courtWidth * 0.5;
          const cTL = VolleyballMath.project({ x: -halfW, y: 0, z: config.courtLength }, config, width, height);
          const cTR = VolleyballMath.project({ x: halfW, y: 0, z: config.courtLength }, config, width, height);
          const cBR = VolleyballMath.project({ x: halfW, y: 0, z: 0 }, config, width, height);
          const cBL = VolleyballMath.project({ x: -halfW, y: 0, z: 0 }, config, width, height);

          // 1. Court Platform Depth (3D Thick Edge)
          const edgeDepth = 15;
          const cTL_D = VolleyballMath.project({ x: -halfW, y: -edgeDepth, z: config.courtLength }, config, width, height);
          const cTR_D = VolleyballMath.project({ x: halfW, y: -edgeDepth, z: config.courtLength }, config, width, height);
          const cBR_D = VolleyballMath.project({ x: halfW, y: -edgeDepth, z: 0 }, config, width, height);
          const cBL_D = VolleyballMath.project({ x: -halfW, y: -edgeDepth, z: 0 }, config, width, height);

          // Render Front Edge
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(cBL.x, cBL.y);
          ctx.lineTo(cBR.x, cBR.y);
          ctx.lineTo(cBR_D.x, cBR_D.y);
          ctx.lineTo(cBL_D.x, cBL_D.y);
          ctx.fill();

          // Render Side Edges
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.moveTo(cBL.x, cBL.y);
          ctx.lineTo(cTL.x, cTL.y);
          ctx.lineTo(cTL_D.x, cTL_D.y);
          ctx.lineTo(cBL_D.x, cBL_D.y);
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(cBR.x, cBR.y);
          ctx.lineTo(cTR.x, cTR.y);
          ctx.lineTo(cTR_D.x, cTR_D.y);
          ctx.lineTo(cBR_D.x, cBR_D.y);
          ctx.fill();

          // 2. Main Court Floor Quad
          ctx.beginPath();
          ctx.moveTo(cTL.x, cTL.y);
          ctx.lineTo(cTR.x, cTR.y);
          ctx.lineTo(cBR.x, cBR.y);
          ctx.lineTo(cBL.x, cBL.y);
          ctx.closePath();

          const courtGrad = ctx.createLinearGradient(0, cTL.y, 0, cBL.y);
          if (courtTheme === 'beach-sand') {
            courtGrad.addColorStop(0, '#d97706');
            courtGrad.addColorStop(1, '#f59e0b');
          } else if (courtTheme === 'cyber-stadium') {
            courtGrad.addColorStop(0, '#0f172a');
            courtGrad.addColorStop(1, '#0284c7');
          } else {
            // Olympic Taraflex Blue & Orange Wood
            courtGrad.addColorStop(0, '#1d4ed8'); 
            courtGrad.addColorStop(0.5, '#2563eb');
            courtGrad.addColorStop(1, '#1e40af'); 
          }
          ctx.fillStyle = courtGrad;
          ctx.fill();

          // 3. Court Boundary Lines
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cTL.x, cTL.y);
          ctx.lineTo(cTR.x, cTR.y);
          ctx.lineTo(cBR.x, cBR.y);
          ctx.lineTo(cBL.x, cBL.y);
          ctx.closePath();
          ctx.stroke();

          // Attack Lines (3m from net on both sides: Z = 800 - 300 = 500, Z = 800 + 300 = 1100)
          const netZ = config.courtLength * 0.5;
          const aL1_L = VolleyballMath.project({ x: -halfW, y: 0, z: netZ - 280 }, config, width, height);
          const aL1_R = VolleyballMath.project({ x: halfW, y: 0, z: netZ - 280 }, config, width, height);
          ctx.beginPath();
          ctx.moveTo(aL1_L.x, aL1_L.y);
          ctx.lineTo(aL1_R.x, aL1_R.y);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
          ctx.lineWidth = 2;
          ctx.stroke();

          const aL2_L = VolleyballMath.project({ x: -halfW, y: 0, z: netZ + 280 }, config, width, height);
          const aL2_R = VolleyballMath.project({ x: halfW, y: 0, z: netZ + 280 }, config, width, height);
          ctx.beginPath();
          ctx.moveTo(aL2_L.x, aL2_L.y);
          ctx.lineTo(aL2_R.x, aL2_R.y);
          ctx.stroke();

          // Center Net Line on Floor
          const netLineL = VolleyballMath.project({ x: -halfW, y: 0, z: netZ }, config, width, height);
          const netLineR = VolleyballMath.project({ x: halfW, y: 0, z: netZ }, config, width, height);
          ctx.beginPath();
          ctx.moveTo(netLineL.x, netLineL.y);
          ctx.lineTo(netLineR.x, netLineR.y);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.stroke();

          // ----------------------------------------------------
          // 5. BALL TRAJECTORY FORECAST & LANDING TARGET RING
          // ----------------------------------------------------
          if (enableTrajectory && ball.currentPhase === 'IN_PLAY') {
            // Predict landing point
            const tLanding = Math.max(0.01, (ball.vy + Math.sqrt(Math.max(0, ball.vy * ball.vy + 2 * config.gravity * ball.y))) / config.gravity);
            const landX = ball.x + ball.vx * tLanding;
            const landZ = ball.z + ball.vz * tLanding;

            const landProj = VolleyballMath.project({ x: landX, y: 0, z: landZ }, config, width, height);
            if (landProj.visible) {
              // Pulsing Target Ring
              const pulse = 1.0 + 0.2 * Math.sin(Date.now() * 0.008);
              ctx.beginPath();
              ctx.ellipse(landProj.x, landProj.y, 22 * landProj.scale * pulse, 9 * landProj.scale * pulse, 0, 0, Math.PI * 2);
              ctx.strokeStyle = '#facc15';
              ctx.lineWidth = 3;
              ctx.stroke();

              ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
              ctx.fill();

              // Crosshair
              ctx.beginPath();
              ctx.moveTo(landProj.x - 8 * landProj.scale, landProj.y);
              ctx.lineTo(landProj.x + 8 * landProj.scale, landProj.y);
              ctx.moveTo(landProj.x, landProj.y - 4 * landProj.scale);
              ctx.lineTo(landProj.x, landProj.y + 4 * landProj.scale);
              ctx.stroke();
            }

            // Arc line forecast
            ctx.beginPath();
            const startProj = VolleyballMath.project({ x: ball.x, y: ball.y, z: ball.z }, config, width, height);
            ctx.moveTo(startProj.x, startProj.y);
            const steps = 14;
            for (let i = 1; i <= steps; i++) {
              const st = (tLanding * i) / steps;
              const sx = ball.x + ball.vx * st;
              const sy = Math.max(0, ball.y + ball.vy * st - 0.5 * config.gravity * st * st);
              const sz = ball.z + ball.vz * st;
              const sp = VolleyballMath.project({ x: sx, y: sy, z: sz }, config, width, height);
              if (sp.visible) {
                ctx.lineTo(sp.x, sp.y);
              }
            }
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // ----------------------------------------------------
          // 6. CONTACT SHADOWS (BALL & PLAYERS)
          // ----------------------------------------------------
          if (enableShadows) {
            // Ball Shadow
            const ballShadow = VolleyballMath.calculateShadow(
              { x: ball.x, y: ball.y, z: ball.z },
              ball.radius,
              config,
              lighting,
              width,
              height
            );

            ctx.beginPath();
            ctx.ellipse(
              ballShadow.x,
              ballShadow.y,
              ballShadow.radiusX,
              ballShadow.radiusY,
              0,
              0,
              Math.PI * 2
            );
            ctx.fillStyle = `rgba(15, 23, 42, ${ballShadow.alpha})`;
            ctx.fill();

            // Player Shadows
            players.forEach((p) => {
              const pShadow = VolleyballMath.calculateShadow(
                { x: p.x, y: p.y, z: p.z },
                36 * athleteScaleState,
                config,
                lighting,
                width,
                height
              );
              ctx.beginPath();
              ctx.ellipse(pShadow.x, pShadow.y, pShadow.radiusX, pShadow.radiusY, 0, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(15, 23, 42, ${pShadow.alpha * 0.85})`;
              ctx.fill();
            });
          }

          // ----------------------------------------------------
          // 7. DEPTH-SORTED ENTITY RENDERING (PLAYERS, NET, BALL)
          // ----------------------------------------------------
          type RenderItem =
            | { type: 'net'; z: number }
            | { type: 'ball'; z: number }
            | { type: 'player'; z: number; player: VolleyballPlayer };

          const renderQueue: RenderItem[] = [
            { type: 'net', z: netZ },
            { type: 'ball', z: ball.z },
            ...players.map((p) => ({ type: 'player' as const, z: p.z, player: p })),
          ];

          // Sort Far to Near (+Z to 0)
          renderQueue.sort((a, b) => b.z - a.z);

          renderQueue.forEach((item) => {
            if (item.type === 'net') {
              // Render Professional Volleyball Net
              const netPostL_B = VolleyballMath.project({ x: -halfW - 10, y: 0, z: netZ }, config, width, height);
              const netPostL_T = VolleyballMath.project({ x: -halfW - 10, y: config.netHeight + 30, z: netZ }, config, width, height);
              const netPostR_B = VolleyballMath.project({ x: halfW + 10, y: 0, z: netZ }, config, width, height);
              const netPostR_T = VolleyballMath.project({ x: halfW + 10, y: config.netHeight + 30, z: netZ }, config, width, height);

              const netTopL = VolleyballMath.project({ x: -halfW, y: config.netHeight, z: netZ }, config, width, height);
              const netTopR = VolleyballMath.project({ x: halfW, y: config.netHeight, z: netZ }, config, width, height);
              const netBotL = VolleyballMath.project({ x: -halfW, y: config.netHeight - (config.netMeshHeight || 70), z: netZ }, config, width, height);
              const netBotR = VolleyballMath.project({ x: halfW, y: config.netHeight - (config.netMeshHeight || 70), z: netZ }, config, width, height);

              // 1. Post Base Shadows
              ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
              ctx.beginPath();
              ctx.ellipse(netPostL_B.x, netPostL_B.y, 25 * netTopL.scale, 8 * netTopL.scale, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.beginPath();
              ctx.ellipse(netPostR_B.x, netPostR_B.y, 25 * netTopL.scale, 8 * netTopL.scale, 0, 0, Math.PI * 2);
              ctx.fill();

              // 2. Metallic Posts
              const drawPost = (top: { x: number; y: number }, bot: { x: number; y: number }) => {
                const grad = ctx.createLinearGradient(top.x - 5, 0, top.x + 5, 0);
                grad.addColorStop(0, '#1e293b');
                grad.addColorStop(0.5, '#475569');
                grad.addColorStop(1, '#0f172a');
                ctx.strokeStyle = grad;
                ctx.lineWidth = 10 * netTopL.scale;
                ctx.beginPath();
                ctx.moveTo(bot.x, bot.y);
                ctx.lineTo(top.x, top.y);
                ctx.stroke();

                ctx.fillStyle = '#334155';
                ctx.beginPath();
                ctx.arc(top.x, top.y, 6 * netTopL.scale, 0, Math.PI * 2);
                ctx.fill();
              };

              drawPost(netPostL_T, netPostL_B);
              drawPost(netPostR_T, netPostR_B);

              // 3. Net Mesh Body (Subtle Grid)
              ctx.save();
              ctx.beginPath();
              ctx.moveTo(netTopL.x, netTopL.y);
              ctx.lineTo(netTopR.x, netTopR.y);
              ctx.lineTo(netBotR.x, netBotR.y);
              ctx.lineTo(netBotL.x, netBotL.y);
              ctx.closePath();
              ctx.clip();

              ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
              ctx.fill();

              ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
              ctx.lineWidth = 1;
              const steps = 24;
              for (let i = 0; i <= steps; i++) {
                const ratio = i / steps;
                const tx = netTopL.x + (netTopR.x - netTopL.x) * ratio;
                const ty = netTopL.y + (netTopR.y - netTopL.y) * ratio;
                const bx = netBotL.x + (netBotR.x - netBotL.x) * ratio;
                const by = netBotL.y + (netBotR.y - netBotL.y) * ratio;
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.lineTo(bx, by);
                ctx.stroke();
              }
              const hSteps = 6;
              for (let i = 0; i <= hSteps; i++) {
                const ratio = i / hSteps;
                const lx = netTopL.x + (netBotL.x - netTopL.x) * ratio;
                const ly = netTopL.y + (netBotL.y - netTopL.y) * ratio;
                const rx = netTopR.x + (netBotR.x - netTopR.x) * ratio;
                const ry = netTopR.y + (netBotR.y - netTopR.y) * ratio;
                ctx.beginPath();
                ctx.moveTo(lx, ly);
                ctx.lineTo(rx, ry);
                ctx.stroke();
              }
              ctx.restore();

              // 4. Top White Binding Tape
              ctx.lineWidth = Math.max(4, 10 * netTopL.scale);
              ctx.strokeStyle = '#ffffff';
              ctx.beginPath();
              ctx.moveTo(netTopL.x, netTopL.y);
              ctx.lineTo(netTopR.x, netTopR.y);
              ctx.stroke();

              // 5. Bottom White Binding Tape
              ctx.lineWidth = Math.max(3, 6 * netTopL.scale);
              ctx.beginPath();
              ctx.moveTo(netBotL.x, netBotL.y);
              ctx.lineTo(netBotR.x, netBotR.y);
              ctx.stroke();
            } else if (item.type === 'player') {
              // Render 2.5D Animated Volleyball Athlete (Duplicated Size)
              const p = item.player;
              const pProj = VolleyballMath.project({ x: p.x, y: p.y, z: p.z }, config, width, height);
              if (pProj.visible) {
                const athleteScale = athleteScaleState;
                const pScale = pProj.scale * athleteScale;
                const headRadius = 14 * pScale;
                const torsoHeight = 44 * pScale;
                const legHeight = 36 * pScale;
                const totalH = (headRadius * 2 + torsoHeight + legHeight);

                ctx.save();
                ctx.translate(pProj.x, pProj.y);

                // Player Overhead Marker (for active player)
                if (p.isPlayerControlled) {
                  ctx.fillStyle = '#10b981';
                  ctx.beginPath();
                  ctx.moveTo(0, -totalH - 12 * pScale);
                  ctx.lineTo(-6 * pScale, -totalH - 22 * pScale);
                  ctx.lineTo(6 * pScale, -totalH - 22 * pScale);
                  ctx.closePath();
                  ctx.fill();
                }

                // Legs & Shoes
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 5 * pScale;
                ctx.beginPath();
                ctx.moveTo(-10 * pScale, -legHeight);
                ctx.lineTo(-10 * pScale, 0);
                ctx.moveTo(10 * pScale, -legHeight);
                ctx.lineTo(10 * pScale, 0);
                ctx.stroke();

                // Shoes
                ctx.fillStyle = '#f8fafc';
                ctx.fillRect(-14 * pScale, -4 * pScale, 10 * pScale, 5 * pScale);
                ctx.fillRect(6 * pScale, -4 * pScale, 10 * pScale, 5 * pScale);

                // Torso / Athletic Jersey
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.roundRect(-16 * pScale, -legHeight - torsoHeight, 32 * pScale, torsoHeight, 6 * pScale);
                ctx.fill();
                ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
                ctx.lineWidth = 2 * pScale;
                ctx.stroke();

                // Jersey Number
                ctx.fillStyle = '#ffffff';
                ctx.font = `bold ${Math.max(10, 16 * pScale)}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(`${p.jerseyNumber}`, 0, -legHeight - torsoHeight * 0.5);

                // Arms & Hands (Carved / Curved arms extending forward to opposite side)
                const isRaisingHands = 
                  p.isJumping || 
                  p.actionCooldown > 12;

                const isOpponent = p.team === 'TEAM_B';

                // Define shoulders at outer torso edges
                const leftShoulderX = -15 * pScale;
                const rightShoulderX = 15 * pScale;
                const shoulderY = -legHeight - torsoHeight * 0.85;

                let leftArm: { cx: number; cy: number; hx: number; hy: number };
                let rightArm: { cx: number; cy: number; hx: number; hy: number };

                if (isRaisingHands) {
                  if (!isOpponent) {
                    // Player / Team A: Facing net (+Z, upwards on screen)
                    // Curved arms reaching high and forward into opposite court
                    leftArm = {
                      cx: -26 * pScale,
                      cy: -legHeight - torsoHeight * 1.35,
                      hx: -12 * pScale,
                      hy: -legHeight - torsoHeight * 1.75,
                    };
                    rightArm = {
                      cx: 28 * pScale,
                      cy: -legHeight - torsoHeight * 1.4,
                      hx: -2 * pScale, // Reaching across to opposite side with spike carve
                      hy: -legHeight - torsoHeight * 1.85,
                    };
                  } else {
                    // Opponent / Team B: Facing player court (-Z, downwards on screen)
                    leftArm = {
                      cx: -26 * pScale,
                      cy: -legHeight - torsoHeight * 0.4,
                      hx: -12 * pScale,
                      hy: -legHeight - torsoHeight * 0.05,
                    };
                    rightArm = {
                      cx: 26 * pScale,
                      cy: -legHeight - torsoHeight * 0.4,
                      hx: 2 * pScale,
                      hy: -legHeight - torsoHeight * 0.05,
                    };
                  }
                } else {
                  if (!isOpponent) {
                    // Player resting / ready position (Hands DOWN & spread open to left/right):
                    leftArm = {
                      cx: -26 * pScale,
                      cy: -legHeight - torsoHeight * 0.45,
                      hx: -24 * pScale,
                      hy: -legHeight - torsoHeight * 0.20,
                    };
                    rightArm = {
                      cx: 26 * pScale,
                      cy: -legHeight - torsoHeight * 0.45,
                      hx: 24 * pScale,
                      hy: -legHeight - torsoHeight * 0.20,
                    };
                  } else {
                    // Opponent resting / ready position (Hands DOWN & spread open to left/right):
                    leftArm = {
                      cx: -26 * pScale,
                      cy: -legHeight - torsoHeight * 0.45,
                      hx: -24 * pScale,
                      hy: -legHeight - torsoHeight * 0.20,
                    };
                    rightArm = {
                      cx: 26 * pScale,
                      cy: -legHeight - torsoHeight * 0.45,
                      hx: 24 * pScale,
                      hy: -legHeight - torsoHeight * 0.20,
                    };
                  }
                }

                // Draw Curved ("Carved") Arms
                ctx.strokeStyle = '#fed7aa'; // Skin tone
                ctx.lineWidth = 6 * pScale;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';

                // Left Arm
                ctx.beginPath();
                ctx.moveTo(leftShoulderX, shoulderY);
                ctx.quadraticCurveTo(leftArm.cx, leftArm.cy, leftArm.hx, leftArm.hy);
                ctx.stroke();

                // Right Arm
                ctx.beginPath();
                ctx.moveTo(rightShoulderX, shoulderY);
                ctx.quadraticCurveTo(rightArm.cx, rightArm.cy, rightArm.hx, rightArm.hy);
                ctx.stroke();

                // Draw Hands (Curved Palms / Fists at fingertips)
                const handRadius = 4.5 * pScale;
                ctx.fillStyle = '#fdba74';
                ctx.strokeStyle = 'rgba(234, 88, 12, 0.6)';
                ctx.lineWidth = 1 * pScale;

                ctx.beginPath();
                ctx.arc(leftArm.hx, leftArm.hy, handRadius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(rightArm.hx, rightArm.hy, handRadius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                // Head
                ctx.beginPath();
                ctx.arc(0, -legHeight - torsoHeight - headRadius, headRadius, 0, Math.PI * 2);
                ctx.fillStyle = '#fed7aa';
                ctx.fill();
                ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
                ctx.stroke();

                // Hair / Headband
                ctx.fillStyle = '#1e293b';
                ctx.beginPath();
                ctx.arc(0, -legHeight - torsoHeight - headRadius - 2 * pScale, headRadius * 0.9, Math.PI, 0);
                ctx.fill();

                ctx.restore();
              }
            } else if (item.type === 'ball') {
              // Render Analytical Volleyball Sphere with Mikasa Panels & Specular
              const bProj = VolleyballMath.project({ x: ball.x, y: ball.y, z: ball.z }, config, width, height);
              if (bProj.visible) {
                const scaledRadius = ball.radius * bProj.scale;
                VolleyballMath.renderAnalyticalVolleyball(
                  ctx,
                  bProj.x,
                  bProj.y,
                  scaledRadius,
                  ball.rotation,
                  lighting
                );
              }
            }
          });
        }
      }

      animFrameIdRef.current = requestAnimationFrame(renderLoop);
    };

    function netPostL_L(p: { x: number; y: number }) {
      return p.x;
    }

    animFrameIdRef.current = requestAnimationFrame(renderLoop);
    return () => {
      active = false;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [
    isPlaying,
    courtTheme,
    enableShadows,
    enableTrajectory,
    rallyCount,
    focalLengthState,
    cameraHeightState,
    vanishingPointYState,
    restitutionState,
    azimuthState,
    elevationState,
    courtWidthState,
    ballSizeState,
    netHeightState,
    netMeshHeightState
  ]);

  return (
    <div
      id="volleyball-sandbox-root"
      className={
        isStandaloneGame
          ? 'w-full h-full min-h-screen flex flex-col relative bg-slate-950 overflow-hidden select-none'
          : `w-full flex flex-col gap-3 ${isDebug ? 'max-w-7xl mx-auto' : 'w-full flex-1 px-2 sm:px-4 py-2'}`
      }
    >
      <div
        ref={containerRef}
        id="volleyball-sandbox-container"
        className={
          isStandaloneGame
            ? 'relative w-full h-screen flex-1 flex items-center justify-center overflow-hidden bg-slate-950'
            : `relative w-full aspect-[16/9] ${
                isDebug
                  ? 'min-h-[380px] max-h-[620px]'
                  : 'flex-1 min-h-[460px] sm:min-h-[540px] md:min-h-[620px] lg:min-h-[720px] max-h-[calc(100vh-90px)]'
              } rounded-3xl overflow-hidden border-3 border-slate-900 bg-slate-950 shadow-[6px_6px_0px_#0f172a]`
        }
      >
        {/* Hidden Video Feed for MediaPipe Vision */}
        <video ref={videoRef} playsInline muted className="hidden" />

        {/* Canvas Layer */}
        <canvas
          ref={canvasRef}
          id="volleyball-game-canvas"
          width={dimensions.width}
          height={dimensions.height}
          className="w-full h-full block"
        />

        {/* Live Picture-in-Picture Motion Mode Feed Overlay - Half size, top-right, standalone feedbox */}
        {controlMode === 'camera-motion' && !gameOver.isOver && (
          <div
            id="volleyball-camera-feed-box"
            className={`absolute ${
              isStandaloneGame ? 'top-16 sm:top-20' : 'top-14 sm:top-16'
            } right-3 sm:right-4 z-30 pointer-events-auto w-22 sm:w-26 aspect-[4/3] rounded-xl overflow-hidden bg-slate-950 border-2 border-slate-900 shadow-[3px_3px_0px_#0f172a] flex items-center justify-center animate-in fade-in duration-300`}
          >
            <canvas
              ref={cameraCanvasRef}
              width={192}
              height={144}
              className="w-full h-full block object-cover"
            />

            {/* Tiny tracking indicator dot in corner */}
            <span
              className={`absolute top-1 right-1 w-2 h-2 rounded-full border border-slate-900 ${
                isNoseTracked
                  ? 'bg-emerald-400 animate-pulse'
                  : isCameraActive
                  ? 'bg-amber-400'
                  : 'bg-rose-500'
              }`}
              title={isNoseTracked ? 'Head tracked' : 'Searching head'}
            />
          </div>
        )}

        {/* TOP HUD: Scores & Match Telemetry */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none z-20">
          {/* Left: Scoreboard */}
          <div className="flex items-center gap-2 pointer-events-auto">
            {/* Score badge - white bg ONLY on VS label */}
            <div className="flex items-center gap-1.5 font-mono">
              <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-emerald-500 text-white font-black border-2 border-slate-900 shadow-[0_3px_0_#0f172a]">
                <span className="text-[10px] sm:text-[11px] font-black tracking-wider uppercase opacity-90">{t.you}</span>
                <span className="text-xl sm:text-2xl font-mono font-black leading-none">{score.player}</span>
              </div>

              <span className="px-1.5 py-0.5 rounded-lg bg-white text-slate-900 border-2 border-slate-900 font-mono font-black text-[10px] shadow-[0_2px_0_#0f172a]">
                {t.vs}
              </span>

              <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-sky-500 text-white font-black border-2 border-slate-900 shadow-[0_3px_0_#0f172a]">
                <span className="text-xl sm:text-2xl font-mono font-black leading-none">{score.opponent}</span>
                <span className="text-[10px] sm:text-[11px] font-black tracking-wider uppercase opacity-90">{t.ai}</span>
              </div>
            </div>

            {/* In-canvas quick toggles when isDebug is true */}
            {isDebug && !isStandaloneGame && (
              <div className="hidden md:flex items-center gap-2 bg-slate-900/80 border border-slate-800 rounded-xl px-2 py-1 font-mono text-[10px] pointer-events-auto text-white">
                <button
                  onClick={() => setEnableTrajectory((prev) => !prev)}
                  className={`px-2 py-0.5 rounded transition cursor-pointer ${enableTrajectory ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}
                >
                  TRAJECTORY: {enableTrajectory ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => setEnableShadows((prev) => !prev)}
                  className={`px-2 py-0.5 rounded transition cursor-pointer ${enableShadows ? 'bg-emerald-500 text-white font-bold' : 'text-slate-400 hover:text-white'}`}
                >
                  SHADOWS: {enableShadows ? 'ON' : 'OFF'}
                </button>
              </div>
            )}
          </div>

          {/* Right: Mode Selector, Settings & Exit */}
          <div className="flex items-center gap-2 pointer-events-auto">
            {isStandaloneGame && onExitGame && (
              <button
                onClick={onExitGame}
                className="w-10 h-10 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white border-2 border-slate-900 shadow-[0_4px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer flex items-center justify-center -rotate-3 hover:rotate-0"
                title="Exit Game (ESC)"
                aria-label="Exit Game"
              >
                <X className="w-5 h-5 stroke-[3]" />
              </button>
            )}
          </div>
        </div>

        {/* Bottom-Left Lean Combo Pill */}
        {rallyCount > 0 && (
          <div className="absolute bottom-4 left-4 pointer-events-none z-30 animate-pulse">
            <div className="flex items-center gap-1.5 bg-amber-400 border-2 border-slate-900 rounded-xl px-2.5 py-1 shadow-[0_3px_0_#0f172a] text-slate-950 font-mono font-black text-xs -rotate-1">
              <Flame className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
              <span className="text-[10px] tracking-wider uppercase font-bold text-slate-900">{t.combo}</span>
              <span className="text-xs font-black bg-slate-950 text-amber-300 px-1.5 py-0.5 rounded-md leading-none">
                {rallyCount}x
              </span>
            </div>
          </div>
        )}

        {/* FLOATING TIMING QUALITY BADGE */}
        {timingFeedback && timingFeedback.timestamp && Date.now() - timingFeedback.timestamp < 1200 && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 pointer-events-none z-30 animate-bounce">
            <div
              className={`px-5 py-2 rounded-2xl font-black text-sm tracking-wide shadow-2xl border flex items-center gap-2 backdrop-blur-md ${
                timingFeedback.quality === 'PERFECT'
                  ? 'bg-emerald-500/90 text-slate-950 border-emerald-400'
                  : timingFeedback.quality === 'GOOD'
                  ? 'bg-cyan-500/90 text-slate-950 border-cyan-400'
                  : timingFeedback.quality === 'EARLY' || timingFeedback.quality === 'LATE'
                  ? 'bg-amber-500/90 text-slate-950 border-amber-400'
                  : 'bg-rose-500/90 text-white border-rose-400'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{timingFeedback.actionText || 'HIT'}</span>
              {Boolean(timingFeedback.scoreBonus && timingFeedback.scoreBonus > 0) && (
                <span className="text-xs font-mono font-bold">+{timingFeedback.scoreBonus} PTS</span>
              )}
            </div>
          </div>
        )}

        {/* BOTTOM CONTROLS & INSTRUCTION OVERLAY */}
        <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row items-center justify-between gap-3 pointer-events-none z-20">
          {/* Mobile / Touch Action Button */}
          <div className="flex sm:hidden items-center gap-3 pointer-events-auto">
            <button
              onClick={handlePlayerJump}
              className="px-4 py-3 rounded-2xl bg-cyan-500 active:bg-cyan-400 text-slate-950 font-black text-sm shadow-xl shadow-cyan-500/30 cursor-pointer"
            >
              JUMP (F)
            </button>
            <button
              onClick={handlePlayerHitAction}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 active:from-emerald-300 text-slate-950 font-black text-base shadow-xl shadow-emerald-500/30 cursor-pointer"
            >
              HIT / SPIKE (SPACE)
            </button>
          </div>
        </div>

        {/* Floating 3D Tuner Overlay for Fullscreen Standalone Mode */}
        {isDebug && isStandaloneGame && (
          <div
            id="volleyball-floating-tuner"
            className="absolute right-4 top-16 bottom-20 w-80 bg-slate-900/90 backdrop-blur-md border-2 border-slate-800 rounded-2xl p-4 text-xs text-white z-40 flex flex-col gap-4 shadow-2xl overflow-y-auto pointer-events-auto select-none"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-1">
              <span className="font-mono font-black tracking-wider text-amber-400 uppercase flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-amber-400" />
                3D Live Tuner
              </span>
              <button
                onClick={onToggleDebug}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
                title="Close Tuner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Light Azimuth Control */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Sun className="w-3 h-3 text-amber-400" />
                  Light Azimuth
                </span>
                <span className="font-mono text-amber-400">{azimuthState}°</span>
              </div>
              <input
                id="slider-azimuth-float"
                type="range"
                min="0"
                max="360"
                value={azimuthState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAzimuthState(val);
                  lightingRef.current.azimuth = val;
                }}
                className="w-full accent-amber-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Light Elevation Control */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  Light Elevation
                </span>
                <span className="font-mono text-amber-400">{elevationState}°</span>
              </div>
              <input
                id="slider-elevation-float"
                type="range"
                min="10"
                max="85"
                value={elevationState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setElevationState(val);
                  lightingRef.current.elevation = val;
                }}
                className="w-full accent-amber-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Camera Focal Length f */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Sliders className="w-3 h-3 text-cyan-400" />
                  Focal Length
                </span>
                <span className="font-mono text-cyan-400">{focalLengthState} px</span>
              </div>
              <input
                id="slider-focal-length-float"
                type="range"
                min="260"
                max="750"
                step="10"
                value={focalLengthState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setFocalLengthState(val);
                  configRef.current.focalLength = val;
                }}
                className="w-full accent-cyan-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Camera Height */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Sliders className="w-3 h-3 text-purple-400" />
                  Camera Height
                </span>
                <span className="font-mono text-purple-400">{cameraHeightState} px</span>
              </div>
              <input
                id="slider-camera-height-float"
                type="range"
                min="100"
                max="450"
                step="5"
                value={cameraHeightState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCameraHeightState(val);
                  configRef.current.cameraHeight = val;
                }}
                className="w-full accent-purple-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Vanishing Point Y */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Sliders className="w-3 h-3 text-emerald-400" />
                  Vanishing Point Y
                </span>
                <span className="font-mono text-emerald-400">{vanishingPointYState.toFixed(2)}</span>
              </div>
              <input
                id="slider-vanishing-point-float"
                type="range"
                min="0.25"
                max="0.65"
                step="0.01"
                value={vanishingPointYState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVanishingPointYState(val);
                  configRef.current.vanishingPointY = val;
                }}
                className="w-full accent-emerald-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Restitution / Bounce */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Activity className="w-3 h-3 text-blue-400" />
                  Ball Bounce
                </span>
                <span className="font-mono text-blue-400">{restitutionState.toFixed(2)}</span>
              </div>
              <input
                id="slider-restitution-float"
                type="range"
                min="0.40"
                max="0.95"
                step="0.02"
                value={restitutionState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setRestitutionState(val);
                  configRef.current.restitution = val;
                }}
                className="w-full accent-blue-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Court Width Control */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Sliders className="w-3 h-3 text-amber-500" />
                  Court Width
                </span>
                <span className="font-mono text-amber-500">{courtWidthState} px</span>
              </div>
              <input
                id="slider-court-width-float"
                type="range"
                min="800"
                max="1600"
                step="50"
                value={courtWidthState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCourtWidthState(val);
                  configRef.current.courtWidth = val;
                }}
                className="w-full accent-amber-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Ball Size Control */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Target className="w-3 h-3 text-rose-400" />
                  Ball Size (Radius)
                </span>
                <span className="font-mono text-rose-400">{ballSizeState} px</span>
              </div>
              <input
                id="slider-ball-size-float"
                type="range"
                min="8"
                max="45"
                step="1"
                value={ballSizeState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setBallSizeState(val);
                  ballRef.current.radius = val;
                }}
                className="w-full accent-rose-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Athlete Size Control */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-emerald-400" />
                  Player Athlete Size
                </span>
                <span className="font-mono text-emerald-400">{athleteScaleState.toFixed(1)}x {athleteScaleState === 2.0 ? '(Duplicated)' : ''}</span>
              </div>
              <input
                id="slider-athlete-size-float"
                type="range"
                min="1.0"
                max="3.0"
                step="0.1"
                value={athleteScaleState}
                onChange={(e) => {
                  setAthleteScaleState(Number(e.target.value));
                }}
                className="w-full accent-emerald-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Net Height Control */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Activity className="w-3 h-3 text-orange-400" />
                  Net Height
                </span>
                <span className="font-mono text-orange-400">{netHeightState} px</span>
              </div>
              <input
                id="slider-net-height-float"
                type="range"
                min="120"
                max="480"
                step="5"
                value={netHeightState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setNetHeightState(val);
                  configRef.current.netHeight = val;
                }}
                className="w-full accent-orange-500 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Net Band Height (Mesh Thickness) */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1">
                  <Activity className="w-3 h-3 text-amber-400" />
                  Net Mesh Height
                </span>
                <span className="font-mono text-amber-400">{netMeshHeightState} px</span>
              </div>
              <input
                id="slider-net-mesh-height-float"
                type="range"
                min="40"
                max="280"
                step="5"
                value={netMeshHeightState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setNetMeshHeightState(val);
                  configRef.current.netMeshHeight = val;
                }}
                className="w-full accent-amber-400 cursor-pointer bg-slate-950"
              />
            </div>

            {/* Court Theme Selector */}
            <div className="flex flex-col gap-1.5">
              <span className="text-slate-300 font-medium flex items-center gap-1">
                <Compass className="w-3 h-3 text-teal-400" />
                Court Theme
              </span>
              <div className="grid grid-cols-3 gap-1 mt-1 font-mono text-[9px]">
                {(['indoor-arena', 'beach-sand', 'cyber-stadium'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setCourtTheme(t);
                      configRef.current.courtTheme = t;
                    }}
                    className={`py-1.5 rounded transition cursor-pointer text-center border ${
                      courtTheme === t
                        ? 'bg-teal-500/20 border-teal-400 text-teal-300 font-bold'
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t === 'indoor-arena' ? 'INDOOR' : t === 'beach-sand' ? 'BEACH' : 'CYBER'}
                  </button>
                ))}
              </div>
            </div>

            {/* Trajectory / Shadows Toggles */}
            <div className="border-t border-slate-800 pt-3 flex flex-col gap-2 font-mono text-[10px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">TRAJECTORY LINE</span>
                <button
                  onClick={() => setEnableTrajectory((prev) => !prev)}
                  className={`px-2 py-1 rounded text-[10px] cursor-pointer transition ${enableTrajectory ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'}`}
                >
                  {enableTrajectory ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">SHADOW GEOMETRY</span>
                <button
                  onClick={() => setEnableShadows((prev) => !prev)}
                  className={`px-2 py-1 rounded text-[10px] cursor-pointer transition ${enableShadows ? 'bg-emerald-500 text-white font-bold' : 'bg-slate-800 text-slate-400'}`}
                >
                  {enableShadows ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modern Cartoony Vibrant Loading Screen Overlay */}
        {!isImageLoaded && (
          <div
            id="volleyball-loading-screen"
            className="absolute inset-0 z-50 flex flex-col items-center justify-center p-4 select-none animate-fadeIn overflow-hidden bg-gradient-to-br from-indigo-950/95 via-sky-950/90 to-purple-950/95 backdrop-blur-md text-slate-100"
          >
            {/* Playful Arcade Geometric Pattern Background */}
            <div className="absolute inset-0 bg-[radial-gradient(#38bdf8_2px,transparent_2px)] [background-size:24px_24px] opacity-25 pointer-events-none" />

            {/* Cheerful Animated Ambient Blobs */}
            <div className="absolute top-6 left-8 w-60 h-60 bg-amber-400/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
            <div className="absolute bottom-6 right-8 w-64 h-64 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-sky-400/15 rounded-full blur-3xl pointer-events-none" />

            {/* Central Pop Card */}
            <div className="relative max-w-md w-full bg-gradient-to-b from-slate-900/95 via-indigo-950/95 to-slate-950 border-4 border-slate-900 rounded-[2rem] p-6 sm:p-7 flex flex-col items-center text-center gap-5 shadow-[8px_8px_0px_#0f172a] relative overflow-hidden">
              {/* Top Colorful Arcade Badge */}
              <div className="absolute -top-1 left-1/2 -translate-x-1/2 px-4 py-1 rounded-b-2xl bg-amber-400 text-slate-950 font-mono font-black text-[11px] uppercase tracking-wider border-2 border-t-0 border-slate-900 shadow-[0_3px_0_#0f172a] flex items-center gap-1.5 z-10">
                <Sparkles className="w-3.5 h-3.5 fill-slate-950 text-slate-950 animate-spin" />
                <span>3D VOLLEYBALL ARENA</span>
              </div>

              {/* Bouncing Cartoon Icon */}
              <div className="relative mt-2">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-amber-400 via-amber-300 to-yellow-200 border-4 border-slate-900 flex items-center justify-center text-4xl sm:text-5xl shadow-[5px_5px_0px_#0f172a] -rotate-3 hover:rotate-0 transition-transform">
                  <span className="animate-bounce">🏐</span>
                </div>
                <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-emerald-400 border-2 border-slate-900 flex items-center justify-center text-xs font-black text-slate-950 shadow-[2px_2px_0px_#0f172a] animate-pulse">
                  ⚡
                </span>
                <span className="absolute -bottom-2 -left-2 w-6 h-6 rounded-full bg-sky-400 border-2 border-slate-900 flex items-center justify-center text-[10px] font-black text-slate-950 shadow-[2px_2px_0px_#0f172a]">
                  ✨
                </span>
              </div>

              {/* Main Heading & Dynamic Stage */}
              <div className="flex flex-col items-center gap-2">
                <h2 className="text-2xl sm:text-3xl font-black uppercase font-mono tracking-tight text-white drop-shadow-[0_2px_0_#0f172a]">
                  {t.gettingReady}
                </h2>
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-indigo-900/80 text-amber-300 font-mono font-black text-xs uppercase border-2 border-indigo-700/60 shadow-[2px_2px_0px_#0f172a]">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>{loadingStage}</span>
                </div>
              </div>

              {/* Chunky Candy-Striped Progress Bar */}
              <div className="w-full flex flex-col gap-2">
                <div className="w-full h-6 rounded-full bg-slate-950 p-1 border-3 border-slate-900 shadow-inner overflow-hidden relative">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 border border-slate-900 transition-all duration-150 relative overflow-hidden flex items-center justify-end"
                    style={{ width: `${Math.max(10, loadingProgress)}%` }}
                  >
                    {/* Candy diagonal stripes */}
                    <div
                      className="absolute inset-0 opacity-35"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(45deg, rgba(0,0,0,0.2) 0, rgba(0,0,0,0.2) 8px, transparent 8px, transparent 16px)',
                      }}
                    />
                    <div className="absolute inset-0 bg-white/30 animate-pulse" />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs font-mono font-black px-1 text-slate-300">
                  <span className="flex items-center gap-1 text-slate-400">
                    <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    Ultra 60FPS Mode
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 border border-slate-900 font-mono font-black text-xs shadow-[1px_1px_0px_#0f172a]">
                    {loadingProgress}%
                  </span>
                </div>
              </div>

              {/* Modern Cartoony Gameplay Tip */}
              <div className="w-full px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 text-slate-950 border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] text-xs font-mono font-black text-center flex items-center justify-center gap-1.5 -rotate-0.5">
                <span>{t.gameplayTip}</span>
              </div>
            </div>
          </div>
        )}

        {/* Age Group Selection Overlay - Setup screen before match starts */}
        <AgeSelectionOverlay
          isVisible={isImageLoaded && !hasConfirmedAge}
          language={language}
          onSelect={handleSelectAge}
        />

        {/* Pose Calibration Overlay for Volleyball Motion Tracking */}
        <VolleyballPoseCalibrationModal
          isVisible={isImageLoaded && hasConfirmedAge && controlMode === 'camera-motion' && !isCalibrated && isCalibrating}
          videoRef={videoRef}
          isCameraActive={isCameraActive}
          cameraError={null}
          language={language}
          onComplete={handleCalibrationComplete}
          onSwitchToMouse={handleCalibrationSwitchToMouse}
          onSkip={handleCalibrationSkip}
        />

        {/* 3-2-1 Serve Countdown Overlay */}
        <VolleyballCountdown countdown={countdown} isImageLoaded={isImageLoaded} />

        {/* Cartoony End Screen Modal Overlay - Lean & Compact */}
        <AnimatePresence>
          {gameOver.isOver && (
            <div
              id="game-over-modal-backdrop"
              className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/80 backdrop-blur-sm select-none animate-fadeIn"
            >
              <motion.div
                initial={{ scale: 0.75, y: 15, rotate: -2, opacity: 0 }}
                animate={{ scale: 1, y: 0, rotate: 0, opacity: 1 }}
                exit={{ scale: 0.75, y: 15, opacity: 0 }}
                transition={{ type: 'spring', damping: 18, stiffness: 240 }}
                className={`relative w-full max-w-[270px] sm:max-w-[290px] rounded-3xl border-3 border-slate-900 p-3.5 sm:p-4 flex flex-col items-center text-center gap-2 shadow-[6px_6px_0px_#0f172a] text-slate-950 overflow-visible ${
                  gameOver.winner === 'player' ? 'bg-amber-400' : 'bg-sky-400'
                }`}
              >
                {/* Floating Mascot Icon */}
                <div
                  className={`w-11 h-11 -mt-9 sm:-mt-10 rounded-2xl border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] flex items-center justify-center ${
                    gameOver.winner === 'player' ? 'bg-amber-300 rotate-3 animate-bounce' : 'bg-rose-300 -rotate-3'
                  }`}
                >
                  {gameOver.winner === 'player' ? (
                    <Trophy className="w-5 h-5 text-amber-600 fill-amber-400 stroke-slate-900 stroke-[2.5]" />
                  ) : (
                    <Bot className="w-5 h-5 text-slate-800 stroke-slate-900 stroke-[2.5]" />
                  )}
                </div>

                {/* Header & Winner Badge */}
                <div className="flex flex-col items-center gap-0.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase font-mono tracking-wider border-2 border-slate-900 shadow-[1px_1px_0px_#0f172a] ${
                      gameOver.winner === 'player'
                        ? 'bg-emerald-400 text-slate-950 -rotate-1'
                        : 'bg-rose-400 text-white rotate-1'
                    }`}
                  >
                    {gameOver.winner === 'player' ? t.youWon : t.cpuWon}
                  </span>

                  <h2 className="text-xl sm:text-2xl font-black font-mono tracking-tight uppercase text-slate-950 drop-shadow-[0_1px_0_#ffffff]">
                    {gameOver.winner === 'player' ? t.victory : t.gameOver}
                  </h2>

                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-900 leading-tight">
                    {gameOver.winner === 'player'
                      ? (language === 'ar' ? `لقد سجلت ${targetPoints} نقاط لتفوز بالمباراة!` : `You reached ${targetPoints} points to win!`)
                      : (language === 'ar' ? `وصل الكمبيوتر إلى ${targetPoints} نقاط أولاً.` : `The CPU reached ${targetPoints} points first.`)}
                  </p>
                </div>

                {/* Scoreboard Showdown */}
                <div className="w-full flex items-center justify-around bg-slate-950/15 py-1 px-3 rounded-xl border-2 border-slate-900 font-mono">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase opacity-85">{t.you}</span>
                    <span className="text-2xl font-black leading-none">{score.player}</span>
                  </div>

                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white text-slate-950 border border-slate-900 shadow-[1px_1px_0px_#0f172a]">
                    {t.vs}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <span className="text-2xl font-black leading-none">{score.opponent}</span>
                    <span className="text-[10px] font-black uppercase opacity-85">{t.ai}</span>
                  </div>
                </div>

                {/* Camera Powered Off Note */}
                <div className="flex items-center gap-1 text-[9px] font-mono font-bold text-slate-900/80">
                  <CameraOff className="w-3 h-3 text-slate-800" />
                  <span>{t.cameraOff}</span>
                </div>

                {/* Action Buttons: Play Again & Go Back to Home */}
                <div className="w-full flex flex-col gap-1.5 pt-0.5">
                  <button
                    id="btn-volleyball-play-again"
                    onClick={handlePlayAgain}
                    className="w-full py-2 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-3 border-slate-900 shadow-[2.5px_2.5px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[0.5px_0.5px_0px_#0f172a] font-mono font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{t.playAgain}</span>
                  </button>

                  <button
                    id="btn-volleyball-back-home"
                    onClick={handleBackToHome}
                    className="w-full py-1.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-950 border-3 border-slate-900 shadow-[2.5px_2.5px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[0.5px_0.5px_0px_#0f172a] font-mono font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <Home className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{t.goBackHome}</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Engineer Tuning Panel (Only visible in Debug mode and not standalone) */}
      {isDebug && !isStandaloneGame && (
        <>
          <div
            id="volleyball-controls-grid"
            className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 text-xs text-white"
          >
            {/* Light Azimuth Control */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  Light Azimuth
                </span>
                <span className="font-mono text-amber-400">{azimuthState}°</span>
              </div>
              <input
                id="slider-azimuth"
                type="range"
                min="0"
                max="360"
                value={azimuthState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setAzimuthState(val);
                  lightingRef.current.azimuth = val;
                }}
                className="w-full accent-amber-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0° (East)</span>
                <span>180° (West)</span>
                <span>360°</span>
              </div>
            </div>

            {/* Light Elevation Control */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  Light Elevation
                </span>
                <span className="font-mono text-amber-400">{elevationState}°</span>
              </div>
              <input
                id="slider-elevation"
                type="range"
                min="10"
                max="85"
                value={elevationState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setElevationState(val);
                  lightingRef.current.elevation = val;
                }}
                className="w-full accent-amber-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>10° (Horizon)</span>
                <span>45°</span>
                <span>85° (Zenith)</span>
              </div>
            </div>

            {/* Camera Focal Length f */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  Focal Length (f)
                </span>
                <span className="font-mono text-cyan-400">{focalLengthState} px</span>
              </div>
              <input
                id="slider-focal-length"
                type="range"
                min="260"
                max="750"
                step="10"
                value={focalLengthState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setFocalLengthState(val);
                  configRef.current.focalLength = val;
                }}
                className="w-full accent-cyan-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>260 (Wide FOV)</span>
                <span>480 (Normal)</span>
                <span>750 (Telephoto)</span>
              </div>
            </div>

            {/* Camera Height */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-purple-400" />
                  Camera Height
                </span>
                <span className="font-mono text-purple-400">{cameraHeightState} px</span>
              </div>
              <input
                id="slider-camera-height"
                type="range"
                min="100"
                max="450"
                step="5"
                value={cameraHeightState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCameraHeightState(val);
                  configRef.current.cameraHeight = val;
                }}
                className="w-full accent-purple-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>100 (Low Angle)</span>
                <span>170 (Flatter)</span>
                <span>450 (High Angle)</span>
              </div>
            </div>

            {/* Vanishing Point Y */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                  Vanishing Point Y
                </span>
                <span className="font-mono text-emerald-400">{vanishingPointYState.toFixed(2)}</span>
              </div>
              <input
                id="slider-vanishing-point"
                type="range"
                min="0.25"
                max="0.65"
                step="0.01"
                value={vanishingPointYState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVanishingPointYState(val);
                  configRef.current.vanishingPointY = val;
                }}
                className="w-full accent-emerald-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0.25 (Lower)</span>
                <span>0.48 (Aligned)</span>
                <span>0.65 (Higher)</span>
              </div>
            </div>

            {/* Restitution / Bounce */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-blue-400" />
                  Ball Restitution (e)
                </span>
                <span className="font-mono text-blue-400">{restitutionState.toFixed(2)}</span>
              </div>
              <input
                id="slider-restitution"
                type="range"
                min="0.40"
                max="0.95"
                step="0.02"
                value={restitutionState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setRestitutionState(val);
                  configRef.current.restitution = val;
                }}
                className="w-full accent-blue-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0.40 (Dull)</span>
                <span>0.70 (Standard)</span>
                <span>0.95 (High Bounce)</span>
              </div>
            </div>

            {/* Court Width Control */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-amber-500" />
                  Court Width
                </span>
                <span className="font-mono text-amber-500">{courtWidthState} px</span>
              </div>
              <input
                id="slider-court-width"
                type="range"
                min="800"
                max="1600"
                step="50"
                value={courtWidthState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCourtWidthState(val);
                  configRef.current.courtWidth = val;
                }}
                className="w-full accent-amber-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>800 (Narrow)</span>
                <span>1100 (Olympic)</span>
                <span>1600 (Wide)</span>
              </div>
            </div>

            {/* Ball Size Control */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-rose-400" />
                  Ball Size (Radius)
                </span>
                <span className="font-mono text-rose-400">{ballSizeState} px</span>
              </div>
              <input
                id="slider-ball-size"
                type="range"
                min="8"
                max="45"
                step="1"
                value={ballSizeState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setBallSizeState(val);
                  ballRef.current.radius = val;
                }}
                className="w-full accent-rose-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>8 (Small)</span>
                <span>18 (Standard)</span>
                <span>30 (Increased)</span>
                <span>45 (Mega)</span>
              </div>
            </div>

            {/* Athlete Size Control */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Player Athlete Size
                </span>
                <span className="font-mono text-emerald-400">{athleteScaleState.toFixed(1)}x {athleteScaleState === 2.0 ? '(Duplicated)' : ''}</span>
              </div>
              <input
                id="slider-athlete-size"
                type="range"
                min="1.0"
                max="3.0"
                step="0.1"
                value={athleteScaleState}
                onChange={(e) => {
                  setAthleteScaleState(Number(e.target.value));
                }}
                className="w-full accent-emerald-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>1.0x (Original)</span>
                <span>2.0x (Duplicated)</span>
                <span>3.0x (Giant)</span>
              </div>
            </div>

            {/* Net Height Control */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-orange-400" />
                  Net Height
                </span>
                <span className="font-mono text-orange-400">{netHeightState} px</span>
              </div>
              <input
                id="slider-net-height"
                type="range"
                min="120"
                max="480"
                step="5"
                value={netHeightState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setNetHeightState(val);
                  configRef.current.netHeight = val;
                }}
                className="w-full accent-orange-500 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>160 (Original)</span>
                <span>320 (Duplicated)</span>
                <span>480 (Sky High)</span>
              </div>
            </div>

            {/* Net Mesh Height Control */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-amber-400" />
                  Net Mesh Height
                </span>
                <span className="font-mono text-amber-400">{netMeshHeightState} px</span>
              </div>
              <input
                id="slider-net-mesh-height"
                type="range"
                min="40"
                max="280"
                step="5"
                value={netMeshHeightState}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setNetMeshHeightState(val);
                  configRef.current.netMeshHeight = val;
                }}
                className="w-full accent-amber-400 cursor-pointer bg-slate-950"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>70 (Original)</span>
                <span>140 (Duplicated)</span>
                <span>280 (Full Wall)</span>
              </div>
            </div>

            {/* Court Theme Selector */}
            <div className="flex flex-col gap-2">
              <span className="text-slate-300 font-medium flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-teal-400" />
                Court Theme
              </span>
              <div className="grid grid-cols-3 gap-1.5 mt-1 font-mono text-[10px]">
                {(['indoor-arena', 'beach-sand', 'cyber-stadium'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      setCourtTheme(t);
                      configRef.current.courtTheme = t;
                    }}
                    className={`py-2 rounded transition cursor-pointer text-center border ${
                      courtTheme === t
                        ? 'bg-teal-500/20 border-teal-400 text-teal-300 font-bold'
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {t === 'indoor-arena' ? 'INDOOR' : t === 'beach-sand' ? 'BEACH' : 'CYBER'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optical Proof Explanation */}
          <div className="w-full rounded-xl bg-slate-900/40 border border-slate-800/60 p-3.5 text-xs text-slate-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <span className="text-slate-300 font-semibold">Tuning Insight:</span>
              <span>
                Use the sliders to calibrate the 3D projection parameters! Lowering the <strong>Camera Height</strong> to ~170 and setting <strong>Vanishing Point Y</strong> to ~0.48 lays the court completely flat to match any background stadium environment.
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
export default InteractiveVolleyballSandbox;
