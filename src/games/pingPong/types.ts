export interface Vector3D {
  x: number; // Left (-) to Right (+) in world units
  y: number; // Table surface level is 0, height/altitude is +y
  z: number; // 0 = Player end, +Z = going into the screen towards opponent
}

export interface Velocity3D {
  vx: number;
  vy: number;
  vz: number;
}

export interface BallState {
  x: number;
  y: number; // Simulated height above table/ground plane
  z: number; // Depth into screen
  vx: number;
  vy: number;
  vz: number;
  spinX: number; // Topspin / Backspin
  spinY: number; // Sidespin
  radius: number;
}

export interface PaddleState {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depthThickness: number;
  tiltAngle: number;
  actionCooldown?: number;
  targetInterceptX?: number;
  targetInterceptY?: number;
  predictFrameCounter?: number;
}

export interface EngineConfig {
  focalLength: number; // Camera focal length f
  cameraHeight: number; // Camera height above table
  vanishingPointY: number; // Vanishing point Y on screen (0 to 1 ratio)
  gravity: number; // Downward gravity acceleration
  restitution: number; // Ball bounce restitution coefficient (0.8 = 80% energy retained)
  tableLength: number; // World Z length of table/court
  tableWidth: number; // World X width of table/court
  ballSpeedFactor: number;
  spinInfluence: number;
  // Game Camera options
  cameraXOffset?: number; // Manual left/right panning
  cameraRoll?: number; // Sideways roll in degrees
  cameraAutoTrack?: number; // Ball-tracking strength (0 to 1.0)
  gameSpeed?: number; // Slow-mo speed factor (e.g. 0.25 to 2.0)
  // Table & Object debug multipliers
  tableZOffset?: number; // Table push depth offset
  netHeight?: number; // Base net height
  netHeightMultiplier?: number; // Scale net height
  ballSizeMultiplier?: number; // Scale ball radius
  paddleSizeMultiplier?: number; // Scale paddle width/height
}

export interface LightingConfig {
  azimuth: number; // Light angle in degrees
  elevation: number; // Light angle above horizon in degrees
  ambientIntensity: number;
  diffuseIntensity: number;
  specularPower: number;
  rimIntensity: number;
}

export interface RenderToggles {
  enablePerspective: boolean;
  enableFakeShadow: boolean;
  enableNormalLighting: boolean;
  enableWireframeFrustum: boolean;
  enableMotionTrails: boolean;
  enableDebugVectors: boolean;
  gameTheme: 'arcade-court' | 'cyber-racer';
}

export interface TelemetryMetrics {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  trianglesDrawn: number;
  bandwidthSavedPercent: number;
  fillRateEstimate: string;
}

export type AppTab = 
  | 'interactive-engine'
  | 'visual-pipeline'
  | 'mathematical-model'
  | 'code-implementation';

export type CourtZone = 'left' | 'mid' | 'right';
