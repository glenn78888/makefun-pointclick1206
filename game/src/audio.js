// Original procedural WebAudio soundscape & Foley engine (zero external audio files, 100% offline).

/** Creates a lazy-initialized WebAudio synthesizer for ambient harbor/belfry audio and crisp Foley. */
export function createAudioEngine() {
  let ctx = null;
  let muted = false;
  let masterGain = null;
  let ambientTimer = null;
  let currentScene = 'pier';

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.34;
      masterGain.connect(ctx.destination);
      startAmbientLoop();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function startAmbientLoop() {
    if (ambientTimer) return;
    ambientTimer = window.setInterval(() => {
      if (!ctx || muted || ctx.state !== 'running') return;
      if (currentScene === 'belfry') {
        playClockTick();
      } else if (currentScene === 'pier') {
        playHarborWash();
      } else {
        playArchiveDrop();
      }
    }, 1850);
  }

  function playClockTick() {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.035);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function playHarborWash() {
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.85);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      const env = Math.sin((i / len) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.08;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 310;
    const gain = ctx.createGain();
    gain.gain.value = 0.25;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now);
  }

  function playArchiveDrop() {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.09);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function playTone(freq, duration, type = 'sine', peak = 0.16, slideTo = null) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (masterGain && ctx) {
        masterGain.gain.setValueAtTime(muted ? 0 : 0.34, ctx.currentTime);
      }
    },
    setAmbientScene(sceneId) {
      currentScene = sceneId;
    },
    playFootstep(sceneId) {
      const base = sceneId === 'pier' ? 145 : sceneId === 'belfry' ? 175 : 195;
      playTone(base + Math.random() * 22, 0.06, 'triangle', 0.09, base * 0.55);
    },
    playUiClick() {
      playTone(540, 0.055, 'triangle', 0.08, 420);
    },
    playPaperRustle() {
      playTone(340, 0.07, 'sine', 0.07, 460);
    },
    playVoiceTick(who) {
      const base = who === 'bram' ? 165 : who === 'sera' ? 320 : 260;
      playTone(base, 0.08, 'triangle', 0.09, base * 1.12);
    },
    playDoorCreak() {
      playTone(190, 0.22, 'sawtooth', 0.055, 130);
    },
    playLockedClunk() {
      playTone(135, 0.11, 'square', 0.08, 82);
    },
    playRatchetClick() {
      playTone(410, 0.08, 'triangle', 0.13, 620);
      window.setTimeout(() => playTone(620, 0.09, 'triangle', 0.11, 587), 85);
    },
    playTuningFork() {
      // Pure Low Salt-D (293.66 Hz) + crystalline harmonic overtone
      playTone(293.66, 1.35, 'sine', 0.20);
      playTone(587.33, 0.85, 'sine', 0.09);
      playTone(880.0, 0.45, 'sine', 0.04);
    },
    playUnlockChime() {
      playTone(440, 0.28, 'sine', 0.14);
      window.setTimeout(() => playTone(587.33, 0.34, 'sine', 0.14), 110);
      window.setTimeout(() => playTone(880, 0.55, 'sine', 0.13), 220);
    },
    playGreatBell() {
      // Deep resonant bronze bell chord built on Low Salt-D (D3 / A3 / D4 / F#4 / A4)
      const partials = [
        [146.83, 2.8, 0.26],
        [293.66, 2.4, 0.19],
        [440.0, 1.8, 0.11],
        [587.33, 1.4, 0.08],
        [739.99, 1.0, 0.05],
      ];
      for (const [freq, dur, vol] of partials) {
        playTone(freq, dur, 'sine', vol);
      }
    },
    playBeaconIgnite() {
      playTone(220, 0.7, 'triangle', 0.14, 440);
      window.setTimeout(() => playTone(587.33, 0.9, 'sine', 0.16), 140);
      window.setTimeout(() => playTone(880, 1.3, 'sine', 0.15), 290);
    },
  };
}
