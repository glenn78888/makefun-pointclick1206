// Responsive mouse & keyboard input handling: instant click-to-walk, right-click look, and shortcuts.

import { advanceDialogue, chooseDialogueOption, findDialogueChoiceAt, sayLine } from './dialogue.js';
import { findHotspotAt } from './hotspots.js';
import { findInventorySlotAt, findToolbarButtonAt, getItemDef, selectItem } from './inventory.js';
import { inspectHotspot, interactWithHotspot } from './puzzles.js';
import { SCENE_HEIGHT, STAGE_HEIGHT, STAGE_WIDTH } from './state.js';
import { startWalk } from './walk.js';

/** Maps client pointer coordinates cleanly into logical 1280x800 canvas space. */
function toStageCoords(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * STAGE_WIDTH,
    y: ((clientY - rect.top) / rect.height) * STAGE_HEIGHT,
  };
}

function findTopReplayButton(state, x, y) {
  if (!state.memories.beacon_lit) return null;
  if (x >= STAGE_WIDTH - 96 && x <= STAGE_WIDTH - 16 && y >= 12 && y <= 48) {
    return 'replay';
  }
  return null;
}

/** Updates hovered hotspot, inventory slot, dialogue choice, and toolbar button state. */
function updateHoverTargets(state) {
  const { x, y } = state.pointer;
  if (state.journalOpen) {
    state.pointer.hoveredHotspot = null;
    state.pointer.hoveredSlot = -1;
    state.pointer.hoveredChoice = -1;
    state.pointer.hoveredButton = findToolbarButtonAt(x, y);
    return;
  }
  state.pointer.hoveredChoice = findDialogueChoiceAt(state, x, y);
  state.pointer.hoveredSlot = findInventorySlotAt(x, y);
  state.pointer.hoveredButton = findTopReplayButton(state, x, y) ?? findToolbarButtonAt(x, y);
  state.pointer.hoveredHotspot =
    state.pointer.hoveredChoice === -1 && !state.pointer.hoveredButton && y < SCENE_HEIGHT
      ? findHotspotAt(state.sceneId, x, y)
      : null;
}

/** Attaches mouse and keyboard listeners for snappy, classic point-and-click feel. */
export function attachInputHandlers(canvas, state, audio, startGame, resetGame) {
  canvas.addEventListener('pointermove', (event) => {
    const pos = toStageCoords(canvas, event.clientX, event.clientY);
    state.pointer.x = pos.x;
    state.pointer.y = pos.y;
    state.pointer.inside = true;
    updateHoverTargets(state);
  });

  canvas.addEventListener('pointerleave', () => {
    state.pointer.inside = false;
    state.pointer.hoveredHotspot = null;
    state.pointer.hoveredSlot = -1;
    state.pointer.hoveredChoice = -1;
    state.pointer.hoveredButton = null;
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (!state.started) return;
    audio.unlock();
    const pos = toStageCoords(canvas, event.clientX, event.clientY);
    state.pointer.x = pos.x;
    state.pointer.y = pos.y;
    updateHoverTargets(state);

    // Right-click deselects held item or quick-looks at hotspot / inventory item
    if (state.selectedItem) {
      state.selectedItem = null;
      audio.playUiClick();
      return;
    }
    if (state.pointer.hoveredSlot !== -1) {
      const itemId = state.inventory[state.pointer.hoveredSlot];
      const item = getItemDef(itemId);
      if (item) {
        audio.playPaperRustle();
        sayLine(state, 'Maren', 'maren', item.inspectText);
      }
      return;
    }
    if (state.pointer.hoveredHotspot) {
      inspectHotspot(state, state.pointer.hoveredHotspot, audio);
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if (!state.started) {
      startGame();
      return;
    }
    audio.unlock();
    const pos = toStageCoords(canvas, event.clientX, event.clientY);
    state.pointer.x = pos.x;
    state.pointer.y = pos.y;
    state.pointer.inside = true;
    updateHoverTargets(state);

    // Close journal if open and clicked outside modal box
    if (state.journalOpen) {
      const btn = state.pointer.hoveredButton;
      if (btn === 'journal') {
        state.journalOpen = false;
        audio.playPaperRustle();
        return;
      }
      if (pos.x < 310 || pos.x > 970 || pos.y < 93 || pos.y > 563) {
        state.journalOpen = false;
        audio.playPaperRustle();
      }
      return;
    }

    // 1. Check toolbar utility buttons (and Replay button after victory)
    if (state.pointer.hoveredButton) {
      if (state.pointer.hoveredButton === 'replay' && resetGame) {
        audio.playUiClick();
        resetGame();
        return;
      }
      handleToolbarClick(state, state.pointer.hoveredButton, audio);
      return;
    }

    // 2. Check inventory slot click
    if (state.pointer.hoveredSlot !== -1) {
      const itemId = state.inventory[state.pointer.hoveredSlot];
      if (itemId) {
        const picked = selectItem(state, itemId);
        const item = getItemDef(itemId);
        audio.playUiClick();
        if (picked && item) {
          sayLine(state, 'Maren', 'maren', `${item.fullName} selected — ${item.inspectText}`);
        }
      }
      return;
    }

    // 3. Check dialogue bar click -> instantly completes typing
    if (pos.y >= SCENE_HEIGHT && pos.y < 720) {
      advanceDialogue(state);
      return;
    }

    // 4. Check open branching dialogue choices
    if (state.pointer.hoveredChoice !== -1) {
      chooseDialogueOption(state, state.pointer.hoveredChoice, audio);
      updateHoverTargets(state);
      return;
    }

    // 5. Clicking in the painted scene closes dialogue choices if open
    if (state.dialogue.choices) {
      state.dialogue.choices = null;
    }

    // 6. Click on hotspot -> walk immediately to interaction point and trigger action
    if (state.pointer.hoveredHotspot) {
      const targetHotspot = state.pointer.hoveredHotspot;
      state.effects.clickRipple = { x: targetHotspot.walkTo.x, y: targetHotspot.walkTo.y, life: 0.45, maxLife: 0.45 };
      startWalk(
        state,
        targetHotspot.walkTo.x,
        targetHotspot.walkTo.y,
        () => {
          interactWithHotspot(state, targetHotspot, audio);
          updateHoverTargets(state);
        },
        targetHotspot.faceDir,
      );
      return;
    }

    // 7. Click open ground in scene -> instant walk + clear selected item
    if (pos.y < SCENE_HEIGHT) {
      if (state.selectedItem) {
        state.selectedItem = null;
        audio.playUiClick();
      }
      state.effects.clickRipple = { x: pos.x, y: Math.max(525, Math.min(606, pos.y)), life: 0.45, maxLife: 0.45 };
      startWalk(state, pos.x, pos.y);
    }
  });

  window.addEventListener('keydown', (event) => {
    if (!state.started) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        startGame();
      }
      return;
    }

    if (event.key === 'Tab') {
      event.preventDefault();
      state.showHotspots = !state.showHotspots;
      audio.playUiClick();
      return;
    }
    if (event.key === 'j' || event.key === 'J') {
      state.journalOpen = !state.journalOpen;
      audio.playPaperRustle();
      return;
    }
    if (event.key === 'm' || event.key === 'M') {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      return;
    }
    if (event.key === 'Escape') {
      state.selectedItem = null;
      state.journalOpen = false;
      state.dialogue.choices = null;
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      advanceDialogue(state);
      return;
    }
    // Number keys 1-5 select inventory slots or pick dialogue choices
    if (/^[1-5]$/.test(event.key)) {
      const idx = Number(event.key) - 1;
      if (state.dialogue.choices && state.dialogue.choices[idx]) {
        chooseDialogueOption(state, idx, audio);
      } else if (state.inventory[idx]) {
        const picked = selectItem(state, state.inventory[idx]);
        const item = getItemDef(state.inventory[idx]);
        audio.playUiClick();
        if (picked && item) {
          sayLine(state, 'Maren', 'maren', `${item.fullName} selected — ${item.inspectText}`);
        }
      }
    }
  });
}

/** Handles clicks on the right-hand toolbar buttons (Hotspots, Journal, Sound). */
function handleToolbarClick(state, buttonId, audio) {
  if (buttonId === 'hotspots') {
    state.showHotspots = !state.showHotspots;
    audio.playUiClick();
  } else if (buttonId === 'journal') {
    state.journalOpen = !state.journalOpen;
    audio.playPaperRustle();
  } else if (buttonId === 'audio') {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
  }
}
