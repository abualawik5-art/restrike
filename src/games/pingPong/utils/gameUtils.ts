import { BallState, EngineConfig, CourtZone } from '../types';

export const getThreePointTarget = (
  shotIndex: number,
  tableWidth: number,
  previousZone?: CourtZone
): { aimX: number; zone: CourtZone } => {
  const sequence: CourtZone[] = ['left', 'mid', 'right', 'mid', 'left', 'right', 'mid', 'right', 'left'];
  let chosenZone = sequence[shotIndex % sequence.length];

  // Avoid repeating the exact same zone consecutively
  if (previousZone && chosenZone === previousZone) {
    const alternatives: CourtZone[] = (['left', 'mid', 'right'] as CourtZone[]).filter(
      (z) => z !== previousZone
    );
    chosenZone = alternatives[shotIndex % alternatives.length];
  }

  const multipliers: Record<CourtZone, number> = {
    left: -0.32,
    mid: 0,
    right: 0.32,
  };

  // Subtle organic jitter within the sector (+/- 4 units)
  const jitter = Math.sin(shotIndex * 2.37) * 4;
  const aimX = multipliers[chosenZone] * tableWidth + (chosenZone === 'mid' ? jitter * 0.4 : jitter);

  return { aimX, zone: chosenZone };
};

export const createInitialBallState = (): BallState => ({
  x: 0,
  y: 95,
  z: 75,
  vx: 0,
  vy: 0,
  vz: 0,
  spinX: 0,
  spinY: 0,
  radius: 18,
});
