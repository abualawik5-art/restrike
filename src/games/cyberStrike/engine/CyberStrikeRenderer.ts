import {
  ArenaBackdropKey,
  ChapterAtmosphere,
  DamageNumber,
  EnemyEntity,
  EnemyProjectileEntity,
  GroundField,
  OperativeState,
  ProjectileEntity,
  VfxBeam,
  VfxChainBolt,
  VfxParticle,
  VfxRing,
} from '../types';
import {
  ARENA_PROJECTION,
  HERO_WORLD_Z,
  ProjectedPoint,
  projectToScreen,
  setActiveArenaProjection,
} from './Pseudo3DMath';
import { CyberStrikeAssetPack, ProcessedSprite } from './SpriteAtlasProcessor';

const scratchProj: ProjectedPoint = { x: 0, y: 0, scale: 0, hScale: 1, visible: false };
const scratchShadowProj: ProjectedPoint = { x: 0, y: 0, scale: 0, hScale: 1, visible: false };

export interface RenderFrameInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  timeSec: number;
  assets: CyberStrikeAssetPack;
  arenaKey: ArenaBackdropKey;
  atmosphere: ChapterAtmosphere;
  operative: OperativeState;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  enemyProjectiles: EnemyProjectileEntity[];
  rings: VfxRing[];
  fields: GroundField[];
  beams: VfxBeam[];
  bolts: VfxChainBolt[];
  particles: VfxParticle[];
  damageNumbers: DamageNumber[];
  bossTelegraph: {
    active: boolean;
    side: 'left' | 'right';
    targetX?: number;
    laneHalfWidth?: number;
    progress: number;
    accentColor: string;
  } | null;
  screenShake: number;
  hideOperative?: boolean;
  bodyMotionView?: boolean;
}

export function renderCyberStrikeFrame(input: RenderFrameInput) {
  const {
    ctx,
    width,
    height,
    timeSec,
    assets,
    arenaKey,
    atmosphere,
    operative,
    enemies,
    projectiles,
    enemyProjectiles,
    rings,
    fields,
    beams,
    bolts,
    particles,
    damageNumbers,
    bossTelegraph,
    screenShake,
    hideOperative,
    bodyMotionView,
  } = input;

  ctx.save();

  if (screenShake > 0.1) {
    const sx = (Math.random() - 0.5) * screenShake;
    const sy = (Math.random() - 0.5) * screenShake;
    ctx.translate(sx, sy);
  }

  // Calibrate 2.5D ground horizon & focal zoom for Body Motion mode
  setActiveArenaProjection(arenaKey, Boolean(bodyMotionView));

  // 1. Chapter Arena Backdrop & Horizon Fog
  const backdrop = assets.arenas[arenaKey] ?? assets.arenas.ch1;
  drawBackdropAndFog(ctx, width, height, backdrop, atmosphere);

  // 2. Perspective Floor Lanes & Operative Defense Ring
  drawPerspectiveFloorGrid(ctx, width, height, atmosphere.gridColor, timeSec, operative);
  drawOperativeDefensePad(ctx, width, height, timeSec, operative, atmosphere.runeColor);

  // 3. Persistent Ground Fields (Gravity Vortex, Spore Cloud, Chrono Dome)
  drawGroundFields(ctx, width, height, timeSec, fields);

  // 4. Boss Telegraph Danger Corridor
  if (bossTelegraph && bossTelegraph.active) {
    drawBossTelegraphLane(
      ctx,
      width,
      height,
      bossTelegraph.side,
      bossTelegraph.progress,
      bossTelegraph.accentColor,
      timeSec,
      bossTelegraph.targetX,
      bossTelegraph.laneHalfWidth
    );
  }

  // 5. Decoupled Ground Shadows
  if (hideOperative) {
    drawGroundShadows(ctx, width, height, { ...operative, x: -9999 }, enemies, projectiles);
  } else {
    drawGroundShadows(ctx, width, height, operative, enemies, projectiles);
  }

  // 6. Ground Impact Shockwave Rings & Body-Motion Enemy Floor Beacons
  drawGroundRings(ctx, width, height, rings);
  if (bodyMotionView) {
    drawBodyMotionEnemyBeacons(ctx, width, height, timeSec, enemies);
  }

  // 7. Piercing Lane Beams (Helios, Hyper Cannon, Rail Piercer)
  drawBeams(ctx, width, height, beams);

  // 8. Z-Sorted Entities (Enemies + Projectiles + Enemy Shots + Hero)
  type RenderEntry =
    | { kind: 'enemy'; z: number; enemy: EnemyEntity }
    | { kind: 'proj'; z: number; proj: ProjectileEntity }
    | { kind: 'eproj'; z: number; eproj: EnemyProjectileEntity }
    | { kind: 'hero'; z: number };

  const drawList: RenderEntry[] = [];
  for (let i = 0; i < enemies.length; i++) {
    drawList.push({ kind: 'enemy', z: enemies[i].z, enemy: enemies[i] });
  }
  for (let i = 0; i < projectiles.length; i++) {
    drawList.push({ kind: 'proj', z: projectiles[i].z, proj: projectiles[i] });
  }
  for (let i = 0; i < enemyProjectiles.length; i++) {
    drawList.push({ kind: 'eproj', z: enemyProjectiles[i].z, eproj: enemyProjectiles[i] });
  }
  if (!hideOperative) {
    drawList.push({ kind: 'hero', z: HERO_WORLD_Z });
  }

  drawList.sort((a, b) => b.z - a.z);

  for (let i = 0; i < drawList.length; i++) {
    const item = drawList[i];
    if (item.kind === 'enemy') {
      const sp = assets.enemies[item.enemy.kind];
      if (!sp) continue;
      drawEnemySprite(
        ctx,
        width,
        height,
        timeSec,
        sp,
        item.enemy,
        Boolean(bodyMotionView)
      );
    } else if (item.kind === 'proj') {
      drawProjectile(ctx, width, height, timeSec, item.proj);
    } else if (item.kind === 'eproj') {
      drawEnemyProjectile(ctx, width, height, item.eproj);
    } else if (assets.hero) {
      drawOperative(ctx, width, height, timeSec, assets.hero, operative, atmosphere.accentHex);
    }
  }

  // 9. Chain Lightning Bolts (Arc Whip)
  drawChainBolts(ctx, width, height, bolts);

  // 10. Additive Energy Particles
  drawAdditiveParticles(ctx, width, height, particles);

  // 11. Floating Damage Numbers
  drawDamageNumbers(ctx, width, height, damageNumbers);

  // 12. Operative Hurt Vignette Flash
  if (operative.hurtFlash > 0.01) {
    ctx.fillStyle = `rgba(244, 63, 94, ${operative.hurtFlash * 0.34})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

function drawBackdropAndFog(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  backdrop: HTMLImageElement | undefined,
  atmosphere: ChapterAtmosphere
) {
  if (!backdrop) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0b0f17');
    grad.addColorStop(0.55, atmosphere.surfaceTint || '#0f172a');
    grad.addColorStop(1, '#070a10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = atmosphere.skyTint;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const imgW = backdrop.naturalWidth || 1600;
  const imgH = backdrop.naturalHeight || 900;
  const imgAspect = imgW / imgH;
  const canvasAspect = w / h;

  let drawW = w;
  let drawH = h;
  let dx = 0;
  let dy = 0;

  if (canvasAspect > imgAspect) {
    drawH = w / imgAspect;
    dy = (h - drawH) * 0.42;
  } else {
    drawW = h * imgAspect;
    dx = (w - drawW) * 0.5;
  }

  ctx.drawImage(backdrop, dx, dy, drawW, drawH);

  ctx.fillStyle = atmosphere.skyTint;
  ctx.fillRect(0, 0, w, h);

  const horizonY = h * ARENA_PROJECTION.vanishingPointYRatio;
  const fogGrad = ctx.createLinearGradient(0, horizonY - h * 0.1, 0, horizonY + h * 0.25);
  fogGrad.addColorStop(0, 'rgba(11, 15, 23, 0)');
  fogGrad.addColorStop(0.45, atmosphere.fogColor);
  fogGrad.addColorStop(1, 'rgba(11, 15, 23, 0)');
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, horizonY - h * 0.1, w, h * 0.35);
}

function drawPerspectiveFloorGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  gridColor: string,
  timeSec: number,
  operative: OperativeState
) {
  const vibeRatio = Math.min(1, (operative.floorVibeTimer ?? 0) / 0.56);
  const vibeAmp = vibeRatio * 7.5;
  ctx.save();
  ctx.strokeStyle = vibeRatio > 0.05 ? operative.floorVibeColor ?? gridColor : gridColor;
  ctx.lineWidth = 1.25 + vibeRatio * 1.4;
  if (vibeRatio > 0.05) {
    ctx.globalAlpha = 0.45 + vibeRatio * 0.45;
  }

  const lanes = [-440, -220, 0, 220, 440];
  for (let i = 0; i < lanes.length; i++) {
    const pNear = projectToScreen(lanes[i], 0, HERO_WORLD_Z - 40, w, h);
    const pFar = projectToScreen(lanes[i], 0, 1340, w, h);
    if (pNear.visible && pFar.visible) {
      const nJx = vibeAmp > 0.1 ? Math.sin(timeSec * 78 + i * 1.7) * vibeAmp : 0;
      const nJy = vibeAmp > 0.1 ? Math.cos(timeSec * 64 + i * 2.1) * vibeAmp * 0.5 : 0;
      ctx.beginPath();
      ctx.moveTo(pNear.x + nJx, pNear.y + nJy);
      ctx.lineTo(pFar.x, pFar.y);
      ctx.stroke();
    }
  }

  const depths = [40, 210, 420, 680, 980, 1280];
  for (let i = 0; i < depths.length; i++) {
    const pL = projectToScreen(-440, 0, depths[i], w, h);
    const pR = projectToScreen(440, 0, depths[i], w, h);
    if (pL.visible && pR.visible) {
      const decay = Math.max(0.2, 1 - depths[i] / 1200);
      const jy = vibeAmp > 0.1 ? Math.sin(timeSec * 82 - depths[i] * 0.03) * vibeAmp * decay : 0;
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y + jy);
      ctx.lineTo(pR.x, pR.y - jy * 0.6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawOperativeDefensePad(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  operative: OperativeState,
  defaultRuneColor: string
) {
  const padProj = projectToScreen(operative.x, 0, HERO_WORLD_Z, w, h, scratchProj);
  if (!padProj.visible) return;

  const vibeRatio = Math.min(1, (operative.floorVibeTimer ?? 0) / 0.56);
  const chargeRatio = operative.superCast
    ? Math.min(1, operative.superCast.elapsed / 0.42)
    : 0;
  const vibeJitterX = vibeRatio > 0.02 ? Math.sin(timeSec * 84) * 6.5 * vibeRatio : 0;
  const vibeJitterY = vibeRatio > 0.02 ? Math.cos(timeSec * 72) * 3.5 * vibeRatio : 0;

  const radiusX = (160 + vibeRatio * 34 + chargeRatio * 18) * padProj.scale;
  const radiusY = radiusX * 0.34;
  const ringColor =
    operative.superCast?.accentColor ??
    (vibeRatio > 0.05 ? operative.floorVibeColor ?? defaultRuneColor : defaultRuneColor);

  ctx.save();
  ctx.translate(padProj.x + vibeJitterX, padProj.y + vibeJitterY);

  ctx.globalCompositeOperation = 'lighter';
  const glowGrad = ctx.createRadialGradient(0, 0, radiusX * 0.15, 0, 0, radiusX * 1.2);
  glowGrad.addColorStop(0, `${ringColor}${vibeRatio > 0.05 || chargeRatio > 0 ? '68' : '40'}`);
  glowGrad.addColorStop(0.7, `${ringColor}1c`);
  glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX * 1.2, radiusY * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ringColor;
  ctx.globalAlpha = 0.6 + Math.min(0.4, operative.runePulse * 0.35 + vibeRatio * 0.4);
  ctx.lineWidth = 2.5 + operative.runePulse * 1.8 + vibeRatio * 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Floor vibration seismic shock ripples & jagged ground cracks around the fighter
  if (vibeRatio > 0.02) {
    for (let r = 0; r < 2; r++) {
      const wavePhase = ((timeSec * 4.5 + r * 0.5) % 1);
      const wrx = radiusX * (1.05 + wavePhase * 1.15);
      const wry = wrx * 0.34;
      ctx.globalAlpha = (1 - wavePhase) * vibeRatio * 0.85;
      ctx.lineWidth = Math.max(1.5, 4 * padProj.scale * vibeRatio);
      ctx.beginPath();
      ctx.ellipse(0, 0, wrx, wry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = vibeRatio * 0.72;
    ctx.lineWidth = Math.max(1.4, 2.2 * padProj.scale);
    for (let c = 0; c < 6; c++) {
      const ang = (c * Math.PI * 2) / 6 + 0.32;
      const midR = radiusX * 0.72;
      const endR = radiusX * (1.42 + vibeRatio * 0.55);
      const jitter = Math.sin(timeSec * 55 + c * 2.3) * 8 * padProj.scale;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * radiusX * 0.25, Math.sin(ang) * radiusY * 0.25);
      ctx.lineTo(Math.cos(ang) * midR + jitter, Math.sin(ang) * midR * 0.34);
      ctx.lineTo(Math.cos(ang) * endR, Math.sin(ang) * endR * 0.34);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.scale(1, 0.34);
  ctx.rotate(timeSec * (0.4 + chargeRatio * 2.4 + vibeRatio * 3.0));
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a1 = (i * Math.PI * 2) / 6;
    const a2 = ((i + 2) * Math.PI * 2) / 6;
    ctx.moveTo(Math.cos(a1) * radiusX * 0.85, Math.sin(a1) * radiusX * 0.85);
    ctx.lineTo(Math.cos(a2) * radiusX * 0.85, Math.sin(a2) * radiusX * 0.85);
  }
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawGroundFields(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  fields: GroundField[]
) {
  if (fields.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    const p = projectToScreen(f.x, 0, f.z, w, h, scratchProj);
    if (!p.visible) continue;
    const fade = Math.min(1, (f.maxLife - f.life) * 2.2) * Math.min(1, f.life * 6);
    const rx = f.radius * p.scale;
    const ry = rx * 0.36;

    if (f.kind === 'whirlwind') {
      // 1. Deep storm eye shadow + glowing cyan-violet ground pressure field
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      const eyeShadow = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 0.85);
      eyeShadow.addColorStop(0, `rgba(9, 13, 24, ${(0.72 * fade).toFixed(2)})`);
      eyeShadow.addColorStop(0.5, `rgba(30, 27, 75, ${(0.4 * fade).toFixed(2)})`);
      eyeShadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eyeShadow;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 0.88, ry * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const grad = ctx.createRadialGradient(p.x, p.y, rx * 0.06, p.x, p.y, rx * 1.05);
      grad.addColorStop(0, `rgba(224, 242, 254, ${(0.7 * fade).toFixed(2)})`);
      grad.addColorStop(0.28, `rgba(56, 189, 248, ${(0.48 * fade).toFixed(2)})`);
      grad.addColorStop(0.62, `rgba(168, 85, 247, ${(0.34 * fade).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Ground-level inward suction wind-shear spiral arms
      for (let arm = 0; arm < 4; arm++) {
        const baseA = timeSec * 7.5 + (arm * Math.PI) / 2;
        ctx.strokeStyle = arm % 2 === 0 ? '#7dd3fc' : '#c084fc';
        ctx.globalAlpha = 0.62 * fade;
        ctx.lineWidth = Math.max(1.5, 3.2 * p.scale);
        ctx.beginPath();
        for (let s = 0; s <= 10; s++) {
          const frac = s / 10;
          const r = rx * (1.02 - frac * 0.86);
          const a = baseA + frac * 2.15;
          const sx = p.x + Math.cos(a) * r;
          const sy = p.y + Math.sin(a) * r * 0.35;
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // 3. Volumetric tapered supercell funnel mist core (16 smooth overlapping tiers)
      const tiers = 16;
      const swayPts: { x: number; y: number; rx: number; ry: number }[] = [];
      for (let l = 0; l < tiers; l++) {
        const t = l / (tiers - 1);
        const curveT = Math.pow(t, 1.32);
        const swayWorldX =
          Math.sin(timeSec * 6.5 + t * 2.6) * (10 + t * 34) +
          Math.cos(timeSec * 11 - t * 3.1) * (6 * t);
        const lp = projectToScreen(f.x + swayWorldX, 12 + t * 425, f.z, w, h, scratchShadowProj);
        if (!lp.visible) continue;
        const bandRx = rx * (0.16 + curveT * 0.88);
        const bandRy = bandRx * 0.28;
        swayPts.push({ x: lp.x, y: lp.y, rx: bandRx, ry: bandRy });

        const mistGrad = ctx.createRadialGradient(lp.x, lp.y, bandRx * 0.1, lp.x, lp.y, bandRx);
        mistGrad.addColorStop(0, `rgba(224, 242, 254, ${(0.28 * (1 - t * 0.35) * fade).toFixed(2)})`);
        mistGrad.addColorStop(0.48, `rgba(139, 92, 246, ${(0.34 * fade).toFixed(2)})`);
        mistGrad.addColorStop(0.84, `rgba(56, 189, 248, ${(0.24 * fade).toFixed(2)})`);
        mistGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.ellipse(lp.x, lp.y, bandRx, bandRy, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Overhead billowing anvil storm cloud canopy
      if (swayPts.length > 0) {
        const top = swayPts[swayPts.length - 1];
        const stormFlash = Math.sin(timeSec * 29) > 0.82 ? 1.45 : 1.0;
        for (let cIdx = 0; cIdx < 5; cIdx++) {
          const ca = timeSec * 2.4 + (cIdx * Math.PI * 2) / 5;
          const cx = top.x + Math.cos(ca) * top.rx * 0.45;
          const cy = top.y + Math.sin(ca) * top.ry * 0.4 - 8 * p.scale;
          const cr = top.rx * 0.56;
          const cg = ctx.createRadialGradient(cx, cy, cr * 0.08, cx, cy, cr);
          cg.addColorStop(0, `rgba(192, 132, 252, ${(0.34 * stormFlash * fade).toFixed(2)})`);
          cg.addColorStop(0.55, `rgba(59, 7, 100, ${(0.38 * fade).toFixed(2)})`);
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(cx, cy, cr, cr * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Three 3D-projected helical plasma wind-shear ribbons wrapping bottom-to-top
      if (swayPts.length >= 4) {
        for (let hIdx = 0; hIdx < 3; hIdx++) {
          const phase = timeSec * 13.5 + (hIdx * Math.PI * 2) / 3;
          ctx.strokeStyle = hIdx === 0 ? '#ffffff' : hIdx === 1 ? '#38bdf8' : '#d946ef';
          ctx.lineWidth = Math.max(1.6, (hIdx === 0 ? 2.4 : 4.2) * p.scale);
          ctx.globalAlpha = (hIdx === 0 ? 0.72 : 0.65) * fade;
          ctx.beginPath();
          for (let s = 0; s < swayPts.length; s++) {
            const pt = swayPts[s];
            const theta = phase + s * 0.72;
            const hx = pt.x + Math.cos(theta) * pt.rx * 0.92;
            const hy = pt.y + Math.sin(theta) * pt.ry * 0.92;
            if (s === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.stroke();
        }

        // 6. High-velocity orbiting wind debris shards + live crackling funnel lightning
        const lightningStep = Math.floor(timeSec * 16);
        for (let arc = 0; arc < 2; arc++) {
          if (((lightningStep + arc * 3) % 4) > 2) continue;
          ctx.strokeStyle = arc === 0 ? '#e0f2fe' : '#c084fc';
          ctx.lineWidth = Math.max(1.5, 2.6 * p.scale);
          ctx.globalAlpha = 0.88 * fade;
          ctx.beginPath();
          for (let s = 0; s < swayPts.length; s += 2) {
            const pt = swayPts[s];
            const seed = Math.sin((lightningStep + arc * 17) * 12.9898 + s * 78.233);
            const lx = pt.x + seed * pt.rx * 0.78;
            const ly = pt.y;
            if (s === 0) ctx.moveTo(lx, ly);
            else ctx.lineTo(lx, ly);
          }
          ctx.stroke();
        }

        for (let d = 0; d < 7; d++) {
          const idx = (d * 2 + 2) % swayPts.length;
          const pt = swayPts[idx];
          const da = timeSec * (11 + d * 1.4) + d * 2.1;
          const dx = pt.x + Math.cos(da) * pt.rx * 1.06;
          const dy = pt.y + Math.sin(da) * pt.ry * 1.06;
          ctx.fillStyle = d % 2 === 0 ? '#f8fafc' : '#7dd3fc';
          ctx.globalAlpha = 0.82 * fade;
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(da);
          ctx.fillRect(-5 * p.scale, -1.6 * p.scale, 10 * p.scale, 3.2 * p.scale);
          ctx.restore();
        }
      }
      continue;
    }

    if (f.kind === 'maelstrom') {
      // 1. Deep abyssal trench eye shadow + bioluminescent teal ground pressure field
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      const eyeShadow = ctx.createRadialGradient(p.x, p.y, rx * 0.06, p.x, p.y, rx * 0.9);
      eyeShadow.addColorStop(0, `rgba(2, 18, 28, ${(0.78 * fade).toFixed(2)})`);
      eyeShadow.addColorStop(0.52, `rgba(13, 148, 136, ${(0.36 * fade).toFixed(2)})`);
      eyeShadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eyeShadow;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const grad = ctx.createRadialGradient(p.x, p.y, rx * 0.08, p.x, p.y, rx * 1.06);
      grad.addColorStop(0, `rgba(204, 251, 241, ${(0.68 * fade).toFixed(2)})`);
      grad.addColorStop(0.3, `rgba(45, 212, 191, ${(0.5 * fade).toFixed(2)})`);
      grad.addColorStop(0.66, `rgba(14, 165, 233, ${(0.32 * fade).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.06, ry * 1.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Ground-level swirling tidal spiral arms
      for (let arm = 0; arm < 5; arm++) {
        const baseA = timeSec * 7.8 + (arm * Math.PI * 2) / 5;
        ctx.strokeStyle = arm % 2 === 0 ? '#5eead4' : '#38bdf8';
        ctx.globalAlpha = 0.68 * fade;
        ctx.lineWidth = Math.max(1.6, 3.4 * p.scale);
        ctx.beginPath();
        for (let s = 0; s <= 11; s++) {
          const frac = s / 11;
          const r = rx * (1.03 - frac * 0.85);
          const a = baseA + frac * 2.25;
          const sx = p.x + Math.cos(a) * r;
          const sy = p.y + Math.sin(a) * r * 0.35;
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // 3. Towering tapered hydro-spout whirlpool funnel (16 overlapping mist tiers)
      const tiers = 16;
      const swayPts: { x: number; y: number; rx: number; ry: number }[] = [];
      for (let l = 0; l < tiers; l++) {
        const t = l / (tiers - 1);
        const curveT = Math.pow(t, 1.3);
        const swayWorldX =
          Math.sin(timeSec * 6.2 + t * 2.4) * (8 + t * 30) +
          Math.cos(timeSec * 10.5 - t * 3.0) * (5 * t);
        const lp = projectToScreen(f.x + swayWorldX, 10 + t * 405, f.z, w, h, scratchShadowProj);
        if (!lp.visible) continue;
        const bandRx = rx * (0.18 + curveT * 0.84);
        const bandRy = bandRx * 0.28;
        swayPts.push({ x: lp.x, y: lp.y, rx: bandRx, ry: bandRy });

        const mistGrad = ctx.createRadialGradient(lp.x, lp.y, bandRx * 0.08, lp.x, lp.y, bandRx);
        mistGrad.addColorStop(0, `rgba(224, 242, 254, ${(0.28 * (1 - t * 0.3) * fade).toFixed(2)})`);
        mistGrad.addColorStop(0.5, `rgba(20, 184, 166, ${(0.34 * fade).toFixed(2)})`);
        mistGrad.addColorStop(0.84, `rgba(56, 189, 248, ${(0.24 * fade).toFixed(2)})`);
        mistGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.ellipse(lp.x, lp.y, bandRx, bandRy, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Overhead seafoam mist crown + helical current ribbons
      if (swayPts.length >= 4) {
        const top = swayPts[swayPts.length - 1];
        for (let cIdx = 0; cIdx < 5; cIdx++) {
          const ca = timeSec * 2.6 + (cIdx * Math.PI * 2) / 5;
          const cx = top.x + Math.cos(ca) * top.rx * 0.44;
          const cy = top.y + Math.sin(ca) * top.ry * 0.38 - 6 * p.scale;
          const cr = top.rx * 0.54;
          const cg = ctx.createRadialGradient(cx, cy, cr * 0.08, cx, cy, cr);
          cg.addColorStop(0, `rgba(94, 234, 212, ${(0.36 * fade).toFixed(2)})`);
          cg.addColorStop(0.55, `rgba(15, 118, 110, ${(0.34 * fade).toFixed(2)})`);
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(cx, cy, cr, cr * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        for (let hIdx = 0; hIdx < 3; hIdx++) {
          const phase = timeSec * 14 + (hIdx * Math.PI * 2) / 3;
          ctx.strokeStyle = hIdx === 0 ? '#f0fdfa' : hIdx === 1 ? '#5eead4' : '#38bdf8';
          ctx.lineWidth = Math.max(1.6, (hIdx === 0 ? 2.5 : 4.2) * p.scale);
          ctx.globalAlpha = (hIdx === 0 ? 0.74 : 0.66) * fade;
          ctx.beginPath();
          for (let s = 0; s < swayPts.length; s++) {
            const pt = swayPts[s];
            const theta = phase + s * 0.74;
            const hx = pt.x + Math.cos(theta) * pt.rx * 0.92;
            const hy = pt.y + Math.sin(theta) * pt.ry * 0.92;
            if (s === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.stroke();
        }

        // Orbiting bioluminescent sea-spray droplets
        for (let d = 0; d < 8; d++) {
          const idx = (d * 2 + 1) % swayPts.length;
          const pt = swayPts[idx];
          const da = timeSec * (11.5 + d * 1.3) + d * 1.9;
          const dx = pt.x + Math.cos(da) * pt.rx * 1.06;
          const dy = pt.y + Math.sin(da) * pt.ry * 1.06;
          ctx.fillStyle = d % 2 === 0 ? '#f0fdfa' : '#2dd4bf';
          ctx.globalAlpha = 0.85 * fade;
          ctx.beginPath();
          ctx.arc(dx, dy, Math.max(2, 4.2 * p.scale), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      continue;
    }

    if (f.kind === 'glacier_storm') {
      // 1. Frozen mirror ice field + aurora magenta perimeter
      const iceGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.06, p.x, p.y, rx * 1.04);
      iceGrad.addColorStop(0, `rgba(224, 242, 254, ${(0.62 * fade).toFixed(2)})`);
      iceGrad.addColorStop(0.35, `rgba(96, 165, 250, ${(0.44 * fade).toFixed(2)})`);
      iceGrad.addColorStop(0.72, `rgba(244, 114, 182, ${(0.28 * fade).toFixed(2)})`);
      iceGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = iceGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotating hexagonal frost sigil rings
      ctx.strokeStyle = '#93c5fd';
      ctx.globalAlpha = 0.72 * fade;
      ctx.lineWidth = Math.max(1.5, 3 * p.scale);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 0.76, ry * 0.76, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#f472b6';
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = timeSec * 1.2 + (k * Math.PI) / 3;
        const sx = p.x + Math.cos(a) * rx * 0.62;
        const sy = p.y + Math.sin(a) * ry * 0.62;
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Overhead aurora ice-storm canopy
      const topP = projectToScreen(f.x, 385, f.z, w, h, scratchShadowProj);
      if (topP.visible) {
        for (let c = 0; c < 4; c++) {
          const ca = timeSec * 2.1 + (c * Math.PI) / 2;
          const cx = topP.x + Math.cos(ca) * rx * 0.42;
          const cy = topP.y + Math.sin(ca) * ry * 0.28;
          const cr = rx * 0.52;
          const cg = ctx.createRadialGradient(cx, cy, cr * 0.08, cx, cy, cr);
          cg.addColorStop(
            0,
            c % 2 === 0
              ? `rgba(244, 114, 182, ${(0.36 * fade).toFixed(2)})`
              : `rgba(147, 197, 253, ${(0.38 * fade).toFixed(2)})`
          );
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(cx, cy, cr, cr * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Falling crystalline ice-spear streaks
      ctx.globalAlpha = 0.85 * fade;
      for (let d = 0; d < 8; d++) {
        const dropFrac = (timeSec * 2.8 + d * 0.17) % 1;
        const ox = Math.sin(d * 4.3) * rx * 0.68;
        const sy = p.y - (1 - dropFrac) * 290 * p.scale;
        const len = 32 * p.scale;
        ctx.strokeStyle = d % 2 === 0 ? '#e0f2fe' : '#f472b6';
        ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + ox, sy - len);
        ctx.lineTo(p.x + ox, sy);
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'solar_nova') {
      // 1. Scorched golden-crimson desert heat ground sigil
      const heatGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.06, p.x, p.y, rx * 1.06);
      heatGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.68 * fade).toFixed(2)})`);
      heatGrad.addColorStop(0.32, `rgba(245, 158, 11, ${(0.48 * fade).toFixed(2)})`);
      heatGrad.addColorStop(0.7, `rgba(244, 63, 94, ${(0.3 * fade).toFixed(2)})`);
      heatGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = heatGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.06, ry * 1.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotating sun-glyph ring on floor
      ctx.strokeStyle = '#facc15';
      ctx.globalAlpha = 0.78 * fade;
      ctx.lineWidth = Math.max(1.6, 3 * p.scale);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 0.8, ry * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Blazing sun rays radiating outward across ground
      for (let ray = 0; ray < 8; ray++) {
        const a = timeSec * 1.8 + (ray * Math.PI) / 4;
        ctx.strokeStyle = ray % 2 === 0 ? '#fde047' : '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.35, p.y + Math.sin(a) * ry * 0.35);
        ctx.lineTo(p.x + Math.cos(a) * rx * 0.94, p.y + Math.sin(a) * ry * 0.94);
        ctx.stroke();
      }

      // Hovering miniature blazing sun sphere above the field
      const sunP = projectToScreen(f.x, 225, f.z, w, h, scratchShadowProj);
      if (sunP.visible) {
        const sunR = Math.max(36, 78 * sunP.scale) * (0.94 + Math.sin(timeSec * 12) * 0.08);
        const coreGrad = ctx.createRadialGradient(sunP.x, sunP.y, sunR * 0.1, sunP.x, sunP.y, sunR * 1.9);
        coreGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * fade).toFixed(2)})`);
        coreGrad.addColorStop(0.28, `rgba(250, 204, 21, ${(0.88 * fade).toFixed(2)})`);
        coreGrad.addColorStop(0.58, `rgba(249, 115, 22, ${(0.52 * fade).toFixed(2)})`);
        coreGrad.addColorStop(0.84, `rgba(244, 63, 94, ${(0.28 * fade).toFixed(2)})`);
        coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(sunP.x, sunP.y, sunR * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Orbiting golden corona ring
        ctx.strokeStyle = '#fde047';
        ctx.globalAlpha = 0.8 * fade;
        ctx.lineWidth = Math.max(1.8, 3.2 * sunP.scale);
        ctx.beginPath();
        ctx.ellipse(sunP.x, sunP.y, sunR * 1.35, sunR * 0.42, timeSec * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'sakura_storm') {
      // 1. Deep crimson-moon shadow & blossom glow pool on ground
      const poolGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.06, p.x, p.y, rx * 1.08);
      poolGrad.addColorStop(0, `rgba(253, 164, 175, ${(0.58 * fade).toFixed(2)})`);
      poolGrad.addColorStop(0.36, `rgba(225, 29, 72, ${(0.46 * fade).toFixed(2)})`);
      poolGrad.addColorStop(0.74, `rgba(136, 19, 55, ${(0.28 * fade).toFixed(2)})`);
      poolGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.08, ry * 1.08, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating crimson-gold torii spiral arms
      for (let arm = 0; arm < 5; arm++) {
        const baseA = timeSec * 4.4 + (arm * Math.PI * 2) / 5;
        ctx.strokeStyle = arm % 2 === 0 ? '#fda4af' : '#fde68a';
        ctx.globalAlpha = 0.72 * fade;
        ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
        ctx.beginPath();
        for (let s = 0; s <= 12; s++) {
          const frac = s / 12;
          const a = baseA + frac * 1.6;
          const sx = p.x + Math.cos(a) * rx * (0.14 + frac * 0.8);
          const sy = p.y + Math.sin(a) * ry * (0.14 + frac * 0.8);
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // 3. Swirling overhead moon-crimson aura rings
      for (let ring = 0; ring < 3; ring++) {
        const ryWorld = 55 + ring * 78;
        const rp = projectToScreen(f.x, ryWorld, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        const rRx = rx * (0.72 + ring * 0.14) * (0.94 + Math.sin(timeSec * 8 + ring) * 0.06);
        const rRy = ry * (0.58 + ring * 0.1);
        ctx.strokeStyle = ring === 1 ? '#fde68a' : '#fb7185';
        ctx.globalAlpha = (0.62 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.5, 2.8 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rRx,
          rRy,
          0,
          timeSec * (5.2 - ring) + ring,
          timeSec * (5.2 - ring) + ring + Math.PI * 1.45
        );
        ctx.stroke();
      }

      // 4. Drifting glowing sakura petals
      for (let d = 0; d < 12; d++) {
        const pa = timeSec * 3.8 + (d * Math.PI * 2) / 12;
        const frac = (d * 0.37 + timeSec * 0.65) % 1;
        const px = p.x + Math.cos(pa) * rx * (0.25 + (1 - frac) * 0.62);
        const py = p.y - frac * 220 * p.scale + Math.sin(pa) * ry * 0.35;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(pa * 1.8);
        ctx.fillStyle = d % 3 === 0 ? '#fde68a' : '#fda4af';
        ctx.globalAlpha = 0.85 * fade;
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(2.5, 6 * p.scale), Math.max(1.4, 3 * p.scale), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      continue;
    }

    if (f.kind === 'chronos_vortex') {
      // 1. Deep brass-gold and electric-jade gear field base
      const gearGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.1);
      gearGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.58 * fade).toFixed(2)})`);
      gearGrad.addColorStop(0.38, `rgba(16, 185, 129, ${(0.44 * fade).toFixed(2)})`);
      gearGrad.addColorStop(0.75, `rgba(180, 83, 9, ${(0.28 * fade).toFixed(2)})`);
      gearGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gearGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.1, ry * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Giant interlocking toothed brass clockwork ring on ground
      const teeth = 12;
      ctx.strokeStyle = '#fbbf24';
      ctx.globalAlpha = 0.8 * fade;
      ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
      ctx.beginPath();
      for (let i = 0; i <= teeth * 2; i++) {
        const a = timeSec * 1.9 + (i * Math.PI) / teeth;
        const radScale = i % 2 === 0 ? 0.88 : 0.72;
        const gx = p.x + Math.cos(a) * rx * radScale;
        const gy = p.y + Math.sin(a) * ry * radScale;
        if (i === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.closePath();
      ctx.stroke();

      // 3. Counter-rotating inner emerald astrolabe ring
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 0.52, ry * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 4. Sweeping clockwork hands + rising brass sparks
      for (let hand = 0; hand < 3; hand++) {
        const ha = -timeSec * (2.6 + hand * 1.1) + (hand * Math.PI * 2) / 3;
        ctx.strokeStyle = hand === 0 ? '#fef08a' : '#34d399';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(ha) * rx * 0.82, p.y + Math.sin(ha) * ry * 0.82);
        ctx.stroke();
      }

      // 5. Floating overhead golden astrolabe rings
      for (let ring = 0; ring < 2; ring++) {
        const rp = projectToScreen(f.x, 95 + ring * 105, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 0 ? '#34d399' : '#fbbf24';
        ctx.globalAlpha = (0.64 - ring * 0.08) * fade;
        ctx.lineWidth = Math.max(1.5, 2.8 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.72 + ring * 0.12),
          ry * (0.55 + ring * 0.1),
          0,
          timeSec * (4.6 - ring * 1.5),
          timeSec * (4.6 - ring * 1.5) + Math.PI * 1.5
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'maelstrom_eye') {
      // 1. Dark storm-indigo vortex base + bright arc-gold core
      const eyeGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.12);
      eyeGrad.addColorStop(0, `rgba(224, 242, 254, ${(0.64 * fade).toFixed(2)})`);
      eyeGrad.addColorStop(0.32, `rgba(250, 204, 21, ${(0.44 * fade).toFixed(2)})`);
      eyeGrad.addColorStop(0.68, `rgba(56, 189, 248, ${(0.34 * fade).toFixed(2)})`);
      eyeGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eyeGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.12, ry * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Jagged rotating electric-gold storm rings
      for (let arm = 0; arm < 6; arm++) {
        const baseA = timeSec * 5.0 + (arm * Math.PI * 2) / 6;
        ctx.strokeStyle = arm % 2 === 0 ? '#facc15' : '#38bdf8';
        ctx.globalAlpha = 0.78 * fade;
        ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
        ctx.beginPath();
        for (let s = 0; s <= 10; s++) {
          const frac = s / 10;
          const a = baseA + frac * 1.45 + (s % 2 === 0 ? 0.06 : -0.06);
          const sx = p.x + Math.cos(a) * rx * (0.14 + frac * 0.82);
          const sy = p.y + Math.sin(a) * ry * (0.14 + frac * 0.82);
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // 3. Overhead hovering thunder-eye rings
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 60 + ring * 82, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#facc15' : '#38bdf8';
        ctx.globalAlpha = (0.68 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.5, 2.8 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.7 + ring * 0.12),
          ry * (0.55 + ring * 0.08),
          0,
          timeSec * (5.8 - ring) + ring,
          timeSec * (5.8 - ring) + ring + Math.PI * 1.45
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'nebula_rift') {
      // 1. Deep amethyst galaxy vortex base + luminous rose-gold & champagne core
      const nebGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.15);
      nebGrad.addColorStop(0, `rgba(254, 243, 199, ${(0.66 * fade).toFixed(2)})`);
      nebGrad.addColorStop(0.28, `rgba(244, 114, 182, ${(0.48 * fade).toFixed(2)})`);
      nebGrad.addColorStop(0.64, `rgba(124, 58, 237, ${(0.38 * fade).toFixed(2)})`);
      nebGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = nebGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.15, ry * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Swirling spiral galaxy arms
      for (let arm = 0; arm < 5; arm++) {
        const baseA = timeSec * 4.4 + (arm * Math.PI * 2) / 5;
        ctx.strokeStyle = arm % 2 === 0 ? '#f472b6' : '#fbbf24';
        ctx.globalAlpha = 0.78 * fade;
        ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
        ctx.beginPath();
        for (let s = 0; s <= 12; s++) {
          const frac = s / 12;
          const a = baseA + frac * 1.85;
          const sx = p.x + Math.cos(a) * rx * (0.12 + frac * 0.84);
          const sy = p.y + Math.sin(a) * ry * (0.12 + frac * 0.84);
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // 3. Elevated gilded astrolabe eclipse rings
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 58 + ring * 86, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#fbbf24' : '#c084fc';
        ctx.globalAlpha = (0.7 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.5, 2.8 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.72 + ring * 0.12),
          ry * (0.52 + ring * 0.08),
          0,
          timeSec * (5.0 - ring) + ring,
          timeSec * (5.0 - ring) + ring + Math.PI * 1.55
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'spore_bloom') {
      // 1. Deep cavern moss aura + luminous amber & emerald fungal bloom core
      const spGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.15);
      spGrad.addColorStop(0, `rgba(254, 240, 138, ${(0.64 * fade).toFixed(2)})`);
      spGrad.addColorStop(0.3, `rgba(52, 211, 153, ${(0.46 * fade).toFixed(2)})`);
      spGrad.addColorStop(0.68, `rgba(245, 158, 11, ${(0.34 * fade).toFixed(2)})`);
      spGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.15, ry * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Pulsing mycelial root petals rotating smoothly
      for (let petal = 0; petal < 6; petal++) {
        const baseA = timeSec * 3.8 + (petal * Math.PI * 2) / 6;
        ctx.strokeStyle = petal % 2 === 0 ? '#34d399' : '#f59e0b';
        ctx.globalAlpha = 0.78 * fade;
        ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
        ctx.beginPath();
        for (let s = 0; s <= 10; s++) {
          const frac = s / 10;
          const a = baseA + frac * 1.55;
          const sx = p.x + Math.cos(a) * rx * (0.14 + frac * 0.8);
          const sy = p.y + Math.sin(a) * ry * (0.14 + frac * 0.8);
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // 3. Rising bioluminescent spore-cap rings
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 54 + ring * 82, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#f59e0b' : '#34d399';
        ctx.globalAlpha = (0.7 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.5, 2.8 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.68 + ring * 0.12),
          ry * (0.5 + ring * 0.08),
          0,
          timeSec * (4.6 - ring) + ring,
          timeSec * (4.6 - ring) + ring + Math.PI * 1.5
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'dawn_sanctum') {
      // 1. Sunlit alabaster & radiant gold sanctuary floor aura
      const dsGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.18);
      dsGrad.addColorStop(0, `rgba(255, 251, 235, ${(0.72 * fade).toFixed(2)})`);
      dsGrad.addColorStop(0.32, `rgba(251, 191, 36, ${(0.5 * fade).toFixed(2)})`);
      dsGrad.addColorStop(0.68, `rgba(244, 63, 94, ${(0.3 * fade).toFixed(2)})`);
      dsGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = dsGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating golden rose-window stained-glass spokes
      for (let ray = 0; ray < 8; ray++) {
        const a = timeSec * 1.8 + (ray * Math.PI * 2) / 8;
        ctx.strokeStyle = ray % 2 === 0 ? '#fbbf24' : '#f43f5e';
        ctx.globalAlpha = 0.8 * fade;
        ctx.lineWidth = Math.max(1.6, 3.0 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.14, p.y + Math.sin(a) * ry * 0.14);
        ctx.lineTo(p.x + Math.cos(a) * rx * 0.94, p.y + Math.sin(a) * ry * 0.94);
        ctx.stroke();
      }

      // 3. Ascending golden halo rings around cathedral light column
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 58 + ring * 88, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#f43f5e' : ring === 2 ? '#38bdf8' : '#fbbf24';
        ctx.globalAlpha = (0.76 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.5, 2.8 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.64 + ring * 0.14),
          ry * (0.48 + ring * 0.08),
          0,
          timeSec * (4.4 - ring) + ring,
          timeSec * (4.4 - ring) + ring + Math.PI * 1.55
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'phantom_tide') {
      // 1. Sea-jade spectral mist vortex + warm amber lantern core
      const ptGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.18);
      ptGrad.addColorStop(0, `rgba(226, 232, 240, ${(0.68 * fade).toFixed(2)})`);
      ptGrad.addColorStop(0.32, `rgba(94, 234, 212, ${(0.48 * fade).toFixed(2)})`);
      ptGrad.addColorStop(0.68, `rgba(245, 158, 11, ${(0.28 * fade).toFixed(2)})`);
      ptGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ptGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating ship-wheel spectral compass spokes
      for (let spoke = 0; spoke < 8; spoke++) {
        const a = -timeSec * 2.2 + (spoke * Math.PI * 2) / 8;
        ctx.strokeStyle = spoke % 2 === 0 ? '#5eead4' : '#f59e0b';
        ctx.globalAlpha = 0.8 * fade;
        ctx.lineWidth = Math.max(1.6, 3.0 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.16, p.y + Math.sin(a) * ry * 0.16);
        ctx.lineTo(p.x + Math.cos(a) * rx * 0.96, p.y + Math.sin(a) * ry * 0.96);
        ctx.stroke();
      }

      // 3. Swirling mist rings climbing above the harbor pier
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 54 + ring * 86, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#f59e0b' : '#5eead4';
        ctx.globalAlpha = (0.76 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.5, 2.8 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.64 + ring * 0.14),
          ry * (0.48 + ring * 0.08),
          0,
          timeSec * (4.6 - ring) + ring,
          timeSec * (4.6 - ring) + ring + Math.PI * 1.55
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'prism_bloom') {
      // 1. Amethyst quartz vortex + mint crystal core
      const pbGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.2);
      pbGrad.addColorStop(0, `rgba(245, 208, 254, ${(0.72 * fade).toFixed(2)})`);
      pbGrad.addColorStop(0.32, `rgba(192, 132, 252, ${(0.5 * fade).toFixed(2)})`);
      pbGrad.addColorStop(0.68, `rgba(94, 234, 212, ${(0.28 * fade).toFixed(2)})`);
      pbGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pbGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.2, ry * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating hexagonal amethyst crystal facets
      for (let facet = 0; facet < 6; facet++) {
        const a = timeSec * 1.9 + (facet * Math.PI * 2) / 6;
        ctx.strokeStyle = facet % 2 === 0 ? '#e879f9' : '#5eead4';
        ctx.globalAlpha = 0.85 * fade;
        ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.14, p.y + Math.sin(a) * ry * 0.14);
        ctx.lineTo(p.x + Math.cos(a) * rx * 0.96, p.y + Math.sin(a) * ry * 0.96);
        ctx.stroke();
      }

      // 3. Climbing refracting prism rings
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 56 + ring * 88, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#5eead4' : '#c084fc';
        ctx.globalAlpha = (0.78 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.5, 2.9 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.62 + ring * 0.14),
          ry * (0.46 + ring * 0.08),
          0,
          -timeSec * (4.8 - ring) + ring,
          -timeSec * (4.8 - ring) + ring + Math.PI * 1.5
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'jade_spiral') {
      // 1. Emerald-jade mist vortex + dawn gold core
      const jsGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.2);
      jsGrad.addColorStop(0, `rgba(254, 243, 199, ${(0.72 * fade).toFixed(2)})`);
      jsGrad.addColorStop(0.32, `rgba(52, 211, 153, ${(0.52 * fade).toFixed(2)})`);
      jsGrad.addColorStop(0.68, `rgba(252, 211, 77, ${(0.28 * fade).toFixed(2)})`);
      jsGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = jsGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.2, ry * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating jade dragon compass spokes
      for (let spoke = 0; spoke < 8; spoke++) {
        const a = timeSec * 2.1 + (spoke * Math.PI * 2) / 8;
        ctx.strokeStyle = spoke % 2 === 0 ? '#34d399' : '#fcd34d';
        ctx.globalAlpha = 0.85 * fade;
        ctx.lineWidth = Math.max(1.7, 3.1 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.14, p.y + Math.sin(a) * ry * 0.14);
        ctx.lineTo(p.x + Math.cos(a) * rx * 0.96, p.y + Math.sin(a) * ry * 0.96);
        ctx.stroke();
      }

      // 3. Climbing emerald cloud rings above the jade terrace bridge
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 56 + ring * 90, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#fcd34d' : '#34d399';
        ctx.globalAlpha = (0.78 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.5, 2.9 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.64 + ring * 0.14),
          ry * (0.46 + ring * 0.08),
          0,
          timeSec * (4.7 - ring) + ring,
          timeSec * (4.7 - ring) + ring + Math.PI * 1.52
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'astrolabe_field') {
      // 1. Deep sapphire twilight vortex + antique brass & ivory core
      const afGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.2);
      afGrad.addColorStop(0, `rgba(254, 243, 199, ${(0.76 * fade).toFixed(2)})`);
      afGrad.addColorStop(0.32, `rgba(56, 189, 248, ${(0.5 * fade).toFixed(2)})`);
      afGrad.addColorStop(0.68, `rgba(245, 197, 107, ${(0.28 * fade).toFixed(2)})`);
      afGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = afGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.2, ry * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating 12-spoke celestial brass astrolabe dial
      for (let spoke = 0; spoke < 12; spoke++) {
        const a = timeSec * 1.9 + (spoke * Math.PI * 2) / 12;
        ctx.strokeStyle = spoke % 2 === 0 ? '#f5c56b' : '#38bdf8';
        ctx.globalAlpha = (spoke % 3 === 0 ? 0.92 : 0.72) * fade;
        ctx.lineWidth = Math.max(1.5, (spoke % 3 === 0 ? 3.2 : 2.1) * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.14, p.y + Math.sin(a) * ry * 0.14);
        ctx.lineTo(p.x + Math.cos(a) * rx * 0.96, p.y + Math.sin(a) * ry * 0.96);
        ctx.stroke();
      }

      // 3. Climbing armillary brass & starlight rings above the marble bridge
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 58 + ring * 92, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#38bdf8' : '#f5c56b';
        ctx.globalAlpha = (0.8 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.6, 3.0 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.64 + ring * 0.14),
          ry * (0.46 + ring * 0.08),
          0,
          timeSec * (4.9 - ring) + ring,
          timeSec * (4.9 - ring) + ring + Math.PI * 1.54
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'canyon_vortex') {
      // 1. Oasis turquoise whirlpool + vermilion canyon dust & sunlit copper core
      const cvGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.2);
      cvGrad.addColorStop(0, `rgba(254, 243, 199, ${(0.76 * fade).toFixed(2)})`);
      cvGrad.addColorStop(0.32, `rgba(45, 212, 191, ${(0.52 * fade).toFixed(2)})`);
      cvGrad.addColorStop(0.68, `rgba(251, 146, 60, ${(0.3 * fade).toFixed(2)})`);
      cvGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cvGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.2, ry * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating 8-ray stepped canyon sun dial
      for (let spoke = 0; spoke < 8; spoke++) {
        const a = timeSec * 2.25 + (spoke * Math.PI * 2) / 8;
        ctx.strokeStyle = spoke % 2 === 0 ? '#2dd4bf' : '#fb923c';
        ctx.globalAlpha = 0.88 * fade;
        ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.14, p.y + Math.sin(a) * ry * 0.14);
        ctx.lineTo(p.x + Math.cos(a) * rx * 0.96, p.y + Math.sin(a) * ry * 0.96);
        ctx.stroke();
      }

      // 3. Climbing oasis mist & copper wind rings above the red-rock viaduct
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 58 + ring * 94, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#fb923c' : '#2dd4bf';
        ctx.globalAlpha = (0.82 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.6, 3.1 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.64 + ring * 0.14),
          ry * (0.46 + ring * 0.08),
          0,
          timeSec * (5.1 - ring) + ring,
          timeSec * (5.1 - ring) + ring + Math.PI * 1.56
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'eclipse_well') {
      // 1. Total solar eclipse gravity well with rose-gold corona & obsidian core
      const ewGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.04, p.x, p.y, rx * 1.24);
      ewGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.92 * fade).toFixed(2)})`);
      ewGrad.addColorStop(0.24, `rgba(253, 230, 138, ${(0.82 * fade).toFixed(2)})`);
      ewGrad.addColorStop(0.46, `rgba(251, 113, 133, ${(0.56 * fade).toFixed(2)})`);
      ewGrad.addColorStop(0.76, `rgba(136, 19, 55, ${(0.28 * fade).toFixed(2)})`);
      ewGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ewGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.24, ry * 1.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating 12-ray imperial champagne & rose-gold corona dial
      for (let spoke = 0; spoke < 12; spoke++) {
        const a = timeSec * 2.4 + (spoke * Math.PI * 2) / 12;
        ctx.strokeStyle = spoke % 2 === 0 ? '#fde68a' : '#fb7185';
        ctx.globalAlpha = 0.9 * fade;
        ctx.lineWidth = Math.max(1.8, 3.0 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.22, p.y + Math.sin(a) * ry * 0.22);
        ctx.lineTo(p.x + Math.cos(a) * rx * 1.0, p.y + Math.sin(a) * ry * 1.0);
        ctx.stroke();
      }

      // 3. Ascending split armillary eclipse rings hovering over the causeway
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 62 + ring * 98, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#fde68a' : '#fb7185';
        ctx.globalAlpha = (0.86 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.7, 3.2 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.66 + ring * 0.15),
          ry * (0.48 + ring * 0.08),
          0,
          timeSec * (5.4 - ring) + ring * 1.1,
          timeSec * (5.4 - ring) + ring * 1.1 + Math.PI * 1.52
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'coral_gyre') {
      // 1. Sunlit turquoise & coral-pink pearl whirlpool aura
      const cgGrad = ctx.createRadialGradient(p.x, p.y, rx * 0.05, p.x, p.y, rx * 1.24);
      cgGrad.addColorStop(0, `rgba(254, 249, 195, ${(0.84 * fade).toFixed(2)})`);
      cgGrad.addColorStop(0.28, `rgba(45, 212, 191, ${(0.64 * fade).toFixed(2)})`);
      cgGrad.addColorStop(0.62, `rgba(251, 113, 133, ${(0.4 * fade).toFixed(2)})`);
      cgGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cgGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.24, ry * 1.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Rotating 12-spoke scalloped shell & pearl radial crest
      for (let spoke = 0; spoke < 12; spoke++) {
        const a = timeSec * 2.5 + (spoke * Math.PI * 2) / 12;
        ctx.strokeStyle = spoke % 2 === 0 ? '#2dd4bf' : '#fb7185';
        ctx.globalAlpha = 0.88 * fade;
        ctx.lineWidth = Math.max(1.8, 3.0 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.16, p.y + Math.sin(a) * ry * 0.16);
        ctx.lineTo(p.x + Math.cos(a) * rx * 0.98, p.y + Math.sin(a) * ry * 0.98);
        ctx.stroke();
      }

      // 3. Ascending turquoise sea-foam & rose-coral tidal rings
      for (let ring = 0; ring < 3; ring++) {
        const rp = projectToScreen(f.x, 60 + ring * 96, f.z, w, h, scratchShadowProj);
        if (!rp.visible) continue;
        ctx.strokeStyle = ring === 1 ? '#fb7185' : '#2dd4bf';
        ctx.globalAlpha = (0.86 - ring * 0.1) * fade;
        ctx.lineWidth = Math.max(1.7, 3.2 * rp.scale);
        ctx.beginPath();
        ctx.ellipse(
          rp.x,
          rp.y,
          rx * (0.64 + ring * 0.15),
          ry * (0.46 + ring * 0.08),
          0,
          timeSec * (5.5 - ring) + ring * 1.2,
          timeSec * (5.5 - ring) + ring * 1.2 + Math.PI * 1.54
        );
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'rift') {
      // Ground fracture zone + overhead glowing dimensional tear
      const grad = ctx.createRadialGradient(p.x, p.y, rx * 0.08, p.x, p.y, rx);
      grad.addColorStop(0, `rgba(16, 185, 129, ${(0.58 * fade).toFixed(2)})`);
      grad.addColorStop(0.6, `rgba(52, 211, 153, ${(0.24 * fade).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      const topP = projectToScreen(f.x, 340, f.z, w, h, scratchShadowProj);
      if (topP.visible) {
        const tearW = rx * (0.9 + Math.sin(timeSec * 8) * 0.08);
        const tearH = 26 * topP.scale;

        // Vertical gravity slam veil
        const veil = ctx.createLinearGradient(topP.x, topP.y, p.x, p.y);
        veil.addColorStop(0, `rgba(16, 185, 129, ${(0.52 * fade).toFixed(2)})`);
        veil.addColorStop(0.55, `rgba(52, 211, 153, ${(0.22 * fade).toFixed(2)})`);
        veil.addColorStop(1, `rgba(16, 185, 129, ${(0.45 * fade).toFixed(2)})`);
        ctx.fillStyle = veil;
        ctx.beginPath();
        ctx.moveTo(topP.x - tearW * 0.6, topP.y);
        ctx.lineTo(topP.x + tearW * 0.6, topP.y);
        ctx.lineTo(p.x + rx * 0.72, p.y);
        ctx.lineTo(p.x - rx * 0.72, p.y);
        ctx.closePath();
        ctx.fill();

        // Dimensional fissure eye in sky
        ctx.fillStyle = '#064e3b';
        ctx.globalAlpha = 0.9 * fade;
        ctx.beginPath();
        ctx.ellipse(topP.x, topP.y, tearW, tearH, -0.06, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#34d399';
        ctx.globalAlpha = 0.92 * fade;
        ctx.lineWidth = Math.max(2, 4 * topP.scale);
        ctx.stroke();

        ctx.strokeStyle = '#fde047';
        ctx.globalAlpha = 0.78 * fade;
        ctx.lineWidth = Math.max(1.2, 1.8 * topP.scale);
        ctx.beginPath();
        ctx.ellipse(topP.x, topP.y, tearW * 0.76, tearH * 0.52, -0.06, 0, Math.PI * 2);
        ctx.stroke();
      }
      continue;
    }

    if (f.kind === 'magma_crater') {
      // 1. Charred volcanic obsidian blast crater shadow
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      const scorch = ctx.createRadialGradient(p.x, p.y, rx * 0.12, p.x, p.y, rx * 1.04);
      scorch.addColorStop(0, `rgba(12, 10, 9, ${(0.82 * fade).toFixed(2)})`);
      scorch.addColorStop(0.65, `rgba(41, 16, 8, ${(0.58 * fade).toFixed(2)})`);
      scorch.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = scorch;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Boiling superheated molten caldera core
      const boil = 0.88 + Math.sin(timeSec * 14) * 0.12;
      const lava = ctx.createRadialGradient(p.x, p.y, rx * 0.04, p.x, p.y, rx * 0.92);
      lava.addColorStop(0, `rgba(255, 255, 255, ${(0.9 * boil * fade).toFixed(2)})`);
      lava.addColorStop(0.22, `rgba(253, 224, 71, ${(0.78 * boil * fade).toFixed(2)})`);
      lava.addColorStop(0.55, `rgba(249, 115, 22, ${(0.55 * fade).toFixed(2)})`);
      lava.addColorStop(0.85, `rgba(220, 38, 38, ${(0.24 * fade).toFixed(2)})`);
      lava.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lava;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Seven jagged glowing molten fissure cracks radiating outward
      for (let c = 0; c < 7; c++) {
        const a = (c * Math.PI * 2) / 7 + 0.35;
        const midR = rx * (0.48 + (c % 2) * 0.1);
        const endR = rx * (0.88 + (c % 3) * 0.07);
        const midA = a + (c % 2 === 0 ? 0.18 : -0.18);
        ctx.strokeStyle = c % 2 === 0 ? '#fde047' : '#f97316';
        ctx.globalAlpha = (0.76 + Math.sin(timeSec * 10 + c) * 0.18) * fade;
        ctx.lineWidth = Math.max(1.8, 3.8 * p.scale);
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * rx * 0.12, p.y + Math.sin(a) * ry * 0.12);
        ctx.lineTo(p.x + Math.cos(midA) * midR, p.y + Math.sin(midA) * midR * 0.36);
        ctx.lineTo(p.x + Math.cos(a) * endR, p.y + Math.sin(a) * endR * 0.36);
        ctx.stroke();
      }

      // 4. Rising volcanic thermal plasma column & shock-ring
      const geyserTop = projectToScreen(f.x, 220 + Math.sin(timeSec * 12) * 35, f.z, w, h, scratchShadowProj);
      if (geyserTop.visible) {
        const colGrad = ctx.createLinearGradient(p.x, p.y, geyserTop.x, geyserTop.y);
        colGrad.addColorStop(0, `rgba(253, 224, 71, ${(0.52 * fade).toFixed(2)})`);
        colGrad.addColorStop(0.45, `rgba(249, 115, 22, ${(0.28 * fade).toFixed(2)})`);
        colGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = colGrad;
        ctx.beginPath();
        ctx.moveTo(p.x - rx * 0.34, p.y);
        ctx.lineTo(geyserTop.x - rx * 0.12, geyserTop.y);
        ctx.lineTo(geyserTop.x + rx * 0.12, geyserTop.y);
        ctx.lineTo(p.x + rx * 0.34, p.y);
        ctx.closePath();
        ctx.fill();
      }
      continue;
    }

    const grad = ctx.createRadialGradient(p.x, p.y, rx * 0.08, p.x, p.y, rx);
    if (f.kind === 'spore') {
      grad.addColorStop(0, `rgba(163, 230, 53, ${(0.5 * fade).toFixed(2)})`);
      grad.addColorStop(0.6, `rgba(34, 197, 94, ${(0.24 * fade).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (f.kind === 'chrono') {
      grad.addColorStop(0, `rgba(125, 211, 252, ${(0.45 * fade).toFixed(2)})`);
      grad.addColorStop(0.6, `rgba(34, 211, 238, ${(0.25 * fade).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, `rgba(192, 132, 252, ${(0.55 * fade).toFixed(2)})`);
      grad.addColorStop(0.55, `rgba(129, 140, 248, ${(0.28 * fade).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = f.color;
    ctx.globalAlpha = 0.72 * fade;
    ctx.lineWidth = Math.max(1.5, 3 * p.scale);
    const pulseR = rx * (0.45 + ((timeSec * 1.4) % 0.55));
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, pulseR, pulseR * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (f.kind === 'chrono') {
      ctx.globalAlpha = 0.32 * fade;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rx * 0.65, Math.PI, 0);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBeams(ctx: CanvasRenderingContext2D, w: number, h: number, beams: VfxBeam[]) {
  if (beams.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < beams.length; i++) {
    const b = beams[i];
    const pStart = projectToScreen(b.x, b.y, b.zStart, w, h);
    const pEnd = projectToScreen(b.x, b.y, b.zEnd, w, h);
    if (!pStart.visible || !pEnd.visible) continue;

    const alpha = Math.max(0, 1 - b.life / b.maxLife);
    const wStart = b.width * pStart.scale * alpha;
    const wEnd = b.width * pEnd.scale * alpha;

    ctx.fillStyle = b.color;
    ctx.globalAlpha = 0.58 * alpha;
    ctx.beginPath();
    ctx.moveTo(pStart.x - wStart, pStart.y);
    ctx.lineTo(pStart.x + wStart, pStart.y);
    ctx.lineTo(pEnd.x + wEnd, pEnd.y);
    ctx.lineTo(pEnd.x - wEnd, pEnd.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.92 * alpha;
    ctx.lineWidth = Math.max(2, 12 * pEnd.scale * alpha);
    ctx.beginPath();
    ctx.moveTo(pStart.x, pStart.y);
    ctx.lineTo(pEnd.x, pEnd.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawChainBolts(ctx: CanvasRenderingContext2D, w: number, h: number, bolts: VfxChainBolt[]) {
  if (bolts.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < bolts.length; i++) {
    const bolt = bolts[i];
    if (bolt.points.length < 2) continue;
    const alpha = Math.max(0, 1 - bolt.life / bolt.maxLife);

    ctx.strokeStyle = bolt.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = 6 * alpha;
    ctx.beginPath();
    bolt.points.forEach((pt, idx) => {
      const sp = projectToScreen(pt.x, pt.y, pt.z, w, h, scratchProj);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5 * alpha;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBossTelegraphLane(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  side: 'left' | 'right',
  progress: number,
  accentColor: string,
  timeSec: number,
  targetX?: number,
  laneHalfWidth = 84
) {
  const xMin = targetX !== undefined ? targetX - laneHalfWidth : side === 'left' ? -440 : 10;
  const xMax = targetX !== undefined ? targetX + laneHalfWidth : side === 'left' ? -10 : 440;
  const farScale = targetX !== undefined ? 0.9 : 0.85;
  const farCenter = targetX !== undefined ? targetX * 0.92 : (xMin + xMax) * 0.5 * 0.85;
  const farHalf = targetX !== undefined ? laneHalfWidth * farScale : (xMax - xMin) * 0.5 * 0.85;

  const nL = projectToScreen(xMin, 0, HERO_WORLD_Z - 24, w, h);
  const nR = projectToScreen(xMax, 0, HERO_WORLD_Z - 24, w, h);
  const fR = projectToScreen(farCenter + farHalf, 0, 1080, w, h);
  const fL = projectToScreen(farCenter - farHalf, 0, 1080, w, h);

  if (!nL.visible || !fL.visible) return;

  const pulse = 0.28 + Math.abs(Math.sin(timeSec * 12)) * 0.28;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = pulse * (0.45 + progress * 0.55);
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(nL.x, nL.y);
  ctx.lineTo(nR.x, nR.y);
  ctx.lineTo(fR.x, fR.y);
  ctx.lineTo(fL.x, fL.y);
  ctx.closePath();
  ctx.fill();

  // Advancing danger fill wave approaching hero
  const fillZ = 1080 - (1080 - HERO_WORLD_Z) * progress;
  const curCenter = targetX !== undefined ? farCenter + (targetX - farCenter) * progress : (xMin + xMax) * 0.5;
  const curHalf = targetX !== undefined ? farHalf + (laneHalfWidth - farHalf) * progress : (xMax - xMin) * 0.5;
  const midL = projectToScreen(curCenter - curHalf, 0, fillZ, w, h);
  const midR = projectToScreen(curCenter + curHalf, 0, fillZ, w, h);
  if (midL.visible && midR.visible) {
    ctx.globalAlpha = 0.96;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(midL.x, midL.y);
    ctx.lineTo(midR.x, midR.y);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(nL.x, nL.y);
  ctx.lineTo(nR.x, nR.y);
  ctx.lineTo(fR.x, fR.y);
  ctx.lineTo(fL.x, fL.y);
  ctx.closePath();
  ctx.stroke();

  // Ground Target Lock Ring right on locked hero lane spot
  if (targetX !== undefined) {
    const tp = projectToScreen(targetX, 0, HERO_WORLD_Z, w, h, scratchShadowProj);
    if (tp.visible) {
      const rx = laneHalfWidth * 0.92 * tp.scale;
      const ry = rx * 0.34;
      const ringScale = Math.max(0.22, 1 - progress * 0.72);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(tp.x, tp.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(tp.x, tp.y, rx * ringScale, ry * ringScale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGroundShadows(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  operative: OperativeState,
  enemies: EnemyEntity[],
  projectiles: ProjectileEntity[]
) {
  ctx.save();

  const opProj = projectToScreen(operative.x, 0, HERO_WORLD_Z, w, h, scratchShadowProj);
  if (opProj.visible) {
    let jumpHeight = 0;
    if (operative.superCast) {
      const scT = Math.min(1, operative.superCast.elapsed / operative.superCast.duration);
      const sp = operative.superCast.spell;
      if (sp === 'orbital_cataclysm') {
        if (scT >= 0.18 && scT <= 0.74) {
          const lt = (scT - 0.18) / 0.56;
          jumpHeight = Math.sin(Math.min(1, lt * 1.1) * Math.PI * 0.88) * 142;
        }
      } else if (scT >= 0.42 && scT <= 0.72) {
        const peak =
          sp === 'meteor_impact'
            ? 178
            : sp === 'rift_drop'
            ? 132
            : sp === 'maelstrom_surge' ||
              sp === 'glacier_fall' ||
              sp === 'supernova_sun' ||
              sp === 'sakura_tempest' ||
              sp === 'chronos_overdrive' ||
              sp === 'eye_of_storm' ||
              sp === 'astral_cataclysm' ||
              sp === 'mycelium_bloom' ||
              sp === 'radiant_judgment' ||
              sp === 'phantom_broadside' ||
              sp === 'cathedral_nova' ||
              sp === 'jade_monsoon' ||
              sp === 'solstice_ring' ||
              sp === 'gorge_tempest' ||
              sp === 'totality_super' ||
              sp === 'lagoon_surge'
            ? 156
            : 148;
        jumpHeight = Math.sin(((scT - 0.42) / 0.3) * Math.PI) * peak;
      }
    } else if (operative.attackAnim?.spell === 'starfall') {
      const at = Math.min(1, operative.attackAnim.elapsed / operative.attackAnim.duration);
      jumpHeight = Math.sin(at * Math.PI) * 34;
    }
    const heightScale = 1 / (1 + jumpHeight * 0.0042);
    const r = 76 * opProj.scale * heightScale;
    ctx.fillStyle = `rgba(2, 6, 23, ${(0.65 * heightScale).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(opProj.x, opProj.y + 3, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enemies and bosses have zero ground shadow circles underneath them

  for (let i = 0; i < projectiles.length; i++) {
    const pr = projectiles[i];
    const p = projectToScreen(pr.x, 0, pr.z, w, h, scratchShadowProj);
    if (!p.visible) continue;
    const alpha = Math.max(0.12, 0.42 / (1 + pr.y * 0.005));
    const rx = 24 * p.scale;
    ctx.fillStyle = `rgba(2, 6, 23, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, rx * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawGroundRings(ctx: CanvasRenderingContext2D, w: number, h: number, rings: VfxRing[]) {
  if (rings.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    const p = projectToScreen(ring.x, 0, ring.z, w, h, scratchProj);
    if (!p.visible) continue;
    const t = ring.life / ring.maxLife;
    const alpha = Math.max(0, 1 - t);
    const rx = ring.radius * p.scale;
    const ry = rx * 0.36;

    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.5, ring.lineWidth * p.scale * (1 - t * 0.5));
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBodyMotionEnemyBeacons(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  enemies: EnemyEntity[]
) {
  if (enemies.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < enemies.length; i++) {
    const en = enemies[i];
    if (en.hp <= 0) continue;
    const p = projectToScreen(en.x, 0, en.z, w, h, scratchProj);
    if (!p.visible) continue;

    const sizeMult = en.isBoss ? 1.15 : en.worldHeight < 170 ? 1.38 : 1.25;
    const rx = Math.max(18, en.radius * sizeMult * p.scale);
    const ry = rx * 0.35;
    const pulse = 0.85 + Math.sin(timeSec * 6.5 + en.bobPhase) * 0.15;

    const glow = ctx.createRadialGradient(p.x, p.y, rx * 0.1, p.x, p.y, rx * 1.35);
    glow.addColorStop(0, `${en.accentColor}70`);
    glow.addColorStop(0.55, `${en.accentColor}28`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 1.35, ry * 1.35, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = en.accentColor;
    ctx.globalAlpha = 0.85 * pulse;
    ctx.lineWidth = Math.max(2, 3.6 * p.scale);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.58 * pulse;
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 0.64, ry * 0.64, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemySprite(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  sprite: ProcessedSprite,
  enemy: EnemyEntity,
  bodyMotionView = false
) {
  let swayX = 0;
  let stepLiftY = 0;
  let attackOffsetZ = 0;
  let tilt = 0;
  let scaleX = 1;
  let scaleY = 1;

  if (enemy.freezeTimer <= 0) {
    const pPhase = enemy.walkPhase;
    // Dedicated modern realistic locomotion for Chapter 01 roster
    if (enemy.kind === 'scrap_hound') {
      // Quadruped bounding gallop: airborne stretch, snapped front-paw landing compression
      const raw = Math.sin(pPhase);
      const lift = Math.max(0, raw + 0.28 * Math.sin(pPhase * 2 - 0.55));
      const impact = Math.max(0, -raw);
      stepLiftY = enemy.isAdvancing ? lift * 22 : Math.sin(timeSec * 2.8 + enemy.bobPhase) * 2;
      swayX = enemy.isAdvancing ? Math.cos(pPhase) * 6 : 0;
      tilt = enemy.isAdvancing
        ? Math.max(-0.22, Math.min(0.22, enemy.vx * 0.0021)) + Math.sin(pPhase * 0.5) * 0.025
        : 0;
      scaleY = enemy.isAdvancing ? 1 + lift * 0.065 - impact * 0.085 : 1 + Math.sin(timeSec * 3.6) * 0.018;
      scaleX = enemy.isAdvancing ? 1 - lift * 0.045 + impact * 0.065 : 1 - Math.sin(timeSec * 3.6) * 0.012;
    } else if (enemy.kind === 'siege_sapper') {
      // Agile cyber-breacher tactical combat run: crisp double-step bounce + forward counter-lean
      const dashing = enemy.chargeState === 'dash';
      if (enemy.isAdvancing) {
        const s = Math.sin(pPhase);
        const absS = Math.abs(s);
        const bounce = Math.pow(absS, 0.78);
        const plant = 1 - bounce;
        swayX = s * (dashing ? 9 : 6.5);
        stepLiftY = bounce * (dashing ? 5.5 : 3.5);
        tilt = s * (dashing ? 0.06 : 0.042) + Math.max(-0.14, Math.min(0.14, enemy.vx * 0.0014));
        scaleY = (dashing ? 0.96 : 1) - plant * 0.042 + bounce * 0.02;
        scaleX = (dashing ? 1.04 : 1) + plant * 0.03 - bounce * 0.014;
      } else {
        const breath = Math.sin(timeSec * 3.4 + enemy.bobPhase);
        scaleY = 1 + breath * 0.016;
        scaleX = 1 - breath * 0.01;
        tilt = Math.sin(timeSec * 1.9 + enemy.bobPhase) * 0.018;
      }
    } else if (enemy.kind === 'rail_turret') {
      // Rigid quad-leg hydraulic walker: crisp stepped shifts & locked pauses (zero rubberiness)
      if (enemy.isAdvancing) {
        const cycle = (pPhase / (Math.PI * 2)) % 1;
        const frac = cycle < 0 ? cycle + 1 : cycle;
        // 4-phase mechanical step: shift L -> plant -> shift R -> plant
        const stepEnv = (t: number) => {
          if (t < 0.22) return Math.sin((t / 0.22) * Math.PI);
          if (t < 0.5) return 0;
          if (t < 0.72) return -Math.sin(((t - 0.5) / 0.22) * Math.PI);
          return 0;
        };
        const st = stepEnv(frac);
        const absSt = Math.abs(st);
        swayX = st * 5.5;
        stepLiftY = absSt * 2;
        tilt = st * 0.026;
        const clunk = absSt < 0.05 ? -0.014 : 0;
        scaleY = 1 + clunk;
        scaleX = 1 - clunk * 0.6;
      } else {
        // Locked artillery firing stance with subtle target-scanning sweep
        tilt = Math.sin(timeSec * 1.3 + enemy.bobPhase) * 0.022;
      }
    } else if (enemy.kind === 'golem') {
      // Massive horned shock-brawler: heavy asymmetrical slam-and-hold lumber
      if (enemy.isAdvancing) {
        const s = Math.sin(pPhase);
        const shaped = Math.sign(s) * Math.pow(Math.abs(s), 0.72);
        const lift = Math.pow(Math.abs(s), 0.68);
        const slam = 1 - lift;
        swayX = shaped * 10;
        stepLiftY = lift * 3.5;
        tilt = shaped * 0.056;
        scaleY = 1 - slam * 0.05 + lift * 0.018;
        scaleX = 1 + slam * 0.038 - lift * 0.012;
      } else {
        const breath = Math.sin(timeSec * 2.6 + enemy.bobPhase);
        scaleY = 1 + breath * 0.024;
        scaleX = 1 - breath * 0.016;
      }
    } else if (enemy.kind === 'iron_juggernaut') {
      // Colossal twin-hammer titan dreadnought march: deliberate pause-and-slam stomp
      if (enemy.isAdvancing) {
        const s = Math.sin(pPhase);
        const shaped = Math.sign(s) * Math.pow(Math.abs(s), 0.65);
        const lift = Math.pow(Math.abs(s), 0.62);
        const slam = 1 - lift;
        swayX = shaped * 11;
        stepLiftY = lift * 3;
        tilt = shaped * 0.046;
        scaleY = 1 - slam * 0.045 + lift * 0.014;
        scaleX = 1 + slam * 0.034 - lift * 0.01;
      } else {
        const breath = Math.sin(timeSec * 2.1 + enemy.bobPhase);
        scaleY = 1 + breath * 0.02;
        scaleX = 1 - breath * 0.014;
        tilt = Math.sin(timeSec * 1.1) * 0.014;
      }
    } else if (
      enemy.kind === 'drone' ||
      enemy.kind === 'wasp' ||
      enemy.kind === 'phase_mite' ||
      enemy.kind === 'locust_skiff'
    ) {
      // Aerodynamic winged flyer: smooth straight-in glide + wingbeat lift + tight banking
      const beatFreq = enemy.kind === 'wasp' ? 16 : enemy.kind === 'phase_mite' ? 13.5 : 10.5;
      stepLiftY = Math.sin(pPhase * 1.15 + enemy.bobPhase) * 18 + Math.sin(pPhase * 2.3 + enemy.bobPhase) * 4;
      swayX = Math.sin(pPhase * 0.6 + enemy.bobPhase) * (enemy.kind === 'wasp' ? 4 : 6);
      tilt = Math.max(-0.22, Math.min(0.22, enemy.vx * 0.0018)) + Math.sin(timeSec * 3.8 + enemy.bobPhase) * 0.025;
      const beat = Math.sin(timeSec * beatFreq + enemy.bobPhase);
      scaleX = 1 + beat * 0.032;
      scaleY = 1 - beat * 0.022;
    } else if (enemy.kind === 'ash_beetle' || enemy.kind === 'magma_spitter') {
      // Multi-legged armored crawler: firmly grounded feet, low steady hydraulic scuttle
      if (enemy.isAdvancing) {
        const s = Math.sin(pPhase);
        const absS = Math.abs(s);
        swayX = s * (enemy.kind === 'ash_beetle' ? 4.5 : 5);
        stepLiftY = absS * 2.5;
        tilt = s * 0.025;
        scaleY = 1 - (1 - absS) * 0.022;
        scaleX = 1 + (1 - absS) * 0.016;
      } else {
        const breath = Math.sin(timeSec * 2.8 + enemy.bobPhase);
        scaleY = 1 + breath * 0.014;
      }
    } else if (enemy.kind === 'nanite_swarm' || enemy.kind === 'pollen_carrier') {
      // Orbital hover sphere: poised floating bob with gentle pitch-roll
      stepLiftY = Math.sin(timeSec * 3.4 + enemy.bobPhase) * 16;
      swayX = Math.cos(timeSec * 1.9 + enemy.bobPhase) * 6;
      tilt = Math.max(-0.14, Math.min(0.14, enemy.vx * 0.0014)) + Math.sin(timeSec * 2.4 + enemy.bobPhase) * 0.03;
      const pulse = Math.sin(timeSec * 5.2 + enemy.bobPhase);
      scaleX = 1 + pulse * 0.028;
      scaleY = 1 - pulse * 0.02;
    } else if (enemy.kind === 'pulse_valkyrie') {
      // Airborne winged valkyrie: smooth forward flight + wingbeat hover
      stepLiftY = Math.sin(timeSec * 3.1 + enemy.bobPhase) * 18 + Math.sin(pPhase * 0.75) * 6;
      swayX = Math.sin(timeSec * 1.65 + enemy.bobPhase) * 6;
      tilt =
        Math.max(-0.2, Math.min(0.2, enemy.vx * 0.0018)) +
        Math.sin(timeSec * 2.2 + enemy.bobPhase) * 0.025;
      scaleY = 1 + Math.sin(timeSec * 3.8 + enemy.bobPhase) * 0.02;
    } else if (enemy.kind === 'wyrm') {
      // Powered dragon wingbeat thrust: vertical surge, banking lean, and chest expansion
      const beatPhase = timeSec * 6.4 + enemy.bobPhase;
      const beat = Math.sin(beatPhase);
      stepLiftY = beat * 24 + Math.sin(pPhase * 0.85) * 8;
      swayX = Math.sin(pPhase * 0.6 + enemy.bobPhase) * 8;
      tilt = Math.max(-0.18, Math.min(0.18, enemy.vx * 0.0013)) + Math.sin(pPhase * 0.6) * 0.028;
      scaleX = 1 + beat * 0.032;
      scaleY = 1 - beat * 0.022;
    } else if (enemy.kind === 'archon') {
      // Propulsive void-hover boss: rhythmic plasma surge, forward banking, and energetic rise-fall
      const surge = Math.sin(pPhase);
      stepLiftY = Math.sin(pPhase * 1.15 + enemy.bobPhase) * 14 + Math.cos(timeSec * 3.2) * 4;
      swayX = surge * 10;
      tilt = Math.max(-0.15, Math.min(0.15, enemy.vx * 0.0012)) + surge * 0.036;
      const pulse = Math.sin(pPhase * 2);
      scaleY = 1 + pulse * 0.026;
      scaleX = 1 - pulse * 0.018;
    } else if (enemy.role === 'tank' || (enemy.isBoss && enemy.pattern === 'march')) {
      // Grounded heavy mech: planted foot stays glued on the floor while stepping leg lifts
      if (enemy.isAdvancing) {
        const s = Math.sin(pPhase);
        const shaped = Math.sign(s) * Math.pow(Math.abs(s), 0.72);
        const lift = Math.pow(Math.abs(s), 0.68);
        const slam = 1 - lift;
        swayX = shaped * 8.5;
        stepLiftY = lift * 2.5;
        tilt = shaped * 0.045;
        scaleY = 1 - slam * 0.042 + lift * 0.015;
        scaleX = 1 + slam * 0.03 - lift * 0.01;
      } else {
        const breath = Math.sin(timeSec * 3.0 + enemy.bobPhase);
        scaleY = 1 + breath * 0.02;
        scaleX = 1 - breath * 0.014;
      }
    } else if (
      enemy.role === 'runner' ||
      enemy.role === 'flanker' ||
      enemy.kind === 'wraith' ||
      enemy.kind === 'echo_phantom' ||
      enemy.kind === 'flare_lancer' ||
      enemy.kind === 'thorn_sniper' ||
      enemy.kind === 'ion_marksman'
    ) {
      // Grounded agile walker: minimal vertical lift so planted foot stays solidly on the floor
      if (enemy.isAdvancing) {
        const s = Math.sin(pPhase);
        const absS = Math.abs(s);
        const bounce = Math.pow(absS, 0.8);
        const plant = 1 - bounce;
        swayX = s * (enemy.role === 'ranged' ? 5 : 6.5);
        stepLiftY = bounce * (enemy.role === 'ranged' ? 2 : 3);
        tilt = s * 0.034 + Math.max(-0.14, Math.min(0.14, enemy.vx * 0.0014));
        scaleY = 1 - plant * 0.036 + bounce * 0.015;
        scaleX = 1 + plant * 0.024 - bounce * 0.01;
      } else {
        const breath = Math.sin(timeSec * 3.1 + enemy.bobPhase);
        scaleY = 1 + breath * 0.016;
        scaleX = 1 - breath * 0.01;
      }
    } else {
      stepLiftY = Math.sin(timeSec * 3.0 + enemy.bobPhase) * (enemy.isBoss ? 18 : 13);
      tilt = Math.max(-0.14, Math.min(0.14, enemy.vx * 0.0015));
      scaleX = 1 + Math.sin(timeSec * 4.2 + enemy.bobPhase) * 0.03;
    }

    // Wind-up anticipation & explosive forward strike lunge / ranged recoil kick
    const windup = Math.max(0, Math.min(1, enemy.attackWindup ?? 0));
    if (windup > 0 && (enemy.attackAnimTimer ?? 0) <= 0) {
      if (enemy.pattern === 'stop-fire') {
        attackOffsetZ += windup * 18;
        scaleY *= 1 - windup * 0.05;
        scaleX *= 1 + windup * 0.04;
      } else {
        attackOffsetZ += windup * 32;
        stepLiftY += enemy.baseY > 0 ? windup * 20 : -windup * 3;
        scaleY *= 1 - windup * 0.085;
        scaleX *= 1 + windup * 0.07;
        tilt -= Math.sign(enemy.x || 1) * windup * 0.075;
      }
    }

    if (enemy.attackAnimTimer && enemy.attackAnimTimer > 0) {
      const dur = Math.max(0.1, enemy.attackAnimDuration || 0.48);
      const rem = Math.max(0, Math.min(1, enemy.attackAnimTimer / dur));
      if (enemy.pattern === 'stop-fire') {
        const kick = Math.sin(rem * Math.PI);
        attackOffsetZ += kick * 36;
        scaleX *= 1 + kick * 0.07;
        scaleY *= 1 - kick * 0.06;
        tilt += Math.sin(rem * Math.PI) * 0.055;
      } else {
        // Fast forward pounce (first 38% of duration) followed by crisp snap-back
        const surge =
          rem > 0.62
            ? Math.sin(((1 - rem) / 0.38) * Math.PI * 0.5)
            : Math.pow(rem / 0.62, 1.35);
        const strikeDist = enemy.isBoss ? 140 : 128;
        attackOffsetZ -= surge * strikeDist;
        swayX += -Math.sign(enemy.x || 0) * surge * 26;
        stepLiftY += (enemy.baseY > 0 ? -26 : 12) * surge;
        tilt += Math.sign(enemy.x || 1) * surge * 0.14;
        scaleY *= 1 + surge * 0.09;
        scaleX *= 1 + surge * 0.05;
      }
    }
  }

  const p = projectToScreen(
    enemy.x + swayX,
    enemy.y + stepLiftY,
    enemy.z + attackOffsetZ,
    w,
    h,
    scratchProj
  );
  if (!p.visible) return;

  const baseScaleMult = enemy.scaleMultiplier ?? 1;
  const bodyMotionBoost = bodyMotionView
    ? enemy.isBoss
      ? 1.16
      : enemy.worldHeight < 170
      ? 1.42
      : 1.28
    : 1;
  const scaleMult = baseScaleMult * bodyMotionBoost;
  const drawH = enemy.worldHeight * scaleMult * p.scale;
  const drawW = drawH * (sprite.width / sprite.height);

  const isStatusOverlay = enemy.hitFlashTimer > 0 || enemy.freezeTimer > 0;
  const chosenCanvas =
    enemy.hitFlashTimer > 0
      ? sprite.flash
      : enemy.freezeTimer > 0
      ? sprite.frozen
      : sprite.normal;

  ctx.save();
  ctx.translate(p.x, p.y);
  if (tilt !== 0) ctx.rotate(tilt);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);

  const anchorOffset = drawH * sprite.footAnchorYRatio;
  const useWingRig =
    enemy.freezeTimer <= 0 &&
    (enemy.kind === 'drone' ||
      enemy.kind === 'phase_mite' ||
      enemy.kind === 'wasp' ||
      enemy.kind === 'wyrm' ||
      enemy.kind === 'locust_skiff' ||
      enemy.kind === 'pulse_valkyrie');

  const useTurretRig =
    enemy.freezeTimer <= 0 &&
    (enemy.kind === 'rail_turret' ||
      enemy.kind === 'ash_beetle' ||
      enemy.kind === 'magma_spitter');

  const useHoverRig =
    enemy.freezeTimer <= 0 &&
    (enemy.kind === 'archon' ||
      enemy.kind === 'pollen_carrier' ||
      enemy.kind === 'nanite_swarm');

  const useSplitLegRig =
    enemy.freezeTimer <= 0 && !useWingRig && !useTurretRig && !useHoverRig;

  const originX = -drawW * 0.5;
  const originY = -anchorOffset;
  const toX = (rx: number) => originX + drawW * rx;
  const toY = (ry: number) => originY + drawH * ry;

  // Body Motion Distance Aid: bright backdrop aura + luminous silhouette rim behind sprite
  if (bodyMotionView) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const centerY = originY + drawH * 0.48;
    const auraR = Math.max(drawW, drawH) * 0.66;
    const auraGrad = ctx.createRadialGradient(0, centerY, auraR * 0.14, 0, centerY, auraR);
    auraGrad.addColorStop(0, `${enemy.accentColor}58`);
    auraGrad.addColorStop(0.58, `${enemy.accentColor}24`);
    auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, centerY, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Expanded bright silhouette rim so dark enemies pop against dark arena backdrops
    const rimPad = Math.max(2.5, Math.min(drawW, drawH) * 0.045);
    ctx.globalAlpha = 0.36;
    ctx.drawImage(sprite.flash, originX - rimPad, originY - rimPad, drawW + rimPad * 2, drawH + rimPad * 2);
    ctx.restore();
  }

  if (useWingRig) {
    // Real-time 3-part hinged wing flap rig with wingBottomY protection so lower legs/weapons stay solid
    const wingCfg =
      enemy.kind === 'drone'
        ? { left: 0.3, right: 0.7, bottomY: 1.0, hingeY: 0.38, speed: 9.5, amp: 0.24 }
        : enemy.kind === 'phase_mite'
        ? { left: 0.3, right: 0.7, bottomY: 0.62, hingeY: 0.36, speed: 13.5, amp: 0.26 }
        : enemy.kind === 'wasp'
        ? { left: 0.32, right: 0.68, bottomY: 0.6, hingeY: 0.34, speed: 16.0, amp: 0.28 }
        : enemy.kind === 'wyrm'
        ? { left: 0.33, right: 0.67, bottomY: 0.66, hingeY: 0.38, speed: 6.4, amp: 0.27 }
        : enemy.kind === 'locust_skiff'
        ? { left: 0.3, right: 0.7, bottomY: 0.62, hingeY: 0.38, speed: 12.5, amp: 0.26 }
        : { left: 0.31, right: 0.69, bottomY: 0.46, hingeY: 0.27, speed: 7.2, amp: 0.16 };

    const flap = Math.sin(timeSec * wingCfg.speed + enemy.bobPhase);
    const hingeYPos = toY(wingCfg.hingeY);

    const drawWing = (side: -1 | 1) => {
      const hingeX = side === -1 ? toX(wingCfg.left + 0.04) : toX(wingCfg.right - 0.04);
      ctx.save();
      ctx.translate(hingeX, hingeYPos);
      ctx.rotate(side * flap * wingCfg.amp);
      ctx.scale(1 - Math.max(0, -flap) * 0.12, 1 + flap * 0.05);
      ctx.translate(-hingeX, -hingeYPos);

      ctx.beginPath();
      if (side === -1) {
        ctx.rect(toX(0), toY(0), toX(wingCfg.left + 0.015) - toX(0), toY(wingCfg.bottomY) - toY(0));
      } else {
        ctx.rect(
          toX(wingCfg.right - 0.015),
          toY(0),
          toX(1) - toX(wingCfg.right - 0.015),
          toY(wingCfg.bottomY) - toY(0)
        );
      }
      ctx.closePath();
      ctx.clip();

      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      if (!isStatusOverlay && flap < -0.15) {
        ctx.globalAlpha = Math.min(0.28, (-flap - 0.15) * 0.35);
        ctx.drawImage(sprite.shade, originX, originY, drawW, drawH);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    };

    // Draw wings behind body so shoulders/weapons/legs remain crisp and intact
    drawWing(-1);
    drawWing(1);

    ctx.save();
    ctx.beginPath();
    if (wingCfg.bottomY < 1.0) {
      // Inverted-T clip: center torso + full-width lower legs/weapons stay 100% locked
      ctx.moveTo(toX(wingCfg.left - 0.01), toY(0));
      ctx.lineTo(toX(wingCfg.right + 0.01), toY(0));
      ctx.lineTo(toX(wingCfg.right + 0.01), toY(wingCfg.bottomY - 0.012));
      ctx.lineTo(toX(1), toY(wingCfg.bottomY - 0.012));
      ctx.lineTo(toX(1), toY(1));
      ctx.lineTo(toX(0), toY(1));
      ctx.lineTo(toX(0), toY(wingCfg.bottomY - 0.012));
      ctx.lineTo(toX(wingCfg.left - 0.01), toY(wingCfg.bottomY - 0.012));
    } else {
      ctx.rect(
        toX(wingCfg.left - 0.01),
        toY(0),
        toX(wingCfg.right + 0.01) - toX(wingCfg.left - 0.01),
        drawH
      );
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
    ctx.restore();
  } else if (useTurretRig) {
    // True 2.5D decoupled turret/carapace over stepping outer spider legs
    const tCfg =
      enemy.kind === 'ash_beetle'
        ? { splitY: 0.49, headLeftX: 0.3, headRightX: 0.7, headBottomY: 0.89, lift: 0.06, drop: 0.028 }
        : enemy.kind === 'magma_spitter'
        ? { splitY: 0.56, headLeftX: 0.26, headRightX: 0.74, headBottomY: 0.76, lift: 0.056, drop: 0.026 }
        : { splitY: 0.51, headLeftX: 0, headRightX: 1, headBottomY: 0.51, lift: 0.055, drop: 0.025 };

    const hasCenterHead = tCfg.headBottomY > tCfg.splitY && tCfg.headLeftX > 0;
    const dyLeg = toY(tCfg.splitY);
    const yTop = Math.max(0, tCfg.splitY - 0.015);
    const stride = enemy.isAdvancing ? Math.sin(enemy.walkPhase) : 0;

    const drawSpiderLegHalf = (side: -1 | 1, adv: number) => {
      const liftY = Math.max(0, -adv) * drawH * tCfg.lift;
      const dropY = Math.max(0, adv) * drawH * tCfg.drop;
      const lScale = 1 + adv * 0.068;

      ctx.save();
      ctx.translate(side * drawW * 0.015 * Math.max(0, adv), dyLeg + dropY - liftY);
      ctx.scale(lScale, 1 + adv * 0.042);
      ctx.translate(0, -dyLeg);

      ctx.beginPath();
      if (side === -1) {
        const rightEdge = hasCenterHead ? tCfg.headLeftX + 0.012 : 0.508;
        ctx.rect(toX(0), toY(yTop), toX(rightEdge) - toX(0), toY(1) - toY(yTop));
      } else {
        const leftEdge = hasCenterHead ? tCfg.headRightX - 0.012 : 0.492;
        ctx.rect(toX(leftEdge), toY(yTop), toX(1) - toX(leftEdge), toY(1) - toY(yTop));
      }
      ctx.closePath();
      ctx.clip();

      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      if (!isStatusOverlay && adv < -0.1) {
        ctx.globalAlpha = Math.min(0.32, (-adv - 0.1) * 0.36);
        ctx.drawImage(sprite.shade, originX, originY, drawW, drawH);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    };

    if (stride >= 0) {
      drawSpiderLegHalf(1, -stride);
      drawSpiderLegHalf(-1, stride);
    } else {
      drawSpiderLegHalf(-1, stride);
      drawSpiderLegHalf(1, -stride);
    }

    const turretYawOffset = enemy.isAdvancing
      ? -swayX * 0.18 * p.scale
      : Math.sin(timeSec * 1.4 + enemy.bobPhase) * drawW * 0.028;

    ctx.save();
    ctx.rotate(-tilt * 0.8);
    ctx.translate(turretYawOffset, -anchorOffset * 0.012);
    ctx.beginPath();
    if (hasCenterHead) {
      // T-shape keeps carapace + hanging glowing mandibles/front cannon intact as one solid piece
      ctx.moveTo(toX(0), toY(0));
      ctx.lineTo(toX(1), toY(0));
      ctx.lineTo(toX(1), toY(tCfg.splitY + 0.012));
      ctx.lineTo(toX(tCfg.headRightX), toY(tCfg.splitY + 0.012));
      ctx.lineTo(toX(tCfg.headRightX), toY(tCfg.headBottomY));
      ctx.lineTo(toX(tCfg.headLeftX), toY(tCfg.headBottomY));
      ctx.lineTo(toX(tCfg.headLeftX), toY(tCfg.splitY + 0.012));
      ctx.lineTo(toX(0), toY(tCfg.splitY + 0.012));
    } else {
      ctx.rect(originX, originY, drawW, toY(tCfg.splitY + 0.015) - originY);
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
    ctx.restore();
  } else if (useHoverRig) {
    if (enemy.kind === 'nanite_swarm') {
      // Outer razor-shard ring counter-rotates dynamically around breathing plasma core
      const cy = toY(0.5);
      const rCore = Math.min(drawW, drawH) * 0.23;
      const spin = Math.sin(timeSec * 1.6 + enemy.bobPhase) * 0.24 + timeSec * 0.55;

      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(spin);
      ctx.translate(0, -cy);
      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      ctx.restore();

      const corePulse = 1 + Math.sin(timeSec * 6.5 + enemy.bobPhase) * 0.09;
      ctx.save();
      ctx.translate(0, cy);
      ctx.scale(corePulse, corePulse);
      ctx.translate(0, -cy);
      ctx.beginPath();
      ctx.arc(0, cy, rCore, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      ctx.restore();
    } else if (enemy.kind === 'pollen_carrier') {
      // 4 brass stabilizer paddles pulse/tilt around steady glowing bio-core sphere
      const osc = Math.sin(timeSec * 4.8 + enemy.bobPhase);
      const drawWingSide = (side: -1 | 1) => {
        ctx.save();
        ctx.translate(side * drawW * 0.015, osc * drawH * 0.025 * side);
        ctx.rotate(side * osc * 0.065);
        ctx.beginPath();
        if (side === -1) {
          ctx.rect(toX(0), toY(0), toX(0.24) - toX(0), drawH);
        } else {
          ctx.rect(toX(0.76), toY(0), toX(1) - toX(0.76), drawH);
        }
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
        ctx.restore();
      };
      drawWingSide(-1);
      drawWingSide(1);
      ctx.save();
      ctx.beginPath();
      ctx.rect(toX(0.22), toY(0), toX(0.78) - toX(0.22), drawH);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      ctx.restore();
    } else if (enemy.kind === 'archon') {
      // Void-core torso surges powerfully in sync with walkPhase above pulsing plasma halo pedestal
      const ringOsc = Math.sin(enemy.walkPhase * 1.15);
      const secondaryOsc = Math.cos(timeSec * 3.8 + enemy.bobPhase);
      const splitY = 0.74;
      const ringPivotY = toY(0.86);

      ctx.save();
      ctx.translate(0, ringPivotY);
      ctx.scale(1 + ringOsc * 0.065 + secondaryOsc * 0.02, 1 - ringOsc * 0.035);
      ctx.translate(-ringOsc * drawW * 0.024, -ringPivotY);
      ctx.beginPath();
      ctx.rect(toX(0), toY(splitY - 0.015), drawW, toY(1) - toY(splitY - 0.015));
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      ctx.restore();

      ctx.save();
      ctx.translate(ringOsc * drawW * 0.028, -Math.abs(ringOsc) * drawH * 0.032);
      ctx.rotate(-ringOsc * 0.045);
      ctx.beginPath();
      ctx.rect(toX(0), toY(0), drawW, toY(splitY + 0.015) - toY(0));
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      ctx.restore();
    }
  } else if (useSplitLegRig) {
    // Articulated 2.5D split-leg gait with anatomical arm/weapon/shield exclusion masks
    const rig =
      enemy.kind === 'golem'
        ? {
            splitY: 0.59,
            armBottomY: 0.735,
            legLeftX: 0.245,
            legRightX: 0.755,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.085,
            shade: 0.3,
            twist: 0.024,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'iron_juggernaut'
        ? {
            splitY: 0.56,
            armBottomY: 0.905,
            legLeftX: 0.265,
            legRightX: 0.735,
            lift: 0.068,
            drop: 0.036,
            scaleZ: 0.095,
            shade: 0.32,
            twist: 0.026,
            outX: 0.013,
            torsoShiftX: 0.011,
          }
        : enemy.kind === 'siege_sapper'
        ? {
            splitY: 0.49,
            armBottomY: 0.635,
            legLeftX: 0.2,
            legRightX: 0.74,
            lift: 0.072,
            drop: 0.038,
            scaleZ: 0.095,
            shade: 0.34,
            twist: 0.032,
            outX: 0.016,
            torsoShiftX: 0.012,
          }
        : enemy.kind === 'scrap_hound'
        ? {
            splitY: 0.55,
            armBottomY: 0.55,
            legLeftX: 0,
            legRightX: 1,
            lift: 0.085,
            drop: 0.045,
            scaleZ: 0.11,
            shade: 0.36,
            twist: 0.032,
            outX: 0.024,
            torsoShiftX: 0.02,
          }
        : enemy.kind === 'wraith'
        ? {
            splitY: 0.56,
            armBottomY: 0.78,
            legLeftX: 0.3,
            legRightX: 0.7,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.085,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'echo_phantom'
        ? {
            splitY: 0.56,
            armBottomY: 0.88,
            legLeftX: 0.32,
            legRightX: 0.68,
            lift: 0.068,
            drop: 0.034,
            scaleZ: 0.095,
            shade: 0.32,
            twist: 0.024,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'stalker'
        ? {
            splitY: 0.55,
            armBottomY: 0.55,
            legLeftX: 0,
            legRightX: 1,
            lift: 0.072,
            drop: 0.036,
            scaleZ: 0.098,
            shade: 0.34,
            twist: 0.028,
            outX: 0.016,
            torsoShiftX: 0.012,
          }
        : enemy.kind === 'prism_warden'
        ? {
            splitY: 0.54,
            armBottomY: 0.8,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.055,
            drop: 0.032,
            scaleZ: 0.085,
            shade: 0.32,
            twist: 0.024,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'strider'
        ? {
            splitY: 0.55,
            armBottomY: 0.7,
            legLeftX: 0.29,
            legRightX: 0.71,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.088,
            shade: 0.32,
            twist: 0.024,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'flare_lancer'
        ? {
            splitY: 0.55,
            armBottomY: 0.86,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.068,
            drop: 0.034,
            scaleZ: 0.092,
            shade: 0.32,
            twist: 0.028,
            outX: 0.012,
            torsoShiftX: 0.011,
          }
        : enemy.kind === 'briar_runner'
        ? {
            splitY: 0.57,
            armBottomY: 0.8,
            legLeftX: 0.22,
            legRightX: 0.78,
            lift: 0.078,
            drop: 0.04,
            scaleZ: 0.1,
            shade: 0.34,
            twist: 0.03,
            outX: 0.014,
            torsoShiftX: 0.012,
          }
        : enemy.kind === 'thorn_sniper'
        ? {
            splitY: 0.55,
            armBottomY: 0.68,
            legLeftX: 0.26,
            legRightX: 0.78,
            lift: 0.06,
            drop: 0.03,
            scaleZ: 0.085,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.008,
          }
        : enemy.kind === 'moss_colossus'
        ? {
            splitY: 0.59,
            armBottomY: 0.83,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.056,
            drop: 0.032,
            scaleZ: 0.082,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'overgrowth_sovereign'
        ? {
            splitY: 0.58,
            armBottomY: 0.83,
            legLeftX: 0.26,
            legRightX: 0.74,
            lift: 0.068,
            drop: 0.036,
            scaleZ: 0.092,
            shade: 0.32,
            twist: 0.025,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'omega_sovereign'
        ? {
            splitY: 0.54,
            armBottomY: 0.88,
            legLeftX: 0.28,
            legRightX: 0.7,
            lift: 0.068,
            drop: 0.036,
            scaleZ: 0.095,
            shade: 0.32,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'depth_crusher'
        ? {
            splitY: 0.58,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.056,
            drop: 0.032,
            scaleZ: 0.084,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'leviathan_core'
        ? {
            splitY: 0.57,
            armBottomY: 0.86,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.066,
            drop: 0.036,
            scaleZ: 0.094,
            shade: 0.32,
            twist: 0.024,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'glacier_arbiter'
        ? {
            splitY: 0.54,
            armBottomY: 0.66,
            legLeftX: 0.24,
            legRightX: 0.76,
            lift: 0.06,
            drop: 0.03,
            scaleZ: 0.086,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.008,
          }
        : enemy.kind === 'tundra_ram'
        ? {
            splitY: 0.58,
            armBottomY: 0.84,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.056,
            drop: 0.032,
            scaleZ: 0.084,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'borealis_titan'
        ? {
            splitY: 0.56,
            armBottomY: 0.85,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.068,
            drop: 0.036,
            scaleZ: 0.095,
            shade: 0.32,
            twist: 0.025,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'sandstone_colossus'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.056,
            drop: 0.032,
            scaleZ: 0.086,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'helios_pharaoh'
        ? {
            splitY: 0.56,
            armBottomY: 0.86,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.068,
            drop: 0.036,
            scaleZ: 0.096,
            shade: 0.32,
            twist: 0.024,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'tengu_gunner'
        ? {
            splitY: 0.55,
            armBottomY: 0.72,
            legLeftX: 0.26,
            legRightX: 0.74,
            lift: 0.068,
            drop: 0.034,
            scaleZ: 0.088,
            shade: 0.3,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'oni_warden'
        ? {
            splitY: 0.57,
            armBottomY: 0.85,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.056,
            drop: 0.032,
            scaleZ: 0.086,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'shogun_ronin'
        ? {
            splitY: 0.56,
            armBottomY: 0.86,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.07,
            drop: 0.038,
            scaleZ: 0.098,
            shade: 0.33,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'rivet_gunner'
        ? {
            splitY: 0.55,
            armBottomY: 0.72,
            legLeftX: 0.26,
            legRightX: 0.74,
            lift: 0.064,
            drop: 0.032,
            scaleZ: 0.086,
            shade: 0.3,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'boiler_golem'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.056,
            drop: 0.032,
            scaleZ: 0.088,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'chronos_architect'
        ? {
            splitY: 0.56,
            armBottomY: 0.86,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.07,
            drop: 0.038,
            scaleZ: 0.098,
            shade: 0.33,
            twist: 0.024,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'arc_lancer'
        ? {
            splitY: 0.54,
            armBottomY: 0.7,
            legLeftX: 0.26,
            legRightX: 0.74,
            lift: 0.068,
            drop: 0.034,
            scaleZ: 0.088,
            shade: 0.3,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'thunder_brute'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.056,
            drop: 0.032,
            scaleZ: 0.088,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'tempest_sovereign'
        ? {
            splitY: 0.56,
            armBottomY: 0.86,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.072,
            drop: 0.038,
            scaleZ: 0.098,
            shade: 0.33,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'orrery_mage'
        ? {
            splitY: 0.56,
            armBottomY: 0.68,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.06,
            drop: 0.03,
            scaleZ: 0.082,
            shade: 0.28,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'eclipse_knight'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.09,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'eclipse_monarch'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.072,
            drop: 0.038,
            scaleZ: 0.098,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'cap_shaman'
        ? {
            splitY: 0.56,
            armBottomY: 0.68,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.06,
            drop: 0.03,
            scaleZ: 0.082,
            shade: 0.28,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'lichen_brute'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.09,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'mycelial_warden'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.072,
            drop: 0.038,
            scaleZ: 0.098,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'choir_arbiter'
        ? {
            splitY: 0.56,
            armBottomY: 0.68,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.06,
            drop: 0.03,
            scaleZ: 0.082,
            shade: 0.28,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'sun_templar'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.09,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'dawn_seraphim'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.072,
            drop: 0.038,
            scaleZ: 0.098,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'corsair_gunner'
        ? {
            splitY: 0.56,
            armBottomY: 0.68,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.06,
            drop: 0.03,
            scaleZ: 0.082,
            shade: 0.28,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'anchor_brute'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.09,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'dread_admiral'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.072,
            drop: 0.038,
            scaleZ: 0.098,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'quartz_arbalest'
        ? {
            splitY: 0.56,
            armBottomY: 0.68,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.062,
            drop: 0.03,
            scaleZ: 0.084,
            shade: 0.28,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'geode_juggernaut'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.092,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'crystal_sovereign'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.074,
            drop: 0.038,
            scaleZ: 0.1,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'bamboo_marksman'
        ? {
            splitY: 0.56,
            armBottomY: 0.68,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.062,
            drop: 0.03,
            scaleZ: 0.084,
            shade: 0.28,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'terracotta_warden'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.092,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'jade_emperor'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.074,
            drop: 0.038,
            scaleZ: 0.1,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'sextant_sage'
        ? {
            splitY: 0.56,
            armBottomY: 0.68,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.062,
            drop: 0.03,
            scaleZ: 0.084,
            shade: 0.28,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'meridian_titan'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.092,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'astrolabe_monarch'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.074,
            drop: 0.038,
            scaleZ: 0.1,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'mesa_archer'
        ? {
            splitY: 0.56,
            armBottomY: 0.68,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.062,
            drop: 0.03,
            scaleZ: 0.084,
            shade: 0.28,
            twist: 0.024,
            outX: 0.011,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'canyon_golem'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.092,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'canyon_sovereign'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.074,
            drop: 0.038,
            scaleZ: 0.1,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'umbra_duelist'
        ? {
            splitY: 0.55,
            armBottomY: 0.7,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.068,
            drop: 0.032,
            scaleZ: 0.088,
            shade: 0.3,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'corona_bastion'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.094,
            shade: 0.33,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'eclipse_archon'
        ? {
            splitY: 0.58,
            armBottomY: 0.84,
            legLeftX: 0.29,
            legRightX: 0.71,
            lift: 0.074,
            drop: 0.038,
            scaleZ: 0.102,
            shade: 0.35,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'coral_harpooner'
        ? {
            splitY: 0.55,
            armBottomY: 0.69,
            legLeftX: 0.27,
            legRightX: 0.73,
            lift: 0.068,
            drop: 0.032,
            scaleZ: 0.088,
            shade: 0.3,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'shell_colossus'
        ? {
            splitY: 0.57,
            armBottomY: 0.82,
            legLeftX: 0.28,
            legRightX: 0.72,
            lift: 0.058,
            drop: 0.032,
            scaleZ: 0.094,
            shade: 0.32,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.009,
          }
        : enemy.kind === 'coral_empress'
        ? {
            splitY: 0.57,
            armBottomY: 0.84,
            legLeftX: 0.29,
            legRightX: 0.71,
            lift: 0.074,
            drop: 0.038,
            scaleZ: 0.102,
            shade: 0.34,
            twist: 0.026,
            outX: 0.012,
            torsoShiftX: 0.01,
          }
        : enemy.kind === 'vector_blade'
        ? {
            splitY: 0.54,
            armBottomY: 0.85,
            legLeftX: 0.26,
            legRightX: 0.74,
            lift: 0.076,
            drop: 0.038,
            scaleZ: 0.098,
            shade: 0.34,
            twist: 0.028,
            outX: 0.012,
            torsoShiftX: 0.011,
          }
        : enemy.kind === 'ion_marksman'
        ? {
            splitY: 0.53,
            armBottomY: 0.63,
            legLeftX: 0.22,
            legRightX: 0.78,
            lift: 0.06,
            drop: 0.03,
            scaleZ: 0.084,
            shade: 0.3,
            twist: 0.022,
            outX: 0.01,
            torsoShiftX: 0.008,
          }
        : enemy.kind === 'aegis_sentinel'
        ? {
            splitY: 0.59,
            armBottomY: 0.82,
            legLeftX: 0.3,
            legRightX: 0.7,
            lift: 0.054,
            drop: 0.03,
            scaleZ: 0.082,
            shade: 0.3,
            twist: 0.02,
            outX: 0.009,
            torsoShiftX: 0.008,
          }
        : {
            splitY: 0.56,
            armBottomY: 0.56,
            legLeftX: 0,
            legRightX: 1,
            lift: 0.062,
            drop: 0.036,
            scaleZ: 0.09,
            shade: 0.32,
            twist: 0.03,
            outX: 0.016,
            torsoShiftX: 0.012,
          };

    const hasHangingArms = rig.armBottomY > rig.splitY && (rig.legLeftX > 0 || rig.legRightX < 1);
    const dyLeg = toY(rig.splitY);
    const overlapY = 0.014;
    const overlapX = 0.008;
    const stride = enemy.isAdvancing ? Math.sin(enemy.walkPhase) : 0;

    const drawLegHalf = (side: -1 | 1, adv: number) => {
      const legScale = 1 + adv * rig.scaleZ;
      const liftY = Math.max(0, -adv) * drawH * rig.lift;
      const dropY = Math.max(0, adv) * drawH * rig.drop;
      const shiftX = side * adv * drawW * rig.outX;
      const yTop = Math.max(0, rig.splitY - overlapY);

      ctx.save();
      ctx.translate(shiftX, dyLeg + dropY - liftY);
      ctx.scale(legScale, 1 + adv * rig.scaleZ * 0.65);
      ctx.translate(0, -dyLeg);

      ctx.beginPath();
      if (side === -1) {
        const innerX = toX(0.5 + overlapX);
        if (hasHangingArms && rig.legLeftX > 0) {
          ctx.moveTo(toX(rig.legLeftX), toY(yTop));
          ctx.lineTo(innerX, toY(yTop));
          ctx.lineTo(innerX, toY(1));
          ctx.lineTo(toX(0), toY(1));
          ctx.lineTo(toX(0), toY(rig.armBottomY));
          ctx.lineTo(toX(rig.legLeftX), toY(rig.armBottomY));
        } else {
          ctx.rect(toX(0), toY(yTop), innerX - toX(0), toY(1) - toY(yTop));
        }
      } else {
        const innerX = toX(0.5 - overlapX);
        if (hasHangingArms && rig.legRightX < 1) {
          ctx.moveTo(innerX, toY(yTop));
          ctx.lineTo(toX(rig.legRightX), toY(yTop));
          ctx.lineTo(toX(rig.legRightX), toY(rig.armBottomY));
          ctx.lineTo(toX(1), toY(rig.armBottomY));
          ctx.lineTo(toX(1), toY(1));
          ctx.lineTo(innerX, toY(1));
        } else {
          ctx.rect(innerX, toY(yTop), toX(1) - innerX, toY(1) - toY(yTop));
        }
      }
      ctx.closePath();
      ctx.clip();

      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      if (!isStatusOverlay && adv < -0.08) {
        ctx.globalAlpha = Math.min(rig.shade, (-adv - 0.08) * (rig.shade * 1.25));
        ctx.drawImage(sprite.shade, originX, originY, drawW, drawH);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    };

    const drawUpperTorso = () => {
      const torsoPitch = enemy.isAdvancing ? 1 + (enemy.kind === 'scrap_hound' ? 0.032 : 0.018) : 1;
      const counterRot = -stride * rig.twist;
      const torsoShiftX = -stride * drawW * rig.torsoShiftX;
      const hipPivotY = toY(rig.splitY * 0.88);
      const yBottomCenter = Math.min(1, rig.splitY + overlapY);

      ctx.save();
      ctx.translate(torsoShiftX, hipPivotY);
      ctx.rotate(counterRot);
      ctx.scale(torsoPitch, torsoPitch);
      ctx.translate(0, -hipPivotY);

      ctx.beginPath();
      if (hasHangingArms) {
        // Inverted-U polygon: full upper torso + outer hanging arms/weapons/shields as one seamless piece
        ctx.moveTo(toX(0), toY(0));
        ctx.lineTo(toX(1), toY(0));
        ctx.lineTo(toX(1), toY(rig.armBottomY));
        ctx.lineTo(toX(rig.legRightX), toY(rig.armBottomY));
        ctx.lineTo(toX(rig.legRightX), toY(yBottomCenter));
        ctx.lineTo(toX(rig.legLeftX), toY(yBottomCenter));
        ctx.lineTo(toX(rig.legLeftX), toY(rig.armBottomY));
        ctx.lineTo(toX(0), toY(rig.armBottomY));
      } else {
        ctx.rect(originX, originY, drawW, toY(yBottomCenter) - originY);
      }
      ctx.closePath();
      ctx.clip();

      ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
      ctx.restore();
    };

    // Wide-arm/weapon/shield rigs keep upper torso cleanly in front of stepping legs
    if (hasHangingArms) {
      if (stride >= 0) {
        drawLegHalf(1, -stride);
        drawLegHalf(-1, stride);
      } else {
        drawLegHalf(-1, stride);
        drawLegHalf(1, -stride);
      }
      drawUpperTorso();
    } else if (stride >= 0) {
      drawLegHalf(1, -stride);
      drawUpperTorso();
      drawLegHalf(-1, stride);
    } else {
      drawLegHalf(-1, stride);
      drawUpperTorso();
      drawLegHalf(1, -stride);
    }
  } else {
    ctx.drawImage(chosenCanvas, originX, originY, drawW, drawH);
  }

  // Charge lock warning ring
  if (enemy.chargeState === 'lock') {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#f43f5e';
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(2, 4 * p.scale);
    ctx.beginPath();
    ctx.arc(0, -anchorOffset + drawH * 0.45, drawW * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (enemy.freezeTimer > 0) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    for (let s = -1; s <= 1; s++) {
      const sx = s * drawW * 0.16;
      const sh = (s === 0 ? 0.3 : 0.22) * drawH;
      ctx.beginPath();
      ctx.moveTo(sx - drawW * 0.08, 0);
      ctx.lineTo(sx, -sh);
      ctx.lineTo(sx + drawW * 0.08, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEnemyProjectile(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  ep: EnemyProjectileEntity
) {
  const p = projectToScreen(ep.x, ep.y, ep.z, w, h, scratchProj);
  if (!p.visible) return;
  const r = Math.max(6, ep.radius * p.scale);

  if (ep.isBossShot) {
    // Ground glow beneath incoming Boss weapon projectile
    const gp = projectToScreen(ep.x, 0, ep.z, w, h, scratchShadowProj);
    if (gp.visible) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grx = Math.max(18, r * 1.45);
      const gg = ctx.createRadialGradient(gp.x, gp.y, grx * 0.1, gp.x, gp.y, grx);
      gg.addColorStop(0, ep.color);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, grx, grx * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3D aligned plasma/flame streak tail along boss weapon trajectory
    const tailP = projectToScreen(
      ep.x - ep.vx * 0.08,
      ep.y - ep.vy * 0.08,
      ep.z - ep.vz * 0.08,
      w,
      h,
      scratchShadowProj
    );
    const tdx = tailP.visible ? tailP.x - p.x : 0;
    const tdy = tailP.visible ? tailP.y - p.y : -r * 3;
    const tLen = Math.max(r * 2.2, Math.hypot(tdx, tdy));
    const ang = Math.atan2(tdy, tdx);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalCompositeOperation = 'lighter';

    ctx.save();
    ctx.rotate(ang - Math.PI * 0.5);
    const wake = ctx.createLinearGradient(0, 0, 0, tLen);
    wake.addColorStop(0, '#ffffff');
    wake.addColorStop(0.28, ep.color);
    wake.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wake;
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, 0);
    ctx.lineTo(0, tLen);
    ctx.lineTo(r * 0.72, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Glowing weapon core + rotating tactical cross/corona
    const g = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.45);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#ffffff');
    g.addColorStop(0.62, ep.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.8, 3 * p.scale);
    const spin = ep.life * 10;
    ctx.rotate(spin);
    if (ep.bossKind === 'archon' || ep.bossKind === 'omega_sovereign') {
      // Piercing diamond lance star
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.1);
      ctx.lineTo(r * 0.42, 0);
      ctx.lineTo(0, r * 1.1);
      ctx.lineTo(-r * 0.42, 0);
      ctx.closePath();
      ctx.stroke();
    } else if (ep.bossKind === 'leviathan_core') {
      // Spinning abyssal Tidal Surge trident crest
      ctx.strokeStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 1.3);
      ctx.stroke();
      ctx.strokeStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, Math.PI * 0.5, Math.PI * 1.8);
      ctx.stroke();
    } else if (ep.bossKind === 'borealis_titan') {
      // Spinning aurora-magenta & frost-blue crystal star
      ctx.strokeStyle = '#f472b6';
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.moveTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.42, Math.sin(a + Math.PI / 4) * r * 0.42);
      }
      ctx.stroke();
      ctx.strokeStyle = '#93c5fd';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ep.bossKind === 'helios_pharaoh') {
      // Spinning blazing Solar Flare sun-crest wheel
      ctx.strokeStyle = '#facc15';
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4);
        ctx.lineTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ep.bossKind === 'shogun_ronin') {
      // Spinning Crimson Slash twin-crescent shogun blade crest
      ctx.strokeStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.05, -0.8, 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.05, Math.PI - 0.8, Math.PI + 1.3);
      ctx.stroke();
      ctx.strokeStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ep.bossKind === 'chronos_architect') {
      // Spinning brass-jade toothed clockwork gearwave
      ctx.strokeStyle = '#fbbf24';
      ctx.beginPath();
      for (let t = 0; t <= 16; t++) {
        const a = (t * Math.PI) / 8;
        const rr = t % 2 === 0 ? r * 1.15 : r * 0.82;
        if (t === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ep.bossKind === 'tempest_sovereign') {
      // Spinning jagged electric-gold Thunderbolt Surge star
      ctx.strokeStyle = '#facc15';
      ctx.beginPath();
      for (let t = 0; t < 6; t++) {
        const a = (t * Math.PI) / 3;
        ctx.moveTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18);
        ctx.lineTo(Math.cos(a + 0.35) * r * 0.36, Math.sin(a + 0.35) * r * 0.36);
      }
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ep.bossKind === 'eclipse_monarch') {
      // Spinning gilded astrolabe ring & rose-gold crescent eclipse volley
      ctx.strokeStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, -Math.PI * 0.7, Math.PI * 0.7);
      ctx.stroke();
      ctx.fillStyle = '#090617';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    } else if (ep.bossKind === 'mycelial_warden') {
      // Spinning emerald & amber bioluminescent spore burst crest
      ctx.strokeStyle = '#34d399';
      ctx.beginPath();
      for (let t = 0; t < 6; t++) {
        const a = (t * Math.PI) / 3;
        ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.22, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ep.bossKind === 'dawn_seraphim') {
      // Spinning radiant gold & crimson rose-window halo crest
      ctx.strokeStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.beginPath();
      for (let t = 0; t < 8; t++) {
        const a = (t * Math.PI) / 4;
        ctx.moveTo(Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26);
        ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
      }
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (ep.bossKind === 'dread_admiral') {
      // Spinning sea-jade & amber ship-wheel broadside crest
      ctx.strokeStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      for (let t = 0; t < 8; t++) {
        const a = (t * Math.PI) / 4;
        ctx.moveTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24);
        ctx.lineTo(Math.cos(a) * r * 1.0, Math.sin(a) * r * 1.0);
      }
      ctx.stroke();
      ctx.fillStyle = '#0b1320';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (ep.bossKind === 'crystal_sovereign') {
      // Spinning amethyst & mint hexagonal prism shard crest
      ctx.strokeStyle = '#e879f9';
      ctx.beginPath();
      for (let hIdx = 0; hIdx < 6; hIdx++) {
        const a = (hIdx * Math.PI) / 3;
        const px = Math.cos(a) * r * 0.86;
        const py = Math.sin(a) * r * 0.86;
        if (hIdx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = '#5eead4';
      ctx.beginPath();
      for (let t = 0; t < 6; t++) {
        const a = (t * Math.PI) / 3;
        ctx.moveTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24);
        ctx.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
      }
      ctx.stroke();
      ctx.fillStyle = '#f5d0fe';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else if (ep.bossKind === 'jade_emperor') {
      // Spinning emerald-jade dragon ring & golden seal crest
      ctx.strokeStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fcd34d';
      ctx.beginPath();
      for (let t = 0; t < 8; t++) {
        const a = (t * Math.PI) / 4;
        ctx.moveTo(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28);
        ctx.lineTo(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02);
      }
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (ep.bossKind === 'astrolabe_monarch') {
      // Spinning antique-brass armillary rings & cobalt starlight crest
      ctx.strokeStyle = '#f5c56b';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.96, r * 0.44, Math.PI * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.96, r * 0.44, -Math.PI * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (ep.bossKind === 'canyon_sovereign') {
      // Spinning copper sun-disk & turquoise oasis gem crest
      ctx.strokeStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#2dd4bf';
      ctx.beginPath();
      for (let t = 0; t < 8; t++) {
        const a = (t * Math.PI) / 4;
        ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
        ctx.lineTo(Math.cos(a) * r * 1.04, Math.sin(a) * r * 1.04);
      }
      ctx.stroke();
      ctx.fillStyle = '#ccfbf1';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (ep.bossKind === 'eclipse_archon') {
      // Spinning blackened total-eclipse orb with rose-gold corona halo & champagne blades
      ctx.strokeStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fb7185';
      ctx.beginPath();
      for (let t = 0; t < 10; t++) {
        const a = (t * Math.PI) / 5;
        ctx.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
        ctx.lineTo(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08);
      }
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = Math.max(1.5, 2.5 * p.scale);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ep.bossKind === 'coral_empress') {
      // Spinning scalloped pearl shell ring & turquoise coral trident-star crest
      ctx.strokeStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fb7185';
      ctx.beginPath();
      for (let t = 0; t < 8; t++) {
        const a = (t * Math.PI) / 4;
        ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
        ctx.lineTo(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08);
      }
      ctx.stroke();
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Spinning outer shock-blades / magma saw ring
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r * 1.4);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.45, ep.color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  proj: ProjectileEntity
) {
  const p = projectToScreen(proj.x, proj.y, proj.z, w, h, scratchProj);
  if (!p.visible) return;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalCompositeOperation = 'lighter';

  if (proj.kind === 'pulse' || proj.kind === 'cryo' || proj.kind === 'blink' || proj.kind === 'nova_scatter') {
    const color = proj.kind === 'blink' || proj.kind === 'nova_scatter' ? '#22d3ee' : '#7dd3fc';
    const r = (proj.kind === 'nova_scatter' ? 24 : 28) * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.38, color);
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.95);
    ctx.lineTo(r * 0.28, 0);
    ctx.lineTo(0, r * 0.95);
    ctx.lineTo(-r * 0.28, 0);
    ctx.closePath();
    ctx.fill();
  } else if (proj.kind === 'prism') {
    const r = 24 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#c084fc');
    grad.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 12 + proj.rotation);
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 1.1);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fill();
  } else if (proj.kind === 'harpoon_bolt') {
    const r = 32 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#f0fdfa');
    grad.addColorStop(0.42, '#2dd4bf');
    grad.addColorStop(1, 'rgba(20, 184, 166, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    // Tether wake line
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.72)';
    ctx.lineWidth = Math.max(1.5, 2.8 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.35);
    ctx.lineTo(0, r * 2.1);
    ctx.stroke();

    // Sleek glowing harpoon spearhead
    ctx.fillStyle = '#f0fdfa';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.35);
    ctx.lineTo(r * 0.34, r * 0.2);
    ctx.lineTo(0, -r * 0.08);
    ctx.lineTo(-r * 0.34, r * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (proj.kind === 'depth_charge') {
    const r = 42 * p.scale;
    const pulse = 0.75 + Math.sin(timeSec * 22 + proj.id) * 0.25;
    const grad = ctx.createRadialGradient(-r * 0.14, -r * 0.14, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#f0fdfa');
    grad.addColorStop(0.32, '#38bdf8');
    grad.addColorStop(0.68, '#0284c7');
    grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Naval mine pressure spikes + blinking aqua core
    ctx.rotate(timeSec * 6 + proj.rotation);
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
    for (let sp = 0; sp < 4; sp++) {
      const a = (sp * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32);
      ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(240, 253, 250, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'shard_burst') {
    const r = 30 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, '#93c5fd');
    grad.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.3);
    ctx.lineTo(r * 0.3, -r * 0.15);
    ctx.lineTo(0, r * 0.9);
    ctx.lineTo(-r * 0.3, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = Math.max(1.2, 2.2 * p.scale);
    ctx.stroke();
  } else if (proj.kind === 'frost_mine') {
    const r = 42 * p.scale;
    const pulse = 0.72 + Math.sin(timeSec * 20 + proj.id) * 0.28;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#93c5fd');
    grad.addColorStop(0.72, '#f472b6');
    grad.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 5.5 + proj.rotation);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'sun_dart') {
    const r = 32 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#facc15');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.4);
    ctx.lineTo(r * 0.32, r * 0.15);
    ctx.lineTo(0, -r * 0.1);
    ctx.lineTo(-r * 0.32, r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = Math.max(1.2, 2.2 * p.scale);
    ctx.stroke();
  } else if (proj.kind === 'sand_bomb') {
    const r = 44 * p.scale;
    const grad = ctx.createRadialGradient(-r * 0.15, -r * 0.15, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, '#facc15');
    grad.addColorStop(0.66, '#fb923c');
    grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 8 + proj.rotation);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.88, r * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (proj.kind === 'kunai_volley') {
    const r = 30 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.38, '#fda4af');
    grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    // Trailing pink wake streak
    ctx.strokeStyle = 'rgba(253, 164, 175, 0.7)';
    ctx.lineWidth = Math.max(1.4, 2.6 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.25);
    ctx.lineTo(0, r * 1.45);
    ctx.stroke();
    // Sleek kunai diamond blade
    ctx.fillStyle = '#fff1f2';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.38);
    ctx.lineTo(r * 0.28, -r * 0.05);
    ctx.lineTo(0, r * 0.32);
    ctx.lineTo(-r * 0.28, -r * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = Math.max(1.1, 2 * p.scale);
    ctx.stroke();
  } else if (proj.kind === 'lantern_bomb') {
    const r = 44 * p.scale;
    const grad = ctx.createRadialGradient(-r * 0.14, -r * 0.14, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, '#fde68a');
    grad.addColorStop(0.62, '#fb7185');
    grad.addColorStop(1, 'rgba(190, 18, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Glowing paper-lantern ribs
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = Math.max(1.4, 2.4 * p.scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.62, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.58, 0);
    ctx.lineTo(r * 0.58, 0);
    ctx.stroke();
  } else if (proj.kind === 'cog_shuriken') {
    const r = 32 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.4, '#34d399');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 18 + proj.rotation);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#065f46';
    ctx.lineWidth = Math.max(1.2, 2.2 * p.scale);
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i * Math.PI) / 6;
      const rr = i % 2 === 0 ? r * 0.85 : r * 0.48;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ecfdf5';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'steam_mortar') {
    const r = 45 * p.scale;
    const grad = ctx.createRadialGradient(-r * 0.14, -r * 0.14, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, '#34d399');
    grad.addColorStop(0.66, '#f59e0b');
    grad.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 6 + proj.rotation);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = Math.max(1.5, 2.5 * p.scale);
    ctx.strokeRect(-r * 0.36, -r * 0.42, r * 0.72, r * 0.84);
  } else if (proj.kind === 'spark_lance') {
    const r = 32 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.38, '#facc15');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.8, 3.2 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.45);
    ctx.lineTo(r * 0.22, -r * 0.45);
    ctx.lineTo(-r * 0.16, r * 0.12);
    ctx.lineTo(r * 0.12, r * 1.25);
    ctx.stroke();
  } else if (proj.kind === 'storm_orb') {
    const r = 46 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.3, '#38bdf8');
    grad.addColorStop(0.65, '#6366f1');
    grad.addColorStop(1, 'rgba(30, 58, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 12 + proj.rotation);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.9, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.34, r * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (proj.kind === 'star_lance') {
    const r = 34 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.36, '#f472b6');
    grad.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.48);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 0.95);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fill();
  } else if (proj.kind === 'nebula_bomb') {
    const r = 48 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.3, '#f472b6');
    grad.addColorStop(0.66, '#7c3aed');
    grad.addColorStop(1, 'rgba(30, 27, 75, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 10 + proj.rotation);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.96, r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 1.4);
    ctx.stroke();
  } else if (proj.kind === 'spore_dart') {
    const r = 33 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ecfdf5');
    grad.addColorStop(0.4, '#34d399');
    grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.42);
    ctx.lineTo(r * 0.22, 0);
    ctx.lineTo(0, r * 0.9);
    ctx.lineTo(-r * 0.22, 0);
    ctx.closePath();
    ctx.fill();
  } else if (proj.kind === 'amber_pod') {
    const r = 46 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.32, '#f59e0b');
    grad.addColorStop(0.68, '#10b981');
    grad.addColorStop(1, 'rgba(7, 21, 18, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 8 + proj.rotation);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 1.5);
    ctx.stroke();
  } else if (proj.kind === 'halo_dart') {
    const r = 34 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fffbeb');
    grad.addColorStop(0.42, '#fbbf24');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.48);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 0.92);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
  } else if (proj.kind === 'censer_orb') {
    const r = 47 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fffbeb');
    grad.addColorStop(0.32, '#fbbf24');
    grad.addColorStop(0.68, '#f43f5e');
    grad.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 8 + proj.rotation);
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 1.5);
    ctx.stroke();
  } else if (proj.kind === 'ghost_bolt') {
    const r = 34 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#f0fdfa');
    grad.addColorStop(0.42, '#5eead4');
    grad.addColorStop(1, 'rgba(13, 148, 136, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#ccfbf1';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.5);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 0.94);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (proj.kind === 'sea_mine') {
    const r = 48 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.32, '#f59e0b');
    grad.addColorStop(0.68, '#0d9488');
    grad.addColorStop(1, 'rgba(11, 19, 32, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 7 + proj.rotation);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 3;
      ctx.moveTo(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48);
      ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
    }
    ctx.stroke();
    ctx.strokeStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    ctx.stroke();
  } else if (proj.kind === 'shard_bolt') {
    const r = 34 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fae8ff');
    grad.addColorStop(0.42, '#c084fc');
    grad.addColorStop(1, 'rgba(126, 34, 206, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#f5d0fe';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.55);
    ctx.lineTo(r * 0.26, 0);
    ctx.lineTo(0, r * 0.96);
    ctx.lineTo(-r * 0.26, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(0, r * 0.7);
    ctx.stroke();
  } else if (proj.kind === 'geode_bomb') {
    const r = 48 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fae8ff');
    grad.addColorStop(0.32, '#e879f9');
    grad.addColorStop(0.68, '#7e22ce');
    grad.addColorStop(1, 'rgba(17, 13, 36, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 8 + proj.rotation);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 3;
      const px = Math.cos(a) * r * 0.62;
      const py = Math.sin(a) * r * 0.62;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = '#f5d0fe';
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 3;
      ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
      ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
    }
    ctx.stroke();
  } else if (proj.kind === 'jade_dart') {
    const r = 34 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ecfdf5');
    grad.addColorStop(0.42, '#34d399');
    grad.addColorStop(1, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.55);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 0.96);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fcd34d';
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(0, r * 0.7);
    ctx.stroke();
  } else if (proj.kind === 'gourd_bomb') {
    const r = 48 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.32, '#fcd34d');
    grad.addColorStop(0.68, '#10b981');
    grad.addColorStop(1, 'rgba(6, 32, 28, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 7 + proj.rotation);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fef3c7';
    ctx.beginPath();
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
      ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
    }
    ctx.stroke();
  } else if (proj.kind === 'comet_quill') {
    const r = 34 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#f0f9ff');
    grad.addColorStop(0.42, '#38bdf8');
    grad.addColorStop(1, 'rgba(20, 33, 61, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.58);
    ctx.lineTo(r * 0.24, 0);
    ctx.lineTo(0, r * 0.96);
    ctx.lineTo(-r * 0.24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f5c56b';
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.12);
    ctx.lineTo(0, r * 0.72);
    ctx.stroke();
  } else if (proj.kind === 'orrery_bomb') {
    const r = 48 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.32, '#f5c56b');
    grad.addColorStop(0.68, '#38bdf8');
    grad.addColorStop(1, 'rgba(20, 33, 61, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 7.2 + proj.rotation);
    ctx.strokeStyle = '#f5c56b';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.86, r * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (proj.kind === 'flint_dart') {
    const r = 34 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ecfeff');
    grad.addColorStop(0.42, '#2dd4bf');
    grad.addColorStop(1, 'rgba(67, 20, 7, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#99f6e4';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.6);
    ctx.lineTo(r * 0.25, 0);
    ctx.lineTo(0, r * 0.96);
    ctx.lineTo(-r * 0.25, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(0, r * 0.72);
    ctx.stroke();
  } else if (proj.kind === 'canyon_bomb') {
    const r = 48 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.32, '#fb923c');
    grad.addColorStop(0.68, '#2dd4bf');
    grad.addColorStop(1, 'rgba(67, 20, 7, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 7.4 + proj.rotation);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#99f6e4';
    ctx.beginPath();
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
      ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94);
    }
    ctx.stroke();
  } else if (proj.kind === 'corona_needle') {
    const r = 36 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.4, '#fb7185');
    grad.addColorStop(1, 'rgba(30, 27, 75, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.66);
    ctx.lineTo(r * 0.26, 0);
    ctx.lineTo(0, r * 1.0);
    ctx.lineTo(-r * 0.26, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.2);
    ctx.lineTo(0, r * 0.76);
    ctx.stroke();
  } else if (proj.kind === 'umbra_sphere') {
    const r = 50 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.14, 0, 0, r);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.32, '#fde68a');
    grad.addColorStop(0.64, '#fb7185');
    grad.addColorStop(1, 'rgba(30, 27, 75, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 8.0 + proj.rotation);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fb7185';
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 3;
      ctx.moveTo(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36);
      ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98);
    }
    ctx.stroke();
  } else if (proj.kind === 'pearl_dart') {
    const r = 36 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ecfeff');
    grad.addColorStop(0.4, '#2dd4bf');
    grad.addColorStop(1, 'rgba(12, 74, 110, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(proj.rotation);
    ctx.fillStyle = '#99f6e4';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.68);
    ctx.lineTo(r * 0.27, 0);
    ctx.lineTo(0, r * 1.0);
    ctx.lineTo(-r * 0.27, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.2);
    ctx.lineTo(0, r * 0.76);
    ctx.stroke();
  } else if (proj.kind === 'coral_bomb') {
    const r = 50 * p.scale;
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.32, '#fb7185');
    grad.addColorStop(0.66, '#2dd4bf');
    grad.addColorStop(1, 'rgba(12, 74, 110, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(timeSec * 7.8 + proj.rotation);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = Math.max(1.6, 2.8 * p.scale);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#99f6e4';
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 3;
      ctx.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
      ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
    }
    ctx.stroke();
  } else if (proj.kind === 'mortar') {
    const r = 44 * p.scale;
    const grad = ctx.createRadialGradient(-r * 0.18, -r * 0.18, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, '#fde047');
    grad.addColorStop(0.62, '#f97316');
    grad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'vortex' || proj.kind === 'spore_bomb' || proj.kind === 'chrono_field') {
    const r = 40 * p.scale;
    const inner = proj.kind === 'spore_bomb' ? '#a3e635' : proj.kind === 'chrono_field' ? '#7dd3fc' : '#818cf8';
    const outer = proj.kind === 'spore_bomb' ? '#16a34a' : proj.kind === 'chrono_field' ? '#06b6d4' : '#c084fc';
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, inner);
    grad.addColorStop(0.82, outer);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'boulder') {
    // Ground golden energy reflection under the low-flying Shockwave Cleave blade
    ctx.restore();
    const gp = projectToScreen(proj.x, 0, proj.z, w, h, scratchShadowProj);
    if (gp.visible) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grx = 68 * gp.scale;
      const gry = 20 * gp.scale;
      const gGrad = ctx.createRadialGradient(gp.x, gp.y, grx * 0.1, gp.x, gp.y, grx);
      gGrad.addColorStop(0, 'rgba(251, 191, 36, 0.52)');
      gGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, grx, gry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.rotate(-0.22);

    const bladeW = 92 * p.scale;
    const bladeH = 34 * p.scale;

    // Speed wake streaks trailing behind crescent tips
    [-0.78, -0.35, 0.35, 0.78].forEach((offsetRatio) => {
      const sy = offsetRatio * bladeH * 0.45;
      const sx = offsetRatio * bladeW * 0.75;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = Math.max(1.4, 2.8 * p.scale);
      ctx.beginPath();
      ctx.moveTo(sx, sy + 4 * p.scale);
      ctx.lineTo(sx - 12 * p.scale, sy + 34 * p.scale);
      ctx.stroke();
    });

    // Outer plasma amber crescent arc
    const outerGrad = ctx.createLinearGradient(-bladeW, 0, bladeW, 0);
    outerGrad.addColorStop(0, 'rgba(245, 158, 11, 0.18)');
    outerGrad.addColorStop(0.5, '#fbbf24');
    outerGrad.addColorStop(1, 'rgba(245, 158, 11, 0.18)');
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(-bladeW, bladeH * 0.55);
    ctx.quadraticCurveTo(0, -bladeH * 1.25, bladeW, bladeH * 0.55);
    ctx.quadraticCurveTo(0, -bladeH * 0.12, -bladeW, bladeH * 0.55);
    ctx.closePath();
    ctx.fill();

    // Hot white-gold supersonic leading razor edge
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-bladeW * 0.86, bladeH * 0.38);
    ctx.quadraticCurveTo(0, -bladeH * 1.08, bladeW * 0.86, bladeH * 0.38);
    ctx.quadraticCurveTo(0, -bladeH * 0.52, -bladeW * 0.86, bladeH * 0.38);
    ctx.closePath();
    ctx.fill();
  } else if (proj.kind === 'starfall') {
    const r = 38 * p.scale;
    const tailH = 190 * p.scale;
    const beamGrad = ctx.createLinearGradient(0, -tailH, 0, 0);
    beamGrad.addColorStop(0, 'rgba(244, 114, 182, 0)');
    beamGrad.addColorStop(0.7, 'rgba(244, 114, 182, 0.75)');
    beamGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(-r * 0.35, -tailH, r * 0.7, tailH);

    const orbGrad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    orbGrad.addColorStop(0, '#ffffff');
    orbGrad.addColorStop(0.4, '#f472b6');
    orbGrad.addColorStop(1, 'rgba(219, 39, 119, 0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (proj.kind === 'meteor_impact') {
    // 1. Tactical holographic orbital strike reticle directly on ground impact point (y = 0)
    ctx.restore();
    const eta = Math.max(0, (proj.y - 14) / Math.max(50, -proj.vy));
    const impactWorldX = proj.x + proj.vx * eta;
    const impactWorldZ = proj.z + proj.vz * eta;
    const gp = projectToScreen(impactWorldX, 0, impactWorldZ, w, h, scratchShadowProj);
    if (gp.visible) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grx = Math.max(36, proj.splashRadius * 0.72 * gp.scale);
      const gry = grx * 0.35;

      const lockGrad = ctx.createRadialGradient(gp.x, gp.y, grx * 0.08, gp.x, gp.y, grx);
      lockGrad.addColorStop(0, 'rgba(253, 224, 71, 0.38)');
      lockGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.2)');
      lockGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lockGrad;
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, grx, gry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fb923c';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(2, 3.2 * gp.scale);
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, grx, gry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Converging inner countdown ring + 4 targeting ticks
      const shrink = Math.max(0.18, Math.min(1, eta * 2.8));
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, 2.4 * gp.scale);
      ctx.beginPath();
      ctx.ellipse(gp.x, gp.y, grx * shrink, gry * shrink, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let t = 0; t < 4; t++) {
        const a = (t * Math.PI) / 2 + timeSec * 2.5;
        ctx.beginPath();
        ctx.moveTo(gp.x + Math.cos(a) * grx * 0.72, gp.y + Math.sin(a) * gry * 0.72);
        ctx.lineTo(gp.x + Math.cos(a) * grx * 1.12, gp.y + Math.sin(a) * gry * 1.12);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Project true 3D atmospheric wake point directly along projectile velocity vector
    const tailP = projectToScreen(
      proj.x - proj.vx * 0.14,
      proj.y - proj.vy * 0.14,
      proj.z - proj.vz * 0.14,
      w,
      h,
      scratchShadowProj
    );
    const tailDx = tailP.visible ? tailP.x - p.x : -60 * p.scale;
    const tailDy = tailP.visible ? tailP.y - p.y : -210 * p.scale;
    const tailDist = Math.max(60 * p.scale, Math.hypot(tailDx, tailDy));
    const screenAngle = Math.atan2(tailDy, tailDx);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalCompositeOperation = 'lighter';
    const isPrimary = proj.damage >= 120;
    const r = (isPrimary ? 58 : 38) * p.scale;

    // 3. Hypersonic plasma wake aligned strictly with true 3D trajectory
    ctx.save();
    ctx.rotate(screenAngle - Math.PI * 0.5);

    const outerWake = ctx.createLinearGradient(0, 0, 0, tailDist);
    outerWake.addColorStop(0, '#ffffff');
    outerWake.addColorStop(0.18, 'rgba(253, 224, 71, 0.92)');
    outerWake.addColorStop(0.55, 'rgba(249, 115, 22, 0.65)');
    outerWake.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = outerWake;
    ctx.beginPath();
    ctx.moveTo(-r * 0.92, 0);
    ctx.quadraticCurveTo(-r * 0.36, tailDist * 0.55, 0, tailDist * 1.15);
    ctx.quadraticCurveTo(r * 0.36, tailDist * 0.55, r * 0.92, 0);
    ctx.closePath();
    ctx.fill();

    // Inner incandescent white-gold lance streak
    const coreWake = ctx.createLinearGradient(0, 0, 0, tailDist * 0.72);
    coreWake.addColorStop(0, '#ffffff');
    coreWake.addColorStop(0.5, 'rgba(254, 240, 138, 0.85)');
    coreWake.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = coreWake;
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, 0);
    ctx.lineTo(0, tailDist * 0.78);
    ctx.lineTo(r * 0.4, 0);
    ctx.closePath();
    ctx.fill();

    // Mach atmospheric compression bow-shock arc ahead of comet nose
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = Math.max(2, 3.8 * p.scale);
    ctx.beginPath();
    ctx.moveTo(-r * 1.35, r * 0.38);
    ctx.quadraticCurveTo(0, -r * 1.35, r * 1.35, r * 0.38);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
    ctx.lineWidth = Math.max(1.5, 2.5 * p.scale);
    ctx.beginPath();
    ctx.moveTo(-r * 1.7, r * 0.85);
    ctx.quadraticCurveTo(0, -r * 1.0, r * 1.7, r * 0.85);
    ctx.stroke();
    ctx.restore();

    // 4. Blinding superheated solar plasma core (no toy brown rock!)
    const corona = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.55);
    corona.addColorStop(0, '#ffffff');
    corona.addColorStop(0.28, '#fef08a');
    corona.addColorStop(0.58, '#f97316');
    corona.addColorStop(0.84, 'rgba(220, 38, 38, 0.45)');
    corona.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawOperative(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  sprite: ProcessedSprite,
  operative: OperativeState,
  accentHex: string
) {
  const hurt = Math.max(0, Math.min(1, operative.hurtFlash));
  const hurtCurve = hurt > 0.72 ? Math.sin(((1 - hurt) / 0.28) * Math.PI * 0.5) : Math.pow(hurt / 0.72, 1.25);
  const hurtDir = operative.hurtDir ?? 1;

  const sc = operative.superCast;
  const aa = !sc ? operative.attackAnim : undefined;
  const scT = sc ? Math.min(1, sc.elapsed / sc.duration) : 0;
  const superColor = sc?.accentColor ?? accentHex;

  let jumpWorldY = 0;
  let atkXShift = 0;
  let atkZShift = 0;
  let superCrouch = 0;
  let superAir = 0;
  let superSlam = 0;
  let leftArmAngle = 0; // +CW raises left arm UP overhead, -CCW swings down/out
  let rightArmAngle = 0; // +CW swings right arm DOWN/out, -CCW raises right arm UP overhead
  let torsoTwistRot = 0;
  let spinScaleX = 1;
  let rightLegKick = 0;
  let leftLegKick = 0;
  let braceSquatX = 0;
  let braceSquatY = 0;
  let powerChargeAlpha = 0;

  if (sc) {
    // 8 Mission-Unique 1-Second Superpower Cinematics
    if (
      sc.spell === 'whirlwind' ||
      sc.spell === 'maelstrom_surge' ||
      sc.spell === 'glacier_fall' ||
      sc.spell === 'supernova_sun' ||
      sc.spell === 'sakura_tempest' ||
      sc.spell === 'chronos_overdrive' ||
      sc.spell === 'eye_of_storm' ||
      sc.spell === 'astral_cataclysm' ||
      sc.spell === 'mycelium_bloom' ||
      sc.spell === 'radiant_judgment' ||
      sc.spell === 'phantom_broadside' ||
      sc.spell === 'cathedral_nova' ||
      sc.spell === 'jade_monsoon' ||
      sc.spell === 'solstice_ring' ||
      sc.spell === 'gorge_tempest' ||
      sc.spell === 'totality_super' ||
      sc.spell === 'lagoon_surge'
    ) {
      // Ch02 / Ch06-21: Arms sweep high + spinning vortex/elemental leap
      const peakAir =
        sc.spell === 'maelstrom_surge' ||
        sc.spell === 'glacier_fall' ||
        sc.spell === 'supernova_sun' ||
        sc.spell === 'sakura_tempest' ||
        sc.spell === 'chronos_overdrive' ||
        sc.spell === 'eye_of_storm' ||
        sc.spell === 'astral_cataclysm' ||
        sc.spell === 'mycelium_bloom' ||
        sc.spell === 'radiant_judgment' ||
        sc.spell === 'phantom_broadside' ||
        sc.spell === 'cathedral_nova' ||
        sc.spell === 'jade_monsoon' ||
        sc.spell === 'solstice_ring' ||
        sc.spell === 'gorge_tempest' ||
        sc.spell === 'totality_super' ||
        sc.spell === 'lagoon_surge'
          ? 156
          : 148;
      if (scT < 0.36) {
        const p01 = scT / 0.36;
        const ease = 1 - Math.pow(1 - p01, 2);
        superCrouch = Math.sin(p01 * Math.PI * 0.5);
        leftArmAngle = ease * 0.85;
        rightArmAngle = -ease * 0.85;
        powerChargeAlpha = ease;
      } else if (scT < 0.72) {
        const j01 = (scT - 0.36) / 0.36;
        superAir = Math.sin(j01 * Math.PI);
        jumpWorldY = superAir * peakAir;
        spinScaleX = Math.cos(j01 * Math.PI * 4);
        leftArmAngle = 0.62 - j01 * 0.4;
        rightArmAngle = -0.62 + j01 * 0.4;
        powerChargeAlpha = 1;
      } else {
        const s01 = (scT - 0.72) / 0.28;
        superSlam = Math.sin(Math.min(1, s01 * 1.8) * Math.PI * 0.5) * Math.max(0, 1 - s01);
        leftArmAngle = -0.38 * Math.max(0, 1 - s01 * 1.2);
        rightArmAngle = 0.38 * Math.max(0, 1 - s01 * 1.2);
        powerChargeAlpha = Math.max(0, 1 - s01 * 2.5);
      }
    } else if (sc.spell === 'meteor_impact') {
      // Ch03: Deep heavy crouch -> highest colossal apex leap (178) -> earthshaker twin-fist meteor slam
      if (scT < 0.42) {
        const p01 = scT / 0.42;
        const ease = 1 - Math.pow(1 - p01, 2.3);
        superCrouch = Math.sin(p01 * Math.PI * 0.5) * 1.22;
        leftArmAngle = ease * 0.92;
        rightArmAngle = -ease * 0.92;
        powerChargeAlpha = ease;
      } else if (scT < 0.72) {
        const j01 = (scT - 0.42) / 0.3;
        superAir = Math.sin(j01 * Math.PI);
        jumpWorldY = superAir * 178;
        leftArmAngle = j01 < 0.75 ? 1.02 : 1.02 - ((j01 - 0.75) / 0.25) * 1.55;
        rightArmAngle = -leftArmAngle;
        powerChargeAlpha = 1;
      } else {
        const s01 = (scT - 0.72) / 0.28;
        superSlam = Math.sin(Math.min(1, s01 * 1.9) * Math.PI * 0.5) * Math.max(0, 1 - s01) * 1.28;
        leftArmAngle = -0.52 * Math.max(0, 1 - s01 * 1.1);
        rightArmAngle = 0.52 * Math.max(0, 1 - s01 * 1.1);
        powerChargeAlpha = Math.max(0, 1 - s01 * 2.4);
      }
    } else if (sc.spell === 'rift_drop') {
      // Ch04: Press hands tight overhead -> leap & violently RIP arms apart horizontally -> slam
      if (scT < 0.42) {
        const p01 = scT / 0.42;
        const ease = 1 - Math.pow(1 - p01, 2.1);
        superCrouch = Math.sin(p01 * Math.PI * 0.5);
        leftArmAngle = ease * 1.16;
        rightArmAngle = -ease * 1.16;
        powerChargeAlpha = ease;
      } else if (scT < 0.72) {
        const j01 = (scT - 0.42) / 0.3;
        superAir = Math.sin(j01 * Math.PI);
        jumpWorldY = superAir * 132;
        const rip = j01 < 0.45 ? 0 : Math.min(1, (j01 - 0.45) / 0.35);
        leftArmAngle = 1.16 - rip * 1.48;
        rightArmAngle = -(1.16 - rip * 1.48);
        powerChargeAlpha = 1;
      } else {
        const s01 = (scT - 0.72) / 0.28;
        superSlam = Math.sin(Math.min(1, s01 * 1.8) * Math.PI * 0.5) * Math.max(0, 1 - s01);
        leftArmAngle = -0.34 * Math.max(0, 1 - s01 * 1.2);
        rightArmAngle = 0.34 * Math.max(0, 1 - s01 * 1.2);
        powerChargeAlpha = Math.max(0, 1 - s01 * 2.8);
      }
    } else if (sc.spell === 'orbital_cataclysm') {
      // Ch05: Early Zero-G levitation lock inside orbital halo -> supersonic straight-down command drop
      if (scT < 0.18) {
        const p01 = scT / 0.18;
        superCrouch = Math.sin(p01 * Math.PI * 0.5) * 0.85;
        leftArmAngle = p01 * 0.72;
        rightArmAngle = -p01 * 0.72;
        powerChargeAlpha = p01 * 0.7;
      } else if (scT < 0.72) {
        const lt = (scT - 0.18) / 0.54;
        const rise = lt < 0.82 ? Math.sin((lt / 0.82) * Math.PI * 0.5) : 1 - (lt - 0.82) / 0.18;
        superAir = Math.max(0, rise);
        jumpWorldY = superAir * 142;
        leftArmAngle = lt < 0.82 ? 0.72 + rise * 0.34 : 1.06 - ((lt - 0.82) / 0.18) * 1.48;
        rightArmAngle = -leftArmAngle;
        powerChargeAlpha = 0.7 + rise * 0.3;
      } else {
        const s01 = (scT - 0.72) / 0.28;
        superSlam = Math.sin(Math.min(1, s01 * 1.8) * Math.PI * 0.5) * Math.max(0, 1 - s01);
        leftArmAngle = -0.44 * Math.max(0, 1 - s01 * 1.15);
        rightArmAngle = 0.44 * Math.max(0, 1 - s01 * 1.15);
        powerChargeAlpha = Math.max(0, 1 - s01 * 2.6);
      }
    } else {
      // Ch01 Thunderstorm: Wide overhead V-charge calling sky lightning -> leap -> double-palm slam
      if (scT < 0.42) {
        const p01 = scT / 0.42;
        const ease = 1 - Math.pow(1 - p01, 2.2);
        superCrouch = Math.sin(p01 * Math.PI * 0.5);
        leftArmAngle = ease * 0.98;
        rightArmAngle = -ease * 0.98;
        powerChargeAlpha = ease;
      } else if (scT < 0.72) {
        const j01 = (scT - 0.42) / 0.3;
        superAir = Math.sin(j01 * Math.PI);
        jumpWorldY = superAir * 148;
        if (j01 < 0.78) {
          leftArmAngle = 0.98 + Math.sin((j01 / 0.78) * Math.PI) * 0.14;
        } else {
          const whip = (j01 - 0.78) / 0.22;
          leftArmAngle = 0.98 - whip * 1.4;
        }
        rightArmAngle = -leftArmAngle;
        powerChargeAlpha = 1;
      } else {
        const s01 = (scT - 0.72) / 0.28;
        superSlam = Math.sin(Math.min(1, s01 * 1.8) * Math.PI * 0.5) * Math.max(0, 1 - s01);
        leftArmAngle = -0.42 * Math.max(0, 1 - s01 * 1.15);
        rightArmAngle = 0.42 * Math.max(0, 1 - s01 * 1.15);
        powerChargeAlpha = Math.max(0, 1 - s01 * 2.8);
      }
    }
  } else if (aa) {
    // Distinct articulated combat moves for all 15 regular weapons
    const aT = Math.min(1, aa.elapsed / aa.duration);
    const snap = aT < 0.32 ? Math.sin((aT / 0.32) * Math.PI * 0.5) : Math.max(0, 1 - (aT - 0.32) / 0.68);
    const wave = Math.sin(aT * Math.PI);
    const dir = aa.aimDir;

    if (
      aa.spell === 'pulse' ||
      aa.spell === 'cryo' ||
      aa.spell === 'harpoon_bolt' ||
      aa.spell === 'shard_burst' ||
      aa.spell === 'sun_dart' ||
      aa.spell === 'kunai_volley' ||
      aa.spell === 'cog_shuriken' ||
      aa.spell === 'spark_lance' ||
      aa.spell === 'star_lance' ||
      aa.spell === 'spore_dart' ||
      aa.spell === 'halo_dart' ||
      aa.spell === 'ghost_bolt' ||
      aa.spell === 'shard_bolt' ||
      aa.spell === 'jade_dart' ||
      aa.spell === 'comet_quill' ||
      aa.spell === 'flint_dart' ||
      aa.spell === 'corona_needle' ||
      aa.spell === 'pearl_dart'
    ) {
      // Snappy forward cross-punch thrust with right blade gauntlet
      rightArmAngle = -snap * 0.64;
      leftArmAngle = -snap * 0.22;
      torsoTwistRot = dir * snap * 0.08 - snap * 0.06;
      atkZShift = snap * 18;
      atkXShift = dir * snap * 10;
    } else if (aa.spell === 'prism') {
      // Alternating twin-gauntlet cross flick
      leftArmAngle = Math.sin(aT * Math.PI * 1.5) * 0.54;
      rightArmAngle = -Math.cos(aT * Math.PI) * 0.54;
      torsoTwistRot = Math.sin(aT * Math.PI * 2) * 0.08;
      atkZShift = wave * 12;
    } else if (aa.spell === 'nova_scatter') {
      // Wide dual-arm fanning spread + strong triple-shot recoil
      leftArmAngle = -snap * 0.55;
      rightArmAngle = snap * 0.55;
      braceSquatX = snap * 0.08;
      braceSquatY = snap * 0.07;
      atkZShift = -snap * 14;
    } else if (
      aa.spell === 'mortar' ||
      aa.spell === 'depth_charge' ||
      aa.spell === 'frost_mine' ||
      aa.spell === 'sand_bomb' ||
      aa.spell === 'lantern_bomb' ||
      aa.spell === 'steam_mortar' ||
      aa.spell === 'storm_orb' ||
      aa.spell === 'nebula_bomb' ||
      aa.spell === 'amber_pod' ||
      aa.spell === 'censer_orb' ||
      aa.spell === 'sea_mine' ||
      aa.spell === 'geode_bomb' ||
      aa.spell === 'gourd_bomb' ||
      aa.spell === 'orrery_bomb' ||
      aa.spell === 'canyon_bomb' ||
      aa.spell === 'umbra_sphere' ||
      aa.spell === 'coral_bomb'
    ) {
      // Deep squat brace + high overhead artillery arc launch
      braceSquatX = wave * 0.1;
      braceSquatY = wave * 0.14;
      leftArmAngle = snap * 0.72;
      rightArmAngle = -snap * 0.72;
      atkZShift = -snap * 10;
    } else if (aa.spell === 'boulder') {
      // Dynamic heavy roundhouse/stomp kick launching rock forward
      rightLegKick = snap;
      leftLegKick = -snap * 0.25;
      torsoTwistRot = -0.14 * snap;
      leftArmAngle = snap * 0.35;
      rightArmAngle = snap * 0.32;
      atkZShift = snap * 14;
    } else if (aa.spell === 'vortex' || aa.spell === 'chrono_field') {
      // Low stance draw-in then double-palm forward gravity/chrono projection
      braceSquatX = wave * 0.08;
      braceSquatY = wave * 0.11;
      const push = aT < 0.45 ? (aT / 0.45) * 0.5 : 0.5 - ((aT - 0.45) / 0.55) * 0.9;
      leftArmAngle = push;
      rightArmAngle = -push;
      atkZShift = aT > 0.4 ? snap * 16 : -snap * 6;
    } else if (aa.spell === 'spore_bomb') {
      // Twisted underhand toss sweeping right arm upward
      braceSquatX = wave * 0.06;
      braceSquatY = wave * 0.09;
      rightArmAngle = 0.38 - wave * 0.95;
      leftArmAngle = -wave * 0.25;
      torsoTwistRot = dir * wave * 0.11;
    } else if (
      aa.spell === 'helios' ||
      aa.spell === 'rail_piercer' ||
      aa.spell === 'hyper_cannon' ||
      aa.spell === 'tidal_lance' ||
      aa.spell === 'aurora_beam' ||
      aa.spell === 'scarab_ray' ||
      aa.spell === 'katana_arc' ||
      aa.spell === 'tesla_rail' ||
      aa.spell === 'tempest_ray' ||
      aa.spell === 'eclipse_beam' ||
      aa.spell === 'briar_beam' ||
      aa.spell === 'choir_beam' ||
      aa.spell === 'keel_beam' ||
      aa.spell === 'prism_lance' ||
      aa.spell === 'bamboo_ray' ||
      aa.spell === 'meridian_ray' ||
      aa.spell === 'mesa_ray' ||
      aa.spell === 'corona_ray' ||
      aa.spell === 'reef_ray'
    ) {
      // Heavy braced beam/railgun recoil stance pushing back against blast
      const heavy =
        aa.spell === 'hyper_cannon'
          ? 1.25
          : aa.spell === 'tidal_lance' ||
            aa.spell === 'aurora_beam' ||
            aa.spell === 'scarab_ray' ||
            aa.spell === 'katana_arc' ||
            aa.spell === 'tesla_rail' ||
            aa.spell === 'tempest_ray' ||
            aa.spell === 'eclipse_beam' ||
            aa.spell === 'briar_beam' ||
            aa.spell === 'choir_beam' ||
            aa.spell === 'keel_beam' ||
            aa.spell === 'prism_lance' ||
            aa.spell === 'bamboo_ray' ||
            aa.spell === 'meridian_ray' ||
            aa.spell === 'mesa_ray' ||
            aa.spell === 'corona_ray' ||
            aa.spell === 'reef_ray'
          ? 1.15
          : 1.0;
      braceSquatX = snap * 0.1 * heavy;
      braceSquatY = snap * 0.09 * heavy;
      leftArmAngle = snap * 0.42;
      rightArmAngle = -snap * 0.48;
      atkZShift = -snap * 18 * heavy;
      torsoTwistRot = dir * snap * 0.05;
    } else if (aa.spell === 'arc_whip') {
      // Diagonal electric lash whip across the lane
      const slash = 0.86 - aT * 1.42;
      rightArmAngle = -slash;
      leftArmAngle = -snap * 0.28;
      torsoTwistRot = (0.5 - aT) * 0.22;
      atkXShift = (aT - 0.5) * 18;
    } else if (aa.spell === 'starfall') {
      // Crisp sky-summon hop lifting both blades toward heavens
      jumpWorldY = wave * 34;
      leftArmAngle = wave * 0.74;
      rightArmAngle = -wave * 0.74;
      braceSquatY = -wave * 0.06;
    } else if (aa.spell === 'blink') {
      // Phase dash crouch-lean with sleek aerodynamic sweep
      braceSquatX = wave * 0.06;
      braceSquatY = wave * 0.08;
      leftArmAngle = -wave * 0.45;
      rightArmAngle = wave * 0.45;
      torsoTwistRot = moveDeltaSign(operative.targetX - operative.x) * wave * 0.16;
    }
  }

  // 3D knockback stagger backward toward camera & away from incoming blow
  const knockX = hurtDir * hurtCurve * 26 + atkXShift;
  const knockZ = -hurtCurve * 28 + atkZShift;

  const p = projectToScreen(
    operative.x + knockX,
    jumpWorldY,
    HERO_WORLD_Z + knockZ,
    w,
    h,
    scratchProj
  );
  if (!p.visible) return;

  const drawH = 205 * p.scale;
  const drawW = drawH * (sprite.width / sprite.height);
  const moveDelta = operative.targetX - operative.x;
  const moveMag = Math.min(1, Math.abs(moveDelta) / 35);
  const sprintBob = sc || aa ? 0 : moveMag * Math.abs(Math.sin(timeSec * 14)) * 5;
  const idleBreath = Math.sin(timeSec * 3.1) * 0.015;
  const recoilShift =
    operative.recoilTimer > 0 && !sc && !aa ? Math.sin((operative.recoilTimer / 0.22) * Math.PI) * 9 : 0;

  ctx.save();
  ctx.translate(
    p.x,
    p.y -
      sprintBob +
      recoilShift +
      (hurtCurve * 5 + superCrouch * 12 + superSlam * 14 + braceSquatY * 52) * p.scale
  );

  // Base stance lean (from dodge, weapon twist, or hurt stagger)
  const dodgeLean = moveDelta * 0.00075;
  const hurtLean = hurtDir * hurtCurve * 0.085;
  const totalRot = dodgeLean + hurtLean + torsoTwistRot;
  if (Math.abs(totalRot) > 0.004) ctx.rotate(totalRot);

  // Compressive brace-squash + cyclone spin scale
  const hitScaleX =
    (1 + hurtCurve * 0.11 + superCrouch * 0.11 + superSlam * 0.14 + braceSquatX - superAir * 0.06) *
    spinScaleX;
  const hitScaleY = 1 - hurtCurve * 0.13 - superCrouch * 0.14 - superSlam * 0.16 - braceSquatY + superAir * 0.08;
  ctx.scale((1 - idleBreath * 0.4) * hitScaleX, (1 + idleBreath) * hitScaleY);

  const anchorOffset = drawH * sprite.footAnchorYRatio;
  const originX = -drawW * 0.5;
  const originY = -anchorOffset;
  const toX = (rx: number) => originX + drawW * rx;
  const toY = (ry: number) => originY + drawH * ry;
  const splitY = 0.54;
  const hipY = toY(splitY);

  const suitCanvas = hurt > 0.68 ? sprite.flash : sprite.normal;

  // 0. Aerial Rocket Thruster Plumes, Orbital Halo & Super Power Aura
  if (sc && superAir > 0.06) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flameLen = (sc.spell === 'meteor_impact' ? 78 + superAir * 75 : 55 + superAir * 60) * p.scale;
    [-0.14, 0.14].forEach((footRx) => {
      const fx = toX(0.5 + footRx);
      const fy = toY(0.95);
      const fGrad = ctx.createLinearGradient(fx, fy, fx, fy + flameLen);
      fGrad.addColorStop(0, '#ffffff');
      fGrad.addColorStop(0.35, sc.spell === 'meteor_impact' ? '#fb923c' : superColor);
      fGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(fx - 10 * p.scale, fy);
      ctx.lineTo(fx, fy + flameLen);
      ctx.lineTo(fx + 10 * p.scale, fy);
      ctx.closePath();
      ctx.fill();
    });

    // Ch02 / Ch06 / Ch07 / Ch08 / Ch09 / Ch10 / Ch11 Spiral Ribbons around leaping body
    if (
      sc.spell === 'whirlwind' ||
      sc.spell === 'maelstrom_surge' ||
      sc.spell === 'glacier_fall' ||
      sc.spell === 'supernova_sun' ||
      sc.spell === 'sakura_tempest' ||
      sc.spell === 'chronos_overdrive' ||
      sc.spell === 'eye_of_storm' ||
      sc.spell === 'astral_cataclysm' ||
      sc.spell === 'mycelium_bloom' ||
      sc.spell === 'radiant_judgment' ||
      sc.spell === 'phantom_broadside' ||
      sc.spell === 'cathedral_nova' ||
      sc.spell === 'jade_monsoon' ||
      sc.spell === 'solstice_ring' ||
      sc.spell === 'gorge_tempest' ||
      sc.spell === 'totality_super' ||
      sc.spell === 'lagoon_surge'
    ) {
      ctx.strokeStyle =
        sc.spell === 'maelstrom_surge'
          ? '#2dd4bf'
          : sc.spell === 'glacier_fall'
          ? '#f472b6'
          : sc.spell === 'supernova_sun'
          ? '#facc15'
          : sc.spell === 'sakura_tempest'
          ? '#fb7185'
          : sc.spell === 'chronos_overdrive'
          ? '#34d399'
          : sc.spell === 'eye_of_storm'
          ? '#38bdf8'
          : sc.spell === 'astral_cataclysm'
          ? '#f472b6'
          : sc.spell === 'mycelium_bloom'
          ? '#34d399'
          : sc.spell === 'radiant_judgment'
          ? '#fbbf24'
          : sc.spell === 'phantom_broadside'
          ? '#5eead4'
          : sc.spell === 'cathedral_nova'
          ? '#e879f9'
          : sc.spell === 'jade_monsoon'
          ? '#34d399'
          : sc.spell === 'solstice_ring'
          ? '#f5c56b'
          : sc.spell === 'gorge_tempest'
          ? '#2dd4bf'
          : sc.spell === 'totality_super'
          ? '#fb7185'
          : sc.spell === 'lagoon_surge'
          ? '#2dd4bf'
          : '#c084fc';
      ctx.lineWidth = Math.max(2, 3.5 * p.scale);
      ctx.globalAlpha = 0.8 * superAir;
      for (let wIdx = 0; wIdx < 3; wIdx++) {
        const wy = toY(0.2 + wIdx * 0.25);
        const wr = (54 + wIdx * 18) * p.scale;
        ctx.beginPath();
        ctx.ellipse(0, wy, wr, wr * 0.26, 0, timeSec * 14 + wIdx, timeSec * 14 + wIdx + Math.PI * 1.3);
        ctx.stroke();
      }
    }

    // Ch05 Orbital Cataclysm Zero-G Halo Ring around hero
    if (sc.spell === 'orbital_cataclysm') {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = Math.max(2, 3 * p.scale);
      ctx.globalAlpha = 0.85 * superAir;
      ctx.beginPath();
      ctx.ellipse(0, toY(0.45), 92 * p.scale, 28 * p.scale, Math.sin(timeSec * 8) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (sc && powerChargeAlpha > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraR = (78 + powerChargeAlpha * 38) * p.scale;
    const auraGrad = ctx.createRadialGradient(0, toY(0.34), auraR * 0.1, 0, toY(0.34), auraR);
    auraGrad.addColorStop(0, `rgba(255,255,255,${(0.32 * powerChargeAlpha).toFixed(2)})`);
    auraGrad.addColorStop(0.45, `${superColor}55`);
    auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, toY(0.34), auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1. Articulated Lower Legs & Boots (supports roundhouse/stomp kick on Boulder & dodge stride)
  const dodgeStride = sc || aa ? 0 : moveMag > 0.12 ? Math.sin(timeSec * 14) * moveMag : 0;
  const drawHeroLeg = (side: -1 | 1, adv: number, kickAmt: number) => {
    const braceOutX =
      side * (hurtCurve * 0.032 + superCrouch * 0.03 + superSlam * 0.04 + braceSquatX * 0.3) * drawW;
    const airTuckY = superAir * drawH * 0.05;
    const liftY = Math.max(0, -adv) * drawH * 0.055 + airTuckY + Math.max(0, kickAmt) * drawH * 0.14;
    const dropY = Math.max(0, adv) * drawH * 0.024;
    ctx.save();
    ctx.translate(braceOutX, hipY + dropY - liftY);
    if (kickAmt > 0.04) ctx.rotate(side * kickAmt * 0.32);
    ctx.scale(1 + adv * 0.075 + Math.max(0, kickAmt) * 0.14, 1 + adv * 0.05 - superAir * 0.06);
    ctx.translate(0, -hipY);

    ctx.beginPath();
    if (side === -1) {
      ctx.rect(toX(0), toY(splitY - 0.015), toX(0.508) - toX(0), toY(1) - toY(splitY - 0.015));
    } else {
      ctx.rect(toX(0.492), toY(splitY - 0.015), toX(1) - toX(0.492), toY(1) - toY(splitY - 0.015));
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(suitCanvas, originX, originY, drawW, drawH);
    ctx.restore();
  };

  if (dodgeStride >= 0) {
    drawHeroLeg(1, -dodgeStride, rightLegKick);
    drawHeroLeg(-1, dodgeStride, leftLegKick);
  } else {
    drawHeroLeg(-1, dodgeStride, leftLegKick);
    drawHeroLeg(1, -dodgeStride, rightLegKick);
  }

  // 2. Articulated Upper Body (splits shoulder-pivoted arms for BOTH Superpower AND regular weapons!)
  const torsoPivotY = toY(0.5);
  const torsoWhiplashRot = hurtDir * hurtCurve * 0.19;
  const torsoShiftX = hurtDir * hurtCurve * drawW * 0.055 - dodgeStride * drawW * 0.012;
  const torsoDropY = hurtCurve * drawH * 0.045 + superSlam * drawH * 0.03;

  ctx.save();
  ctx.translate(torsoShiftX, torsoPivotY + torsoDropY);
  ctx.rotate(torsoWhiplashRot);
  ctx.translate(0, -torsoPivotY);

  const hasArticulatedArms =
    Boolean(sc) || Math.abs(leftArmAngle) > 0.01 || Math.abs(rightArmAngle) > 0.01;

  if (hasArticulatedArms) {
    const drawArticulatedArm = (side: -1 | 1, rotAngle: number) => {
      const shX = toX(side === -1 ? 0.38 : 0.62);
      const shY = toY(0.24);
      ctx.save();
      ctx.translate(shX, shY);
      ctx.rotate(rotAngle);
      ctx.translate(-shX, -shY);

      ctx.beginPath();
      if (side === -1) {
        ctx.rect(toX(0), toY(0.03), toX(0.39) - toX(0), toY(0.43) - toY(0.03));
      } else {
        ctx.rect(toX(0.61), toY(0.03), toX(1) - toX(0.61), toY(0.43) - toY(0.03));
      }
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(suitCanvas, originX, originY, drawW, drawH);
      ctx.restore();
    };

    drawArticulatedArm(-1, leftArmAngle);
    drawArticulatedArm(1, rightArmAngle);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(toX(0.37), toY(0));
    ctx.lineTo(toX(0.63), toY(0));
    ctx.lineTo(toX(0.63), toY(0.34));
    ctx.lineTo(toX(0.665), toY(0.41));
    ctx.lineTo(toX(0.665), toY(splitY + 0.016));
    ctx.lineTo(toX(0.335), toY(splitY + 0.016));
    ctx.lineTo(toX(0.335), toY(0.41));
    ctx.lineTo(toX(0.37), toY(0.34));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(suitCanvas, originX, originY, drawW, drawH);
    ctx.restore();
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.rect(originX, originY, drawW, toY(splitY + 0.016) - originY);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(suitCanvas, originX, originY, drawW, drawH);

    // Additive impact flash silhouette strictly on armor pixels (zero background rectangle bleed)
    if (hurt > 0.08 && hurt <= 0.68) {
      ctx.globalAlpha = hurt * 0.52;
      ctx.drawImage(sprite.flash, originX, originY, drawW, drawH);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  ctx.restore();

  const getRotatedPalm = (side: -1 | 1, rotAngle: number) => {
    const shX = toX(side === -1 ? 0.38 : 0.62);
    const shY = toY(0.24);
    const palmX = toX(side === -1 ? 0.295 : 0.705);
    const palmY = toY(0.195);
    const dx = palmX - shX;
    const dy = palmY - shY;
    const c = Math.cos(rotAngle);
    const s = Math.sin(rotAngle);
    return {
      x: shX + dx * c - dy * s + torsoShiftX,
      y: shY + dx * s + dy * c + torsoDropY,
    };
  };

  // 3. Superpower Charging Orbs & Mission-Unique Overhead Effect
  if (sc && powerChargeAlpha > 0.06) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const leftPalm = getRotatedPalm(-1, leftArmAngle);
    const rightPalm = getRotatedPalm(1, rightArmAngle);
    const palmR = (24 + powerChargeAlpha * 24) * p.scale;

    [leftPalm, rightPalm].forEach((palm) => {
      const g = ctx.createRadialGradient(palm.x, palm.y, 2, palm.x, palm.y, palmR);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.38, superColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(palm.x, palm.y, palmR, 0, Math.PI * 2);
      ctx.fill();
    });

    if (leftArmAngle > 0.45 || rightArmAngle < -0.45 || sc.spell === 'rift_drop') {
      const midX = (leftPalm.x + rightPalm.x) * 0.5;
      const midY = (leftPalm.y + rightPalm.y) * 0.5 - 8 * p.scale;
      const crownR = (18 + superAir * 34 + powerChargeAlpha * 16) * p.scale;

      ctx.strokeStyle = superColor;
      ctx.lineWidth = Math.max(2, 4 * p.scale);
      ctx.globalAlpha = 0.85 * powerChargeAlpha;
      ctx.beginPath();
      ctx.moveTo(leftPalm.x, leftPalm.y);
      ctx.quadraticCurveTo(midX, midY - 12 * p.scale, rightPalm.x, rightPalm.y);
      ctx.stroke();

      // Ch01 Thunderstorm jagged crown sparks to sky
      if (sc.spell === 'thunderstorm') {
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = Math.max(1.5, 2.5 * p.scale);
        ctx.beginPath();
        ctx.moveTo(leftPalm.x, leftPalm.y);
        ctx.lineTo(leftPalm.x - 10 * p.scale, leftPalm.y - 45 * p.scale);
        ctx.moveTo(rightPalm.x, rightPalm.y);
        ctx.lineTo(rightPalm.x + 10 * p.scale, rightPalm.y - 45 * p.scale);
        ctx.stroke();
      }

      // Ch04 Rift Drop emerald tear opening between ripping hands
      if (sc.spell === 'rift_drop' && scT > 0.48 && scT < 0.78) {
        const tearW = Math.abs(rightPalm.x - leftPalm.x) * 0.55;
        ctx.fillStyle = '#064e3b';
        ctx.beginPath();
        ctx.ellipse(midX, midY, Math.max(14 * p.scale, tearW), 10 * p.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#34d399';
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      const cg = ctx.createRadialGradient(midX, midY, 2, midX, midY, crownR);
      cg.addColorStop(0, '#ffffff');
      cg.addColorStop(0.42, superColor);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(midX, midY, crownR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (aa) {
    // Active weapon muzzle / gauntlet flash synced directly to the rotated arms or kicking foot
    const aT = Math.min(1, aa.elapsed / aa.duration);
    const flashFade = Math.sin(aT * Math.PI);
    const leftPalm = getRotatedPalm(-1, leftArmAngle);
    const rightPalm = getRotatedPalm(1, rightArmAngle);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = (28 + flashFade * 20) * p.scale;
    const drawMuzzle = (mx: number, my: number) => {
      const grad = ctx.createRadialGradient(mx, my, 2, mx, my, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.42, aa.accentColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    };

    if (aa.spell === 'boulder') {
      const fx = toX(0.6);
      const fy = toY(0.74) - rightLegKick * 32 * p.scale;
      drawMuzzle(fx, fy);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = Math.max(2, 4.5 * p.scale);
      ctx.globalAlpha = 0.88 * flashFade;
      ctx.beginPath();
      ctx.arc(fx - 12 * p.scale, fy + 6 * p.scale, 38 * p.scale, -0.95, 0.55);
      ctx.stroke();
    } else if (aa.spell === 'pulse' || aa.spell === 'cryo' || aa.spell === 'arc_whip' || aa.spell === 'spore_bomb') {
      drawMuzzle(rightPalm.x, rightPalm.y);
    } else {
      drawMuzzle(leftPalm.x, leftPalm.y);
      drawMuzzle(rightPalm.x, rightPalm.y);
    }
    ctx.restore();
  } else if (operative.runePulse > 0.04) {
    ctx.globalCompositeOperation = 'lighter';
    const r = 34 * p.scale * operative.runePulse;
    const drawGauntletGlow = (gx: number, gy: number) => {
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, accentHex);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
    };
    drawGauntletGlow(-drawW * 0.26 + torsoShiftX, -anchorOffset + drawH * 0.34 + torsoDropY);
    drawGauntletGlow(drawW * 0.26 + torsoShiftX, -anchorOffset + drawH * 0.34 + torsoDropY);
  }

  ctx.restore();
}

function moveDeltaSign(dx: number): number {
  if (Math.abs(dx) < 6) return 0;
  return dx > 0 ? 1 : -1;
}

function drawAdditiveParticles(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  particles: VfxParticle[]
) {
  if (particles.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    const p = projectToScreen(pt.x, pt.y, pt.z, w, h, scratchProj);
    if (!p.visible) continue;
    const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
    const radius = Math.max(1.5, pt.size * p.scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDamageNumbers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  numbers: DamageNumber[]
) {
  if (numbers.length === 0) return;
  ctx.save();
  ctx.textAlign = 'center';
  for (let i = 0; i < numbers.length; i++) {
    const d = numbers[i];
    const p = projectToScreen(d.x, d.y, d.z, w, h, scratchProj);
    if (!p.visible) continue;
    const alpha = Math.max(0, 1 - d.life / d.maxLife);
    const fontSize = Math.max(14, Math.round(24 * d.scale * Math.max(0.75, p.scale)));
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${fontSize}px "Barlow Condensed", "Plus Jakarta Sans", sans-serif`;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4;
    ctx.strokeText(d.text, p.x, p.y);
    ctx.fillStyle = d.color;
    ctx.fillText(d.text, p.x, p.y);
  }
  ctx.restore();
}
