/**
 * js/main.js — Point d'entrée pour l'initialisation paresseuse du Mode OS.
 * Ce module n'initialise RIEN au chargement. Il exporte une fonction `initOS()`
 * qui est appelée uniquement quand l'utilisateur clique sur "Mode OS".
 */

export const VERSION = "1.0.0";

let osInitialized = false;
let initPromise: Promise<void> | null = null;

/**
 * Initialise le Mode OS (WebGL, Window Manager, Apps, etc.)
 * Cette fonction est appelée paresseusement quand l'utilisateur clique sur "Mode OS".
 */
export async function initOS(): Promise<void> {
  if (osInitialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const { createEventBus } = await import("./core/eventBus.js");
    const { createStorage } = await import("./core/storage.js");
    const { createI18n } = await import("./core/i18n.js");
    const { createGithubLoader } = await import("./core/githubLoader.js");
    const { FALLBACK_REPOS, repoColor } = await import("./core/repoData.js");
    const { createVFS } = await import("./core/vfs.js");
    const { createAudio } = await import("./core/audioEngine.js");
    const { createGlsl } = await import("./core/glslEngine.js");
    const { detectDevice } = await import("./core/device.js");
    const { $, $$, el, esc, clamp, lerp, pad } = await import("./ui/dom.js");
    const { icon } = await import("./ui/icons.js");
    const { createToast } = await import("./ui/toast.js");
    const { createConfirmDialog } = await import("./ui/dialog.js");
    const { createWindowManager } = await import("./ui/windowManager.js");
    const { createShell } = await import("./ui/shell.js");
    const { createApps, DOCK_APPS } = await import("./apps/registry.js");
    const { getBreachState } = await import("./apps/breach.js");
    const { getNetBypassState } = await import("./apps/netBypass.js");

    const root = document.getElementById("os-root");
    if (!root) throw new Error("os-root not found");

    // Afficher l'overlay OS
    root.hidden = false;
    root.setAttribute('aria-modal', 'true');

    const bus = createEventBus();
    const storage = createStorage();
    const i18n = createI18n({ initial: storage.get("lang", "fr") });
    const t = (k: string) => i18n.t(k);
    const getLang = () => i18n.lang;

    const saved = storage.get("settings", {});
    const DEFAULTS = { theme: "nebula", perf: "max", glow: 0.6, speed: 1, turb: 1, volume: 0.7, animations: "all", lang: "fr" };
    const THEMES = {
      nebula: { a: [0.31, 0.27, 0.8], b: [0.94, 0.26, 0.64], c: [0.03, 0.05, 0.1] },
      ember: { a: [0.98, 0.55, 0.16], b: [0.85, 0.15, 0.25], c: [0.1, 0.03, 0.03] },
      abyss: { a: [0.1, 0.65, 0.85], b: [0.2, 0.25, 0.75], c: [0.01, 0.03, 0.08] },
      acid: { a: [0.64, 0.88, 0.2], b: [0.13, 0.83, 0.93], c: [0.03, 0.07, 0.05] },
      mono: { a: [0.75, 0.77, 0.82], b: [0.45, 0.47, 0.55], c: [0.05, 0.06, 0.08] },
    };
    const S = Object.assign({}, DEFAULTS, saved && typeof saved === "object" ? saved : {});
    if (!THEMES[S.theme]) S.theme = DEFAULTS.theme;

    function saveSettings() { storage.set("settings", S); }
    function setSetting(k: string, v: any) { S[k] = v; saveSettings(); bus.emit("settings", { key: k, value: v }); }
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

    const env: any = {
      $, $$, el, esc, clamp, lerp, pad, icon, bus, store: storage, storage, i18n, t, getLang,
      S, THEMES, DEFAULTS, Audio, GLSL, VFS, REPOS, repoColor, FALLBACK_REPOS, DOCK_APPS,
      setSetting, saveSettings, applyHtmlFlags,
      getApps: () => apps,
    };
    let apps: any = {};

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

    const deviceInfo = {
      type: deviceType,
      ua, width, touchPoints, coarse,
      detect: detectDevice,
    };

    // Auto-open windows based on device
    if (deviceType === "desktop") {
      const bounds = { w: window.innerWidth, h: window.innerHeight };
      const iconsEl = document.getElementById("icons");
      const widgetsEl = document.getElementById("widgets");
      const iconsRight = iconsEl ? iconsEl.getBoundingClientRect().right : bounds.w * 0.3;
      const widgetsLeft = widgetsEl ? widgetsEl.getBoundingClientRect().left : bounds.w * 0.7;

      const profilX = Math.min(Math.max(16, iconsRight + 16), widgetsLeft - 600 - 16);
      const terminalX = Math.max(profilX + 600, Math.min(bounds.w - 520 - 16, widgetsLeft - 520 - 16));

      const tryOpen = (attempt = 0) => {
        if (attempt > 5) return;
        const apps = env.apps || (typeof env.getApps === "function" ? env.getApps() : {});
        if (!apps.profil || !apps.terminal) {
          setTimeout(() => tryOpen(attempt + 1), 200);
          return;
        }
        const profilWin = WM.open("profil", { x: profilX, y: 80, w: 590, h: 520, tab: "overview" });
        const terminalWin = WM.open("terminal", { x: terminalX, y: 80, w: 520, h: 440 });
        if (!profilWin || !terminalWin) {
          setTimeout(() => tryOpen(attempt + 1), 200);
        }
      };
      tryOpen(0);
    } else if (deviceType === "tablet") {
      WM.open("profil", { tab: "overview" });
    }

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
      audio: Audio,
      wm: WM,
      apps,
      breach: { getState: getBreachState },
      netbypass: { getState: getNetBypassState, api: apps.netbypass.api },
      getLang,
      getLangs: () => Object.keys(i18n.dicts),
      setLang: (l: string) => env.setLang(l),
      keys: () => ({ block: 14, version: VERSION }),
      meta: { webgl: glOk ? "webgl" : "css-fallback", perf: S.perf, theme: S.theme },
      device: deviceInfo,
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

    // Gestion de la touche Escape pour fermer l'overlay OS
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeOS();
      }
    };
    document.addEventListener('keydown', handleEscape);

    // Fonction pour fermer l'OS et nettoyer
    (window as any).__closeOS = () => {
      document.removeEventListener('keydown', handleEscape);
      root.hidden = true;
      root.removeAttribute('aria-modal');
      // Nettoyer les fenêtres ouvertes
      Object.keys(apps).forEach(appId => {
        try { WM.close(appId); } catch {}
      });
      // Arrêter WebGL
      GLSL.destroy?.();
      osInitialized = false;
      initPromise = null;
    };

    osInitialized = true;
  })();

  return initPromise;
}

/**
 * Ferme le Mode OS et nettoie les ressources.
 */
export function closeOS(): void {
  const closeFn = (window as any).__closeOS;
  if (closeFn) closeFn();
}

/**
 * Vérifie si l'OS est initialisé.
 */
export function isOSInitialized(): boolean {
  return osInitialized;
}