import { EngineConfig, LightingConfig, RenderToggles } from './types';

export const INITIAL_ENGINE_CONFIG: EngineConfig = {
  focalLength: 480,
  cameraHeight: 185,
  vanishingPointY: 0.50,
  gravity: 980,
  restitution: 0.82,
  tableLength: 1200,
  tableWidth: 770,
  ballSpeedFactor: 1.0,
  spinInfluence: 1.2,
  cameraXOffset: 0,
  cameraRoll: 0,
  cameraAutoTrack: 0,
  gameSpeed: 1.0,
  tableZOffset: 260,
  netHeightMultiplier: 0.7,
  ballSizeMultiplier: 0.75,
  paddleSizeMultiplier: 1.15,
};

export const INITIAL_LIGHTING_CONFIG: LightingConfig = {
  azimuth: 45,
  elevation: 55,
  ambientIntensity: 0.35,
  diffuseIntensity: 0.75,
  specularPower: 28,
  rimIntensity: 0.45,
};

export const INITIAL_RENDER_TOGGLES: RenderToggles = {
  enablePerspective: true,
  enableFakeShadow: true,
  enableNormalLighting: true,
  enableWireframeFrustum: false,
  enableMotionTrails: true,
  enableDebugVectors: false,
  gameTheme: 'arcade-court',
};

export const PING_PONG_ARENA_BG_DIMENSIONS = {
  width: 960,
  height: 540,
};
