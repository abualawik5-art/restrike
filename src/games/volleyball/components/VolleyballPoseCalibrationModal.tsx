import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Check, X, Camera, MousePointer, Play, Pause, Hand } from 'lucide-react';
import { Language, TRANSLATIONS } from '../../../utils/translations';
import { mediaPipeLite } from '../../../utils/mediapipeLite';
import { cartoonyAudio } from '../../../utils/cartoonyAudio';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star';
}

interface HandTrailPoint {
  x: number;
  y: number;
  time: number;
}

interface VolleyballPoseCalibrationModalProps {
  isVisible: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isCameraActive: boolean;
  cameraError: string | null;
  language: Language;
  isPausedMidGame?: boolean;
  onComplete: () => void;
  onSwitchToMouse: () => void;
  onSkip: () => void;
}

export const VolleyballPoseCalibrationModal: React.FC<VolleyballPoseCalibrationModalProps> = ({
  isVisible,
  videoRef,
  isCameraActive,
  cameraError,
  language,
  isPausedMidGame = false,
  onComplete,
  onSwitchToMouse,
  onSkip,
}) => {
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [phase, setPhase] = useState<'align' | 'slash_targets'>('align');
  const [hasNose, setHasNose] = useState<boolean>(false);
  const [hasHips, setHasHips] = useState<boolean>(false);
  const [calibrationProgress, setCalibrationProgress] = useState<number>(0);
  const [leftHit, setLeftHit] = useState<boolean>(false);
  const [rightHit, setRightHit] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  const phaseRef = useRef<'align' | 'slash_targets'>('align');
  const hasNoseRef = useRef(false);
  const hasHipsRef = useRef(false);
  const progressRef = useRef(0);
  const leftHitRef = useRef(false);
  const rightHitRef = useRef(false);
  const isCompletedRef = useRef(false);
  const lastVideoTimeRef = useRef<number>(-1);
  const particlesRef = useRef<Particle[]>([]);
  const leftHandTrailRef = useRef<HandTrailPoint[]>([]);
  const rightHandTrailRef = useRef<HandTrailPoint[]>([]);

  // Reset state when modal becomes visible
  useEffect(() => {
    if (isVisible) {
      setPhase('align');
      phaseRef.current = 'align';
      setCalibrationProgress(0);
      progressRef.current = 0;
      setLeftHit(false);
      leftHitRef.current = false;
      setRightHit(false);
      rightHitRef.current = false;
      setIsCompleted(false);
      isCompletedRef.current = false;
      setHasNose(false);
      setHasHips(false);
      particlesRef.current = [];
      leftHandTrailRef.current = [];
      rightHandTrailRef.current = [];
      lastVideoTimeRef.current = -1;
    }
  }, [isVisible]);

  // Handle canvas sizing to match full container width and height
  useEffect(() => {
    if (!isVisible) return;
    const updateCanvasSize = () => {
      if (containerRef.current && previewCanvasRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        previewCanvasRef.current.width = Math.max(320, Math.floor(rect.width));
        previewCanvasRef.current.height = Math.max(240, Math.floor(rect.height));
      }
    };
    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, [isVisible]);

  const spawnParticles = (x: number, y: number, color: string, count: number = 18) => {
    const colors = [color, '#fde047', '#ffffff', '#38bdf8', '#4ade80'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 120 + Math.random() * 200;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 50,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 5 + Math.random() * 6,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.4,
        shape: Math.random() > 0.4 ? 'star' : 'circle',
      });
    }
  };

  const handleCanvasInteraction = (clientX: number, clientY: number) => {
    if (phaseRef.current !== 'slash_targets') return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = (clientX - rect.left) * (canvas.width / rect.width);
    const clickY = (clientY - rect.top) * (canvas.height / rect.height);

    const w = canvas.width;
    const h = canvas.height;
    const targetLeftX = w * 0.22;
    const targetLeftY = h * 0.48;
    const targetRightX = w * 0.78;
    const targetRightY = h * 0.48;
    const targetRadius = Math.min(w, h) * 0.12;

    if (!leftHitRef.current && Math.hypot(clickX - targetLeftX, clickY - targetLeftY) < targetRadius * 1.4) {
      leftHitRef.current = true;
      setLeftHit(true);
      spawnParticles(targetLeftX, targetLeftY, '#38bdf8', 22);
      cartoonyAudio.playCoin();
    }
    if (!rightHitRef.current && Math.hypot(clickX - targetRightX, clickY - targetRightY) < targetRadius * 1.4) {
      rightHitRef.current = true;
      setRightHit(true);
      spawnParticles(targetRightX, targetRightY, '#fb923c', 22);
      cartoonyAudio.playCoin();
    }
  };

  // Live landmark tracking & full-screen camera preview loop
  useEffect(() => {
    if (!isVisible) return;

    let animId: number;
    let lastTime = performance.now();

    const trackLoop = (currentTime: number) => {
      animId = requestAnimationFrame(trackLoop);
      const dt = Math.min(0.05, (currentTime - lastTime) / 1000);
      lastTime = currentTime;

      const video = videoRef.current;
      const canvas = previewCanvasRef.current;
      const ctx = canvas?.getContext('2d');

      // Continuous Pose Landmarker execution on active video
      if (video && video.readyState >= 2 && mediaPipeLite.isModelReady()) {
        const landmarker = mediaPipeLite.getLandmarker();
        if (landmarker && video.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = video.currentTime;
          try {
            const res = landmarker.detectForVideo(video, performance.now());
            mediaPipeLite.setLatestResult(res);
          } catch {
            // Graceful frame drop
          }
        }
      }

      const poseResult = mediaPipeLite.getLatestPose();
      const poseLandmarks = poseResult?.landmarks?.[0];

      let noseDetected = false;
      let hipsDetected = false;
      let nosePoint: { x: number; y: number } | null = null;
      let leftHandPoint: { x: number; y: number } | null = null;
      let rightHandPoint: { x: number; y: number } | null = null;

      if (poseLandmarks && poseLandmarks.length >= 25) {
        // Landmark 0: Nose (Head tracking)
        const nose = poseLandmarks[0];
        if (nose && (nose.visibility === undefined || nose.visibility > 0.35)) {
          if (nose.x >= 0.05 && nose.x <= 0.95 && nose.y >= 0.05 && nose.y <= 0.90) {
            noseDetected = true;
            nosePoint = { x: 1 - nose.x, y: nose.y }; // Mirrored X
          }
        }

        // Landmark 23: Left Hip, Landmark 24: Right Hip
        const leftHip = poseLandmarks[23];
        const rightHip = poseLandmarks[24];
        const isLeftHipValid = leftHip && (leftHip.visibility === undefined || leftHip.visibility > 0.35) && leftHip.y > 0.25;
        const isRightHipValid = rightHip && (rightHip.visibility === undefined || rightHip.visibility > 0.35) && rightHip.y > 0.25;

        if (isLeftHipValid || isRightHipValid) {
          hipsDetected = true;
        }

        // Left Hand tracking (Landmark 15: Wrist, Landmark 19: Left Index)
        const leftWrist = poseLandmarks[15];
        const leftIndex = poseLandmarks[19];
        const lPoint = (leftIndex && (leftIndex.visibility === undefined || leftIndex.visibility > 0.3)) ? leftIndex : leftWrist;
        if (lPoint && (lPoint.visibility === undefined || lPoint.visibility > 0.25)) {
          leftHandPoint = { x: 1 - lPoint.x, y: lPoint.y };
        }

        // Right Hand tracking (Landmark 16: Wrist, Landmark 20: Right Index)
        const rightWrist = poseLandmarks[16];
        const rightIndex = poseLandmarks[20];
        const rPoint = (rightIndex && (rightIndex.visibility === undefined || rightIndex.visibility > 0.3)) ? rightIndex : rightWrist;
        if (rPoint && (rPoint.visibility === undefined || rPoint.visibility > 0.25)) {
          rightHandPoint = { x: 1 - rPoint.x, y: rPoint.y };
        }
      }

      if (noseDetected !== hasNoseRef.current) {
        hasNoseRef.current = noseDetected;
        setHasNose(noseDetected);
        if (noseDetected) cartoonyAudio.playHover();
      }
      if (hipsDetected !== hasHipsRef.current) {
        hasHipsRef.current = hipsDetected;
        setHasHips(hipsDetected);
        if (hipsDetected) cartoonyAudio.playHover();
      }

      // Draw full-width and full-height clean mirrored video
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const isBothLocked = noseDetected && hipsDetected;

        if (video && video.readyState >= 2) {
          const vWidth = video.videoWidth || 640;
          const vHeight = video.videoHeight || 480;
          const vAspect = vWidth / vHeight;
          const cAspect = w / h;

          let drawW = w;
          let drawH = h;
          let offsetX = 0;
          let offsetY = 0;

          if (cAspect > vAspect) {
            drawH = w / vAspect;
            offsetY = (h - drawH) / 2;
          } else {
            drawW = h * vAspect;
            offsetX = (w - drawW) / 2;
          }

          ctx.save();
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, -offsetX, offsetY, drawW, drawH);
          ctx.restore();

          // Vibrant cartoony tint overlay
          const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
          grad.addColorStop(0, 'rgba(15, 23, 42, 0.15)');
          grad.addColorStop(1, 'rgba(15, 23, 42, 0.6)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        } else {
          // Playful cartoony background when camera is loading
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#f59e0b';
          ctx.font = '900 18px "Fredoka", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('📷 STARTING CAMERA...', w / 2, h / 2 - 10);
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 13px "Fredoka", sans-serif';
          ctx.fillText('Please allow camera permissions', w / 2, h / 2 + 18);
        }

        // ==========================================
        // PHASE 1: BODY ALIGNMENT
        // ==========================================
        if (phaseRef.current === 'align') {
          // Cartoony Alignment Guide Box
          ctx.save();
          ctx.strokeStyle = isBothLocked ? '#34d399' : '#38bdf8';
          ctx.lineWidth = isBothLocked ? 3.5 : 2.5;
          ctx.setLineDash([8, 8]);

          // Head Guide Oval
          const guideCenterX = w / 2;
          const guideCenterY = h * 0.36;
          const headRadius = Math.min(w, h) * 0.13;
          ctx.beginPath();
          ctx.arc(guideCenterX, guideCenterY, headRadius, 0, Math.PI * 2);
          ctx.stroke();

          // Upper Body Guide Box
          const bodyW = Math.min(w, h) * 0.44;
          const bodyH = Math.min(w, h) * 0.40;
          ctx.beginPath();
          ctx.roundRect(guideCenterX - bodyW / 2, guideCenterY + headRadius * 0.8, bodyW, bodyH, 18);
          ctx.stroke();
          ctx.setLineDash([]);

          // Head Target Dot if detected
          if (nosePoint) {
            const nx = nosePoint.x * w;
            const ny = nosePoint.y * h;

            ctx.beginPath();
            ctx.arc(nx, ny, 14, 0, Math.PI * 2);
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(nx, ny, 5, 0, Math.PI * 2);
            ctx.fillStyle = '#34d399';
            ctx.fill();
          }

          ctx.restore();
        }

        // ==========================================
        // PHASE 2: TWO VOLLEYBALLS SLASH TO START
        // ==========================================
        if (phaseRef.current === 'slash_targets') {
          const targetLeftX = w * 0.22;
          const targetLeftY = h * 0.48;
          const targetRightX = w * 0.78;
          const targetRightY = h * 0.48;
          const targetRadius = Math.min(w, h) * 0.11;
          const rotTime = currentTime * 0.0015;

          // Convert normalized hand coords to screen pixels
          const lhPixel = leftHandPoint ? { x: leftHandPoint.x * w, y: leftHandPoint.y * h } : null;
          const rhPixel = rightHandPoint ? { x: rightHandPoint.x * w, y: rightHandPoint.y * h } : null;

          // Update hand trails
          if (lhPixel) {
            leftHandTrailRef.current.push({ x: lhPixel.x, y: lhPixel.y, time: currentTime });
          }
          if (rhPixel) {
            rightHandTrailRef.current.push({ x: rhPixel.x, y: rhPixel.y, time: currentTime });
          }
          leftHandTrailRef.current = leftHandTrailRef.current.filter((p) => currentTime - p.time < 350);
          rightHandTrailRef.current = rightHandTrailRef.current.filter((p) => currentTime - p.time < 350);

          // Draw Glowing Slash Trails for Hands
          const drawTrail = (trail: HandTrailPoint[], color: string) => {
            if (trail.length < 2) return;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(trail[0].x, trail[0].y);
            for (let i = 1; i < trail.length; i++) {
              ctx.lineTo(trail[i].x, trail[i].y);
            }
            ctx.strokeStyle = color;
            ctx.lineWidth = 8;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.shadowColor = color;
            ctx.shadowBlur = 15;
            ctx.stroke();
            ctx.restore();
          };

          drawTrail(leftHandTrailRef.current, '#38bdf8');
          drawTrail(rightHandTrailRef.current, '#fb923c');

          // Draw Cartoony Hand Pointers
          if (lhPixel) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(lhPixel.x, lhPixel.y, 20, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.font = 'bold 16px "Fredoka", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('✋', lhPixel.x, lhPixel.y + 6);
            ctx.restore();
          }

          if (rhPixel) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(rhPixel.x, rhPixel.y, 20, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(251, 146, 60, 0.4)';
            ctx.fill();
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.font = 'bold 16px "Fredoka", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('✋', rhPixel.x, rhPixel.y + 6);
            ctx.restore();
          }

          // Draw Left Volleyball Target
          drawVolleyballTarget(
            ctx,
            targetLeftX,
            targetLeftY,
            targetRadius,
            rotTime,
            leftHitRef.current,
            true,
            t.hitLeftBall || '👈 HIT LEFT HAND'
          );

          // Draw Right Volleyball Target
          drawVolleyballTarget(
            ctx,
            targetRightX,
            targetRightY,
            targetRadius,
            -rotTime,
            rightHitRef.current,
            false,
            t.hitRightBall || 'HIT RIGHT HAND 👉'
          );

          // Hit Collision Detection against Hands
          const hitThreshold = targetRadius * 1.35;

          // Check Left Target
          if (!leftHitRef.current) {
            let hit = false;
            if (lhPixel && Math.hypot(lhPixel.x - targetLeftX, lhPixel.y - targetLeftY) < hitThreshold) {
              hit = true;
            } else if (rhPixel && Math.hypot(rhPixel.x - targetLeftX, rhPixel.y - targetLeftY) < hitThreshold) {
              hit = true;
            }
            if (hit) {
              leftHitRef.current = true;
              setLeftHit(true);
              spawnParticles(targetLeftX, targetLeftY, '#38bdf8', 24);
              cartoonyAudio.playCoin();
            }
          }

          // Check Right Target
          if (!rightHitRef.current) {
            let hit = false;
            if (rhPixel && Math.hypot(rhPixel.x - targetRightX, rhPixel.y - targetRightY) < hitThreshold) {
              hit = true;
            } else if (lhPixel && Math.hypot(lhPixel.x - targetRightX, lhPixel.y - targetRightY) < hitThreshold) {
              hit = true;
            }
            if (hit) {
              rightHitRef.current = true;
              setRightHit(true);
              spawnParticles(targetRightX, targetRightY, '#fb923c', 24);
              cartoonyAudio.playCoin();
            }
          }

          // Check if BOTH targets are hit!
          if (leftHitRef.current && rightHitRef.current && !isCompletedRef.current) {
            isCompletedRef.current = true;
            setIsCompleted(true);
            cartoonyAudio.playCelebration();
            spawnParticles(w / 2, h / 2, '#34d399', 35);
            setTimeout(() => {
              onComplete();
            }, 450);
          }
        }

        // ==========================================
        // UPDATE & DRAW PARTICLES
        // ==========================================
        if (particlesRef.current.length > 0) {
          ctx.save();
          particlesRef.current = particlesRef.current.filter((p) => {
            p.life += dt;
            if (p.life >= p.maxLife) return false;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 300 * dt; // gravity
            const alpha = 1 - p.life / p.maxLife;

            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;

            if (p.shape === 'star') {
              ctx.beginPath();
              for (let i = 0; i < 5; i++) {
                const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
                const innerA = a + Math.PI / 5;
                const r = p.size;
                const innerR = p.size * 0.45;
                if (i === 0) ctx.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
                else ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
                ctx.lineTo(p.x + Math.cos(innerA) * innerR, p.y + Math.sin(innerA) * innerR);
              }
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
              ctx.fill();
            }
            return true;
          });
          ctx.restore();
        }
      }

      // Calibration progress logic for Phase 1
      if (phaseRef.current === 'align') {
        if (noseDetected && hipsDetected && !isCompletedRef.current) {
          progressRef.current = Math.min(100, progressRef.current + (dt / 0.8) * 100);
          setCalibrationProgress(Math.round(progressRef.current));

          if (progressRef.current >= 100) {
            phaseRef.current = 'slash_targets';
            setPhase('slash_targets');
            cartoonyAudio.playCoin();
            if (canvas) {
              spawnParticles(canvas.width * 0.22, canvas.height * 0.48, '#38bdf8', 15);
              spawnParticles(canvas.width * 0.78, canvas.height * 0.48, '#fb923c', 15);
            }
          }
        } else if (!isCompletedRef.current) {
          progressRef.current = Math.max(0, progressRef.current - dt * 30);
          setCalibrationProgress(Math.round(progressRef.current));
        }
      }
    };

    animId = requestAnimationFrame(trackLoop);
    return () => cancelAnimationFrame(animId);
  }, [isVisible, isCameraActive, videoRef, onComplete, t]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          id="volleyball-pose-calibration-backdrop"
          ref={containerRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-50 w-full h-full flex flex-col justify-between p-3 sm:p-5 bg-slate-950 overflow-hidden select-none"
        >
          {/* Full Width & Height Camera Canvas Backdrop */}
          <canvas
            ref={previewCanvasRef}
            onClick={(e) => handleCanvasInteraction(e.clientX, e.clientY)}
            onTouchStart={(e) => {
              if (e.touches[0]) handleCanvasInteraction(e.touches[0].clientX, e.touches[0].clientY);
            }}
            className="absolute inset-0 w-full h-full block object-cover z-0 cursor-crosshair"
          />

          {/* Cartoony Corner Accents */}
          <div className="absolute top-3 left-3 w-4 h-4 border-t-4 border-l-4 border-amber-400 rounded-tl-lg pointer-events-none z-10" />
          <div className="absolute top-3 right-3 w-4 h-4 border-t-4 border-r-4 border-amber-400 rounded-tr-lg pointer-events-none z-10" />
          <div className="absolute bottom-3 left-3 w-4 h-4 border-b-4 border-l-4 border-amber-400 rounded-bl-lg pointer-events-none z-10" />
          <div className="absolute bottom-3 right-3 w-4 h-4 border-b-4 border-r-4 border-amber-400 rounded-br-lg pointer-events-none z-10" />

          {/* Top Bar: Vibrant Header */}
          <div className="relative z-10 flex flex-col items-center gap-1.5 w-full max-w-lg mx-auto text-center pointer-events-none">
            {/* Pop Badge */}
            <div className={`inline-flex items-center gap-2 px-4 py-1 rounded-2xl font-heading font-black text-xs sm:text-sm uppercase tracking-wider border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] -rotate-1 ${
              isPausedMidGame
                ? 'bg-rose-500 text-white'
                : phase === 'slash_targets'
                ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 animate-pulse'
                : 'bg-amber-400 text-slate-950'
            }`}>
              {isPausedMidGame ? (
                <Pause className="w-4 h-4 fill-white animate-pulse" />
              ) : (
                <Sparkles className="w-4 h-4 fill-slate-950 animate-spin" />
              )}
              <span>
                {isPausedMidGame
                  ? (t.gamePaused || 'GAME PAUSED ⏸️')
                  : phase === 'slash_targets'
                  ? (t.slashToStart || 'SLASH / HIT TO START! 🏐')
                  : (t.calibrationTitle || 'CALIBRATION')}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl md:text-3xl font-heading font-black uppercase text-white tracking-tight drop-shadow-[0_3px_0_#0f172a] flex items-center justify-center gap-2">
              {isCompleted ? (
                <span className="text-emerald-400 animate-bounce">{t.targetsHit || 'READY TO PLAY! 🔥'}</span>
              ) : phase === 'slash_targets' ? (
                <span className="text-amber-300 animate-pulse">
                  {leftHit && !rightHit
                    ? '1/2 HIT! HIT RIGHT BALL 👉'
                    : rightHit && !leftHit
                    ? '1/2 HIT! 👈 HIT LEFT BALL'
                    : 'HIT BOTH VOLLEYBALLS! 🏐'}
                </span>
              ) : hasNose && hasHips ? (
                <span className="text-amber-300">{t.calibrating || 'HOLD POSITION... ⚡'}</span>
              ) : isPausedMidGame ? (
                <span>PLAYER MISSING! 🎯</span>
              ) : (
                <span>STAND IN FRAME 🎯</span>
              )}
            </h2>

            {phase === 'slash_targets' && (
              <p className="text-xs sm:text-sm font-bold text-amber-200 bg-slate-950/80 px-4 py-1 rounded-full border border-slate-800 shadow-sm">
                {t.slashTargetsDesc || 'Reach out with your Left and Right hands to hit both balls!'}
              </p>
            )}

            {isPausedMidGame && !hasNose && phase === 'align' && (
              <p className="text-xs sm:text-sm font-bold text-amber-300 bg-slate-950/80 px-3 py-1 rounded-full border border-slate-800 shadow-sm animate-pulse">
                {t.playerNotFound || 'Player missing! Step back into frame to continue match'}
              </p>
            )}
          </div>

          {/* Center Target Indicator (in Align phase) */}
          {phase === 'align' && (
            <div className="relative z-10 flex items-center justify-center pointer-events-none">
              <div className={`px-4 py-1.5 rounded-2xl border-3 border-slate-900 font-heading font-black text-xs sm:text-sm uppercase flex items-center gap-2 shadow-[3px_3px_0px_#0f172a] transition-all ${
                hasNose && hasHips
                  ? 'bg-emerald-400 text-slate-950 scale-105'
                  : 'bg-amber-400 text-slate-950 animate-pulse'
              }`}>
                <Camera className="w-4 h-4 text-slate-950" />
                <span>{hasNose && hasHips ? 'TARGET LOCKED 🎯' : 'ALIGN BODY IN GUIDE 📐'}</span>
              </div>
            </div>
          )}

          {/* Bottom Area */}
          <div className="relative z-10 flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
            {/* Status cards */}
            {phase === 'align' ? (
              <div className="w-full grid grid-cols-2 gap-2.5 sm:gap-3">
                {/* 1. Head / Nose Status */}
                <div
                  className={`py-2 px-3 sm:px-4 rounded-2xl border-3 border-slate-900 flex items-center justify-between gap-2 shadow-[3px_3px_0px_#0f172a] transition-all ${
                    hasNose
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 font-heading font-black text-xs sm:text-sm tracking-wide truncate">
                    <span className="text-base sm:text-lg">👤</span>
                    <span className="truncate">{hasNose ? 'HEAD READY' : 'HEAD NEEDED'}</span>
                  </div>
                  <div className="p-1 rounded-xl bg-slate-950/15 border border-slate-900/30 shrink-0">
                    {hasNose ? (
                      <Check className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950 stroke-[3.5]" />
                    ) : (
                      <X className="w-4 h-4 sm:w-5 sm:h-5 text-white stroke-[3.5] animate-pulse" />
                    )}
                  </div>
                </div>

                {/* 2. Upper Body / Hips Status */}
                <div
                  className={`py-2 px-3 sm:px-4 rounded-2xl border-3 border-slate-900 flex items-center justify-between gap-2 shadow-[3px_3px_0px_#0f172a] transition-all ${
                    hasHips
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 font-heading font-black text-xs sm:text-sm tracking-wide truncate">
                    <span className="text-base sm:text-lg">🧍</span>
                    <span className="truncate">{hasHips ? 'BODY IN FRAME' : 'STEP BACK ~1.5M'}</span>
                  </div>
                  <div className="p-1 rounded-xl bg-slate-950/15 border border-slate-900/30 shrink-0">
                    {hasHips ? (
                      <Check className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950 stroke-[3.5]" />
                    ) : (
                      <X className="w-4 h-4 sm:w-5 sm:h-5 text-white stroke-[3.5] animate-pulse" />
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full grid grid-cols-2 gap-2.5 sm:gap-3">
                {/* Left Ball Status */}
                <button
                  onClick={() => {
                    if (!leftHitRef.current) {
                      leftHitRef.current = true;
                      setLeftHit(true);
                      cartoonyAudio.playCoin();
                    }
                  }}
                  className={`py-2 px-3 sm:px-4 rounded-2xl border-3 border-slate-900 flex items-center justify-between gap-2 shadow-[3px_3px_0px_#0f172a] transition-all cursor-pointer ${
                    leftHit
                      ? 'bg-emerald-400 text-slate-950 scale-102'
                      : 'bg-sky-400 text-slate-950 animate-pulse'
                  }`}
                >
                  <div className="flex items-center gap-2 font-heading font-black text-xs sm:text-sm tracking-wide truncate">
                    <Hand className="w-4 h-4 shrink-0" />
                    <span className="truncate">{leftHit ? 'LEFT BALL HIT! ✅' : (t.hitLeftBall || '👈 HIT LEFT BALL')}</span>
                  </div>
                  <div className="p-1 rounded-xl bg-slate-950/15 border border-slate-900/30 shrink-0">
                    {leftHit ? (
                      <Check className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950 stroke-[3.5]" />
                    ) : (
                      <span className="text-xs font-black px-1">1/2</span>
                    )}
                  </div>
                </button>

                {/* Right Ball Status */}
                <button
                  onClick={() => {
                    if (!rightHitRef.current) {
                      rightHitRef.current = true;
                      setRightHit(true);
                      cartoonyAudio.playCoin();
                    }
                  }}
                  className={`py-2 px-3 sm:px-4 rounded-2xl border-3 border-slate-900 flex items-center justify-between gap-2 shadow-[3px_3px_0px_#0f172a] transition-all cursor-pointer ${
                    rightHit
                      ? 'bg-emerald-400 text-slate-950 scale-102'
                      : 'bg-orange-400 text-slate-950 animate-pulse'
                  }`}
                >
                  <div className="flex items-center gap-2 font-heading font-black text-xs sm:text-sm tracking-wide truncate">
                    <Hand className="w-4 h-4 shrink-0" />
                    <span className="truncate">{rightHit ? 'RIGHT BALL HIT! ✅' : (t.hitRightBall || 'HIT RIGHT BALL 👉')}</span>
                  </div>
                  <div className="p-1 rounded-xl bg-slate-950/15 border border-slate-900/30 shrink-0">
                    {rightHit ? (
                      <Check className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950 stroke-[3.5]" />
                    ) : (
                      <span className="text-xs font-black px-1">2/2</span>
                    )}
                  </div>
                </button>
              </div>
            )}

            {/* Cartoony Striped Progress Bar (during align phase) */}
            {phase === 'align' && (
              <div className="w-full flex items-center gap-3">
                <div className="flex-1 h-5 sm:h-6 rounded-full bg-slate-950 p-1 border-3 border-slate-900 shadow-inner relative overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      hasNose && hasHips
                        ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400'
                        : 'bg-slate-800'
                    }`}
                    style={{ width: `${Math.max(6, calibrationProgress)}%` }}
                  />
                </div>

                <div className="px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-heading font-black text-xs sm:text-sm border-3 border-slate-900 shadow-[2px_2px_0px_#0f172a] shrink-0">
                  {calibrationProgress}%
                </div>
              </div>
            )}

            {/* Quick Action Buttons */}
            <div className="w-full flex items-center gap-2.5">
              <button
                id="btn-volleyball-calibration-skip"
                onClick={() => {
                  cartoonyAudio.playPop();
                  onSkip();
                }}
                onMouseEnter={() => cartoonyAudio.playHover()}
                className="flex-1 py-2.5 px-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none font-heading font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Play className="w-4 h-4 fill-slate-950 stroke-none" />
                <span>{isPausedMidGame ? (t.resumeMatch || 'RESUME MATCH') : (t.skipCalibration || 'START MATCH')}</span>
              </button>

              <button
                id="btn-volleyball-calibration-mouse"
                onClick={() => {
                  cartoonyAudio.playPop();
                  onSwitchToMouse();
                }}
                onMouseEnter={() => cartoonyAudio.playHover()}
                className="py-2.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none font-heading font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 cursor-pointer transition-all"
                title="Switch to keyboard / touch control"
              >
                <MousePointer className="w-4 h-4 text-slate-950" />
                <span>KEYBOARD / TOUCH</span>
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * Draws an interactive 2.5D cartoony volleyball target circle with realistic panels,
 * seams, pulsing target ring, and completion stamp.
 */
function drawVolleyballTarget(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  isHit: boolean,
  isLeft: boolean,
  label: string
) {
  ctx.save();
  ctx.translate(x, y);

  if (isHit) {
    // When hit: green glow with a big checkmark stamp
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.4)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Bold Checkmark
    ctx.beginPath();
    ctx.moveTo(-radius * 0.4, 0);
    ctx.lineTo(-radius * 0.1, radius * 0.35);
    ctx.lineTo(radius * 0.45, -radius * 0.35);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // "READY!" text badge
    ctx.font = `900 ${Math.max(12, Math.round(radius * 0.3))}px "Fredoka", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.strokeText('✅ READY!', 0, radius + 22);
    ctx.fillText('✅ READY!', 0, radius + 22);

    ctx.restore();
    return;
  }

  // Pulsing outer target rings / slash cue
  const pulse = Math.sin(Date.now() * 0.007) * 4;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 12 + pulse, 0, Math.PI * 2);
  ctx.strokeStyle = isLeft ? 'rgba(56, 189, 248, 0.85)' : 'rgba(251, 146, 60, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([8, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner Volleyball Body (Clipped)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  // White base
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.rotate(rotation);

  // Volleyball colored panels (Yellow & Blue)
  // Top Panel: Yellow
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(-radius, -radius * 0.3);
  ctx.bezierCurveTo(-radius * 0.3, -radius * 0.8, radius * 0.3, -radius * 0.8, radius, -radius * 0.3);
  ctx.lineTo(radius, -radius);
  ctx.lineTo(-radius, -radius);
  ctx.closePath();
  ctx.fill();

  // Bottom Panel: Blue
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.moveTo(-radius, radius * 0.3);
  ctx.bezierCurveTo(-radius * 0.3, radius * 0.8, radius * 0.3, radius * 0.8, radius, radius * 0.3);
  ctx.lineTo(radius, radius);
  ctx.lineTo(-radius, radius);
  ctx.closePath();
  ctx.fill();

  // Curved black seam lines
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-radius, -radius * 0.3);
  ctx.bezierCurveTo(-radius * 0.3, -radius * 0.8, radius * 0.3, -radius * 0.8, radius, -radius * 0.3);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-radius, radius * 0.3);
  ctx.bezierCurveTo(-radius * 0.3, radius * 0.8, radius * 0.3, radius * 0.8, radius, radius * 0.3);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(0, radius);
  ctx.stroke();

  ctx.restore(); // Undo clip

  // Thick Cartoony Outline
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Label badge below ball
  ctx.font = `900 ${Math.max(12, Math.round(radius * 0.28))}px "Fredoka", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = isLeft ? '#38bdf8' : '#fb923c';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.strokeText(label, 0, radius + 22);
  ctx.fillText(label, 0, radius + 22);

  ctx.restore();
}

export default VolleyballPoseCalibrationModal;
