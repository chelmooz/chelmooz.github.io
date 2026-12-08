/**
 * js/apps/netBypass.js — Mini-jeu NetBypass (puzzle réseau TSSR style Watch Dogs 2).
 * Moteur pur dans js/core/networkGraph.js, interface Canvas + HUD + console.
 * Contrats : `render(body, rec)` construit le DOM UNE fois et retourne `cleanup()` ;
 * `getNetBypassState()` expose l'état pour les tests ; `applyOptions({level})` (1-based).
 */
import {
  LEVELS, GAME_STATUS, ACL_STATES, NODE_TYPES,
  createLevelState, rotateNode, settleGraph, activateTTL, tickTimer, checkWinCondition, solveLevel,
} from "../core/networkGraph.js";

const STAGE_PX = 520;
const CELL_MAX = 80;
const MAX_LOGS = 20;
const KEY_BEST = "netbypassBest";
const KEY_PROGRESS = "netbypassProgress";
const PAUSED = "paused";

const netBypassState = { status: "idle", level: 1, moves: 0, ttlRemaining: null, score: 0, completedLevels: [] };

export function getNetBypassState() {
  return { ...netBypassState, completedLevels: [...netBypassState.completedLevels] };
}

export function createNetBypassApp(env) {
  const { $, esc, t, icon, Audio, WM, store, getLang, bus } = env;
  let api = null;

  function render(body, rec) {
    const win = body.closest(".window");
    let levelIdx = 0;
    let game = null;
    let status = GAME_STATUS.IDLE;
    let hoverId = null;
    let cursorId = null;
    let raf = 0;
    let last = 0;
    let logs = [];
    let score = 0;
    let disposed = false;

    body.innerHTML =
      '<div class="netbypass-app">' +
      '<div class="netbypass-hud">' +
      '<div class="netbypass-level-selector"><span class="lbl">' + esc(t("netbypassLevel")) + '</span><select id="nb-level-select" class="netbypass-level-select" data-netbypass-level></select></div>' +
      '<div><span class="lbl">' + esc(t("netbypassMoves")) + '</span><span class="val" id="nb-moves">0</span></div>' +
      '<div><span class="lbl">' + esc(t("netbypassTime")) + '</span><span class="val" id="nb-timer">\u221e</span></div>' +
      '<div><span class="lbl">' + esc(t("netbypassBest")) + '</span><span class="val best" id="nb-best">0</span></div>' +
      "</div>" +
      '<div class="netbypass-targets"><span class="lbl">' + esc(t("netbypassTargets")) + '</span><div class="targets-list" id="nb-targets-list"></div></div>' +
      '<div class="netbypass-stage">' +
      '<canvas id="nb-canvas" data-netbypass-canvas tabindex="0" role="img" aria-label="NetBypass"></canvas>' +
      '<div class="netbypass-overlay" id="nb-overlay">' +
      '<h3 id="nb-ov-title"></h3><p id="nb-ov-msg"></p>' +
      '<button type="button" class="btn primary" id="nb-start" data-netbypass-start></button>' +
      "</div></div>" +
      '<div class="netbypass-console" id="nb-console" aria-live="polite"></div>' +
      '<div class="netbypass-hint">' + esc(t("netbypassHint")) + "</div>" +
      "</div>";

    const cv = $("#nb-canvas", body);
    cv.style.cursor = "default";
    const ctx = cv.getContext("2d");
    const selectEl = $("#nb-level-select", body);
    const movesEl = $("#nb-moves", body);
    const timerEl = $("#nb-timer", body);
    const bestEl = $("#nb-best", body);
    const listEl = $("#nb-targets-list", body);
    const overlay = $("#nb-overlay", body);
    const ovTitle = $("#nb-ov-title", body);
    const ovMsg = $("#nb-ov-msg", body);
    const startBtn = $("#nb-start", body);
    const consoleEl = $("#nb-console", body);

    const lang = () => (getLang && getLang()) || "fr";
    const levelName = (l) => l.name[lang()] || l.name.fr;
    const cellSize = () => Math.min(CELL_MAX, Math.floor(STAGE_PX / LEVELS[levelIdx].gridSize));
    const safeGet = (k, d) => { try { return store.get(k, d); } catch { return d; } };
    const safeSet = (k, v) => { try { store.set(k, v); } catch { /* storage indisponible */ } };

    LEVELS.forEach((l, i) => {
      const o = document.createElement("option");
      o.value = String(i);
      o.textContent = i + 1 + ". " + levelName(l);
      selectEl.appendChild(o);
    });

    function ttlRemaining() {
      if (!game) return null;
      const act = game.nodes.filter((n) => n.ttl && n.ttl.active);
      if (!act.length) return null;
      return Math.ceil(Math.min(...act.map((n) => n.ttl.current)) / 1000);
    }
    function syncState() {
      const prog = safeGet(KEY_PROGRESS, []);
      netBypassState.status = status;
      netBypassState.level = levelIdx + 1;
      netBypassState.moves = game ? game.moves : 0;
      netBypassState.ttlRemaining = ttlRemaining();
      netBypassState.score = score;
      netBypassState.completedLevels = Array.isArray(prog) ? [...prog] : [];
    }

    function log(text, type) {
      logs.push({ time: new Date().toLocaleTimeString(), text, type: type || "info" });
      if (logs.length > MAX_LOGS) logs.shift();
      consoleEl.textContent = "";
      logs.forEach((l) => {
        const s = document.createElement("div");
        s.className = "log-" + l.type;
        s.textContent = "[" + l.time + "] " + l.text;
        consoleEl.appendChild(s);
      });
      consoleEl.scrollTop = consoleEl.scrollHeight;
    }

    function updateTimer() {
      const r = ttlRemaining();
      if (r != null) { timerEl.textContent = r + "s"; return; }
      const withTtl = game ? game.nodes.filter((n) => n.ttl) : [];
      timerEl.textContent = withTtl.length ? Math.ceil(Math.max(...withTtl.map((n) => n.ttl.max)) / 1000) + "s" : "\u221e";
    }
    function updateTargets() {
      listEl.textContent = "";
      game.nodes
        .filter((n) => n.type === NODE_TYPES.TARGET || n.type === NODE_TYPES.FIREWALL || n.type === NODE_TYPES.TIMED)
        .forEach((n) => {
          const row = document.createElement("div");
          row.className = "netbypass-target-item" + (n.powered ? " powered" : "") + (n.acl ? " " + n.acl.state : "");
          const name = document.createElement("span");
          name.className = "target-name";
          name.textContent = n.id;
          const st = document.createElement("span");
          st.className = "target-status";
          st.textContent = (n.powered ? "\u25cf " : "\u25cb ") + (n.acl ? "[" + n.acl.state + "]" : "");
          row.append(name, st);
          listEl.appendChild(row);
        });
    }
    function updateOverlay() {
      const idle = status === GAME_STATUS.IDLE;
      const ended = status === GAME_STATUS.WON || status === GAME_STATUS.LOST || status === GAME_STATUS.TIMEOUT;
      const paused = status === PAUSED;
      overlay.classList.toggle("hidden", !(idle || ended || paused));
      if (!(idle || ended || paused)) return;
      const lvl = LEVELS[levelIdx];
      ovTitle.textContent = status === GAME_STATUS.WON ? t("netbypassWin") : status === GAME_STATUS.TIMEOUT ? t("netbypassTimeout") : status === GAME_STATUS.LOST ? t("netbypassLose") : paused ? t("pause") : t("netbypassProtocol");
      ovMsg.textContent = status === GAME_STATUS.WON ? t("score") + " " + score : idle ? (lvl.description[lang()] || lvl.description.fr) : paused ? t("netbypassHint") : t("netbypassTimeoutMsg");
      startBtn.innerHTML = icon(ended ? "reset" : "play") + esc(t(paused ? "resume" : idle ? "start" : "restart"));
    }
    function updateHud() {
      movesEl.textContent = String(game ? game.moves : 0);
      bestEl.textContent = String(safeGet(KEY_BEST, 0));
      updateTimer();
      updateTargets();
      updateOverlay();
      syncState();
    }

    function draw() {
      if (!game) return;
      const size = game.gridSize;
      const cs = cellSize();
      ctx.fillStyle = "#050810";
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.strokeStyle = "rgba(0,255,136,0.08)";
      ctx.lineWidth = 1;
      for (let i = 1; i < size; i++) {
        ctx.beginPath(); ctx.moveTo(i * cs, 0); ctx.lineTo(i * cs, cv.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * cs); ctx.lineTo(cv.width, i * cs); ctx.stroke();
      }
      const edge = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
      let hasHoverable = false;
      game.nodes.forEach((n) => {
        const x = n.col * cs;
        const y = n.row * cs;
        const cx = x + cs / 2;
        const cy = y + cs / 2;
        const hot = n.id === hoverId || n.id === cursorId;
        const rotatable = n.type !== NODE_TYPES.SOURCE && n.type !== NODE_TYPES.TARGET;
        if (rotatable && (n.id === hoverId)) hasHoverable = true;
        ctx.fillStyle = hot ? "#00331a" : n.powered ? "#001a08" : "#070b14";
        ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
        ctx.lineCap = "round";
        ctx.lineWidth = Math.max(3, cs * 0.08);
        ctx.strokeStyle = n.powered ? "#00ff88" : "#3a4658";
        n.ports.forEach((p) => {
          const [dx, dy] = edge[p];
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * (cs / 2 - 2), cy + dy * (cs / 2 - 2)); ctx.stroke();
        });
        ctx.lineWidth = hot ? 3 : 1;
        ctx.strokeStyle =
          n.type === NODE_TYPES.FIREWALL ? (n.acl && n.acl.state === ACL_STATES.UNLOCKED ? "#00ff88" : "#f87171")
          : n.type === NODE_TYPES.TIMED ? "#fbbf24"
          : n.type === NODE_TYPES.SOURCE ? "#22d3ee"
          : n.type === NODE_TYPES.TARGET ? (n.powered ? "#00ff88" : "#f87171")
          : hot ? "#00ff88" : "#1b2a22";
        ctx.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);
        const sym = { source: "\u25c9", target: "\u25c6", firewall: "\u25a3", timed: "\u23f1", switch: "\u25cf", router: "\u25cf" }[n.type] || "\u25cf";
        ctx.fillStyle = n.type === NODE_TYPES.SOURCE ? "#22d3ee" : n.powered ? "#00ff88" : "#667085";
        ctx.font = "bold " + Math.max(12, Math.floor(cs * 0.34)) + "px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(sym, cx, cy);
        if (n.ttl && n.ttl.active) {
          const rem = Math.ceil(n.ttl.current / 1000);
          ctx.fillStyle = rem > 5 ? "#fbbf24" : "#f87171";
          ctx.font = "bold " + Math.max(9, Math.floor(cs * 0.16)) + "px monospace";
          ctx.textAlign = "right";
          ctx.fillText(rem + "s", x + cs - 5, y + cs - 8);
        }
      });
      cv.style.cursor = hasHoverable ? "pointer" : "default";
    }

    function stopLoop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function loop(now) {
      if (disposed || status !== GAME_STATUS.RUNNING) { raf = 0; return; }
      const dt = Math.min(250, now - last);
      last = now;
      const res = tickTimer({ status, nodes: game.nodes }, dt);
      if (res.timeout) { finish(GAME_STATUS.TIMEOUT); return; }
      updateTimer();
      syncState();
      draw();
      raf = requestAnimationFrame(loop);
    }
    function startLoop() {
      stopLoop();
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    function loadLevel(idx) {
      stopLoop();
      levelIdx = Math.max(0, Math.min(Number(idx) || 0, LEVELS.length - 1));
      const lvl = LEVELS[levelIdx];
      game = createLevelState(lvl);
      settleGraph(game.nodes, game.gridSize);
      status = GAME_STATUS.IDLE;
      score = 0;
      hoverId = null;
      cursorId = (game.nodes.find((n) => n.type !== NODE_TYPES.SOURCE && n.type !== NODE_TYPES.TARGET) || {}).id || null;
      const px = game.gridSize * cellSize();
      cv.width = px;
      cv.height = px;
      selectEl.value = String(levelIdx);
      logs = [];
      log("[INIT] " + (levelIdx + 1) + " \u00b7 " + levelName(lvl), "info");
      draw();
      updateHud();
    }
    function start() {
      if (status === PAUSED) { resume(); return; }
      if (status === GAME_STATUS.WON || status === GAME_STATUS.LOST || status === GAME_STATUS.TIMEOUT) loadLevel(levelIdx);
      status = GAME_STATUS.RUNNING;
      activateTTL(game.nodes);
      log(t("netbypassGo"), "ok");
      Audio.sfx("click");
      startLoop();
      draw();
      updateHud();
      cv.focus({ preventScroll: true });
    }
    function pause() {
      if (status !== GAME_STATUS.RUNNING) return;
      status = PAUSED;
      stopLoop();
      log(t("pause"), "wait");
      updateHud();
    }
    function resume() {
      if (status !== PAUSED) return;
      status = GAME_STATUS.RUNNING;
      startLoop();
      log(t("resume"), "ok");
      updateHud();
      cv.focus({ preventScroll: true });
    }
    function finish(kind) {
      stopLoop();
      status = kind;
      if (kind === GAME_STATUS.WON) {
        const optimal = solveLevel(LEVELS[levelIdx]).estimatedMoves || game.moves;
        const eff = Math.max(0, 500 - 50 * Math.max(0, game.moves - optimal));
        const ttl = ttlRemaining();
        score = 1000 * (levelIdx + 1) + eff + (ttl ? ttl * 10 : 0);
        if (score > safeGet(KEY_BEST, 0)) safeSet(KEY_BEST, score);
        const prog = safeGet(KEY_PROGRESS, []);
        const list = Array.isArray(prog) ? [...prog] : [];
        if (!list.includes(levelIdx + 1)) { list.push(levelIdx + 1); safeSet(KEY_PROGRESS, list); }
        log(t("netbypassWinMsg") + " " + score, "success");
        Audio.sfx("success");
      } else {
        log(t("netbypassTimeoutMsg"), "error");
        Audio.sfx("over");
      }
      draw();
      updateHud();
    }
    function rotateAt(id) {
      if (status !== GAME_STATUS.RUNNING) return;
      const node = game.nodes.find((n) => n.id === id);
      if (!node || node.type === NODE_TYPES.SOURCE || node.type === NODE_TYPES.TARGET) return;
      const r = rotateNode(node);
      node.rotation = r.rotation;
      node.ports = r.ports;
      game.moves++;
      settleGraph(game.nodes, game.gridSize);
      cursorId = id;
      log(node.id + " \u21bb " + node.rotation * 90 + "\u00b0", "info");
      Audio.sfx("click");
      if (checkWinCondition({ status, nodes: game.nodes }, LEVELS[levelIdx])) { finish(GAME_STATUS.WON); return; }
      draw();
      updateHud();
    }

    function nodeAtEvent(e) {
      const rect = cv.getBoundingClientRect();
      if (!rect.width || !rect.height || !game) return null;
      const cs = cellSize();
      const c = Math.floor(((e.clientX - rect.left) * (cv.width / rect.width)) / cs);
      const r = Math.floor(((e.clientY - rect.top) * (cv.height / rect.height)) / cs);
      return game.nodes.find((n) => n.row === r && n.col === c) || null;
    }
    function onCanvasClick(e) {
      const n = nodeAtEvent(e);
      if (n) rotateAt(n.id);
    }
    function onMove(e) {
      const n = nodeAtEvent(e);
      const id = n ? n.id : null;
      if (id !== hoverId) { hoverId = id; draw(); }
    }
    function onLeave() { if (hoverId) { hoverId = null; draw(); } }
    function onKey(e) {
      if (WM.getActive() !== "netbypass") return;
      if (win && !win.contains(e.target)) return;
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
      const k = e.key;
      const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      if (mv && status === GAME_STATUS.RUNNING) {
        e.preventDefault();
        const cur = game.nodes.find((n) => n.id === cursorId) || game.nodes[0];
        const nxt = game.nodes.find((n) => n.row === cur.row + mv[0] && n.col === cur.col + mv[1]);
        if (nxt) { cursorId = nxt.id; draw(); }
      } else if (k === "Enter" && status === GAME_STATUS.RUNNING) {
        e.preventDefault();
        rotateAt(cursorId);
      } else if (k === " ") {
        e.preventDefault();
        if (status === GAME_STATUS.RUNNING) pause();
        else start();
      } else if (k === "r" || k === "R") {
        if (status !== GAME_STATUS.RUNNING) { loadLevel(levelIdx); start(); }
      } else if (k === "Escape") {
        pause();
      }
    }

    cv.addEventListener("click", onCanvasClick);
    cv.addEventListener("mousemove", onMove);
    cv.addEventListener("mouseleave", onLeave);
    startBtn.addEventListener("click", start);
    selectEl.addEventListener("change", () => loadLevel(selectEl.value));
    window.addEventListener("keydown", onKey);
    const offActive = bus.on("wm:active", (id) => {
      if (id !== "netbypass" && status === GAME_STATUS.RUNNING) pause();
    });

    api = { loadLevel };
    loadLevel(0);

    return function cleanup() {
      disposed = true;
      stopLoop();
      window.removeEventListener("keydown", onKey);
      cv.removeEventListener("click", onCanvasClick);
      cv.removeEventListener("mousemove", onMove);
      cv.removeEventListener("mouseleave", onLeave);
      if (typeof offActive === "function") offActive();
      api = null;
      netBypassState.status = "idle";
    };
  }

  return {
    icon: "netbypass",
    color: "linear-gradient(135deg,#06b6d4,#0891b2)",
    w: 640,
    h: 640,
    applyOptions: (opts) => {
      if (opts && opts.level !== undefined && api) api.loadLevel((Number(opts.level) || 1) - 1);
    },
    render,
  };
}