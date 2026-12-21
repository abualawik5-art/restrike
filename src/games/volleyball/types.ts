export type HitTimingQuality = 'PERFECT' | 'GOOD' | 'EARLY' | 'LATE' | 'MISS' | 'NONE';
export type HitQuality = HitTimingQuality;

export type VolleyballAction = 
  | 'SERVE'
  | 'RECEIVE'
  | 'SET'
  | 'SPIKE'
  | 'BLOCK'
  | 'FREE_BALL'
  | 'DIVE_SAVE';

export type ActionType = VolleyballAction;
export type GameState = 'SERVE_WAIT' | 'IN_PLAY' | 'POINT_SCORED' | 'POINT_OVER' | 'GAME_OVER';

export interface Vector3D {
  x: number; // Left (-) to Right (+) in world units
  y: number; // Ground level is 0, height/altitude is +Y
  z: number; // Depth along court (0 to 1600)
}

export type Vector3 = Vector3D;

export interface Velocity3D {
  vx: number;
  vy: number;
  vz: number;
}

export interface VolleyballState {
  x: number;
  y: number; // Height above court floor (0 = floor)
  z: number; // Depth along court
  vx: number;
  vy: number;
  vz: number;
  spinX: number; // Topspin / Backspin
  spinY: number; // Float / Sidespin
  radius: number;
  lastHitBy: 'PLAYER' | 'TEAMMATE' | 'OPPONENT_1' | 'OPPONENT_2' | 'NONE';
  teamTouchCount: number; // 0, 1, 2, 3
  currentPhase: 'WAITING_SERVE' | 'IN_PLAY' | 'POINT_OVER';
  rotation: number;
  rotationAngle?: number;
}

export interface BallState extends VolleyballState {
  lastHitter?: 'PLAYER' | 'AI' | 'NONE';
  touches?: number;
}

export interface VolleyballPlayer {
  id: 'player' | 'teammate' | 'opp_front' | 'opp_back';
  name: string;
  isPlayerControlled: boolean;
  team: 'TEAM_A' | 'TEAM_B';
  role: 'spiker' | 'setter' | 'libero' | 'blocker';
  x: number;
  y: number; // Jump height (0 = ground)
  z: number;
  vx: number;
  vy: number;
  targetX: number;
  targetZ: number;
  isJumping: boolean;
  state: 'idle' | 'running' | 'prep_receive' | 'prep_set' | 'prep_spike' | 'spiking' | 'blocking' | 'diving';
  actionCooldown: number;
  color: string;
  jerseyNumber: number;
  actionState?: 'IDLE' | 'BUMP' | 'SET' | 'SPIKE' | 'BLOCK' | 'DIVE';
  actionTimer?: number;
  score?: number;
  setsWon?: number;
  stamina?: number;
}

export type PlayerState = VolleyballPlayer;

export interface VolleyballEngineConfig {
  focalLength: number;
  cameraHeight: number;
  cameraDistanceZ: number;
  vanishingPointY: number;
  gravity: number;
  restitution: number;
  courtLength: number;
  courtWidth: number;
  netHeight: number;
  netMeshHeight?: number;
  ballSpeedFactor: number;
  spinInfluence: number;
  cameraXOffset?: number;
  cameraRoll?: number;
  courtTheme: 'indoor-arena' | 'beach-sand' | 'cyber-stadium';
}

export type VolleyballConfig = VolleyballEngineConfig;

export interface VolleyballLightingConfig {
  azimuth: number;
  elevation: number;
  ambientIntensity: number;
  diffuseIntensity: number;
  specularPower: number;
  rimIntensity: number;
}

export type LightingConfig = VolleyballLightingConfig;

export interface TimingFeedback {
  quality: HitTimingQuality | number;
  actionText?: string;
  text?: string | HitTimingQuality;
  scoreBonus?: number;
  timestamp?: number;
  timeRemaining?: number;
  x?: number;
  y?: number;
  scale?: number;
}

export interface VolleyballTelemetry {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  trianglesDrawn: number;
  bandwidthSavedPercent: number;
  fillRateEstimate: string;
  rallyLength: number;
  cpuUsagePct?: number;
  particleCount?: number;
}

export type TelemetryMetrics = VolleyballTelemetry;
export type PerformanceMetrics = VolleyballTelemetry;

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  active: boolean;
}

export type VolleyballTab =
  | 'interactive-engine'
  | 'interactive-game'
  | 'visual-pipeline'
  | 'mathematical-model'
  | 'code-implementation';

export type VolleyballAppTab = VolleyballTab;
export type GameTab = 'sandbox' | 'math' | 'pipeline' | 'code' | 'optimization';
