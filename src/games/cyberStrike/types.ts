export type CyberStrikeControlMode = 'camera-motion' | 'mouse-touch';

export type CyberStrikePhase =
  | 'HUB'
  | 'CALIBRATING'
  | 'PLAYING'
  | 'BOSS_INTRO'
  | 'BOSS_FIGHT'
  | 'VICTORY'
  | 'DEFEAT';

export type DifficultyId = 'recruit' | 'operative' | 'nightmare';

export type ArenaBackdropKey = 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6' | 'ch7' | 'ch8' | 'ch9' | 'ch10' | 'ch11' | 'ch12' | 'ch13' | 'ch14' | 'ch15' | 'ch16' | 'ch17' | 'ch18' | 'ch19' | 'ch20' | 'ch21';

export type EnemyRole = 'swarm' | 'runner' | 'flanker' | 'ranged' | 'tank' | 'disruptor' | 'boss';

export type EnemyMovementPattern =
  | 'weave'
  | 'sprint'
  | 'dash'
  | 'hover'
  | 'march'
  | 'stop-fire'
  | 'split'
  | 'charge'
  | 'support';

// 30 completely unique enemies & bosses (5 regular + 1 boss per chapter × 5 chapters)
export type EnemyKind =
  // Chapter 01 — Basalt Bastion
  | 'drone'
  | 'scrap_hound'
  | 'rail_turret'
  | 'golem'
  | 'siege_sapper'
  | 'iron_juggernaut'
  // Chapter 02 — Spectral Vault
  | 'stalker'
  | 'phase_mite'
  | 'wraith'
  | 'prism_warden'
  | 'echo_phantom'
  | 'archon'
  // Chapter 03 — Thermal Citadel
  | 'wasp'
  | 'ash_beetle'
  | 'magma_spitter'
  | 'strider'
  | 'flare_lancer'
  | 'wyrm'
  // Chapter 04 — Verdant Relay
  | 'locust_skiff'
  | 'briar_runner'
  | 'thorn_sniper'
  | 'moss_colossus'
  | 'pollen_carrier'
  | 'overgrowth_sovereign'
  // Chapter 05 — Zenith Core
  | 'vector_blade'
  | 'nanite_swarm'
  | 'aegis_sentinel'
  | 'ion_marksman'
  | 'pulse_valkyrie'
  | 'omega_sovereign'
  // Chapter 06 — Abyssal Trench (3 new + 2 reused from Ch02 & Ch05)
  | 'riptide_manta'
  | 'abyssal_siren'
  | 'depth_crusher'
  | 'leviathan_core'
  // Chapter 07 — Glacial Spire (3 new + 2 reused from Ch01 & Ch03)
  | 'frost_shrike'
  | 'glacier_arbiter'
  | 'tundra_ram'
  | 'borealis_titan'
  // Chapter 08 — Solar Mirage (3 new + 2 reused from Ch04 & Ch02)
  | 'dune_scarab'
  | 'mirage_oracle'
  | 'sandstone_colossus'
  | 'helios_pharaoh'
  // Chapter 09 — Crimson Shrine (3 new + 2 reused from Ch05 & Ch04)
  | 'petal_wisp'
  | 'tengu_gunner'
  | 'oni_warden'
  | 'shogun_ronin'
  // Chapter 10 — Clockwork Foundry (3 new + 2 reused from Ch01 & Ch05)
  | 'cog_wasp'
  | 'rivet_gunner'
  | 'boiler_golem'
  | 'chronos_architect'
  // Chapter 11 — Storm Citadel (3 new + 2 reused from Ch02 & Ch05)
  | 'volt_moth'
  | 'arc_lancer'
  | 'thunder_brute'
  | 'tempest_sovereign'
  // Chapter 12 — Nebula Sanctum (3 new + 2 reused from Ch02 & Ch04)
  | 'star_falcon'
  | 'orrery_mage'
  | 'eclipse_knight'
  | 'eclipse_monarch'
  // Chapter 13 — Mycelial Hollow (3 new + 2 reused from Ch03 & Ch01)
  | 'spore_drifter'
  | 'cap_shaman'
  | 'lichen_brute'
  | 'mycelial_warden'
  // Chapter 14 — Radiant Basilica (3 new + 2 reused from Ch05 & Ch02)
  | 'seraph_bell'
  | 'choir_arbiter'
  | 'sun_templar'
  | 'dawn_seraphim'
  // Chapter 15 — Phantom Harbor (3 new + 2 reused from Ch01 & Ch03)
  | 'lantern_gull'
  | 'corsair_gunner'
  | 'anchor_brute'
  | 'dread_admiral'
  // Chapter 16 — Amethyst Geode (3 new + 2 reused from Ch03 & Ch01)
  | 'prism_bat'
  | 'quartz_arbalest'
  | 'geode_juggernaut'
  | 'crystal_sovereign'
  // Chapter 17 — Jade Terraces (3 new + 2 reused from Ch04)
  | 'jade_crane'
  | 'bamboo_marksman'
  | 'terracotta_warden'
  | 'jade_emperor'
  // Chapter 18 — Ivory Observatory (3 new + 2 reused from Ch05 & Ch03)
  | 'brass_owl'
  | 'sextant_sage'
  | 'meridian_titan'
  | 'astrolabe_monarch'
  // Chapter 19 — Cinnabar Gorge (3 new + 2 reused from Ch01 & Ch03)
  | 'canyon_condor'
  | 'mesa_archer'
  | 'canyon_golem'
  | 'canyon_sovereign'
  // Chapter 20 — Eclipse Throne (3 new + 2 reused from Ch05 & Ch02)
  | 'eclipse_wisp'
  | 'umbra_duelist'
  | 'corona_bastion'
  | 'eclipse_archon'
  // Chapter 21 — Coral Sanctum (3 new + 2 reused from Ch03 & Ch01)
  | 'reef_nautilus'
  | 'coral_harpooner'
  | 'shell_colossus'
  | 'coral_empress';

// Unique weapons (3 tactical + 1 superpower per chapter)
export type SpellKind =
  // Ch1
  | 'pulse'
  | 'mortar'
  | 'boulder'
  | 'thunderstorm'
  // Ch2
  | 'prism'
  | 'vortex'
  | 'blink'
  | 'whirlwind'
  // Ch3
  | 'cryo'
  | 'helios'
  | 'starfall'
  | 'meteor_impact'
  // Ch4
  | 'arc_whip'
  | 'spore_bomb'
  | 'rail_piercer'
  | 'rift_drop'
  // Ch5
  | 'nova_scatter'
  | 'chrono_field'
  | 'hyper_cannon'
  | 'orbital_cataclysm'
  // Ch6
  | 'harpoon_bolt'
  | 'depth_charge'
  | 'tidal_lance'
  | 'maelstrom_surge'
  // Ch7
  | 'shard_burst'
  | 'frost_mine'
  | 'aurora_beam'
  | 'glacier_fall'
  // Ch8
  | 'sun_dart'
  | 'sand_bomb'
  | 'scarab_ray'
  | 'supernova_sun'
  // Ch9
  | 'kunai_volley'
  | 'lantern_bomb'
  | 'katana_arc'
  | 'sakura_tempest'
  // Ch10
  | 'cog_shuriken'
  | 'steam_mortar'
  | 'tesla_rail'
  | 'chronos_overdrive'
  // Ch11
  | 'spark_lance'
  | 'storm_orb'
  | 'tempest_ray'
  | 'eye_of_storm'
  // Ch12
  | 'star_lance'
  | 'nebula_bomb'
  | 'eclipse_beam'
  | 'astral_cataclysm'
  // Ch13
  | 'spore_dart'
  | 'amber_pod'
  | 'briar_beam'
  | 'mycelium_bloom'
  // Ch14
  | 'halo_dart'
  | 'censer_orb'
  | 'choir_beam'
  | 'radiant_judgment'
  // Ch15
  | 'ghost_bolt'
  | 'sea_mine'
  | 'keel_beam'
  | 'phantom_broadside'
  // Ch16
  | 'shard_bolt'
  | 'geode_bomb'
  | 'prism_lance'
  | 'cathedral_nova'
  // Ch17
  | 'jade_dart'
  | 'gourd_bomb'
  | 'bamboo_ray'
  | 'jade_monsoon'
  // Ch18
  | 'comet_quill'
  | 'orrery_bomb'
  | 'meridian_ray'
  | 'solstice_ring'
  // Ch19
  | 'flint_dart'
  | 'canyon_bomb'
  | 'mesa_ray'
  | 'gorge_tempest'
  // Ch20
  | 'corona_needle'
  | 'umbra_sphere'
  | 'corona_ray'
  | 'totality_super'
  // Ch21
  | 'pearl_dart'
  | 'coral_bomb'
  | 'reef_ray'
  | 'lagoon_surge';

export type PoseActionType = 'punch' | 'squat' | 'kick' | 'jumping-jack' | 'side-squat';

export interface AbilitySlotConfig {
  spell: SpellKind;
  name: string;
  poseLabel: string;
  poseAction: PoseActionType;
  hotkey: string;
  cooldown: number;
  accentHex: string;
  summary: string;
  isSuper?: boolean;
}

export interface ChapterWeaponSpec {
  slot: AbilitySlotConfig;
  damage: number;
  splashRadius: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  subtitle: string;
  hpMult: number;
  damageMult: number;
  speedMult: number;
  spawnCapBonus: number;
  spawnIntervalMult: number;
  telegraphBonusSec: number;
  scoreMult: number;
  accentHex: string;
}

export interface EnemyArchetype {
  kind: EnemyKind;
  name: string;
  role: EnemyRole;
  roleLabel: string;
  behaviorSummary: string;
  pattern: EnemyMovementPattern;
  hp: number;
  speedZ: number;
  baseY: number;
  radius: number;
  worldHeight: number;
  damage: number;
  attackRangeZ: number;
  attackInterval: number;
  scoreValue: number;
  accentColor: string;
  primaryColor: string;
  secondaryColor: string;
  isBoss?: boolean;
  bossTelegraphKind?: 'slam' | 'lance' | 'breath' | 'roots' | 'orbital' | 'tidal' | 'glacial' | 'solar' | 'blossom' | 'clockwork' | 'storm' | 'eclipse' | 'mycelial' | 'radiant' | 'spectral' | 'crystal' | 'jade' | 'astrolabe' | 'canyon' | 'totality' | 'coral';
  bossTelegraphTitle?: string;
}

export interface WaveDefinition {
  waveNumber: number;
  title: string;
  killsRequired: number;
  maxConcurrent: number;
  spawnIntervalSec: number;
  squadSize: [number, number];
  surgeSquadSize?: [number, number];
  isFlagWave?: boolean;
  bannerTitle?: string;
  healOnClear?: number;
  breatherSec?: number;
  pool: { kind: EnemyKind; weight: number }[];
  guaranteedKinds?: EnemyKind[];
}

export interface WaveMilestone {
  pct: number;
  isFlagWave: boolean;
  waveNumber: number;
}

export type WaveBannerTone = 'normal' | 'clear' | 'warning' | 'boss';

export interface ChapterAtmosphere {
  accentHex: string;
  skyTint: string;
  fogColor: string;
  runeColor: string;
  gridColor: string;
  surfaceTint: string;
}

export interface ChapterConfig {
  id: number;
  roman: string;
  title: string;
  biome: string;
  arenaKey: ArenaBackdropKey;
  bossKind: EnemyKind;
  bossName: string;
  enemyKinds: [EnemyKind, EnemyKind, EnemyKind, EnemyKind, EnemyKind];
  weapons: [ChapterWeaponSpec, ChapterWeaponSpec, ChapterWeaponSpec, ChapterWeaponSpec];
  atmosphere: ChapterAtmosphere;
  waves: WaveDefinition[];
  totalKillsToBoss: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  role: EnemyRole;
  pattern: EnemyMovementPattern;
  x: number;
  y: number;
  z: number;
  baseY: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  radius: number;
  worldHeight: number;
  damage: number;
  attackRangeZ: number;
  attackInterval: number;
  attackTimer: number;
  attackAnimTimer?: number;
  attackAnimDuration?: number;
  attackWindup?: number;
  hitFlashTimer: number;
  freezeTimer: number;
  frostStacks: number;
  burnTimer: number;
  burnTickTimer: number;
  poisonTimer: number;
  poisonTickTimer: number;
  slowTimer: number;
  shieldHp: number;
  isClone?: boolean;
  didSplit?: boolean;
  enraged?: boolean;
  chargeState?: 'idle' | 'lock' | 'dash';
  chargeTimer?: number;
  bobPhase: number;
  walkPhase: number;
  lastStepSign: number;
  isAdvancing: boolean;
  knockbackVz: number;
  dashTimer?: number;
  accentColor: string;
  isBoss?: boolean;
  bossName?: string;
  bossAuraColor?: string;
  scaleMultiplier?: number;
  bossState?: 'hover' | 'telegraph' | 'attack' | 'recover';
  bossTimer?: number;
  bossStepBudgetZ?: number;
  bossVolleyRemaining?: number;
  bossTargetX?: number;
  telegraphSide?: 'left' | 'right';
  bossTelegraphKind?: 'slam' | 'lance' | 'breath' | 'roots' | 'orbital' | 'tidal' | 'glacial' | 'solar' | 'blossom' | 'clockwork' | 'storm' | 'eclipse' | 'mycelial' | 'radiant' | 'spectral' | 'crystal' | 'jade' | 'astrolabe' | 'canyon' | 'totality' | 'coral';
  bossDidSummon?: boolean;
  bossCycleCount?: number;
}

export interface ProjectileEntity {
  id: number;
  kind: SpellKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  splashRadius: number;
  targetId: number | null;
  life: number;
  maxLife: number;
  rotation: number;
  homing?: boolean;
  piercing?: boolean;
  hitIds?: Set<number>;
}

export interface EnemyProjectileEntity {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  color: string;
  radius: number;
  life: number;
  maxLife: number;
  isBossShot?: boolean;
  bossKind?: EnemyKind;
  targetX?: number;
}

export interface VfxRing {
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface VfxBeam {
  x: number;
  y: number;
  zStart: number;
  zEnd: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface VfxChainBolt {
  points: { x: number; y: number; z: number }[];
  color: string;
  life: number;
  maxLife: number;
}

export interface GroundField {
  kind:
    | 'vortex'
    | 'spore'
    | 'chrono'
    | 'whirlwind'
    | 'rift'
    | 'magma_crater'
    | 'maelstrom'
    | 'glacier_storm'
    | 'solar_nova'
    | 'sakura_storm'
    | 'chronos_vortex'
    | 'maelstrom_eye'
    | 'nebula_rift'
    | 'spore_bloom'
    | 'dawn_sanctum'
    | 'phantom_tide'
    | 'prism_bloom'
    | 'jade_spiral'
    | 'astrolabe_field'
    | 'canyon_vortex'
    | 'eclipse_well'
    | 'coral_gyre';
  x: number;
  z: number;
  radius: number;
  damagePerTick: number;
  tickTimer: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface VfxParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface DamageNumber {
  x: number;
  y: number;
  z: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface OperativeSuperCast {
  spell: SpellKind;
  aimX: number;
  elapsed: number;
  duration: number;
  accentColor: string;
  fired: boolean;
}

export interface OperativeAttackAnim {
  spell: SpellKind;
  elapsed: number;
  duration: number;
  accentColor: string;
  aimDir: number;
}

export interface OperativeState {
  hp: number;
  maxHp: number;
  x: number;
  targetX: number;
  dodgeTimer: number;
  recoilTimer: number;
  lastSpell: SpellKind;
  runePulse: number;
  hurtFlash: number;
  hurtDir?: number;
  superCast?: OperativeSuperCast;
  attackAnim?: OperativeAttackAnim;
  floorVibeTimer?: number;
  floorVibeColor?: string;
}

export interface ActiveBossHUD {
  name: string;
  hp: number;
  maxHp: number;
  color: string;
}

export interface CyberStrikeHUDState {
  phase: CyberStrikePhase;
  chapterIndex: number;
  difficulty: DifficultyId;
  waveIndex: number;
  waveTitle: string;
  totalWaves: number;
  killsTotal: number;
  killsGoal: number;
  waveKills: number;
  waveKillsGoal: number;
  waveBannerText: string | null;
  waveBannerTone?: WaveBannerTone;
  waveMilestones: WaveMilestone[];
  missionTimeSec: number;
  hp: number;
  maxHp: number;
  score: number;
  combo: number;
  maxCombo: number;
  damageTaken: number;
  cooldowns: Partial<Record<SpellKind, number>>;
  activeFlashSpell: SpellKind | null;
  activeBoss: ActiveBossHUD | null;
  bossWarning: {
    active: boolean;
    title: string;
    subtitle: string;
    side: 'left' | 'right';
    targetX?: number;
    laneHalfWidth?: number;
    accentColor: string;
    progress: number;
  } | null;
  starsEarned: number;
  poseStatusText: string;
  superHoldProgress?: number;
  superReady?: boolean;
}

export interface ChapterProgressRecord {
  unlockedChapterIndex: number;
  starsByChapter: Record<number, number>;
  starsByChapterAndDiff: Record<string, number>;
  bestScore: number;
  bestTimeByChapter: Record<number, number>;
}
