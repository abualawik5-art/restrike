/**
 * AIEngine.ts
 * 
 * Encapsulates AI decision-making logic for Ping Pong, including
 * dynamic intentional mistake thresholds based on age group and player score lead.
 */

export type AgeGroup = '6+' | '9+' | '16+' | string;

export const AIEngine = {
  /**
   * Calculates extra saves required before CPU intentional mistake based on player lead:
   * - Player leads by 1: +10 saves
   * - Player leads by 2: +20 saves
   * - Player leads by 3: +30 saves
   * - Player leads by 4: +40 saves
   * - Player leads by 5: +50 saves
   * - Player leads by 6: +60 saves
   * - Player leads by 7: +70 saves
   * - Player leads by 8: +80 saves
   * - Player leads by 9+: +90 saves
   * - Tied or CPU leading: +0 saves
   */
  getLeadBonus: (playerScore: number = 0, cpuScore: number = 0): number => {
    const lead = Math.max(0, playerScore - cpuScore);
    if (lead <= 0) return 0;
    // Map lead to +10 per point up to lead 9 (+90)
    return Math.min(lead, 9) * 10;
  },

  /**
   * Generates a random base number of saves for the selected age group.
   * - 6+: 5 to 10 saves
   * - 9+: 10 to 20 saves
   * - 16+: 20 to 30 saves
   * Default: 10 to 20 saves
   */
  getBaseMissThreshold: (ageGroup?: AgeGroup | null): number => {
    if (ageGroup === '6+') {
      // Age 6+: 5 to 10 saves
      return Math.floor(Math.random() * (10 - 5 + 1)) + 5;
    } else if (ageGroup === '16+') {
      // Age 16+: 20 to 30 saves
      return Math.floor(Math.random() * (30 - 20 + 1)) + 20;
    } else {
      // Age 9+ or default: 10 to 20 saves
      return Math.floor(Math.random() * (20 - 10 + 1)) + 10;
    }
  },

  /**
   * Generates the dynamic total miss threshold:
   * baseThreshold (from age group) + dynamic lead bonus (based on player score lead).
   * Example: Base is 8 and player leads by 2 (+20) -> total is 28 saves.
   */
  getRandomMissThreshold: (
    ageGroup?: AgeGroup | null,
    playerScore: number = 0,
    cpuScore: number = 0
  ): number => {
    const base = AIEngine.getBaseMissThreshold(ageGroup);
    const bonus = AIEngine.getLeadBonus(playerScore, cpuScore);
    return base + bonus;
  },

  /**
   * Determines if the CPU should intentionally miss the ball.
   * Logic:
   * Check if the player save count has reached or exceeded the dynamic threshold.
   */
  shouldCpuMiss: (
    playerSaveCount: number,
    missThreshold: number,
    _playerScore?: number,
    _cpuScore?: number
  ): boolean => {
    return playerSaveCount >= missThreshold;
  }
};
