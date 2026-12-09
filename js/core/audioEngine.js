/**
 * js/core/audioEngine.js — Moteur audio unique (Topbar + Widget + Winamp + GLSL).
 * Lecture de fichiers MP3 via un unique <audio> + AnalyserNode pour spectrum/volume.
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
  let audioEl = null;
  let mediaSource = null;
  let muted = storage ? !!storage.get("muted", false) : false;
  let playing = false;
  let trackIdx = 0;

  const TRACKS = [
    { title: "I Want You Back", artist: "Jackson 5", dur: 67, src: "assets/audio/i-want-you-back.mp3" },
    { title: "You're Still the One", artist: "Shania Twain", dur: 58, src: "assets/audio/youre-still-the-one.mp3" },
    { title: "Rich Girl", artist: "Hall & Oates", dur: 70, src: "assets/audio/rich-girl.mp3" },
    { title: "Jazz-Funk Groove (Instrumental)", artist: "chelmooz", dur: 69, src: "assets/audio/jazz-funk-groove-instrumental.mp3" },
    { title: "Hypotheticals", artist: "Lake Street Dive", dur: 53, src: "assets/audio/hypotheticals.mp3" },
  ];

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

      audioEl = new Audio();
      audioEl.preload = "metadata";
      audioEl.crossOrigin = "anonymous";
      mediaSource = ctx.createMediaElementSource(audioEl);
      mediaSource.connect(master);

      audioEl.addEventListener("ended", () => {
        if (playing) next();
      });
      audioEl.addEventListener("error", () => {
        if (bus) bus.emit("audio:state", { playing: false, track: TRACKS[trackIdx], error: true });
      });
      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (ctx && ctx.state === "suspended") ctx.resume();
  }

  function play() {
    if (!ensure()) return false;
    const tr = TRACKS[trackIdx];
    audioEl.src = tr.src;
    audioEl.currentTime = 0;
    const promise = audioEl.play();
    if (promise) {
      promise.catch(() => {
        playing = false;
        if (bus) bus.emit("audio:state", { playing: false, track: tr });
      });
    }
    resume();
    playing = true;
    if (bus) bus.emit("audio:state", { playing: true, track: tr });
    return true;
  }

  function pause() {
    playing = false;
    if (audioEl) audioEl.pause();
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
    if (audioEl) audioEl.volume = v;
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
    if (!audioEl || !audioEl.duration || !playing) return 0;
    return audioEl.currentTime / audioEl.duration;
  }

  function seek(ratio) {
    if (!audioEl || !audioEl.duration) return;
    audioEl.currentTime = clamp(ratio, 0, 1) * audioEl.duration;
  }

  return {
    play, pause, toggle, next, prev, select, sfx, setMuted, setVolume, energy, spectrum, progress, seek,
    get playing() { return playing; },
    get muted() { return muted; },
    get track() { return TRACKS[trackIdx]; },
    get tracks() { return TRACKS; },
    get index() { return trackIdx; },
    unlock() { if (ensure()) resume(); },
  };
}