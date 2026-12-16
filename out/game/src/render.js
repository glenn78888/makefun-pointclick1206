// Layered hand-painted storybook canvas renderer: scenes, characters, lighting, hotspots, dialogue, inventory & cursor.

import { getCurrentDialogueText, getDialogueChoiceRects } from './dialogue.js';
import { getSceneHotspots, resolveVerbLabel } from './hotspots.js';
import { getInventorySlots, getItemDef, getToolbarButtons } from './inventory.js';
import { getScene, scaleAtDepth } from './scenes.js';
import {
  DIALOGUE_HEIGHT,
  DIALOGUE_Y,
  getCurrentObjective,
  INVENTORY_HEIGHT,
  INVENTORY_Y,
  SCENE_HEIGHT,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from './state.js';

const ASSET_PATHS = {
  bgPier: './assets/bg-pier.jpg',
  bgBelfry: './assets/bg-belfry.jpg',
  bgCharthouse: './assets/bg-charthouse.jpg',
  charMaren: './assets/char-maren.png',
  charBram: './assets/char-bram.png',
  charSera: './assets/char-sera.png',
  portraitMaren: './assets/portrait-maren.png',
  portraitBram: './assets/portrait-bram.png',
  portraitSera: './assets/portrait-sera.png',
  itemFork: './assets/item-fork.png',
  itemLens: './assets/item-lens.png',
  itemStriker: './assets/item-striker.png',
  itemEmber: './assets/item-ember.png',
};

/** Preloads all local game artwork from game/assets/ with zero network requests. */
export function loadAssets() {
  const entries = Object.entries(ASSET_PATHS);
  const assets = {};
  return Promise.all(
    entries.map(
      ([key, src]) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            assets[key] = img;
            resolve();
          };
          img.onerror = () => {
            assets[key] = null;
            resolve();
          };
          img.src = src;
        }),
    ),
  ).then(() => assets);
}

/** Draws a rounded rectangle path cleanly. */
function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Word-wraps text into at most `maxLines` lines within `maxWidth`. */
function wrapText(ctx, text, maxWidth, maxLines = 2) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  // Append remaining words onto the last line if we broke early
  const consumed = lines.join(' ').split(/\s+/).length;
  if (consumed < words.length && lines.length > 0) {
    lines[lines.length - 1] = `${lines[lines.length - 1]} ${words.slice(consumed).join(' ')}`;
  }
  return lines.slice(0, maxLines);
}

/** Renders the complete 1280x800 frame of The Bell of Saltmarsh. */
export function renderFrame(ctx, state, assets) {
  ctx.save();
  ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  drawPaintedScene(ctx, state, assets);
  drawSceneAtmosphere(ctx, state);
  drawCharacters(ctx, state, assets);
  drawHotspotsLayer(ctx, state);
  drawTopSceneRibbon(ctx, state);
  drawDialogueChoices(ctx, state);

  if (state.transitionAlpha > 0.01) {
    ctx.fillStyle = `rgba(10, 14, 22, ${state.transitionAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, STAGE_WIDTH, SCENE_HEIGHT);
  }

  drawDialogueBar(ctx, state, assets);
  drawInventoryStrip(ctx, state, assets);

  if (state.journalOpen) {
    drawJournalModal(ctx, state);
  }

  if (state.pointer.inside) {
    drawContextualCursor(ctx, state, assets);
  }

  ctx.restore();
}

/** Draws the active scene's painted gouache background inside the 1280x656 stage area. */
function drawPaintedScene(ctx, state, assets) {
  const scene = getScene(state.sceneId);
  const bg = assets[scene.backgroundKey];
  if (bg) {
    ctx.drawImage(bg, 0, 0, STAGE_WIDTH, SCENE_HEIGHT);
  } else {
    ctx.fillStyle = '#192130';
    ctx.fillRect(0, 0, STAGE_WIDTH, SCENE_HEIGHT);
  }
}

/** Draws living atmospheric lighting, mist drift, acoustic pulses, and finale beacon effects. */
function drawSceneAtmosphere(ctx, state) {
  const t = state.time;
  const m = state.memories;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, STAGE_WIDTH, SCENE_HEIGHT);
  ctx.clip();

  if (state.sceneId === 'pier') {
    // Gentle drifting marsh mist ribbons
    for (let i = 0; i < 3; i += 1) {
      const drift = ((t * (10 + i * 4) + i * 410) % 1500) - 180;
      const y = 305 + i * 38;
      const grad = ctx.createRadialGradient(drift, y, 20, drift, y, 240);
      grad.addColorStop(0, m.beacon_lit ? 'rgba(255, 226, 165, 0.08)' : 'rgba(182, 205, 222, 0.11)');
      grad.addColorStop(1, 'rgba(182, 205, 222, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(drift - 240, y - 65, 480, 130);
    }

    // Subtle turquoise glow inside the boathouse arch
    const archGlow = ctx.createRadialGradient(168, 336, 8, 168, 336, 95);
    const pulse = 0.20 + Math.sin(t * 2.1) * 0.04;
    archGlow.addColorStop(0, `rgba(78, 224, 204, ${pulse.toFixed(3)})`);
    archGlow.addColorStop(1, 'rgba(78, 224, 204, 0)');
    ctx.fillStyle = archGlow;
    ctx.fillRect(70, 235, 200, 200);

    // Subtle golden shimmer on tide-gauge once IV mark is uncovered
    if (m.found_tide_mark) {
      const markGlow = ctx.createRadialGradient(412, 294, 4, 412, 294, 46);
      markGlow.addColorStop(0, 'rgba(255, 214, 118, 0.38)');
      markGlow.addColorStop(1, 'rgba(255, 214, 118, 0)');
      ctx.fillStyle = markGlow;
      ctx.beginPath();
      ctx.arc(412, 294, 46, 0, Math.PI * 2);
      ctx.fill();
    }

    // Finale: Blazing Harbor Signal Lantern + sweeping golden beams + answering ferry bow-lantern!
    if (m.beacon_lit || state.effects.beaconGlow > 0.02) {
      const power = m.beacon_lit ? 1.0 : state.effects.beaconGlow;
      const lx = 824;
      const ly = 152;
      const flicker = 0.94 + Math.sin(t * 5.2) * 0.06;

      // Sweeping golden volumetric light beams across the marsh and pier
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const beamLeft = ctx.createLinearGradient(lx, ly, 260, 390);
      beamLeft.addColorStop(0, `rgba(255, 222, 132, ${(0.52 * power * flicker).toFixed(3)})`);
      beamLeft.addColorStop(0.55, `rgba(248, 194, 92, ${(0.20 * power).toFixed(3)})`);
      beamLeft.addColorStop(1, 'rgba(248, 194, 92, 0)');
      ctx.fillStyle = beamLeft;
      ctx.beginPath();
      ctx.moveTo(lx - 10, ly - 18);
      ctx.lineTo(250, 265);
      ctx.lineTo(310, 445);
      ctx.lineTo(lx - 6, ly + 22);
      ctx.closePath();
      ctx.fill();

      const beamDown = ctx.createRadialGradient(lx, ly, 10, lx, ly, 260);
      beamDown.addColorStop(0, `rgba(255, 246, 200, ${(0.95 * power * flicker).toFixed(3)})`);
      beamDown.addColorStop(0.24, `rgba(255, 198, 92, ${(0.58 * power * flicker).toFixed(3)})`);
      beamDown.addColorStop(0.65, `rgba(245, 165, 62, ${(0.18 * power).toFixed(3)})`);
      beamDown.addColorStop(1, 'rgba(245, 165, 62, 0)');
      ctx.fillStyle = beamDown;
      ctx.beginPath();
      ctx.arc(lx, ly, 260, 0, Math.PI * 2);
      ctx.fill();

      // Warm golden wash reflecting across the pier stones & water
      const waterRefl = ctx.createRadialGradient(690, 465, 18, 690, 465, 220);
      waterRefl.addColorStop(0, `rgba(255, 206, 112, ${(0.24 * power).toFixed(3)})`);
      waterRefl.addColorStop(1, 'rgba(255, 206, 112, 0)');
      ctx.fillStyle = waterRefl;
      ctx.fillRect(460, 340, 460, 220);
      ctx.restore();

      // Distant evening ferry silhouette & double-blinking warm amber bow-lamp across the marsh!
      const fx = 642 - Math.sin(t * 0.25) * 10;
      const fy = 352;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 24, 36, 0.92)';
      ctx.beginPath();
      ctx.moveTo(fx - 44, fy + 6);
      ctx.lineTo(fx + 42, fy + 6);
      ctx.lineTo(fx + 32, fy + 18);
      ctx.lineTo(fx - 34, fy + 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(fx - 16, fy - 10, 26, 16);
      ctx.fillRect(fx + 4, fy - 22, 6, 14);
      const blink = 0.78 + 0.22 * Math.sin(t * 3.8);
      // Warm amber bow-lamp + rippling reflection in the dark marsh water
      const bowGlow = ctx.createRadialGradient(fx - 30, fy + 2, 2, fx - 30, fy + 2, 42);
      bowGlow.addColorStop(0, `rgba(255, 244, 184, ${(0.98 * blink).toFixed(3)})`);
      bowGlow.addColorStop(0.42, `rgba(255, 188, 78, ${(0.52 * blink).toFixed(3)})`);
      bowGlow.addColorStop(1, 'rgba(255, 188, 78, 0)');
      ctx.fillStyle = bowGlow;
      ctx.beginPath();
      ctx.arc(fx - 30, fy + 2, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 206, 108, ${(0.45 * blink).toFixed(3)})`;
      ctx.fillRect(fx - 34, fy + 21, 10, 3);
      ctx.fillRect(fx - 31, fy + 28, 7, 2);
      ctx.fillRect(fx - 33, fy + 34, 5, 2);
      ctx.restore();
    }
  } else if (state.sceneId === 'belfry') {
    // Warm flickering workbench lamp halo
    const lampPulse = 0.28 + Math.sin(t * 4.1) * 0.04;
    const lampGrad = ctx.createRadialGradient(996, 360, 12, 996, 360, 170);
    lampGrad.addColorStop(0, `rgba(255, 212, 120, ${lampPulse.toFixed(3)})`);
    lampGrad.addColorStop(1, 'rgba(255, 186, 82, 0)');
    ctx.fillStyle = lampGrad;
    ctx.beginPath();
    ctx.arc(996, 360, 170, 0, Math.PI * 2);
    ctx.fill();

    // Floating dust motes in the twilight gothic window
    ctx.fillStyle = 'rgba(220, 234, 255, 0.34)';
    for (let i = 0; i < 14; i += 1) {
      const mx = 480 + ((i * 73 + t * 9) % 240);
      const my = 155 + ((i * 47 + Math.sin(t + i) * 18) % 290);
      ctx.beginPath();
      ctx.arc(mx, my, 1.5 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }

    // Visual Notch IV brass calibration badge on the Counterweight Pendulum once calibrated
    if (m.pendulum_set_iv) {
      ctx.save();
      roundRectPath(ctx, 110, 286, 62, 26, 5);
      ctx.fillStyle = 'rgba(20, 24, 34, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#f2c973';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#ffe59c';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Notch IV', 141, 299);
      ctx.restore();
    }

    // Golden harmonic resonance ripples when Great Tide-Bell is struck or active
    if (m.bell_rung || state.effects.bellPulse > 0.01) {
      const ringPhase = state.effects.bellPulse > 0.01 ? 1 - state.effects.bellPulse : (t * 0.42) % 1;
      for (let k = 0; k < 2; k += 1) {
        const p = (ringPhase + k * 0.45) % 1;
        const rad = 52 + p * 235;
        const alpha = (1 - p) * (state.effects.bellPulse > 0.01 ? 0.65 : 0.24);
        ctx.strokeStyle = `rgba(255, 222, 134, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 3 - p * 1.5;
        ctx.beginPath();
        ctx.arc(486, 305, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (state.sceneId === 'charthouse') {
    // Warm amber reading lamp halo over the Tide-Harmonic Ledger
    const deskGlow = ctx.createRadialGradient(232, 148, 12, 232, 195, 195);
    deskGlow.addColorStop(0, 'rgba(255, 206, 112, 0.28)');
    deskGlow.addColorStop(1, 'rgba(255, 190, 92, 0)');
    ctx.fillStyle = deskGlow;
    ctx.beginPath();
    ctx.arc(232, 195, 195, 0, Math.PI * 2);
    ctx.fill();

    // Focused golden moonbeam once Amber Sextant Lens is placed into the Sunken Astrolabe
    if (m.aligned_astrolabe || state.effects.astrolabeBeam > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const beam = ctx.createLinearGradient(586, 250, 586, 480);
      beam.addColorStop(0, 'rgba(255, 228, 142, 0.72)');
      beam.addColorStop(1, 'rgba(248, 196, 94, 0.06)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(574, 245);
      ctx.lineTo(598, 245);
      ctx.lineTo(638, 495);
      ctx.lineTo(534, 495);
      ctx.closePath();
      ctx.fill();

      const lensCore = ctx.createRadialGradient(586, 254, 4, 586, 254, 48);
      lensCore.addColorStop(0, 'rgba(255, 245, 196, 0.92)');
      lensCore.addColorStop(0.5, 'rgba(246, 188, 86, 0.44)');
      lensCore.addColorStop(1, 'rgba(246, 188, 86, 0)');
      ctx.fillStyle = lensCore;
      ctx.beginPath();
      ctx.arc(586, 254, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle acoustic rings rising from the speaking-tubes after chiming
    if (m.chimed_speaking_tube || state.effects.tubePulse > 0.01) {
      const p = state.effects.tubePulse > 0.01 ? 1 - state.effects.tubePulse : (t * 0.55) % 1;
      const rad = 16 + p * 74;
      const alpha = (1 - p) * (state.effects.tubePulse > 0.01 ? 0.65 : 0.25);
      ctx.strokeStyle = `rgba(244, 212, 134, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(964, 332, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Click destination ground ripple for snappy click-to-walk feedback
  if (state.effects.clickRipple) {
    const rip = state.effects.clickRipple;
    const progress = 1 - rip.life / rip.maxLife;
    const radius = 8 + progress * 28;
    const alpha = Math.max(0, (1 - progress) * 0.72);
    ctx.strokeStyle = `rgba(242, 206, 128, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rip.x, rip.y, radius, radius * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/** Draws NPCs and Maren depth-sorted by foot baseline with soft grounded shadows and natural motion. */
function drawCharacters(ctx, state, assets) {
  const scene = getScene(state.sceneId);
  const drawables = [];

  for (const npc of scene.npcs) {
    drawables.push({
      kind: 'npc',
      id: npc.id,
      y: npc.y,
      x: npc.x,
      scale: npc.scale,
      facing: npc.facing,
      sprite: assets[npc.spriteKey],
      walking: false,
      stridePhase: 0,
    });
  }

  drawables.push({
    kind: 'player',
    id: 'maren',
    y: state.player.y,
    x: state.player.x,
    scale: scaleAtDepth(state.sceneId, state.player.y),
    facing: state.player.facing,
    sprite: assets.charMaren,
    walking: state.player.walking,
    stridePhase: state.player.stridePhase,
  });

  drawables.sort((a, b) => a.y - b.y);

  for (const actor of drawables) {
    if (!actor.sprite) continue;
    const breathe = Math.sin(state.time * 2.2 + (actor.kind === 'npc' ? 1.7 : 0)) * 0.008;
    const walkBob = actor.walking ? Math.abs(Math.sin(actor.stridePhase)) * 6.5 : 0;
    const walkTilt = actor.walking ? Math.sin(actor.stridePhase) * 0.035 : 0;
    const drawW = actor.sprite.width * actor.scale;
    const drawH = actor.sprite.height * actor.scale * (1 + breathe);

    ctx.save();
    // Soft grounded shadow anchoring boots to the planks/stones
    ctx.fillStyle = 'rgba(8, 10, 16, 0.44)';
    ctx.beginPath();
    ctx.ellipse(actor.x, actor.y + 2, drawW * 0.36, 10 * actor.scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm lantern aura around Bram's handheld storm lantern
    if (actor.id === 'bram') {
      const lx = actor.x + drawW * 0.24;
      const ly = actor.y - drawH * 0.29;
      const halo = ctx.createRadialGradient(lx, ly, 4, lx, ly, 72);
      halo.addColorStop(0, 'rgba(255, 210, 114, 0.38)');
      halo.addColorStop(1, 'rgba(255, 196, 84, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(lx, ly, 72, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sprite transform: base sprite for Maren faces right (+1); Bram & Sera base sprites face left (-1)
    const flipX = actor.kind === 'player' ? (actor.facing < 0 ? -1 : 1) : 1;
    ctx.translate(actor.x, actor.y - walkBob);
    ctx.rotate(walkTilt);
    ctx.scale(flipX, 1);
    ctx.drawImage(actor.sprite, -drawW / 2, -drawH + 6, drawW, drawH);
    ctx.restore();
  }
}

/** Draws diegetic hotspot glints, Tab-revealed labels, and hovered brass brackets so usable hotspots read clearly. */
function drawHotspotsLayer(ctx, state) {
  const hotspots = getSceneHotspots(state.sceneId);
  const hovered = state.pointer.hoveredHotspot;

  for (const h of hotspots) {
    const isHovered = hovered && hovered.id === h.id;
    const pulse = 0.62 + 0.38 * Math.sin(state.time * 3.1 + h.pin.x * 0.02);

    // Subtle brass diamond glint on usable hotspots (always softly readable without breaking immersion)
    ctx.save();
    const px = h.pin.x;
    const py = h.pin.y;
    const r = isHovered ? 9.5 : state.showHotspots ? 8 : 5.5;

    ctx.fillStyle = isHovered
      ? 'rgba(255, 232, 156, 0.96)'
      : `rgba(232, 188, 102, ${(state.showHotspots ? 0.90 : 0.48 * pulse).toFixed(3)})`;
    ctx.strokeStyle = 'rgba(20, 16, 12, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px, py - r);
    ctx.lineTo(px + r, py);
    ctx.lineTo(px, py + r);
    ctx.lineTo(px - r, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft outer ring when revealed or hovered
    if (isHovered || state.showHotspots) {
      ctx.strokeStyle = isHovered ? 'rgba(255, 224, 138, 0.85)' : 'rgba(232, 188, 102, 0.50)';
      ctx.lineWidth = isHovered ? 2 : 1.3;
      ctx.beginPath();
      ctx.arc(px, py, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw crisp corner highlight brackets around the hovered hotspot
    if (isHovered) {
      const b = h.rect;
      const len = 18;
      ctx.strokeStyle = 'rgba(248, 212, 128, 0.88)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(b.x, b.y + len);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x + len, b.y);
      // Top-right
      ctx.moveTo(b.x + b.w - len, b.y);
      ctx.lineTo(b.x + b.w, b.y);
      ctx.lineTo(b.x + b.w, b.y + len);
      // Bottom-left
      ctx.moveTo(b.x, b.y + b.h - len);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.lineTo(b.x + len, b.y + b.h);
      // Bottom-right
      ctx.moveTo(b.x + b.w - len, b.y + b.h);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.lineTo(b.x + b.w, b.y + b.h - len);
      ctx.stroke();
    }

    // Label pills when [Tab] Hotspots mode is active (skipping hovered one which gets the full verb badge)
    if (state.showHotspots && !isHovered) {
      drawTagPill(ctx, h.name, px, py - 24, false);
    }
    if (isHovered) {
      const verbText = resolveVerbLabel(state, h);
      drawTagPill(ctx, verbText, px, Math.max(54, py - 28), true);
    }
    ctx.restore();
  }
}

/** Draws a high-contrast antique-slate label pill centered above a hotspot pin. */
function drawTagPill(ctx, label, cx, cy, emphasized) {
  ctx.save();
  ctx.font = emphasized
    ? '600 14px system-ui, -apple-system, "Segoe UI", sans-serif'
    : '600 13px system-ui, -apple-system, "Segoe UI", sans-serif';
  const metrics = ctx.measureText(label);
  const padX = emphasized ? 13 : 10;
  const pillW = Math.ceil(metrics.width + padX * 2);
  const pillH = emphasized ? 28 : 24;
  const x = Math.max(12, Math.min(STAGE_WIDTH - pillW - 12, Math.round(cx - pillW / 2)));
  const y = Math.max(46, Math.min(SCENE_HEIGHT - pillH - 10, Math.round(cy - pillH / 2)));

  roundRectPath(ctx, x, y, pillW, pillH, 5);
  ctx.fillStyle = emphasized ? 'rgba(22, 27, 38, 0.94)' : 'rgba(18, 22, 32, 0.86)';
  ctx.fill();
  ctx.strokeStyle = emphasized ? '#f2cb78' : 'rgba(212, 168, 87, 0.62)';
  ctx.lineWidth = emphasized ? 1.8 : 1.2;
  ctx.stroke();

  ctx.fillStyle = emphasized ? '#fff3d2' : '#e8dcc4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + pillW / 2, y + pillH / 2 + 0.5);
  ctx.restore();
}

/** Draws the sleek top scene title and current objective ribbon. */
function drawTopSceneRibbon(ctx, state) {
  const scene = getScene(state.sceneId);
  ctx.save();

  // Left location plaque
  roundRectPath(ctx, 16, 12, 286, 36, 5);
  ctx.fillStyle = 'rgba(15, 20, 30, 0.80)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 168, 87, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#f3d287';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(scene.name, 28, 30);

  // Right objective / victory pill (+ Replay button once mystery is solved)
  const goal = getCurrentObjective(state);
  ctx.font = '600 12.5px system-ui, -apple-system, "Segoe UI", sans-serif';
  const replayPad = state.memories.beacon_lit ? 92 : 0;
  const goalW = Math.min(470, Math.ceil(ctx.measureText(goal).width) + 34);
  const rx = STAGE_WIDTH - goalW - 16 - replayPad;
  roundRectPath(ctx, rx, 12, goalW, 36, 5);
  ctx.fillStyle = state.memories.beacon_lit ? 'rgba(66, 48, 16, 0.88)' : 'rgba(15, 20, 30, 0.80)';
  ctx.fill();
  ctx.strokeStyle = state.memories.beacon_lit ? '#f6d482' : 'rgba(212, 168, 87, 0.45)';
  ctx.lineWidth = state.memories.beacon_lit ? 1.8 : 1.2;
  ctx.stroke();

  ctx.fillStyle = state.memories.beacon_lit ? '#fff2c4' : '#e4d7be';
  ctx.textAlign = 'center';
  ctx.fillText(goal, rx + goalW / 2, 30);

  if (state.memories.beacon_lit) {
    const bx = STAGE_WIDTH - 96;
    roundRectPath(ctx, bx, 12, 80, 36, 5);
    ctx.fillStyle = state.pointer.hoveredButton === 'replay' ? 'rgba(128, 92, 32, 0.94)' : 'rgba(24, 30, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = '#f6d482';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.font = '700 12.5px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('Replay', bx + 40, 30);
  }
  ctx.restore();
}

/** Draws clickable branching dialogue choice buttons neatly above the dialogue bar. */
function drawDialogueChoices(ctx, state) {
  const rects = getDialogueChoiceRects(state);
  if (rects.length === 0) return;

  ctx.save();
  for (const r of rects) {
    const hovered = state.pointer.hoveredChoice === r.index;
    const isKeyDeduction = r.choice.label.startsWith('★');
    roundRectPath(ctx, r.x, r.y, r.w, r.h, 5);
    ctx.fillStyle = hovered
      ? 'rgba(54, 43, 22, 0.96)'
      : isKeyDeduction
        ? 'rgba(38, 32, 18, 0.94)'
        : 'rgba(18, 23, 34, 0.93)';
    ctx.fill();
    ctx.strokeStyle = hovered || isKeyDeduction ? '#f5cf7c' : 'rgba(212, 168, 87, 0.55)';
    ctx.lineWidth = hovered || isKeyDeduction ? 2 : 1.3;
    ctx.stroke();

    ctx.fillStyle = hovered || isKeyDeduction ? '#fff4d4' : '#ece1cb';
    ctx.font = '600 14.5px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.choice.label, r.x + 16, r.y + r.h / 2 + 1);
  }
  ctx.restore();
}

/** Draws the dedicated dialogue ribbon with character portrait medallion and crisp 1-2 line dialogue. */
function drawDialogueBar(ctx, state, assets) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, DIALOGUE_Y, 0, DIALOGUE_Y + DIALOGUE_HEIGHT);
  grad.addColorStop(0, '#1a2130');
  grad.addColorStop(1, '#131824');
  ctx.fillStyle = grad;
  ctx.fillRect(0, DIALOGUE_Y, STAGE_WIDTH, DIALOGUE_HEIGHT);

  // Antique brass divider lines
  ctx.fillStyle = '#c89b4b';
  ctx.fillRect(0, DIALOGUE_Y, STAGE_WIDTH, 2);
  ctx.fillStyle = 'rgba(212, 168, 87, 0.35)';
  ctx.fillRect(0, DIALOGUE_Y + DIALOGUE_HEIGHT - 1, STAGE_WIDTH, 1);

  // Circular portrait medallion
  const px = 44;
  const py = DIALOGUE_Y + DIALOGUE_HEIGHT / 2;
  const pr = 25;
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fillStyle = '#252f42';
  ctx.fill();
  ctx.clip();
  const portKey =
    state.dialogue.portrait === 'bram'
      ? 'portraitBram'
      : state.dialogue.portrait === 'sera'
        ? 'portraitSera'
        : 'portraitMaren';
  const portImg = assets[portKey];
  if (portImg) {
    ctx.drawImage(portImg, px - pr, py - pr, pr * 2, pr * 2);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.strokeStyle = '#dfb564';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Speaker nameplate
  const speaker = state.dialogue.speaker.toUpperCase();
  ctx.font = '700 12px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillStyle = '#eab962';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(speaker, 82, DIALOGUE_Y + 8);

  // Spoken/narrated dialogue line(s)
  const visible = getCurrentDialogueText(state);
  ctx.font = '500 17.5px Georgia, "Palatino Linotype", serif';
  ctx.fillStyle = '#f6ecd7';
  const lines = wrapText(ctx, visible, STAGE_WIDTH - 110, 2);
  if (lines.length === 1) {
    ctx.fillText(lines[0], 82, DIALOGUE_Y + 29);
  } else if (lines.length >= 2) {
    ctx.font = '500 16px Georgia, "Palatino Linotype", serif';
    ctx.fillText(lines[0], 82, DIALOGUE_Y + 23);
    ctx.fillText(lines[1], 82, DIALOGUE_Y + 42);
  }
  ctx.restore();
}

/** Draws the tactile bottom inventory strip with painted item icons, labels, and toolbar buttons. */
function drawInventoryStrip(ctx, state, assets) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, INVENTORY_Y, 0, STAGE_HEIGHT);
  grad.addColorStop(0, '#121620');
  grad.addColorStop(1, '#0b0e15');
  ctx.fillStyle = grad;
  ctx.fillRect(0, INVENTORY_Y, STAGE_WIDTH, INVENTORY_HEIGHT);

  // Left satchel emblem
  ctx.fillStyle = '#d4a857';
  ctx.font = '700 12px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('FIELD SATCHEL', 22, INVENTORY_Y + 20);
  ctx.fillStyle = '#9aa3b2';
  ctx.font = '500 12px system-ui, -apple-system, "Segoe UI", sans-serif';
  const countText = `${state.inventory.length} ${state.inventory.length === 1 ? 'item' : 'items'} carried`;
  ctx.fillText(countText, 22, INVENTORY_Y + 38);

  // Inventory item slots
  const slots = getInventorySlots();
  for (const slot of slots) {
    const itemId = state.inventory[slot.index] ?? null;
    const item = itemId ? getItemDef(itemId) : null;
    const isSelected = Boolean(itemId && state.selectedItem === itemId);
    const isHovered = state.pointer.hoveredSlot === slot.index;

    roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, 6);
    if (isSelected) {
      ctx.fillStyle = 'rgba(130, 92, 32, 0.42)';
    } else if (item && isHovered) {
      ctx.fillStyle = 'rgba(54, 62, 82, 0.72)';
    } else if (item) {
      ctx.fillStyle = 'rgba(28, 35, 49, 0.88)';
    } else {
      ctx.fillStyle = 'rgba(17, 21, 31, 0.52)';
    }
    ctx.fill();

    ctx.strokeStyle = isSelected
      ? '#f7d27e'
      : item && isHovered
        ? '#d9b163'
        : item
          ? 'rgba(212, 168, 87, 0.52)'
          : 'rgba(212, 168, 87, 0.16)';
    ctx.lineWidth = isSelected ? 2.4 : 1.3;
    ctx.stroke();

    if (item) {
      const icon = assets[item.iconKey];
      if (icon) {
        ctx.drawImage(icon, slot.x + 6, slot.y + 5, 52, 52);
      }
      ctx.fillStyle = isSelected ? '#fff6dc' : '#f0e4cc';
      ctx.font = '700 14px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.name, slot.x + 64, slot.y + 23);

      ctx.fillStyle = isSelected ? '#f7d27e' : '#9ca7b8';
      ctx.font = '600 11.5px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillText(isSelected ? 'Active · Click scene' : `Slot ${slot.index + 1} · Use`, slot.x + 64, slot.y + 43);
    } else {
      ctx.fillStyle = 'rgba(130, 142, 160, 0.25)';
      ctx.font = '500 11px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('—', slot.x + slot.w / 2, slot.y + slot.h / 2);
    }
  }

  // Utility toolbar buttons on the right
  for (const btn of getToolbarButtons()) {
    const active =
      (btn.id === 'hotspots' && state.showHotspots) ||
      (btn.id === 'journal' && state.journalOpen) ||
      (btn.id === 'audio' && !state.muted);
    const hovered = state.pointer.hoveredButton === btn.id;

    roundRectPath(ctx, btn.x, btn.y, btn.w, btn.h, 5);
    ctx.fillStyle = hovered
      ? 'rgba(72, 58, 30, 0.90)'
      : active && btn.id !== 'audio'
        ? 'rgba(84, 62, 24, 0.82)'
        : 'rgba(26, 33, 46, 0.90)';
    ctx.fill();
    ctx.strokeStyle = hovered || (active && btn.id !== 'audio') ? '#f2ca78' : 'rgba(212, 168, 87, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.fillStyle = '#efe3cc';
    ctx.font = '600 12px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let text = btn.label;
    if (btn.id === 'journal') text = `Journal (${state.journal.length})`;
    if (btn.id === 'audio') text = state.muted ? 'Mute' : 'SFX';
    ctx.fillText(text, btn.x + btn.w / 2, btn.y + btn.h / 2 + 0.5);
  }

  ctx.restore();
}

/** Draws Maren's Field Journal modal showing clues & NPC memories recorded during play. */
function drawJournalModal(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 11, 18, 0.72)';
  ctx.fillRect(0, 0, STAGE_WIDTH, SCENE_HEIGHT);

  const w = 660;
  const h = 470;
  const x = Math.round((STAGE_WIDTH - w) / 2);
  const y = Math.round((SCENE_HEIGHT - h) / 2);

  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = '#1b2230';
  ctx.fill();
  ctx.strokeStyle = '#dfb463';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f4d388';
  ctx.font = '700 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText("Maren Voss's Field Journal", x + 28, y + 22);

  ctx.fillStyle = '#aab4c5';
  ctx.font = '600 12px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Press J or Click Outside to Close', x + w - 26, y + 28);

  let rowY = y + 66;
  const recent = state.journal.slice(-6);
  for (const entry of recent) {
    roundRectPath(ctx, x + 24, rowY, w - 48, 56, 5);
    ctx.fillStyle = 'rgba(13, 17, 26, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 168, 87, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#efc56d';
    ctx.font = '700 13.5px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`◆ ${entry.title}`, x + 36, rowY + 9);

    ctx.fillStyle = '#e5dac3';
    ctx.font = '400 13px Georgia, serif';
    const lines = wrapText(ctx, entry.text, w - 82, 2);
    ctx.fillText(lines[0] ?? '', x + 36, rowY + 28);
    if (lines[1]) ctx.fillText(lines[1], x + 36, rowY + 43);
    rowY += 64;
  }

  ctx.restore();
}

/** Draws a crisp brass contextual cursor that immediately communicates what answers back. */
function drawContextualCursor(ctx, state, assets) {
  const { x, y, hoveredHotspot } = state.pointer;
  ctx.save();
  ctx.translate(x, y);

  if (state.selectedItem) {
    const item = getItemDef(state.selectedItem);
    const icon = item ? assets[item.iconKey] : null;
    if (icon) {
      ctx.drawImage(icon, -20, -20, 40, 40);
    }
    ctx.strokeStyle = hoveredHotspot ? '#ffe08a' : '#d4a857';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
  } else if (hoveredHotspot) {
    // Glowing brass reticle answering back when over an interactive hotspot
    ctx.fillStyle = 'rgba(255, 226, 146, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffdf88';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic clean brass pointer arrow
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 20);
    ctx.lineTo(6, 15);
    ctx.lineTo(13, 15);
    ctx.closePath();
    ctx.fillStyle = '#f2d38a';
    ctx.fill();
    ctx.strokeStyle = '#1b1510';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}
