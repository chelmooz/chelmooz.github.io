/**
 * js/main.js — Composition Root de chelmooz.os.
 * Instancie les services uniques (bus, storage, i18n, VFS, GitHub, WebGL, Audio),
 * câble l'environnement partagé, monte la coquille et publie `window.__OS__`.
 */
import { createEventBus } from "./core/eventBus.js";
import { createStorage } from "./core/storage.js";
import { createI18n } from "./core/i18n.js";
import { createGithubLoader } from "./core/githubLoader.js";
import { FALLBACK_REPOS, repoColor } from "./core/repoData.js";
import { createVFS } from "./core/vfs.js";
import { createAudio } from "./core/audioEngine.js";
import { createGlsl } from "./core/glslEngine.js";
import { detectDevice } from "./core/device.js";
import { $, $$, el, esc, clamp, lerp, pad } from "./ui/dom.js";
import { icon } from "./ui/icons.js";
import { createToast } from "./ui/toast.js";
import { createConfirmDialog } from "./ui/dialog.js";
import { createWindowManager } from "./ui/windowManager.js";
import { createShell } from "./ui/shell.js";
import { createApps, DOCK_APPS } from "./apps/registry.js";
import { getBreachState } from "./apps/breach.js";
import { getNetBypassState } from "./apps/netBypass.js";

export const VERSION = "1.0.0";

const THEMES = {
  nebula: { a: [0.31, 0.27, 0.8], b: [0.94, 0.26, 0.64], c: [0.03, 0.05, 0.1] },
  ember: { a: [0.98, 0.55, 0.16], b: [0.85, 0.15, 0.25], c: [0.1, 0.03, 0.03] },
  abyss: { a: [0.1, 0.65, 0.85], b: [0.2, 0.25, 0.75], c: [0.01, 0.03, 0.08] },
  acid: { a: [0.64, 0.88, 0.2], b: [0.13, 0.83, 0.93], c: [0.03, 0.07, 0.05] },
  mono: { a: [0.75, 0.77, 0.82], b: [0.45, 0.47, 0.55], c: [0.05, 0.06, 0.08] },
};

const DEFAULTS = { theme: "nebula", perf: "max", glow: 0.6, speed: 1, turb: 1, volume: 0.7, animations: "all", lang: "fr" };
const rgbStr = (v) => "rgb(" + v.map((x) => Math.round(x * 255)).join(",") + ")";

function boot() {
  const root = document.getElementById("os-root");
  if (!root) return;

  const bus = createEventBus();
  const storage = createStorage();
  const i18n = createI18n({ initial: storage.get("lang", DEFAULTS.lang) });
  const t = (k) => i18n.t(k);
  const getLang = () => i18n.lang;

  const saved = storage.get("settings", {});
  const S = Object.assign({}, DEFAULTS, saved && typeof saved === "object" ? saved : {});
  if (!THEMES[S.theme]) S.theme = DEFAULTS.theme;

  function saveSettings() {
    storage.set("settings", S);
  }
  function setSetting(k, v) {
    S[k] = v;
    saveSettings();
    bus.emit("settings", { key: k, value: v });
  }
  function applyHtmlFlags() {
    const de = document.documentElement;
    de.dataset.perf = S.perf;
    de.dataset.animations = S.animations;
    de.dataset.theme = S.theme;
  }

  const github = createGithubLoader({ user: "chelmooz", fallbackRepos: FALLBACK_REPOS });
  const REPOS = github.repos;
  const VFS = createVFS(REPOS);

  const Audio = createAudio({ bus, storage, getSettings: () => S });

  const canvas = document.getElementById("bg-canvas");
  const GLSL = createGlsl({ canvas, themes: THEMES, getTheme: () => S.theme, getSettings: () => S, getEnergy: () => Audio.energy(), bus });

  const infraCanvas = document.getElementById("infra-canvas");
  let Infra = null;
  const loadInfra = () => {
    import("./core/infraLayer.js").then((mod) => {
      Infra = mod.createInfraLayer({ canvas: infraCanvas, themes: THEMES, getTheme: () => S.theme, getSettings: () => S, bus });
      Infra.init();
      window.__OS__.infra = { mode: Infra.mode, destroy: () => Infra.destroy() };
    }).catch(() => { /* silent: site works without */ });
  };
  if (window.requestIdleCallback) requestIdleCallback(loadInfra);
  else setTimeout(loadInfra, 0);

  const env = {
    $, $$, el, esc, clamp, lerp, pad, icon, bus, store: storage, storage, i18n, t, getLang,
    S, THEMES, DEFAULTS, rgbStr, Audio, GLSL, VFS, REPOS, repoColor, FALLBACK_REPOS, DOCK_APPS,
    setSetting, saveSettings, applyHtmlFlags,
    getApps: () => apps,
  };
  let apps = {};

  const WM = createWindowManager(env);
  env.WM = WM;

  const toast = createToast({ $, el, esc, icon });
  env.toast = toast;
  const confirmDialog = createConfirmDialog({ $, el, esc, t });
  env.confirmDialog = confirmDialog;

  apps = createApps(env);
  env.apps = apps;

  const shell = createShell(env);

  document.documentElement.lang = i18n.lang;
  GLSL.applyCssTheme();
  applyHtmlFlags();

  const glOk = GLSL.init();
  shell.init();

  // Device detection & auto-open windows
  const ua = navigator.userAgent;
  const width = window.innerWidth;
  const touchPoints = navigator.maxTouchPoints || 0;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const deviceType = detectDevice({ ua, width, touchPoints, coarse });

  // Expose device info in __OS__ (will be added to __OS__ below)
  const deviceInfo = {
    type: deviceType,
    ua,
    width,
    touchPoints,
    coarse,
    detect: detectDevice,
  };

  // Auto-open windows based on device (deferred to next frame for DOM readiness)
  requestAnimationFrame(() => {
    setTimeout(() => {
      if (deviceType === "desktop") {
        const bounds = { w: window.innerWidth, h: window.innerHeight };
        const iconsEl = document.getElementById("icons");
        const widgetsEl = document.getElementById("widgets");
        const iconsRight = iconsEl ? iconsEl.getBoundingClientRect().right : bounds.w * 0.3;
        const widgetsLeft = widgetsEl ? widgetsEl.getBoundingClientRect().left : bounds.w * 0.7;

        // Position profil in left area (before widgets), terminal in right area
        const profilX = Math.min(Math.max(16, iconsRight + 16), widgetsLeft - 600 - 16);
        const terminalX = Math.max(profilX + 600, Math.min(bounds.w - 520 - 16, widgetsLeft - 520 - 16));

        const tryOpen = (attempt = 0) => {
          if (attempt > 5) return;
          const apps = env.apps || (typeof env.getApps === "function" ? env.getApps() : {});
          if (!apps.profil || !apps.terminal) {
            console.warn("[Boot] Apps not ready, attempt", attempt + 1);
            setTimeout(() => tryOpen(attempt + 1), 200);
            return;
          }
          const profilWin = WM.open("profil", {
            x: profilX,
            y: 80,
            w: 590,
            h: 520,
            tab: "overview",
          });
          const terminalWin = WM.open("terminal", {
            x: terminalX,
            y: 80,
            w: 520,
            h: 440,
          });
          if (!profilWin || !terminalWin) {
            console.warn("[Boot] Auto-open attempt", attempt + 1, "failed, retrying in 200ms");
            setTimeout(() => tryOpen(attempt + 1), 200);
          }
        };
        tryOpen(0);
      } else if (deviceType === "tablet") {
        WM.open("profil", { tab: "overview" });
      }
      // mobile: no auto-open
    }, 0);
  });
  bus.on("wm:close", shell.updateDock);
  bus.on("wm:minimize", shell.updateDock);

  const lb = document.getElementById("lang-btn");
  if (lb) lb.textContent = i18n.lang.toUpperCase();

  const blocks = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  document.documentElement.dataset.block = "14";
  root.dataset.block = "14";

  window.__OS__ = {
    version: VERSION,
    block: 14,
    blocks,
    ready: false,
    bus,
    state: S,
    storage,
    i18n,
    github,
    vfs: VFS,
    glsl: GLSL,
    glslMode: GLSL.mode,
    themes: THEMES,
    audio: Audio,
    wm: WM,
    apps,
    breach: { getState: getBreachState },
    netbypass: { getState: getNetBypassState, api: apps.netbypass.api },
    getLang,
    getLangs: () => Object.keys(i18n.dicts),
    setLang: (l) => env.setLang(l),
    keys: () => ({ block: 14, version: VERSION }),
    meta: { webgl: glOk ? "webgl" : "css-fallback", perf: S.perf, theme: S.theme },
    device: {
      type: deviceType,
      ua,
      width,
      touchPoints,
      coarse,
      detect: detectDevice,
    },
  };

  github
    .load()
    .then(() => {
      VFS.buildFromRepos(REPOS);
      bus.emit("repos", REPOS);
    })
    .catch(() => {
      VFS.buildFromRepos(REPOS);
    })
    .finally(() => {
      window.__OS__.ready = true;
      window.__OS__.githubStatus = github.status;
    });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
