import {
  ChapterConfig,
  DifficultyConfig,
  EnemyKind,
  WaveBannerTone,
  WaveDefinition,
  WaveMilestone,
} from '../types';

export interface WaveSpawnInstruction {
  kind: EnemyKind;
  laneX: number;
  zOffset: number;
}

export interface WaveUpdateEvent {
  type: 'none' | 'wave_clear' | 'wave_start' | 'boss_ready';
  banner: string | null;
  bannerTone: WaveBannerTone;
  healAmount: number;
  isFlagWave: boolean;
}

export interface WaveUpdateResult {
  spawns: WaveSpawnInstruction[];
  event: WaveUpdateEvent;
}

const NO_EVENT: WaveUpdateEvent = {
  type: 'none',
  banner: null,
  bannerTone: 'normal',
  healAmount: 0,
  isFlagWave: false,
};

export function getChapterWaveMilestones(chapter: ChapterConfig): WaveMilestone[] {
  const goal = Math.max(1, chapter.totalKillsToBoss);
  const milestones: WaveMilestone[] = [];
  let cumulative = 0;
  for (let i = 0; i < chapter.waves.length - 1; i++) {
    cumulative += chapter.waves[i].killsRequired;
    const nextWave = chapter.waves[i + 1];
    milestones.push({
      pct: Math.min(96, (cumulative / goal) * 100),
      isFlagWave: Boolean(nextWave.isFlagWave),
      waveNumber: nextWave.waveNumber,
    });
  }
  return milestones;
}

/**
 * PvZ-Style Escalating Wave Director.
 * Drives distinct waves with:
 * - calm warm-up trickles -> Huge Wave surges -> Final Wave -> Boss
 * - 100% deterministic guaranteed headline enemy spawns per wave
 * - clean wave-clear breather pauses with optional HP recovery
 */
export class WaveDirector {
  public waveIndex = 0;
  public waveKills = 0;
  public waveSpawned = 0;
  public killsTotal = 0;
  public totalSpawned = 0;
  public spawnTimer = 0.25;
  public allWavesComplete = false;
  public isBreather = false;

  private breatherTimer = 0;
  private isOpeningSurge = false;
  private guaranteedQueue: EnemyKind[] = [];
  private lastLaneIndex = -1;

  private readonly lanePositions = [-300, -160, 0, 160, 300];

  public reset(chapter: ChapterConfig) {
    this.waveIndex = 0;
    this.waveKills = 0;
    this.waveSpawned = 0;
    this.killsTotal = 0;
    this.totalSpawned = 0;
    this.spawnTimer = 0.25;
    this.allWavesComplete = false;
    this.isBreather = false;
    this.breatherTimer = 0;
    this.isOpeningSurge = Boolean(chapter.waves[0]?.isFlagWave);
    this.lastLaneIndex = -1;
    this.loadWaveGuaranteed(chapter.waves[0]);
  }

  private loadWaveGuaranteed(wave: WaveDefinition) {
    this.guaranteedQueue = wave.guaranteedKinds ? [...wave.guaranteedKinds] : [];
  }

  public getCurrentWave(chapter: ChapterConfig): WaveDefinition {
    return chapter.waves[Math.min(this.waveIndex, chapter.waves.length - 1)];
  }

  public getMilestones(chapter: ChapterConfig): WaveMilestone[] {
    const goal = Math.max(1, chapter.totalKillsToBoss);
    const milestones: WaveMilestone[] = [];
    let cumulative = 0;
    for (let i = 0; i < chapter.waves.length - 1; i++) {
      cumulative += chapter.waves[i].killsRequired;
      const nextWave = chapter.waves[i + 1];
      milestones.push({
        pct: Math.min(96, (cumulative / goal) * 100),
        isFlagWave: Boolean(nextWave.isFlagWave),
        waveNumber: nextWave.waveNumber,
      });
    }
    return milestones;
  }

  /**
   * Call whenever a regular enemy (non-boss, non-decoy) dies.
   * Wave clear / breather / boss transitions are handled cleanly inside `update()`
   * so simultaneous AOE kills never skip waves or fire duplicate banners.
   */
  public recordKill(chapter: ChapterConfig) {
    if (this.allWavesComplete) return;
    const wave = this.getCurrentWave(chapter);
    this.killsTotal = Math.min(chapter.totalKillsToBoss, this.killsTotal + 1);
    this.waveKills = Math.min(wave.killsRequired, this.waveKills + 1);
  }

  /**
   * Advances breather timers, wave clears, boss readiness, and squad spawns.
   */
  public update(
    dt: number,
    chapter: ChapterConfig,
    diff: DifficultyConfig,
    activeEnemyCount: number,
    isBodyMotion = false
  ): WaveUpdateResult {
    if (this.allWavesComplete) {
      return { spawns: [], event: NO_EVENT };
    }

    const wave = this.getCurrentWave(chapter);

    // 1. Breather pause between waves (lets player reset stance & catch a breath)
    if (this.isBreather) {
      this.breatherTimer -= dt;
      if (this.breatherTimer <= 0) {
        this.isBreather = false;
        this.waveIndex += 1;
        this.waveKills = 0;
        this.waveSpawned = 0;
        this.spawnTimer = 0.25;
        const nextWave = chapter.waves[this.waveIndex];
        this.isOpeningSurge = Boolean(nextWave.isFlagWave);
        this.loadWaveGuaranteed(nextWave);

        const banner = nextWave.bannerTitle
          ? nextWave.bannerTitle
          : `Wave ${nextWave.waveNumber} · ${nextWave.title}`;
        return {
          spawns: [],
          event: {
            type: 'wave_start',
            banner,
            bannerTone: nextWave.isFlagWave ? 'warning' : 'normal',
            healAmount: 0,
            isFlagWave: Boolean(nextWave.isFlagWave),
          },
        };
      }
      return { spawns: [], event: NO_EVENT };
    }

    // 2. Wave clear check — once all enemies in the current wave are defeated
    if (this.waveKills >= wave.killsRequired && activeEnemyCount === 0) {
      const hasNextWave = this.waveIndex + 1 < chapter.waves.length;
      if (!hasNextWave) {
        this.allWavesComplete = true;
        return {
          spawns: [],
          event: {
            type: 'boss_ready',
            banner: `${chapter.bossName} Incoming`,
            bannerTone: 'boss',
            healAmount: 0,
            isFlagWave: true,
          },
        };
      }

      this.isBreather = true;
      this.breatherTimer = wave.breatherSec ?? 2.3;
      const healAmount = wave.healOnClear ?? 0;
      const banner =
        healAmount > 0
          ? `Wave ${wave.waveNumber} Clear · +${healAmount} HP`
          : `Wave ${wave.waveNumber} Clear`;
      return {
        spawns: [],
        event: {
          type: 'wave_clear',
          banner,
          bannerTone: 'clear',
          healAmount,
          isFlagWave: false,
        },
      };
    }

    // 3. Per-wave spawn budget cap (safety-net fallback if field empties early)
    let remainingInWave = wave.killsRequired - this.waveSpawned;
    if (remainingInWave <= 0) {
      const missingWaveKills = wave.killsRequired - this.waveKills;
      if (activeEnemyCount === 0 && missingWaveKills > 0) {
        remainingInWave = missingWaveKills;
      } else {
        return { spawns: [], event: NO_EVENT };
      }
    }

    const maxAllowed = Math.max(4, wave.maxConcurrent + diff.spawnCapBonus);
    const freeSlots = maxAllowed - activeEnemyCount;
    if (freeSlots <= 0) return { spawns: [], event: NO_EVENT };

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return { spawns: [], event: NO_EVENT };

    // Use bigger opening surge squad when a PvZ-style flag / huge wave kicks off
    const activeSquadRange =
      this.isOpeningSurge && wave.surgeSquadSize ? wave.surgeSquadSize : wave.squadSize;
    this.isOpeningSurge = false;

    const [minSquad, maxSquad] = activeSquadRange;
    const rawCount = minSquad + Math.floor(Math.random() * (maxSquad - minSquad + 1));
    const count = Math.min(rawCount, freeSlots, remainingInWave);
    if (count <= 0) return { spawns: [], event: NO_EVENT };

    const instructions: WaveSpawnInstruction[] = [];
    // 65% of squads advance as a matched tactical group (V-wedge, line, or echelon),
    // unless guaranteed headline enemies are queued so they spawn right away
    const hasGuaranteed = this.guaranteedQueue.length > 0;
    const useMatchedPack = !hasGuaranteed && count >= 2 && Math.random() < 0.65;
    const packKind = useMatchedPack ? this.pickNextEnemyKind(wave) : null;
    const centerAnchor = this.pickLaneX() * 0.55;
    const formationRoll = Math.random();
    const spacingX = count >= 4 ? 128 : 152;
    const zShift = isBodyMotion ? -290 : 0;

    for (let i = 0; i < count; i++) {
      const kind = useMatchedPack && packKind ? packKind : this.pickNextEnemyKind(wave);
      if (useMatchedPack) {
        const centeredIdx = i - (count - 1) / 2;
        let laneX = centerAnchor + centeredIdx * spacingX;
        let zOffset = 1200 + zShift;

        if (formationRoll < 0.45) {
          // V-wedge / arrowhead formation
          zOffset = 1190 + zShift + Math.abs(centeredIdx) * 86;
        } else if (formationRoll < 0.78) {
          // Staggered line abreast
          zOffset = 1210 + zShift + (i % 2) * 52;
        } else {
          // Diagonal echelon flank march
          zOffset = 1190 + zShift + i * 74;
          laneX = centerAnchor + (i - (count - 1) / 2) * (spacingX * 0.92);
        }

        laneX = Math.max(-330, Math.min(330, laneX));
        instructions.push({ kind, laneX, zOffset });
      } else {
        const laneX = this.pickLaneX();
        const zOffset = 1220 + zShift + i * 75 + Math.random() * 80;
        instructions.push({ kind, laneX, zOffset });
      }
      this.waveSpawned += 1;
      this.totalSpawned += 1;
    }

    this.spawnTimer = Math.max(
      0.34,
      wave.spawnIntervalSec * diff.spawnIntervalMult * (0.85 + Math.random() * 0.3)
    );
    return { spawns: instructions, event: NO_EVENT };
  }

  private pickNextEnemyKind(wave: WaveDefinition): EnemyKind {
    // 100% deterministic: headline enemies always spawn first in the wave
    if (this.guaranteedQueue.length > 0) {
      return this.guaranteedQueue.shift()!;
    }
    const totalWeight = wave.pool.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * totalWeight;
    for (let i = 0; i < wave.pool.length; i++) {
      roll -= wave.pool[i].weight;
      if (roll <= 0) return wave.pool[i].kind;
    }
    return wave.pool[0].kind;
  }

  private pickLaneX(): number {
    let idx = Math.floor(Math.random() * this.lanePositions.length);
    if (idx === this.lastLaneIndex) {
      idx =
        (idx + 1 + Math.floor(Math.random() * (this.lanePositions.length - 1))) %
        this.lanePositions.length;
    }
    this.lastLaneIndex = idx;
    return this.lanePositions[idx] + (Math.random() - 0.5) * 44;
  }
}
