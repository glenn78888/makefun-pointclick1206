// Interactive hotspot registry, pointer hit-testing, and contextual cursor verb resolution.

import { getItemDef } from './inventory.js';

export const HOTSPOTS = {
  pier: [
    {
      id: 'boathouse_arch',
      name: 'Chart-House Arch',
      verb: 'enter',
      rect: { x: 54, y: 198, w: 176, h: 332 },
      pin: { x: 142, y: 312 },
      walkTo: { x: 228, y: 562 },
      faceDir: -1,
      targetScene: 'charthouse',
      arrivalPos: { x: 1020, y: 584, facing: -1 },
    },
    {
      id: 'tide_gauge',
      name: 'Brass Tide-Gauge',
      verb: 'inspect',
      rect: { x: 378, y: 158, w: 66, h: 356 },
      pin: { x: 412, y: 274 },
      walkTo: { x: 412, y: 550 },
      faceDir: 0,
    },
    {
      id: 'pier_lockbox',
      name: 'Barnacled Lockbox',
      verb: 'inspect',
      rect: { x: 462, y: 454, w: 102, h: 78 },
      pin: { x: 513, y: 472 },
      walkTo: { x: 513, y: 560 },
      faceDir: 0,
    },
    {
      id: 'bram_npc',
      name: 'Ferryman Bram',
      verb: 'talk',
      rect: { x: 720, y: 274, w: 118, h: 292 },
      pin: { x: 780, y: 266 },
      walkTo: { x: 646, y: 566 },
      faceDir: 1,
    },
    {
      id: 'signal_lantern',
      name: 'Harbor Signal Lantern',
      verb: 'use',
      rect: { x: 784, y: 52, w: 142, h: 484 },
      pin: { x: 842, y: 162 },
      walkTo: { x: 888, y: 562 },
      faceDir: -1,
    },
    {
      id: 'belfry_door',
      name: 'Watchtower Belfry',
      verb: 'enter',
      rect: { x: 1020, y: 182, w: 220, h: 370 },
      pin: { x: 1146, y: 342 },
      walkTo: { x: 978, y: 568 },
      faceDir: 1,
      targetScene: 'belfry',
      arrivalPos: { x: 880, y: 594, facing: -1 },
    },
  ],
  belfry: [
    {
      id: 'pendulum_clock',
      name: 'Counterweight Pendulum',
      verb: 'use',
      rect: { x: 56, y: 120, w: 160, h: 378 },
      pin: { x: 138, y: 194 },
      walkTo: { x: 242, y: 560 },
      faceDir: -1,
    },
    {
      id: 'great_bell',
      name: 'Great Tide-Bell',
      verb: 'use',
      rect: { x: 364, y: 140, w: 244, h: 274 },
      pin: { x: 486, y: 278 },
      walkTo: { x: 486, y: 552 },
      faceDir: 0,
    },
    {
      id: 'gothic_window',
      name: 'Marshland Window',
      verb: 'inspect',
      rect: { x: 596, y: 144, w: 122, h: 290 },
      pin: { x: 658, y: 246 },
      walkTo: { x: 618, y: 540 },
      faceDir: 1,
    },
    {
      id: 'sera_npc',
      name: 'Bell-Mender Sera',
      verb: 'talk',
      rect: { x: 720, y: 286, w: 118, h: 288 },
      pin: { x: 778, y: 276 },
      walkTo: { x: 646, y: 574 },
      faceDir: 1,
    },
    {
      id: 'winch_bench',
      name: 'Skylight Rope Winch',
      verb: 'inspect',
      rect: { x: 822, y: 304, w: 178, h: 168 },
      pin: { x: 904, y: 356 },
      walkTo: { x: 856, y: 566 },
      faceDir: 1,
    },
    {
      id: 'spiral_stairs',
      name: 'Stairs to Sunken Pier',
      verb: 'enter',
      rect: { x: 1010, y: 392, w: 252, h: 254 },
      pin: { x: 1126, y: 472 },
      walkTo: { x: 932, y: 594 },
      faceDir: 1,
      targetScene: 'pier',
      arrivalPos: { x: 955, y: 572, facing: -1 },
    },
  ],
  charthouse: [
    {
      id: 'tide_ledger',
      name: 'Tide-Harmonic Ledger',
      verb: 'inspect',
      rect: { x: 88, y: 214, w: 288, h: 318 },
      pin: { x: 232, y: 294 },
      walkTo: { x: 268, y: 584 },
      faceDir: -1,
    },
    {
      id: 'stained_window',
      name: 'Moonlit Tide-Window',
      verb: 'inspect',
      rect: { x: 492, y: 16, w: 184, h: 146 },
      pin: { x: 584, y: 88 },
      walkTo: { x: 584, y: 580 },
      faceDir: 0,
    },
    {
      id: 'astrolabe_orrery',
      name: 'Sunken Astrolabe',
      verb: 'use',
      rect: { x: 474, y: 152, w: 226, h: 376 },
      pin: { x: 586, y: 262 },
      walkTo: { x: 516, y: 582 },
      faceDir: 1,
    },
    {
      id: 'speaking_tubes',
      name: 'Brass Speaking-Tubes',
      verb: 'use',
      rect: { x: 804, y: 46, w: 200, h: 432 },
      pin: { x: 916, y: 326 },
      walkTo: { x: 874, y: 584 },
      faceDir: 1,
    },
    {
      id: 'pier_archway',
      name: 'Archway to Pier',
      verb: 'enter',
      rect: { x: 1054, y: 74, w: 220, h: 460 },
      pin: { x: 1166, y: 282 },
      walkTo: { x: 1084, y: 586 },
      faceDir: 1,
      targetScene: 'pier',
      arrivalPos: { x: 248, y: 566, facing: 1 },
    },
  ],
};

/** Returns all hotspots for the given scene id. */
export function getSceneHotspots(sceneId) {
  return HOTSPOTS[sceneId] ?? [];
}

/** Finds the frontmost hotspot whose bounding box contains (x, y). */
export function findHotspotAt(sceneId, x, y) {
  const list = getSceneHotspots(sceneId);
  // Check NPCs and smaller objects first so overlapping tall background items yield cleanly
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const h = list[i];
    if (x >= h.rect.x && x <= h.rect.x + h.rect.w && y >= h.rect.y && y <= h.rect.y + h.rect.h) {
      return h;
    }
  }
  return null;
}

const VERB_TEXT = {
  inspect: 'Inspect',
  talk: 'Talk to',
  use: 'Examine',
  enter: 'Enter',
};

/** Builds a crisp contextual cursor label communicating what answers back on click. */
export function resolveVerbLabel(state, hotspot) {
  if (!hotspot) return '';
  if (state.selectedItem) {
    const item = getItemDef(state.selectedItem);
    if (item) {
      return `Use ${item.name} on ${hotspot.name}`;
    }
  }
  if (hotspot.id === 'pendulum_clock' && state.memories.convinced_sera && !state.memories.pendulum_set_iv) {
    return `Calibrate ${hotspot.name}`;
  }
  if (hotspot.id === 'great_bell' && state.memories.striker_fitted && state.memories.pendulum_set_iv && !state.memories.bell_rung) {
    return `Ring ${hotspot.name}`;
  }
  if (hotspot.id === 'signal_lantern' && state.memories.beacon_lit) {
    return `Admire ${hotspot.name}`;
  }
  const verb = VERB_TEXT[hotspot.verb] ?? 'Inspect';
  return `${verb} · ${hotspot.name}`;
}
