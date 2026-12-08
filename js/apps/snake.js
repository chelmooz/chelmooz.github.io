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
    placeFood();
    if (body) $("#sk-score", body).textContent = "0";
  }

  function placeFood() {
    do {
      food = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) };
    } while (snake.some((s) => s.x === food.x && s.y === food.y));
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
    ctx.save();
    ctx.shadowColor = "#f043a4";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#f043a4";
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.34, 0, 7);
    ctx.fill();
    ctx.restore();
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
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N) {
      gameOver();
      return;
    }
    const tail = snake[snake.length - 1];
    const willEat = head.x === food.x && head.y === food.y;
    const hitsSelf = snake.some((s, i) => {
      if (!willEat && i === snake.length - 1) return false;
      return s.x === head.x && s.y === head.y;
    });
    if (hitsSelf) {
      gameOver();
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score++;
      snakeState.score = score;
      if (body) $("#sk-score", body).textContent = score;
      Audio.sfx("eat");
      placeFood();
      if (speed > 70) speed -= 3;
    } else snake.pop();
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (status !== "running") return;
    if (now - lastStep >= speed) {
      lastStep = now;
      step();
    }
    draw();
  }

  function gameOver() {
    status = "lost";
    snakeState.paused = true;
    Audio.sfx("over");
    if (score > best) {
      best = score;
      store.set("snakeBest", best);
      if (body) $("#sk-best", body).textContent = best;
      if (body) $("#sk-ov-msg", body).textContent = t("newBest") + " " + score;
    } else if (body) $("#sk-ov-msg", body).textContent = t("score") + " : " + score;
    if (body) {
      $("#sk-ov-title", body).textContent = t("gameover");
      $("#sk-start", body).innerHTML = icon("reset") + esc(t("restart"));
      $("#sk-overlay", body).classList.remove("hidden");
    }
  }

  function startNewGame() {
    reset();
    status = "running";
    snakeState.paused = false;
    if (body) $("#sk-overlay", body).classList.add("hidden");
    lastStep = performance.now();
    try { cv?.focus({ preventScroll: true }); } catch { /* noop */ }
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function pauseGame() {
    if (status !== "running") return;
    status = "paused";
    snakeState.paused = true;
    if (body) {
      $("#sk-ov-title", body).textContent = t("pause");
      $("#sk-ov-msg", body).textContent = t("snakeHint");
      $("#sk-start", body).innerHTML = icon("play") + esc(t("resume"));
      $("#sk-overlay", body).classList.remove("hidden");
    }
  }

  function resumeGame() {
    if (status !== "paused") return;
    status = "running";
    snakeState.paused = false;
    if (body) $("#sk-overlay", body).classList.add("hidden");
    lastStep = performance.now();
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function handleStartClick() {
    if (status === "idle" || status === "lost" || status === "won") {
      startNewGame();
    } else if (status === "paused") {
      resumeGame();
    } else if (status === "running") {
      pauseGame();
    }
  }

  function onKey(e) {
    if (WM.getActive() !== "snake") return;
    const target = e.target instanceof Node ? e.target : null;
    if (winEl && target && !winEl.contains(target)) return;
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    const k = e.key;
    const map = {
      ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
      w: { x: 0, y: -1 }, s: { x: 0, y: 1 }, a: { x: -1, y: 0 }, d: { x: 1, y: 0 }, z: { x: 0, y: -1 }, q: { x: -1, y: 0 },
    };
    const nd = map[k] || map[typeof k === "string" ? k.toLowerCase() : k];
    if (nd) {
      e.preventDefault();
      if (nd.x !== -dir.x || nd.y !== -dir.y) {
        nextDir = nd;
        snakeState.direction = DIR_NAME(nd);
      }
    } else if (k === " " || k === "Escape") {
      e.preventDefault();
      if (status === "lost" || status === "won") {
        startNewGame();
      } else if (status === "running") {
        pauseGame();
      } else if (status === "paused") {
        resumeGame();
      }
    }
  }

  const api = {
    getState: () => ({
      snake: [...snake],
      direction: snakeState.direction,
      nextDirection: DIR_NAME(nextDir),
      score,
      best,
      status,
      food: { ...food },
      speed,
    }),
    isRunning: () => status === "running",
    step,
    start: startNewGame,
    pause: pauseGame,
    resume: resumeGame,
    setState: (newState) => {
      if (newState.snake) snake = newState.snake.map(s => ({ ...s }));
      if (newState.dir) dir = { ...newState.dir };
      if (newState.nextDir) nextDir = { ...newState.nextDir };
      if (newState.food) food = { ...newState.food };
      if (typeof newState.score === "number") score = newState.score;
      if (typeof newState.status === "string") status = newState.status;
      if (typeof newState.speed === "number") speed = newState.speed;
      snakeState.score = score;
      if (newState.dir) snakeState.direction = DIR_NAME(newState.dir);
      if (body) {
        $("#sk-score", body).textContent = score;
        if (status === "lost" || status === "won") {
          $("#sk-overlay", body).classList.remove("hidden");
        } else if (status === "paused") {
          $("#sk-overlay", body).classList.remove("hidden");
        } else {
          $("#sk-overlay", body).classList.add("hidden");
        }
      }
    },
  };

  function applyOptions() {
    reset();
  }

  return {
    icon: "snake",
    color: "linear-gradient(135deg,#a3e635,#22d3ee)",
    w: 440,
    h: 520,
    api,
    applyOptions,
    render(b) {
      body = b;
      body.innerHTML =
        '<div class="snake-app"><div class="snake-hud"><div><div class="lbl">' + esc(t("score")) + '</div><div class="val" id="sk-score">0</div></div><div><div class="lbl">' + esc(t("best")) + '</div><div class="val best" id="sk-best">0</div></div></div><div class="snake-stage"><canvas id="snake-canvas" width="360" height="360" tabindex="0"></canvas><div class="snake-overlay" id="sk-overlay"><h3 id="sk-ov-title">Snake</h3><p id="sk-ov-msg">' + esc(t("snakeHint")) + '</p><button class="btn primary" id="sk-start">' + icon("play") + esc(t("start")) + "</button></div></div><div class=\"snake-hint\">" + esc(t("snakeHint")) + "</div></div>";

      cv = $("#snake-canvas", body);
      winEl = body.closest(".window");
      ctx = cv.getContext("2d");

      $("#sk-best", body).textContent = best;
      $("#sk-start", body).addEventListener("click", handleStartClick);

      window.addEventListener("keydown", onKey);
      cv.focus({ preventScroll: true });
      offActive = env.bus.on("wm:active", (id) => {
        if (id !== "snake" && status === "running") {
          pauseGame();
        }
      });

      reset();
      draw();
      raf = requestAnimationFrame(loop);

      return function () {
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", onKey);
        if (offActive) offActive();
        body = null;
        cv = null;
        ctx = null;
        winEl = null;
      };
    },
  };
}