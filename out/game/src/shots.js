// Deterministic screenshot scenario staging (?shot=cover|belfry|archive|beacon) using real game state.

import { finishDialogueTyping, sayLine } from './dialogue.js';
import { getSceneHotspots } from './hotspots.js';
import { addItem, removeItem } from './inventory.js';
import { recordMemory } from './state.js';

/** Applies a deterministic live gameplay scenario when ?shot=<name> is requested in the URL. */
export function applyShotScenario(state, shotName) {
  if (!shotName) return false;

  state.started = true;
  state.showHotspots = true;
  state.journalOpen = false;
  state.transitionAlpha = 0;
  state.dialogue.choices = null;
  state.time = 2.4;

  if (shotName === 'cover') {
    state.sceneId = 'pier';
    state.player.x = 310;
    state.player.y = 576;
    state.player.facing = 1;
    state.inventory = ['tuning_fork', 'sextant_lens'];
    state.selectedItem = null;
    recordMemory(state, 'met_bram', {
      id: 'met_bram',
      title: 'Bram the Toll-Ferryman',
      text: 'The Tide-Bell went silent after Tuesday\'s gale, stranding the evening ferry outside the sandbar.',
    });
    recordMemory(state, 'read_manifest', {
      id: 'read_manifest',
      title: '1894 Harbor Manifest',
      text: 'Captain Hallow etched the safe King-Tide harmonic onto the pier\'s brass tide-gauge.',
    });
    const tideGauge = getSceneHotspots('pier').find((h) => h.id === 'tide_gauge');
    state.pointer.inside = true;
    state.pointer.x = 414;
    state.pointer.y = 316;
    state.pointer.hoveredHotspot = tideGauge ?? null;
    sayLine(
      state,
      'Ferryman Bram',
      'bram',
      'Sharp eyes, rummaging through my 1894 lockbox! If Hallow\'s manifest mentions a tide-mark, turn your amber lens on that brass gauge.',
    );
    finishDialogueTyping(state);
    return true;
  }

  if (shotName === 'belfry') {
    state.sceneId = 'belfry';
    state.player.x = 342;
    state.player.y = 590;
    state.player.facing = 1;
    removeItem(state, 'sextant_lens');
    addItem(state, 'striker_pin');
    state.selectedItem = 'striker_pin';
    recordMemory(state, 'met_bram', { id: 'met_bram', title: 'Bram', text: 'Ferry waiting in fog.' });
    recordMemory(state, 'read_manifest', { id: 'read_manifest', title: '1894 Manifest', text: 'Tide-mark clue.' });
    recordMemory(state, 'found_tide_mark', { id: 'found_tide_mark', title: 'Tide-Mark IV', text: 'Fourth Harmonic.' });
    recordMemory(state, 'read_ledger', { id: 'read_ledger', title: 'Harmonic Ledger', text: 'Notch IV + damped striker.' });
    recordMemory(state, 'chimed_speaking_tube', { id: 'chimed_tube', title: 'Speaking-Tube', text: 'Chimed Low Salt-D.' });
    recordMemory(state, 'aligned_astrolabe', { id: 'aligned_astrolabe', title: 'Striker Pin', text: 'Claimed striker pin.' });
    recordMemory(state, 'convinced_sera', { id: 'convinced_sera', title: 'Sera Convinced', text: 'Unlocked collar.' });
    recordMemory(state, 'pendulum_set_iv', { id: 'pendulum_set_iv', title: 'Pendulum IV', text: 'Calibrated to IV.' });
    const greatBell = getSceneHotspots('belfry').find((h) => h.id === 'great_bell');
    state.pointer.inside = true;
    state.pointer.x = 486;
    state.pointer.y = 302;
    state.pointer.hoveredHotspot = greatBell ?? null;
    sayLine(
      state,
      'Bell-Mender Sera',
      'sera',
      'Your Low-D note up the speaking-pipe and Hallow\'s Notch IV math convinced me! Fit that damped Striker Pin into the Great Tide-Bell.',
    );
    finishDialogueTyping(state);
    return true;
  }

  if (shotName === 'archive') {
    state.sceneId = 'charthouse';
    state.player.x = 372;
    state.player.y = 588;
    state.player.facing = 1;
    state.inventory = ['tuning_fork', 'sextant_lens'];
    state.selectedItem = 'sextant_lens';
    recordMemory(state, 'met_bram', { id: 'met_bram', title: 'Bram', text: 'Ferry waiting in fog.' });
    recordMemory(state, 'found_tide_mark', { id: 'found_tide_mark', title: 'Tide-Mark IV', text: 'Fourth Harmonic.' });
    recordMemory(state, 'read_ledger', { id: 'read_ledger', title: 'Harmonic Ledger', text: 'Astrolabe shutter clue.' });
    recordMemory(state, 'chimed_speaking_tube', { id: 'chimed_tube', title: 'Speaking-Tube', text: 'Chimed Low Salt-D.' });
    state.effects.tubePulse = 0.55;
    const astrolabe = getSceneHotspots('charthouse').find((h) => h.id === 'astrolabe_orrery');
    state.pointer.inside = true;
    state.pointer.x = 588;
    state.pointer.y = 278;
    state.pointer.hoveredHotspot = astrolabe ?? null;
    sayLine(
      state,
      'Maren',
      'maren',
      'The vellum ledger was right — an empty lens bezel sits square in the moonlight! Fitting my Sextant Lens should unlatch the hidden striker drawer.',
    );
    finishDialogueTyping(state);
    return true;
  }

  if (shotName === 'beacon') {
    state.sceneId = 'pier';
    state.player.x = 492;
    state.player.y = 576;
    state.player.facing = 1;
    state.inventory = ['tuning_fork', 'ember_glass'];
    state.selectedItem = null;
    recordMemory(state, 'met_bram', { id: 'met_bram', title: 'Bram', text: 'Ferry waiting in fog.' });
    recordMemory(state, 'read_manifest', { id: 'read_manifest', title: '1894 Manifest', text: 'Tide-mark clue.' });
    recordMemory(state, 'found_tide_mark', { id: 'found_tide_mark', title: 'Tide-Mark IV', text: 'Fourth Harmonic.' });
    recordMemory(state, 'read_ledger', { id: 'read_ledger', title: 'Harmonic Ledger', text: 'Notch IV + damped striker.' });
    recordMemory(state, 'chimed_speaking_tube', { id: 'chimed_tube', title: 'Speaking-Tube', text: 'Chimed Low Salt-D.' });
    recordMemory(state, 'aligned_astrolabe', { id: 'aligned_astrolabe', title: 'Striker Pin', text: 'Claimed striker pin.' });
    recordMemory(state, 'convinced_sera', { id: 'convinced_sera', title: 'Sera Convinced', text: 'Unlocked collar.' });
    recordMemory(state, 'pendulum_set_iv', { id: 'pendulum_set_iv', title: 'Pendulum IV', text: 'Calibrated to IV.' });
    recordMemory(state, 'striker_fitted', { id: 'striker_fitted', title: 'Striker Fitted', text: 'Fitted in Tide-Bell.' });
    recordMemory(state, 'bell_rung', { id: 'bell_rung', title: 'Bell Awakened', text: 'Ember-Glass received.' });
    recordMemory(state, 'beacon_lit', { id: 'beacon_lit', title: 'Ferry Home', text: 'Beacon lit on pier.' });
    state.effects.beaconGlow = 1.0;
    state.effects.ferryProgress = 0.6;
    const lantern = getSceneHotspots('pier').find((h) => h.id === 'signal_lantern');
    state.pointer.inside = true;
    state.pointer.x = 832;
    state.pointer.y = 188;
    state.pointer.hoveredHotspot = lantern ?? null;
    sayLine(
      state,
      'Ferryman Bram',
      'bram',
      'Hallow\'s 1894 manifest, Sera\'s Fourth Harmonic bell, and now the blazing beacon — two amber flashes from the ferry bow, she\'s home safe!',
    );
    finishDialogueTyping(state);
    return true;
  }

  return false;
}
