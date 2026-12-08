/**
 * js/apps/netBypass.js — Mini-jeu NetBypass (puzzle réseau TSSR style Watch Dogs 2).
 * Moteur pur dans js/core/networkGraph.js, interface SVG + mini-console.
 */
import { LEVELS, createLevelState, evaluateGraph, applyPower, updateACLStates, checkWinCondition, tickTimer, checkWinCondition as checkWin, getDirection, canConnect, rotateNode as rotateNodeCore, checkBidirectionalConnection, hasIncompatiblePort, solveLevel } from "../core/networkGraph.js";
import { NODE_TYPES, ACL_STATES, GAME_STATUS, DIFFICULTIES } from "../core/networkGraph.js";

export function createNetBypassApp(env) {
  const { $, $$, esc, t, icon, Audio, WM, store, bus } = env;
  let raf = null;
  let timerInterval = null;
  let lastFrame = 0;
  let currentLevelIndex = 0;
  let gameState = null;
  let selectedNodeId = null;
  let hoveredNodeId = null;
  let logBuffer = [];
  const MAX_LOGS = 20;
  const LOG_LIFETIME = 5000;

  const netBypassApi = {
    getState: () => ({
      status: gameState?.status || 'idle',
      level: currentLevelIndex + 1,
      moves: gameState?.moves || 0,
      timeRemaining: gameState?.timer || 0,
      completedLevels: [...(store.get("netBypassProgress") || [])],
    }),
    newGame: (levelIdx) => startNewGame(levelIdx),
    selectNode: (nodeId) => handleNodeClick(nodeId),
    pause: () => pauseGame(),
    resume: () => resumeGame(),
    reset: () => resetCurrentLevel(),
  };

  function logMessage(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    const prefix = {
      info: '[INFO]',
      ok: '[OK]',
      wait: '[WAIT]',
      deny: '[DENY]',
      allow: '[ALLOW]',
      warn: '[WARN]',
      error: '[ERROR]',
      success: '[SUCCESS]',
    }[type] || '[INFO]';
    logBuffer.push({ time: timestamp, text: `${prefix} ${message}`, type });
    if (logBuffer.length > MAX_LOGS) logBuffer.shift();
    updateConsole();
  }

  function updateConsole() {
    const consoleEl = $("#nb-console", bodyRef);
    if (!consoleEl) return;
    consoleEl.innerHTML = logBuffer.map(l => `<span class="log-${l.type}">[${l.time}] ${l.text}</span>`).join("<br>");
    consoleEl.scrollTop = consoleEl.scrollHeight;
  }

  function addLog(message, type) {
    logMessage(message, type);
  }

  function getDifficultyConfig() {
    const rand = Math.random();
    if (rand < 0.33) return "EASY";
    if (rand < 0.66) return "NORMAL";
    return "HARD";
  }

  function startNewGame(levelIdx = currentLevelIndex) {
    currentLevelIndex = Math.max(0, Math.min(levelIdx, LEVELS.length - 1));
    const level = LEVELS[currentLevelIndex];
    gameState = {
      levelId: level.id,
      nodes: JSON.parse(JSON.stringify(LEVELS[currentLevelIndex].nodes)),
      gridSize: level.gridSize,
      levelConfig: LEVELS[currentLevelIndex],
      status: 'idle',
      moves: 0,
      startTime: null,
      elapsed: 0,
      timer: 0,
      selectedNode: null,
      hoveredNode: null,
      timerStart: 0,
      lastFrame: 0,
    };
    logBuffer = [];
    addLog(`[INIT] Niveau ${level.id} chargé : ${level.name.fr}`, 'info');
    if (raf) cancelAnimationFrame(raf);
    if (timerInterval) clearInterval(timerInterval);
    render();
  }

  function resetCurrentLevel() {
    if (gameState && gameState.status === 'running') {
      pauseGame();
    }
    startNewGame(currentLevelIndex);
  }

  function pauseGame() {
    if (gameState && gameState.status === 'running') {
      gameState.status = 'paused';
      if (timerInterval) clearInterval(timerInterval);
      logMessage('Partie en pause', 'wait');
      render();
    }
  }

  function resumeGame() {
    if (gameState && gameState.status === 'paused') {
      gameState.status = 'running';
      startTimer();
      logMessage('Partie reprise', 'ok');
      render();
    }
  }

  function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    gameState.timerStart = Date.now();
    timerInterval = setInterval(() => {
      if (gameState.status !== 'running') return;
      gameState.elapsed = Date.now() - gameState.timerStart;
      const level = LEVELS[currentLevelIndex];
      if (level.timeLimit) {
        const remaining = Math.max(0, Math.ceil((level.timeLimit - (Date.now() - gameState.timerStart)) / 1000));
        if (remaining <= 0) {
          loseGame('timeout');
        }
      }
      render();
    }, 100);
  }

  function loseGame(reason) {
    if (gameState.status !== 'running') return;
    gameState.status = reason === 'timeout' ? 'timeout' : 'lost';
    if (timerInterval) clearInterval(timerInterval);
    addLog(reason === 'timeout' ? 'TIMEOUT : Temps écoulé' : 'ÉCHEC : Connexion impossible', 'error');
    logMessage('Partie perdue', 'error');
    render();
  }

  function winGame() {
    if (gameState.status !== 'running') return;
    gameState.status = 'won';
    if (timerInterval) clearInterval(timerInterval);
    const timeBonus = Math.max(0, Math.floor((LEVELS[currentLevelIndex].timeLimit || 60000) - (Date.now() - gameState.timerStart)) / 1000) * 10;
    const baseScore = 1000 * (currentLevelIndex + 1);
    const totalScore = Math.floor(baseScore + timeBonus);
    const best = store.get("netBypassBest", 0);
    if (totalScore > best) {
      store.set("netBypassBest", totalScore);
    }
    const progress = store.get("netBypassProgress") || [];
    if (!progress.includes(currentLevelIndex + 1)) {
      progress.push(currentLevelIndex + 1);
      store.set("netBypassProgress", progress);
    }
    addLog(`VICTOIRE ! Score: ${totalScore}`, 'success');
    logMessage('Niveau terminé', 'success');
    // Événement bus pour niveau 3
    if (currentLevelIndex === 2) {
      bus.emit('netbypass:level3-complete', { score: totalScore });
    }
    render();
  }

  function handleNodeClick(nodeId) {
    if (!gameState || gameState.status !== 'running') return;
    const node = gameState.nodes.find(n => n.id === nodeId);
    if (!node) return;
    if (node.type === 'source' || node.type === 'target') return;

    // Rotate node
    const rotated = rotateNodeCore(gameState.nodes.find(n => n.id === nodeId));
    const idx = gameState.nodes.findIndex(n => n.id === nodeId);
    gameState.nodes[idx] = rotated;
    gameState.moves++;
    logMessage(`Rotation nœud ${nodeId} (${rotated.rotation * 90}°)`, 'info');

    // Re-evaluate graph
    const evalResult = evaluateGraph(gameState.nodes, gameState.gridSize);
    applyPower(gameState.nodes, evalResult.powered);
    updateACLStates(gameState.nodes);

    // Check win condition
    if (checkWin(gameState, LEVELS[currentLevelIndex])) {
      winGame();
      return;
    }

    // Check TTL nodes
    checkTTLNodes();

    render();
    logMessage(`Coup ${gameState.moves}`, 'info');
  }

  function checkTTLNodes() {
    for (const node of gameState.nodes) {
      if (node.ttl && node.ttl.active && node.ttl.current <= 0) {
        loseGame('timeout');
        break;
      }
    }
  }

  function updateTimer() {
    if (gameState.status !== 'running') return;
    const level = LEVELS[currentLevelIndex];
    if (level.timeLimit) {
      const elapsed = Date.now() - gameState.timerStart;
      const remaining = Math.max(0, Math.ceil((level.timeLimit - (Date.now() - gameState.timerStart)) / 1000));
      gameState.timer = remaining;
      if (remaining <= 0) {
        loseGame('timeout');
      }
    }
  }

  function gameLoop(now) {
    if (!gameState) return;
    if (gameState.status === 'running') {
      updateTimer();
      // Check TTL nodes
      for (const node of gameState.nodes) {
        if (node.ttl && node.ttl.active && node.ttl.current > 0) {
          node.ttl.current -= 16; // ~60fps
          if (node.ttl.current <= 0) {
            node.ttl.current = 0;
            node.ttl.active = false;
            loseGame('timeout');
          }
        }
      }
    }
    raf = requestAnimationFrame(gameLoop);
  }

  function render() {
    if (!gameState) {
      startNewGame(0);
      return;
    }

    const level = LEVELS[currentLevelIndex];
    const config = level;
    const size = config.gridSize;
    const cellSize = Math.min(80, Math.floor(520 / config.gridSize));
    const canvasSize = size * cellSize;

    bodyRef.innerHTML = `
      <div class="netbypass-app">
        <div class="netbypass-hud">
          <div class="netbypass-level-selector">
            <span class="lbl">${esc(t("netbypassLevel"))}</span>
            <select id="nb-level-select" class="netbypass-level-select">
              ${LEVELS.map((l, i) => `<option value="${i}" ${i === currentLevelIndex ? 'selected' : ''}>${esc(l.name.fr)}</option>`).join('')}
            </select>
          </div>
          <div class="netbypass-moves">
            <span class="lbl">${esc(t("netbypassMoves"))}</span>
            <span class="val" id="nb-moves">${gameState.moves}</span>
          </div>
          <div class="netbypass-timer">
            <span class="lbl">${esc(t("netbypassTime"))}</span>
            <span class="val" id="nb-timer">${level.timeLimit ? Math.max(0, Math.ceil((level.timeLimit - (Date.now() - (gameState.timerStart || Date.now()))) / 1000)) : '∞'}s</span>
          </div>
          <div class="netbypass-score">
            <span class="lbl">${esc(t("score"))}</span>
            <span class="val" id="nb-score">0</span>
            <span class="lbl">${esc(t("best"))}</span>
            <span class="val best" id="nb-best">${store.get("netbypassBest", 0)}</span>
          </div>
        </div>
        <div class="netbypass-targets" id="nb-targets">
          <span class="lbl">${esc(t("netbypassTargets"))}</span>
          <div class="targets-list" id="nb-targets-list"></div>
        </div>
        <div class="netbypass-stage">
          <canvas id="nb-canvas" width="${config.gridSize * 80}" height="${config.gridSize * 80}" tabindex="0"></canvas>
          <div class="netbypass-overlay" id="nb-overlay">
            <h3 id="nb-ov-title">${esc(t("netbypassProtocol"))}</h3>
            <p id="nb-ov-msg">${esc(t("netbypassHint"))}</p>
            <button class="btn primary" id="nb-start">${icon("play")}${esc(t("start"))}</button>
            <button class="btn ghost" id="nb-reset">${icon("reset")}${esc(t("reset"))}</button>
          </div>
        </div>
        <div class="netbypass-console" id="nb-console"></div>
        <div class="netbypass-hint">${esc(t("netbypassHint"))}</div>
      </div>
    `;

    const cv = $("#nb-canvas", bodyRef);
    const ctx = cv.getContext("2d");

    drawGrid(ctx, config.gridSize);

    // UI elements
    const levelSelect = $("#nb-level-select", bodyRef);
    const startBtn = $("#nb-start", bodyRef);
    const resetBtn = $("#nb-reset", bodyRef);
    const canvas = cv;

    levelSelect.addEventListener("change", (e) => {
      startNewGame(parseInt(e.target.value, 10));
    });

    $("#nb-start", bodyRef).addEventListener("click", () => {
      if (gameState.status === 'idle' || gameState.status === 'lost' || gameState.status === 'won') {
        startNewGame(currentLevelIndex);
      } else if (gameState.status === 'paused') {
        resumeGame();
      }
    });

    resetBtn.addEventListener("click", () => {
      resetCurrentLevel();
    });

    // Level selector change
    const levelSelectEl = $("#nb-level-select", bodyRef);
    if (levelSelectEl) {
      levelSelectEl.addEventListener("change", (e) => {
        startNewGame(parseInt(e.target.value, 10));
      });
    }

    // Start button
    const startBtnEl = $("#nb-start", bodyRef);
    if (startBtnEl) {
      startBtnEl.addEventListener("click", () => {
        if (gameState.status === 'idle' || gameState.status === 'lost' || gameState.status === 'won') {
          startNewGame(currentLevelIndex);
        } else if (gameState.status === 'paused') {
          resumeGame();
        }
      });
    }

    // Reset button
    const resetBtnEl = $("#nb-reset", bodyRef);
    if (resetBtnEl) {
      resetBtnEl.addEventListener("click", () => resetCurrentLevel());
    }

    // Draw grid
    drawGrid();

    // Event listeners
    canvas.addEventListener("click", onCanvasClick);
    canvas.addEventListener("mousemove", onCanvasMouseMove);

    // Keyboard
    window.addEventListener("keydown", onKeyDown);

    // Update targets list
    updateTargetsList();

    // Start game loop
    if (!raf) {
      lastFrame = performance.now();
      raf = requestAnimationFrame(gameLoop);
    }

    updateUI();

    function onCanvasClick(e) {
      if (gameState.status !== 'running') return;
      const rect = canvas.getBoundingClientRect();
      const clickCellSize = Math.min(80, Math.floor(520 / config.gridSize));
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const c = Math.floor(x / clickCellSize);
      const r = Math.floor(y / clickCellSize);
      if (r >= 0 && r < size && c >= 0 && c < size) {
        const node = gameState.nodes.find(n => n.row === r && n.col === c);
        if (node) handleNodeClick(node.id);
      }
    }

    function onCanvasMouseMove(e) {
      if (gameState.status !== 'running') return;
      const rect = canvas.getBoundingClientRect();
      const hoverCellSize = Math.min(80, Math.floor(520 / config.gridSize));
      const x = e.clientX - canvas.getBoundingClientRect().left;
      const y = e.clientY - canvas.getBoundingClientRect().top;
      const c = Math.floor(x / hoverCellSize);
      const r = Math.floor(y / hoverCellSize);
      if (r >= 0 && r < config.gridSize && c >= 0 && c < config.gridSize) {
        const node = gameState.nodes.find(n => n.row === r && n.col === c);
        if (node && node.id !== hoveredNodeId) {
          hoveredNodeId = node.id;
          render();
        } else if (!node && hoveredNodeId) {
          hoveredNodeId = null;
          render();
        }
      } else {
        if (hoveredNodeId) {
          hoveredNodeId = null;
          render();
        }
      }
    }

    function onKeyDown(e) {
      if (WM.getActive() !== "netbypass") return;
      const winEl = bodyRef.closest(".window");
      if (winEl && !winEl.contains(e.target)) return;
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;

      const k = e.key;
      const map = {
        ArrowUp: { dr: -1, dc: 0 }, ArrowDown: { dr: 1, dc: 0 },
        ArrowLeft: { dr: 0, dc: -1 }, ArrowRight: { dr: 0, dc: 1 },
      };
      const mv = map[k];
      if (mv && gameState.status === 'running') {
        e.preventDefault();
        const r = (hoveredNodeId ? gameState.nodes.find(n => n.id === hoveredNodeId)?.row : -1) + mv.dr;
        const c = (hoveredNodeId ? gameState.nodes.find(n => n.id === hoveredNodeId)?.col : -1) + mv.dc;
        if (r >= 0 && r < config.gridSize && c >= 0 && c < config.gridSize) {
          const node = gameState.nodes.find(n => n.row === r && n.col === c);
          if (node) handleNodeClick(node.id);
        }
      } else if (k === " ") {
        e.preventDefault();
        if (gameState.status === 'idle' || gameState.status === 'lost' || gameState.status === 'won') {
          startNewGame(currentLevelIndex);
        } else if (gameState.status === 'running') {
          pauseGame();
        } else if (gameState.status === 'paused') {
          resumeGame();
        }
      } else if (k === "r" || k === "R") {
        if (gameState.status !== 'running') {
          startNewGame(currentLevelIndex);
        }
      } else if (k === "Escape") {
        if (gameState.status === 'running') pauseGame();
      }
    }
  }

  function updateUI() {
    const movesEl = $("#nb-moves", bodyRef);
    if (movesEl) movesEl.textContent = gameState.moves;

    const timerEl = $("#nb-timer", bodyRef);
    if (timerEl) {
      const level = LEVELS[currentLevelIndex];
      if (level.timeLimit && gameState.status === 'running') {
        const remaining = Math.max(0, Math.ceil((level.timeLimit - (Date.now() - gameState.timerStart)) / 1000));
        timerEl.textContent = remaining + "s";
      } else if (level.timeLimit) {
        timerEl.textContent = Math.ceil(level.timeLimit / 1000) + "s";
      } else {
        timerEl.textContent = "∞";
      }
    }

    const scoreEl = $("#nb-score", bodyRef);
    if (scoreEl) scoreEl.textContent = gameState.moves * 100;

    const bestEl = $("#nb-best", bodyRef);
    if (bestEl) bestEl.textContent = store.get("netbypassBest", 0);

    // Update targets list
    const targetsList = $("#nb-targets-list", bodyRef);
    if (targetsList) {
      const targets = gameState.nodes.filter(n => n.type === 'target' || n.type === 'firewall' || n.type === 'timed');
      targetsList.innerHTML = targets.map(t => `
        <div class="netbypass-target-item ${t.powered ? 'powered' : ''} ${t.type === 'firewall' && t.acl ? t.acl.state : ''}">
          <span class="target-name">${esc(t.id)}</span>
          <span class="target-status">${t.powered ? '🟢' : '🔴'} ${t.acl ? '[' + t.acl.state + ']' : ''} ${t.ttl && t.ttl.active ? '⏱️ ' + Math.ceil(t.ttl.current / 1000) + 's' : ''}</span>
        </div>
      `).join("");
    }

    // Update overlay
    const overlay = $("#nb-overlay", bodyRef);
    if (overlay) {
      if (gameState.status === 'idle' || gameState.status === 'lost' || gameState.status === 'won') {
        overlay.classList.remove("hidden");
        const title = $("#nb-ov-title", bodyRef);
        const msg = $("#nb-ov-msg", bodyRef);
        const btn = $("#nb-start", bodyRef);
        if (title) title.textContent = gameState.status === 'won' ? "VICTOIRE" : gameState.status === 'lost' ? "ÉCHEC" : "NETBYPASS";
        if (msg) {
          if (gameState.status === 'won') msg.textContent = "Niveau terminé avec succès !";
          else if (gameState.status === 'lost') msg.textContent = "Connexion échouée. Réessayez ?";
          else msg.textContent = "Cliquez pour commencer";
        }
        if (btn) {
          btn.innerHTML = icon(gameState.status === 'idle' ? "play" : "reset") + esc(t(gameState.status === 'idle' ? "start" : "restart"));
        }
        overlay.classList.remove("hidden");
      } else {
        overlay.classList.add("hidden");
      }
    }

    // Update canvas
    drawGrid();
  }

  function drawGrid() {
    const cv = $("#nb-canvas", bodyRef);
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const size = LEVELS[currentLevelIndex].gridSize;
    const cellSize = Math.min(80, Math.floor(520 / size));
    cv.width = size * cellSize;
    cv.height = size * cellSize;
    const ctx2d = cv.getContext("2d");

    // Background grid
    ctx.fillStyle = "#050810";
    ctx.fillRect(0, 0, cv.width, cv.height);

    // Grid lines
    ctx.strokeStyle = "rgba(0, 255, 136, 0.08)";
    ctx.lineWidth = 1;
    for (let i = 1; i < size; i++) {
      ctx.beginPath(); ctx.moveTo(i * cellSize, 0); ctx.lineTo(i * cellSize, cv.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cellSize); ctx.lineTo(cv.width, i * cellSize); ctx.stroke();
    }

    // Draw connections first
    if (gameState) {
      const evalResult = evaluateGraph(gameState.nodes, LEVELS[currentLevelIndex].gridSize);
      applyPower(gameState.nodes, evalResult.powered);
      updateACLStates(gameState.nodes);

      // Draw connections
      ctx.strokeStyle = "#00ff8844";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (const node of gameState.nodes) {
        if (!node.powered) continue;
        for (const connId of node.connections || []) {
          const target = gameState.nodes.find(n => n.id === connId);
          if (target && target.powered) {
            const cs = Math.min(80, Math.floor(520 / LEVELS[currentLevelIndex].gridSize));
            ctx.beginPath();
            ctx.moveTo(node.col * cellSize + cellSize / 2, node.row * cellSize + cellSize / 2);
            ctx.lineTo(target.col * cellSize + cellSize / 2, target.row * cellSize + cellSize / 2);
            ctx.stroke();
          }
        }
      }

      // Draw nodes
      const cs = Math.min(80, Math.floor(520 / size));
      for (const node of gameState.nodes) {
        const x = node.col * cellSize;
        const y = node.row * cellSize;
        const cs = Math.min(80, Math.floor(520 / size));
        const isHovered = hoveredNodeId === node.id;
        const isSelected = selectedNodeId === node.id;
        const isPowered = node.powered;

        // Node background
        ctx.fillStyle = isHovered ? "#00331a" : node.powered ? "#001a08" : "#050810";
        ctx.fillRect(x, y, cs, cs);

        // Border
        if (node.type === 'firewall') {
          ctx.strokeStyle = node.acl && node.acl.state === 'unlocked' ? "#00ff88" : "#f87171";
        } else if (node.type === 'timed') {
          ctx.strokeStyle = "#fbbf24";
        } else if (node.type === 'source') {
          ctx.strokeStyle = "#00ff88";
        } else if (node.type === 'target') {
          ctx.strokeStyle = node.powered ? "#00ff88" : "#f87171";
        } else {
          ctx.strokeStyle = isPowered ? "#00ff8844" : "#0a1a10";
        }
        ctx.lineWidth = isHovered ? 3 : 1;
        ctx.strokeRect(x + 0.5, y + 0.5, cs - 1, cs - 1);

        // Port indicators
        ctx.fillStyle = "#00ff8888";
        for (const port of node.ports) {
          let px = x + cs / 2;
          let py = y + cs / 2;
          const inset = 4;
          if (port === 'N') { px = x + cs / 2; py = y + inset; }
          else if (port === 'S') { px = x + cs / 2; py = y + cs - inset; }
          else if (port === 'E') { px = x + cs - inset; py = y + cs / 2; }
          else if (port === 'W') { px = x + inset; py = y + cs / 2; }
          ctx.beginPath();
          ctx.arc(px, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Node symbol
        let symbol = "";
        let symColor = node.powered ? "#00ff88" : "#666";
        switch (node.type) {
          case 'source': symbol = "◉"; symColor = "#00ff88"; break;
          case 'target': symbol = "◆"; symColor = node.powered ? "#00ff88" : "#f87171"; break;
          case 'firewall': symbol = "🔒"; symColor = node.acl && node.acl.state === 'unlocked' ? "#00ff88" : "#f87171"; break;
          case 'timed': symbol = "⏱"; symColor = "#fbbf24"; break;
          case 'switch': symbol = "⬢"; symColor = node.powered ? "#00ff88" : "#666"; break;
          case 'router': symbol = "◆"; symColor = node.powered ? "#00ff88" : "#666"; break;
          default: symbol = "●";
        }
        ctx.fillStyle = symColor;
        ctx.font = `bold ${Math.max(12, Math.floor(cs * 0.4))}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(symbol, x + cs / 2, y + cs / 2 + 2);

        // Rotation indicator
        if (node.rotation > 0) {
          ctx.fillStyle = "#00ff8888";
          ctx.font = `bold ${Math.max(8, Math.floor(cs * 0.15))}px monospace`;
          ctx.fillText(`${node.rotation * 90}°`, x + cs - 12, y + 12);
        }

        // TTL badge
        if (node.ttl && node.ttl.active) {
          const remaining = Math.ceil(node.ttl.current / 1000);
          ctx.fillStyle = remaining > 5 ? "#fbbf24" : "#f87171";
          ctx.font = `bold ${Math.max(8, Math.floor(cs * 0.15))}px monospace`;
          ctx.textAlign = "right";
          ctx.fillText(`TTL: ${remaining}s`, x + cs - 4, y + cs - 4);
        }

        // Firewall state
        if (node.type === 'firewall' && node.acl) {
          ctx.fillStyle = node.acl.state === 'unlocked' ? "#00ff88" : "#f87171";
          ctx.font = `bold ${Math.max(8, Math.floor(cs * 0.15))}px monospace`;
          ctx.textAlign = "center";
          ctx.fillText(node.acl.state === 'unlocked' ? "🔓" : "🔒", x + cs / 2, y + cs - 4);
        }
      }
    }
  }

  function cleanup() {
    if (raf) cancelAnimationFrame(raf);
    if (timerInterval) clearInterval(timerInterval);
    window.removeEventListener("keydown", onKeyDown);
    if (cv) cv.removeEventListener("click", onCanvasClick);
    cv.removeEventListener("mousemove", onCanvasMouseMove);
  }

  return {
    icon: "netbypass",
    color: "linear-gradient(135deg,#06b6d4,#0891b2)",
    w: 640,
    h: 580,
    applyOptions: (opts) => {
      if (opts && opts.level !== undefined) {
        startNewGame(opts.level);
      }
    },
    render,
    getState: () => ({
      status: gameState?.status || 'idle',
      level: currentLevelIndex + 1,
      moves: gameState?.moves || 0,
      timeRemaining: gameState?.timer || 0,
      completedLevels: store.get("netBypassProgress") || [],
    }),
  };
}