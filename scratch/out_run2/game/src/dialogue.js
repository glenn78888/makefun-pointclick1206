// Memory-aware NPC conversations, dialogue typewriter pacing, and branching choice layout.

import { hasMemory, recordMemory, SCENE_HEIGHT, STAGE_WIDTH } from './state.js';

const CHARS_PER_SECOND = 95;

/** Displays a spoken or narrated line immediately in the dialogue ribbon. */
export function sayLine(state, speaker, portrait, text, choices = null, npcId = null) {
  state.dialogue.speaker = speaker;
  state.dialogue.portrait = portrait;
  state.dialogue.fullText = text;
  state.dialogue.visibleChars = 0;
  state.dialogue.choices = choices;
  state.dialogue.npcId = npcId;
  state.dialogue.timer = 0;

  const liveEl = typeof document !== 'undefined' ? document.getElementById('dialogue-live') : null;
  if (liveEl) {
    liveEl.textContent = `${speaker}: ${text}`;
  }
}

/** Immediately reveals all text in the active dialogue line (no waiting on slow typing). */
export function finishDialogueTyping(state) {
  state.dialogue.visibleChars = state.dialogue.fullText.length;
}

/** Advances dialogue typing smoothly each frame. */
export function updateDialogue(state, dt) {
  if (state.dialogue.visibleChars < state.dialogue.fullText.length) {
    state.dialogue.visibleChars = Math.min(
      state.dialogue.fullText.length,
      state.dialogue.visibleChars + CHARS_PER_SECOND * dt,
    );
  }
  state.dialogue.timer += dt;
}

/** Returns the currently revealed substring of the active dialogue line. */
export function getCurrentDialogueText(state) {
  const count = Math.floor(state.dialogue.visibleChars);
  return state.dialogue.fullText.slice(0, count);
}

/** Dismisses open dialogue choices or finishes typing on click/Space. */
export function advanceDialogue(state) {
  if (state.dialogue.visibleChars < state.dialogue.fullText.length) {
    finishDialogueTyping(state);
    return true;
  }
  if (state.dialogue.choices && state.dialogue.choices.length > 0) {
    return false;
  }
  return false;
}

/** Computes clickable screen rectangles for active branching dialogue choices above the dialogue bar. */
export function getDialogueChoiceRects(state) {
  const choices = state.dialogue.choices;
  if (!choices || choices.length === 0) return [];
  const itemH = 36;
  const gap = 8;
  const panelW = 780;
  const x = Math.round((STAGE_WIDTH - panelW) / 2);
  const baseBottom = SCENE_HEIGHT - 14;
  const rects = [];
  for (let i = 0; i < choices.length; i += 1) {
    const revIndex = choices.length - 1 - i;
    const y = baseBottom - (revIndex + 1) * itemH - revIndex * gap;
    rects.push({
      index: i,
      choice: choices[i],
      x,
      y,
      w: panelW,
      h: itemH,
    });
  }
  return rects;
}

/** Finds which branching dialogue choice sits under (x, y), or -1. */
export function findDialogueChoiceAt(state, x, y) {
  for (const rect of getDialogueChoiceRects(state)) {
    if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
      return rect.index;
    }
  }
  return -1;
}

/** Opens a memory-reactive conversation with Ferryman Bram on the Sunken Pier. */
export function openBramConversation(state, audio) {
  const m = state.memories;
  recordMemory(state, 'met_bram', {
    id: 'met_bram',
    title: 'Bram the Toll-Ferryman',
    text: 'Bram says the Great Tide-Bell went flat after Tuesday\'s gale, stranding the evening ferry outside the sandbar.',
  });

  let greeting;
  if (m.beacon_lit) {
    const extras = [];
    if (m.read_manifest) extras.push('my old 1894 manifest');
    if (m.chimed_speaking_tube) extras.push('that singing pipe to Sera');
    const callback = extras.length > 0
      ? ` Still can't believe you tracked down ${extras.join(' and ')}!`
      : '';
    greeting =
      `Look at that amber bow-lamp answering from the marsh — the ferry's coming home.${callback} Oakhaven owes you a warm supper, Maren.`;
  } else if (m.bell_rung) {
    greeting =
      'By the salt! That Low-D chord rattled my boat-hook clean down to the pilings! Now touch Sera\'s Ember-Glass to the Harbor Lantern so the ferry sees the pier!';
  } else if (m.found_tide_mark && !m.bram_confirmed_sera_fear) {
    greeting =
      'Saw you peering through that amber glass at the tide-gauge! You found old Captain Hallow\'s Fourth Harmonic mark, didn\'t you?';
  } else if (m.read_manifest && !m.found_tide_mark) {
    greeting =
      'Sharp eyes, rummaging through my barnacled lockbox! If Hallow\'s manifest mentions a tide-mark, check the brass gauge post with a keen lens.';
  } else if (m.met_sera) {
    greeting =
      'Back down from the belfry already? Sera\'s a good soul, Maren — she only locked the bell because she\'s terrified the King-Tide will split the old bronze.';
  } else {
    greeting =
      'Evening, cartographer. The ferry\'s adrift past the sandbar because the Tide-Bell went mute, and Sera bolted herself in the belfry above.';
  }

  const choices = [];
  if (!m.beacon_lit) {
    if (!m.asked_about_lockbox) {
      choices.push({
        id: 'bram_lockbox',
        label: '1. "What is kept inside that barnacled lockbox on the pier?"',
      });
    }
    if ((m.read_ledger || m.found_tide_mark) && !m.bram_confirmed_sera_fear) {
      choices.push({
        id: 'bram_harmonic',
        label: '2. "The old records call for a Fourth Harmonic on King-Tide Eve. Why won\'t Sera ring it?"',
      });
    }
    if (m.tested_gauge_pitch && !m.bell_rung) {
      choices.push({
        id: 'bram_pitch',
        label: '"I struck the tide-gauge with my fork — the marsh carries Low Salt-D cleanly."',
      });
    }
    choices.push({
      id: 'bram_charthouse',
      label: '"Tell me about the arched chart-house on the left."',
    });
  } else {
    choices.push({
      id: 'bram_epilogue_sera',
      label: '"Think Sera will finally come down from her belfry tonight?"',
    });
  }
  choices.push({ id: 'close', label: '"I\'ll check the pier a bit longer."' });

  if (audio) audio.playVoiceTick('bram');
  sayLine(state, 'Ferryman Bram', 'bram', greeting, choices, 'bram');
}

/** Opens a memory-reactive conversation with Bell-Mender Sera in the Clockwork Belfry. */
export function openSeraConversation(state, audio) {
  const m = state.memories;
  recordMemory(state, 'met_sera', {
    id: 'met_sera',
    title: 'Sera the Bell-Mender',
    text: 'Sera locked the pendulum collar because she fears a King-Tide strike will crack the ancient bronze Tide-Bell.',
  });

  let greeting;
  if (m.beacon_lit) {
    greeting =
      'I watched the harbor lantern bloom from the gothic window! You proved bronze doesn\'t fear a storm when someone actually reads its history.';
  } else if (m.bell_rung) {
    greeting =
      'Did you hear that resonance settle over the reeds? Take that Signal Ember-Glass straight down to Bram\'s lantern post on the pier!';
  } else if (m.forced_pendulum && !m.convinced_sera) {
    greeting =
      'I heard you wrenching at my pendulum collar, cartographer! Bronze listens to patience and proof, not elbows.';
  } else if (m.chimed_speaking_tube && !m.convinced_sera) {
    greeting =
      'Wait — that clear Low Salt-D singing up the brass speaking-pipe was you! A real acoustic cartographer, then. Still, I can\'t risk cracking this bell tonight.';
  } else if (m.convinced_sera) {
    greeting =
      'The pendulum collar\'s unlocked for you. Fit a damped striker pin into the bell, set the counterweight to Notch IV, and ring her home.';
  } else {
    greeting =
      'If Bram sent you up these stairs to make me ring a cracked-stress bell in a King-Tide, save your breath. One hard strike tonight could split three centuries of bronze.';
  }

  const choices = [];
  if (!m.convinced_sera && !m.bell_rung) {
    const hasEvidence = m.read_ledger && (m.found_tide_mark || m.aligned_astrolabe);
    if (hasEvidence) {
      choices.push({
        id: 'sera_prove_harmonic',
        label: '★ "I checked the 1894 Ledger & Tide-Mark: Notch IV with a leather-damped striker relieves all casting stress!"',
      });
    }
    if (m.met_bram && !m.told_sera_about_ferry) {
      choices.push({
        id: 'sera_ferry',
        label: '"Bram\'s evening ferry is holding blind outside the sandbar in rising fog."',
      });
    }
    choices.push({
      id: 'sera_why_locked',
      label: '"What happened to the old striker pin after Tuesday\'s gale?"',
    });
  } else if (!m.bell_rung) {
    choices.push({
      id: 'sera_calibration_hint',
      label: '"Walk me through the calibration sequence once more."',
    });
  } else if (m.beacon_lit) {
    choices.push({
      id: 'sera_epilogue_bram',
      label: '"Bram says he\'s saving you a mug of hot cider down on the pier."',
    });
  }
  choices.push({ id: 'close', label: '"I\'ll take another look around the belfry."' });

  if (audio) audio.playVoiceTick('sera');
  sayLine(state, 'Bell-Mender Sera', 'sera', greeting, choices, 'sera');
}

/** Handles selection of a branching dialogue choice and records resulting NPC memories. */
export function chooseDialogueOption(state, choiceIndex, audio) {
  const choices = state.dialogue.choices;
  if (!choices || !choices[choiceIndex]) return;
  const picked = choices[choiceIndex];
  state.dialogue.choices = null;

  if (picked.id === 'close') {
    if (audio) audio.playUiClick();
    sayLine(state, 'Maren', 'maren', 'Every piece of this marsh fits together — I just have to follow the sound.');
    return;
  }

  switch (picked.id) {
    case 'bram_lockbox':
      recordMemory(state, 'asked_about_lockbox');
      if (audio) audio.playVoiceTick('bram');
      sayLine(
        state,
        'Ferryman Bram',
        'bram',
        'Just my 1894 harbor manifests and old tide tallies. The clasp is loose — read \'em if you like, cartographer!',
      );
      break;

    case 'bram_harmonic':
      recordMemory(state, 'bram_confirmed_sera_fear', {
        id: 'bram_fear',
        title: 'Why Sera Locked the Bell',
        text: 'Bram says Sera only fears splitting the bronze; proof from the 1894 Ledger and Tide-Gauge will win her over.',
      });
      if (audio) audio.playVoiceTick('bram');
      sayLine(
        state,
        'Ferryman Bram',
        'bram',
        'Sera loves that bell like kin. Show her hard proof from the Chart-House Ledger and Hallow\'s tide-mark, and she\'ll unlock the pendulum herself.',
      );
      break;

    case 'bram_pitch':
      if (audio) audio.playVoiceTick('bram');
      sayLine(
        state,
        'Ferryman Bram',
        'bram',
        'Aye, Low Salt-D carries three miles over flat marsh! Even the speaking-pipes inside the Chart-House hum to it.',
      );
      break;

    case 'bram_charthouse':
      if (audio) audio.playVoiceTick('bram');
      sayLine(
        state,
        'Ferryman Bram',
        'bram',
        'The Flooded Chart-House? Door\'s unlocked on the left. Old founder\'s ledger and brass astrolabe sit right on the dry boardwalk.',
      );
      break;

    case 'bram_epilogue_sera':
      if (audio) audio.playVoiceTick('bram');
      sayLine(
        state,
        'Ferryman Bram',
        'bram',
        'Already hear her boots on the spiral stairs! Tonight the whole saltmarsh sleeps with the lamp lit.',
      );
      break;

    case 'sera_ferry':
      recordMemory(state, 'told_sera_about_ferry', {
        id: 'told_sera',
        title: 'Sera Heard of the Stranded Ferry',
        text: 'Sera softened when I told her Bram\'s ferry is waiting in the fog, though she still insists on proof the bronze won\'t crack.',
      });
      if (audio) audio.playVoiceTick('sera');
      sayLine(
        state,
        'Bell-Mender Sera',
        'sera',
        'Bram\'s passengers are still out there? I hate leaving them in the mist... bring me real proof of the safe King-Tide harmonic, and I\'ll unbolt the collar.',
      );
      break;

    case 'sera_why_locked':
      if (audio) audio.playVoiceTick('sera');
      sayLine(
        state,
        'Bell-Mender Sera',
        'sera',
        'Tuesday\'s gale snapped the iron clapper clean off. The Chart-House ledger mentions a spare leather-damped bronze striker hidden under the astrolabe, if anyone remembers how to focus its moon-shutter.',
      );
      break;

    case 'sera_prove_harmonic':
      recordMemory(state, 'convinced_sera', {
        id: 'convinced_sera',
        title: 'Sera Unlocked the Pendulum',
        text: 'Convinced by the 1894 Ledger and Hallow\'s tide-mark, Sera unlatched the counterweight collar so I can tune the bell to Notch IV.',
      });
      if (audio) audio.playUnlockChime();
      sayLine(
        state,
        'Bell-Mender Sera',
        'sera',
        (hasMemory(state, 'told_sera_about_ferry')
          ? 'For Bram\'s ferry — and because your math is airtight! '
          : 'You actually checked both the ledger and Hallow\'s mark... ') +
          'There — the pendulum collar is unlatched! Set it to Notch IV, fit the damped striker into the bell, and strike her true.',
      );
      break;

    case 'sera_calibration_hint':
      if (audio) audio.playVoiceTick('sera');
      sayLine(
        state,
        'Bell-Mender Sera',
        'sera',
        'Three steps: fit the damped Striker Pin into the Great Tide-Bell, click the Counterweight Pendulum to Notch IV, then ring the bell with your Tuning Fork.',
      );
      break;

    case 'sera_epilogue_bram':
      if (audio) audio.playVoiceTick('sera');
      sayLine(
        state,
        'Bell-Mender Sera',
        'sera',
        'Ha! Tell Bram I\'ll be down in two minutes — right after I listen to one last echo fade across the saltmarsh.',
      );
      break;

    default:
      break;
  }
}
