// Inventory item definitions, slot geometry, and story-driven item helpers.

import { INVENTORY_Y } from './state.js';

export const ITEMS = {
  tuning_fork: {
    id: 'tuning_fork',
    name: 'Tuning Fork',
    fullName: 'Brass Tuning Fork',
    iconKey: 'itemFork',
    inspectText:
      'My etched brass tuning fork, calibrated to Low Salt-D. Strike it against bronze, gauges, or pipes to hear their true note.',
  },
  sextant_lens: {
    id: 'sextant_lens',
    name: 'Sextant Lens',
    fullName: 'Amber Sextant Lens',
    iconKey: 'itemLens',
    inspectText:
      'An amber-ground optical lens in a brass ring. Cuts through salt crust on old markings and focuses faint moonlight.',
  },
  striker_pin: {
    id: 'striker_pin',
    name: 'Striker Pin',
    fullName: 'Damped Striker Pin',
    iconKey: 'itemStriker',
    inspectText:
      'A heavy forged bronze bell-striker wrapped in cured leather cord — cushions a King-Tide strike so ancient bronze never cracks.',
  },
  ember_glass: {
    id: 'ember_glass',
    name: 'Ember-Glass',
    fullName: 'Signal Ember-Glass',
    iconKey: 'itemEmber',
    inspectText:
      'Sera\'s captive golden harbor flame inside a brass filigree orb. Bright enough to ignite the pier signal lantern through thick mist.',
  },
};

export const SLOT_COUNT = 4;

/** Looks up an item definition by id. */
export function getItemDef(itemId) {
  return ITEMS[itemId] ?? null;
}

/** Checks whether the player currently carries an item. */
export function hasItem(state, itemId) {
  return state.inventory.includes(itemId);
}

/** Adds an item to Maren's inventory strip if not already present. */
export function addItem(state, itemId) {
  if (!ITEMS[itemId] || hasItem(state, itemId)) return false;
  state.inventory.push(itemId);
  return true;
}

/** Removes a spent item from Maren's inventory strip and clears selection if active. */
export function removeItem(state, itemId) {
  const idx = state.inventory.indexOf(itemId);
  if (idx === -1) return false;
  state.inventory.splice(idx, 1);
  if (state.selectedItem === itemId) state.selectedItem = null;
  return true;
}

/** Toggles selection of an inventory item for point-and-click use on a scene hotspot. */
export function selectItem(state, itemId) {
  if (!itemId || !hasItem(state, itemId)) {
    state.selectedItem = null;
    return null;
  }
  state.selectedItem = state.selectedItem === itemId ? null : itemId;
  return state.selectedItem;
}

/** Returns layout rectangles for each slot in the bottom inventory strip. */
export function getInventorySlots() {
  const slots = [];
  const startX = 164;
  const slotW = 190;
  const slotH = 62;
  const gap = 14;
  const y = INVENTORY_Y + 9;
  for (let i = 0; i < SLOT_COUNT; i += 1) {
    slots.push({
      index: i,
      x: startX + i * (slotW + gap),
      y,
      w: slotW,
      h: slotH,
    });
  }
  return slots;
}

/** Returns the slot index under canvas coordinates (x, y), or -1. */
export function findInventorySlotAt(x, y) {
  const slots = getInventorySlots();
  for (const slot of slots) {
    if (x >= slot.x && x <= slot.x + slot.w && y >= slot.y && y <= slot.y + slot.h) {
      return slot.index;
    }
  }
  return -1;
}

/** Returns layout rectangles for the right-hand utility buttons on the inventory bar. */
export function getToolbarButtons() {
  const y = INVENTORY_Y + 18;
  const h = 44;
  return [
    { id: 'hotspots', label: 'Hotspots [Tab]', x: 990, y, w: 112, h },
    { id: 'journal', label: 'Journal [J]', x: 1110, y, w: 96, h },
    { id: 'audio', label: 'Sound', x: 1214, y, w: 52, h },
  ];
}

/** Returns the toolbar button id under canvas coordinates (x, y), or null. */
export function findToolbarButtonAt(x, y) {
  for (const btn of getToolbarButtons()) {
    if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
      return btn.id;
    }
  }
  return null;
}
