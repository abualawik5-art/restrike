import { BallState, PaddleState, EngineConfig, LightingConfig, RenderToggles } from '../types';
import { Pseudo3DMath } from './Pseudo3DMath';

export const GameRenderer = {
  renderOpponentCharacter: (
    ctx: CanvasRenderingContext2D,
    opponentPad: PaddleState,
    config: EngineConfig,
    w: number,
    h: number,
    isCyber: boolean,
    currentTime: number
  ) => {
    // Standing firmly behind the far edge of the table
    const groundZ = opponentPad.z + 120;
    const groundPos = Pseudo3DMath.project({ x: opponentPad.x, y: -140, z: groundZ }, config, w, h);
    if (!groundPos.visible) return;

    const s = groundPos.scale;
    const bodyW = 120 * s;
    const bodyH = 220 * s;
    const charX = groundPos.x;
    const charY = groundPos.y;

    ctx.save();

    // 1. Perspective Drop Shadow (Grounds the character)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(charX, charY, bodyW * 0.5, bodyW * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Body Silhouette (Stylized Arcade Avatar)
    const bodyGrad = ctx.createLinearGradient(charX - bodyW, charY - bodyH, charX + bodyW, charY);
    if (isCyber) {
      bodyGrad.addColorStop(0, '#1e1b4b');
      bodyGrad.addColorStop(1, '#312e81');
    } else {
      bodyGrad.addColorStop(0, '#1e293b');
      bodyGrad.addColorStop(1, '#334155');
    }

    // Main Torso
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(charX - bodyW * 0.4, charY - bodyH * 0.85, bodyW * 0.8, bodyH * 0.75, 25 * s);
    ctx.fill();

    // Shoulders / Arms
    ctx.beginPath();
    ctx.ellipse(charX, charY - bodyH * 0.7, bodyW * 0.55, bodyW * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Head (Floating slightly above)
    const headSize = 48 * s;
    const headY = charY - bodyH * 0.95 - (Math.sin(currentTime * 0.003) * 4 * s);
    
    // Head Glow / Aura
    const headGlow = ctx.createRadialGradient(charX, headY, 0, charX, headY, headSize * 1.5);
    headGlow.addColorStop(0, isCyber ? 'rgba(56, 189, 248, 0.2)' : 'rgba(251, 191, 36, 0.15)');
    headGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = headGlow;
    ctx.beginPath();
    ctx.arc(charX, headY, headSize * 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isCyber ? '#0f172a' : '#1e293b';
    ctx.beginPath();
    ctx.arc(charX, headY, headSize, 0, Math.PI * 2);
    ctx.fill();

    // Face / Visor
    ctx.fillStyle = isCyber ? '#38bdf8' : '#fbbf24';
    ctx.beginPath();
    ctx.roundRect(charX - headSize * 0.6, headY - headSize * 0.2, headSize * 1.2, headSize * 0.35, 4 * s);
    ctx.fill();

    // Team LED Indicator
    ctx.fillStyle = '#f43f5e'; // Opponent Red
    ctx.beginPath();
    ctx.arc(charX - headSize * 0.3, headY - headSize * 0.5, 3 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  },

  renderPaddle: (
    ctx: CanvasRenderingContext2D,
    pad: PaddleState,
    config: EngineConfig,
    w: number,
    h: number,
    isPlayer: boolean,
    currentTime: number,
    isCyber: boolean
  ) => {
    const proj = Pseudo3DMath.project({ x: pad.x, y: pad.y, z: pad.z }, config, w, h);
    if (!proj.visible) return;

    const s = proj.scale;
    const pw = pad.width * s;
    const ph = pad.height * s;
    const px = proj.x;
    const py = proj.y;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(pad.tiltAngle);

    // --- 1. RENDER HANDLE ---
    const handleW = 24 * s;
    const handleH = 85 * s;
    const handleY = ph * 0.45;
    
    const handleGrad = ctx.createLinearGradient(-handleW/2, handleY, handleW/2, handleY + handleH);
    handleGrad.addColorStop(0, '#451a03'); // Dark walnut
    handleGrad.addColorStop(0.5, '#78350f'); 
    handleGrad.addColorStop(1, '#451a03');

    ctx.fillStyle = handleGrad;
    ctx.beginPath();
    ctx.roundRect(-handleW/2, handleY, handleW, handleH, 6 * s);
    ctx.fill();

    // Grip Tape Detail
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1 * s;
    for (let gy = 15; gy < handleH - 10; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(-handleW/2 + 2, handleY + gy);
      ctx.lineTo(handleW/2 - 2, handleY + gy + 4);
      ctx.stroke();
    }

    // --- 2. RENDER BLADE (The rubber hitting surface) ---
    // Paddle Blade Outline / Core
    const bladeW = pw;
    const bladeH = ph;
    
    // Multi-layered depth for the rubber
    ctx.fillStyle = '#0f172a'; // Core wood edge
    ctx.beginPath();
    ctx.ellipse(0, 0, bladeW * 0.52, bladeH * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rubber Surface
    const rubberColor = isPlayer ? (isCyber ? '#0ea5e9' : '#e11d48') : (isCyber ? '#f43f5e' : '#1e293b');
    const rubberGrad = ctx.createRadialGradient(-bladeW * 0.2, -bladeH * 0.2, 5, 0, 0, bladeW * 0.6);
    rubberGrad.addColorStop(0, rubberColor);
    rubberGrad.addColorStop(1, isPlayer ? '#9f1239' : '#0f172a');

    ctx.fillStyle = rubberGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, bladeW * 0.5, bladeH * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // --- 3. HIT FLASH EFFECT ---
    if (pad.actionCooldown && pad.actionCooldown > 0) {
      const flashAlpha = pad.actionCooldown / 12;
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, bladeW * 0.55, bladeH * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // --- 4. BRANDING / DECAL ---
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.font = `black ${10 * s}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('PRO-X', 0, bladeH * 0.2);

    ctx.restore();
  },

  renderFloorGrid: (ctx: CanvasRenderingContext2D, config: EngineConfig, w: number, h: number, isCyber: boolean) => {
    const gridCount = 12;
    const gridSpacing = 400;
    const floorY_grid = -140;
    const gridMaxZ = 2400;

    ctx.save();
    ctx.strokeStyle = isCyber ? 'rgba(56, 189, 248, 0.1)' : 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;

    for (let gx = -3; gx <= 3; gx++) {
      const x = gx * gridSpacing;
      const pStart = Pseudo3DMath.project({ x, y: floorY_grid, z: -400 }, config, w, h);
      const pEnd = Pseudo3DMath.project({ x, y: floorY_grid, z: gridMaxZ }, config, w, h);
      if (pStart.visible && pEnd.visible) {
        ctx.beginPath(); ctx.moveTo(pStart.x, pStart.y); ctx.lineTo(pEnd.x, pEnd.y); ctx.stroke();
      }
    }

    for (let gz = 0; gz <= gridCount; gz++) {
      const z = gz * (gridMaxZ / gridCount);
      const pL = Pseudo3DMath.project({ x: -2000, y: floorY_grid, z }, config, w, h);
      const pR = Pseudo3DMath.project({ x: 2000, y: floorY_grid, z }, config, w, h);
      if (pL.visible && pR.visible) {
        const alpha = Math.max(0, 0.08 * (1 - z / gridMaxZ));
        ctx.strokeStyle = isCyber ? `rgba(56, 189, 248, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y); ctx.stroke();
      }
    }
    ctx.restore();
  },

  renderTable: (ctx: CanvasRenderingContext2D, config: EngineConfig, w: number, h: number, isCyber: boolean) => {
    const tableHalfW = config.tableWidth * 0.5;
    const tableLength = config.tableLength;
    const pNearL = Pseudo3DMath.project({ x: -tableHalfW, y: 0, z: 0 }, config, w, h);
    const pNearR = Pseudo3DMath.project({ x: tableHalfW, y: 0, z: 0 }, config, w, h);
    const pFarR = Pseudo3DMath.project({ x: tableHalfW, y: 0, z: tableLength }, config, w, h);
    const pFarL = Pseudo3DMath.project({ x: -tableHalfW, y: 0, z: tableLength }, config, w, h);

    // Floor Shadow
    const shadowCenterX = (pNearL.x + pNearR.x + pFarL.x + pFarR.x) * 0.25;
    const shadowCenterY = (pNearL.y + pFarL.y) * 0.5 + 20;
    const shadowRadiusX = (pNearR.x - pNearL.x) * 0.72;
    const shadowRadiusY = Math.max(12, (pNearL.y - pFarL.y) * 0.8);
    const floorShadowGrad = ctx.createRadialGradient(shadowCenterX, shadowCenterY, 15, shadowCenterX, shadowCenterY, Math.max(20, shadowRadiusX));
    floorShadowGrad.addColorStop(0, 'rgba(2, 6, 23, 0.65)'); floorShadowGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = floorShadowGrad; ctx.beginPath(); ctx.ellipse(shadowCenterX, shadowCenterY, Math.max(10, shadowRadiusX), Math.max(5, shadowRadiusY), 0, 0, Math.PI * 2); ctx.fill();

    // Table Legs
    const floorY = -140;
    const legInset = 40;
    const legPositions = [{ x: -tableHalfW + legInset, z: legInset }, { x: tableHalfW - legInset, z: legInset }, { x: tableHalfW - legInset, z: tableLength - legInset }, { x: -tableHalfW + legInset, z: tableLength - legInset }];
    legPositions.forEach(pos => {
      const top = Pseudo3DMath.project({ x: pos.x, y: 0, z: pos.z }, config, w, h);
      const bottom = Pseudo3DMath.project({ x: pos.x, y: floorY, z: pos.z }, config, w, h);
      if (top.visible && bottom.visible) {
        ctx.beginPath(); ctx.moveTo(top.x - 7 * top.scale, top.y); ctx.lineTo(top.x + 7 * top.scale, top.y); ctx.lineTo(bottom.x + 7 * bottom.scale, bottom.y); ctx.lineTo(bottom.x - 7 * bottom.scale, bottom.y); ctx.closePath();
        ctx.fillStyle = `rgba(15, 23, 42, ${1 - (pos.z / tableLength) * 0.4})`; ctx.fill();
      }
    });

    // Surface
    ctx.beginPath(); ctx.moveTo(pNearL.x, pNearL.y); ctx.lineTo(pNearR.x, pNearR.y); ctx.lineTo(pFarR.x, pFarR.y); ctx.lineTo(pFarL.x, pFarL.y); ctx.closePath();
    const tableGrad = ctx.createLinearGradient(0, pFarL.y, 0, pNearL.y);
    if (isCyber) { tableGrad.addColorStop(0, '#042f2e'); tableGrad.addColorStop(1, '#115e59'); } else { tableGrad.addColorStop(0, '#102852'); tableGrad.addColorStop(1, '#22509a'); }
    ctx.fillStyle = tableGrad; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * pNearL.scale; ctx.stroke();

    // Thickness
    ctx.beginPath(); ctx.moveTo(pNearL.x, pNearL.y); ctx.lineTo(pNearR.x, pNearR.y); ctx.lineTo(pNearR.x, pNearR.y + 16); ctx.lineTo(pNearL.x, pNearL.y + 16); ctx.closePath();
    ctx.fillStyle = isCyber ? '#021817' : '#0f172a'; ctx.fill(); ctx.stroke();

    // Center Line
    const pCN = Pseudo3DMath.project({ x: 0, y: 0, z: 0 }, config, w, h);
    const pCF = Pseudo3DMath.project({ x: 0, y: 0, z: tableLength }, config, w, h);
    ctx.beginPath(); ctx.moveTo(pCN.x, pCN.y); ctx.lineTo(pCF.x, pCF.y); ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; ctx.lineWidth = 3 * pNearL.scale; ctx.stroke();
  },

  renderNet: (ctx: CanvasRenderingContext2D, config: EngineConfig, w: number, h: number, isCyber: boolean) => {
    const tableHalfW = config.tableWidth * 0.5;
    const netZ = config.tableLength * 0.5;
    const netHeight = 45 * (config.netHeightMultiplier ?? 1.0);
    const pL = Pseudo3DMath.project({ x: -tableHalfW, y: 0, z: netZ }, config, w, h);
    const pR = Pseudo3DMath.project({ x: tableHalfW, y: 0, z: netZ }, config, w, h);
    const pLT = Pseudo3DMath.project({ x: -tableHalfW, y: netHeight, z: netZ }, config, w, h);
    const pRT = Pseudo3DMath.project({ x: tableHalfW, y: netHeight, z: netZ }, config, w, h);

    ctx.beginPath(); ctx.moveTo(pL.x, pL.y); ctx.lineTo(pR.x, pR.y); ctx.lineTo(pRT.x, pRT.y); ctx.lineTo(pLT.x, pLT.y); ctx.closePath();
    ctx.fillStyle = 'rgba(241, 245, 249, 0.32)'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * pLT.scale;
    ctx.beginPath(); ctx.moveTo(pLT.x, pLT.y); ctx.lineTo(pRT.x, pRT.y); ctx.stroke();
  },

  renderBall: (
    ctx: CanvasRenderingContext2D,
    ball: BallState,
    config: EngineConfig,
    w: number,
    h: number,
    currentTime: number,
    toggles: RenderToggles,
    lighting: LightingConfig
  ) => {
    const proj = Pseudo3DMath.project({ x: ball.x, y: ball.y, z: ball.z }, config, w, h);
    if (!proj.visible) return;

    const s = proj.scale;
    const r = ball.radius * s;
    const bx = proj.x;
    const by = proj.y;

    const isCyber = toggles.gameTheme === 'cyber-racer';

    // --- 1. RENDER CONTACT SHADOW (CRITICAL FOR DEPTH PERCEPTION) ---
    if (toggles.enableFakeShadow) {
      const shadowZ = ball.z;
      const shadowProj = Pseudo3DMath.project({ x: ball.x, y: 0, z: shadowZ }, config, w, h);
      if (shadowProj.visible) {
        // Shadow size and opacity inversely proportional to height (Y)
        const heightFactor = Math.max(0, 1 - ball.y / 450);
        const shadowR = r * (1 + (1 - heightFactor) * 1.2);
        const shadowAlpha = 0.5 * heightFactor * (1 - ball.z / (config.tableLength * 1.2));
        
        const shadGrad = ctx.createRadialGradient(shadowProj.x, shadowProj.y, 0, shadowProj.x, shadowProj.y, shadowR);
        shadGrad.addColorStop(0, `rgba(2, 6, 23, ${shadowAlpha})`);
        shadGrad.addColorStop(1, `rgba(2, 6, 23, 0)`);
        
        ctx.fillStyle = shadGrad;
        ctx.beginPath();
        ctx.ellipse(shadowProj.x, shadowProj.y, shadowR, shadowR * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // --- 2. RENDER BALL BODY ---
    ctx.save();
    ctx.translate(bx, by);
    
    // Apply visual spin rotation
    const spinAngle = (ball.z * 0.015) + (currentTime * 0.002);
    ctx.rotate(spinAngle);

    // Ball Base Material
    const ballColor = isCyber ? '#fbbf24' : '#ffffff';
    
    // Normal-Mapped 2D Shader Simulation (Simulated 3D Spherical Lighting)
    if (toggles.enableNormalLighting) {
      const lightAzRad = (lighting.azimuth * Math.PI) / 180;
      const lightElRad = (lighting.elevation * Math.PI) / 180;
      
      const lx = Math.cos(lightAzRad) * Math.cos(lightElRad);
      const ly = -Math.sin(lightElRad);
      
      const ballGrad = ctx.createRadialGradient(
        lx * r * 0.6, ly * r * 0.6, r * 0.1,
        0, 0, r
      );
      ballGrad.addColorStop(0, isCyber ? '#fef3c7' : '#ffffff'); // Specular highlight
      ballGrad.addColorStop(0.3, ballColor);
      ballGrad.addColorStop(1, isCyber ? '#b45309' : '#94a3b8'); // Shadow core
      ctx.fillStyle = ballGrad;
    } else {
      ctx.fillStyle = ballColor;
    }

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Subsurface Scattering Detail (The ITTF logo or ball seam)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0.2, 1.2);
    ctx.stroke();

    // Cyber Glow
    if (isCyber) {
      ctx.shadowBlur = 15 * s;
      ctx.shadowColor = '#fbbf24';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.4)';
      ctx.lineWidth = 2 * s;
      ctx.stroke();
    }

    ctx.restore();
  },

  renderLightIndicator: (
    ctx: CanvasRenderingContext2D,
    light: LightingConfig,
    w: number
  ) => {
    ctx.save();
    const cx = w - 40;
    const cy = 40;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
    ctx.fill();

    const radAz = (light.azimuth * Math.PI) / 180;
    const radEl = (light.elevation * Math.PI) / 180;
    const lx = Math.cos(radAz) * 12;
    const ly = -Math.sin(radEl) * 12;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + lx, cy + ly);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx + lx, cy + ly, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
};
