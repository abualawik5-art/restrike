import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Check, MousePointer, Play, Pause, Hand, RefreshCw } from 'lucide-react';
import { Language, TRANSLATIONS } from '../../../utils/translations';
import { mediaPipeLite } from '../../../utils/mediapipeLite';
import { cyberStrikeAudio } from '../engine/AudioEngine';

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

interface CyberStrikeCalibrationModalProps {
  isVisible: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isCameraActive: boolean;
  cameraError: string | null;
  language: Language;
  isPausedMidGame?: boolean;
  onRetryCamera?: () => void;
  onComplete: () => void;
  onSwitchToMouse: () => void;
  onSkip: () => void;
}

export const CyberStrikeCalibrationModal: React.FC<CyberStrikeCalibrationModalProps> = ({
  isVisible,
  videoRef,
  isCameraActive,
  cameraError,
  language,
  isPausedMidGame = false,
  onRetryCamera,
  onComplete,
  onSwitchToMouse,
  onSkip,
}) => {
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [leftHit, setLeftHit] = useState<boolean>(false);
  const [rightHit, setRightHit] = useState<boolean>(false);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  const leftHitRef = useRef(false);
  const rightHitRef = useRef(false);
  const isCompletedRef = useRef(false);
  const lastVideoTimeRef = useRef<number>(-1);
  const particlesRef = useRef<Particle[]>([]);
  const leftHandTrailRef = useRef<HandTrailPoint[]>([]);
  const rightHandTrailRef = useRef<HandTrailPoint[]>([]);
  const completionTimerRef = useRef<number | null>(null);

  // Reset state whenever calibration modal opens
  useEffect(() => {
    if (isVisible) {
      setLeftHit(false);
      leftHitRef.current = false;
      setRightHit(false);
      rightHitRef.current = false;
      setIsCompleted(false);
      isCompletedRef.current = false;
      particlesRef.current = [];
      leftHandTrailRef.current = [];
      rightHandTrailRef.current = [];
      lastVideoTimeRef.current = -1;
    }
    return () => {
      if (completionTimerRef.current !== null) {
        window.clearTimeout(completionTimerRef.current);
        completionTimerRef.current = null;
      }
    };
  }, [isVisible]);

  // Size preview canvas to match full modal dimensions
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

  const triggerLeftTarget = () => {
    if (leftHitRef.current) return;
    leftHitRef.current = true;
    setLeftHit(true);
    const canvas = previewCanvasRef.current;
    if (canvas) {
      spawnParticles(canvas.width * 0.22, canvas.height * 0.48, '#38bdf8', 22);
    }
    cyberStrikeAudio.unlock();
    cyberStrikeAudio.playCalibTargetHit();
  };

  const triggerRightTarget = () => {
    if (rightHitRef.current) return;
    rightHitRef.current = true;
    setRightHit(true);
    const canvas = previewCanvasRef.current;
    if (canvas) {
      spawnParticles(canvas.width * 0.78, canvas.height * 0.48, '#fb923c', 22);
    }
    cyberStrikeAudio.unlock();
    cyberStrikeAudio.playCalibTargetHit();
  };

  const handleCanvasInteraction = (clientX: number, clientY: number) => {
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
      triggerLeftTarget();
    }
    if (!rightHitRef.current && Math.hypot(clickX - targetRightX, clickY - targetRightY) < targetRadius * 1.4) {
      triggerRightTarget();
    }
  };

  // Live landmark tracking & dual-target interactive camera loop
  useEffect(() => {
    if (!isVisible) return;

    let animId = 0;
    let lastTime: number | null = null;

    const trackLoop = (currentTime: number) => {
      animId = requestAnimationFrame(trackLoop);
      const dt = lastTime === null ? 0.016 : Math.max(0, Math.min(0.05, (currentTime - lastTime) / 1000));
      lastTime = currentTime;

      const video = videoRef.current;
      const canvas = previewCanvasRef.current;
      const ctx = canvas?.getContext('2d');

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

      let leftHandPoint: { x: number; y: number } | null = null;
      let rightHandPoint: { x: number; y: number } | null = null;

      if (poseLandmarks && poseLandmarks.length >= 21) {
        // Left Hand tracking (Landmark 19: Left Index, fallback Landmark 15: Wrist)
        const leftWrist = poseLandmarks[15];
        const leftIndex = poseLandmarks[19];
        const lPoint =
          leftIndex && (leftIndex.visibility === undefined || leftIndex.visibility > 0.3)
            ? leftIndex
            : leftWrist;
        if (lPoint && (lPoint.visibility === undefined || lPoint.visibility > 0.25)) {
          leftHandPoint = { x: 1 - lPoint.x, y: lPoint.y };
        }

        // Right Hand tracking (Landmark 20: Right Index, fallback Landmark 16: Wrist)
        const rightWrist = poseLandmarks[16];
        const rightIndex = poseLandmarks[20];
        const rPoint =
          rightIndex && (rightIndex.visibility === undefined || rightIndex.visibility > 0.3)
            ? rightIndex
            : rightWrist;
        if (rPoint && (rPoint.visibility === undefined || rPoint.visibility > 0.25)) {
          rightHandPoint = { x: 1 - rPoint.x, y: rPoint.y };
        }
      }

      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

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

          const grad = ctx.createRadialGradient(
            w / 2,
            h / 2,
            Math.min(w, h) * 0.35,
            w / 2,
            h / 2,
            Math.max(w, h) * 0.75
          );
          grad.addColorStop(0, 'rgba(15, 23, 42, 0.15)');
          grad.addColorStop(1, 'rgba(15, 23, 42, 0.62)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = cameraError ? '#fb7185' : '#f59e0b';
          ctx.font = '900 18px "Fredoka", "Barlow Condensed", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            cameraError ? 'CAMERA BLOCKED' : 'STARTING CAMERA...',
            w / 2,
            h / 2 - 12
          );
          ctx.fillStyle = '#94a3b8';
          ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(
            cameraError || 'Please allow camera permissions',
            w / 2,
            h / 2 + 16
          );
        }

        // Interactive Left & Right Energy Cores
        const targetLeftX = w * 0.22;
        const targetLeftY = h * 0.48;
        const targetRightX = w * 0.78;
        const targetRightY = h * 0.48;
        const targetRadius = Math.min(w, h) * 0.11;
        const rotTime = currentTime * 0.0018;

        const lhPixel = leftHandPoint ? { x: leftHandPoint.x * w, y: leftHandPoint.y * h } : null;
        const rhPixel = rightHandPoint ? { x: rightHandPoint.x * w, y: rightHandPoint.y * h } : null;

        if (lhPixel) {
          leftHandTrailRef.current.push({ x: lhPixel.x, y: lhPixel.y, time: currentTime });
        }
        if (rhPixel) {
          rightHandTrailRef.current.push({ x: rhPixel.x, y: rhPixel.y, time: currentTime });
        }
        leftHandTrailRef.current = leftHandTrailRef.current.filter((p) => currentTime - p.time < 350);
        rightHandTrailRef.current = rightHandTrailRef.current.filter((p) => currentTime - p.time < 350);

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

        if (lhPixel) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(lhPixel.x, lhPixel.y, 20, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(lhPixel.x, lhPixel.y, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#e0f2fe';
          ctx.fill();
          ctx.restore();
        }

        if (rhPixel) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(rhPixel.x, rhPixel.y, 20, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
          ctx.fill();
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(rhPixel.x, rhPixel.y, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#ffedd5';
          ctx.fill();
          ctx.restore();
        }

        drawCyberTargetCore(
          ctx,
          targetLeftX,
          targetLeftY,
          targetRadius,
          rotTime,
          leftHitRef.current,
          true,
          t.leftHand || 'LEFT HAND'
        );

        drawCyberTargetCore(
          ctx,
          targetRightX,
          targetRightY,
          targetRadius,
          -rotTime,
          rightHitRef.current,
          false,
          t.rightHand || 'RIGHT HAND'
        );

        const hitThreshold = targetRadius * 1.35;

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
            cyberStrikeAudio.playCalibTargetHit();
          }
        }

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
            cyberStrikeAudio.playCalibTargetHit();
          }
        }

        if (leftHitRef.current && rightHitRef.current && !isCompletedRef.current) {
          isCompletedRef.current = true;
          setIsCompleted(true);
          cyberStrikeAudio.playCalibReady();
          spawnParticles(w / 2, h / 2, '#34d399', 35);
          completionTimerRef.current = window.setTimeout(() => {
            completionTimerRef.current = null;
            onComplete();
          }, 450);
        }

        // Particles
        if (particlesRef.current.length > 0) {
          ctx.save();
          particlesRef.current = particlesRef.current.filter((p) => {
            p.life += dt;
            if (p.life >= p.maxLife) return false;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 300 * dt;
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
    };

    animId = requestAnimationFrame(trackLoop);
    return () => cancelAnimationFrame(animId);
  }, [isVisible, isCameraActive, cameraError, videoRef, onComplete, t]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          id="cyber-strike-calibration-backdrop"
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

          {/* Corner Frame Brackets */}
          <div className="absolute top-3 left-3 w-4 h-4 border-t-4 border-l-4 border-amber-400 rounded-tl-lg pointer-events-none z-10" />
          <div className="absolute top-3 right-3 w-4 h-4 border-t-4 border-r-4 border-amber-400 rounded-tr-lg pointer-events-none z-10" />
          <div className="absolute bottom-3 left-3 w-4 h-4 border-b-4 border-l-4 border-amber-400 rounded-bl-lg pointer-events-none z-10" />
          <div className="absolute bottom-3 right-3 w-4 h-4 border-b-4 border-r-4 border-amber-400 rounded-br-lg pointer-events-none z-10" />

          {/* Top Bar */}
          <div className="relative z-10 flex flex-col items-center gap-1.5 w-full max-w-lg mx-auto text-center pointer-events-none">
            <div
              className={`inline-flex items-center gap-2 px-4 py-1 rounded-2xl font-heading font-black text-xs sm:text-sm uppercase tracking-wider border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] -rotate-1 ${
                isPausedMidGame
                  ? 'bg-rose-500 text-white'
                  : 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 animate-pulse'
              }`}
            >
              {isPausedMidGame ? (
                <Pause className="w-4 h-4 fill-white animate-pulse" />
              ) : (
                <Sparkles className="w-4 h-4 fill-slate-950 animate-spin" />
              )}
              <span>
                {isPausedMidGame
                  ? t.gamePaused || 'GAME PAUSED'
                  : 'STRIKE TARGETS TO LAUNCH'}
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl md:text-3xl font-heading font-black uppercase text-white tracking-tight drop-shadow-[0_3px_0_#0f172a] flex items-center justify-center gap-2">
              {isCompleted ? (
                <span className="text-emerald-400 animate-bounce">{t.targetsHit || 'READY TO STRIKE!'}</span>
              ) : (
                <span className="text-amber-300 animate-pulse">
                  {leftHit && !rightHit
                    ? '1/2 HIT! STRIKE RIGHT CORE'
                    : rightHit && !leftHit
                    ? '1/2 HIT! STRIKE LEFT CORE'
                    : 'STRIKE BOTH ENERGY CORES!'}
                </span>
              )}
            </h2>

            <p className="text-xs sm:text-sm font-bold text-amber-200 bg-slate-950/80 px-4 py-1 rounded-full border border-slate-800 shadow-sm">
              Reach out with your Left and Right hands to hit both targets!
            </p>
          </div>

          {/* Center Camera Retry Fallback (only when camera blocked) */}
          {cameraError && onRetryCamera && (
            <div className="relative z-10 flex items-center justify-center">
              <button
                onClick={() => {
                  cyberStrikeAudio.unlock();
                  cyberStrikeAudio.playCalibPop();
                  onRetryCamera();
                }}
                className="px-4 py-2 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] font-heading font-black text-xs uppercase flex items-center gap-2 cursor-pointer transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{t.cameraRetry || 'RETRY CAMERA'}</span>
              </button>
            </div>
          )}

          {/* Bottom Area */}
          <div className="relative z-10 flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
            <div className="w-full grid grid-cols-2 gap-2.5 sm:gap-3">
              <button
                onClick={triggerLeftTarget}
                className={`py-2 px-3 sm:px-4 rounded-2xl border-3 border-slate-900 flex items-center justify-between gap-2 shadow-[3px_3px_0px_#0f172a] transition-all cursor-pointer ${
                  leftHit ? 'bg-emerald-400 text-slate-950 scale-102' : 'bg-sky-400 text-slate-950 animate-pulse'
                }`}
              >
                <div className="flex items-center gap-2 font-heading font-black text-xs sm:text-sm tracking-wide truncate">
                  <Hand className="w-4 h-4 shrink-0" />
                  <span className="truncate">{leftHit ? 'LEFT CORE READY' : 'HIT LEFT CORE'}</span>
                </div>
                <div className="p-1 rounded-xl bg-slate-950/15 border border-slate-900/30 shrink-0">
                  {leftHit ? (
                    <Check className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950 stroke-[3.5]" />
                  ) : (
                    <span className="text-xs font-black px-1">1/2</span>
                  )}
                </div>
              </button>

              <button
                onClick={triggerRightTarget}
                className={`py-2 px-3 sm:px-4 rounded-2xl border-3 border-slate-900 flex items-center justify-between gap-2 shadow-[3px_3px_0px_#0f172a] transition-all cursor-pointer ${
                  rightHit ? 'bg-emerald-400 text-slate-950 scale-102' : 'bg-orange-400 text-slate-950 animate-pulse'
                }`}
              >
                <div className="flex items-center gap-2 font-heading font-black text-xs sm:text-sm tracking-wide truncate">
                  <Hand className="w-4 h-4 shrink-0" />
                  <span className="truncate">{rightHit ? 'RIGHT CORE READY' : 'HIT RIGHT CORE'}</span>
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

            <div className="w-full flex items-center gap-2.5">
              <button
                id="btn-cyberstrike-calibration-skip"
                onClick={() => {
                  cyberStrikeAudio.unlock();
                  cyberStrikeAudio.playCalibPop();
                  onSkip();
                }}
                onMouseEnter={() => cyberStrikeAudio.playCalibHover()}
                className="flex-1 py-2.5 px-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none font-heading font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <Play className="w-4 h-4 fill-slate-950 stroke-none" />
                <span>{isPausedMidGame ? t.resumeMatch || 'RESUME MATCH' : 'START BATTLE'}</span>
              </button>

              <button
                id="btn-cyberstrike-calibration-mouse"
                onClick={() => {
                  cyberStrikeAudio.unlock();
                  cyberStrikeAudio.playCalibPop();
                  onSwitchToMouse();
                }}
                onMouseEnter={() => cyberStrikeAudio.playCalibHover()}
                className="py-2.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-950 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none font-heading font-black text-xs sm:text-sm uppercase flex items-center justify-center gap-2 cursor-pointer transition-all"
                title="Switch to mouse & touch control"
              >
                <MousePointer className="w-4 h-4 text-slate-950" />
                <span>MOUSE / TOUCH</span>
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

function drawCyberTargetCore(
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

    ctx.beginPath();
    ctx.moveTo(-radius * 0.4, 0);
    ctx.lineTo(-radius * 0.1, radius * 0.35);
    ctx.lineTo(radius * 0.45, -radius * 0.35);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.font = `900 ${Math.max(12, Math.round(radius * 0.3))}px "Fredoka", "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.strokeText('READY!', 0, radius + 22);
    ctx.fillText('READY!', 0, radius + 22);

    ctx.restore();
    return;
  }

  const accent = isLeft ? '#38bdf8' : '#fb923c';
  const pulse = Math.sin(Date.now() * 0.007) * 4;

  // Outer dashed target lock ring
  ctx.beginPath();
  ctx.arc(0, 0, radius + 12 + pulse, 0, Math.PI * 2);
  ctx.strokeStyle = isLeft ? 'rgba(56, 189, 248, 0.85)' : 'rgba(251, 146, 60, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.setLineDash([8, 8]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Metallic Cyber Reactor Orb
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.clip();

  const baseGrad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.12, 0, 0, radius);
  baseGrad.addColorStop(0, '#e0f2fe');
  baseGrad.addColorStop(0.35, accent);
  baseGrad.addColorStop(0.8, '#0f172a');
  baseGrad.addColorStop(1, '#020617');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

  // Rotating cyber armor blades
  ctx.rotate(rotation);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.68, a + 0.18, a + Math.PI * 0.34);
    ctx.stroke();
  }

  // Crosshair reticle inside core
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.45, 0);
  ctx.lineTo(radius * 0.45, 0);
  ctx.moveTo(0, -radius * 0.45);
  ctx.lineTo(0, radius * 0.45);
  ctx.stroke();

  ctx.restore();

  // Crisp outer ring
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Label below target
  ctx.font = `900 ${Math.max(12, Math.round(radius * 0.28))}px "Fredoka", "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.strokeText(label, 0, radius + 22);
  ctx.fillText(label, 0, radius + 22);

  ctx.restore();
}

export default CyberStrikeCalibrationModal;
