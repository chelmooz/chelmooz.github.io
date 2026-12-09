/**
 * js/apps/snake.js — Jeu Snake sur <canvas>, isolation stricte du focus clavier.
 * `getSnakeState()` expose { direction, score, paused } pour le harnais Monkey.
 */
export const snakeState = { direction: "right", score: 0, paused: true };

export function getSnakeState() {
  return { direction: snakeState.direction, score: snakeState.score, paused: snakeState.paused };
}

const DIR_NAME = (d) => (d.y === -1 ? "up" : d.y === 1 ? "down" : d.x === -1 ? "left" : "right");

export function createSnakeApp(env) {
  const { $, esc, t, icon, Audio, WM, store } = env;

  const N = 18;
  const CELL = 20; // 360 / 18
  let snake, dir, nextDir, food, score;
  let best = store.get("snakeBest", 0);
  let status = "idle";
  let raf = null;
  let lastStep = 0;
  let speed = 130;
  let cv = null;
  let ctx = null;
  let winEl = null;
  let body = null;
  let offActive = null;

  function reset() {
    snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
    dir = { x: 1, y: 0 };
    nextDir = dir;
    score = 0;
    status = "idle";
    speed = 130;
    snakeState.score = 0;
    snakeState.direction = "right";
    snakeState.paused = true;
    placeFood();
    if (body) $("#sk-score", body).textContent = "0";
    syncOverlay();
    draw();
  }

  function placeFood() {
    const free = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (!snake.some((s) => s.x === x && s.y === y)) free.push({ x, y });
      }
    }
    food = free.length ? free[Math.floor(Math.random() * free.length)] : null;
  }

  function syncOverlay() {
    if (!body) return;
    const overlay = $("#sk-overlay", body);
    if (status === "running") {
      overlay.classList.add("hidden");
      return;
    }
    let title = "Snake";
    let msg = t("snakeHint");
    let button = icon("play") + esc(t("start"));
    if (status === "paused") {
      title = t("pause");
      button = icon("play") + esc(t("resume"));
    } else if (status === "lost" || status === "won") {
      title = t("gameover");
      msg = t("score") + " : " + score;
      button = icon("reset") + esc(t("restart"));
    }
    $("#sk-ov-title", body).textContent = title;
    $("#sk-ov-msg", body).textContent = msg;
    $("#sk-start", body).innerHTML = button;
    overlay.classList.remove("hidden");
  }

  function focusCanvas() {
    try { cv?.focus({ preventScroll: true }); } catch { /* noop */ }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function draw() {
    if (!ctx || !cv) return;
    ctx.fillStyle = "#0a0e1a";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = "rgba(124,108,255,.07)";
    ctx.lineWidth = 1;
    for (let i = 1; i < N; i++) {
      ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, cv.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(cv.width, i * CELL); ctx.stroke();
    }
    if (food) {
      ctx.save();
      ctx.shadowColor = "#f043a4";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#f043a4";
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    snake.forEach((s, i) => {
      const t2 = 1 - i / snake.length;
      ctx.save();
      ctx.shadowColor = "#7c6cff";
      ctx.shadowBlur = i === 0 ? 16 : 8;
      ctx.fillStyle = i === 0 ? "#a3e635" : "rgba(124,108,255," + (0.45 + t2 * 0.55) + ")";
      roundRect(ctx, s.x * CELL + CELL * 0.08, s.y * CELL + CELL * 0.08, CELL * 0.84, CELL * 0.84, CELL * 0.42);
      ctx.fill();
      ctx.restore();
    });
  }

  function step() {
    if (status === "lost" || status === "won") return;
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N) {
      endGame("lost");
      return;
    }
    const willEat = food !== null && head.x === food.x && head.y === food.y;
    const hitsSelf = snake.some((s, i) => {
      if (!willEat && i === snake.length - 1) return false;
      return s.x === head.x && s.y === head.y;
    });
    if (hitsSelf) {
      endGame("lost");
      return;
    }
    snake.unshift(head);
    if (!willEat) {
      snake.pop();
      return;
    }
    score++;
    snakeState.score = score;
    if (body) $("#sk-score", body).textContent = score;
    Audio.sfx("eat");
    placeFood();
    if (speed > 70) speed = Math.max(70, speed - 3);
    if (!food) endGame("won");
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (status !== "running") return;
    if (now - lastStep >= speed) {
      lastStep = now;
      step();
      draw();
    }
  }

  function ensureLoop() {
    if (raf === null && cv) raf = requestAnimationFrame(loop);
  }

  function endGame(result) {
    status = result;
    snakeState.paused = true;
    Audio.sfx("over");
    const isBest = score > best;
    if (isBest) {
      best = score;
      store.set("snakeBest", best);
      if (body) $("#sk-best", body).textContent = best;
    }
    syncOverlay();
    if (isBest && body) $("#sk-ov-msg", body).textContent = t("newBest") + " " + score;
  }

  function run() {
    status = "running";
    snakeState.paused = false;
    syncOverlay();
    lastStep = performance.now();
    focusCanvas();
    ensureLoop();
  }

  function startNewGame() {
    reset();
    run();
  }

  function pauseGame() {
    if (status !== "running") return;
    status = "paused";
    snakeState.paused = true;
    syncOverlay();
  }

  function resumeGame() {
    if (status === "paused") run();
  }

  function togglePlay() {
    if (status === "running") pauseGame();
    else if (status === "paused") resumeGame();
    else startNewGame();
  }

  const KEYS = {
    arrowup: { x: 0, y: -1 }, arrowdown: { x: 0, y: 1 }, arrowleft: { x: -1, y: 0 }, arrowright: { x: 1, y: 0 },
    w: { x: 0, y: -1 }, s: { x: 0, y: 1 }, a: { x: -1, y: 0 }, d: { x: 1, y: 0 }, z: { x: 0, y: -1 }, q: { x: -1, y: 0 },
  };

  function onKey(e) {
    // 1. Ignorer les modificateurs système
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // 2. Vérifier que l'événement cible la fenêtre snake (plus fiable que WM.getActive())
    const target = e.target instanceof Node ? e.target : null;
    if (winEl && target && !winEl.contains(target)) return;

    // 3. Ignorer si on est dans un champ de formulaire
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;

    // 4. Fallback WM : si dispo et pas "snake", ignorer (ne bloque pas si WM absent)
    try {
      if (WM.getActive && WM.getActive() !== "snake") return;
    } catch { /* WM pas dispo */ }

    const k = e.key;
    const nd = KEYS[k.toLowerCase()];
    if (nd) {
      e.preventDefault();
      if (nd.x !== -dir.x || nd.y !== -dir.y) {
        nextDir = nd;
        snakeState.direction = DIR_NAME(nd);
      }
    } else if (k === " " || k === "Escape") {
      // Espace/Échap : ne pas intercepter si le bouton Start a le focus (activation native)
      if (k === " " && ae?.tagName === "BUTTON" && ae.id === "sk-start") return;
      e.preventDefault();
      if (!e.repeat) togglePlay();
    }
  }

  const api = {
    getState: () => ({
      snake: snake.map((s) => ({ ...s })),
      direction: snakeState.direction,
      nextDirection: DIR_NAME(nextDir),
      score,
      best,
      status,
      food: food ? { ...food } : null,
      speed,
    }),
    isRunning: () => status === "running",
    step: () => { step(); draw(); },
    start: startNewGame,
    pause: pauseGame,
    resume: resumeGame,
    setState: (newState) => {
      if (newState.snake) snake = newState.snake.map((s) => ({ ...s }));
      if (newState.dir) {
        dir = { ...newState.dir };
        nextDir = { ...newState.dir };
      }
      if (newState.nextDir) nextDir = { ...newState.nextDir };
      if (newState.food) food = { ...newState.food };
      if (typeof newState.score === "number") score = newState.score;
      if (typeof newState.status === "string") status = newState.status;
      if (typeof newState.speed === "number") speed = newState.speed;
      snakeState.score = score;
      snakeState.direction = DIR_NAME(nextDir);
      snakeState.paused = status !== "running";
      if (body) $("#sk-score", body).textContent = score;
      syncOverlay();
      draw();
    },
  };

  function destroy() {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    window.removeEventListener("keydown", onKey);
    if (offActive) offActive();
    offActive = null;
    body = null;
    cv = null;
    ctx = null;
    winEl = null;
    status = "idle";
    snakeState.paused = true;
  }

  reset(); // état valide avant le premier render (api.getState)

  return {
    icon: "snake",
    color: "linear-gradient(135deg,#a3e635,#22d3ee)",
    w: 440,
    h: 520,
    api,
    applyOptions: reset,
    render(b) {
      destroy(); // évite doubles listeners et doubles boucles
      body = b;
      body.innerHTML =
        '<div class="snake-app"><div class="snake-hud"><div><div class="lbl">' + esc(t("score")) + '</div><div class="val" id="sk-score">0</div></div><div><div class="lbl">' + esc(t("best")) + '</div><div class="val best" id="sk-best">0</div></div></div><div class="snake-stage"><canvas id="snake-canvas" width="360" height="360" tabindex="0"></canvas><div class="snake-overlay" id="sk-overlay"><h3 id="sk-ov-title">Snake</h3><p id="sk-ov-msg">' + esc(t("snakeHint")) + '</p><button class="btn primary" id="sk-start">' + icon("play") + esc(t("start")) + "</button></div></div><div class=\"snake-hint\">" + esc(t("snakeHint")) + "</div></div>";

      cv = $("#snake-canvas", body);
      winEl = body.closest(".window");
      ctx = cv.getContext("2d");

      $("#sk-best", body).textContent = best;
      $("#sk-start", body).addEventListener("click", togglePlay);
      cv.addEventListener("pointerdown", focusCanvas);

      window.addEventListener("keydown", onKey);
      offActive = env.bus.on("wm:active", (id) => {
        if (id !== "snake") pauseGame();
      });

      reset();
      focusCanvas();
      ensureLoop();

      return destroy;
    },
  };
}