import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import arenaBgUrl from '../../../assets/images/ping_pong_arena_1789911991558.jpg';
import { cartoonyAudio } from '../../../utils/cartoonyAudio';
import { warmupCamera } from '../../../utils/cameraWarmup';
import { mediaPipeLite, setupMediaPipeLite } from '../../../utils/mediapipeLite';
import {
  BallState,
  PaddleState,
  EngineConfig,
  LightingConfig,
  RenderToggles,
  TelemetryMetrics,
  Vector3D,
  CourtZone
} from '../types';
import { 
  INITIAL_ENGINE_CONFIG, 
  INITIAL_LIGHTING_CONFIG, 
  INITIAL_RENDER_TOGGLES 
} from '../constants';
import { getThreePointTarget, createInitialBallState } from '../utils/gameUtils';
import { AIEngine } from '../engine/AIEngine';
import { PingPongPhysicsEngine } from '../engine/PingPongPhysics';
import { Pseudo3DMath } from '../engine/Pseudo3DMath';
import { audioEngine } from '../engine/AudioEngine';
import {
  RotateCcw,
  Sun,
  Layers,
  Eye,
  Activity,
  Zap,
  Sparkles,
  X,
  Camera,
  CameraOff,
  Hand,
  MousePointer,
  Users,
  ChevronRight,
  Sliders
} from 'lucide-react';

import { Language, TRANSLATIONS } from '../../../utils/translations';
import { AgeSelectionOverlay } from '../../../components/home/AgeSelectionOverlay';
import { LoadingScreen } from './LoadingScreen';
import { MatchHUD } from './MatchHUD';
import { CameraFeedBox } from './CameraFeedBox';
import { ServeCountdown } from './ServeCountdown';
import { PoseCalibrationModal } from './PoseCalibrationModal';
import { DebugOverlay } from './DebugOverlay';
import { GameOverModal } from './GameOverModal';

interface InteractiveSandboxProps {
  onSelectTab?: (tab: string) => void;
  isDebug?: boolean;
  onToggleDebug?: () => void;
  onExitGame?: () => void;
  isStandaloneGame?: boolean;
  initialControlMode?: 'camera-motion' | 'mouse-touch' | 'dual-ai';
  initialTargetPoints?: number;
  language?: Language;
}

export const InteractiveSandbox: React.FC<InteractiveSandboxProps> = ({
  onSelectTab,
  isDebug = false,
  onToggleDebug,
  onExitGame,
  isStandaloneGame = false,
  initialControlMode = 'camera-motion',
  initialTargetPoints = 10,
  language = 'en',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const arenaBgImageRef = useRef<HTMLImageElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 960, height: 540 });
  const t = TRANSLATIONS[language];

  // Loading screen & asset preloading state
  const [isImageLoaded, setIsImageLoaded] = useState<boolean>(false);
  const isImageLoadedRef = useRef<boolean>(false);
  isImageLoadedRef.current = isImageLoaded;

  const [loadingProgress, setLoadingProgress] = useState<number>(15);
  const [loadingStage, setLoadingStage] = useState<string>('Inflating 3D ping pong balls... 🏓');

  // Preload Cartoon Arena Background Image with explicit decoding and loading screen
  useEffect(() => {
    warmupCamera();
    let isMounted = true;
    let progressTimer: NodeJS.Timeout;

    // Simulate steady progress bar while image downloads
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
    img.src = arenaBgUrl;

    const finalizeLoad = async () => {
      if (img.decode) {
        try {
          await img.decode();
        } catch {
          // Non-fatal decode fallback
        }
      }

      if (!isMounted) return;

      arenaBgImageRef.current = img;
      setLoadingProgress(100);
      setLoadingStage(t.pitchReady);

      // Short smooth pause at 100% before hiding loading screen
      setTimeout(() => {
        if (isMounted) {
          setIsImageLoaded(true);
          isImageLoadedRef.current = true;
        }
      }, 180);
    };

    if (img.complete && img.naturalWidth !== 0) {
      finalizeLoad();
    } else {
      img.onload = () => {
        finalizeLoad();
      };
      img.onerror = () => {
        if (!isMounted) return;
        setLoadingStage("Ready to Play! 🏓");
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

  // Sync canvas buffer width & height to container layout dimensions dynamically via ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width, height } = entries[0].contentRect;
      const newWidth = Math.floor(width) || 960;
      const newHeight = Math.floor(height) || 540;
      setDimensions({ width: newWidth, height: newHeight });
    });

    resizeObserver.observe(container);
    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Engine configuration
  const [config, setConfig] = useState<EngineConfig>(INITIAL_ENGINE_CONFIG);

  // Dynamic lighting configuration
  const [lighting, setLighting] = useState<LightingConfig>(INITIAL_LIGHTING_CONFIG);

  // Visual trickery toggles
  const [toggles, setToggles] = useState<RenderToggles>(INITIAL_RENDER_TOGGLES);

  // Sound toggle
  const [isMuted, setIsMuted] = useState(false);

  // 3D Camera & Table Tuner visibility state
  const [show3DTuner, setShow3DTuner] = useState<boolean>(false);
  const dynamicCameraXRef = useRef<number>(0);

  // Control Mode selection: 'camera-motion' (Default Right Hand Motion), 'mouse-touch', 'dual-ai'
  const [controlMode, setControlMode] = useState<'camera-motion' | 'mouse-touch' | 'dual-ai'>(initialControlMode);
  const controlModeRef = useRef<'camera-motion' | 'mouse-touch' | 'dual-ai'>('camera-motion');
  controlModeRef.current = controlMode;

  // Game Over state (first to 3 points wins match)
  const [gameOver, setGameOver] = useState<{
    isOver: boolean;
    winner: 'player' | 'opponent' | null;
  }>({
    isOver: false,
    winner: null,
  });
  const isGameOverRef = useRef<boolean>(false);

  // MediaPipe Camera Motion & Low-res Video Stream Refs & States
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isHandTracked, setIsHandTracked] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraMinimized, setIsCameraMinimized] = useState<boolean>(false);
  const lastVideoTimeRef = useRef<number>(-1);

  // Simulation mode: Dual AI vs Manual Player
  const [simulationMode, setSimulationMode] = useState<boolean>(false);
  const simulationModeRef = useRef<boolean>(false);
  simulationModeRef.current = simulationMode;

  const [hasConfirmedAge, setHasConfirmedAge] = useState<boolean>(initialControlMode === 'dual-ai');
  const hasConfirmedAgeRef = useRef<boolean>(initialControlMode === 'dual-ai');
  hasConfirmedAgeRef.current = hasConfirmedAge;
  const [selectedAge, setSelectedAge] = useState<string | null>(null);
  const selectedAgeRef = useRef<string | null>(null);
  selectedAgeRef.current = selectedAge;

  // Pose Calibration Tracking state
  const [isCalibrating, setIsCalibrating] = useState<boolean>(false);
  const isCalibratingRef = useRef<boolean>(false);
  isCalibratingRef.current = isCalibrating;
  const [isCalibrated, setIsCalibrated] = useState<boolean>(false);
  const isCalibratedRef = useRef<boolean>(false);
  isCalibratedRef.current = isCalibrated;

  // Control Mode Selector Handler
  const handleSelectControlMode = useCallback((mode: 'camera-motion' | 'mouse-touch' | 'dual-ai') => {
    setControlMode(mode);
    controlModeRef.current = mode;

    if (mode !== 'dual-ai' && !selectedAge) {
      setHasConfirmedAge(false);
    }

    if (mode === 'camera-motion' && !isCalibratedRef.current && hasConfirmedAgeRef.current) {
      setIsCalibrating(true);
      isCalibratingRef.current = true;
    } else if (mode !== 'camera-motion') {
      setIsCalibrating(false);
      isCalibratingRef.current = false;
    }

    if (mode === 'dual-ai') {
      setSimulationMode(true);
      simulationModeRef.current = true;
    } else {
      setSimulationMode(false);
      simulationModeRef.current = false;
    }
  }, [selectedAge]);

  // Explicitly release and shut down camera hardware stream
  const stopCamera = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
    setIsHandTracked(false);
  }, []);

  // Initialize low-resource 320x240 @ 30fps camera stream when camera-motion mode is active
  const startCamera = useCallback(async () => {
    if (controlModeRef.current !== 'camera-motion' || isGameOverRef.current) {
      stopCamera();
      return;
    }

    try {
      setCameraError(null);
      await setupMediaPipeLite();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { max: 30 },
        },
        audio: false,
      });

      if (isGameOverRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setIsCameraActive(true);
    } catch (err: unknown) {
      console.warn('Camera stream request error in Ping Pong motion mode:', err);
      setCameraError('Camera access unavailable. Switch to Mouse / Touch control.');
      setIsCameraActive(false);
    }
  }, [stopCamera]);

  // Lifecycle manage low-resource camera stream; shut off when game is over or mode changes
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

  // Render camera overlay reticle on top of video feed box
  const drawCameraOverlay = useCallback(
    (hand: { x: number; y: number; z: number; visibility: number } | null) => {
      const overlayCanvas = cameraCanvasRef.current;
      if (!overlayCanvas) return;
      const ctx = overlayCanvas.getContext('2d');
      if (!ctx) return;

      const w = overlayCanvas.width;
      const h = overlayCanvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!hand) return;

      const px = hand.x * w;
      const py = hand.y * h;

      ctx.save();

      // Outer glowing target ring
      ctx.beginPath();
      ctx.arc(px, py, 13, 0, Math.PI * 2);
      ctx.strokeStyle = '#34d399'; // Bright emerald
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Inner fill reticle dot
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();

      // Crosshair notches
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px - 16, py); ctx.lineTo(px - 8, py);
      ctx.moveTo(px + 8, py); ctx.lineTo(px + 16, py);
      ctx.moveTo(px, py - 16); ctx.lineTo(px, py - 8);
      ctx.moveTo(px, py + 8); ctx.lineTo(px, py + 16);
      ctx.stroke();

      ctx.restore();
    },
    []
  );

  // Mutable ref for latest hand coordinates, read with 0ms latency in the 60+ FPS game loop
  const latestHandRef = useRef<{ x: number; y: number; z: number; visibility: number } | null>(null);

  // Dedicated Asynchronous AI Motion Tracking Loop
  // Decoupled from the 60+ FPS game canvas loop so heavy neural inference never blocks the render/physics loop!
  useEffect(() => {
    if (controlMode !== 'camera-motion' || gameOver.isOver) {
      latestHandRef.current = null;
      return;
    }

    let isMounted = true;
    let frameCallbackId: number | null = null;
    let animFrameId: number | null = null;
    let isDetecting = false;

    const processTrackingFrame = () => {
      if (!isMounted) return;

      const video = videoRef.current;
      if (
        video &&
        video.readyState >= 2 &&
        mediaPipeLite.isModelReady() &&
        hasConfirmedAgeRef.current &&
        !isCalibratingRef.current &&
        !isDetecting &&
        video.currentTime !== lastVideoTimeRef.current
      ) {
        lastVideoTimeRef.current = video.currentTime;
        const landmarker = mediaPipeLite.getLandmarker();
        if (landmarker) {
          isDetecting = true;
          try {
            const res = landmarker.detectForVideo(video, performance.now());
            mediaPipeLite.setLatestResult(res);
            const hand = mediaPipeLite.getLatestRightHand();
            latestHandRef.current = hand;
            if (hand) {
              setIsHandTracked(true);
              drawCameraOverlay(hand);
            } else {
              setIsHandTracked(false);
              drawCameraOverlay(null);
            }
          } catch {
            // Graceful frame drop
          } finally {
            isDetecting = false;
          }
        }
      }

      if (isMounted) {
        if ('requestVideoFrameCallback' in HTMLVideoElement.prototype && video && 'requestVideoFrameCallback' in video) {
          frameCallbackId = (video as unknown as { requestVideoFrameCallback: (cb: () => void) => number }).requestVideoFrameCallback(() => {
            processTrackingFrame();
          });
        } else {
          animFrameId = requestAnimationFrame(processTrackingFrame);
        }
      }
    };

    const initialTimer = setTimeout(() => {
      processTrackingFrame();
    }, 80);

    return () => {
      isMounted = false;
      clearTimeout(initialTimer);
      if (frameCallbackId !== null && videoRef.current && 'cancelVideoFrameCallback' in videoRef.current) {
        try {
          (videoRef.current as unknown as { cancelVideoFrameCallback: (id: number) => void }).cancelVideoFrameCallback(frameCallbackId);
        } catch {}
      }
      if (animFrameId !== null) {
        cancelAnimationFrame(animFrameId);
      }
    };
  }, [controlMode, gameOver.isOver, drawCameraOverlay]);

  // Visual Trajectory Forecast line & AI intercept reticle
  const [showTrajectoryForecast, setShowTrajectoryForecast] = useState<boolean>(false);
  const showTrajectoryForecastRef = useRef<boolean>(false);
  showTrajectoryForecastRef.current = showTrajectoryForecast;

  // Simulation speed pace: normal (1.0x), fast (1.35x), hyper (1.75x)
  const [simulationPace, setSimulationPace] = useState<'normal' | 'fast' | 'hyper'>('normal');
  const simulationPaceRef = useRef<'normal' | 'fast' | 'hyper'>('normal');
  simulationPaceRef.current = simulationPace;

  // Score state
  const [score, setScore] = useState({ player: 0, opponent: 0, rally: 0 });
  const scoreRef = useRef({ player: 0, opponent: 0, rally: 0 });
  const [targetPoints, setTargetPoints] = useState<number>(initialTargetPoints);
  const targetPointsRef = useRef<number>(initialTargetPoints);

  // CPU intentional miss state: CPU misses after dynamic threshold based on age group
  const cpuMissThresholdRef = useRef<number>(AIEngine.getRandomMissThreshold(selectedAge));
  const playerSaveCountRef = useRef<number>(0);

  const [playerSaveCount, setPlayerSaveCount] = useState<number>(0);
  const [cpuMissThreshold, setCpuMissThreshold] = useState<number>(cpuMissThresholdRef.current);

  // 3-Point Court Placement: 'left', 'mid', 'right'
  const [activeZone, setActiveZone] = useState<CourtZone>('mid');
  const activeZoneRef = useRef<CourtZone>('mid');

  const [gameMessage, setGameMessage] = useState<string>(
    '⚡ Dual AI Simulation: Players alternate dynamic placement across Left, Mid, and Right points!'
  );

  // Real-time telemetry
  const [telemetry, setTelemetry] = useState<TelemetryMetrics>({
    fps: 60,
    frameTimeMs: 16.6,
    drawCalls: 1,
    trianglesDrawn: 4,
    bandwidthSavedPercent: 94.2,
    fillRateEstimate: '1.2 MP/s (vs 24 MP/s in 3D)',
  });

  // Active game entity states stored in refs to avoid React re-render lag during 60fps loop
  const ballRef = useRef<BallState>(createInitialBallState());

  const playerPaddleRef = useRef<PaddleState>({
    x: 0,
    y: 80,
    z: 60, // Near camera
    width: 170,
    height: 110,
    depthThickness: 55,
    tiltAngle: 0,
    actionCooldown: 0,
  });

  const opponentPaddleRef = useRef<PaddleState>({
    x: 0,
    y: 70,
    z: 1220, // Far side table edge / baseline
    width: 150,
    height: 100,
    depthThickness: 55,
    tiltAngle: 0,
    actionCooldown: 0,
  });

  const trailsRef = useRef<Array<{ x: number; y: number; scale: number; alpha: number }>>([]);
  const lastFrameTimeRef = useRef<number>(performance.now());
  const frameCountRef = useRef<number>(0);
  const fpsTimerRef = useRef<number>(performance.now());

  // Serve Countdown state: 3, 2, 1, 0 ("SERVE!"), or null (in play)
  const [countdown, setCountdown] = useState<number | null>(null);
  const isServingCountdownRef = useRef<boolean>(false);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Serve or reset ball with mathematically computed arc targeting 3 points (Left, Mid, Right)
  const serveBall = useCallback(
    (towardOpponent: boolean = true) => {
      const startX = towardOpponent ? (Math.random() - 0.5) * 60 : opponentPaddleRef.current.x;
      const startY = towardOpponent ? 130 : 120;
      const startZ = towardOpponent ? 100 : config.tableLength + 30;

      // Select target zone: when CPU serves towards player, strategically aim away from player position
      let chosenZone: CourtZone;
      if (!towardOpponent) {
        const px = playerPaddleRef.current.x;
        if (px > 25) {
          // Player is on the right side -> CPU aims left or mid
          chosenZone = Math.random() < 0.8 ? 'left' : 'mid';
        } else if (px < -25) {
          // Player is on the left side -> CPU aims right or mid
          chosenZone = Math.random() < 0.8 ? 'right' : 'mid';
        } else {
          // Player centered -> CPU aims for open side corners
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
      const aimZ = towardOpponent ? config.tableLength * 0.78 : config.tableLength * 0.16;

      activeZoneRef.current = chosenZone;
      setActiveZone(chosenZone);

      const spinY = chosenZone === 'left' ? -1.4 : chosenZone === 'right' ? 1.4 : 0;
      const startPos = { x: startX, y: startY, z: startZ };
      const serveVel = PingPongPhysicsEngine.calculateServe(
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
        vx: serveVel.vx,
        vy: serveVel.vy,
        vz: serveVel.vz,
        spinX: 1.2,
        spinY,
        radius: 18,
      };
      trailsRef.current = [];
    },
    [config]
  );

  // 3-2-1 Animated Countdown before serving
  const triggerServeWithCountdown = useCallback(
    (towardOpponent: boolean = true) => {
      // Do NOT launch countdown if calibration screen is actively required / open
      if (isCalibratingRef.current || (controlModeRef.current === 'camera-motion' && !isCalibratedRef.current)) {
        return;
      }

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
            serveBall(towardOpponent);
            isServingCountdownRef.current = false;

            countdownTimerRef.current = setTimeout(() => {
              setCountdown(null);
            }, 600);
          }, 650);
        }, 650);
      }, 650);
    },
    [config.tableLength, serveBall]
  );

  // Pose Calibration Handlers
  const handleCalibrationComplete = useCallback(() => {
    setIsCalibrating(false);
    isCalibratingRef.current = false;
    setIsCalibrated(true);
    isCalibratedRef.current = true;
    scoreRef.current = { player: 0, opponent: 0, rally: 0 };
    setScore({ player: 0, opponent: 0, rally: 0 });
    setTimeout(() => {
      triggerServeWithCountdown(true);
    }, 200);
  }, [triggerServeWithCountdown]);

  const handleCalibrationSwitchToMouse = useCallback(() => {
    handleSelectControlMode('mouse-touch');
    setIsCalibrating(false);
    isCalibratingRef.current = false;
    setIsCalibrated(true);
    isCalibratedRef.current = true;
    scoreRef.current = { player: 0, opponent: 0, rally: 0 };
    setScore({ player: 0, opponent: 0, rally: 0 });
    setTimeout(() => {
      triggerServeWithCountdown(true);
    }, 200);
  }, [handleSelectControlMode, triggerServeWithCountdown]);

  const handleCalibrationSkip = useCallback(() => {
    cartoonyAudio.playPop();
    setIsCalibrating(false);
    isCalibratingRef.current = false;
    setIsCalibrated(true);
    isCalibratedRef.current = true;
    scoreRef.current = { player: 0, opponent: 0, rally: 0 };
    setScore({ player: 0, opponent: 0, rally: 0 });
    setTimeout(() => {
      triggerServeWithCountdown(true);
    }, 200);
  }, [triggerServeWithCountdown]);

  // Play Again: Reset scores, reset misses, restart camera, trigger fresh countdown
  const handlePlayAgain = useCallback(() => {
    cartoonyAudio.playCoin();

    // Clear any countdown timer
    if (countdownTimerRef.current) {
      clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }

    // Reset scores
    scoreRef.current = { player: 0, opponent: 0, rally: 0 };
    setScore({ player: 0, opponent: 0, rally: 0 });

    // Reset CPU miss tracking based on selected age group
    playerSaveCountRef.current = 0;
    const nextThreshold = AIEngine.getRandomMissThreshold(selectedAgeRef.current, 0, 0);
    cpuMissThresholdRef.current = nextThreshold;
    setPlayerSaveCount(0);
    setCpuMissThreshold(nextThreshold);

    // Reset game over flags
    isGameOverRef.current = false;
    setGameOver({ isOver: false, winner: null });

    // Reset ball & paddles
    ballRef.current = {
      x: 0,
      y: 120,
      z: 200,
      vx: 0,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinY: 0,
      radius: 18,
    };
    trailsRef.current = [];
    playerPaddleRef.current.x = 0;
    playerPaddleRef.current.y = 80;
    opponentPaddleRef.current.x = 0;
    opponentPaddleRef.current.y = 70;

    // Restart camera if in camera motion mode
    if (controlModeRef.current === 'camera-motion') {
      startCamera();
    }

    // Launch serve countdown 3-2-1
    setTimeout(() => {
      triggerServeWithCountdown(true);
    }, 200);
  }, [startCamera, triggerServeWithCountdown]);

  // Go Back to Home: Turn off camera, notify onExitGame
  const handleBackToHome = useCallback(() => {
    cartoonyAudio.playPop();
    stopCamera();
    if (onExitGame) {
      onExitGame();
    }
  }, [onExitGame, stopCamera]);

  // Keyboard shortcut: Press Escape to exit game, Space to serve
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (gameOver.isOver) {
          handleBackToHome();
        } else if (onExitGame) {
          stopCamera();
          onExitGame();
        }
      } else if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        if (isGameOverRef.current) {
          handlePlayAgain();
        } else if (!isServingCountdownRef.current) {
          triggerServeWithCountdown(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (countdownTimerRef.current) {
        clearTimeout(countdownTimerRef.current);
      }
    };
  }, [gameOver.isOver, handleBackToHome, handlePlayAgain, onExitGame, stopCamera, triggerServeWithCountdown]);

  // Trigger initial 3-2-1 countdown when match first launches and isImageLoaded becomes true
  useEffect(() => {
    if (isImageLoaded && hasConfirmedAge) {
      if (controlModeRef.current !== 'camera-motion' || isCalibratedRef.current) {
        triggerServeWithCountdown(true);
      }
    }
  }, [isImageLoaded, hasConfirmedAge, triggerServeWithCountdown]);

  // Handle pointer tracking for paddle (only when mouse/touch control mode is active)
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (controlModeRef.current !== 'mouse-touch') {
      return; // Camera Motion and Dual AI manage paddle position directly
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    // Normalizing coords to world table coordinates
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const canvasX = clientX * scaleX;
    const canvasY = clientY * scaleY;

    // Inverse mapping for player paddle at Z = 60
    const f = config.focalLength;
    const z = playerPaddleRef.current.z;
    const scale = f / (f + z);

    const worldX = (canvasX - canvas.width * 0.5) / scale;
    const vanishingY = canvas.height * config.vanishingPointY;
    const worldY = config.cameraHeight - (canvasY - vanishingY) / scale;

    // Clamp paddle to court playing area boundaries
    const maxReach = config.tableWidth * 0.58;
    const targetX = Math.max(-maxReach, Math.min(maxReach, worldX));
    const targetY = Math.max(15, Math.min(220, worldY));

    // Simple low-pass filter on manual input to prevent sensor jitter
    playerPaddleRef.current.x += (targetX - playerPaddleRef.current.x) * 0.85;
    playerPaddleRef.current.y += (targetY - playerPaddleRef.current.y) * 0.85;
  };

  // Main 60 FPS Game & Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let animId: number;

    const gameLoop = (currentTime: number) => {
      animId = requestAnimationFrame(gameLoop);

      // Hold physics and rendering until preloading screen finishes loading background image
      if (!isImageLoadedRef.current) {
        lastFrameTimeRef.current = currentTime;
        return;
      }

      const rawDt = (currentTime - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = currentTime;
      const dt = Math.min(rawDt, 0.05); // Smooth 60fps physics, clamps spikes to 50ms without wall-clock simulation time loss

      // Telemetry calculation
      frameCountRef.current++;
      if (currentTime - fpsTimerRef.current >= 450) {
        const measuredFps = Math.round((frameCountRef.current * 1000) / (currentTime - fpsTimerRef.current));
        const frameTime = +(1000 / Math.max(1, measuredFps)).toFixed(1);
        setTelemetry((prev) => ({
          ...prev,
          fps: measuredFps,
          frameTimeMs: frameTime,
          drawCalls: toggles.enableNormalLighting ? 2 : 1,
        }));
        frameCountRef.current = 0;
        fpsTimerRef.current = currentTime;
      }

      // --- 1. PHYSICS UPDATE ---
      const ball = ballRef.current;
      const playerPad = playerPaddleRef.current;
      const opponentPad = opponentPaddleRef.current;

      // Decrement action cooldowns
      if (playerPad.actionCooldown && playerPad.actionCooldown > 0) playerPad.actionCooldown--;
      if (opponentPad.actionCooldown && opponentPad.actionCooldown > 0) opponentPad.actionCooldown--;

      const paceMultiplier =
        simulationPaceRef.current === 'hyper' ? 1.55 : simulationPaceRef.current === 'fast' ? 1.25 : 1.0;
      const effectiveDt = dt * paceMultiplier * (config.gameSpeed ?? 1.0);

      // --- AI TRACKING FOR OPPONENT (FAR END, Z = 1180) ---
      const shouldCpuMiss = AIEngine.shouldCpuMiss(
        playerSaveCountRef.current,
        cpuMissThresholdRef.current,
        scoreRef.current.player,
        scoreRef.current.opponent
      );
      PingPongPhysicsEngine.updateOpponentAI(opponentPad, ball, config, effectiveDt, shouldCpuMiss);

      // --- PLAYER PADDLE MOTION CONTROL MODES ---
      if (controlModeRef.current === 'camera-motion' && hasConfirmedAgeRef.current && !isCalibratingRef.current) {
        // Zero-latency instant read from asynchronous AI tracking thread (0ms overhead, never blocks game frame)
        const hand = latestHandRef.current;
        if (hand) {
          // Video feed is mirrored horizontally, so physical right moves paddle right
          const mirroredX = 1 - hand.x;
          const normX = mirroredX - 0.5;

          // Map normalized hand position to playing court width
          let targetWorldX = normX * config.tableWidth * 1.15;

          // Hand height mapped smoothly to paddle elevation (15 to 220)
          const normY = Math.max(0, Math.min(1, (hand.y - 0.10) / 0.65));
          const targetWorldY = 220 - normY * 205;

          // Gentle magnetic assist for edge alignment within court area
          if (ball.vz < 0 && ball.z < config.tableLength * 0.55 && Math.abs(ball.x) > config.tableWidth * 0.15) {
            const sameSide = (normX < -0.05 && ball.x < 0) || (normX > 0.05 && ball.x > 0);
            if (sameSide) {
              const edgeDistX = ball.x - targetWorldX;
              if (Math.abs(edgeDistX) < 180) {
                targetWorldX += edgeDistX * 0.35;
              }
            }
          }

          // Strict boundary clamp to keep racket within the playing area edges
          const maxReach = config.tableWidth * 0.58;
          const clampedX = Math.max(-maxReach, Math.min(maxReach, targetWorldX));
          const clampedY = Math.max(15, Math.min(220, targetWorldY));

          // Direct 1:1 exponential low-pass filter for smooth 60fps tracking without sensor jitter
          playerPad.x += (clampedX - playerPad.x) * 0.82;
          playerPad.y += (clampedY - playerPad.y) * 0.82;
        }
      } else if (controlModeRef.current === 'dual-ai') {
        PingPongPhysicsEngine.updatePlayerDualAI(playerPad, ball, config, effectiveDt);
      }

      // Ball Trajectory & Physics (Suspended during serve countdown, game over, calibration, or age selection)
      if (isGameOverRef.current) {
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
      } else if (isServingCountdownRef.current || isCalibratingRef.current || (controlModeRef.current !== 'dual-ai' && !hasConfirmedAgeRef.current)) {
        // Gentle floating bob while server prepares, calibrating, or user is choosing age
        ball.y = 125 + Math.sin(currentTime * 0.007) * 7;
      } else {
        // Advance 3D Ball trajectory, gravity, Magnus curve, table bounce & wall rebounds
        PingPongPhysicsEngine.updateBallState(ball, config, effectiveDt);

        const outCheck = PingPongPhysicsEngine.checkBallOutOfBounds(
          ball,
          playerPad.z,
          opponentPad.z,
          config.tableLength
        );

        if (outCheck.isOut) {
          // Ball breached past boundary - award point and trigger serve with 3-2-1 countdown
          if (!isServingCountdownRef.current && !isGameOverRef.current) {
            isServingCountdownRef.current = true;
            const playerScored = outCheck.playerScored;
            if (playerScored) {
              scoreRef.current.player += 1;
              audioEngine.playScoreCheer(true);
            } else {
              scoreRef.current.opponent += 1;
              audioEngine.playScoreCheer(false);
            }
            scoreRef.current.rally = 0;
            setScore({ ...scoreRef.current });

            // Check if game finish condition reached (targetPoints points to win)
            if (scoreRef.current.player >= targetPointsRef.current || scoreRef.current.opponent >= targetPointsRef.current) {
              const matchWinner = scoreRef.current.player >= targetPointsRef.current ? 'player' : 'opponent';
              isGameOverRef.current = true;
              setGameOver({ isOver: true, winner: matchWinner });

              // Switch off camera hardware immediately
              stopCamera();

              // Clear any pending countdown timer
              if (countdownTimerRef.current) {
                clearTimeout(countdownTimerRef.current);
                countdownTimerRef.current = null;
              }
              setCountdown(null);

              // Play victory / defeat audio
              if (matchWinner === 'player') {
                cartoonyAudio.playVictory();
              } else {
                cartoonyAudio.playDefeat();
              }
              return;
            }

            // Normal rally continuation:
            // Reset player save count and pick a new dynamic threshold based on age group and score lead
            playerSaveCountRef.current = 0;
            const nextThreshold = AIEngine.getRandomMissThreshold(
              selectedAgeRef.current,
              scoreRef.current.player,
              scoreRef.current.opponent
            );
            cpuMissThresholdRef.current = nextThreshold;
            setPlayerSaveCount(0);
            setCpuMissThreshold(nextThreshold);

            setTimeout(() => {
              if (!isGameOverRef.current) {
                triggerServeWithCountdown(true);
              }
            }, 600);
          }
        }
      }

      // Balanced paddle collision bounds aligned with physical racket dimensions
      const isMotionMode = controlModeRef.current === 'camera-motion';
      const playerHitResult = PingPongPhysicsEngine.processPlayerHit(
        ball,
        playerPad,
        config,
        scoreRef.current.rally,
        isMotionMode,
        simulationModeRef.current,
        activeZoneRef.current
      );

      if (playerHitResult.hit && !isGameOverRef.current) {
        scoreRef.current.rally += 1;
        const currentRally = scoreRef.current.rally;
        setScore({ ...scoreRef.current });

        // Increment player save count towards CPU miss threshold
        playerSaveCountRef.current += 1;
        setPlayerSaveCount(playerSaveCountRef.current);

        if (playerHitResult.targetZone) {
          activeZoneRef.current = playerHitResult.targetZone;
          setActiveZone(playerHitResult.targetZone);
        }

        if (currentRally % 8 === 0) {
          setGameMessage(`🔥 Flawless 3-Point Rally: ${currentRally} Consecutive Strikes across Left, Mid & Right!`);
        }
      }

      // Opponent paddle collision
      const opponentHitResult = PingPongPhysicsEngine.processOpponentHit(
        ball,
        opponentPad,
        playerPad.x,
        config,
        scoreRef.current.rally
      );

      if (opponentHitResult.hit && !isGameOverRef.current) {
        scoreRef.current.rally += 1;
        const currentRally = scoreRef.current.rally;
        setScore({ ...scoreRef.current });

        if (opponentHitResult.targetZone) {
          activeZoneRef.current = opponentHitResult.targetZone;
          setActiveZone(opponentHitResult.targetZone);
        }

        if (currentRally % 8 === 0) {
          setGameMessage(`🔥 Flawless 3-Point Rally: ${currentRally} Consecutive Strikes across Left, Mid & Right!`);
        }
      }

      // Motion trails buffer
      if (toggles.enableMotionTrails && frameCountRef.current % 2 === 0) {
        const proj = Pseudo3DMath.project(ball, config, canvas.width, canvas.height);
        if (proj.visible) {
          trailsRef.current.push({ x: proj.x, y: proj.y, scale: proj.scale, alpha: 0.55 });
          if (trailsRef.current.length > 8) {
            trailsRef.current.shift();
          }
        }
      }

      // --- 2. 2.5D HYBRID RENDERING PIPELINE ---
      const w = canvas.width;
      const h = canvas.height;

      // --- Calculate dynamic ball tracking camera X offset ---
      let finalCameraXOffset = config.cameraXOffset ?? 0;
      if (config.cameraAutoTrack && config.cameraAutoTrack > 0) {
        const targetXOffset = ball.x * config.cameraAutoTrack;
        dynamicCameraXRef.current += (targetXOffset - dynamicCameraXRef.current) * 0.08;
        finalCameraXOffset = (config.cameraXOffset ?? 0) + dynamicCameraXRef.current;
      } else {
        dynamicCameraXRef.current = 0;
      }

      // Shadow outer config with our active camera tracking offsets for 3D projection rendering
      const activeConfig: EngineConfig = {
        ...config,
        cameraXOffset: finalCameraXOffset,
      };

      // Wrap the rendering pipeline in a nested block to safely shadow 'config'
      {
        const config = activeConfig;

        // Clear Canvas Background (3D Cartoon Arena Image, Stadium Arena or Cyber Neon)
      const isCyber = toggles.gameTheme === 'cyber-racer';
      if (isCyber) {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#090d16');
        bgGrad.addColorStop(0.35, '#0d1527');
        bgGrad.addColorStop(1, '#060810');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (arenaBgImageRef.current && arenaBgImageRef.current.complete) {
        // Render 3D Cartoon Realistic Arena Chamber Background Image
        ctx.drawImage(arenaBgImageRef.current, 0, 0, w, h);

        // Cohesive lighting vignette to harmonize background room with table plane
        const vignette = ctx.createLinearGradient(0, 0, 0, h);
        vignette.addColorStop(0, 'rgba(15, 23, 42, 0.25)'); // Upper ceiling atmosphere
        vignette.addColorStop(0.4, 'rgba(0, 0, 0, 0.05)');
        vignette.addColorStop(1, 'rgba(11, 15, 23, 0.35)'); // Lower court floor grounding
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, w, h);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#0f172a');
        bgGrad.addColorStop(0.3, '#1e293b');
        bgGrad.addColorStop(1, '#0b0f17');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // --- DRAW PERSPECTIVE FLOOR GRID ---
      const gridCount = 12;
      const gridSpacing = 400;
      const floorY_grid = -140;
      const gridMaxZ = 2400;

      ctx.save();
      ctx.strokeStyle = isCyber ? 'rgba(56, 189, 248, 0.1)' : 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;

      // Longitudinal lines (along Z)
      for (let gx = -3; gx <= 3; gx++) {
        const x = gx * gridSpacing;
        const pStart = Pseudo3DMath.project({ x, y: floorY_grid, z: -400 }, config, w, h);
        const pEnd = Pseudo3DMath.project({ x, y: floorY_grid, z: gridMaxZ }, config, w, h);
        if (pStart.visible && pEnd.visible) {
          ctx.beginPath();
          ctx.moveTo(pStart.x, pStart.y);
          ctx.lineTo(pEnd.x, pEnd.y);
          ctx.stroke();
        }
      }

      // Latitudinal lines (along X)
      for (let gz = 0; gz <= gridCount; gz++) {
        const z = gz * (gridMaxZ / gridCount);
        const pL = Pseudo3DMath.project({ x: -2000, y: floorY_grid, z }, config, w, h);
        const pR = Pseudo3DMath.project({ x: 2000, y: floorY_grid, z }, config, w, h);
        if (pL.visible && pR.visible) {
          // Fade lines as they get further away
          const alpha = Math.max(0, 0.08 * (1 - z / gridMaxZ));
          ctx.strokeStyle = isCyber ? `rgba(56, 189, 248, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
          ctx.beginPath();
          ctx.moveTo(pL.x, pL.y);
          ctx.lineTo(pR.x, pR.y);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Vanishing point horizon line
      const vanishingY = h * config.vanishingPointY;

      // Draw Horizon Glow (Zero-drawcall ambient lighting accent)
      ctx.fillStyle = isCyber ? 'rgba(56, 189, 248, 0.08)' : 'rgba(251, 191, 36, 0.08)';
      ctx.fillRect(0, vanishingY - 40, w, 80);

      // --- DRAW TABLE / COURT (Trapezoid Perspective Illusion) ---
      const tableHalfW = config.tableWidth * 0.5;
      const tableLength = config.tableLength;

      // 4 corners of the 3D table plane:
      // Near-left, Near-right, Far-right, Far-left
      const pNearL = Pseudo3DMath.project({ x: -tableHalfW, y: 0, z: 0 }, config, w, h);
      const pNearR = Pseudo3DMath.project({ x: tableHalfW, y: 0, z: 0 }, config, w, h);
      const pFarR = Pseudo3DMath.project({ x: tableHalfW, y: 0, z: tableLength }, config, w, h);
      const pFarL = Pseudo3DMath.project({ x: -tableHalfW, y: 0, z: tableLength }, config, w, h);

      // Ambient Floor Occlusion Shadow under table (Locks table solidly onto the arena floor)
      const shadowCenterX = (pNearL.x + pNearR.x + pFarL.x + pFarR.x) * 0.25;
      const shadowCenterY = (pNearL.y + pFarL.y) * 0.5 + 20;
      const shadowRadiusX = (pNearR.x - pNearL.x) * 0.72;
      const shadowRadiusY = Math.max(12, (pNearL.y - pFarL.y) * 0.8);

      const floorShadowGrad = ctx.createRadialGradient(
        shadowCenterX, shadowCenterY, 15,
        shadowCenterX, shadowCenterY, Math.max(20, shadowRadiusX)
      );
      floorShadowGrad.addColorStop(0, 'rgba(2, 6, 23, 0.65)');
      floorShadowGrad.addColorStop(0.5, 'rgba(2, 6, 23, 0.35)');
      floorShadowGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = floorShadowGrad;
      ctx.beginPath();
      ctx.ellipse(shadowCenterX, shadowCenterY, Math.max(10, shadowRadiusX), Math.max(5, shadowRadiusY), 0, 0, Math.PI * 2);
      ctx.fill();

      // --- 1. RENDER TABLE LEGS ---
      // We render legs first so they appear behind/under the table surface
      const floorY = -140;
      const legInset = 40;
      const legWidth = 14;
      const legPositions = [
        { x: -tableHalfW + legInset, z: legInset },
        { x: tableHalfW - legInset, z: legInset },
        { x: tableHalfW - legInset, z: tableLength - legInset },
        { x: -tableHalfW + legInset, z: tableLength - legInset },
      ];

      legPositions.forEach((pos) => {
        const top = Pseudo3DMath.project({ x: pos.x, y: 0, z: pos.z }, config, w, h);
        const bottom = Pseudo3DMath.project({ x: pos.x, y: floorY, z: pos.z }, config, w, h);

        if (top.visible && bottom.visible) {
          ctx.beginPath();
          ctx.moveTo(top.x - legWidth * top.scale * 0.5, top.y);
          ctx.lineTo(top.x + legWidth * top.scale * 0.5, top.y);
          ctx.lineTo(bottom.x + legWidth * bottom.scale * 0.5, bottom.y);
          ctx.lineTo(bottom.x - legWidth * bottom.scale * 0.5, bottom.y);
          ctx.closePath();

          // Leg shading (darker for legs further away)
          const legDepthFactor = 1 - (pos.z / tableLength) * 0.4;
          ctx.fillStyle = `rgba(15, 23, 42, ${legDepthFactor})`;
          ctx.fill();

          // Subtle highlight on the leg
          ctx.strokeStyle = `rgba(51, 65, 85, ${legDepthFactor})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      });

      // --- 1.5 RENDER OPPONENT CHARACTER (Standing firmly behind the far edge of the table) ---
      renderOpponentCharacter(ctx, opponentPad, config, w, h, isCyber, currentTime);

      // --- 2. RENDER TABLE SURFACE ---
      // Table Surface (Trapezoid quad)
      ctx.beginPath();
      ctx.moveTo(pNearL.x, pNearL.y);
      ctx.lineTo(pNearR.x, pNearR.y);
      ctx.lineTo(pFarR.x, pFarR.y);
      ctx.lineTo(pFarL.x, pFarL.y);
      ctx.closePath();

      // Professional Tournament Table Gradient
      const tableGrad = ctx.createLinearGradient(0, pFarL.y, 0, pNearL.y);
      if (isCyber) {
        tableGrad.addColorStop(0, '#042f2e');
        tableGrad.addColorStop(0.5, '#0f766e');
        tableGrad.addColorStop(1, '#115e59');
      } else {
        // Olympic Blue Table Surface (Marine/Ultramarine matte lacquer)
        tableGrad.addColorStop(0, '#102852');   // Deep atmospheric depth falloff
        tableGrad.addColorStop(0.4, '#183f7c'); // Rich tournament body
        tableGrad.addColorStop(1, '#22509a');   // High-saturation Olympic blue
      }
      ctx.fillStyle = tableGrad;
      ctx.fill();

      // Overhead Floodlight Sheen (Analytical Radial Highlight)
      if (!isCyber) {
        const sheenGrad = ctx.createRadialGradient(
          w * 0.5, (pNearL.y + pFarL.y) * 0.5, 30,
          w * 0.5, (pNearL.y + pFarL.y) * 0.5, tableHalfW * 1.4
        );
        sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
        sheenGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fill();
      }

      // Table White Border Edge (Realistic Ping Pong Table detail)
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4 * pNearL.scale;
      ctx.stroke();

      // Table Depth Thickness (3D Edge Lip illusion)
      const tableThickness = 16;
      ctx.beginPath();
      ctx.moveTo(pNearL.x, pNearL.y);
      ctx.lineTo(pNearR.x, pNearR.y);
      ctx.lineTo(pNearR.x, pNearR.y + tableThickness);
      ctx.lineTo(pNearL.x, pNearL.y + tableThickness);
      ctx.closePath();
      ctx.fillStyle = isCyber ? '#021817' : '#0f172a'; // Match depth to theme
      ctx.fill();
      ctx.stroke();

      // Table Center Line (White stripe foreshortened by perspective)
      const pCenterNear = Pseudo3DMath.project({ x: 0, y: 0, z: 0 }, config, w, h);
      const pCenterFar = Pseudo3DMath.project({ x: 0, y: 0, z: tableLength }, config, w, h);
      ctx.beginPath();
      ctx.moveTo(pCenterNear.x, pCenterNear.y);
      ctx.lineTo(pCenterFar.x, pCenterFar.y);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 3 * pNearL.scale;
      ctx.stroke();

      // 3-Point Placement Lanes (Left, Mid, Right dividers in perspective)
      if (isDebug) {
        const pLaneLeftNear = Pseudo3DMath.project({ x: -tableHalfW * 0.33, y: 0, z: 0 }, config, w, h);
        const pLaneLeftFar = Pseudo3DMath.project({ x: -tableHalfW * 0.33, y: 0, z: tableLength }, config, w, h);
        const pLaneRightNear = Pseudo3DMath.project({ x: tableHalfW * 0.33, y: 0, z: 0 }, config, w, h);
        const pLaneRightFar = Pseudo3DMath.project({ x: tableHalfW * 0.33, y: 0, z: tableLength }, config, w, h);

        ctx.save();
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = isCyber ? 'rgba(45, 212, 191, 0.3)' : 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.5;

        // Left lane boundary
        ctx.beginPath();
        ctx.moveTo(pLaneLeftNear.x, pLaneLeftNear.y);
        ctx.lineTo(pLaneLeftFar.x, pLaneLeftFar.y);
        ctx.stroke();

        // Right lane boundary
        ctx.beginPath();
        ctx.moveTo(pLaneRightNear.x, pLaneRightNear.y);
        ctx.lineTo(pLaneRightFar.x, pLaneRightFar.y);
        ctx.stroke();

        // Subtle on-table sector indicators: 'LEFT', 'MID', 'RIGHT'
        ctx.setLineDash([]);
        ctx.fillStyle = isCyber ? 'rgba(45, 212, 191, 0.4)' : 'rgba(255, 255, 255, 0.3)';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';

        const pLabelLeft = Pseudo3DMath.project({ x: -tableHalfW * 0.66, y: 0, z: tableLength * 0.12 }, config, w, h);
        const pLabelMid = Pseudo3DMath.project({ x: 0, y: 0, z: tableLength * 0.12 }, config, w, h);
        const pLabelRight = Pseudo3DMath.project({ x: tableHalfW * 0.66, y: 0, z: tableLength * 0.12 }, config, w, h);

        if (pLabelLeft.visible) ctx.fillText('LEFT', pLabelLeft.x, pLabelLeft.y - 4);
        if (pLabelMid.visible) ctx.fillText('MID', pLabelMid.x, pLabelMid.y - 4);
        if (pLabelRight.visible) ctx.fillText('RIGHT', pLabelRight.x, pLabelRight.y - 4);

        ctx.restore();
      }

      // --- NET ASSEMBLY (Modernized ITTF Regulation) ---
      const netZ = tableLength * 0.5;
      const netHeight = 45 * (config.netHeightMultiplier ?? 1.0);
      const netClampOutset = 24; // 15.25 cm ITTF regulation outset

      const netL = Pseudo3DMath.project({ x: -tableHalfW, y: 0, z: netZ }, config, w, h);
      const netR = Pseudo3DMath.project({ x: tableHalfW, y: 0, z: netZ }, config, w, h);
      const netPostLBase = Pseudo3DMath.project({ x: -tableHalfW - netClampOutset, y: 0, z: netZ }, config, w, h);
      const netPostRBase = Pseudo3DMath.project({ x: tableHalfW + netClampOutset, y: 0, z: netZ }, config, w, h);
      const netPostLTop = Pseudo3DMath.project({ x: -tableHalfW - netClampOutset, y: netHeight, z: netZ }, config, w, h);
      const netPostRTop = Pseudo3DMath.project({ x: tableHalfW + netClampOutset, y: netHeight, z: netZ }, config, w, h);

      // --- 1. RENDER NET CLAMP BRACKETS & POSTS ---
      [
        { base: netPostLBase, top: netPostLTop, isLeft: true },
        { base: netPostRBase, top: netPostRTop, isLeft: false }
      ].forEach(post => {
        const s = post.base.scale;
        const tableEdge = post.isLeft ? netL : netR;
        
        // A. Clamp Body Block (The heavy plastic/metal mounting part)
        ctx.fillStyle = '#0f172a'; // Deep matte slate
        const clampW = 10 * s;
        const clampH = 10 * s;
        ctx.fillRect(post.base.x - clampW/2, post.base.y - clampH/2, clampW, clampH);

        // B. Connection Bridge (Arm attaching clamp to table)
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.moveTo(post.base.x, post.base.y);
        ctx.lineTo(tableEdge.x, tableEdge.y);
        ctx.stroke();

        // C. Vertical Post
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 5 * s;
        ctx.beginPath();
        ctx.moveTo(post.base.x, post.base.y);
        ctx.lineTo(post.top.x, post.top.y);
        ctx.stroke();

        // D. Post Cap (Metal top finish)
        ctx.fillStyle = '#475569';
        ctx.fillRect(post.top.x - 3.5 * s, post.top.y - 3 * s, 7 * s, 4 * s);

        // E. Tension Adjustment Dial (Bottom screw knob)
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(post.base.x, post.base.y + 8 * s, 5 * s, 0, Math.PI * 2);
        ctx.fill();
        // Small metallic highlight on knob
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(post.base.x - 1.5 * s, post.base.y + 6.5 * s, 1.5 * s, 0, Math.PI * 2);
        ctx.fill();
      });

      // --- 2. RENDER SEMI-TRANSPARENT MESH ---
      ctx.beginPath();
      ctx.moveTo(netPostLBase.x, netPostLBase.y);
      ctx.lineTo(netPostRBase.x, netPostRBase.y);
      ctx.lineTo(netPostRTop.x, netPostRTop.y);
      ctx.lineTo(netPostLTop.x, netPostLTop.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(241, 245, 249, 0.32)';
      ctx.fill();

      // Analytical Mesh Pattern
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 0.5;
      
      // Vertical filaments
      for (let nx = -tableHalfW - netClampOutset; nx <= tableHalfW + netClampOutset; nx += 12) {
        const p1 = Pseudo3DMath.project({ x: nx, y: 0, z: netZ }, config, w, h);
        const p2 = Pseudo3DMath.project({ x: nx, y: netHeight, z: netZ }, config, w, h);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      
      // Horizontal tension weave
      const netMidY = Pseudo3DMath.project({ x: 0, y: netHeight * 0.5, z: netZ }, config, w, h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(netPostLBase.x, netMidY.y);
      ctx.lineTo(netPostRBase.x, netMidY.y);
      ctx.stroke();
      ctx.restore();

      // --- 3. TOP WHITE BINDING TAPE ---
      ctx.beginPath();
      ctx.moveTo(netPostLTop.x, netPostLTop.y);
      ctx.lineTo(netPostRTop.x, netPostRTop.y);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5 * netPostLTop.scale;
      ctx.stroke();

      // Optional Wireframe Frustum & Depth Grid Slices (For Graphics Engineers!)
      if (toggles.enableWireframeFrustum) {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.4)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);

        // Draw Depth Slices along Z
        for (let zSlice = 100; zSlice < tableLength; zSlice += 200) {
          const sL = Pseudo3DMath.project({ x: -tableHalfW, y: 0, z: zSlice }, config, w, h);
          const sR = Pseudo3DMath.project({ x: tableHalfW, y: 0, z: zSlice }, config, w, h);
          ctx.beginPath();
          ctx.moveTo(sL.x, sL.y);
          ctx.lineTo(sR.x, sR.y);
          ctx.stroke();

          // Label Z distance
          ctx.fillStyle = 'rgba(244, 63, 94, 0.8)';
          ctx.font = '10px monospace';
          ctx.fillText(`Z=${zSlice}`, sL.x - 38, sL.y + 3);
        }
        ctx.setLineDash([]);
      }

      // --- TRAJECTORY FORECAST & PREDICTIVE CONTACT RETICLE ---
      if (showTrajectoryForecastRef.current) {
        ctx.save();
        const forecastSteps = 28;
        const targetZ = ball.vz > 0 ? opponentPad.z : playerPad.z;
        const totalSimTime = Math.min(1.8, Math.max(0.2, Math.abs((targetZ - ball.z) / (ball.vz || 700))));
        const simDt = totalSimTime / forecastSteps;

        let fx = ball.x;
        let fy = ball.y;
        let fz = ball.z;
        let fvx = ball.vx;
        let fvy = ball.vy;
        let fvz = ball.vz;

        ctx.beginPath();
        let firstPt = true;
        let bounceProj: { x: number; y: number; scale: number; visible: boolean } | null = null;

        for (let i = 0; i <= forecastSteps; i++) {
          const pt = Pseudo3DMath.project({ x: fx, y: fy, z: fz }, config, w, h);
          if (pt.visible) {
            if (firstPt) {
              ctx.moveTo(pt.x, pt.y);
              firstPt = false;
            } else {
              ctx.lineTo(pt.x, pt.y);
            }
          }

          fvx += ball.spinY * config.spinInfluence * 15 * simDt;
          fx += fvx * simDt;
          fvy -= config.gravity * simDt;
          fy += fvy * simDt;
          fz += fvz * simDt;

          if (fy <= 18 && !bounceProj) {
            fy = 18;
            fvy = Math.abs(fvy) * config.restitution;
            bounceProj = Pseudo3DMath.project({ x: fx, y: 0, z: fz }, config, w, h);
          }
        }

        ctx.strokeStyle = isCyber ? 'rgba(56, 189, 248, 0.7)' : 'rgba(245, 158, 11, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();

        // If a bounce contact is forecasted on the table, draw intercept target reticle
        if (bounceProj && bounceProj.visible) {
          ctx.beginPath();
          ctx.ellipse(bounceProj.x, bounceProj.y, 16 * bounceProj.scale, 7 * bounceProj.scale, 0, 0, Math.PI * 2);
          ctx.strokeStyle = isCyber ? '#38bdf8' : '#fbbf24';
          ctx.lineWidth = 2;
          ctx.setLineDash([3, 3]);
          ctx.stroke();

          // Crosshair markers
          const r = 16 * bounceProj.scale;
          ctx.beginPath();
          ctx.moveTo(bounceProj.x - r, bounceProj.y);
          ctx.lineTo(bounceProj.x + r, bounceProj.y);
          ctx.moveTo(bounceProj.x, bounceProj.y - r * 0.45);
          ctx.lineTo(bounceProj.x, bounceProj.y + r * 0.45);
          ctx.stroke();
        }

        ctx.restore();
      }

      // --- 3. ENTITY Z-SORTING (Front-to-Back or Back-to-Front for alpha blending) ---
      // Entities: Ball (moving Z), Player Paddle (near Z)
      const entitiesToDraw = [
        { type: 'ball', z: ball.z },
        { type: 'player', z: playerPad.z },
      ].sort((a, b) => b.z - a.z); // Render furthest entities first (painter's algorithm)

      for (const ent of entitiesToDraw) {
        if (ent.type === 'ball') {
          // Render Motion Trails
          if (toggles.enableMotionTrails) {
            trailsRef.current.forEach((t) => {
              ctx.beginPath();
              ctx.arc(t.x, t.y, Math.max(2, ball.radius * t.scale * 0.75), 0, Math.PI * 2);
              ctx.fillStyle = isCyber
                ? `rgba(56, 189, 248, ${t.alpha * 0.4})`
                : `rgba(251, 191, 36, ${t.alpha * 0.35})`;
              ctx.fill();
            });
          }

          // Render Fake Contact Shadow (The Core 2.5D Depth Cue)
          if (toggles.enableFakeShadow) {
            const shadow = Pseudo3DMath.calculateShadow(ball, ball.radius, config, lighting, w, h);
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(shadow.x, shadow.y, shadow.radiusX, shadow.radiusY, 0, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(15, 23, 42, ${shadow.alpha})`;
            if (shadow.blur > 1) {
              ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
              ctx.shadowBlur = shadow.blur;
            }
            ctx.fill();
            ctx.restore();

            // Debug shadow connection line showing height difference
            if (toggles.enableDebugVectors) {
              const ballProj = Pseudo3DMath.project(ball, config, w, h);
              ctx.beginPath();
              ctx.moveTo(shadow.x, shadow.y);
              ctx.lineTo(ballProj.x, ballProj.y);
              ctx.strokeStyle = 'rgba(234, 179, 8, 0.6)';
              ctx.lineWidth = 1.5;
              ctx.setLineDash([2, 3]);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = '#eab308';
              ctx.font = '10px monospace';
              ctx.fillText(`h=${Math.round(ball.y)}px`, shadow.x + 8, (shadow.y + ballProj.y) * 0.5);
            }
          }

          // Render Ball Billboard with Analytical Normal Shading
          renderBall(ctx, ball, config, lighting, toggles, w, h, isCyber);
        } else if (ent.type === 'player') {
          // Render Player Paddle (Foreground)
          renderPaddle(ctx, playerPad, config, w, h, true, isCyber);
        }
      }

      // Draw light indicator in upper corner
      renderLightIndicator(ctx, lighting, w);
      }
    };

    animId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(animId);
  }, [config, lighting, toggles, serveBall]);

  // Helper: Render Opponent Character Avatar standing firmly behind the table edge with half-size perspective scale
  const renderOpponentCharacter = (
    ctx: CanvasRenderingContext2D,
    pad: PaddleState,
    cfg: EngineConfig,
    w: number,
    h: number,
    isCyber: boolean,
    currentTime: number
  ) => {
    // Opponent stands directly behind the baseline (Z ~ 1250) with feet on court floor (Y = -140)
    const bodyZ = pad.z + 28; // Positioned closely behind the paddle
    // Professional 1:1 lateral footwork: the whole player moves across the baseline with the paddle
    const bodyX = pad.x - 5; 
    const floorY = -140;

    // Athletic ready bounce and dynamic stroke lean
    const bounce = Math.sin(currentTime * 0.007) * 1.2;
    // Stroke tilt and torso angle: leans into forehand (right) or backhand (left)
    const strokeAngle = Math.max(-0.25, Math.min(0.25, (pad.tiltAngle || 0) * 0.6));
    const lean = strokeAngle * 10;

    // Rhythmic footwork shuffle animation when moving across court
    const stepCycle = Math.sin(pad.x * 0.08) * 4 * (Math.abs(pad.x) > 10 ? 1 : 0.2);
    const footShiftL = -stepCycle;
    const footShiftR = stepCycle;

    // Key body joint 3D coordinates
    const pShadow = Pseudo3DMath.project({ x: bodyX, y: floorY, z: bodyZ }, cfg, w, h);
    if (!pShadow.visible) return;

    const scale = pShadow.scale;

    // Compact half-size realistic visual scale for CPU racket at far baseline
    const visualRacketScale = 0.28;
    const pw = pad.width * (cfg.paddleSizeMultiplier ?? 1.0) * scale * visualRacketScale;
    const ph = pad.height * (cfg.paddleSizeMultiplier ?? 1.0) * scale * visualRacketScale;
    const rx = pw * 0.48;
    const ry = ph * 0.48;
    const handleW = pw * 0.22;
    const handleLen = ph * 0.60;
    const handleTopY = ry * 0.65;

    // Paddle 3D Projection
    const pPaddle = Pseudo3DMath.project({ x: pad.x, y: pad.y, z: pad.z }, cfg, w, h);

    // Exact grip location in screen coordinates (accounting for racket tilt)
    const tilt = pad.tiltAngle || 0;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const localGripY = handleTopY + handleLen * 0.35;
    const gripScreenX = pPaddle.x - localGripY * sinT;
    const gripScreenY = pPaddle.y + localGripY * cosT;

    // 1. FLOOR SHADOWS (Grounds the CPU player & their paddle onto the arena floor behind the table)
    if (toggles.enableFakeShadow) {
      ctx.save();
      // Body shadow moves with player
      ctx.beginPath();
      ctx.ellipse(pShadow.x, pShadow.y, 18 * scale, 6.5 * scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = isCyber ? 'rgba(6, 182, 212, 0.25)' : 'rgba(2, 6, 23, 0.55)';
      ctx.fill();

      // Paddle shadow on court floor
      const paddleShadowProj = Pseudo3DMath.project({ x: pad.x, y: floorY, z: pad.z }, cfg, w, h);
      if (paddleShadowProj.visible) {
        ctx.beginPath();
        ctx.ellipse(paddleShadowProj.x, paddleShadowProj.y, 5 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
        ctx.fillStyle = isCyber ? 'rgba(6, 182, 212, 0.2)' : 'rgba(2, 6, 23, 0.4)';
        ctx.fill();
      }
      ctx.restore();
    }

    // Projections for body parts with half-size compact proportions & natural alignment
    const pFeetL = Pseudo3DMath.project({ x: bodyX - 10 + footShiftL, y: floorY, z: bodyZ }, cfg, w, h);
    const pFeetR = Pseudo3DMath.project({ x: bodyX + 10 + footShiftR, y: floorY, z: bodyZ }, cfg, w, h);
    const pKneeL = Pseudo3DMath.project({ x: bodyX - 8 + footShiftL * 0.5, y: -84 + bounce * 0.2, z: bodyZ }, cfg, w, h);
    const pKneeR = Pseudo3DMath.project({ x: bodyX + 8 + footShiftR * 0.5, y: -84 + bounce * 0.2, z: bodyZ }, cfg, w, h);
    const pHips = Pseudo3DMath.project({ x: bodyX, y: -28 + bounce * 0.4, z: bodyZ }, cfg, w, h);
    const pChest = Pseudo3DMath.project({ x: bodyX + lean * 0.3, y: 20 + bounce * 0.6, z: bodyZ }, cfg, w, h);
    const pShoulderL = Pseudo3DMath.project({ x: bodyX - 11 + lean * 0.2, y: 30 + bounce * 0.7, z: bodyZ }, cfg, w, h);
    const pShoulderR = Pseudo3DMath.project({ x: bodyX + 9 + lean * 0.3, y: 30 + bounce * 0.7, z: bodyZ }, cfg, w, h);
    const pHead = Pseudo3DMath.project({ x: bodyX + lean * 0.2, y: 50 + bounce * 0.8, z: bodyZ }, cfg, w, h);
    const pHandL = Pseudo3DMath.project({ x: bodyX - 14, y: 10 + bounce * 0.3, z: bodyZ - 6 }, cfg, w, h);

    ctx.save();

    // 2. LEGS & ATHLETIC SHOES (Grounded behind table)
    ctx.fillStyle = isCyber ? '#0f172a' : '#1e293b';
    if (pFeetL.visible) {
      ctx.beginPath();
      ctx.ellipse(pFeetL.x, pFeetL.y - 2 * scale, 5.5 * scale, 2.8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isCyber ? '#06b6d4' : '#e2e8f0';
      ctx.lineWidth = 1 * scale;
      ctx.stroke();
    }
    if (pFeetR.visible) {
      ctx.beginPath();
      ctx.ellipse(pFeetR.x, pFeetR.y - 2 * scale, 5.5 * scale, 2.8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isCyber ? '#06b6d4' : '#e2e8f0';
      ctx.lineWidth = 1 * scale;
      ctx.stroke();
    }

    // Athletic Legs (Pants / Cyber Limbs)
    ctx.strokeStyle = isCyber ? '#1e293b' : '#334155';
    ctx.lineWidth = 4.5 * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (pFeetL.visible && pKneeL.visible && pHips.visible) {
      ctx.beginPath();
      ctx.moveTo(pHips.x - 4.5 * scale, pHips.y);
      ctx.lineTo(pKneeL.x, pKneeL.y);
      ctx.lineTo(pFeetL.x, pFeetL.y - 2 * scale);
      ctx.stroke();
    }

    if (pFeetR.visible && pKneeR.visible && pHips.visible) {
      ctx.beginPath();
      ctx.moveTo(pHips.x + 4.5 * scale, pHips.y);
      ctx.lineTo(pKneeR.x, pKneeR.y);
      ctx.lineTo(pFeetR.x, pFeetR.y - 2 * scale);
      ctx.stroke();
    }

    // 3. TORSO & JERSEY
    if (pHips.visible && pChest.visible && pShoulderL.visible && pShoulderR.visible) {
      // Shorts
      ctx.fillStyle = isCyber ? '#0f172a' : '#1e293b';
      ctx.beginPath();
      ctx.moveTo(pHips.x - 7 * scale, pHips.y - 5 * scale);
      ctx.lineTo(pHips.x + 7 * scale, pHips.y - 5 * scale);
      ctx.lineTo(pHips.x + 6 * scale, pHips.y + 5 * scale);
      ctx.lineTo(pHips.x - 6 * scale, pHips.y + 5 * scale);
      ctx.closePath();
      ctx.fill();

      // Tournament Jersey / Cyber Chassis
      ctx.fillStyle = isCyber ? '#083344' : '#1d4ed8'; // Cyan cyber armor or Team Blue Jersey
      ctx.beginPath();
      ctx.moveTo(pShoulderL.x - 2 * scale, pShoulderL.y);
      ctx.lineTo(pShoulderR.x + 2 * scale, pShoulderR.y);
      ctx.lineTo(pHips.x + 6.5 * scale, pHips.y - 3 * scale);
      ctx.lineTo(pHips.x - 6.5 * scale, pHips.y - 3 * scale);
      ctx.closePath();
      ctx.fill();

      // Jersey Accent Stripe / Cyber Core Glow
      ctx.strokeStyle = isCyber ? '#22d3ee' : '#60a5fa';
      ctx.lineWidth = 1.4 * scale;
      ctx.beginPath();
      ctx.moveTo(pChest.x, pShoulderL.y + 2 * scale);
      ctx.lineTo(pChest.x, pHips.y - 3 * scale);
      ctx.stroke();

      // Jersey Number / Badge
      ctx.fillStyle = isCyber ? '#a5f3fc' : '#ffffff';
      ctx.font = `bold ${Math.max(5, Math.round(5 * scale))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('02', pChest.x, pChest.y);
    }

    // 4. OFF-HAND (LEFT ARM) - Athletic Balance Pose
    if (pShoulderL.visible && pHandL.visible) {
      const pElbowL = {
        x: (pShoulderL.x + pHandL.x) * 0.5 - 3 * scale,
        y: (pShoulderL.y + pHandL.y) * 0.5 + 2 * scale,
      };
      ctx.strokeStyle = isCyber ? '#0891b2' : '#fbcfe8';
      ctx.lineWidth = 2.8 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pShoulderL.x, pShoulderL.y);
      ctx.lineTo(pElbowL.x, pElbowL.y);
      ctx.lineTo(pHandL.x, pHandL.y);
      ctx.stroke();

      // Left Hand
      ctx.fillStyle = isCyber ? '#22d3ee' : '#f472b6';
      ctx.beginPath();
      ctx.arc(pHandL.x, pHandL.y, 1.8 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. RACKET ARM (RIGHT ARM) - Professional compact stroke kinematics with natural bent elbow
    if (pShoulderR.visible && pPaddle.visible) {
      // Natural athletic elbow
      const midArmX = (pShoulderR.x + gripScreenX) * 0.5;
      const midArmY = (pShoulderR.y + gripScreenY) * 0.5;
      
      // RACKET UP/DOWN LOGIC: Raise only when ball is very close or just hit
      const ball = ballRef.current;
      const isBallApproaching = ball.vz > 0 && ball.z > 920;
      const isRecentlyHit = (pad.actionCooldown ?? 0) > 8;
      const isRaising = isBallApproaching || isRecentlyHit;

      const elbowOffset = isRaising ? 3.2 : 5.2;
      const elbowYOffset = isRaising ? 3.5 : 22.0;

      const elbowX = midArmX + elbowOffset * scale;
      const elbowY = midArmY + elbowYOffset * scale;

      // Jersey Sleeve / Upper Arm
      ctx.strokeStyle = isCyber ? '#083344' : '#1d4ed8';
      ctx.lineWidth = 3.6 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pShoulderR.x, pShoulderR.y);
      ctx.lineTo(elbowX, elbowY);
      ctx.stroke();

      // Forearm (Skin / Cyber Limb)
      ctx.strokeStyle = isCyber ? '#0891b2' : '#fbcfe8';
      ctx.lineWidth = 2.6 * scale;
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(gripScreenX, gripScreenY);
      ctx.stroke();
    }

    // 6. RACKET BLADE & HANDLE
    if (pPaddle.visible) {
      ctx.save();
      
      // RACKET DOWN LOGIC: If not raising, move racket position down significantly
      const ball = ballRef.current;
      const isBallApproaching = ball.vz > 0 && ball.z > 950; // Tighter reaction window
      const isRecentlyHit = (pad.actionCooldown ?? 0) > 8;
      const isRaising = isBallApproaching || isRecentlyHit;

      const renderX = pPaddle.x;
      const renderY = isRaising ? pPaddle.y : pPaddle.y + 90 * scale; // Increased offset to clear face

      ctx.translate(renderX, renderY);
      if (tilt !== 0) {
        ctx.rotate(tilt);
      }

      // Wooden Fluted Handle
      const hx = -handleW * 0.5;
      const hy = handleTopY;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(hx, hy, handleW, handleLen);

      // Handle Grip Accent / Trim
      ctx.fillStyle = isCyber ? '#0284c7' : '#b45309';
      ctx.fillRect(hx + handleW * 0.2, hy + handleLen * 0.15, handleW * 0.6, handleLen * 0.7);

      // Paddle Rubber Blade
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);

      if (toggles.enableNormalLighting) {
        const grad = ctx.createRadialGradient(-rx * 0.3, -ry * 0.3, 1, 0, 0, rx);
        grad.addColorStop(0, '#60a5fa');
        grad.addColorStop(0.7, '#2563eb');
        grad.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = '#2563eb';
      }
      ctx.fill();

      // Paddle Bevel Rim
      ctx.lineWidth = Math.max(1, 1.8 * scale);
      ctx.strokeStyle = isCyber ? '#38bdf8' : '#fbbf24';
      ctx.stroke();

      // Sweet Spot Ring
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(1.5, rx * 0.35), Math.max(2, ry * 0.35), 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      // 7. HAND FINGERS & THUMB CLASP OVER HANDLE (Natural Shakehand Grip)
      ctx.save();
      ctx.fillStyle = isCyber ? '#22d3ee' : '#f472b6'; // Hand / cyber grip

      // Knuckles / wrapped palm over the handle
      ctx.beginPath();
      ctx.ellipse(gripScreenX, gripScreenY, 2 * scale, 2.2 * scale, tilt, 0, Math.PI * 2);
      ctx.fill();

      // Thumb resting at base of the racket neck
      const thumbX = gripScreenX - Math.sin(tilt + 0.5) * (1.6 * scale);
      const thumbY = gripScreenY - Math.cos(tilt + 0.5) * (1.6 * scale);
      ctx.beginPath();
      ctx.ellipse(thumbX, thumbY, 1.4 * scale, 1.1 * scale, tilt, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. HEAD - RESTORED FEATURES
    if (pHead.visible) {
      const headRadius = 6.5 * scale;

      // Neck
      ctx.fillStyle = isCyber ? '#0891b2' : '#fbcfe8';
      ctx.fillRect(pHead.x - 1.5 * scale, pHead.y + 2 * scale, 3 * scale, 4 * scale);

      // Head Base
      ctx.beginPath();
      ctx.arc(pHead.x, pHead.y, headRadius, 0, Math.PI * 2);
      ctx.fillStyle = isCyber ? '#0f172a' : '#fbcfe8';
      ctx.fill();

      // Hair / Helmet
      ctx.fillStyle = isCyber ? '#0284c7' : '#1e293b';
      ctx.beginPath();
      ctx.arc(pHead.x, pHead.y - 1 * scale, headRadius * 1.05, Math.PI * 0.85, Math.PI * 2.15);
      ctx.fill();

      // Facial Features (Restored)
      if (!isCyber) {
        // Eyes
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(pHead.x - 2 * scale, pHead.y + 0.5 * scale, 0.8 * scale, 0, Math.PI * 2);
        ctx.arc(pHead.x + 2 * scale, pHead.y + 0.5 * scale, 0.8 * scale, 0, Math.PI * 2);
        ctx.fill();

        // Subtle mouth
        ctx.strokeStyle = 'rgba(0,0,0,0.1)';
        ctx.lineWidth = 0.5 * scale;
        ctx.beginPath();
        ctx.arc(pHead.x, pHead.y + 3 * scale, 2 * scale, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  // Helper: Render Paddle
  const renderPaddle = (
    ctx: CanvasRenderingContext2D,
    pad: PaddleState,
    cfg: EngineConfig,
    w: number,
    h: number,
    isPlayer: boolean,
    isCyber: boolean
  ) => {
    const proj = Pseudo3DMath.project({ x: pad.x, y: pad.y, z: pad.z }, cfg, w, h);
    if (!proj.visible) return;

    // Realistic visual scaling (~55% of world collision hitbox)
    const visualRacketScale = 0.55;
    const pw = pad.width * (cfg.paddleSizeMultiplier ?? 1.0) * proj.scale * visualRacketScale;
    const ph = pad.height * (cfg.paddleSizeMultiplier ?? 1.0) * proj.scale * visualRacketScale;

    ctx.save();
    ctx.translate(proj.x, proj.y);

    // Paddle Ground Shadow
    if (toggles.enableFakeShadow) {
      if (isPlayer) {
        const shadowProj = Pseudo3DMath.project({ x: pad.x, y: 0, z: pad.z }, cfg, w, h);
        ctx.save();
        ctx.translate(0, shadowProj.y - proj.y);
        ctx.beginPath();
        ctx.ellipse(0, 0, pw * 0.5, ph * 0.18, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
        ctx.fill();
        ctx.restore();
      } else {
        const shadowProj = Pseudo3DMath.project({ x: pad.x, y: -140, z: pad.z }, cfg, w, h);
        ctx.save();
        ctx.translate(0, shadowProj.y - proj.y);
        ctx.beginPath();
        ctx.ellipse(0, 0, pw * 0.4, ph * 0.14, 0, 0, Math.PI * 2);
        ctx.fillStyle = isCyber ? 'rgba(6, 182, 212, 0.15)' : 'rgba(2, 6, 23, 0.25)';
        ctx.fill();
        ctx.restore();
      }
    }

    // Paddle Handle - Classic Wooden Fluted Design
    const handleW = pw * 0.22;
    const handleLen = ph * 0.7;
    const hx = -handleW * 0.5;
    const hy = ph * 0.42;

    // Main Wood Body
    ctx.fillStyle = '#78350f'; // Dark walnut/mahogany
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(hx, hy, handleW, handleLen, 2 * proj.scale) : ctx.rect(hx, hy, handleW, handleLen);
    ctx.fill();

    // Wood Grain / Grip Pattern
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 0.5;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(hx + handleW * 0.25 * i, hy + handleLen * 0.05);
      ctx.lineTo(hx + handleW * 0.25 * i, hy + handleLen * 0.95);
      ctx.stroke();
    }

    // MODERN CLASSIC BLADE DESIGN: Wood core with Red/Black rubbers
    const rx = pw * 0.48;
    const ry = ph * 0.48;

    // 1. Blade Wood Core Edge
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 1 * proj.scale, ry + 1 * proj.scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#d97706'; // Light wood color for the rim
    ctx.fill();

    // 2. Rubber Surface (Red/Black professional rubbers)
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);

    if (toggles.enableNormalLighting) {
      // Sophisticated radial lighting for high-quality rubber texture
      const grad = ctx.createRadialGradient(-rx * 0.35, -ry * 0.35, 2, 0, 0, rx * 1.1);
      if (isPlayer) {
        // High-tension Red Rubber
        grad.addColorStop(0, '#f87171');
        grad.addColorStop(0.5, '#dc2626');
        grad.addColorStop(1, '#991b1b');
      } else {
        // Professional Tacky Black Rubber
        grad.addColorStop(0, '#475569');
        grad.addColorStop(0.5, '#1e293b');
        grad.addColorStop(1, '#020617');
      }
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = isPlayer ? '#dc2626' : '#1e293b';
    }
    ctx.fill();

    // 3. Side Tape (Edge protection)
    ctx.lineWidth = Math.max(0.8, 1.2 * proj.scale);
    ctx.strokeStyle = isPlayer ? '#7f1d1d' : '#0f172a';
    ctx.stroke();

    // 4. Sweet-Spot Ring (Subtle watermark-style ring)
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(2, rx * 0.35), Math.max(3, ry * 0.35), 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  };

  // Helper: Render Ball with Analytical 3D Shading
  const renderBall = (
    ctx: CanvasRenderingContext2D,
    ball: BallState,
    cfg: EngineConfig,
    light: LightingConfig,
    togg: RenderToggles,
    w: number,
    h: number,
    isCyber: boolean
  ) => {
    const proj = Pseudo3DMath.project(ball, cfg, w, h);
    if (!proj.visible) return;

    const r = Math.max(3, ball.radius * (cfg.ballSizeMultiplier ?? 1.0) * proj.scale);

    ctx.save();
    ctx.translate(proj.x, proj.y);

    // --- Modern Hit Zone Target Ring ---
    // Appears when the ball is traveling towards the player (ball.vz < 0) and approaching the hit zone (Z from 420 down to 40)
    if (ball.vz < 0 && ball.z <= 420 && ball.z >= 30) {
      const hitZoneProgress = Math.max(0, Math.min(1, 1 - (ball.z - 50) / 370)); // 0.0 -> 1.0 as ball arrives
      
      // Ring radius shrinks down towards the ball as timing reaches the optimal strike window
      const outerRingR = r * (2.8 - hitZoneProgress * 1.35);
      const innerRingR = r * 1.3;

      ctx.save();

      // Glowing outer ring
      ctx.beginPath();
      ctx.arc(0, 0, outerRingR, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.8, 2.6 * proj.scale);
      const alpha = 0.45 + hitZoneProgress * 0.5;
      
      if (hitZoneProgress > 0.65) {
        // Optimal Strike Window: Emerald Green / Cyan glowing ring (hardware accelerated dual-alpha strokes)
        ctx.strokeStyle = isCyber ? `rgba(52, 211, 153, ${alpha * 0.35})` : `rgba(16, 185, 129, ${alpha * 0.35})`;
        ctx.lineWidth = Math.max(3.6, 5.2 * proj.scale);
        ctx.stroke();

        ctx.strokeStyle = isCyber ? `rgba(52, 211, 153, ${alpha})` : `rgba(16, 185, 129, ${alpha})`;
        ctx.lineWidth = Math.max(1.8, 2.6 * proj.scale);
        ctx.stroke();
      } else {
        // Approaching Hit Zone: Bright Amber / Sky Blue warning ring (hardware accelerated dual-alpha strokes)
        ctx.strokeStyle = isCyber ? `rgba(56, 189, 248, ${alpha * 0.35})` : `rgba(245, 158, 11, ${alpha * 0.35})`;
        ctx.lineWidth = Math.max(3.6, 5.2 * proj.scale);
        ctx.stroke();

        ctx.strokeStyle = isCyber ? `rgba(56, 189, 248, ${alpha})` : `rgba(245, 158, 11, ${alpha})`;
        ctx.lineWidth = Math.max(1.8, 2.6 * proj.scale);
        ctx.stroke();
      }

      // Inner target reticle ring with tick marks
      ctx.beginPath();
      ctx.arc(0, 0, innerRingR, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.0, 1.4 * proj.scale);
      ctx.stroke();

      // 4 Precision crosshair ticks around inner ring
      const tick = 4 * proj.scale;
      ctx.beginPath();
      ctx.moveTo(-innerRingR - tick, 0); ctx.lineTo(-innerRingR + tick, 0);
      ctx.moveTo(innerRingR - tick, 0); ctx.lineTo(innerRingR + tick, 0);
      ctx.moveTo(0, -innerRingR - tick); ctx.lineTo(0, -innerRingR + tick);
      ctx.moveTo(0, innerRingR - tick); ctx.lineTo(0, innerRingR + tick);
      ctx.stroke();

      // "HIT ZONE" badge when ball enters the sweet spot (progress > 0.65)
      if (hitZoneProgress > 0.65) {
        ctx.fillStyle = isCyber ? '#34d399' : '#10b981';
        ctx.font = `bold ${Math.max(9, Math.round(11 * proj.scale))}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('⚡ HIT ZONE', 0, -outerRingR - 5);
      }

      ctx.restore();
    }

    if (togg.enableNormalLighting) {
      // Calculate 3D key light highlight offset based on azimuth and elevation
      const radAz = (light.azimuth * Math.PI) / 180;
      const radEl = (light.elevation * Math.PI) / 180;
      const lightOffsetX = -Math.cos(radAz) * Math.cos(radEl) * r * 0.55;
      const lightOffsetY = -Math.sin(radEl) * r * 0.55;

      // Radial gradient mimicking Blinn-Phong Diffuse + Specular
      const ballGrad = ctx.createRadialGradient(
        lightOffsetX,
        lightOffsetY,
        r * 0.08,
        0,
        0,
        r
      );

      if (isCyber) {
        ballGrad.addColorStop(0, '#ffffff');
        ballGrad.addColorStop(0.3, '#38bdf8');
        ballGrad.addColorStop(0.75, '#0284c7');
        ballGrad.addColorStop(1, '#0c4a6e');
      } else {
        ballGrad.addColorStop(0, '#ffffff');    // Sharp specular spot
        ballGrad.addColorStop(0.3, '#ffffff');  // ITTF 3-Star White Body
        ballGrad.addColorStop(0.7, '#cbd5e1');  // Diffuse shadow falloff
        ballGrad.addColorStop(1, '#94a3b8');    // Shadow terminator
      }

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();

      // Subtle Fresnel Rim Lighting on the opposite edge
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1, r * 0.14);
      ctx.strokeStyle = `rgba(255, 255, 255, ${light.rimIntensity})`;
      ctx.stroke();
    } else {
      // Flat 2D rendering without lighting trickery
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = isCyber ? '#38bdf8' : '#fbbf24';
      ctx.fill();
    }

    ctx.restore();
  };

  // Helper: Sun/Light Gizmo
  const renderLightIndicator = (ctx: CanvasRenderingContext2D, light: LightingConfig, w: number) => {
    ctx.save();
    const cx = w - 40;
    const cy = 40;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
    ctx.fill();

    const radAz = (light.azimuth * Math.PI) / 180;
    const radEl = (light.elevation * Math.PI) / 180;
    const lx = Math.cos(radAz) * 12;
    const ly = -Math.sin(radEl) * 12;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + lx, cy + ly);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx + lx, cy + ly, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  return (
    <div
      id="sandbox-root"
      className={
        isStandaloneGame
          ? 'w-full h-full min-h-screen flex flex-col relative bg-slate-950 overflow-hidden select-none'
          : `w-full flex flex-col gap-3 ${isDebug ? 'max-w-7xl mx-auto' : 'w-full flex-1 px-2 sm:px-4 py-2'}`
      }
    >
      {/* Top HUD & Match Overlays */}
      <MatchHUD
        score={score}
        activeZone={activeZone}
        controlMode={controlMode}
        simulationPace={simulationPace}
        telemetry={telemetry}
        isDebug={isDebug}
        isStandaloneGame={isStandaloneGame}
        language={language}
        targetPoints={targetPoints}
        onToggleTargetPoints={() => {
          const next = targetPoints === 10 ? 5 : 10;
          setTargetPoints(next);
          targetPointsRef.current = next;
          cartoonyAudio.playPop();
        }}
        onSelectControlMode={handleSelectControlMode}
        onSetSimulationPace={setSimulationPace}
        onResetRally={() => {
          scoreRef.current = { player: 0, opponent: 0, rally: 0 };
          setScore({ player: 0, opponent: 0, rally: 0 });
          serveBall(true);
        }}
        onExitGame={onExitGame}
        onToggleDebug={onToggleDebug}
      />

      {/* Main Interactive Stage & Canvas */}
      <div
        ref={containerRef}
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
        {/* Fullscreen Overlay Controls for Standalone Game Mode */}
        {/* Note: This is now partially handled by MatchHUD but we keep the canvas container logic here if needed */}

        {/* Camera Motion Feed Box Overlay */}
        {controlMode === 'camera-motion' && !gameOver.isOver && (
          <CameraFeedBox
            videoRef={videoRef}
            cameraCanvasRef={cameraCanvasRef}
            isStandaloneGame={isStandaloneGame}
            isHandTracked={isHandTracked}
            isCameraActive={isCameraActive}
            cameraError={cameraError}
          />
        )}

        {/* Age Group Selection Overlay */}
        <AgeSelectionOverlay
          isVisible={isImageLoaded && !hasConfirmedAge}
          language={language}
          onSelect={(age) => {
            setSelectedAge(age);
            selectedAgeRef.current = age;
            setHasConfirmedAge(true);
            hasConfirmedAgeRef.current = true;
            const nextThreshold = AIEngine.getRandomMissThreshold(
              age,
              scoreRef.current.player,
              scoreRef.current.opponent
            );
            cpuMissThresholdRef.current = nextThreshold;
            setCpuMissThreshold(nextThreshold);

            if (controlModeRef.current === 'camera-motion' && !isCalibratedRef.current) {
              setIsCalibrating(true);
              isCalibratingRef.current = true;
            } else {
              setIsCalibrating(false);
              isCalibratingRef.current = false;
              setIsCalibrated(true);
              isCalibratedRef.current = true;
              setTimeout(() => {
                triggerServeWithCountdown(true);
              }, 200);
            }
          }}
        />

        {/* Pose Calibration Modal (Tracking Nose 0 & Hips 23/24 before 3-2-1 serve countdown) */}
        <PoseCalibrationModal
          isVisible={isImageLoaded && hasConfirmedAge && isCalibrating && controlMode === 'camera-motion'}
          videoRef={videoRef}
          isCameraActive={isCameraActive}
          cameraError={cameraError}
          language={language}
          isPausedMidGame={isCalibrated && isCalibrating}
          onComplete={handleCalibrationComplete}
          onSwitchToMouse={handleCalibrationSwitchToMouse}
          onSkip={handleCalibrationSkip}
        />

        {/* Bottom-Left Lean Combo Pill (Moved to MatchHUD) */}

        <canvas
          id="gameplay-canvas"
          ref={canvasRef}
          width={dimensions.width}
          height={dimensions.height}
          onPointerMove={handlePointerMove}
          onClick={() => {
            if (!simulationMode && !isServingCountdownRef.current && isImageLoaded && !isGameOverRef.current) {
              triggerServeWithCountdown(true);
            }
          }}
          className="w-full h-full cursor-crosshair touch-none select-none block"
        />

        {/* 3-2-1 Cartoony Serve Countdown Overlay */}
        <ServeCountdown countdown={countdown} isImageLoaded={isImageLoaded} />

        {/* Modern Cartoony Vibrant Loading Screen Overlay */}
        {!isImageLoaded && (
          <LoadingScreen
            language={language}
            loadingProgress={loadingProgress}
            loadingStage={loadingStage}
          />
        )}

        {/* In-Canvas Quick Debug Toggles */}
        {isDebug && !isStandaloneGame && (
          <DebugOverlay
            showTrajectoryForecast={showTrajectoryForecast}
            setShowTrajectoryForecast={setShowTrajectoryForecast}
            toggles={toggles}
            setToggles={setToggles}
          />
        )}

        {/* Modern Cartoony End Screen Modal Overlay */}
        <GameOverModal
          gameOver={gameOver}
          score={score}
          language={language}
          targetPoints={targetPoints}
          onPlayAgain={handlePlayAgain}
          onExitGame={onExitGame}
        />
      </div>

      {/* Engineer Tuning Panel: Real-time Camera & Lighting Parameters (Only visible in Debug mode and not standalone) */}
      {isDebug && !isStandaloneGame && (
        <>
          <div
            id="engine-controls-grid"
            className="w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-900/60 border border-slate-800/80 rounded-xl p-4 text-xs"
          >
            {/* Light Angle Control */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  Light Azimuth
                </span>
                <span className="font-mono text-amber-400">{lighting.azimuth}°</span>
              </div>
              <input
                id="slider-azimuth"
                type="range"
                min="0"
                max="360"
                value={lighting.azimuth}
                onChange={(e) => setLighting((l) => ({ ...l, azimuth: Number(e.target.value) }))}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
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
                <span className="font-mono text-amber-400">{lighting.elevation}°</span>
              </div>
              <input
                id="slider-elevation"
                type="range"
                min="10"
                max="85"
                value={lighting.elevation}
                onChange={(e) => setLighting((l) => ({ ...l, elevation: Number(e.target.value) }))}
                className="w-full accent-amber-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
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
                <span className="font-mono text-cyan-400">{config.focalLength} px</span>
              </div>
              <input
                id="slider-focal-length"
                type="range"
                min="260"
                max="750"
                step="10"
                value={config.focalLength}
                onChange={(e) => setConfig((c) => ({ ...c, focalLength: Number(e.target.value) }))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>260 (Wide FOV)</span>
                <span>480 (Normal)</span>
                <span>750 (Telephoto)</span>
              </div>
            </div>

            {/* Gravity & Restitution */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-slate-300 font-medium">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  Table Restitution (e)
                </span>
                <span className="font-mono text-emerald-400">{config.restitution.toFixed(2)}</span>
              </div>
              <input
                id="slider-restitution"
                type="range"
                min="0.5"
                max="0.95"
                step="0.02"
                value={config.restitution}
                onChange={(e) => setConfig((c) => ({ ...c, restitution: Number(e.target.value) }))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>0.50 (Dull)</span>
                <span>0.82 (Standard)</span>
                <span>0.95 (High Bounce)</span>
              </div>
            </div>
          </div>

          {/* Senior Engineer Key Takeaway Pill */}
          <div className="w-full rounded-xl bg-slate-900/40 border border-slate-800/60 p-3.5 text-xs text-slate-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              <span className="text-slate-300 font-semibold">Optical Proof:</span>
              <span>
                Toggle <strong>"Fake Shadow: OFF"</strong> to see how without contact shadows, the human brain instantly
                fails to determine ball altitude, proving that vertical depth perception in games is 90% shadow geometry!
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
