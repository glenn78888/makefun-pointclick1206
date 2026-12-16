// Core game state store, NPC memory ledger, puzzle flags, and field journal entries.

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 800;
export const SCENE_HEIGHT = 656;
export const DIALOGUE_Y = 656;
export const DIALOGUE_HEIGHT = 64;
export const INVENTORY_Y = 720;
export const INVENTORY_HEIGHT = 80;

/** Creates a fresh initial state for a new playthrough of The Bell of Saltmarsh. */
export function createGameState() {
  return {
    sceneId: 'pier',
    time: 0,
    started: false,
    muted: false,
    showHotspots: false,
    journalOpen: false,
    transitionAlpha: 0,
    transitionTarget: null,
    player: {
      x: 345,
      y: 574,
      targetX: 345,
      targetY: 574,
      facing: 1,
      walking: false,
      stridePhase: 0,
      pendingAction: null,
    },
    inventory: ['tuning_fork', 'sextant_lens'],
    selectedItem: null,
    /** Explicit ledger of actions & conversations remembered by Bram and Sera. */
    memories: {
      met_bram: false,
      asked_about_lockbox: false,
      read_manifest: false,
      found_tide_mark: false,
      tested_gauge_pitch: false,
      bram_confirmed_sera_fear: false,
      read_ledger: false,
      chimed_speaking_tube: false,
      aligned_astrolabe: false,
      met_sera: false,
      told_sera_about_ferry: false,
      forced_pendulum: false,
      convinced_sera: false,
      pendulum_set_iv: false,
      striker_fitted: false,
      bell_rung: false,
      beacon_lit: false,
    },
    /** Tracks how many times each hotspot was examined so scenes reward re-reading. */
    inspectCounts: {},
    /** Ordered clues & NPC memory notes shown in Maren's Field Journal. */
    journal: [
      {
        id: 'arrival',
        title: 'Arrival at Oakhaven Pier',
        text: 'The Tide-Bell is silent on King-Tide Eve. Ferryman Bram waits by the unlit harbor lantern.',
      },
    ],
    dialogue: {
      speaker: 'Maren',
      portrait: 'maren',
      fullText: 'The fog is thickening over Oakhaven marsh. I should speak with the ferryman and inspect the pier.',
      visibleChars: 999,
      choices: null,
      npcId: null,
      timer: 0,
    },
    effects: {
      clickRipple: null,
      bellPulse: 0,
      tubePulse: 0,
      astrolabeBeam: 0,
      beaconGlow: 0,
      ferryProgress: 0,
    },
    pointer: {
      x: 640,
      y: 400,
      inside: false,
      hoveredHotspot: null,
      hoveredSlot: -1,
      hoveredButton: null,
      hoveredChoice: -1,
    },
  };
}

/** Records a memory flag and optionally appends a matching clue to Maren's Field Journal. */
export function recordMemory(state, key, journalEntry = null) {
  const alreadyKnown = Boolean(state.memories[key]);
  state.memories[key] = true;
  if (!alreadyKnown && journalEntry) {
    addJournalEntry(state, journalEntry.id, journalEntry.title, journalEntry.text);
  }
  return !alreadyKnown;
}

/** Checks whether a specific story or NPC memory flag has been recorded. */
export function hasMemory(state, key) {
  return Boolean(state.memories[key]);
}

/** Appends a unique note to Maren's Field Journal. */
export function addJournalEntry(state, id, title, text) {
  if (state.journal.some((entry) => entry.id === id)) return;
  state.journal.push({ id, title, text });
}

/** Increments and returns the examination count for a hotspot (1-based). */
export function bumpInspectCount(state, hotspotId) {
  const next = (state.inspectCounts[hotspotId] ?? 0) + 1;
  state.inspectCounts[hotspotId] = next;
  return next;
}

/** Returns a concise narrative goal line reflecting current puzzle progress. */
export function getCurrentObjective(state) {
  const m = state.memories;
  if (m.beacon_lit) return 'Harbor Beacon Lit · Ferry Guided Home';
  if (m.bell_rung) return 'Light the Harbor Signal Lantern on the Pier';
  if (m.convinced_sera && m.aligned_astrolabe) return 'Fit the Striker, Set Pendulum to IV & Ring the Tide-Bell';
  if (m.read_ledger && m.found_tide_mark) return 'Present the Fourth Harmonic Evidence to Sera in the Belfry';
  if (m.read_ledger) return 'Focus Light on the Astrolabe & Check the Pier Tide-Gauge';
  return 'Investigate the Silent Tide-Bell across Pier, Chart-House & Belfry';
}
