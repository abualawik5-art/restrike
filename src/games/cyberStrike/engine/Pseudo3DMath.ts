import { ArenaBackdropKey } from '../types';

/**
 * Zero-Allocation 2.5D Pinhole Perspective Projection
 * Converts world coordinates (X, Y, Z) to screen pixels without 4x4 matrices.
 * - X: lateral axis (-680 to +680)
 * - Y: altitude above arena stone floor (0 = ground plane)
 * - Z: depth into the screen (HERO_WORLD_Z = operative foreground, 1380 = far horizon)
 *
 * Normalized to a 720p reference height so floor placement and sprite scale
 * remain consistent across all aspect ratios and high-DPR displays.
 */

export const HERO_WORLD_Z = -35;

export interface ArenaProjectionConfig {
  focalLength: number;
  cameraHeight: number;
  cameraZ: number;
  vanishingPointYRatio: number;
}

export const ARENA_PROJECTION: ArenaProjectionConfig = {
  focalLength: 450,
  cameraHeight: 495,
  cameraZ: -290,
  vanishingPointYRatio: 0.35,
};

/**
 * Calibrated horizon and camera height per chapter backdrop so z=1340 lands on the
 * actual painted floor far edge and z=-35 stays consistent at the hero's feet.
 */
export const ARENA_PROJECTION_BY_CHAPTER: Record<
  ArenaBackdropKey,
  { vanishingPointYRatio: number; cameraHeight: number }
> = {
  // Ch01 Basalt Bastion: elevated courtyard, far portal edge at y ≈ 0.50
  ch1: { vanishingPointYRatio: 0.35, cameraHeight: 495 },
  // Ch02 Spectral Vault: walkway far lip at y ≈ 0.555 -> ground span 0.585..0.828
  ch2: { vanishingPointYRatio: 0.46, cameraHeight: 415 },
  // Ch03 Thermal Citadel: molten bridge far lip at y ≈ 0.57 -> ground span 0.594..0.817
  ch3: { vanishingPointYRatio: 0.48, cameraHeight: 380 },
  // Ch04 Verdant Relay: greenhouse bridge far lip at y ≈ 0.56 -> ground span 0.587..0.816
  ch4: { vanishingPointYRatio: 0.47, cameraHeight: 390 },
  // Ch05 Zenith Core: orbital deck far edge at y ≈ 0.605 -> ground span 0.615..0.820
  ch5: { vanishingPointYRatio: 0.51, cameraHeight: 350 },
  // Ch06 Abyssal Trench: underwater steel causeway far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch6: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch07 Glacial Spire: frosted ice causeway far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch7: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch08 Solar Mirage: sandstone causeway far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch8: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch09 Crimson Shrine: moonlit torii causeway far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch9: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch10 Clockwork Foundry: brass gear cathedral bridge far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch10: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch11 Storm Citadel: sky-fortress bridge far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch11: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch12 Nebula Sanctum: celestial observatory bridge far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch12: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch13 Mycelial Hollow: fungal cavern bridge far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch13: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch14 Radiant Basilica: sunlit alabaster cathedral deck far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch14: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch15 Phantom Harbor: moonlit slate harbor pier far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch15: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch16 Amethyst Geode: slate-obsidian crystal causeway far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch16: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch17 Jade Terraces: celadon-jade dawn mountain bridge far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch17: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch18 Ivory Observatory: alabaster marble & antique brass astronomical bridge far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch18: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch19 Cinnabar Gorge: vermilion sandstone & copper canyon viaduct far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch19: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch20 Eclipse Throne: midnight-obsidian & champagne-gold solar eclipse causeway far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch20: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
  // Ch21 Coral Sanctum: sunlit ivory shellstone & coral-reef nautilus causeway far lip at y ≈ 0.56 -> ground span 0.585..0.825
  ch21: { vanishingPointYRatio: 0.47, cameraHeight: 392 },
};

export function setActiveArenaProjection(arenaKey: ArenaBackdropKey, isBodyMotion = false) {
  const cfg = ARENA_PROJECTION_BY_CHAPTER[arenaKey] ?? ARENA_PROJECTION_BY_CHAPTER.ch1;
  ARENA_PROJECTION.vanishingPointYRatio = cfg.vanishingPointYRatio;
  ARENA_PROJECTION.cameraHeight = cfg.cameraHeight;
  ARENA_PROJECTION.focalLength = isBodyMotion ? 505 : 450;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  hScale: number;
  visible: boolean;
}

export function projectToScreen(
  worldX: number,
  worldY: number,
  worldZ: number,
  canvasWidth: number,
  canvasHeight: number,
  out?: ProjectedPoint
): ProjectedPoint {
  const relZ = worldZ - ARENA_PROJECTION.cameraZ;
  const hScale = canvasHeight / 720;

  if (relZ <= 12) {
    if (out) {
      out.x = 0;
      out.y = 0;
      out.scale = 0;
      out.hScale = hScale;
      out.visible = false;
      return out;
    }
    return { x: 0, y: 0, scale: 0, hScale, visible: false };
  }

  const perspective = ARENA_PROJECTION.focalLength / (ARENA_PROJECTION.focalLength + relZ);
  const vanishingY = canvasHeight * ARENA_PROJECTION.vanishingPointYRatio;
  const screenX = canvasWidth * 0.5 + worldX * perspective * hScale;
  const screenY = vanishingY + (ARENA_PROJECTION.cameraHeight - worldY) * perspective * hScale;
  const renderScale = perspective * hScale;

  if (out) {
    out.x = screenX;
    out.y = screenY;
    out.scale = renderScale;
    out.hScale = hScale;
    out.visible = true;
    return out;
  }
  return { x: screenX, y: screenY, scale: renderScale, hScale, visible: true };
}
