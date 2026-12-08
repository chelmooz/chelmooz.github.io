#!/usr/bin/env node
/**
 * tests/run-headless.mjs — Lance tests/test-runner.html dans Chromium headless (Playwright)
 * avec un petit serveur statique intégré. Code de sortie 1 si échec.
 *
 *   npm install && npx playwright install chromium   (une fois)
 *   npm test                  → TDD + Monkey
 *   npm run test:tdd          → TDD seul
 *   npm run serve             → serveur seul sur http://localhost:8000 (Ctrl+C pour quitter)
 *   node tests/run-headless.mjs --seed=123 --iterations=80 --block=3
 */
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, join, normalize } from "node:path";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".glsl": "text/plain; charset=utf-8", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? "1"]));

const server = http.createServer(async (req, res) => {
  try {
    const rawPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const path = normalize(rawPath).replace(/^(\.\.[/\\])+/, "");
    const file = join(ROOT, rawPath.endsWith("/") ? path + "index.html" : path);
    if (!file.startsWith(ROOT)) throw new Error("hors racine");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});
await new Promise((r) => server.listen(args.serve ? 8000 : 0, r));
const base = `http://localhost:${server.address().port}`;

if (args.serve) {
  console.log(`Serveur statique : ${base}/  (tests : ${base}/tests/test-runner.html)`);
  } else {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    page.on("console", msg => console.log(`[CONSOLE ${msg.type()}] ${msg.text()}`));
    page.on("pageerror", err => console.log(`[PAGEERROR] ${err.message}\n${err.stack}`));
    const qs = new URLSearchParams(Object.entries(args).filter(([k]) => ["monkey", "seed", "iterations", "block"].includes(k)));
    await page.goto(`${base}/tests/test-runner.html${qs.size ? "?" + qs : ""}`);
    await page.waitForFunction("window.__TEST_RESULT__", null, { timeout: 180000 });
    const r = await page.evaluate("window.__TEST_RESULT__");
    await browser.close();
  server.close();

  const icon = { PASS: "✅", FAIL: "❌", SKIP: "⏭️ " };
  if (r.fatal) {
    console.error("❌ Erreur fatale :", r.fatal);
    process.exit(1);
  }
  console.log("\n=== TDD ===");
  for (const t of r.tdd.results) console.log(`${icon[t.status]} [B${t.block}] ${t.name}${t.detail ? " — " + t.detail : ""}`);
  console.log(`\n=== MONKEY (seed ${r.monkey.seed ?? "n/a"}) ===`);
  for (const t of r.monkey.results) console.log(`${icon[t.status]} ${t.name}${t.detail ? " — " + t.detail : ""}`);
  if (r.monkey.errors?.length) console.log("Erreurs runtime :", r.monkey.errors);
  console.log(`\n${r.ok ? "✅ TOUT EST VERT" : "❌ ÉCHEC"} — TDD ${r.tdd.total - r.tdd.failed}/${r.tdd.total}`);
  process.exit(r.ok ? 0 : 1);
}
