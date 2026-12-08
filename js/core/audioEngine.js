/**
 * js/core/audioEngine.js — Moteur audio unique (Topbar + Widget + Winamp + GLSL).
 * Synthèse Web Audio générative (aucun asset) : pad + arpège, SFX d'interface, mute.
 * AudioContext créé paresseusement au premier geste utilisateur.
 */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createAudio(options = {}) {
  const bus = options.bus;
  const storage = options.storage;
  const getSettings = options.getSettings || (() => ({ volume: 0.7 }));

  let ctx = null;
  let master = null;
  let analyser = null;
  let freq = null;
  let muted = storage ? !!storage.get("muted", false) : false;
  let playing = false;
  let trackIdx = 0;
  let arpTimer = null;
  let padNodes = [];
  let trackStart = 0;

  const TRACKS = [
    { title: "Nebula Drift", artist: "chelmooz · generative", bpm: 72, scale: [0, 3, 5, 7, 10], root: 57, wave: "sawtooth", dur: 32 },
    { title: "Silicon Pulse", artist: "chelmooz · generative", bpm: 96, scale: [0, 2, 4, 7, 9], root: 62, wave: "square", dur: 28 },
    { title: "Agent Loop", artist: "chelmooz · generative", bpm: 84, scale: [0, 3, 5, 6, 10], root: 55, wave: "triangle", dur: 30 },
    { title: "Local Minds", artist: "chelmooz · generative", bpm: 64, scale: [0, 2, 3, 7, 8], root: 50, wave: "sawtooth", dur: 34 },
    { title: "RAG Horizon", artist: "chelmooz · generative", bpm: 104, scale: [0, 2, 4, 5, 9], root: 64, wave: "square", dur: 26 },
  ];

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function ensure() {
    if (ctx) return true;
    if (typeof navigator !== "undefined" && navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : (getSettings().volume ?? 0.7) * 0.5;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      freq = new Uint8Array(analyser.frequencyBinCount);
      master.connect(analyser);
      analyser.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (ctx && ctx.state === "suspended") ctx.resume();
  }

  function stopPad() {
    padNodes.forEach((n) => {
      try {
        if (n.stop) n.stop();
        n.disconnect();
      } catch {
        /* noop */
      }
    });
    padNodes = [];
  }

  function startPad() {
    stopPad();
    const tr = TRACKS[trackIdx];
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = 900;
    filt.Q.value = 0.7;
    const pg = ctx.createGain();
    pg.gain.value = 0;
    filt.connect(pg);
    pg.connect(master);
    pg.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 2);
    [0, 7, 12].forEach((iv, i) => {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = mtof(tr.root + iv - 12);
      o.detune.value = (i - 1) * 6;
      const g = ctx.createGain();
      g.gain.value = 0.33;
      o.connect(g);
      g.connect(filt);
      o.start();
      padNodes.push(o, g);
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lg = ctx.createGain();
    lg.gain.value = 380;
    lfo.connect(lg);
    lg.connect(filt.frequency);
    lfo.start();
    padNodes.push(lfo, lg, filt, pg);
  }

  function note(midi, t, dur, type, vol) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = mtof(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 2600;
    o.connect(f);
    f.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function scheduleArp() {
    if (arpTimer) clearInterval(arpTimer);
    const tr = TRACKS[trackIdx];
    const beat = 60 / tr.bpm;
    let step = 0;
    arpTimer = setInterval(() => {
      if (!playing || !ctx || muted) return;
      const t = ctx.currentTime + 0.03;
      const deg = tr.scale[step % tr.scale.length];
      const oct = Math.floor(step / tr.scale.length) % 2;
      note(tr.root + deg + oct * 12, t, beat * 0.9, tr.wave, 0.09);
      if (step % 4 === 0) note(tr.root - 24, t, beat * 1.6, "sine", 0.12);
      step++;
    }, beat * 1000 * 0.5);
  }

  function play() {
    if (!ensure()) return false;
    resume();
    playing = true;
    trackStart = ctx.currentTime;
    startPad();
    scheduleArp();
    if (bus) bus.emit("audio:state", { playing: true, track: TRACKS[trackIdx] });
    return true;
  }

  function pause() {
    playing = false;
    stopPad();
    if (arpTimer) clearInterval(arpTimer);
    arpTimer = null;
    if (bus) bus.emit("audio:state", { playing: false, track: TRACKS[trackIdx] });
  }

  function toggle() {
    if (playing) pause();
    else play();
  }

  function select(i) {
    trackIdx = (i + TRACKS.length) % TRACKS.length;
    if (playing) play();
    else if (bus) bus.emit("audio:state", { playing: false, track: TRACKS[trackIdx] });
    trackStart = ctx ? ctx.currentTime : 0;
  }

  function next() {
    select(trackIdx + 1);
  }
  function prev() {
    select(trackIdx - 1);
  }

  function sfx(kind) {
    if (!ensure() || muted) return;
    resume();
    const t = ctx.currentTime;
    const map = {
      open: [520, 0.06, "triangle", 0.12], close: [300, 0.08, "sine", 0.1], click: [660, 0.04, "square", 0.06],
      error: [180, 0.16, "sawtooth", 0.12], success: [720, 0.12, "triangle", 0.12], eat: [880, 0.07, "square", 0.12], over: [140, 0.4, "sawtooth", 0.14],
    };
    const [f, d, w, v] = map[kind] || map.click;
    const o = ctx.createOscillator();
    o.type = w;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * (kind === "error" || kind === "over" ? 0.5 : 1.5), t + d);
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + d + 0.02);
  }

  function setMuted(m) {
    muted = m;
    if (storage) storage.set("muted", m);
    if (master) master.gain.linearRampToValueAtTime(m ? 0 : (getSettings().volume ?? 0.7) * 0.5, (ctx ? ctx.currentTime : 0) + 0.1);
    if (bus) bus.emit("audio:mute", m);
  }

  function setVolume(v) {
    if (master && !muted) master.gain.linearRampToValueAtTime(v * 0.5, (ctx ? ctx.currentTime : 0) + 0.1);
  }

  function energy() {
    if (!analyser || !playing || muted) return 0;
    analyser.getByteFrequencyData(freq);
    let s = 0;
    for (let i = 0; i < 10; i++) s += freq[i];
    return clamp(s / (10 * 255), 0, 1);
  }

  function spectrum(n) {
    if (!analyser) return new Array(n).fill(0);
    analyser.getByteFrequencyData(freq);
    const out = [];
    const step = Math.floor(freq.length / n) || 1;
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = 0; j < step; j++) s += freq[i * step + j] || 0;
      out.push(clamp(s / (step * 255), 0, 1));
    }
    return out;
  }

  function progress() {
    if (!ctx || !playing) return 0;
    return ((ctx.currentTime - trackStart) % TRACKS[trackIdx].dur) / TRACKS[trackIdx].dur;
  }

  return {
    play, pause, toggle, next, prev, select, sfx, setMuted, setVolume, energy, spectrum, progress,
    get playing() { return playing; },
    get muted() { return muted; },
    get track() { return TRACKS[trackIdx]; },
    get tracks() { return TRACKS; },
    get index() { return trackIdx; },
    unlock() { if (ensure()) resume(); },
  };
}
