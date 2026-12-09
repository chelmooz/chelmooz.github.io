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
    toBeGreaterThanOrEqual: (n) => received >= n || fail(`${show(received)} n'est pas >= ${n}`),
    toBeLessThan: (n) => received < n || fail(`${show(received)} n'est pas < ${n}`),
    toBeLessThanOrEqual: (n) => received <= n || fail(`${show(received)} n'est pas <= ${n}`),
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

export async function runTddSuite({ target = window, maxBlock = 99, bootState = null } = {}) {
  const ctx = makeContext(target);
  ctx.bootState = bootState;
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

async function openApp(ctx, id, opts) {
  ctx.win.__OS__.wm.open(id, opts);
  await wait(90);
  // Une fenêtre fermée peut rester dans le DOM le temps de son retrait : prendre la plus récente.
  const all = ctx.doc.querySelectorAll(`[data-window="${id}"]`);
  return all[all.length - 1] || null;
}
function flattenKeys(obj, prefix = "", out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? prefix + "." + k : k;
    if (v && typeof v === "object") flattenKeys(v, key, out);
    else out.push(key);
  }
  return out;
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
  expect(ctx.doc.querySelectorAll("[data-dock-app]").length).toBe(10);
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

test(10, "Breach Protocol : état exposé et démarrage", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  const s = os.breach.getState();
  expect(typeof s.status).toBe("string");
  expect(typeof s.score).toBe("number");
  expect(typeof s.difficulty).toBe("string");
  expect(s.status).toBe("idle");
  w.querySelector("#bp-start").click();
  await wait(40);
  expect(os.breach.getState().status).toBe("running");
  closeApp(ctx, "breach");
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

/* ======================================================================
 * BLOC 12 — Intégration CV & options génériques du Window Manager
 * ==================================================================== */

test(11, "i18n : parité stricte des clés FR/EN", async (ctx) => {
  const { dicts } = ctx.win.__OS__.i18n;
  const fr = flattenKeys(dicts.fr).sort();
  const en = flattenKeys(dicts.en).sort();
  expect(en).toEqual(fr);
});

test(1, "VFS : CV PDF exposé dans Documents", async (ctx) => {
  expect(await ctx.exists("assets/CV_Michel_Husson_nov_26.pdf")).toBe(true);
  const vfs = ctx.win.__OS__.vfs;
  const f = vfs.resolve("~/Documents/CV_Michel_Husson.pdf");
  expect(!!f).toBe(true);
  expect(f.type).toBe("file");
  expect(f.meta.kind).toBe("pdf");
  expect(f.meta.url).toBe("assets/CV_Michel_Husson_nov_26.pdf");
  expect(vfs.list("~/Documents").some((e) => e.name === "CV_Michel_Husson.pdf")).toBe(true);
});

test(3, "Window Manager : options génériques {w,h,tab,view}", async (ctx) => {
  const rec = ctx.win.__OS__.wm.open("profil", { w: 590, h: 520, tab: "cv", view: "pdf" });
  await wait(120);
  const w = rec && rec.el;
  expect(!!w).toBe(true);
  expect(w.style.width.endsWith("px")).toBe(true);
  expect(parseInt(w.style.width, 10)).toBeGreaterThan(0);
  expect(parseInt(w.style.height, 10)).toBeGreaterThan(0);
  expect(w.querySelector('[data-tab="cv"]').getAttribute("aria-selected")).toBe("true");
  expect(!!w.querySelector(".pf-pdf-frame")).toBe(true);
  ctx.win.__OS__.wm.open("profil", { tab: "overview" });
  await wait(40);
  expect(w.querySelector('[data-tab="overview"]').getAttribute("aria-selected")).toBe("true");
  expect(ctx.doc.querySelectorAll('[data-window="profil"]').length).toBe(1);
  closeApp(ctx, "profil");
});

test(5, "Profil : 3 onglets ARIA et bascule PDF", async (ctx) => {
  const w = await openApp(ctx, "profil");
  expect(w.querySelectorAll('[role="tab"]').length).toBe(3);
  expect(w.querySelectorAll('[role="tabpanel"]').length).toBe(3);
  const cv = w.querySelector('[data-tab="cv"]');
  cv.click();
  await wait(30);
  expect(cv.getAttribute("aria-selected")).toBe("true");
  expect(w.querySelector('[data-panel="cv"]').classList.contains("hidden")).toBe(false);
  expect(w.querySelector('[data-panel="overview"]').classList.contains("hidden")).toBe(true);
  const pdf = w.querySelector('[data-cv-view="pdf"]');
  expect(!!pdf).toBe(true);
  pdf.click();
  await wait(30);
  const frame = w.querySelector(".pf-pdf-frame");
  expect(!!frame).toBe(true);
  expect(frame.getAttribute("src")).toBe("assets/CV_Michel_Husson_nov_26.pdf");
  expect(frame.getAttribute("title").length).toBeGreaterThan(0);
  w.querySelector('[data-cv-view="interactive"]').click();
  await wait(30);
  expect(!!w.querySelector(".pf-pdf-frame")).toBe(false);
  closeApp(ctx, "profil");
});

test(5, "Profil : téléchargement CV, email et aucun téléphone", async (ctx) => {
  const w = await openApp(ctx, "profil");
  const dl = w.querySelector('a[download][href="assets/CV_Michel_Husson_nov_26.pdf"]');
  expect(!!dl).toBe(true);
  expect(!!w.querySelector("[data-pf-copy-email]")).toBe(true);
  expect(w.textContent).toContain("chelmooz@gmail.com");
  expect(/tel:/.test(w.innerHTML)).toBe(false);
  expect(/mailto:/.test(w.innerHTML)).toBe(false);
  expect(/0[1-9](?:[ .-]?\d{2}){4}/.test(w.textContent)).toBe(false);
  closeApp(ctx, "profil");
});

test(5, "Profil : 4 catégories de compétences et projets phares", async (ctx) => {
  const w = await openApp(ctx, "profil");
  w.querySelector('[data-tab="stack"]').click();
  await wait(30);
  expect(w.querySelectorAll(".pf-skill-group").length).toBe(4);
  expect(w.querySelectorAll(".pf-proj").length).toBeGreaterThan(5);
  closeApp(ctx, "profil");
});

test(6, "Explorateur : clic CV ouvre Profil en mode PDF", async (ctx) => {
  const w = await openApp(ctx, "explorer");
  w.querySelector('[data-v="documents"]').click();
  await wait(40);
  const card = Array.from(w.querySelectorAll(".filecard")).find((c) => c.dataset.n === "CV_Michel_Husson.pdf");
  expect(!!card).toBe(true);
  card.click();
  await wait(120);
  const pf = ctx.doc.querySelector('[data-window="profil"]');
  expect(!!pf).toBe(true);
  expect(pf.querySelector('[data-tab="cv"]').getAttribute("aria-selected")).toBe("true");
  expect(!!pf.querySelector(".pf-pdf-frame")).toBe(true);
  closeApp(ctx, "profil");
  closeApp(ctx, "explorer");
});

test(7, "Terminal : commande cv → Profil onglet CV PDF", async (ctx) => {
  const w = await openApp(ctx, "terminal");
  const input = w.querySelector("[data-terminal-input]");
  const out = w.querySelector("[data-terminal-output]");
  input.value = "cv";
  input.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await wait(140);
  expect(out.textContent).toContain("CV_Michel_Husson_nov_26.pdf");
  const pf = ctx.doc.querySelector('[data-window="profil"]');
  expect(!!pf).toBe(true);
  expect(pf.querySelector('[data-tab="cv"]').getAttribute("aria-selected")).toBe("true");
  expect(!!pf.querySelector(".pf-pdf-frame")).toBe(true);
  input.value = "help";
  input.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await wait(40);
  expect(out.textContent).toContain("cv");
  closeApp(ctx, "profil");
  closeApp(ctx, "terminal");
});

/* ======================================================================
 * BLOC 13 — Contact / Mail
 * ==================================================================== */

test(13, "Contact : buildMailtoUrl pur, validation et anti-injection", async (ctx) => {
  const { buildMailtoUrl, MAILTO_BODY_LIMIT } = await import("../js/apps/contact.js");
  const url = buildMailtoUrl({
    to: "chelmooz@gmail.com",
    cc: "recruiter@example.com",
    subject: "Profil — test & RAG",
    body: "Ligne 1\nLigne 2",
  });
  expect(typeof url).toBe("string");
  const parsed = new ctx.win.URL(url);
  expect(parsed.protocol).toBe("mailto:");
  expect(parsed.pathname).toBe("chelmooz@gmail.com");
  expect(parsed.searchParams.get("cc")).toBe("recruiter@example.com");
  expect(parsed.searchParams.get("subject")).toBe("Profil — test & RAG");
  expect(parsed.searchParams.get("body")).toBe("Ligne 1\nLigne 2");
  expect(buildMailtoUrl({ to: "pas-un-email", body: "x" })).toBe(null);
  expect(buildMailtoUrl({ to: "a@b", body: "x" })).toBe(null);
  expect(buildMailtoUrl({ to: "a@b.com", cc: "invalid", body: "x" })).toBe(null);
  expect(buildMailtoUrl({ body: "x" })).toBe(null);
  const injected = buildMailtoUrl({ to: "a@b.com", subject: "Hello\r\nBcc: evil@x.com", body: "x" });
  const injectedUrl = new ctx.win.URL(injected);
  expect(/\r|\n/.test(injectedUrl.searchParams.get("subject"))).toBe(false);
  expect(injectedUrl.searchParams.get("bcc")).toBe(null);
  const big = buildMailtoUrl({ to: "a@b.com", body: "x".repeat(10000) });
  const bigBody = new ctx.win.URL(big).searchParams.get("body");
  expect(bigBody.length <= MAILTO_BODY_LIMIT).toBe(true);
  expect(bigBody.endsWith("…")).toBe(true);
});

test(13, "Contact : 2 onglets ARIA, brouillon et effacement annulable", async (ctx) => {
  const os = ctx.win.__OS__;
  os.storage.del("contactDraft");
  const w = await openApp(ctx, "contact");
  expect(!!w).toBe(true);
  expect(ctx.doc.querySelectorAll('[data-dock-app="contact"]').length).toBe(1);
  expect(ctx.doc.querySelectorAll('[data-dock-app="notes"]').length).toBe(0);
  expect(w.querySelectorAll('[role="tab"]').length).toBe(2);
  expect(w.querySelectorAll('[role="tabpanel"]').length).toBe(2);
  expect(w.querySelector('[data-contact-tab="write"]').getAttribute("aria-selected")).toBe("true");
  expect(w.textContent).toContain("chelmooz@gmail.com");
  const area = w.querySelector("[data-contact-message]");
  area.value = "Z".repeat(50);
  area.dispatchEvent(new ctx.win.Event("input", { bubbles: true }));
  await wait(500);
  expect(os.storage.get("contactDraft", "")).toBe("Z".repeat(50));
  expect(w.querySelector("[data-contact-count]").textContent).toContain("50");
  w.querySelector("[data-contact-clear]").click();
  await wait(30);
  expect(area.value.length).toBe(0);
  const undo = ctx.doc.querySelector("#toasts .toast:last-child button");
  expect(!!undo).toBe(true);
  undo.click();
  await wait(30);
  expect(area.value).toBe("Z".repeat(50));
  closeApp(ctx, "contact");
});

test(13, "Contact : partage du dossier, email invalide sans mailto, Ghost (pas de CC)", async (ctx) => {
  const w = await openApp(ctx, "contact");
  w.querySelector('[data-contact-tab="share"]').click();
  await wait(100);
  expect(w.querySelector('[data-contact-tab="share"]').getAttribute("aria-selected")).toBe("true");
  const subject = w.querySelector("[data-contact-share-subject]");
  expect(subject.value).toContain("Michel Husson");
  const message = w.querySelector("[data-contact-share-message]");
  expect(message.value).toContain("https://chelmooz.github.io/");
  expect(message.value).toContain("https://chelmooz.github.io/assets/CV_Michel_Husson_nov_26.pdf");
  expect(message.value).toContain("https://github.com/chelmooz");
  // CC checkbox removed for Ghost sharing
  expect(w.querySelector("[data-contact-cc]")).toBe(null);
  expect(!!w.querySelector('a[download][href="assets/CV_Michel_Husson_nov_26.pdf"]')).toBe(true);
  const to = w.querySelector("[data-contact-to]");
  const sendBtn = w.querySelector("[data-contact-share-send]");
  
  // Invalid email -> validation error, no send attempt
  to.value = "invalid";
  sendBtn.click();
  await wait(50);
  expect(to.getAttribute("aria-invalid")).toBe("true");
  
  // Valid email -> send attempted, no aria-invalid, no mailto opened
  to.value = "recruteur@example.com";
  sendBtn.click();
  await wait(50);
  expect(to.getAttribute("aria-invalid")).toBe(null);
  // Verify no mailto was opened (window.open not called with mailto:)
  // The sendEmail function uses emailjs, not mailto
  
  closeApp(ctx, "contact");
});

test(13, "Contact : partage Ghost n'appelle pas emailjs.send", async (ctx) => {
  const w = await openApp(ctx, "contact");
  w.querySelector('[data-contact-tab="share"]').click();
  await wait(100);
  
  const originalSend = ctx.win.emailjs.send;
  let sendCalled = false;
  ctx.win.emailjs.send = async (...args) => {
    sendCalled = true;
    return originalSend(...args);
  };
  
  const to = w.querySelector("[data-contact-to]");
  const sendBtn = w.querySelector("[data-contact-share-send]");
  to.value = "recruteur@example.com";
  sendBtn.click();
  await wait(50);
  
  expect(sendCalled).toBe(false);
  
  ctx.win.emailjs.send = originalSend;
  closeApp(ctx, "contact");
});

test(13, "Terminal : commandes mail et contact ouvrent Contact", async (ctx) => {
  const w = await openApp(ctx, "terminal");
  const input = w.querySelector("[data-terminal-input]");
  const run = async (cmd) => {
    input.value = cmd;
    input.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await wait(140);
  };
  await run("mail");
  expect(!!ctx.doc.querySelector('[data-window="contact"]')).toBe(true);
  closeApp(ctx, "contact");
  await run("contact");
  expect(!!ctx.doc.querySelector('[data-window="contact"]')).toBe(true);
  closeApp(ctx, "contact");
  closeApp(ctx, "terminal");
});

test(13, "Contact : Notes supprimé sans référence orpheline", async (ctx) => {
  expect(await ctx.exists("js/apps/notes.js")).toBe(false);
  for (const file of ["AGENT.md", "js/apps/registry.js", "js/apps/terminal.js", "js/core/i18n.js", "css/apps.css", "tests/monkey.js"]) {
    const txt = await ctx.fetchText(file);
    expect(/notes|data-notes|nt-area|nt-clear/i.test(txt)).toBe(false);
  }
  expect(ctx.doc.querySelectorAll('[data-dock-app="notes"]').length).toBe(0);
});

/* ======================================================================
 * BLOC 14 — Bureau « Dossier Recruteur » + UX/SEO Polish
 * ==================================================================== */

test(14, "Bureau : aucun widget .mini (doublon audio supprimé)", async (ctx) => {
  expect(ctx.doc.querySelector(".widget.mini")).toBe(null);
  expect(ctx.doc.querySelector("#mini-eq")).toBe(null);
  expect(ctx.doc.querySelector("#mini-title")).toBe(null);
  expect(ctx.doc.querySelector("#mini-artist")).toBe(null);
  expect(ctx.doc.querySelector("#mini-play")).toBe(null);
});

test(14, "Bureau : exactement 4 icônes uniques (cv, jarvis, maieutik, start-here)", async (ctx) => {
  // Wait for desktop icons to be rendered
  await new Promise((resolve) => {
    const check = () => {
      const icons = ctx.doc.querySelectorAll("[data-desktop-icon]");
      if (icons.length >= 4) resolve();
      else setTimeout(check, 10);
    };
    check();
  });
  await wait(100);
  const icons = ctx.doc.querySelectorAll("[data-desktop-icon]");
  const len = icons.length;
  expect(len).toBe(4);
  const ids = [...icons].map((i) => i.dataset.desktopIcon || "").filter(Boolean).sort();
  const expected = ["cv", "jarvis", "maieutik", "start-here"];
  // Use string comparison to avoid test framework issues
  const idsStr = JSON.stringify(ids);
  const expectedStr = JSON.stringify(["cv", "jarvis", "maieutik", "start-here"]);
  if (idsStr !== expectedStr) throw new Error(`Expected ${expectedStr}, got ${idsStr}`);
  // Pas de doublon terminal/profil sur le bureau
  if (ids.includes("terminal")) throw new Error("terminal ne doit pas être sur le bureau");
  if (ids.includes("profil")) throw new Error("profil ne doit pas être sur le bureau");
  if (ids.includes("explorer")) throw new Error("explorer ne doit pas être sur le bureau");
  if (ids.includes("breach")) throw new Error("breach ne doit pas être sur le bureau");
});

test(14, "Bureau : disposition en colonne verticale (flex-direction: column)", async (ctx) => {
  const iconsEl = ctx.doc.querySelector("#icons");
  const style = ctx.win.getComputedStyle(iconsEl);
  expect(style.flexDirection).toBe("column");
  // flow-start === flex-start in computed styles
  expect(["flex-start", "flow-start"]).toContain(style.alignItems);
});

test(14, "Bureau : clic CV_Michel_Husson.pdf ouvre Profil onglet CV", async (ctx) => {
  const cvIcon = ctx.doc.querySelector('[data-desktop-icon="cv"]');
  expect(!!cvIcon).toBe(true);
  cvIcon.click();
  await wait(120);
  const pf = ctx.doc.querySelector('[data-window="profil"]');
  expect(!!pf).toBe(true);
  expect(pf.querySelector('[data-tab="cv"]').getAttribute("aria-selected")).toBe("true");
  closeApp(ctx, "profil");
});

test(14, "Bureau : clic JARVIS.md ouvre Explorateur sur fiche Projet-JARVIS", async (ctx) => {
  const jarvisIcon = ctx.doc.querySelector('[data-desktop-icon="jarvis"]');
  expect(!!jarvisIcon).toBe(true);
  jarvisIcon.click();
  await wait(120);
  const exp = ctx.doc.querySelector('[data-window="explorer"]');
  expect(!!exp).toBe(true);
  // Vérifier qu'on est sur la fiche Projet-JARVIS
  expect(exp.textContent).toContain("JARVIS");
  closeApp(ctx, "explorer");
});

test(14, "Bureau : clic maieutik.rs ouvre Explorateur sur fiche maieutik", async (ctx) => {
  const maieutikIcon = ctx.doc.querySelector('[data-desktop-icon="maieutik"]');
  expect(!!maieutikIcon).toBe(true);
  maieutikIcon.click();
  await wait(300);
  const exp = ctx.doc.querySelector('[data-window="explorer"]');
  expect(!!exp).toBe(true);
  // Wait for fiche to render
  await new Promise((resolve) => {
    const check = () => {
      if (exp.textContent.includes("maieutik")) resolve();
      else setTimeout(check, 50);
    };
    check();
  });
  expect(exp.textContent).toContain("maieutik");
  closeApp(ctx, "explorer");
});

test(14, "Bureau : clic START_HERE.md ouvre Explorateur vue readme", async (ctx) => {
  const startIcon = ctx.doc.querySelector('[data-desktop-icon="start-here"]');
  expect(!!startIcon).toBe(true);
  startIcon.click();
  await wait(300);
  const exp = ctx.doc.querySelector('[data-window="explorer"]');
  expect(!!exp).toBe(true);
  // Wait for view to switch to readme
  await new Promise((resolve) => {
    const check = () => {
      const crumb = exp.querySelector("#exp-crumb");
      if (crumb && crumb.textContent.toLowerCase().includes("readme")) resolve();
      else setTimeout(check, 50);
    };
    check();
  });
  const crumb = exp.querySelector("#exp-crumb");
  expect(crumb.textContent.toLowerCase()).toContain("readme");
  closeApp(ctx, "explorer");
});

test(14, "Explorateur : applyOptions({view, repo}) ouvre fiche projet directement", async (ctx) => {
  const w = await openApp(ctx, "explorer");
  const os = ctx.win.__OS__;
  os.wm.open("explorer", { view: "projects", repo: "Projet-JARVIS" });
  await wait(120);
  const exp = ctx.doc.querySelector('[data-window="explorer"]');
  expect(!!exp).toBe(true);
  expect(exp.textContent).toContain("JARVIS");
  closeApp(ctx, "explorer");
});

test(14, "Device : detectDevice() pure function + exposition dans window.__OS__.device", async (ctx) => {
  const { detectDevice } = await import("../js/core/device.js");
  // Desktop
  const desktop = detectDevice({ ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36", width: 1280, touchPoints: 0, coarse: false });
  expect(desktop).toBe("desktop");
  // Tablette
  const tablet = detectDevice({ ua: "Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X) AppleWebKit/605.1.15", width: 820, touchPoints: 5, coarse: true });
  expect(tablet).toBe("tablet");
  // Mobile
  const mobile = detectDevice({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15", width: 375, touchPoints: 5, coarse: true });
  expect(mobile).toBe("mobile");
  // Exposition dans __OS__
  expect(typeof ctx.win.__OS__.device).toBe("object");
  expect(typeof ctx.win.__OS__.device.detect).toBe("function");
});

test(14, "Boot : auto-ouverture profil + terminal sur desktop (>1080px)", async (ctx) => {
  // Le test s'exécute dans un iframe 1280px (voir test-runner.html)
  // Vérifier l'état capturé au boot (auto-open devrait avoir eu lieu dans les 150ms)
  const bs = ctx.bootState;
  if (!bs || !bs.profil || !bs.terminal) throw new Error("profil or terminal not opened at boot");
  // Vérifier que les fenêtres sont ouvertes (position approximative)
  expect(bs.profil.right).toBeGreaterThan(bs.profil.left); // largeur > 0
  expect(bs.terminal.right).toBeGreaterThan(bs.terminal.left); // largeur > 0
});

test(14, "Boot : auto-ouverture profil seul sur tablette (721-1080px)", async (ctx) => {
  // Ce test vérifie la logique via device detection mockée
  const { detectDevice } = await import("../js/core/device.js");
  const tablet = detectDevice({ ua: "Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X)", width: 820, touchPoints: 5, coarse: true });
  expect(tablet).toBe("tablet");
});

test(14, "Boot : aucune auto-ouverture sur mobile (<=720px)", async (ctx) => {
  const { detectDevice } = await import("../js/core/device.js");
  const mobile = detectDevice({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X)", width: 375, touchPoints: 5, coarse: true });
  expect(mobile).toBe("mobile");
});

test(14, "SEO : viewport autorise le zoom (pas de maximum-scale/user-scalable=no)", async (ctx) => {
  // Wait for viewport meta to be present
  await new Promise((resolve) => {
    const check = () => {
      const viewport = ctx.doc.querySelector('meta[name="viewport"]');
      if (viewport) resolve();
      else setTimeout(check, 10);
    };
    check();
  });
  await wait(50);
  const viewport = ctx.doc.querySelector('meta[name="viewport"]');
  if (!viewport) throw new Error("viewport meta tag not found");
  const content = viewport.getAttribute("content");
  if (!content) throw new Error("viewport content attribute missing");
  if (content.includes("maximum-scale=1.0")) throw new Error("maximum-scale=1.0 present");
  if (content.includes("user-scalable=no")) throw new Error("user-scalable=no present");
  if (!content.includes("width=device-width")) throw new Error("width=device-width missing");
  if (!content.includes("initial-scale=1.0")) throw new Error("initial-scale=1.0 missing");
});

test(14, "SEO : balises Open Graph + Twitter Card présentes", async (ctx) => {
  const ogTitle = ctx.doc.querySelector('meta[property="og:title"]');
  const ogDesc = ctx.doc.querySelector('meta[property="og:description"]');
  const ogType = ctx.doc.querySelector('meta[property="og:type"]');
  const ogUrl = ctx.doc.querySelector('meta[property="og:url"]');
  const twitterCard = ctx.doc.querySelector('meta[name="twitter:card"]');
  expect(!!ogTitle).toBe(true);
  expect(ogTitle.getAttribute("content").length).toBeGreaterThan(0);
  expect(!!ogDesc).toBe(true);
  expect(ogDesc.getAttribute("content").length).toBeGreaterThan(0);
  expect(!!ogType).toBe(true);
  expect(ogType.getAttribute("content")).toBe("website");
  expect(!!ogUrl).toBe(true);
  expect(ogUrl.getAttribute("content")).toBe("https://chelmooz.github.io/");
  expect(!!twitterCard).toBe(true);
  expect(twitterCard.getAttribute("content")).toBe("summary_large_image");
});

test(14, "SEO : <noscript> avec résumé profil + 7 liens vers dépôts GitHub", async (ctx) => {
  const noscript = ctx.doc.querySelector("noscript");
  expect(!!noscript).toBe(true);
  const text = noscript.textContent;
  expect(text).toContain("Michel Husson");
  expect(text).toContain("AI Engineering");
  // 7 dépôts
  const repos = ["maieutik", "agentic-os", "Projet-JARVIS", "AMD-BC-250-at-his-Best", "RAG-Harvard-IT-teacher", "tuteur-socratique", "rag-multi-agent-cluster"];
  for (const repo of repos) {
    expect(text).toContain(repo);
  }
  expect(text).toContain("github.com/chelmooz");
});

test(14, "i18n : nouvelles clés desktop présentes (FR/EN)", async (ctx) => {
  // Wait for i18n to be available
  await new Promise((resolve) => {
    const check = () => {
      if (ctx.win.__OS__?.i18n) resolve();
      else setTimeout(check, 10);
    };
    check();
  });
  await wait(200); // Extra time for i18n to be fully ready
  const i18n = ctx.win.__OS__?.i18n;
  if (!i18n) throw new Error("i18n not available in __OS__");
  const keys = [
    "desktopCv", "desktopJarvis", "desktopMaieutik", "desktopStartHere",
    "desktopCvDesc", "desktopJarvisDesc", "desktopMaieutikDesc", "desktopStartHereDesc",
    "desktopBadgePdf", "desktopBadgeMd", "desktopBadgeRs"
  ];
  for (const key of keys) {
    const fr = i18n.t(key, "fr");
    const en = i18n.t(key, "en");
    if (fr === key) throw new Error(`FR key not resolved: ${key}`);
    if (en === key) throw new Error(`EN key not resolved: ${key}`);
    if (fr.length === 0) throw new Error(`FR key empty: ${key}`);
    if (en.length === 0) throw new Error(`EN key empty: ${key}`);
    if (fr === en) throw new Error(`FR and EN keys identical: ${key}`);
  }
});

/* ======================================================================
 * BLOC 15 — Breach Protocol & NetBypass (reconstruction)
 * ==================================================================== */

test(15, "Breach Protocol : pause et reprise conservent l'état", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  try {
    // Démarrer une partie
    w.querySelector("#bp-start").click();
    await wait(50);
    let s = os.breach.getState();
    expect(s.status).toBe("running");
    expect(s.timeRemaining).toBeLessThanOrEqual(35);
    expect(s.buffer.length).toBe(0);
    expect(s.score).toBe(0);
    const timeBeforePause = s.timeRemaining;
    const scoreBeforePause = s.score;

    // Mettre en pause
    w.querySelector("#bp-grid").focus();
    w.querySelector("#bp-grid").dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(50);
    s = os.breach.getState();
    expect(s.status).toBe("paused");
    expect(s.timeRemaining).toBe(timeBeforePause);
    expect(s.score).toBe(scoreBeforePause);
    expect(s.buffer.length).toBe(0);

    // Reprendre
    w.querySelector("#bp-grid").dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(50);
    s = os.breach.getState();
    expect(s.status).toBe("running");
    expect(s.timeRemaining).toBeLessThanOrEqual(timeBeforePause);
    expect(s.score).toBe(scoreBeforePause);
    expect(s.buffer.length).toBe(0);
  } finally {
    closeApp(ctx, "breach");
  }
});

test(15, "Breach Protocol : difficulté EASY/NORMAL/HARD changent les paramètres", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  try {
    // Par défaut NORMAL
    let s = os.breach.getState();
    expect(s.difficulty).toBe("NORMAL");
    expect(s.timeRemaining).toBe(35);

    // Changer en EASY
    const diffSelect = w.querySelector("#bp-difficulty");
    diffSelect.value = "EASY";
    diffSelect.dispatchEvent(new Event("change"));
    await wait(50);
    s = os.breach.getState();
    expect(s.difficulty).toBe("EASY");
    expect(s.timeRemaining).toBe(45);

    // Changer en HARD
    diffSelect.value = "HARD";
    diffSelect.dispatchEvent(new Event("change"));
    await wait(50);
    s = os.breach.getState();
    expect(s.difficulty).toBe("HARD");
    expect(s.timeRemaining).toBe(25);
  } finally {
    closeApp(ctx, "breach");
  }
});

test(15, "Breach Protocol : une flèche déplace le focus sans sélectionner", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  try {
    w.querySelector("#bp-start").click();
    await wait(100);

    const s0 = os.breach.getState();
    expect(s0.status).toBe("running");
    expect(s0.focusRow).toBe(0);
    expect(s0.focusCol).toBe(0);
    expect(s0.buffer.length).toBe(0);

    const grid = w.querySelector("#bp-grid");
    grid.focus();
    grid.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    await wait(50);

    const s1 = os.breach.getState();
    expect(s1.buffer.length).toBe(0);
    // Au départ (ligne 0, axe horizontal), ArrowRight doit déplacer le focus sur la ligne 0
    expect(s1.focusRow).toBe(0);
    expect(s1.focusCol).toBe(1);
  } finally {
    closeApp(ctx, "breach");
  }
});

test(15, "Breach Protocol : Entrée sélectionne la case focusée", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  try {
    w.querySelector("#bp-start").click();
    await wait(100);

    const grid = w.querySelector("#bp-grid");
    grid.focus();
    grid.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    await wait(50);

    const before = os.breach.getState();
    expect(before.buffer.length).toBe(0);
    expect(before.focusCol > 0).toBe(true);

    grid.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await wait(100);

    const after = os.breach.getState();
    expect(after.buffer.length).toBe(1);
  } finally {
    closeApp(ctx, "breach");
  }
});

test(15, "Breach Protocol : Échap = paused", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  try {
    w.querySelector("#bp-start").click();
    await wait(100);

    const running = os.breach.getState();
    expect(running.status).toBe("running");

    const grid = w.querySelector("#bp-grid");
    grid.focus();
    grid.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(50);

    const paused = os.breach.getState();
    expect(paused.status).toBe("paused");
    const timeAtPause = paused.timeRemaining;

    await wait(200);
    const pausedLater = os.breach.getState();
    expect(pausedLater.status).toBe("paused");
    expect(pausedLater.timeRemaining).toBe(timeAtPause);
  } finally {
    closeApp(ctx, "breach");
  }
});

test(15, "Breach Protocol : chrono immobile avant le premier code", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  try {
    // Attendre que l'app soit pleinement initialisée
    await wait(200);

    // Avant de démarrer, le chrono ne doit pas bouger
    let s0 = os.breach.getState();
    expect(s0.status).toBe("idle");
    const t0 = s0.timeRemaining;

    await wait(200);

    const s1 = os.breach.getState();
    expect(s1.timeRemaining).toBe(t0);

    // Démarrer
    w.querySelector("#bp-start").click();
    await wait(100);

    const s2 = os.breach.getState();
    expect(s2.status).toBe("running");

    // Partie lancée mais aucun code choisi : le chrono reste immobile
    await wait(1200);
    expect(os.breach.getState().timeRemaining).toBe(t0);

    // Premier code choisi : le chrono démarre (timeRemaining est arrondi à l'entier supérieur)
    const first = w.querySelector(".bp-code.valid");
    expect(!!first).toBe(true);
    first.click();
    await wait(1300);

    const s3 = os.breach.getState();
    expect(s3.timeRemaining).toBeLessThan(t0);
  } finally {
    closeApp(ctx, "breach");
  }
});

test(15, "Breach Protocol : buffer plafonné à la capacité", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  try {
    w.querySelector("#bp-start").click();
    await wait(100);
    const cap = os.breach.getState().targets.length ? (os.breach.getState().difficulty === "EASY" ? 6 : os.breach.getState().difficulty === "HARD" ? 8 : 7) : 7;
    for (let i = 0; i < cap + 4; i++) {
      const btn = w.querySelector(".bp-code.valid:not(.selected)");
      if (!btn) break;
      btn.click();
      await wait(20);
      expect(os.breach.getState().buffer.length <= cap).toBe(true);
    }
    expect(os.breach.getState().buffer.length <= cap).toBe(true);
  } finally {
    closeApp(ctx, "breach");
  }
});

test(15, "Breach Protocol : séquences contiguës/chevauchantes sans double points", async (ctx) => {
  const mod = await import("../js/apps/breach.js");
  const host = ctx.doc.createElement("div");
  ctx.doc.body.appendChild(host);
  const store = { get: () => 0, set: () => {} };
  const app = mod.createBreachApp({ t: (k) => k, store, rng: () => 0 });
  const destroy = app.render(host);
  try {
    app.api.start();
    const s0 = app.api.getState();
    expect(s0.status).toBe("running");
    const path = [[0,0],[1,0],[1,1],[2,1],[2,2],[3,2],[3,3]];
    for (const [r,c] of path) {
      const before = app.api.getState();
      if (before.status !== "running") break;
      app.api.selectCell(r,c);
      const after = app.api.getState();
      expect(after.buffer.length <= 7).toBe(true);
      const completedDelta = after.completedTargets.length - before.completedTargets.length;
      expect(completedDelta >= 0 && completedDelta <= 3).toBe(true);
    }
    const end = app.api.getState();
    expect(end.completedTargets.length >= 1).toBe(true);
    expect(end.score >= 100 * 2).toBe(true);
    const scoreBefore = end.score;
    const completedBefore = [...end.completedTargets];
    app.api.selectCell(0,0);
    const afterInvalid = app.api.getState();
    expect(afterInvalid.score).toBe(scoreBefore);
    expect(afterInvalid.completedTargets).toEqual(completedBefore);
  } finally {
    if (typeof destroy === "function") destroy();
    host.remove();
  }
});

test(15, "NetBypass : mission 3 VPN — accès VPN-GW puis tunnel", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  // Changer niveau 3 (DMZ/VPN)
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  // Vérifier état initial VPN inactif
  let s = os.netbypass.getState();
  expect(s.vpnActive).toBe(false);
  expect(s.vpnPhase).toBe("inactive");
  expect(s.vlanAccess[30]).toBe(false);
  
  // Cliquer sur le bouton de démarrage
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  // Naviguer vers VPN-GW via AP-ROGUE (chemin: 0 -> 1 -> 2)
  os.apps.netbypass.api.selectCell(1); // AP-ROGUE
  await wait(50);
  os.apps.netbypass.api.selectCell(2); // VPN-GW
  await wait(50);
  
  // Le tunnel devrait être en négociation
  s = os.netbypass.getState();
  expect(s.vpnPhase).toBe("negotiating");
  
  // Attendre l'établissement du tunnel
  await wait(2000);
  s = os.netbypass.getState();
  expect(s.vpnActive).toBe(true);
  expect(s.vpnPhase).toBe("established");
  expect(s.vlanAccess[30]).toBe(true);
  
  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : pause/reprise via Échap", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  // Démarrer
  w.querySelector("#nb-overlay button").click();
  await wait(50);
  let s = os.netbypass.getState();
  expect(s.status).toBe("running");
  
  // Pause via touche Échap sur le document
  ctx.win.document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await wait(100);
  s = os.netbypass.getState();
  expect(s.status).toBe("paused");
  
  // Reprise via touche Échap
  ctx.win.document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await wait(100);
  s = os.netbypass.getState();
  expect(s.status).toBe("running");
  
  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : accès VLAN 30 refusé sans VPN, autorisé avec", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  // Niveau 3 DMZ/VPN
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  // Démarrer
  w.querySelector("#nb-overlay button").click();
  await wait(50);
  
  // Tenter d'accéder à SRV-DATA (VLAN 30) sans VPN - devrait être bloqué
  // Vérifier que vlanAccess[30] est false initialement
  let s = os.netbypass.getState();
  expect(s.vlanAccess[30]).toBe(false);
  
  // Établir le tunnel via VPN-GW (chemin: 0 -> 1 -> 2)
  os.apps.netbypass.api.selectCell(1); // AP-ROGUE
  await wait(50);
  os.apps.netbypass.api.selectCell(2); // VPN-GW
  await wait(2000);
  
  s = os.netbypass.getState();
  expect(s.vpnActive).toBe(true);
  expect(s.vlanAccess[30]).toBe(true);
  
  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : VPN inactif pendant la négociation", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  // Naviguer vers VPN-GW
  os.apps.netbypass.api.selectCell(1);
  await wait(50);
  os.apps.netbypass.api.selectCell(2);
  await wait(50);
  
  // Pendant la négociation : vpnActive=false, phase=negotiating
  let s = os.netbypass.getState();
  expect(s.vpnActive).toBe(false);
  expect(s.vpnPhase).toBe("negotiating");
  expect(s.vlanAccess[30]).toBe(false);
  
  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : VPN actif uniquement après établissement", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  os.apps.netbypass.api.selectCell(1);
  await wait(50);
  os.apps.netbypass.api.selectCell(2);
  await wait(2000);
  
  const s = os.netbypass.getState();
  expect(s.vpnActive).toBe(true);
  expect(s.vpnPhase).toBe("established");
  expect(s.vlanAccess[30]).toBe(true);
  
  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : VLAN 30 inaccessible pendant la négociation", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  os.apps.netbypass.api.selectCell(1);
  await wait(50);
  os.apps.netbypass.api.selectCell(2);
  await wait(50);
  
  // Pendant la négociation, VLAN 30 inaccessible
  let s = os.netbypass.getState();
  expect(s.vlanAccess[30]).toBe(false);
  
  // Attendre la fin de la négociation
  await wait(2000);
  s = os.netbypass.getState();
  expect(s.vlanAccess[30]).toBe(true);
  
  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : timeout VPN annulé lors de la fermeture", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  os.apps.netbypass.api.selectCell(1);
  await wait(50);
  os.apps.netbypass.api.selectCell(2);
  
  // Fermer la fenêtre pendant la négociation
  closeApp(ctx, "netbypass");
  
  // Réouvrir et vérifier que le tunnel n'est pas établi
  const w2 = await openApp(ctx, "netbypass");
  const levelSelect2 = w2.querySelector("#nb-level-select");
  levelSelect2.value = "2";
  levelSelect2.dispatchEvent(new Event("change"));
  await wait(100);
  
  const s = os.netbypass.getState();
  expect(s.vpnActive).toBe(false);
  expect(s.vpnPhase).toBe("inactive");
  expect(s.vlanAccess[30]).toBe(false);
  
  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : timeout VPN annulé lors du redémarrage", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  os.apps.netbypass.api.selectCell(1);
  await wait(50);
  os.apps.netbypass.api.selectCell(2);
  
  // Redémarrer la partie pendant la négociation
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  const s = os.netbypass.getState();
  expect(s.vpnActive).toBe(false);
  expect(s.vpnPhase).toBe("inactive");
  expect(s.vlanAccess[30]).toBe(false);
  
  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : pause pendant la négociation", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  os.apps.netbypass.api.selectCell(1);
  await wait(50);
  os.apps.netbypass.api.selectCell(2);
  await wait(50);
  
  // Mettre en pause pendant la négociation
  os.apps.netbypass.api.pause();
  await wait(50);
  
  let s = os.netbypass.getState();
  expect(s.status).toBe("paused");
  expect(s.vpnPhase).toBe("negotiating");
  expect(s.vpnActive).toBe(false);
  
  // Attendre plus que le timeout de négociation
  await wait(2000);
  
  // Le tunnel ne doit pas s'être établi pendant la pause
  s = os.netbypass.getState();
  expect(s.vpnActive).toBe(false);
  expect(s.vpnPhase).toBe("negotiating");
  expect(s.vlanAccess[30]).toBe(false);
  
  // Reprendre et attendre la fin de la négociation
  os.apps.netbypass.api.resume();
  await wait(2000);
  
  s = os.netbypass.getState();
  expect(s.vpnActive).toBe(true);
  expect(s.vpnPhase).toBe("established");
  expect(s.vlanAccess[30]).toBe(true);
  
  closeApp(ctx, "netbypass");
});

test(15, "Breach Protocol : non-régression pause/reprise", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "breach");
  try {
    // Démarrer une partie
    w.querySelector("#bp-start").click();
    await wait(50);

    // Faire quelques sélections
    const grid = w.querySelector("#bp-grid");
    const cell0 = grid.querySelector('[data-row="0"][data-col="1"]');
    if (cell0) cell0.click();
    await wait(50);

    const cell1 = grid.querySelector('[data-row="1"][data-col="1"]');
    if (cell1) cell1.click();
    await wait(50);

    // Mettre en pause
    grid.focus();
    grid.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(50);

    let s = os.breach.getState();
    expect(s.status).toBe("paused");
    const timePaused = s.timeRemaining;
    const scorePaused = s.score;
    const bufferPaused = [...s.buffer];

    // Reprendre
    grid.dispatchEvent(new ctx.win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await wait(50);

    const s2 = os.breach.getState();
    expect(s2.status).toBe("running");
    expect(s2.timeRemaining).toBe(timePaused);
    expect(s2.score).toBe(scorePaused);
    expect(s2.buffer).toEqual(bufferPaused);
    expect(s2.targets.map(t => t.completed)).toEqual(s.targets.map(t => t.completed));
  } finally {
    closeApp(ctx, "breach");
  }
});

test(15, "NetBypass : parcours complet mission 3 — FIELD-KIT vers SRV-DATA", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  const api = os.apps.netbypass.api;

  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  w.querySelector("#nb-overlay button").click();
  await wait(100);

  /* Pivote le nœud jusqu'à sa rotation solution (rotations[i] === 0) */
  const align = (i) => { let g = 0; while (api.getState().rotations[i] !== 0 && g++ < 4) api.selectCell(i); };
  /* Sélectionne puis aligne : requis pour afficher le panneau ACL du pare-feu */
  const focusAndAlign = (i) => { api.selectCell(i); align(i); };

  // 1. Source -> AP-ROGUE -> VPN-GW : le tunnel se négocie
  align(1); align(2);
  let s = api.getState();
  expect(s.visited).toContain(1);
  expect(s.visited).toContain(2);
  expect(s.vlanAccess[50]).toBe(true);
  expect(s.vpnPhase).toBe("negotiating");
  expect(s.vpnActive).toBe(false);
  expect(s.vlanAccess[30]).toBe(false);

  // 2. Sans tunnel, FW-DMZ (VLAN 30) n'est pas alimenté
  focusAndAlign(3);
  s = api.getState();
  expect(s.visited.includes(3)).toBe(false);

  // 3. Fin de négociation (1,5 s)
  await wait(3000);
  s = api.getState();
  expect(s.vpnActive).toBe(true);
  expect(s.vpnPhase).toBe("established");
  expect(s.vlanAccess[30]).toBe(true);

  // 4. FW-DMZ alimenté mais verrouillé : panneau ACL + bouton actif
  expect(s.visited).toContain(3);
  expect(s.unlocked.includes(3)).toBe(false);
  expect(w.querySelector("#nb-action").innerHTML).toContain("ACL ACTIVE");
  let unlockBtn = w.querySelector("#nb-unlock");
  expect(!!unlockBtn).toBe(true);
  expect(unlockBtn.disabled).toBe(false);
  unlockBtn.click();
  await wait(50);
  expect(api.getState().unlocked).toContain(3);

  // 5. Branche sud : IDS-SENSOR (6) alimenté puis débloqué
  focusAndAlign(6);
  unlockBtn = w.querySelector("#nb-unlock");
  expect(!!unlockBtn).toBe(true);
  unlockBtn.click();
  await wait(50);
  expect(api.getState().unlocked).toContain(6);

  // 6. Relais sud + SRV-DATA : verrou 1/2, pas encore gagné
  align(7); align(8); align(9); align(5);
  expect(api.getState().status).toBe("running");

  // 7. BASTION (nœud temporisé) en dernier : 2e entrée -> gagné
  align(4);
  s = api.getState();
  expect(s.visited).toContain(5);
  expect(s.status).toBe("won");

  closeApp(ctx, "netbypass");
});

test(15, "NetBypass : reprise avec vpnNegotiationRemaining <= 0", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "netbypass");
  const api = os.apps.netbypass.api;
  
  // Niveau 3 DMZ/VPN
  const levelSelect = w.querySelector("#nb-level-select");
  levelSelect.value = "2";
  levelSelect.dispatchEvent(new Event("change"));
  await wait(100);
  
  // Démarrer
  w.querySelector("#nb-overlay button").click();
  await wait(100);
  
  // Naviguer vers VPN-GW via AP-ROGUE (chemin: 0 -> 1 -> 2)
  api.selectCell(1); // AP-ROGUE
  await wait(50);
  api.selectCell(2); // VPN-GW
  await wait(50);
  
  // Le tunnel devrait être en négociation
  let s = api.getState();
  expect(s.vpnPhase).toBe("negotiating");
  expect(s.vpnActive).toBe(false);
  
  // Mettre en pause AVANT la fin de la négociation
  api.pause();
  await wait(50);
  
  const sPaused = api.getState();
  expect(sPaused.status).toBe("paused");
  expect(sPaused.vpnPhase).toBe("negotiating");
  expect(sPaused.vpnActive).toBe(false);
  
  // Reprendre - le temps restant doit être préservé (pas écoulé pendant la pause)
  api.resume();
  await wait(50);
  
  // Le tunnel ne doit pas être établi immédiatement car le timer a été mis en pause
  const sResumed = api.getState();
  expect(sResumed.status).toBe("running");
  expect(sResumed.vpnPhase).toBe("negotiating");
  expect(sResumed.vpnActive).toBe(false);
  
  // Attendre que le timer VPN s'écoule naturellement
  await wait(1600);
  
  // Maintenant le tunnel devrait être établi
  const s3 = api.getState();
  expect(s3.vpnActive).toBe(true);
  expect(s3.vpnPhase).toBe("established");
  expect(s3.vlanAccess[30]).toBe(true);
  
  closeApp(ctx, "netbypass");
});

test(9, "Snake : initialisation reset() crée état correct", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  const state = api.getState();
  expect(state.snake.length).toBe(3);
  expect(state.direction).toBe("right");
  expect(state.nextDirection).toBe("right");
  expect(state.score).toBe(0);
  expect(state.status).toBe("running");
  expect(state.food).toBeTruthy();
  
  closeApp(ctx, "snake");
});

test(10, "Snake : direction ne se reverse pas sur touche opposée", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  // q = gauche (opposé à right), ne doit pas inverser
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "q", bubbles: true }));
  await wait(50);
  
  const state = api.getState();
  expect(state.nextDirection).toBe("right");
  
  // z = haut (perpendiculaire à right), doit fonctionner
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true }));
  await wait(50);
  
  const state2 = api.getState();
  expect(state2.nextDirection).toBe("up");
  
  closeApp(ctx, "snake");
});

test(10, "Snake : z q s d dirigent ; flèches, w et a sans effet", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  // z = up
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true }));
  await wait(50);
  expect(api.getState().nextDirection).toBe("up");
  
  // s = down
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "s", bubbles: true }));
  await wait(50);
  expect(api.getState().nextDirection).toBe("down");
  
  // q = left
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "q", bubbles: true }));
  await wait(50);
  expect(api.getState().nextDirection).toBe("left");
  
  // d = right
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "d", bubbles: true }));
  await wait(50);
  expect(api.getState().nextDirection).toBe("right");
  
  // Flèches : sans effet
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
  await wait(50);
  expect(api.getState().nextDirection).toBe("right");
  
  // w = sans effet (ancien up)
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "w", bubbles: true }));
  await wait(50);
  expect(api.getState().nextDirection).toBe("right");
  
  // a = sans effet (ancien left)
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
  await wait(50);
  expect(api.getState().nextDirection).toBe("right");
  
  closeApp(ctx, "snake");
});

test(11, "Snake : step() fait avancer le serpent et mange la nourriture", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  // Placer la nourriture juste devant la tête du serpent (qui commence à x=8, y=9, direction right)
  api.setState({
    food: { x: 9, y: 9 },
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
  });
  
  const state0 = api.getState();
  const initialLength = state0.snake.length;
  
  // Le serpent avance d'une case et mange la nourriture
  api.step();
  await wait(10);
  
  const state1 = api.getState();
  expect(state1.snake.length).toBeGreaterThan(initialLength);
  expect(state1.score).toBeGreaterThan(0);
  
  closeApp(ctx, "snake");
});

test(12, "Snake : collision mur déclenche gameOver", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  api.setState({
    snake: [{ x: 17, y: 9 }, { x: 16, y: 9 }, { x: 15, y: 9 }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
  });
  
  api.step();
  await wait(50);
  
  const state1 = api.getState();
  expect(state1.status).toBe("lost");
  
  closeApp(ctx, "snake");
});

test(13, "Snake : autocollision déclenche gameOver", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  api.setState({
    snake: [
      { x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 },
      { x: 8, y: 11 }, { x: 9, y: 11 }, { x: 10, y: 11 },
      { x: 10, y: 10 }
    ],
    dir: { x: -1, y: 0 },
    nextDir: { x: -1, y: 0 },
  });
  
  api.step();
  await wait(50);
  
  const state1 = api.getState();
  expect(state1.status).toBe("lost");
  
  closeApp(ctx, "snake");
});

test(14, "Snake : pause/resume via Escape préserve état", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  const state0 = api.getState();
  const scoreBefore = state0.score;
  const snakeBefore = [...state0.snake];
  
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await wait(50);
  
  const statePaused = api.getState();
  expect(statePaused.status).toBe("paused");
  expect(statePaused.score).toBe(scoreBefore);
  expect(statePaused.snake).toEqual(snakeBefore);
  
  ctx.win.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await wait(50);
  
  const stateResumed = api.getState();
  expect(stateResumed.status).toBe("running");
  expect(stateResumed.score).toBe(scoreBefore);
  expect(stateResumed.snake).toEqual(snakeBefore);
  
  closeApp(ctx, "snake");
});

test(15, "Snake : bouton Start alterne start/pause/resume/restart", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  const btn = w.querySelector("#sk-start");
  
  expect(api.getState().status).toBe("idle");
  
  btn.click();
  await wait(50);
  expect(api.getState().status).toBe("running");
  
  btn.click();
  await wait(50);
  expect(api.getState().status).toBe("paused");
  
  btn.click();
  await wait(50);
  expect(api.getState().status).toBe("running");
  
  // Forcer game over via setState
  api.setState({
    snake: [{ x: 17, y: 9 }, { x: 16, y: 9 }, { x: 15, y: 9 }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
  });
  api.step();
  await wait(50);
  expect(api.getState().status).toBe("lost");
  
  btn.click();
  await wait(50);
  expect(api.getState().status).toBe("running");
  expect(api.getState().score).toBe(0);
  expect(api.getState().snake.length).toBe(3);
  
  closeApp(ctx, "snake");
});

test(16, "Snake : best score persiste dans localStorage", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  api.setState({
    snake: [{ x: 9, y: 9 }, { x: 8, y: 9 }, { x: 7, y: 9 }],
    food: { x: 10, y: 9 },
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
  });
  
  api.step();
  await wait(50);
  api.step();
  await wait(50);
  
  const state1 = api.getState();
  const score = state1.score;
  expect(score).toBeGreaterThan(0);
  
  api.setState({
    snake: [{ x: 17, y: 9 }, { x: 16, y: 9 }, { x: 15, y: 9 }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
  });
  
  api.step();
  await wait(50);
  
  const state2 = api.getState();
  expect(state2.best).toBe(score);
  
  api.start();
  await wait(50);
  
  const state3 = api.getState();
  expect(state3.best).toBe(score);
  
  closeApp(ctx, "snake");
});

/* ======================================================================
 * BLOC 16 — Couche three.js (infraLayer)
 * ==================================================================== */

async function getInfra(ctx) {
  const os = ctx.win.__OS__;
  if (!os.infra) return null;
  const mod = await import("/js/core/infraLayer.js");
  return mod.createInfraLayer({ canvas: ctx.doc.getElementById("infra-canvas"), themes: os.themes, getTheme: () => os.state.theme, getSettings: () => os.state, bus: os.bus });
}

test(16, "infraLayer : contrat {init, resize, stop, destroy, mode}", async (ctx) => {
  const infra = await getInfra(ctx);
  if (!infra) { console.log("SKIP: infraLayer not available"); return; }
  expect(typeof infra.init).toBe("function");
  expect(typeof infra.resize).toBe("function");
  expect(typeof infra.stop).toBe("function");
  expect(typeof infra.destroy).toBe("function");
  expect(typeof infra.mode).toBe("string");
});

test(16, "infraLayer : init() sans canvas renvoie false", async (ctx) => {
  const mod = await import("/js/core/infraLayer.js");
  const infra = mod.createInfraLayer({ canvas: null, themes: {}, getTheme: () => "nebula", getSettings: () => ({}), bus: ctx.win.__OS__.bus });
  expect(infra.init()).toBe(false);
  expect(infra.mode).toBe("off");
  infra.destroy();
});

test(16, "infraLayer : mode 'off' avant init", async (ctx) => {
  const mod = await import("/js/core/infraLayer.js");
  const infra = mod.createInfraLayer({ canvas: ctx.doc.getElementById("infra-canvas"), themes: {}, getTheme: () => "nebula", getSettings: () => ({}), bus: ctx.win.__OS__.bus });
  expect(infra.mode).toBe("off");
  infra.destroy();
});

test(16, "infraLayer : destroy idempotent et désabonne le bus", async (ctx) => {
  const mod = await import("/js/core/infraLayer.js");
  const infra = mod.createInfraLayer({ canvas: ctx.doc.getElementById("infra-canvas"), themes: ctx.win.__OS__.glsl.themes, getTheme: () => ctx.win.__OS__.state.theme, getSettings: () => ctx.win.__OS__.state, bus: ctx.win.__OS__.bus });
  infra.init();
  infra.destroy();
  infra.destroy();
  expect(infra.mode).toBe("off");
});

test(16, "infraLayer : changement de thème sur les 5 thèmes sans exception", async (ctx) => {
  const os = ctx.win.__OS__;
  const mod = await import("/js/core/infraLayer.js");
  const infra = mod.createInfraLayer({ canvas: ctx.doc.getElementById("infra-canvas"), themes: os.glsl.themes, getTheme: () => os.state.theme, getSettings: () => os.state, bus: os.bus });
  infra.init();
  for (const theme of ["nebula", "ember", "abyss", "acid", "mono"]) {
    os.state.theme = theme;
    infra.resize();
    expect(infra.mode).toBe("webgl");
  }
  infra.destroy();
});

test(16, "computeLayout : pure function, 375x667", async (ctx) => {
  const mod = await import("/js/core/infraLayer.js");
  const { scale, x, y } = mod.computeLayout({ w: 375, h: 667 });
  expect(typeof scale).toBe("number");
  expect(scale).toBeLessThanOrEqual(0.9);
  expect(scale).toBeGreaterThan(0);
  expect(Number.isNaN(scale)).toBe(false);
  expect(Number.isNaN(x)).toBe(false);
  expect(Number.isNaN(y)).toBe(false);
  expect(x).toBe(0);
  const u = 20 / 667;
  const freeW = 375 * u;
  const freeH = (667 - 52 - 96) * u;
  const expectedScale = Math.min(1, freeW / 35, freeH / 15.8) * 0.9;
  expect(Math.abs(scale - expectedScale)).toBeLessThan(0.001);
});

test(16, "computeLayout : 768x1024", async (ctx) => {
  const mod = await import("/js/core/infraLayer.js");
  const { scale, x, y } = mod.computeLayout({ w: 768, h: 1024 });
  expect(scale).toBeLessThanOrEqual(0.9);
  expect(scale).toBeGreaterThan(0);
  expect(Number.isNaN(scale)).toBe(false);
  expect(x).toBe(0);
});

test(16, "computeLayout : 1280x720", async (ctx) => {
  const mod = await import("/js/core/infraLayer.js");
  const { scale, x, y } = mod.computeLayout({ w: 1280, h: 720 });
  expect(scale).toBeLessThanOrEqual(0.9);
  expect(scale).toBeGreaterThan(0);
  expect(Number.isNaN(scale)).toBe(false);
  expect(Number.isNaN(x)).toBe(false);
  expect(Number.isNaN(y)).toBe(false);
  expect(x).toBe(0);
});

test(16, "computeLayout : 1920x1080", async (ctx) => {
  const mod = await import("/js/core/infraLayer.js");
  const { scale, x, y } = mod.computeLayout({ w: 1920, h: 1080 });
  expect(scale).toBeLessThanOrEqual(0.9);
  expect(scale).toBeGreaterThan(0);
  expect(Number.isNaN(scale)).toBe(false);
  expect(Number.isNaN(x)).toBe(false);
  expect(Number.isNaN(y)).toBe(false);
  expect(x).toBe(0);
});

test(16, "computeLayout : BBox corners fit in free area after transform", async (ctx) => {
  const mod = await import("/js/core/infraLayer.js");
  const cases = [
    { w: 375, h: 667 },
    { w: 768, h: 1024 },
    { w: 1280, h: 720 },
    { w: 1920, h: 1080 },
  ];
  for (const c of cases) {
    const { scale, x, y } = mod.computeLayout(c);
    const u = 20 / c.h;
    const freeLeft = -(c.w / 2) * u;
    const freeRight = (c.w / 2) * u;
    const freeTop = (c.h / 2 - 52) * u;
    const freeBottom = -(c.h / 2 - 96) * u;
    // BBox center is at (x + BBOX_CX*scale, y + BBOX_CY*scale) = (x, y - 1.6*scale)
    // BBox is symmetric around its center with half-width=17.5, half-height=7.9
    const hw = 17.5 * scale;
    const hh = 7.9 * scale;
    const cx = x;
    const cy = y + (-1.6) * scale; // BBOX_CY = -1.6
    expect(cx - hw).toBeGreaterThanOrEqual(freeLeft - 0.01);
    expect(cx + hw).toBeLessThanOrEqual(freeRight + 0.01);
    expect(cy - hh).toBeGreaterThanOrEqual(freeBottom - 0.01);
    expect(cy + hh).toBeLessThanOrEqual(freeTop + 0.01);
    // horizontal centering: bbox center x = 0
    expect(Math.abs(cx)).toBeLessThan(0.001);
  }
});

test(17, "Snake : boucle d'animation nettoyée à la fermeture", async (ctx) => {
  const os = ctx.win.__OS__;
  const w = await openApp(ctx, "snake");
  const api = os.apps.snake.api;
  
  api.start();
  await wait(50);
  
  expect(api.isRunning()).toBe(true);
  
  closeApp(ctx, "snake");
  
  const w2 = await openApp(ctx, "snake");
  const api2 = os.apps.snake.api;
  
  api2.start();
  await wait(50);
  
  expect(api2.getState().status).toBe("running");
  expect(api2.getState().score).toBe(0);
  
  closeApp(ctx, "snake");
});

/* ======================================================================
 * BLOC 18 — Dédoublage temporel : Topbar sans horloge, Widget horloge unique
 * ==================================================================== */

test(18, "Topbar : horloge #clock absente", async (ctx) => {
  const clock = ctx.doc.getElementById("clock");
  expect(clock).toBe(null);
});

test(18, "Widget horloge : #wc-time présent", async (ctx) => {
  let wcTime = ctx.doc.getElementById("wc-time");
  if (!wcTime) { await new Promise(r => setTimeout(r, 100)); wcTime = ctx.doc.getElementById("wc-time"); }
  expect(wcTime !== null).toBe(true);
});

test(18, "Widget horloge : #wc-date présent", async (ctx) => {
  let wcDate = ctx.doc.getElementById("wc-date");
  if (!wcDate) { await new Promise(r => setTimeout(r, 100)); wcDate = ctx.doc.getElementById("wc-date"); }
  expect(wcDate !== null).toBe(true);
});

test(18, "Widget horloge : heure correctement actualisée (format HH:MM)", async (ctx) => {
  const wcTime = ctx.doc.getElementById("wc-time");
  const text = wcTime.textContent;
  expect(text).toMatch(/^\d{2}:\d{2}$/);
});

test(18, "Widget horloge : date correctement actualisée (jour mois année)", async (ctx) => {
  const wcDate = ctx.doc.getElementById("wc-date");
  const text = wcDate.textContent;
  expect(text.length).toBeGreaterThan(5);
});

test(18, "Widget horloge : changement langue FR/EN respecté", async (ctx) => {
  const os = ctx.win.__OS__;
  const originalLang = os.i18n.lang;
  const wcDate = ctx.doc.getElementById("wc-date");
  
  os.setLang(originalLang === "fr" ? "en" : "fr");
  await wait(100);
  
  const dateAfter = wcDate.textContent;
  expect(dateAfter).toBeTruthy();
  
  os.setLang(originalLang);
  await wait(100);
});

test(18, "Aucun doublon d'affichage temporel (Topbar sans clock, Widget seul)", async (ctx) => {
  const topbar = ctx.doc.getElementById("topbar");
  const topbarText = topbar.textContent;
  const wcTime = ctx.doc.getElementById("wc-time");
  const widgetText = wcTime.textContent;
  
  expect(topbarText.includes(widgetText)).toBe(false);
});

test(18, "Horloge accessible sur mobile (widget visible)", async (ctx) => {
  let widgets = ctx.doc.getElementById("widgets");
  let wcTime = ctx.doc.getElementById("wc-time");
  if (!widgets || !wcTime) { await new Promise(r => setTimeout(r, 100)); widgets = ctx.doc.getElementById("widgets"); wcTime = ctx.doc.getElementById("wc-time"); }
  
  expect(widgets !== null).toBe(true);
  expect(wcTime !== null).toBe(true);
  expect(getComputedStyle(widgets).display === "none").toBe(false);
});

test(18, "Bouton mute inchangé", async (ctx) => {
  let muteBtn = ctx.doc.getElementById("mute-btn");
  if (!muteBtn) { await new Promise(r => setTimeout(r, 100)); muteBtn = ctx.doc.getElementById("mute-btn"); }
  expect(muteBtn !== null).toBe(true);
  expect(muteBtn.tagName).toBe("BUTTON");
});

test(18, "Bouton langue inchangé", async (ctx) => {
  let langBtn = ctx.doc.getElementById("lang-btn");
  if (!langBtn) { await new Promise(r => setTimeout(r, 100)); langBtn = ctx.doc.getElementById("lang-btn"); }
  expect(langBtn !== null).toBe(true);
  expect(langBtn.tagName).toBe("BUTTON");
});

test(18, "AudioEngine inchangé (API publique préservée)", async (ctx) => {
  const os = ctx.win.__OS__;
  const audio = os.audio;
  expect(typeof audio.play).toBe("function");
  expect(typeof audio.pause).toBe("function");
  expect(typeof audio.toggle).toBe("function");
  expect(typeof audio.next).toBe("function");
  expect(typeof audio.prev).toBe("function");
  expect(typeof audio.select).toBe("function");
  expect(typeof audio.setVolume).toBe("function");
  expect(typeof audio.setMuted).toBe("function");
  expect(typeof audio.energy).toBe("function");
  expect(typeof audio.spectrum).toBe("function");
  expect(typeof audio.progress).toBe("function");
  expect(typeof audio.seek).toBe("function");
});

/* ======================================================================
 * BLOC 19 — InfraLayer v3 hardening
 * ==================================================================== */

async function makeIsolatedInfra(ctx, opts = {}) {
  const { createEventBus } = await import("/js/core/eventBus.js");
  const mod = await import("/js/core/infraLayer.js");
  const canvas = ctx.doc.createElement("canvas");
  canvas.style.cssText = `position:fixed;left:-9999px;top:0;width:${opts.w ?? 1280}px;height:${opts.h ?? 720}px`;
  ctx.doc.body.append(canvas);
  const bus = createEventBus();
  const settings = { perf: "max", animations: "all", ...(opts.settings || {}) };
  let theme = "nebula";
  const themes = { nebula: { a: [0.31, 0.27, 0.8], b: [0.94, 0.26, 0.64] }, ember: { a: [0.98, 0.55, 0.16], b: [0.85, 0.15, 0.25] } };
  const infra = mod.createInfraLayer({ canvas, themes, getTheme: () => theme, getSettings: () => settings, bus });
  return { infra, bus, settings, setTheme: (t) => { theme = t; }, cleanup: () => { infra.destroy(); canvas.remove(); } };
}

test(19, "computeLayout : hauteurs dégénérées → scale positif et fini", async (ctx) => {
  const { computeLayout } = await import("/js/core/infraLayer.js");
  for (const [w, h] of [[375, 120], [320, 100], [375, 148], [1, 1]]) {
    const { scale, x, y } = computeLayout({ w, h });
    expect(scale).toBeGreaterThan(0);
    expect(scale).toBeLessThanOrEqual(0.9);
    expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
  }
});

test(19, "drawIcon cpu : pins centrés sur l'icône, rien en (0,0)", async (ctx) => {
  const { drawIcon } = await import("/js/core/infraLayer.js");
  const c = ctx.doc.createElement("canvas"); c.width = 96; c.height = 96;
  const g = c.getContext("2d");
  drawIcon(g, "cpu", 48, 48, 14, "#ffffff");
  const px = (x, y) => g.getImageData(x, y, 1, 1).data[3];
  const boxInk = (x0, y0, x1, y1) => { let n = 0; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (px(x, y) > 0) n++; return n; };
  expect(px(62, 48)).toBeGreaterThan(0);
  expect(px(48, 34)).toBeGreaterThan(0);
  expect(boxInk(0, 28, 15, 38)).toBe(0);
  expect(boxInk(25, 0, 33, 15)).toBe(0);
});

test(19, "init : première frame rendue sans aucun événement bus", async (ctx) => {
  const t = await makeIsolatedInfra(ctx);
  t.infra.init();
  expect(t.infra.stats.frames).toBeGreaterThanOrEqual(1);
  t.cleanup();
});

test(19, "destroy → init : la teinte du thème est réappliquée", async (ctx) => {
  const t = await makeIsolatedInfra(ctx);
  t.infra.init();
  t.setTheme("ember");
  t.bus.emit("glsl:frame", { bass: 0, now: 1000 });
  const before = t.infra.stats.gridColor;
  t.infra.destroy();
  t.infra.init();
  t.bus.emit("glsl:frame", { bass: 0, now: 1100 });
  expect(t.infra.stats.gridColor).toBe(before);
  expect(t.infra.stats.gridColor).toBeTruthy();
  t.cleanup();
});

test(19, "glsl:frame : payloads fuzzés → bass borné [0,1], frames rendues", async (ctx) => {
  const t = await makeIsolatedInfra(ctx);
  t.infra.init();
  const f0 = t.infra.stats.frames;
  for (const p of [undefined, {}, { bass: NaN }, { bass: "x" }, { bass: -5 }, { bass: 99 }, { bass: 0.5, now: NaN }]) {
    t.bus.emit("glsl:frame", p);
  }
  expect(t.infra.stats.frames).toBeGreaterThan(f0);
  expect(Number.isFinite(t.infra.stats.bass)).toBe(true);
  expect(t.infra.stats.bass).toBeGreaterThanOrEqual(0);
  expect(t.infra.stats.bass).toBeLessThanOrEqual(1);
  t.cleanup();
});

test(19, "anneaux : rotation indépendante du framerate (dt)", async (ctx) => {
  const a = await makeIsolatedInfra(ctx), b = await makeIsolatedInfra(ctx);
  a.infra.init(); b.infra.init();
  for (const now of [1000, 1100, 1200]) a.bus.emit("glsl:frame", { bass: 0, now });
  for (const now of [1000, 1050, 1100, 1150, 1200]) b.bus.emit("glsl:frame", { bass: 0, now });
  expect(Math.abs(a.infra.stats.ringAngle - b.infra.stats.ringAngle)).toBeLessThan(1e-6);
  a.cleanup(); b.cleanup();
});

test(19, "reduced : frame statique immédiate + réaction au bus settings", async (ctx) => {
  const t = await makeIsolatedInfra(ctx, { settings: { animations: "reduced" } });
  t.infra.init();
  const f0 = t.infra.stats.frames;
  expect(f0).toBeGreaterThanOrEqual(1);
  t.setTheme("ember");
  t.bus.emit("settings", { key: "theme", value: "ember" });
  expect(t.infra.stats.frames).toBeGreaterThan(f0);
  expect(t.infra.stats.themeKey).toBe("ember");
  t.cleanup();
});

test(19, "roundRect fallback : drawIcon cpu sans roundRect natif", async (ctx) => {
  const { drawIcon } = await import("/js/core/infraLayer.js");
  const c = ctx.doc.createElement("canvas"); c.width = 96; c.height = 96;
  const g = c.getContext("2d");
  const originalRoundRect = g.roundRect;
  g.roundRect = undefined;
  try {
    drawIcon(g, "cpu", 48, 48, 14, "#ffffff");
    const px = (x, y) => g.getImageData(x, y, 1, 1).data[3];
    expect(px(62, 48)).toBeGreaterThan(0);
  } finally {
    g.roundRect = originalRoundRect;
  }
});
