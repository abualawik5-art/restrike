/**
 * Camera Warmup & Permission Utility
 * Requests user camera permission, opens the stream briefly to initialize hardware/driver,
 * and immediately closes all media tracks so camera is released and ready for instant use.
 */

let isWarmupTriggered = false;

export async function warmupCamera(forceRetry = false): Promise<boolean> {
  if (isWarmupTriggered && !forceRetry) return true;
  isWarmupTriggered = true;

  if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    console.warn('Camera API (getUserMedia) not supported in this environment.');
    return false;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });

    // Immediately stop and release all video tracks once permission is granted and driver is warmed up
    stream.getTracks().forEach((track) => {
      track.stop();
    });

    return true;
  } catch (err) {
    // User denied permission or no camera found
    console.warn('Camera warmup/permission request skipped or denied:', err);
    return false;
  }
}
