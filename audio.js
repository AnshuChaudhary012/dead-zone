// Procedural Web Audio sound engine — zero external files required.
(function () {
  "use strict";

  let ctx = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 1.2;
      noiseBuffer = ctx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playNoise(ac, duration, filterFreq, filterType, gainPeak, q = 1.0, startOffset = 0) {
    const t = ac.currentTime + startOffset;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.setValueAtTime(q, t);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainPeak, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  function playTone(ac, type, startFreq, endFreq, duration, gainPeak, startOffset = 0) {
    const t = ac.currentTime + startOffset;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainPeak, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  const Sound = {
    unlock() {
      ensureContext();
    },

    setMuted(flag) {
      muted = Boolean(flag);
      return muted;
    },

    isMuted() {
      return muted;
    },

    shoot(weaponId) {
      const ac = ensureContext();
      if (!ac) return;
      if (weaponId === "pistol") {
        playNoise(ac, 0.11, 1600, "bandpass", 0.24, 0.9);
        playTone(ac, "triangle", 260, 62, 0.09, 0.18);
      } else if (weaponId === "shotgun") {
        playNoise(ac, 0.26, 950, "lowpass", 0.42, 0.7);
        playNoise(ac, 0.09, 2800, "highpass", 0.16, 1.0);
        playTone(ac, "sine", 145, 38, 0.22, 0.32);
        // Pump click
        playNoise(ac, 0.05, 1900, "bandpass", 0.11, 3.0, 0.18);
      } else if (weaponId === "rifle") {
        playNoise(ac, 0.085, 2200, "bandpass", 0.22, 0.85);
        playTone(ac, "sawtooth", 210, 58, 0.065, 0.12);
      } else if (weaponId === "launcher") {
        playTone(ac, "sine", 180, 52, 0.18, 0.3);
        playNoise(ac, 0.16, 700, "lowpass", 0.22, 1.2);
      }
    },

    emptyClick() {
      const ac = ensureContext();
      if (!ac) return;
      playTone(ac, "square", 1100, 520, 0.03, 0.06);
    },

    reloadStart() {
      const ac = ensureContext();
      if (!ac) return;
      playNoise(ac, 0.05, 2400, "bandpass", 0.1, 4.0);
      playTone(ac, "triangle", 520, 340, 0.05, 0.07, 0.04);
    },

    reloadDone() {
      const ac = ensureContext();
      if (!ac) return;
      playTone(ac, "triangle", 420, 760, 0.06, 0.09);
      playNoise(ac, 0.045, 2800, "highpass", 0.09, 2.0, 0.04);
    },

    dash() {
      const ac = ensureContext();
      if (!ac) return;
      playNoise(ac, 0.19, 650, "bandpass", 0.18, 0.7);
      playTone(ac, "sine", 240, 110, 0.15, 0.08);
    },

    hitZombie() {
      const ac = ensureContext();
      if (!ac) return;
      playTone(ac, "sine", 160 + Math.random() * 55, 68, 0.055, 0.09);
    },

    killZombie() {
      const ac = ensureContext();
      if (!ac) return;
      playNoise(ac, 0.12, 850, "lowpass", 0.16, 1.1);
      playTone(ac, "sawtooth", 140, 45, 0.11, 0.08);
    },

    explosion() {
      const ac = ensureContext();
      if (!ac) return;
      playNoise(ac, 0.65, 420, "lowpass", 0.5, 0.6);
      playTone(ac, "sine", 110, 26, 0.55, 0.42);
      playNoise(ac, 0.28, 1200, "bandpass", 0.22, 0.8, 0.03);
    },

    acidSpit() {
      const ac = ensureContext();
      if (!ac) return;
      playNoise(ac, 0.14, 1800, "bandpass", 0.12, 2.2);
      playTone(ac, "sine", 540, 220, 0.12, 0.08);
    },

    playerHurt() {
      const ac = ensureContext();
      if (!ac) return;
      playTone(ac, "sawtooth", 150, 52, 0.18, 0.22);
      playNoise(ac, 0.14, 520, "lowpass", 0.2, 1.0);
    },

    pickup(kind) {
      const ac = ensureContext();
      if (!ac) return;
      if (kind === "heal") {
        playTone(ac, "triangle", 440, 660, 0.11, 0.12);
        playTone(ac, "triangle", 660, 880, 0.14, 0.12, 0.09);
      } else if (kind === "overdrive") {
        playTone(ac, "sawtooth", 330, 660, 0.14, 0.09);
        playTone(ac, "triangle", 660, 1040, 0.22, 0.12, 0.1);
      } else {
        playTone(ac, "square", 520, 740, 0.07, 0.07);
        playTone(ac, "square", 740, 920, 0.08, 0.07, 0.06);
      }
    },

    waveStart() {
      const ac = ensureContext();
      if (!ac) return;
      playTone(ac, "sawtooth", 130, 110, 0.55, 0.11);
      playTone(ac, "triangle", 260, 220, 0.55, 0.08);
    },

    waveClear() {
      const ac = ensureContext();
      if (!ac) return;
      playTone(ac, "triangle", 392, 392, 0.14, 0.11, 0.0);
      playTone(ac, "triangle", 494, 494, 0.14, 0.11, 0.11);
      playTone(ac, "triangle", 587, 784, 0.3, 0.13, 0.22);
    },
  };

  window.DeadZoneAudio = Sound;
})();
