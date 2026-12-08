/**
 * js/apps/breach.js — Breach Protocol mini-jeu (Cyberpunk 2077 style).
 * Matrice hexadécimale, buffer alterné ligne/colonne, 3 séquences cibles,
 * 3 niveaux de difficulté aléatoires, score persistant, API de debug.
 */
export const breachState = {
  status: "idle", // idle, running, paused, won, lost
  difficulty: "NORMAL",
  score: 0,
  timeRemaining: 0,
  buffer: [],
  targets: [],
  completedTargets: [],
  selectedCell: null,
  lastDirection: "row",
};

export function getBreachState() {
  return { 
    ...breachState,
    targets: breachState.targets || [],
    completedTargets: breachState.completedTargets || [],
    buffer: breachState.buffer || [],
    completedTargets: breachState.completedTargets || [],
  };
}

const CODES = ["BD", "1C", "55", "E9"];
const DIFFICULTIES = {
  EASY: { matrixSize: 4, bufferSize: 6, targetCount: 2, targetLength: 2, time: 90 },
  NORMAL: { matrixSize: 5, bufferSize: 8, targetCount: 3, targetLength: 3, time: 60 },
  HARD: { matrixSize: 6, bufferSize: 10, targetCount: 3, targetLength: 4, time: 45 },
};

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateTargetSequences(difficultyConfig) {
  const { targetCount, targetLength } = difficultyConfig;
  const sequences = [];
  for (let i = 0; i < targetCount; i++) {
    const seq = [];
    for (let j = 0; j < targetLength; j++) {
      seq.push(CODES[Math.floor(Math.random() * CODES.length)]);
    }
    sequences.push(seq);
  }
  return sequences;
}

function isSequenceInBuffer(buffer, sequence) {
  if (sequence.length > buffer.length) return false;
  for (let i = 0; i <= buffer.length - sequence.length; i++) {
    let match = true;
    for (let j = 0; j < sequence.length; j++) {
      if (buffer[i + j] !== sequence[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

function findValidPath(matrix, difficultyConfig, targets, bufferSize) {
  const size = difficultyConfig.matrixSize;
  const visited = Array(size).fill(null).map(() => Array(size).fill(false));
  const path = [];
  const targetCount = targets.length;

  function dfs(row, col, depth, lastDir, buffer, completed) {
    if (depth > bufferSize) return null;
    if (completed.length === targetCount) return { path: [...path], completed: [...completed] };

    if (lastDir === "row") {
      for (let c = 0; c < difficultyConfig.matrixSize; c++) {
        if (!visited[row][c]) {
          visited[row][c] = true;
          path.push({ row, col: c, code: matrix[row][c] });
          const newBuffer = [...buffer, matrix[row][c]];
          let newCompleted = [...completed];
          for (let i = 0; i < targetCount; i++) {
            if (!newCompleted.includes(i) && isSequenceInBuffer(newBuffer, targets[i])) {
              newCompleted.push(i);
            }
          }
          const result = dfs(row, c, depth + 1, "col", newBuffer, newCompleted);
          if (result) return result;
          path.pop();
          visited[row][c] = false;
        }
      }
    } else {
      for (let r = 0; r < difficultyConfig.matrixSize; r++) {
        if (!visited[r][col]) {
          visited[r][col] = true;
          path.push({ row: r, col, code: matrix[r][col] });
          const newBuffer = [...buffer, matrix[r][col]];
          let newCompleted = [...completed];
          for (let i = 0; i < targetCount; i++) {
            if (!newCompleted.includes(i) && isSequenceInBuffer(newBuffer, targets[i])) {
              newCompleted.push(i);
            }
          }
          const result = dfs(r, col, depth + 1, "row", newBuffer, newCompleted);
          if (result) return result;
          path.pop();
          visited[r][col] = false;
        }
      }
    }
    return null;
  }

  for (let startRow = 0; startRow < difficultyConfig.matrixSize; startRow++) {
    for (let startCol = 0; startCol < difficultyConfig.matrixSize; startCol++) {
      visited[startRow][startCol] = true;
      path.push({ row: startRow, col: startCol, code: matrix[startRow][startCol] });
      const buffer = [matrix[startRow][startCol]];
      let completed = [];
      for (let i = 0; i < targetCount; i++) {
        if (isSequenceInBuffer(buffer, targets[i])) completed.push(i);
      }
      const result = dfs(startRow, startCol, 1, "col", buffer, completed);
      if (result) return result;
      visited[startRow][startCol] = false;
      path.pop();
    }
  }
  return null;
}

function generateSolvableMatrix(difficultyConfig) {
  let attempts = 0;
  const maxAttempts = 50;

  while (attempts < maxAttempts) {
    const matrix = [];
    for (let i = 0; i < difficultyConfig.matrixSize; i++) {
      const row = [];
      for (let j = 0; j < difficultyConfig.matrixSize; j++) {
        row.push(CODES[Math.floor(Math.random() * CODES.length)]);
      }
      matrix.push(row);
    }

    const targets = generateTargetSequences(difficultyConfig);
    const result = findValidPath(matrix, difficultyConfig, targets, difficultyConfig.bufferSize);
    if (result) {
      return { matrix, targets, solution: result };
    }
    attempts++;
  }
  // Fallback déterministe : toutes les cibles partagent une séquence connue,
  // que le solveur peut atteindre depuis la première ligne.
  const matrix = Array.from({ length: difficultyConfig.matrixSize }, () =>
    Array.from({ length: difficultyConfig.matrixSize }, () => CODES[0])
  );
  const sequence = Array(difficultyConfig.targetLength).fill(CODES[0]);
  const targets = Array.from({ length: difficultyConfig.targetCount }, () => [...sequence]);
  const result = findValidPath(matrix, difficultyConfig, targets, difficultyConfig.bufferSize);
  if (!result) throw new Error("Impossible de générer une matrice Breach Protocol valide.");
  return { matrix, targets, solution: result };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createBreachApp(env) {
  const { $, $$, esc, t, icon, Audio, WM, store } = env;
  let raf = null;
  let timerInterval = null;
  let startTime = 0;
  let matrix = [];
  let difficulty = null;
  let targets = [];
  let solution = null;
  let selectedPath = [];
  let buffer = [];
  let completedTargets = [];
  let selectedCell = null;
  let lastDirection = "row";
  let startTimeMs = 0;
  let timerStart = 0;
  let bodyRef = null;

  const breachApi = {
    getState: () => ({
      status: breachState.status ?? "idle",
      difficulty: breachState.difficulty ?? "NORMAL",
      score: breachState.score ?? 0,
      timeRemaining: breachState.timeRemaining ?? 0,
      buffer: [...(breachState.buffer ?? [])],
      targets: [...(breachState.targets ?? [])],
      completedTargets: [...(breachState.completedTargets ?? [])],
      selectedCell: breachState.selectedCell ?? null,
    }),
    newGame: () => startNewGame(),
    selectCell: (row, col) => handleCellClick(row, col),
    pause: () => pauseGame(),
    resume: () => resumeGame(),
  };

  function getDifficultyConfig() {
    const rand = Math.random();
    if (rand < 0.33) return "EASY";
    if (rand < 0.66) return "NORMAL";
    return "HARD";
  }

  function startNewGame() {
    difficulty = getDifficultyConfig();
    const config = DIFFICULTIES[difficulty];
    const gen = generateSolvableMatrix({ ...config, matrixSize: config.matrixSize, bufferSize: config.bufferSize, targetCount: config.targetCount, targetLength: config.targetLength, time: config.time });
    matrix = gen.matrix;
    targets = gen.targets.map((t, i) => ({ sequence: t, completed: false, index: i }));
    solution = gen.solution;
    breachState.difficulty = difficulty;
    breachState.targets = [...targets];
    breachState.buffer = [];
    breachState.completedTargets = [];
    breachState.score = 0;
    breachState.timeRemaining = DIFFICULTIES[difficulty].time;
    breachState.status = "idle";
    breachState.buffer = [];
    breachState.completedTargets = [];
    breachState.selectedCell = null;
    selectedPath = [];
    buffer = [];
    completedTargets = [];
    lastDirection = "row";
    selectedCell = null;
    startTime = 0;
    timerStart = 0;

    if (raf) cancelAnimationFrame(raf);
    if (timerInterval) clearInterval(timerInterval);
  }

  function render(body) {
    bodyRef = body;
    if (!difficulty) {
      difficulty = getDifficultyConfig();
      const config = DIFFICULTIES[difficulty];
      const gen = generateSolvableMatrix({ ...config, matrixSize: config.matrixSize, bufferSize: config.bufferSize, targetCount: config.targetCount, targetLength: config.targetLength, time: config.time });
      matrix = gen.matrix;
      targets = gen.targets.map((t, i) => ({ sequence: t, completed: false, index: i }));
      solution = gen.solution;
      breachState.difficulty = difficulty;
      breachState.targets = [...targets];
      breachState.buffer = [];
      breachState.completedTargets = [];
      breachState.score = 0;
      breachState.timeRemaining = DIFFICULTIES[difficulty].time;
      breachState.status = "idle";
      breachState.buffer = [];
      breachState.completedTargets = [];
      breachState.selectedCell = null;
      selectedPath = [];
      buffer = [];
      completedTargets = [];
      lastDirection = "row";
      selectedCell = null;
      startTime = 0;
      timerStart = 0;
      if (raf) cancelAnimationFrame(raf);
      if (timerInterval) clearInterval(timerInterval);
    }
    const config = DIFFICULTIES[difficulty];
    const renderSize = config.matrixSize;
    const renderCellSize = Math.min(70, Math.floor(360 / config.matrixSize));
    const canvasSize = renderSize * renderCellSize;

    body.innerHTML = `
      <div class="breach-app">
        <div class="breach-hud">
          <div class="breach-difficulty">
            <span class="lbl">${esc(t("breachDifficulty"))}</span>
            <span class="val diff-${difficulty.toLowerCase()}">${esc(t("breachDiff" + difficulty))}</span>
          </div>
          <div class="breach-timer">
            <span class="lbl">${esc(t("breachTime"))}</span>
            <span class="val" id="bp-timer">${breachState.timeRemaining}s</span>
          </div>
          <div class="breach-score">
            <span class="lbl">${esc(t("score"))}</span>
            <span class="val" id="bp-score">0</span>
            <span class="lbl">${esc(t("best"))}</span>
            <span class="val best" id="bp-best">${store.get("breachBest", 0)}</span>
          </div>
        </div>
        <div class="breach-targets" id="bp-targets">
          ${(breachState.targets || []).map((target, i) => `
            <div class="breach-target ${breachState.targets[i]?.completed ? "completed" : ""}" data-target="${i}">
              <span class="seq">${target.sequence?.join(" ") || ""}</span>
              <span class="status">${esc(breachState.targets[i]?.completed ? t("breachCompleted") : t("breachPending"))}</span>
            </div>
          `).join("")}
        </div>
        <div class="breach-buffer">
          <span class="lbl">${esc(t("breachBuffer"))}</span>
          <div class="buffer-display" id="bp-buffer">${buffer.map((c, i) => `<span class="buffer-cell ${i === buffer.length - 1 ? "active" : ""}">${esc(c)}</span>`).join("")}</div>
          <div class="buffer-progress">
            <div class="buffer-bar" id="bp-bar" style="width: ${buffer.length > 0 ? (buffer.length / DIFFICULTIES[difficulty].bufferSize * 100) : 0}%"></div>
          </div>
        </div>
        <div class="breach-stage">
          <canvas id="bp-canvas" width="${config.matrixSize * 70}" height="${config.matrixSize * 70}" tabindex="0"></canvas>
          <div class="breach-overlay" id="bp-overlay">
            <h3 id="bp-ov-title">${esc(t("breachProtocol"))}</h3>
            <p id="bp-ov-msg">${esc(t("breachHint"))}</p>
            <button class="btn primary" id="bp-start">${icon("play")}${esc(t("start"))}</button>
          </div>
        </div>
        <div class="breach-hint">${esc(t("breachHint"))}</div>
      </div>
    `;

    const cv = $("#bp-canvas", body);
    const ctx = cv.getContext("2d");
    const matrixSize = DIFFICULTIES[difficulty].matrixSize;
    const cellSize = Math.min(70, Math.floor(360 / matrixSize));

    drawMatrix(ctx, matrixSize);

    const cvEl = cv;
    const winEl = body.closest(".window");

    function drawMatrix(ctx, matrixSize) {
      const cs = Math.min(70, Math.floor(360 / matrixSize));
      cv.width = matrixSize * cs;
      cv.height = matrixSize * cs;
      ctx.fillStyle = "#050810";
      ctx.fillRect(0, 0, cv.width, cv.height);

      for (let r = 0; r < matrixSize; r++) {
        for (let c = 0; c < matrixSize; c++) {
          const x = c * cs;
          const y = r * cs;
          const isSelected = selectedPath.some(p => p.r === r && p.c === c);
          const isCurrent = selectedCell && selectedCell.r === r && selectedCell.c === c;
          const isValid = isValidSelection(r, c);

          ctx.fillStyle = isCurrent ? "#00ff88" : isSelected ? "#00cc66" : isValid ? "#0a1a10" : "#050810";
          ctx.fillRect(c * cs, r * cs, cs, cs);

          ctx.strokeStyle = isCurrent ? "#00ff88" : isSelected ? "#00cc66" : isValid ? "#004422" : "#0a1a10";
          ctx.lineWidth = isCurrent ? 3 : isSelected ? 2 : 1;
          ctx.strokeRect(c * cs + 0.5, r * cs + 0.5, cs - 1, cs - 1);

          ctx.fillStyle = isCurrent ? "#001a08" : "#00ff88";
          ctx.font = `bold ${Math.max(10, Math.floor(cs * 0.35))}px monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const code = matrix[r][c];
          ctx.fillText(code, c * cs + cs / 2, r * cs + cs / 2 + 2);

          if (selectedPath.some(p => p.r === r && p.c === c)) {
            const idx = selectedPath.findIndex(p => p.r === r && p.c === c);
            ctx.fillStyle = "#00ff88";
            ctx.font = `bold ${Math.max(8, Math.floor(cs * 0.2))}px monospace`;
            ctx.fillText(`${idx + 1}`, c * cs + cs - 8, r * cs + 12);
          }
        }
      }

      for (let r = 0; r < matrixSize; r++) {
        for (let c = 0; c < matrixSize; c++) {
          if (isValidSelection(r, c)) {
            ctx.strokeStyle = "#00ff8844";
            ctx.lineWidth = 2;
            ctx.strokeRect(c * cs + 2, r * cs + 2, cs - 4, cs - 4);
          }
        }
      }
    }

    function refreshGameUI() {
      const cfg = DIFFICULTIES[difficulty];
      drawMatrix(cv.getContext("2d"), cfg.matrixSize);
      const diff = $(".breach-difficulty .val", body);
      if (diff) {
        diff.className = "val diff-" + difficulty.toLowerCase();
        diff.textContent = t("breachDiff" + difficulty);
      }
      const targetBox = $("#bp-targets", body);
      if (targetBox) {
        targetBox.innerHTML = targets.map((target, i) => `
          <div class="breach-target" data-target="${i}">
            <span class="seq">${target.sequence.map(esc).join(" ")}</span>
            <span class="status">${esc(t("breachPending"))}</span>
          </div>
        `).join("");
      }
      const timer = $("#bp-timer", body);
      if (timer) timer.textContent = breachState.timeRemaining + "s";
      const scoreEl = $("#bp-score", body);
      if (scoreEl) scoreEl.textContent = "0";
      const overlay = $("#bp-overlay", body);
      if (overlay) overlay.classList.remove("hidden");
      const title = $("#bp-ov-title", body);
      if (title) title.textContent = t("breachProtocol");
      const msg = $("#bp-ov-msg", body);
      if (msg) msg.textContent = t("breachHint");
      const button = $("#bp-start", body);
      if (button) button.innerHTML = icon("play") + esc(t("start"));
    }

    function isValidSelection(r, c) {
      if (selectedPath.length === 0) return r === 0;
      const last = selectedPath[selectedPath.length - 1];
      if (lastDirection === "row") return r === selectedPath[selectedPath.length - 1].r;
      return c === selectedPath[selectedPath.length - 1].c;
    }

    function handleCellClick(r, c) {
      if (breachState.status !== "running") return;
      if (!isValidSelection(r, c)) {
        Audio.sfx("over");
        return;
      }
      if (selectedPath.some(p => p.r === r && p.c === c)) return;
      if (buffer.length >= DIFFICULTIES[difficulty].bufferSize) return;

      selectedPath.push({ r, c });
      buffer.push(matrix[r][c]);
      breachState.buffer = [...buffer];
      selectedCell = { r, c };
      lastDirection = (lastDirection === "row") ? "col" : "row";

      checkSequences();
      updateUI();
      drawMatrix(cv.getContext("2d"), DIFFICULTIES[difficulty].matrixSize);
      Audio.sfx("eat");
    }

    function checkSequences() {
      for (let i = 0; i < targets.length; i++) {
        if (!targets[i].completed && isSequenceInBuffer(buffer, targets[i].sequence)) {
          targets[i].completed = true;
          completedTargets.push(i);
          breachState.completedTargets = [...completedTargets];
          breachState.targets[i].completed = true;
          breachState.score += 100 * (targets[i].sequence.length + 1) * (difficulty === "HARD" ? 3 : difficulty === "NORMAL" ? 2 : 1);
          Audio.sfx("eat");
        }
      }
      if (completedTargets.length === targets.length) {
        winGame();
      }
    }

    function updateUI() {
      const bufferEl = $("#bp-buffer", body);
      if (bufferEl) {
        bufferEl.innerHTML = buffer.map((c, i) => `<span class="buffer-cell ${i === buffer.length - 1 ? "active" : ""}">${esc(c)}</span>`).join("");
      }
      const bar = $("#bp-bar", body);
      if (bar) {
        bar.style.width = `${(buffer.length / DIFFICULTIES[difficulty].bufferSize * 100)}%`;
      }
      const scoreEl = $("#bp-score", body);
      if (scoreEl) scoreEl.textContent = breachState.score;
      const targetEls = $$(".breach-target", body);
      targetEls.forEach((el, i) => {
        const done = !!targets[i]?.completed;
        el.classList.toggle("completed", done);
        const status = $(".status", el);
        if (status) status.textContent = t(done ? "breachCompleted" : "breachPending");
      });
    }

    function startTimer() {
      startTimeMs = Date.now();
      timerStart = Date.now();
      timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - timerStart) / 1000);
        breachState.timeRemaining = Math.max(0, DIFFICULTIES[difficulty].time - elapsed);
        const timerEl = $("#bp-timer", body);
        if (timerEl) timerEl.textContent = breachState.timeRemaining + "s";
        if (breachState.timeRemaining <= 0) {
          loseGame();
        }
      }, 1000);
    }

    function startGame() {
      breachState.status = "running";
      breachState.paused = false;
      $("#bp-overlay", body).classList.add("hidden");
      startTimer();
      try { cv.focus({ preventScroll: true }); } catch { }
    }

    function pauseGame() {
      if (breachState.status !== "running") return;
      breachState.status = "paused";
      breachState.paused = true;
      clearInterval(timerInterval);
      $("#bp-ov-title", body).textContent = t("pause");
      $("#bp-ov-msg", body).textContent = t("breachHint");
      $("#bp-start", body).innerHTML = icon("play") + esc(t("resume"));
      $("#bp-overlay", body).classList.remove("hidden");
    }

    function resumeGame() {
      if (breachState.status !== "paused") return;
      breachState.status = "running";
      breachState.paused = false;
      $("#bp-overlay", body).classList.add("hidden");
      timerStart = Date.now() - (DIFFICULTIES[difficulty].time - breachState.timeRemaining) * 1000;
      timerInterval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - timerStart) / 1000);
        breachState.timeRemaining = Math.max(0, DIFFICULTIES[difficulty].time - elapsed);
        const timerEl = $("#bp-timer", body);
        if (timerEl) timerEl.textContent = breachState.timeRemaining + "s";
        if (breachState.timeRemaining <= 0) {
          loseGame();
        }
      }, 1000);
    }

    function loseGame() {
      breachState.status = "lost";
      breachState.paused = true;
      clearInterval(timerInterval);
      breachState.paused = true;
      Audio.sfx("over");
      const best = store.get("breachBest", 0);
      if (breachState.score > best) {
        store.set("breachBest", breachState.score);
        $("#bp-best", body).textContent = breachState.score;
        $("#bp-ov-msg", body).textContent = t("newBest") + " " + breachState.score;
      } else {
        $("#bp-ov-msg", body).textContent = t("score") + " : " + breachState.score;
      }
      $("#bp-ov-title", body).textContent = t("gameover");
      $("#bp-start", body).innerHTML = icon("reset") + esc(t("restart"));
      $("#bp-overlay", body).classList.remove("hidden");
    }

    function winGame() {
      breachState.status = "won";
      breachState.paused = true;
      clearInterval(timerInterval);
      breachState.paused = true;
      Audio.sfx("eat");
      const timeBonus = breachState.timeRemaining * 10;
      breachState.score += timeBonus;
      const best = store.get("breachBest", 0);
      if (breachState.score > store.get("breachBest", 0)) {
        store.set("breachBest", breachState.score);
        $("#bp-best", body).textContent = breachState.score;
        $("#bp-ov-msg", body).textContent = t("newBest") + " " + breachState.score;
      } else {
        $("#bp-ov-msg", body).textContent = t("score") + " : " + breachState.score;
      }
      $("#bp-ov-title", body).textContent = t("breachSuccess");
      $("#bp-start", body).innerHTML = icon("reset") + esc(t("restart"));
      $("#bp-overlay", body).classList.remove("hidden");
    }

    function restartGame() {
      startNewGame();
      const size = DIFFICULTIES[difficulty].matrixSize;
      drawMatrix(cv.getContext("2d"), size);
      updateUI();
      const timerEl = $("#bp-timer", body);
      if (timerEl) timerEl.textContent = breachState.timeRemaining + "s";
      const overlay = $("#bp-overlay", body);
      const title = $("#bp-ov-title", body);
      const msg = $("#bp-ov-msg", body);
      const btn = $("#bp-start", body);
      if (title) title.textContent = t("breachProtocol");
      if (msg) msg.textContent = t("breachHint");
      if (btn) btn.innerHTML = icon("play") + esc(t("start"));
      if (overlay) overlay.classList.remove("hidden");
    }

    function onKey(e) {
      if (WM.getActive() !== "breach") return;
      const winEl = body.closest(".window");
      if (winEl && !winEl.contains(e.target)) return;
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;

      const k = e.key;
      const map = {
        ArrowUp: { dr: -1, dc: 0 }, ArrowDown: { dr: 1, dc: 0 },
        ArrowLeft: { dr: 0, dc: -1 }, ArrowRight: { dr: 0, dc: 1 },
      };
      const mv = map[k];
      if (mv && breachState.status === "running") {
        e.preventDefault();
        const r = (selectedCell ? selectedCell.r : -1) + mv.dr;
        const c = (selectedCell ? selectedCell.c : -1) + mv.dc;
        if (r >= 0 && r < DIFFICULTIES[difficulty].matrixSize && c >= 0 && c < DIFFICULTIES[difficulty].matrixSize) {
          handleCellClick(r, c);
        }
      } else if (k === " ") {
        e.preventDefault();
        if (breachState.status === "lost" || breachState.status === "won") {
          startNewGame();
        } else if (breachState.status === "running") {
          pauseGame();
        } else if (breachState.status === "paused" || breachState.status === "idle") {
          if (breachState.status === "idle") {
            startGame();
          } else {
            resumeGame();
          }
        }
      } else if (k === "r" || k === "R") {
        if (breachState.status !== "running") {
          startNewGame();
          refreshGameUI();
        }
      }
    }

    function onCanvasClick(e) {
      const rect = cv.getBoundingClientRect();
      const size = DIFFICULTIES[difficulty].matrixSize;
      const clickCellSize = Math.min(70, Math.floor(360 / DIFFICULTIES[difficulty].matrixSize));
      const x = e.clientX - cv.getBoundingClientRect().left;
      const y = e.clientY - cv.getBoundingClientRect().top;
      const c = Math.floor(x / clickCellSize);
      const r = Math.floor(y / clickCellSize);
      if (r >= 0 && r < DIFFICULTIES[difficulty].matrixSize && c >= 0 && c < DIFFICULTIES[difficulty].matrixSize) {
        handleCellClick(r, c);
      }
    }

    window.addEventListener("keydown", onKey);
    cv.addEventListener("click", onCanvasClick);

    $("#bp-start", body).addEventListener("click", () => {
      if (breachState.status === "idle") {
        startGame();
      } else if (breachState.status === "paused") {
        resumeGame();
      } else if (breachState.status === "lost" || breachState.status === "won") {
        startNewGame();
        refreshGameUI();
      }
    });

    const offActive = env.bus.on("wm:active", (id) => {
      if (id !== "breach" && breachState.status === "running") {
        pauseGame();
      }
    });

    drawMatrix(cv.getContext("2d"), DIFFICULTIES[difficulty].matrixSize);

    return function () {
      cancelAnimationFrame(raf);
      clearInterval(timerInterval);
      window.removeEventListener("keydown", onKey);
      cv.removeEventListener("click", onCanvasClick);
      env.bus.off("wm:active", offActive);
    };
  }

  return {
    icon: "breach",
    color: "linear-gradient(135deg,#00ff88,#00cc66)",
    w: 520,
    h: 580,
    applyOptions: (opts) => {},
    render,
  };
}