// Immediate click-to-walk locomotion, stride animation, and arrival interaction dispatch.

import { clampToWalkZone } from './scenes.js';

const WALK_SPEED = 310; // Pixels per second — snappy, responsive pacing with zero sluggish waits.
const ARRIVAL_THRESHOLD = 6;

/** Commands Maren to walk immediately toward (destX, destY) with an optional arrival callback. */
export function startWalk(state, destX, destY, onArrive = null, endFacing = 0) {
  const clamped = clampToWalkZone(state.sceneId, destX, destY);
  const player = state.player;
  const dx = clamped.x - player.x;
  const dy = clamped.y - player.y;
  const dist = Math.hypot(dx, dy);

  if (Math.abs(dx) > 4) {
    player.facing = dx >= 0 ? 1 : -1;
  }

  if (dist <= ARRIVAL_THRESHOLD) {
    player.x = clamped.x;
    player.y = clamped.y;
    player.targetX = clamped.x;
    player.targetY = clamped.y;
    player.walking = false;
    player.pendingAction = null;
    if (endFacing !== 0) player.facing = endFacing;
    if (onArrive) onArrive();
    return;
  }

  player.targetX = clamped.x;
  player.targetY = clamped.y;
  player.walking = true;
  player.pendingAction = { callback: onArrive, endFacing };
}

/** Cancels active walking without triggering any pending interaction. */
export function stopWalk(state) {
  const player = state.player;
  player.targetX = player.x;
  player.targetY = player.y;
  player.walking = false;
  player.pendingAction = null;
}

/** Advances Maren's walk stride and triggers her arrival action the instant she reaches the target. */
export function updateWalk(state, dt, audio) {
  const player = state.player;
  if (!player.walking) return;

  const dx = player.targetX - player.x;
  const dy = player.targetY - player.y;
  const dist = Math.hypot(dx, dy);
  const step = WALK_SPEED * dt;

  if (Math.abs(dx) > 2) {
    player.facing = dx >= 0 ? 1 : -1;
  }

  const prevStepBeat = Math.floor(player.stridePhase / Math.PI);
  player.stridePhase += dt * 11.5;
  const nextStepBeat = Math.floor(player.stridePhase / Math.PI);
  if (nextStepBeat !== prevStepBeat && audio) {
    audio.playFootstep(state.sceneId);
  }

  if (dist <= step || dist <= ARRIVAL_THRESHOLD) {
    player.x = player.targetX;
    player.y = player.targetY;
    player.walking = false;
    const pending = player.pendingAction;
    player.pendingAction = null;
    if (pending) {
      if (pending.endFacing !== 0) player.facing = pending.endFacing;
      if (pending.callback) pending.callback();
    }
    return;
  }

  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
}

/** Returns whether Maren is currently walking across the scene. */
export function isWalking(state) {
  return Boolean(state.player.walking);
}
