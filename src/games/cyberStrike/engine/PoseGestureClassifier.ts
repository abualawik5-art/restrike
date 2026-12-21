import { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { PoseActionType } from '../types';

export interface PoseClassificationFrame {
  detected: boolean;
  triggeredActions: PoseActionType[];
  aimOffsetX: number; // -1 (left) to +1 (right) in mirrored screen coordinates
  punchAimX?: number; // -1 (left) to +1 (right) horizontal punch direction when punch triggers
  superHoldProgress: number; // 0..1 progress while holding both hands up (500ms)
  superReady: boolean; // True once both hands held >= 500ms and ready for Jump activation
  superJustReady: boolean; // Rising edge pulse when reaching 500ms hold
  activePoseLabel: string;
}

interface WristTracker {
  x: number;
  y: number;
  z: number;
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  anchorAge: number;
  smoothedSpeed: number;
  armed: boolean;
  valid: boolean;
}

function createWristTracker(): WristTracker {
  return {
    x: 0,
    y: 0,
    z: 0,
    anchorX: 0,
    anchorY: 0,
    anchorZ: 0,
    anchorAge: 0,
    smoothedSpeed: 0,
    armed: true,
    valid: false,
  };
}

function resetWristTracker(w: WristTracker) {
  w.smoothedSpeed = 0;
  w.anchorAge = 0;
  w.armed = true;
  w.valid = false;
}

/**
 * Zero-GC real-time MediaPipe Pose Gesture Classifier for Cyber Strike Arena.
 * Evaluates Box Punch (velocity + stroke gated + directional aim), Squat, Kick/Knee,
 * Jumping Jack, and Side Squat/Flank Dodge directly from normalized landmarks.
 */
export class PoseGestureClassifier {
  private baseNoseY = 0.35;
  private baseCenterX = 0.5;
  private baseShoulderWidth = 0.22;
  private baselineSamples = 0;

  private prevLeftWrist: WristTracker = createWristTracker();
  private prevRightWrist: WristTracker = createWristTracker();
  private prevTime = 0;

  // Per-action hysteresis & debounce timers (seconds)
  private cooldowns: Record<PoseActionType, number> = {
    punch: 0,
    squat: 0,
    kick: 0,
    'jumping-jack': 0,
    'side-squat': 0,
  };

  private isInSquat = false;
  private isInSideDodge = false;
  private lastLabel = 'STANDBY';
  private labelHoldTimer = 0;

  // Superpower 2-hand 500ms charge -> Jump state
  private baseBodyTopY = 0.42;
  private baseHipY = 0.72;
  private baseVerticalInit = false;
  private prevBodyTopY = 0.42;
  private prevHipY = 0.72;
  private prevBodyTopValid = false;
  private upwardImpulseTimer = 0;
  private superHoldSec = 0;
  private superReady = false;
  private superGraceTimer = 0;

  public reset() {
    this.baselineSamples = 0;
    resetWristTracker(this.prevLeftWrist);
    resetWristTracker(this.prevRightWrist);
    this.prevTime = 0;
    this.isInSquat = false;
    this.isInSideDodge = false;
    this.baseVerticalInit = false;
    this.prevBodyTopValid = false;
    this.upwardImpulseTimer = 0;
    this.superHoldSec = 0;
    this.superReady = false;
    this.superGraceTimer = 0;
    this.cooldowns = {
      punch: 0,
      squat: 0,
      kick: 0,
      'jumping-jack': 0,
      'side-squat': 0,
    };
    this.lastLabel = 'READY';
    this.labelHoldTimer = 0;
  }

  public update(
    poseResult: PoseLandmarkerResult | null,
    dt: number,
    superCooldownRem = 0
  ): PoseClassificationFrame {
    const triggered: PoseActionType[] = [];

    (Object.keys(this.cooldowns) as PoseActionType[]).forEach((k) => {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    });
    if (this.labelHoldTimer > 0) {
      this.labelHoldTimer -= dt;
      if (this.labelHoldTimer <= 0) this.lastLabel = 'TRACKING';
    }

    const landmarks = poseResult?.landmarks?.[0];
    if (!landmarks || landmarks.length < 25) {
      this.prevBodyTopValid = false;
      this.superHoldSec = Math.max(0, this.superHoldSec - dt * 1.5);
      if (this.superHoldSec <= 0) this.superReady = false;
      return {
        detected: false,
        triggeredActions: triggered,
        aimOffsetX: 0,
        superHoldProgress: 0,
        superReady: false,
        superJustReady: false,
        activePoseLabel: 'NO POSE',
      };
    }

    const nose = landmarks[0];
    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];
    const leftWrist = landmarks[15];
    const rightWrist = landmarks[16];
    const leftHip = landmarks[23];
    const rightHip = landmarks[24];
    const leftKnee = landmarks[25];
    const rightKnee = landmarks[26];

    const hasNose = nose && (nose.visibility ?? 1) > 0.35;
    const hasShoulders =
      leftShoulder && rightShoulder && (leftShoulder.visibility ?? 1) > 0.3 && (rightShoulder.visibility ?? 1) > 0.3;

    if (!hasNose) {
      return {
        detected: false,
        triggeredActions: triggered,
        aimOffsetX: 0,
        superHoldProgress: this.superReady ? 1 : this.superHoldSec / 0.5,
        superReady: this.superReady,
        superJustReady: false,
        activePoseLabel: 'STEP IN FRAME',
      };
    }

    const mirroredNoseX = 1 - nose.x;
    const shoulderW = hasShoulders ? Math.abs(leftShoulder.x - rightShoulder.x) : this.baseShoulderWidth;
    const shoulderMidY = hasShoulders ? (leftShoulder.y + rightShoulder.y) * 0.5 : nose.y + 0.14;
    const bodyTopY = hasShoulders ? nose.y * 0.35 + shoulderMidY * 0.65 : nose.y;
    const hipMidY =
      leftHip && rightHip ? (leftHip.y + rightHip.y) * 0.5 : bodyTopY + Math.max(0.14, shoulderW) * 1.45;

    const hasLeftW = Boolean(leftWrist && (leftWrist.visibility ?? 1) > 0.22);
    const hasRightW = Boolean(rightWrist && (rightWrist.visibility ?? 1) > 0.22);
    const handRaiseLimitY = Math.min(nose.y + 0.08, shoulderMidY - 0.02);
    const bothHandsRaised =
      hasLeftW && hasRightW && leftWrist.y < handRaiseLimitY && rightWrist.y < handRaiseLimitY;

    if (!this.baseVerticalInit) {
      this.baseBodyTopY = bodyTopY;
      this.baseHipY = hipMidY;
      this.baseVerticalInit = true;
    }

    // Adaptive standing baseline calibration when upright, centered, and not charging/jumping/squatting
    if (!this.isInSquat && !bothHandsRaised && !this.superReady) {
      const alpha = this.baselineSamples < 30 ? 0.12 : 0.015;
      this.baseNoseY = this.baseNoseY * (1 - alpha) + nose.y * alpha;
      this.baseBodyTopY = this.baseBodyTopY * (1 - alpha) + bodyTopY * alpha;
      this.baseHipY = this.baseHipY * (1 - alpha) + hipMidY * alpha;
      this.baseShoulderWidth = this.baseShoulderWidth * (1 - alpha) + Math.max(0.14, shoulderW) * alpha;
      if (this.baselineSamples < 30) {
        this.baseCenterX = this.baseCenterX * (1 - alpha) + mirroredNoseX * alpha;
        this.baselineSamples++;
      }
    }

    const aimOffsetX = Math.max(-1, Math.min(1, (mirroredNoseX - this.baseCenterX) * 3.4));
    const nowSec = performance.now() / 1000;
    const stepDt = this.prevTime > 0 ? Math.max(0.014, Math.min(0.08, nowSec - this.prevTime)) : 0.016;
    this.prevTime = nowSec;

    // 1. BOX PUNCH DETECTION (Requires high sustained hand velocity + genuine punch stroke distance + directional aim)
    const sw = Math.max(0.14, this.baseShoulderWidth);
    const hipLimitY =
      leftHip && rightHip
        ? (leftHip.y + rightHip.y) * 0.5 + 0.04
        : leftHip
        ? leftHip.y + 0.04
        : 0.82;
    const requiredSpeed2D = Math.max(2.75, sw * 13.5);
    const requiredStroke2D = Math.max(0.065, sw * 0.3);

    const checkWristPunch = (
      wrist: typeof leftWrist,
      tracker: WristTracker
    ): { fired: boolean; aimX: number; strength: number } => {
      if (!wrist || (wrist.visibility ?? 1) < 0.35) {
        resetWristTracker(tracker);
        return { fired: false, aimX: 0, strength: 0 };
      }
      const mx = 1 - wrist.x;
      const my = wrist.y;
      const mz = wrist.z ?? 0;
      let fired = false;
      let punchDirX = 0;
      let punchStrength = 0;

      if (tracker.valid) {
        const vx = (mx - tracker.x) / stepDt;
        const vy = (my - tracker.y) / stepDt;
        const vz = (mz - tracker.z) / stepDt;
        const instSpeed2D = Math.hypot(vx, vy);

        // Smooth velocity so single-frame landmark jitter cannot spoof a punch
        tracker.smoothedSpeed = tracker.smoothedSpeed * 0.45 + instSpeed2D * 0.55;
        tracker.anchorAge += stepDt;

        // Re-arm punch once hand slows/retracts between throws
        if (tracker.smoothedSpeed < 1.25) {
          tracker.armed = true;
        }

        // Slide burst anchor when idle or after the 140ms punch window expires
        if (tracker.anchorAge > 0.14 || tracker.smoothedSpeed < 0.9) {
          tracker.anchorX += (mx - tracker.anchorX) * 0.55;
          tracker.anchorY += (my - tracker.anchorY) * 0.55;
          tracker.anchorZ += (mz - tracker.anchorZ) * 0.55;
          tracker.anchorAge = 0;
        }

        const burstDx = mx - tracker.anchorX;
        const burstDist2D = Math.hypot(burstDx, my - tracker.anchorY);
        const burstThrustZ = tracker.anchorZ - mz; // Positive when driving fist toward camera
        const inStrikeZone = my < hipLimitY && my > nose.y - 0.14;

        if (tracker.armed && inStrikeZone) {
          const isFastHookOrCross =
            tracker.smoothedSpeed >= requiredSpeed2D && burstDist2D >= requiredStroke2D;
          const isFastForwardJab =
            vz <= -2.2 && tracker.smoothedSpeed >= 1.25 && burstThrustZ >= 0.06;

          if (isFastHookOrCross || isFastForwardJab) {
            fired = true;
            // Combine horizontal punch trajectory, fist position relative to torso, and player lane offset
            const strokeBias = Math.max(-1, Math.min(1, burstDx / (sw * 0.52)));
            const handPosBias = Math.max(-1, Math.min(1, (mx - mirroredNoseX) / (sw * 0.95)));
            punchDirX = Math.max(
              -1,
              Math.min(1, strokeBias * 0.62 + handPosBias * 0.38 + aimOffsetX * 0.25)
            );
            punchStrength = tracker.smoothedSpeed + Math.max(0, -vz) * 0.35;

            tracker.armed = false;
            tracker.anchorX = mx;
            tracker.anchorY = my;
            tracker.anchorZ = mz;
            tracker.anchorAge = 0;
          }
        }
      } else {
        tracker.anchorX = mx;
        tracker.anchorY = my;
        tracker.anchorZ = mz;
        tracker.anchorAge = 0;
      }

      tracker.x = mx;
      tracker.y = my;
      tracker.z = mz;
      tracker.valid = true;
      return { fired, aimX: punchDirX, strength: punchStrength };
    };

    const leftPunch = checkWristPunch(leftWrist, this.prevLeftWrist);
    const rightPunch = checkWristPunch(rightWrist, this.prevRightWrist);

    let punchAimX: number | undefined;
    if ((leftPunch.fired || rightPunch.fired) && this.cooldowns.punch <= 0) {
      if (leftPunch.fired && rightPunch.fired) {
        punchAimX =
          leftPunch.strength >= rightPunch.strength ? leftPunch.aimX : rightPunch.aimX;
      } else {
        punchAimX = leftPunch.fired ? leftPunch.aimX : rightPunch.aimX;
      }
      triggered.push('punch');
      this.cooldowns.punch = 0.34;
      this.lastLabel =
        punchAimX < -0.22 ? 'PUNCH LEFT!' : punchAimX > 0.22 ? 'PUNCH RIGHT!' : 'PUNCH!';
      this.labelHoldTimer = 0.45;
    }

    // 2. SQUAT DETECTION (Nose drops cleanly below standing baseline; skip minor jump-prep dip while Super is armed)
    const squatDrop = nose.y - this.baseNoseY;
    if (!this.isInSquat && !this.superReady && squatDrop > 0.095) {
      this.isInSquat = true;
      if (this.cooldowns.squat <= 0) {
        triggered.push('squat');
        this.cooldowns.squat = 0.75;
        this.lastLabel = 'SQUAT!';
        this.labelHoldTimer = 0.55;
      }
    } else if (this.isInSquat && squatDrop < 0.045) {
      this.isInSquat = false;
    }

    // 3. SUPER POWER SEQUENCE: RAISE BOTH HANDS FOR 500ms -> THEN JUMP TO UNLEASH
    const bodyVy = this.prevBodyTopValid ? (bodyTopY - this.prevBodyTopY) / stepDt : 0;
    const hipVy = this.prevBodyTopValid ? (hipMidY - this.prevHipY) / stepDt : 0;
    this.prevBodyTopY = bodyTopY;
    this.prevHipY = hipMidY;
    this.prevBodyTopValid = true;
    if (bodyVy < -0.22 || hipVy < -0.2) {
      this.upwardImpulseTimer = 0.18;
    } else if (this.upwardImpulseTimer > 0) {
      this.upwardImpulseTimer = Math.max(0, this.upwardImpulseTimer - dt);
    }

    let superJustReady = false;
    const superAvailableSoon = superCooldownRem <= 0.55;
    if (bothHandsRaised && superAvailableSoon && this.cooldowns['jumping-jack'] <= 0) {
      if (!this.superReady) {
        this.superHoldSec = Math.min(0.5, this.superHoldSec + dt);
        if (this.superHoldSec >= 0.5) {
          this.superReady = true;
          this.superGraceTimer = 1.65;
          superJustReady = true;
          this.lastLabel = 'SUPER READY — JUMP!';
          this.labelHoldTimer = 0.85;
        } else {
          this.lastLabel = `HOLD HANDS ${Math.round((this.superHoldSec / 0.5) * 100)}%`;
          this.labelHoldTimer = 0.18;
        }
      } else {
        this.superGraceTimer = 1.65;
      }
    } else if (this.superReady) {
      this.superGraceTimer -= dt;
      if (this.superGraceTimer <= 0 || superCooldownRem > 0.55) {
        this.superReady = false;
        this.superHoldSec = 0;
      }
    } else {
      this.superHoldSec = Math.max(0, this.superHoldSec - dt * 1.8);
    }

    if (this.superReady && superCooldownRem <= 0.05 && this.cooldowns['jumping-jack'] <= 0) {
      const riseTop = this.baseBodyTopY - bodyTopY;
      const riseHip = this.baseHipY - hipMidY;
      const requiredRise = Math.max(0.026, sw * 0.13);
      const jumpedUp =
        (riseTop >= requiredRise || riseHip >= requiredRise * 0.85) &&
        (this.upwardImpulseTimer > 0 || riseTop >= requiredRise * 1.35);

      if (jumpedUp) {
        triggered.push('jumping-jack');
        this.cooldowns['jumping-jack'] = 1.2;
        this.superReady = false;
        this.superHoldSec = 0;
        this.superGraceTimer = 0;
        this.lastLabel = 'SUPER JUMP!';
        this.labelHoldTimer = 0.85;
      }
    }

    // 4. SIDE SQUAT / FLANK DODGE DETECTION (Significant horizontal shift)
    if (!this.isInSideDodge && Math.abs(aimOffsetX) > 0.62) {
      this.isInSideDodge = true;
      if (this.cooldowns['side-squat'] <= 0) {
        triggered.push('side-squat');
        this.cooldowns['side-squat'] = 0.7;
        this.lastLabel = aimOffsetX < 0 ? 'DODGE LEFT!' : 'DODGE RIGHT!';
        this.labelHoldTimer = 0.5;
      }
    } else if (this.isInSideDodge && Math.abs(aimOffsetX) < 0.34) {
      this.isInSideDodge = false;
    }

    // 5. KICK / HIGH KNEE DETECTION (Knee rises near hip height)
    if (leftHip && rightHip && (leftKnee || rightKnee)) {
      const hipAvgY = (leftHip.y + rightHip.y) * 0.5;
      const leftKneeUp =
        leftKnee && (leftKnee.visibility ?? 0) > 0.35 && leftKnee.y < hipAvgY + 0.1;
      const rightKneeUp =
        rightKnee && (rightKnee.visibility ?? 0) > 0.35 && rightKnee.y < hipAvgY + 0.1;
      if ((leftKneeUp || rightKneeUp) && this.cooldowns.kick <= 0) {
        triggered.push('kick');
        this.cooldowns.kick = 0.85;
        this.lastLabel = 'KICK!';
        this.labelHoldTimer = 0.5;
      }
    }

    return {
      detected: true,
      triggeredActions: triggered,
      aimOffsetX,
      punchAimX,
      superHoldProgress: this.superReady ? 1 : Math.max(0, Math.min(1, this.superHoldSec / 0.5)),
      superReady: this.superReady,
      superJustReady,
      activePoseLabel: this.lastLabel,
    };
  }
}
