/**
 * MediaPipe Lite Vision Loader & Setup
 * Preloads MediaPipe Tasks Vision WebAssembly engine and the Pose Landmarker Lite model
 * in standby mode so the application is 100% primed and ready for real-time tracking when enabled.
 */

import { FilesetResolver, PoseLandmarker, PoseLandmarkerResult } from '@mediapipe/tasks-vision';

// Google CDN URLs for MediaPipe WASM and Pose Landmarker Lite model
const MEDIAPIPE_WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const POSE_LANDMARKER_LITE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export interface MediaPipeStatus {
  isSupported: boolean;
  isLoading: boolean;
  isReady: boolean;
  error: string | null;
  modelType: 'pose_landmarker_lite';
}

class MediaPipeLiteManager {
  private static instance: MediaPipeLiteManager;
  private poseLandmarker: PoseLandmarker | null = null;
  private isLoading = false;
  private isReady = false;
  private error: string | null = null;
  private latestResult: PoseLandmarkerResult | null = null;
  private listeners: Set<(status: MediaPipeStatus) => void> = new Set();

  private constructor() {}

  public static getInstance(): MediaPipeLiteManager {
    if (!MediaPipeLiteManager.instance) {
      MediaPipeLiteManager.instance = new MediaPipeLiteManager();
    }
    return MediaPipeLiteManager.instance;
  }

  public getStatus(): MediaPipeStatus {
    const isSupported = typeof window !== 'undefined' && typeof WebAssembly !== 'undefined';
    return {
      isSupported,
      isLoading: this.isLoading,
      isReady: this.isReady,
      error: this.error,
      modelType: 'pose_landmarker_lite',
    };
  }

  public subscribe(callback: (status: MediaPipeStatus) => void): () => void {
    this.listeners.add(callback);
    callback(this.getStatus());
    return () => this.listeners.delete(callback);
  }

  private notify() {
    const status = this.getStatus();
    this.listeners.forEach((listener) => listener(status));
  }

  /**
   * Preloads and initializes MediaPipe Tasks Vision WASM & Pose Landmarker Lite model
   * Runs in non-blocking background mode so the UI remains smooth 60fps.
   */
  public async setupMediaPipeLite(): Promise<boolean> {
    if (this.isReady) return true;
    if (this.isLoading) return false;

    if (typeof window === 'undefined' || typeof WebAssembly === 'undefined') {
      this.error = 'WebAssembly not supported in this environment.';
      this.notify();
      return false;
    }

    this.isLoading = true;
    this.error = null;
    this.notify();

    try {
      // 1. Resolve MediaPipe Vision WASM files
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);

      // 2. Instantiate PoseLandmarker using the Lite model in VIDEO / CPU or GPU delegate
      this.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: POSE_LANDMARKER_LITE_MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      this.isReady = true;
      this.isLoading = false;
      this.error = null;
      console.log('⚡ [MediaPipe Lite] Vision WASM & Pose Landmarker Lite model successfully primed and ready.');
      this.notify();
      return true;
    } catch (err: unknown) {
      console.warn('[MediaPipe Lite] Fallback from GPU delegate to CPU delegate...', err);
      // Fallback attempt with CPU delegate in case WebGL/GPU delegate is restricted
      try {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);
        this.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_LANDMARKER_LITE_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        this.isReady = true;
        this.isLoading = false;
        this.error = null;
        console.log('⚡ [MediaPipe Lite] Vision WASM (CPU delegate) primed and ready.');
        this.notify();
        return true;
      } catch (fallbackErr: unknown) {
        this.isLoading = false;
        this.isReady = false;
        this.error = fallbackErr instanceof Error ? fallbackErr.message : 'Failed to initialize MediaPipe Lite.';
        console.warn('[MediaPipe Lite] Setup error:', this.error);
        this.notify();
        return false;
      }
    }
  }

  /**
   * Direct getter function for zero-latency pose readings without React state delays.
   * Ready for future game loops and motion tracking.
   */
  public setLatestResult(result: PoseLandmarkerResult | null) {
    this.latestResult = result;
  }

  public getLatestPose(): PoseLandmarkerResult | null {
    return this.latestResult;
  }

  /**
   * Extract right hand centroid (RIGHT_WRIST, RIGHT_INDEX, RIGHT_PINKY) with zero React state latency
   */
  public getLatestRightHand(): { x: number; y: number; z: number; visibility: number } | null {
    const result = this.latestResult;
    if (!result || !result.landmarks || !result.landmarks[0]) return null;
    const pose = result.landmarks[0];
    const wrist = pose[16]; // RIGHT_WRIST in MediaPipe Pose
    if (!wrist || (wrist.visibility !== undefined && wrist.visibility < 0.25)) {
      return null;
    }
    const index = pose[20]; // RIGHT_INDEX
    const pinky = pose[18]; // RIGHT_PINKY

    let x = wrist.x;
    let y = wrist.y;
    let z = wrist.z || 0;

    if (index && pinky && (index.visibility ?? 1) > 0.2) {
      x = wrist.x * 0.5 + index.x * 0.25 + pinky.x * 0.25;
      y = wrist.y * 0.5 + index.y * 0.25 + pinky.y * 0.25;
    }

    return { x, y, z, visibility: wrist.visibility ?? 1 };
  }

  /**
   * Extract nose landmark (0) for head/body movement tracking with zero latency
   */
  public getLatestNose(): { x: number; y: number; z: number; visibility: number } | null {
    const result = this.latestResult;
    if (!result || !result.landmarks || !result.landmarks[0]) return null;
    const pose = result.landmarks[0];
    const nose = pose[0]; // NOSE in MediaPipe Pose
    if (!nose || (nose.visibility !== undefined && nose.visibility < 0.25)) {
      return null;
    }
    return { x: nose.x, y: nose.y, z: nose.z || 0, visibility: nose.visibility ?? 1 };
  }

  /**
   * Extract Volleyball Motion pose (Nose position + Both Hands Raised state)
   */
  public getLatestVolleyballPose(): {
    nose: { x: number; y: number };
    leftWrist: { x: number; y: number } | null;
    rightWrist: { x: number; y: number } | null;
    isBothHandsRaised: boolean;
  } | null {
    const result = this.latestResult;
    if (!result || !result.landmarks || !result.landmarks[0]) return null;
    const pose = result.landmarks[0];

    const nose = pose[0]; // NOSE
    if (!nose || (nose.visibility !== undefined && nose.visibility < 0.25)) {
      return null;
    }

    const leftWrist = pose[15]; // LEFT_WRIST
    const rightWrist = pose[16]; // RIGHT_WRIST
    const leftShoulder = pose[11]; // LEFT_SHOULDER
    const rightShoulder = pose[12]; // RIGHT_SHOULDER

    const hasLeftHand = leftWrist && (leftWrist.visibility ?? 1) > 0.2;
    const hasRightHand = rightWrist && (rightWrist.visibility ?? 1) > 0.2;

    // Both hands raised check: wrists above shoulder level or in upper half of frame relative to nose
    let isBothHandsRaised = false;
    if (hasLeftHand && hasRightHand) {
      const leftRefY = leftShoulder ? leftShoulder.y + 0.05 : nose.y + 0.15;
      const rightRefY = rightShoulder ? rightShoulder.y + 0.05 : nose.y + 0.15;
      const leftRaised = leftWrist.y < leftRefY;
      const rightRaised = rightWrist.y < rightRefY;
      isBothHandsRaised = leftRaised && rightRaised;
    }

    return {
      nose: { x: nose.x, y: nose.y },
      leftWrist: hasLeftHand ? { x: leftWrist.x, y: leftWrist.y } : null,
      rightWrist: hasRightHand ? { x: rightWrist.x, y: rightWrist.y } : null,
      isBothHandsRaised,
    };
  }

  /**
   * Extract Headball Pose (Nose position x, y, z) with zero latency
   */
  public getLatestHeadballPose(): {
    nose: { x: number; y: number; z: number };
  } | null {
    const result = this.latestResult;
    if (!result || !result.landmarks || !result.landmarks[0]) return null;
    const pose = result.landmarks[0];

    const nose = pose[0]; // NOSE
    if (!nose || (nose.visibility !== undefined && nose.visibility < 0.25)) {
      return null;
    }

    return {
      nose: { x: nose.x, y: nose.y, z: nose.z || 0 },
    };
  }

  public getLandmarker(): PoseLandmarker | null {
    return this.poseLandmarker;
  }

  public isModelReady(): boolean {
    return this.isReady;
  }
}

export const mediaPipeLite = MediaPipeLiteManager.getInstance();

export const setupMediaPipeLite = () => mediaPipeLite.setupMediaPipeLite();
