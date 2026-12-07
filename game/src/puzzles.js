// Story-deduced puzzle resolution, scene travel, and multi-pass re-readable hotspot descriptions.

import { openBramConversation, openSeraConversation, sayLine } from './dialogue.js';
import { addItem, getItemDef, hasItem, removeItem } from './inventory.js';
import { bumpInspectCount, hasMemory, recordMemory } from './state.js';

/** Transitions Maren smoothly into an adjacent scene and lands her at the doorway spawn. */
export function travelToScene(state, hotspot, audio) {
  if (!hotspot.targetScene) return;
  state.sceneId = hotspot.targetScene;
  state.dialogue.choices = null;
  state.selectedItem = null;
  state.transitionAlpha = 0.72;
  if (hotspot.arrivalPos) {
    state.player.x = hotspot.arrivalPos.x;
    state.player.y = hotspot.arrivalPos.y;
    state.player.targetX = hotspot.arrivalPos.x;
    state.player.targetY = hotspot.arrivalPos.y;
    state.player.facing = hotspot.arrivalPos.facing ?? 1;
    state.player.walking = false;
    state.player.pendingAction = null;
  }
  if (audio) {
    audio.playDoorCreak();
    audio.setAmbientScene(state.sceneId);
  }

  if (state.sceneId === 'charthouse') {
    sayLine(
      state,
      'Maren',
      'maren',
      hasMemory(state, 'aligned_astrolabe')
        ? 'The astrolabe still bends silver moonlight into a golden thread across the boardwalk.'
        : 'Cool marsh water laps beneath dry oak planks. An open vellum ledger glows beside a brass astrolabe.',
    );
  } else if (state.sceneId === 'belfry') {
    sayLine(
      state,
      'Maren',
      'maren',
      hasMemory(state, 'bell_rung')
        ? 'A warm hum still lingers in the oak rafters above the great verdigris bell.'
        : 'Sera keeps watch beside the workbench lamp. Between us hangs the silent bronze Tide-Bell.',
    );
  } else {
    sayLine(
      state,
      'Maren',
      'maren',
      hasMemory(state, 'beacon_lit')
        ? 'Golden beacon light sweeps across the calm pier while the evening ferry glides home.'
        : hasMemory(state, 'bell_rung')
          ? 'The Tide-Bell\'s echo rolls across the mist — Bram is waving toward the unlit Harbor Signal Lantern!'
          : 'Salt air and twilight mist roll across the Sunken Pier.',
    );
  }
}

/** Handles direct left-click interaction on a hotspot (or item-use when an item is selected). */
export function interactWithHotspot(state, hotspot, audio) {
  if (!hotspot) return;
  if (state.selectedItem) {
    useItemOnHotspot(state, state.selectedItem, hotspot, audio);
    return;
  }
  if (hotspot.targetScene) {
    travelToScene(state, hotspot, audio);
    return;
  }
  if (hotspot.id === 'bram_npc') {
    openBramConversation(state, audio);
    return;
  }
  if (hotspot.id === 'sera_npc') {
    openSeraConversation(state, audio);
    return;
  }
  if (hotspot.id === 'pendulum_clock') {
    handlePendulumInteraction(state, audio);
    return;
  }
  if (hotspot.id === 'great_bell') {
    handleBellInteraction(state, audio);
    return;
  }
  if (hotspot.id === 'signal_lantern') {
    handleLanternInteraction(state, audio);
    return;
  }
  inspectHotspot(state, hotspot, audio);
}

/** Handles right-click quick-look or default examination with evolving, re-readable text. */
export function inspectHotspot(state, hotspot, audio) {
  if (!hotspot) return;
  const seen = bumpInspectCount(state, hotspot.id);
  const m = state.memories;
  if (audio) audio.playPaperRustle();

  switch (hotspot.id) {
    case 'boathouse_arch':
      sayLine(
        state,
        'Maren',
        'maren',
        seen === 1
          ? 'A mossy stone archway leading into Oakhaven\'s Flooded Chart-House. Faint turquoise lantern-light shimmers off the water inside.'
          : 'Carved above the keystone are tiny tide-waves worn smooth by a century of salt spray.',
      );
      break;

    case 'belfry_door':
      sayLine(
        state,
        'Maren',
        'maren',
        m.bell_rung
          ? 'The stone steps still hum faintly from the Great Bell\'s Low Salt-D chord.'
          : 'Curving stone steps climb to the Watchtower Belfry. A warm draft of lamp-oil and copper drifts down.',
      );
      break;

    case 'tide_gauge':
      if (m.found_tide_mark) {
        sayLine(
          state,
          'Maren',
          'maren',
          'Through the salt patina shines Captain Hallow\'s 1894 notch: "IV — Fourth Harmonic · Low Salt-D".',
        );
      } else if (seen === 1) {
        sayLine(
          state,
          'Maren',
          'maren',
          'A tarnished brass tide-gauge rising from the marsh. Beneath the crusted salt near high-water, a faint Roman numeral is etched — too worn to read bare-eyed.',
        );
      } else {
        sayLine(
          state,
          'Maren',
          'maren',
          'If I hold my Amber Sextant Lens over the salt-crusted band, the amber glass should cut the glare and reveal the carved numeral.',
        );
      }
      break;

    case 'pier_lockbox': {
      const firstRead = recordMemory(state, 'read_manifest', {
        id: 'read_manifest',
        title: '1894 Harbor Manifest',
        text: 'Captain Hallow\'s manifest notes that the safe King-Tide harmonic was etched onto the pier\'s brass tide-gauge.',
      });
      if (m.beacon_lit) {
        sayLine(
          state,
          'Maren',
          'maren',
          'Bram\'s barnacled manifest chest. Tonight\'s entry will be the sweetest one since 1894.',
        );
      } else if (firstRead || seen === 1) {
        sayLine(
          state,
          'Maren',
          'maren',
          'Inside the unlocked chest lies an 1894 ferry manifest: "Gale of \'94 — Captain Hallow etched the safe King-Tide harmonic onto the brass tide-gauge so no bell-mender forgets."',
        );
      } else {
        sayLine(
          state,
          'Maren',
          'maren',
          'A margin doodle beside the 1894 tally shows a tuning fork and a ship sailing safely past a blazing pier lantern.',
        );
      }
      break;
    }

    case 'tide_ledger': {
      const firstRead = recordMemory(state, 'read_ledger', {
        id: 'read_ledger',
        title: 'Tide-Harmonic Ledger',
        text: 'Founders\' rule: ring the King-Tide at Harmonic Notch IV with a leather-damped striker. Spare striker sealed inside the Astrolabe pedestal — opens to focused amber moonlight.',
      });
      if (firstRead || seen === 1) {
        sayLine(
          state,
          'Maren',
          'maren',
          'The vellum Tide-Harmonic Ledger reads: "On King-Tide Eve, set the counterweight to Notch IV and use the leather-damped bronze striker sealed in the Astrolabe pedestal — focused amber light unlatches it."',
        );
      } else if (seen === 2) {
        sayLine(
          state,
          'Maren',
          'maren',
          'A dry footnote in the founder\'s ink adds: "Never strike dry iron against cold storm bronze, lest the belfry sing in two halves." No wonder Sera was cautious.',
        );
      } else {
        sayLine(
          state,
          'Maren',
          'maren',
          'The compass rose on the right page points straight toward the marsh sandbar — the exact channel Bram\'s ferry is waiting to cross.',
        );
      }
      break;
    }

    case 'astrolabe_orrery':
      if (m.aligned_astrolabe) {
        sayLine(
          state,
          'Maren',
          'maren',
          'My amber sextant lens sits locked in the brass gimbal, bending cool window light into a warm golden thread. The hidden striker drawer stands open.',
        );
      } else {
        sayLine(
          state,
          'Maren',
          'maren',
          'An antique brass astrolabe bathed in silvery moonlight from the tall window. Its central ring has an empty bezel sized for an optical lens, and a sealed dry-drawer sits below.',
        );
      }
      break;

    case 'stained_window':
      sayLine(
        state,
        'Maren',
        'maren',
        m.beacon_lit
          ? 'Through the leaded diamonds, golden harbor light now reflects off every ripple in the saltmarsh.'
          : seen === 1
            ? 'Tall leaded glass channels a cold shaft of twilight straight down onto the central astrolabe.'
            : 'Salt beads down the mullions like slow rain. Every beam lands square on the astrolabe\'s empty brass bezel.',
      );
      break;

    case 'speaking_tubes':
      sayLine(
        state,
        'Maren',
        'maren',
        m.chimed_speaking_tube
          ? 'The tarnished brass acoustic pipe still carries a whisper of Sera\'s workbench oil-lamp from the belfry directly overhead.'
          : 'Old harbor speaking-tubes run straight up into the Watchtower Belfry. Striking them with a tuning fork would send a clear signal upstairs.',
      );
      break;

    case 'pier_archway':
      sayLine(state, 'Maren', 'maren', 'The stone archway leads straight back onto the Sunken Campanile Pier.');
      break;

    case 'gothic_window':
      sayLine(
        state,
        'Maren',
        'maren',
        m.beacon_lit
          ? 'Far across the indigo marsh, the evening ferry\'s amber bow-lantern glides steadily toward the glowing pier!'
          : m.bell_rung
            ? 'The fog over the sandbar is parting in wide concentric ripples — the ferry heard the Tide-Bell!'
            : 'Indigo twilight clouds hang low over Oakhaven marsh. Somewhere beyond that gray bank, Bram\'s ferry waits for sound and light.',
      );
      break;

    case 'winch_bench':
      sayLine(
        state,
        'Maren',
        'maren',
        m.bell_rung
          ? 'Sera\'s brass rope winch and calm oil lamp. Beside the hemp coil rests the warm ember-cradle where she kept the Signal Ember-Glass.'
          : 'A coiled hemp winch and glowing workbench lamp. Sera\'s neat brass tools prove she cares fiercely for every gear in this tower.',
      );
      break;

    case 'spiral_stairs':
      sayLine(state, 'Maren', 'maren', 'The worn wooden spiral stairs wind straight down to the Sunken Pier.');
      break;

    case 'bram_npc':
      sayLine(
        state,
        'Maren',
        'maren',
        m.beacon_lit
          ? 'Bram\'s weathered face is all smiles under his knit cap, storm lantern raised high.'
          : 'Ferryman Bram stands watch with his boat-hook and storm lantern, listening anxiously to the quiet harbor.',
      );
      break;

    case 'sera_npc':
      sayLine(
        state,
        'Maren',
        'maren',
        m.convinced_sera
          ? 'Sera watches the Tide-Bell with quiet pride, brass wrench resting easily at her side.'
          : 'Sera keeps her hand near the workbench tools, guarding the ancient bronze from reckless hands.',
      );
      break;

    default:
      sayLine(state, 'Maren', 'maren', `I look over the ${hotspot.name}.`);
      break;
  }
}

/** Handles clicking the Counterweight Pendulum in the Belfry. */
function handlePendulumInteraction(state, audio) {
  const m = state.memories;
  if (m.pendulum_set_iv) {
    sayLine(
      state,
      'Maren',
      'maren',
      'The brass counterweight ticks steadily at Notch IV — Fourth Harmonic, perfectly balanced for the King-Tide.',
    );
    return;
  }
  if (!m.convinced_sera) {
    recordMemory(state, 'forced_pendulum');
    if (audio) audio.playLockedClunk();
    sayLine(
      state,
      'Bell-Mender Sera',
      'sera',
      'Hey! Keep off that pendulum collar until you can prove the bell won\'t split in this storm!',
    );
    return;
  }
  recordMemory(state, 'pendulum_set_iv', {
    id: 'pendulum_set_iv',
    title: 'Pendulum Calibrated to Notch IV',
    text: 'Set the belfry counterweight regulator to Notch IV (Fourth Harmonic · Low Salt-D).',
  });
  if (audio) audio.playRatchetClick();
  sayLine(
    state,
    'Maren',
    'maren',
    m.striker_fitted
      ? 'Click — Notch IV locks in smoothly! The pendulum swings in a deep, steady cadence. Now I can ring the Great Tide-Bell!'
      : 'Click — Notch IV locks in smoothly! Now the Great Tide-Bell just needs the leather-damped Striker Pin fitted.',
  );
}

/** Handles clicking the Great Tide-Bell directly without a selected item. */
function handleBellInteraction(state, audio) {
  const m = state.memories;
  if (m.bell_rung) {
    state.effects.bellPulse = 1.0;
    if (audio) audio.playGreatBell();
    sayLine(
      state,
      'Maren',
      'maren',
      'A rich, unhurried Low Salt-D blooms from the verdigris bronze — clear as autumn glass over the marsh.',
    );
    return;
  }
  if (m.striker_fitted && m.pendulum_set_iv) {
    ringGreatBell(state, audio);
    return;
  }
  if (!m.striker_fitted) {
    sayLine(
      state,
      'Maren',
      'maren',
      'Three centuries of verdigris bronze, silent and waiting. Its broken iron clapper was removed — it needs a leather-damped bronze Striker Pin.',
    );
  } else {
    sayLine(
      state,
      'Maren',
      'maren',
      'The damped Striker Pin sits snug inside the bronze crown. I still need to calibrate the Counterweight Pendulum to Notch IV before ringing it.',
    );
  }
}

/** Handles clicking the Harbor Signal Lantern directly without a selected item. */
function handleLanternInteraction(state, audio) {
  const m = state.memories;
  if (m.beacon_lit) {
    sayLine(
      state,
      'Maren',
      'maren',
      'The Harbor Signal Lantern blazes bright amber through the salt fog, answering the evening ferry\'s bow-lamp across the water.',
    );
    return;
  }
  if (hasItem(state, 'ember_glass')) {
    lightHarborBeacon(state, audio);
    return;
  }
  if (audio) audio.playLockedClunk();
  sayLine(
    state,
    'Maren',
    'maren',
    'The tall wrought-iron Harbor Signal Lantern stands cold and dark. Once the Tide-Bell rings, I\'ll need a true harbor ember to light it.',
  );
}

/** Story-driven item-on-hotspot puzzle resolution (meaningful feedback, never brute-force guesswork). */
export function useItemOnHotspot(state, itemId, hotspot, audio) {
  const item = getItemDef(itemId);
  if (!item || !hotspot) return;
  state.selectedItem = null;

  // 1. Sextant Lens on Brass Tide-Gauge -> reveals IV Fourth Harmonic mark
  if (itemId === 'sextant_lens' && hotspot.id === 'tide_gauge') {
    if (hasMemory(state, 'found_tide_mark')) {
      sayLine(state, 'Maren', 'maren', 'Captain Hallow\'s etched "IV — Fourth Harmonic" mark is already recorded in my journal.');
      return;
    }
    recordMemory(state, 'found_tide_mark', {
      id: 'found_tide_mark',
      title: 'Captain Hallow\'s Tide-Mark: IV',
      text: 'Through the Amber Sextant Lens, the pier tide-gauge reveals an 1894 notch: "IV — Fourth Harmonic · Low Salt-D".',
    });
    if (audio) audio.playUnlockChime();
    sayLine(
      state,
      'Maren',
      'maren',
      'Holding the amber lens over the salt crust cuts the glare completely! Underneath is Captain Hallow\'s 1894 engraving: "IV — FOURTH HARMONIC".',
    );
    return;
  }

  // 2. Sextant Lens on Sunken Astrolabe -> focuses moonlight & opens dry-drawer with Striker Pin
  if (itemId === 'sextant_lens' && hotspot.id === 'astrolabe_orrery') {
    removeItem(state, 'sextant_lens');
    addItem(state, 'striker_pin');
    recordMemory(state, 'aligned_astrolabe', {
      id: 'aligned_astrolabe',
      title: 'Recovered the Damped Striker Pin',
      text: 'Fitted the Amber Sextant Lens into the Sunken Astrolabe, focusing moonlight to unlatch the pedestal drawer and claim the leather-damped Striker Pin.',
    });
    state.effects.astrolabeBeam = 1.0;
    if (audio) audio.playUnlockChime();
    sayLine(
      state,
      'Maren',
      'maren',
      'The amber lens clicks into the astrolabe ring! Moonlight bends into a golden beam on the pedestal latch — inside lies the leather-damped bronze Striker Pin!',
    );
    return;
  }

  // 3. Tuning Fork on Brass Speaking-Tubes -> sends Low Salt-D up to Sera (NPC memory!)
  if (itemId === 'tuning_fork' && hotspot.id === 'speaking_tubes') {
    recordMemory(state, 'chimed_speaking_tube', {
      id: 'chimed_tube',
      title: 'Chimed the Belfry Speaking-Pipe',
      text: 'Sent a clear Low Salt-D tone straight up the Chart-House speaking-tube into Sera\'s belfry loft.',
    });
    state.effects.tubePulse = 1.0;
    if (audio) audio.playTuningFork();
    sayLine(
      state,
      'Maren',
      'maren',
      'I tap my Tuning Fork against the brass bell-mouth — a crisp Low Salt-D sings straight up the pipes into the belfry overhead!',
    );
    return;
  }

  // 4. Tuning Fork on Brass Tide-Gauge -> tests pitch (Bram remembers!)
  if (itemId === 'tuning_fork' && hotspot.id === 'tide_gauge') {
    recordMemory(state, 'tested_gauge_pitch');
    if (audio) audio.playTuningFork();
    sayLine(
      state,
      'Maren',
      'maren',
      'The hollow brass gauge answers my fork in pure Low Salt-D — Bram nods approvingly from across the planks.',
    );
    return;
  }

  // 5. Damped Striker Pin on Great Tide-Bell -> fits striker cleanly
  if (itemId === 'striker_pin' && hotspot.id === 'great_bell') {
    removeItem(state, 'striker_pin');
    recordMemory(state, 'striker_fitted', {
      id: 'striker_fitted',
      title: 'Fitted the Damped Striker Pin',
      text: 'Mounted the leather-wrapped bronze striker inside the Great Tide-Bell.',
    });
    if (audio) audio.playRatchetClick();
    if (hasMemory(state, 'pendulum_set_iv')) {
      ringGreatBell(state, audio);
    } else {
      sayLine(
        state,
        'Maren',
        'maren',
        'The leather-damped Striker Pin seats cleanly into the bronze crown! Now set the Counterweight Pendulum to Notch IV and strike the bell.',
      );
    }
    return;
  }

  // 6. Tuning Fork on Great Tide-Bell -> rings bell once ready, or checks muted pitch
  if (itemId === 'tuning_fork' && hotspot.id === 'great_bell') {
    if (hasMemory(state, 'striker_fitted') && hasMemory(state, 'pendulum_set_iv')) {
      ringGreatBell(state, audio);
    } else {
      if (audio) audio.playTuningFork();
      sayLine(
        state,
        'Maren',
        'maren',
        'The giant bronze lip hums softly to my fork\'s Low Salt-D — she\'s healthy! She only needs the damped Striker Pin and Notch IV counterweight.',
      );
    }
    return;
  }

  // 7. Signal Ember-Glass on Harbor Signal Lantern -> finale!
  if (itemId === 'ember_glass' && hotspot.id === 'signal_lantern') {
    lightHarborBeacon(state, audio);
    return;
  }

  // 8. Show items to Bram or Sera for grounded, characterful reactions
  if (hotspot.id === 'bram_npc') {
    if (audio) audio.playVoiceTick('bram');
    if (itemId === 'striker_pin') {
      sayLine(state, 'Ferryman Bram', 'bram', 'Hallow\'s leather-damped striker! Take that right up the watchtower steps to Sera!');
    } else if (itemId === 'ember_glass') {
      sayLine(state, 'Ferryman Bram', 'bram', 'Hold that Ember-Glass up to the Harbor Signal Lantern right behind me — let\'s bring the ferry home!');
    } else if (itemId === 'sextant_lens') {
      sayLine(state, 'Ferryman Bram', 'bram', 'Fine amber glass, that. Cuts sea-glare off tarnished brass like nothing else.');
    } else {
      sayLine(state, 'Ferryman Bram', 'bram', 'Neat tuning fork, cartographer — Low Salt-D, is it? Same note as our old Tide-Bell.');
    }
    return;
  }

  if (hotspot.id === 'sera_npc') {
    if (audio) audio.playVoiceTick('sera');
    if (itemId === 'striker_pin') {
      sayLine(
        state,
        'Bell-Mender Sera',
        'sera',
        hasMemory(state, 'convinced_sera')
          ? 'The leather-wrapped striker! Go on, fit it straight into the Great Tide-Bell.'
          : 'You found the founder\'s damped striker! Talk to me with proof of the safe King-Tide harmonic and I\'ll unbolt the pendulum.',
      );
    } else if (itemId === 'sextant_lens') {
      sayLine(state, 'Bell-Mender Sera', 'sera', 'Amber optical glass! The Chart-House astrolabe has an empty ring built for a lens just like that.');
    } else if (itemId === 'ember_glass') {
      sayLine(state, 'Bell-Mender Sera', 'sera', 'Keep that Ember-Glass warm and touch it to the tall iron lantern down on the pier!');
    } else {
      sayLine(state, 'Bell-Mender Sera', 'sera', 'A real Low Salt-D cartographer\'s fork. Ring the Great Bell with it once she\'s fitted and set to Notch IV.');
    }
    return;
  }

  // Thoughtful fallback explaining why an item doesn't fit here
  if (audio) audio.playUiClick();
  sayLine(
    state,
    'Maren',
    'maren',
    `My ${item.name} won't help with the ${hotspot.name} — the clue has to fit the story.`,
  );
}

/** Rings the calibrated Great Tide-Bell, awakening the marsh resonance and earning Sera's Ember-Glass. */
export function ringGreatBell(state, audio) {
  const firstRing = recordMemory(state, 'bell_rung', {
    id: 'bell_rung',
    title: 'Awakened the Great Tide-Bell',
    text: 'Struck the Tide-Bell at the Fourth Harmonic; Sera gifted her Signal Ember-Glass to light the pier lantern.',
  });
  addItem(state, 'ember_glass');
  state.effects.bellPulse = 1.0;
  if (audio) audio.playGreatBell();

  if (firstRing) {
    const memoryCallout = hasMemory(state, 'chimed_speaking_tube')
      ? 'Just like your note up the speaking-pipe — only ten times grander! '
      : '';
    sayLine(
      state,
      'Bell-Mender Sera',
      'sera',
      `Listen to that bronze sing — not a tremor of stress! ${memoryCallout}Take my Signal Ember-Glass down to light the Harbor Signal Lantern!`,
    );
  } else {
    sayLine(
      state,
      'Maren',
      'maren',
      'The Fourth Harmonic rolls cleanly over Oakhaven marsh, guiding the ferry toward the pier.',
    );
  }
}

/** Lights the Harbor Signal Lantern on the Sunken Pier to complete the mystery! */
export function lightHarborBeacon(state, audio) {
  recordMemory(state, 'beacon_lit', {
    id: 'beacon_lit',
    title: 'The Ferry Guided Home',
    text: 'Lit the Harbor Signal Lantern with Sera\'s Ember-Glass. The evening ferry answered across the mist and steamed safely to Oakhaven Pier.',
  });
  state.effects.beaconGlow = 1.0;
  state.effects.ferryProgress = 0.05;
  if (audio) audio.playBeaconIgnite();

  const note = hasMemory(state, 'read_manifest')
    ? 'Old Captain Hallow\'s manifest, Sera\'s bell, and now the harbor beacon — '
    : 'Sera\'s bell and now the harbor beacon — ';
  sayLine(
    state,
    'Ferryman Bram',
    'bram',
    `${note}look yonder across the reeds! Two amber flashes from the ferry's bow — she's home safe, Maren!`,
  );
}
