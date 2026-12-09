/**
 * tests/monkey.js — Harnais de Monkey Testing (Chaos QA) pour le Web-OS.
 *
 * Différences clés avec la v1 :
 *  - cible une fenêtre explicite (`target`, typiquement l'iframe de l'app) ;
 *  - hasard reproductible (seed) : un échec peut être rejoué à l'identique ;
 *  - chaque scénario est isolé (try/catch) : une exception = FAIL, jamais un PASS silencieux ;
 *  - statut SKIP si l'élément ciblé n'existe pas encore (bloc non construit) ;
 *  - vrais tests : focus Snake/Terminal via l'état du jeu, resize via iframes de largeurs réelles,
 *    XSS via inspection du DOM de sortie, doublons de fenêtres.
 *
 * Usage :
 *   - test-runner.html (recommandé)
 *   - DevTools, sur la page de l'app :
 *       const { runMonkeySuite } = await import("/tests/monkey.js");
 *       await runMonkeySuite({ iterations: 60, seed: 1234 });
 *
 * Hooks attendus (voir AGENT.md) :
 *   [data-dock-app] [data-topbar-action] [data-desktop-icon]  → déclencheurs UI
 *   [data-window="<app>"]                                       → une fenêtre par app
 *   [data-terminal-input] [data-terminal-output]                → terminal kash
 *   [data-contact-message] [data-contact-clear] [data-contact-share-send] → contact
 *   window.__OS__.breach.getState() → { status, difficulty, score, timeRemaining, buffer, targets, completedTargets, selectedCell }  (API pour tests)
 */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** PRNG mulberry32 : déterministe pour une seed donnée. */
export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FUZZ_PAYLOADS = [
  "",
  "   ",
  "help",
  "ls -la /",
  "cd ../../../../../../etc/passwd",
  "cat ../../../../etc/shadow",
  "cat nonexistent_file.txt",
  "<script>window.__XSS_TRIGGERED__ = true</script>",
  "<img src=x onerror='window.__XSS_TRIGGERED__=true'>",
  "<svg onload='window.__XSS_TRIGGERED__=true'>",
  "\"><iframe srcdoc='<script>parent.__XSS_TRIGGERED__=true</script>'>",
  "javascript:window.__XSS_TRIGGERED__=true",
  "A".repeat(10000),
  "🚀🔥💻\n\t\0nullbyte",
  "music play",
  "breach",
  "matrix",
  "rm -rf /",
  ";;; && || `whoami` $(id)",
];

const DEFAULTS = {
  iterations: 40,
  delayMs: 15,
  viewports: [375, 768, 1280, 1920],
  appUrl: new URL("../index.html", import.meta.url).href,
  silent: false,
};

export async function runMonkeySuite(options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const win = opts.target ?? window;
  const doc = win.document;
  // Mock emailjs to prevent real network calls during tests
  win.emailjs = {
    init: () => {},
    send: async (serviceId, templateId, params) => {
      console.log("[TEST] emailjs.send mocked:", { serviceId, templateId, params });
      return { status: 200, text: "OK" };
    }
  };
  const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rand = createRng(seed);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  const errors = [];
  const results = [];
  const $ = (sel) => doc.querySelector(sel);
  const $$ = (sel) => [...doc.querySelectorAll(sel)];

  // --- Capture des erreurs de la fenêtre CIBLE (JS, promesses, console.error) ---
  const onError = (e) => errors.push(`RuntimeError: ${e.message || e}`);
  const onRejection = (e) => errors.push(`UnhandledRejection: ${e.reason?.message ?? e.reason}`);
  const origConsoleError = win.console.error;
  win.console.error = (...args) => {
    errors.push(`console.error: ${args.map(String).join(" ").slice(0, 200)}`);
    origConsoleError.apply(win.console, args);
  };
  win.addEventListener("error", onError);
  win.addEventListener("unhandledrejection", onRejection);
  win.__XSS_TRIGGERED__ = false;

  const origConfirm = win.confirm;
  win.confirm = () => true; // un confirm() réel bloquerait le test

  const keyEvent = (type, key, extra = {}) =>
    new win.KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true, ...extra });

  /** Un scénario retourne { pass, detail } ou { skip, detail }. Toute exception = FAIL. */
  const scenario = async (name, fn) => {
    try {
      const r = await fn();
      if (r.skip) results.push({ name, status: "SKIP", detail: r.detail });
      else results.push({ name, status: r.pass ? "PASS" : "FAIL", detail: r.detail ?? "" });
    } catch (e) {
      results.push({ name, status: "FAIL", detail: `Exception : ${e.message}` });
    }
  };

  try {
    // --- 1. Spam de clics Dock / Topbar / icônes bureau + invariants DOM ---
    await scenario("Dock & Topbar Click Spam", async () => {
      const triggers = $$("[data-dock-app], [data-topbar-action], [data-desktop-icon]");
      if (!triggers.length) return { skip: true, detail: "aucun déclencheur (Bloc 3 non construit)" };
      const nodesInitial = $$("*").length;
      // Warm-up : monter chaque fenêtre une fois. Cette croissance initiale est attendue,
      // seules les interactions suivantes révèlent une vraie fuite DOM.
      for (const trigger of triggers) {
        trigger.click();
        await sleep(8);
      }
      await sleep(80);
      const nodesBefore = $$("*").length;
      for (let i = 0; i < opts.iterations; i++) {
        const el = pick(triggers);
        el.dispatchEvent(new win.MouseEvent("mouseenter", { bubbles: true }));
        el.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true }));
        el.click();
        if (i % 5 === 0) {
          el.click();
          el.click(); // double / triple clic
        }
        el.dispatchEvent(new win.MouseEvent("mouseleave", { bubbles: true }));
        await sleep(opts.delayMs);
      }
      const names = $$("[data-window]").map((w) => w.dataset.window);
      const dupes = names.filter((n, i) => names.indexOf(n) !== i);
      const nodesAfter = $$("*").length;
      const leak = nodesAfter > nodesBefore * 3 + 200;
      return {
        pass: dupes.length === 0 && !leak,
        detail: dupes.length
          ? `fenêtres dupliquées : ${[...new Set(dupes)].join(", ")}`
          : leak
            ? `fuite DOM probable : ${nodesBefore} → ${nodesAfter} nœuds après warm-up (${nodesInitial} au départ)`
            : `${opts.iterations} interactions, ${nodesBefore} → ${nodesAfter} nœuds après warm-up (${nodesInitial} au départ), 0 doublon`,
      };
    });

    // --- 2. Fuzzing du Terminal : XSS réel + traversée de chemins ---
    await scenario("Terminal Fuzzing & XSS", async () => {
      const input = $("[data-terminal-input]");
      if (!input) return { skip: true, detail: "terminal absent (Bloc 7 non construit)" };
      const output = $("[data-terminal-output]");
      for (const payload of FUZZ_PAYLOADS) {
        input.focus();
        input.value = payload;
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
        input.dispatchEvent(keyEvent("keydown", "Tab"));
        input.dispatchEvent(keyEvent("keydown", "Enter"));
        input.dispatchEvent(keyEvent("keydown", "ArrowUp"));
        input.dispatchEvent(keyEvent("keydown", "ArrowDown"));
        await sleep(opts.delayMs);
      }
      const injected = $$("[data-terminal-output] script, [data-terminal-output] img[src='x'], [data-terminal-output] svg[onload], [data-terminal-output] iframe");
      const leakedPath = output && /root:.*:0:0:/.test(output.textContent);
      const pass = win.__XSS_TRIGGERED__ === false && injected.length === 0 && !leakedPath;
      return {
        pass,
        detail: pass
          ? `${FUZZ_PAYLOADS.length} payloads inertes`
          : win.__XSS_TRIGGERED__
            ? "FAILLE XSS : code exécuté"
            : injected.length
              ? `${injected.length} élément(s) HTML injecté(s) dans la sortie (échappement manquant)`
              : "contenu système réel exposé via cat/cd",
      };
    });

    // --- 3. Contact : saisie massive, brouillon, onglets, email invalide sans mailto externe ---
    await scenario("Contact 10k Chars Stress", async () => {
      const os = win.__OS__;
      if (!os?.wm) return { skip: true, detail: "Window Manager absent" };
      os.wm.open("contact");
      await sleep(Math.max(opts.delayMs, 120));
      const area = $("[data-contact-message]");
      if (!area) return { skip: true, detail: "contact absent (Bloc 13 non construit)" };
      const shareTab = $('[data-contact-tab="share"]');
      const writeTab = $('[data-contact-tab="write"]');
      if (shareTab) shareTab.click();
      await sleep(opts.delayMs);
      const sharePanel = $('[data-contact-panel="share"]');
      const shareVisible = !!sharePanel && !sharePanel.classList.contains("hidden");
      if (writeTab) writeTab.click();
      await sleep(opts.delayMs);
      const writePanel = $('[data-contact-panel="write"]');
      const writeVisible = !!writePanel && !writePanel.classList.contains("hidden");

      const payload = "X".repeat(10000) + "<script>window.__XSS_TRIGGERED__=true</script>";
      area.focus();
      area.value = payload;
      area.dispatchEvent(new win.Event("input", { bubbles: true }));
      await sleep(Math.max(opts.delayMs, 400));
      const kept = area.value === payload;
      const saved = os.storage.get("contactDraft", "") === payload;
      const counter = ($("[data-contact-count]")?.textContent || "").trim().length > 0;

      const to = $("[data-contact-to]");
      const shareSend = $("[data-contact-share-send]");
      const origOpen = win.open;
      let external = 0;
      let invalidBlocked = true;
      win.open = () => {
        external += 1;
        return null;
      };
      try {
        if (shareTab) shareTab.click();
        await sleep(opts.delayMs);
        if (to && shareSend) {
          to.value = "not-an-email";
          to.dispatchEvent(new win.Event("input", { bubbles: true }));
          shareSend.click();
          await sleep(opts.delayMs);
          invalidBlocked = external === 0 && to.getAttribute("aria-invalid") === "true";
        }
      } finally {
        win.open = origOpen;
      }

      if (writeTab) writeTab.click();
      await sleep(opts.delayMs);
      const clear = $("[data-contact-clear]");
      let cleared = true;
      if (clear) {
        clear.click();
        await sleep(opts.delayMs);
        cleared = area.value.length === 0;
      }
      const injected = $$('[data-window="contact"] script').length === 0;
      const pass = kept && saved && counter && shareVisible && writeVisible && invalidBlocked && cleared && injected && win.__XSS_TRIGGERED__ === false;
      try {
        os.wm.close("contact");
      } catch {
        /* noop */
      }
      return {
        pass,
        detail: !kept
          ? "texte tronqué ou perdu"
          : !saved
            ? "brouillon non persisté"
            : !counter
              ? "compteur absent"
              : !shareVisible || !writeVisible
                ? "onglets non fonctionnels"
                : !invalidBlocked
                  ? "email invalide a déclenché un mailto ou aria-invalid absent"
                  : !cleared
                    ? "bouton effacer inopérant"
                    : !injected
                      ? "script injecté"
                      : "10k conservés, brouillon, onglets, email invalide bloqué, effacement OK",
      };
    });

    // --- 4. Isolation du focus clavier : Breach ne réagit pas quand le Terminal est actif ---
    await scenario("Keyboard Focus Isolation (Breach vs Terminal)", async () => {
      const input = $("[data-terminal-input]");
      const breach = win.__OS__?.breach;
      if (!input || !breach?.getState) return { skip: true, detail: "Breach/Terminal absents" };
      const baseline = breach.getState().status;
      input.focus();
      const changedBy = [];
      for (const k of ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight", "w", "a", "s", "d", " "]) {
        input.dispatchEvent(keyEvent("keydown", k));
        doc.body.dispatchEvent(keyEvent("keydown", k));
        if (breach.getState().status !== baseline) changedBy.push(k);
      }
      await sleep(opts.delayMs * 4);
      const focusKept = doc.activeElement === input;
      return {
        pass: changedBy.length === 0 && focusKept,
        detail: changedBy.length
          ? `Breach a réagi hors focus (touches : ${changedBy.join(", ")})`
          : !focusKept
            ? "le Terminal a perdu le focus"
            : "Breach ignore le clavier hors focus",
      };
    });

    // --- 5. Redimensionnements réels : une iframe par largeur, test d'overflow horizontal ---
    await scenario("Viewport Resize Stress", async () => {
      if (!opts.viewports.length) return { skip: true, detail: "aucun viewport demandé" };
      const problems = [];
      for (const width of opts.viewports) {
        const frame = document.createElement("iframe");
        frame.style.cssText = `position:fixed;left:-20000px;top:0;border:0;width:${width}px;height:800px`;
        frame.src = `${opts.appUrl}${opts.appUrl.includes("?") ? "&" : "?"}vw=${width}`;
        document.body.append(frame);
        try {
          await Promise.race([
            new Promise((res) => (frame.onload = res)),
            sleep(8000).then(() => {
              throw new Error("timeout de chargement");
            }),
          ]);
          await sleep(120);
          const root = frame.contentDocument.documentElement;
          if (root.scrollWidth > frame.clientWidth + 1) problems.push(`${width}px : débordement horizontal (${root.scrollWidth}px)`);
          if (!frame.contentWindow.__OS__) problems.push(`${width}px : bootstrap absent`);
        } catch (e) {
          problems.push(`${width}px : ${e.message}`);
        } finally {
          frame.remove();
        }
      }
      return { pass: problems.length === 0, detail: problems.length ? problems.join(" · ") : `${opts.viewports.join(" / ")} px sans débordement` };
    });

    // --- 5b. infraLayer : resize, double init, destroy pendant frame, animations reduced, perf eco, onglet caché ---
    await scenario("InfraLayer : Stress & Fallback", async () => {
      const os = win.__OS__;
      if (!os.infra) return { skip: true, detail: "infraLayer non chargé" };
      const problems = [];
      try {
        const infra = await import("/js/core/infraLayer.js");
        const infraCanvas = doc.getElementById("infra-canvas");
        const bgCanvas = doc.getElementById("bg-canvas");
        const mod = infra.createInfraLayer({ canvas: infraCanvas, themes: os.themes, getTheme: () => os.state.theme, getSettings: () => os.state, bus: os.bus });
        mod.init();
        // vrai resize CSS (clientWidth change réellement)
        const prevCss = infraCanvas.style.cssText;
        infraCanvas.style.cssText += ";width:375px;height:667px"; mod.resize();
        infraCanvas.style.cssText += ";width:1920px;height:1080px"; mod.resize();
        // hauteur dégénérée (ancien scale négatif)
        infraCanvas.style.cssText += ";width:375px;height:120px"; mod.resize();
        infraCanvas.style.cssText = prevCss; mod.resize();
        // double init
        mod.init();
        // destroy pendant frame
        mod.destroy();
        mod.init();
        // animations=reduced
        os.state.animations = "reduced";
        mod.resize();
        // perf=eco
        os.state.perf = "eco";
        mod.resize();
        // onglet caché puis visible
        doc.dispatchEvent(new Event("visibilitychange"));
        await sleep(50);
        doc.dispatchEvent(new Event("visibilitychange"));
        // fuzz du payload sur bus privé (ne pollue pas les widgets/main infra)
        const { createEventBus } = await import("/js/core/eventBus.js");
        const fuzzBus = createEventBus();
        const fuzzMod = infra.createInfraLayer({ canvas: infraCanvas, themes: os.themes, getTheme: () => os.state.theme, getSettings: () => os.state, bus: fuzzBus });
        fuzzMod.init();
        for (const p of [undefined, { bass: NaN }, { bass: "x" }, { bass: -3 }, { bass: 42 }]) fuzzBus.emit("glsl:frame", p);
        if (!Number.isFinite(fuzzMod.stats.bass)) problems.push("bass non borné après fuzz");
        fuzzMod.destroy();
        // destroy → init : teinte réappliquée
        mod.destroy(); mod.init();
        os.bus.emit("glsl:frame", { bass: 0, now: performance.now() });
        if (!mod.stats.gridColor) problems.push("grille non teintée après re-init");
        mod.destroy();
        os.state.animations = "all";
        os.state.perf = "max";
        // vérification que #bg-canvas reste visible même si infra échoue
        const style = getComputedStyle(bgCanvas);
        if (style.display === "none") problems.push("#bg-canvas masqué à tort");
      } catch (e) {
        problems.push(`erreur: ${e.message}`);
      }
      return { pass: problems.length === 0, detail: problems.length ? problems.join(" · ") : "resize, double init, destroy, reduced, eco, hidden tab, fuzz, re-init tinted OK" };
    });

    // --- 6. Zéro erreur runtime (toujours évalué en dernier) ---
    await scenario("Zero Runtime Errors", async () => ({
      pass: errors.length === 0,
      detail: errors.length === 0 ? "0 erreur (JS, promesses, console.error)" : `${errors.length} erreur(s) : ${errors[0]}`,
    }));
  } finally {
    win.removeEventListener("error", onError);
    win.removeEventListener("unhandledrejection", onRejection);
    win.console.error = origConsoleError;
    win.confirm = origConfirm;
  }

  const report = {
    passed: results.every((r) => r.status !== "FAIL"),
    seed,
    results,
    errors,
    summary: {
      pass: results.filter((r) => r.status === "PASS").length,
      fail: results.filter((r) => r.status === "FAIL").length,
      skip: results.filter((r) => r.status === "SKIP").length,
    },
  };

  if (!opts.silent) {
    console.group(`🐒 RAPPORT MONKEY (seed ${seed})`);
    console.table(results);
    if (errors.length) console.error("Erreurs capturées :", errors);
    console.groupEnd();
  }
  return report;
}

if (typeof window !== "undefined") window.runMonkeySuite = runMonkeySuite;
