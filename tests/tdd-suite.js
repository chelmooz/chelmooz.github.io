/**
 * tests/tdd-suite.js
 * Mini-framework TDD (zéro dépendance) + suite de non-régression par bloc.
 *
 * Ajouter un test : test(<numéroBloc>, "nom", async (ctx) => { ... })
 * Le contexte `ctx` fournit :
 *   - ctx.win / ctx.doc : fenêtre et document de l'application testée (iframe)
 *   - ctx.fetchText(path) : lit un fichier du projet (chemin relatif à la racine)
 *   - ctx.exists(path)    : true si le fichier est servi (HTTP 200)
 *
 * Exécution : tests/test-runner.html (via serveur HTTP) ou `npm test`.
 */

const registry = [];
const ROOT = new URL("../", import.meta.url);

export function test(block, name, fn) {
  registry.push({ block, name, fn });
}

class AssertionError extends Error {}

export function expect(received) {
  const fail = (msg) => {
    throw new AssertionError(msg);
  };
  const show = (v) => {
    try {
      return typeof v === "string" ? JSON.stringify(v.slice(0, 80)) : JSON.stringify(v);
    } catch {
      return String(v);
    }
  };
  return {
    toBe: (exp) => received === exp || fail(`attendu ${show(exp)}, reçu ${show(received)}`),
    toEqual: (exp) =>
      JSON.stringify(received) === JSON.stringify(exp) ||
      fail(`attendu ${show(exp)}, reçu ${show(received)}`),
    toBeTruthy: () => !!received || fail(`valeur falsy : ${show(received)}`),
    toBeGreaterThan: (n) => received > n || fail(`${show(received)} n'est pas > ${n}`),
    toContain: (s) =>
      (received?.includes && received.includes(s)) || fail(`${show(received)} ne contient pas ${show(s)}`),
    toMatch: (re) => re.test(received) || fail(`${show(received)} ne correspond pas à ${re}`),
  };
}

function makeContext(target) {
  const fetchText = async (path) => {
    const res = await fetch(new URL(path, ROOT));
    if (!res.ok) throw new Error(`HTTP ${res.status} sur ${path}`);
    return res.text();
  };
  const exists = async (path) => {
    try {
      const res = await fetch(new URL(path, ROOT), { cache: "no-store" });
      return res.ok;
    } catch {
      return false;
    }
  };
  return { win: target, doc: target?.document, fetchText, exists };
}

export async function runTddSuite({ target = window, maxBlock = 99 } = {}) {
  const ctx = makeContext(target);
  const results = [];
  for (const t of registry.filter((r) => r.block <= maxBlock)) {
    try {
      await t.fn(ctx);
      results.push({ block: t.block, name: t.name, status: "PASS", detail: "" });
    } catch (e) {
      results.push({ block: t.block, name: t.name, status: "FAIL", detail: e.message });
    }
  }
  const failed = results.filter((r) => r.status === "FAIL").length;
  return { passed: failed === 0, total: results.length, failed, results };
}

/* ======================================================================
 * BLOC 0 — Initialisation Mémoire & Harnais de Tests
 * ==================================================================== */

const MEMORY_FILES = ["AGENT.md", "MEMORY.md", "TODO_PROGRESS.md"];

for (const file of MEMORY_FILES) {
  test(0, `${file} existe et n'est pas vide`, async (ctx) => {
    const txt = await ctx.fetchText(file);
    expect(txt.trim().length).toBeGreaterThan(100);
  });
}

test(0, "AGENT.md grave les invariants d'architecture", async (ctx) => {
  const txt = await ctx.fetchText("AGENT.md");
  expect(txt).toContain("Règles Non Négociables");
  expect(txt).toContain("EventBus");
  expect(txt).toContain("VFS");
  expect(txt).toContain("AudioEngine");
  expect(txt).toContain("window.__OS__");
});

test(0, "AGENT.md ne contient pas de lien Markdown imbriqué", async (ctx) => {
  const txt = await ctx.fetchText("AGENT.md");
  expect(/\[https?:\/\/[^\]]+\]\(https?:\/\//.test(txt)).toBe(false);
});

test(0, "TODO_PROGRESS.md liste les blocs 0 à 11 avec cases à cocher", async (ctx) => {
  const txt = await ctx.fetchText("TODO_PROGRESS.md");
  for (let i = 0; i <= 11; i++) {
    expect(txt).toMatch(new RegExp(`- \\[[ ~x]\\] \\*\\*Bloc ${i}\\*\\*`));
  }
});

test(0, "MEMORY.md contient État Actuel et Journal Incrémental", async (ctx) => {
  const txt = await ctx.fetchText("MEMORY.md");
  expect(txt).toContain("État Actuel");
  expect(txt).toContain("Journal Incrémental");
});

test(0, "arborescence : fichiers d'entrée et de test présents", async (ctx) => {
  for (const f of ["index.html", "css/reset.css", "js/main.js", "tests/monkey.js", "tests/test-runner.html"]) {
    expect(await ctx.exists(f)).toBe(true);
  }
});

test(0, "index.html : point d'entrée unique avec #os-root", async (ctx) => {
  expect(ctx.doc.title.length).toBeGreaterThan(0);
  expect(!!ctx.doc.querySelector("#os-root")).toBe(true);
  expect(ctx.doc.querySelectorAll('script[type="module"]').length).toBe(1);
});

test(0, "bootstrap : window.__OS__ exposé avec version et liste de blocs", async (ctx) => {
  const os = ctx.win.__OS__;
  expect(!!os).toBe(true);
  expect(typeof os.version).toBe("string");
  expect(Array.isArray(os.blocks)).toBe(true);
  expect(os.blocks.includes(0)).toBe(true);
});

test(0, "harnais : monkey.js exporte runMonkeySuite et un RNG déterministe", async () => {
  const mod = await import("./monkey.js");
  expect(typeof mod.runMonkeySuite).toBe("function");
  const a = mod.createRng(42);
  const b = mod.createRng(42);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});

test(0, "harnais : le Monkey signale SKIP (et non PASS) sur un DOM vide", async () => {
  const mod = await import("./monkey.js");
  const iframe = document.createElement("iframe");
  iframe.srcdoc = "<!doctype html><title>vide</title><body></body>";
  document.body.append(iframe);
  await new Promise((r) => (iframe.onload = r));
  const report = await mod.runMonkeySuite({
    target: iframe.contentWindow,
    iterations: 3,
    delayMs: 1,
    viewports: [],
    silent: true,
  });
  iframe.remove();
  const skipped = report.results.filter((r) => r.status === "SKIP").length;
  expect(skipped).toBeGreaterThan(3);
  expect(report.results.some((r) => r.name === "Dock & Topbar Click Spam" && r.status === "PASS")).toBe(false);
  expect(report.passed).toBe(true);
});

/* ======================================================================
 * BLOCS 1→11 — Contrats des modules et de la coquille
 * ==================================================================== */

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function openApp(ctx, id) {
  ctx.win.__OS__.wm.open(id);
  await wait(90);
  return ctx.doc.querySelector(`[data-window="${id}"]`);
}
function closeApp(ctx, id) {
  try {
    ctx.win.__OS__.wm.close(id);
  } catch {
    /* noop */
  }
}

test(1, "EventBus : on/emit/off et isolation des erreurs", async (ctx) => {
  const { bus } = ctx.win.__OS__;
  let n = 0;
  const off = bus.on("t:evt", () => {
    n++;
    throw new Error("boom");
  });
  bus.on("t:evt", () => n++);
  bus.emit("t:evt");
  expect(n).toBe(2);
  off();
  bus.emit("t:evt");
  expect(n).toBe(3);
});

test(1, "Storage : set/get/del avec préfixe", async (ctx) => {
  const st = ctx.win.__OS__.storage;
  st.set("probe", { a: 1 });
  expect(st.get("probe").a).toBe(1);
  st.del("probe");
  expect(st.get("probe", "def")).toBe("def");
});

test(1, "i18n : FR/EN et bascule de langue", async (ctx) => {
  const i18n = ctx.win.__OS__.i18n;
  const fr = i18n.t("apps.profil", "fr");
  const en = i18n.t("apps.profil", "en");
  expect(fr.length).toBeGreaterThan(0);
  expect(fr === en).toBe(false);
});

test(1, "VFS : normalisation et résolution tolérantes", async (ctx) => {
  const vfs = ctx.win.__OS__.vfs;
  expect(vfs.normalize("~/../../../../etc/passwd")).toBe("~/etc/passwd");
  expect(vfs.normalize("/Documents//projets/./")).toBe("~/Documents/projets");
  expect(vfs.read("~/nope.txt")).toBe(null);
  expect(vfs.list("~/nope")).toEqual([]);
  expect(vfs.read("~/readme.md")).toContain("chelmooz");
});

test(1, "GitHub Loader : dépôts présents (API ou fallback)", async (ctx) => {
  const repos = ctx.win.__OS__.github.repos;
  expect(Array.isArray(repos)).toBe(true);
  expect(repos.length).toBeGreaterThan(0);
  expect(repos.every((r) => r.name && r.url)).toBe(true);
  expect(repos.some((r) => /maieutik|AMD-BC|JARVIS/i.test(r.name))).toBe(true);
});

test(2, "WebGL : moteur GLSL disponible + thèmes CSS appliqués", async (ctx) => {
  const os = ctx.win.__OS__;
  expect(typeof os.glsl.init).toBe("function");
  expect(["webgl", "css"]).toContain(os.glsl.mode);
  const a = ctx.doc.documentElement.style.getPropertyValue("--glsl-a");
  expect(a.length).toBeGreaterThan(0);
  expect(["nebula", "ember", "abyss", "acid", "mono"]).toContain(os.state.theme);
});

test(3, "Window Manager : une seule fenêtre par app", async (ctx) => {
  const w1 = await openApp(ctx, "terminal");
  ctx.win.__OS__.wm.open("terminal");
  await wait(40);
  const wins = ctx.doc.querySelectorAll('[data-window="terminal"]');
  expect(wins.length).toBe(1);
  expect(!!w1).toBe(true);
  closeApp(ctx, "terminal");
});

test(3, "Shell : hooks de déclenchement présents", async (ctx) => {
  expect(ctx.doc.querySelectorAll("[data-dock-app]").length).toBe(8);
  expect(ctx.doc.querySelectorAll("[data-topbar-action]").length).toBeGreaterThan(0);
  expect(ctx.doc.querySelectorAll("[data-desktop-icon]").length).toBeGreaterThan(0);
});

test(4, "Widgets : horloge et en-lecture montés", async (ctx) => {
  expect(!!ctx.doc.querySelector("#clock")).toBe(true);
  expect(ctx.doc.querySelector("#wc-time").textContent.length).toBeGreaterThan(0);
  expect(ctx.doc.querySelectorAll("#wn-eq i").length).toBeGreaterThan(0);
});

test(5, "Profil : identité et stack", async (ctx) => {
  const w = await openApp(ctx, "profil");
  expect(w.textContent).toContain("chelmooz");
  expect(w.querySelectorAll(".chip").length).toBeGreaterThan(3);
  closeApp(ctx, "profil");
});

test(6, "Explorateur : vues et fiches projets", async (ctx) => {
  const w = await openApp(ctx, "explorer");
  expect(w.querySelectorAll(".exp-side button").length).toBe(4);
  expect(w.querySelectorAll(".filecard").length).toBeGreaterThan(0);
  closeApp(ctx, "explorer");
});

test(7, "Terminal : VFS, commande help et XSS inerte", async (ctx) => {
  const w = await openApp(ctx, "terminal");
  const input = w.querySelector("[data-terminal-input]");
  const out = w.querySelector("[data-terminal-output]");
  expect(!!out).toBe(true);
  input.value = "help";
  input.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await wait(30);
  expect(out.textContent.toLowerCase()).toContain("help");
  input.value = "<script>window.__XSS_TRIGGERED__=true</script>";
  input.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await wait(30);
  expect(out.querySelectorAll("script").length).toBe(0);
  expect(ctx.win.__XSS_TRIGGERED__ === true).toBe(false);
  closeApp(ctx, "terminal");
});

test(8, "Music : 5 pistes génératives et lecture synchronisée", async (ctx) => {
  const os = ctx.win.__OS__;
  expect(os.audio.tracks.length).toBe(5);
  const w = await openApp(ctx, "music");
  expect(w.querySelectorAll(".wa-track").length).toBe(5);
  expect(!!w.querySelector("#wa-play")).toBe(true);
  closeApp(ctx, "music");
});

test(9, "Notes : autosave et effacement", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "notes");
  const area = w.querySelector("[data-notes-textarea]");
  area.value = "Z".repeat(50);
  area.dispatchEvent(new ctx.win.Event("input", { bubbles: true }));
  await wait(500);
  expect(os.storage.get("notes", "")).toBe("Z".repeat(50));
  w.querySelector("[data-notes-clear]").click();
  await wait(20);
  expect(area.value.length).toBe(0);
  closeApp(ctx, "notes");
});

test(10, "Snake : état exposé et démarrage", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const s = os.snake.getState();
  expect(typeof s.direction).toBe("string");
  expect(typeof s.score).toBe("number");
  expect(s.paused).toBe(true);
  w.querySelector("#sk-start").click();
  await wait(40);
  expect(os.snake.getState().paused).toBe(false);
  closeApp(ctx, "snake");
});

test(11, "Réglages : changement de thème GLSL", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "settings");
  const before = os.state.theme;
  const other = before === "ember" ? "abyss" : "ember";
  w.querySelector('.theme-sw[data-th="' + other + '"]').click();
  await wait(30);
  expect(os.state.theme).toBe(other);
  w.querySelector('.theme-sw[data-th="' + before + '"]').click();
  await wait(30);
  closeApp(ctx, "settings");
});

test(11, "Liens : 7 dépôts + audit global", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "links");
  expect(w.querySelectorAll(".link-card").length).toBeGreaterThan(6);
  closeApp(ctx, "links");
  expect(os.blocks.includes(0)).toBe(true);
  expect(os.blocks.includes(11)).toBe(true);
  expect(typeof os.ready).toBe("boolean");
});
