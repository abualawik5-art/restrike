import React from 'react';
import { Hand, CameraOff } from 'lucide-react';

interface CameraFeedBoxProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  cameraCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  isStandaloneGame: boolean;
  isHandTracked: boolean;
  isCameraActive: boolean;
  cameraError: string | null;
}

export const CameraFeedBox: React.FC<CameraFeedBoxProps> = ({
  videoRef,
  cameraCanvasRef,
  isStandaloneGame,
  isHandTracked,
  isCameraActive,
  cameraError,
}) => {
  return (
    <div
      id="camera-feed-box"
      className={`absolute ${
        isStandaloneGame ? 'top-16 sm:top-20' : 'top-14 sm:top-16'
      } right-3 sm:right-4 z-40 w-22 sm:w-26 aspect-[4/3] rounded-xl overflow-hidden bg-slate-950 border-2 border-slate-900 shadow-[3px_3px_0px_#0f172a] pointer-events-auto flex items-center justify-center`}
    >
      <video
        ref={videoRef}
        playsInline
        muted
        className="-scale-x-100 object-cover w-full h-full block"
      />
      <canvas
        ref={cameraCanvasRef}
        width={180}
        height={135}
        className="absolute inset-0 w-full h-full pointer-events-none -scale-x-100 block"
      />

      {/* Tiny tracking indicator dot in corner */}
      <span
        className={`absolute top-1 right-1 w-2 h-2 rounded-full border border-slate-900 ${
          isHandTracked
            ? 'bg-emerald-400 animate-pulse'
            : isCameraActive
            ? 'bg-amber-400'
            : 'bg-rose-500'
        }`}
        title={isHandTracked ? 'Hand tracked' : 'Searching hand'}
      />

      {/* Searching Hand Overlay (minimal) */}
      {!isHandTracked && isCameraActive && (
        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[1px] flex flex-col items-center justify-center p-1 text-center pointer-events-none gap-0.5">
          <Hand className="w-4 h-4 text-amber-400 animate-bounce" />
          <span className="text-[8px] font-mono font-black text-amber-300 uppercase leading-none">
            Right Hand ✋
          </span>
        </div>
      )}

      {/* Camera Error Display */}
      {cameraError && (
        <div className="absolute inset-0 bg-rose-950/90 p-1 flex flex-col items-center justify-center text-center text-rose-200 text-[8px] font-mono pointer-events-none">
          <CameraOff className="w-3.5 h-3.5 text-rose-400" />
          <span>Cam Err</span>
        </div>
      )}
    </div>
  );
};
