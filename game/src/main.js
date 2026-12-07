// Entry point for The Bell of Saltmarsh: loads local assets, wires input/audio, and drives the animation loop.

import { createAudioEngine } from './audio.js';
import { updateDialogue } from './dialogue.js';
import { attachInputHandlers } from './input.js';
import { loadAssets, renderFrame } from './render.js';
import { applyShotScenario } from './shots.js';
import { createGameState } from './state.js';
import { updateWalk } from './walk.js';

/** Updates transient visual effects (ripples, acoustic pulses, scene fade-in) each tick. */
function updateEffects(state, dt) {
  if (state.transitionAlpha > 0) {
    state.transitionAlpha = Math.max(0, state.transitionAlpha - dt * 2.6);
  }
  if (state.effects.clickRipple) {
    state.effects.clickRipple.life -= dt;
    if (state.effects.clickRipple.life <= 0) {
      state.effects.clickRipple = null;
    }
  }
  if (state.effects.bellPulse > 0) {
    state.effects.bellPulse = Math.max(0, state.effects.bellPulse - dt * 0.45);
  }
  if (state.effects.tubePulse > 0) {
    state.effects.tubePulse = Math.max(0, state.effects.tubePulse - dt * 0.65);
  }
  if (state.effects.astrolabeBeam > 0) {
    state.effects.astrolabeBeam = Math.max(0, state.effects.astrolabeBeam - dt * 0.4);
  }
}

/** Bootstraps the game canvas, local art assets, audio synthesizer, and optional ?shot= staging. */
async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const titleOverlay = document.getElementById('title-overlay');
  const startButton = document.getElementById('start-button');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const state = createGameState();
  const audio = createAudioEngine();
  const assets = await loadAssets();

  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');

  function startGame() {
    if (state.started) return;
    state.started = true;
    audio.unlock();
    audio.setAmbientScene(state.sceneId);
    audio.playUiClick();
    if (titleOverlay) titleOverlay.classList.add('hidden');
    canvas.focus();
  }

  function resetGame() {
    const fresh = createGameState();
    Object.assign(state, fresh);
    state.started = true;
    audio.setAmbientScene(state.sceneId);
  }

  if (startButton) {
    startButton.addEventListener('click', startGame);
  }

  attachInputHandlers(canvas, state, audio, startGame, resetGame);

  if (shotName && applyShotScenario(state, shotName)) {
    if (titleOverlay) titleOverlay.classList.add('hidden');
    renderFrame(ctx, state, assets);
    window.__SALT_MARSH_READY__ = true;
    return;
  }

  let lastTimestamp = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    state.time += dt;
    updateWalk(state, dt, audio);
    updateDialogue(state, dt);
    updateEffects(state, dt);
    renderFrame(ctx, state, assets);
    window.requestAnimationFrame(frame);
  }

  window.__SALT_MARSH_STATE__ = state;
  window.__SALT_MARSH_READY__ = true;
  window.requestAnimationFrame(frame);
}

bootstrap();
