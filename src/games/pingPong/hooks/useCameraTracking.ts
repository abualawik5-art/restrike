import { useState, useRef, useCallback, useEffect } from 'react';
import { setupMediaPipeLite, mediaPipeLite } from '../../../utils/mediapipeLite';

interface UseCameraTrackingProps {
  controlMode: 'camera-motion' | 'mouse-touch' | 'dual-ai';
  isGameOver: boolean;
  hasConfirmedAge?: boolean;
}

export const useCameraTracking = ({ controlMode, isGameOver, hasConfirmedAge = true }: UseCameraTrackingProps) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);

  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [isHandTracked, setIsHandTracked] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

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

  const startCamera = useCallback(async () => {
    if (controlMode !== 'camera-motion' || isGameOver) {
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

      if (isGameOver) {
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
  }, [controlMode, isGameOver, stopCamera]);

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
      ctx.strokeStyle = '#34d399';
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

  useEffect(() => {
    if (controlMode === 'camera-motion' && !isGameOver) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [controlMode, isGameOver, startCamera, stopCamera]);

  return {
    videoRef,
    cameraCanvasRef,
    isCameraActive,
    isHandTracked,
    setIsHandTracked,
    cameraError,
    lastVideoTimeRef,
    drawCameraOverlay,
    mediaPipeLite
  };
};
