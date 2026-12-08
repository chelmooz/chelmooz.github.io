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
  return {
    icon: "snake",
    color: "linear-gradient(135deg,#a3e635,#22d3ee)",
    w: 440,
    h: 520,
    render(body) {
      body.innerHTML =
        '<div class="snake-app"><div class="snake-hud"><div><div class="lbl">' + esc(t("score")) + '</div><div class="val" id="sk-score">0</div></div><div><div class="lbl">' + esc(t("best")) + '</div><div class="val best" id="sk-best">0</div></div></div><div class="snake-stage"><canvas id="snake-canvas" width="360" height="360" tabindex="0"></canvas><div class="snake-overlay" id="sk-overlay"><h3 id="sk-ov-title">Snake</h3><p id="sk-ov-msg">' + esc(t("snakeHint")) + '</p><button class="btn primary" id="sk-start">' + icon("play") + esc(t("start")) + "</button></div></div><div class=\"snake-hint\">" + esc(t("snakeHint")) + "</div></div>";

      const cv = $("#snake-canvas", body);
      const winEl = body.closest(".window");
      const ctx = cv.getContext("2d");
      const N = 18;
      const CELL = cv.width / N;
      let snake, dir, nextDir, food, score;
      let best = store.get("snakeBest", 0);
      let running = false;
      let dead = false;
      let raf = null;
      let lastStep = 0;
      let speed = 130;

      $("#sk-best", body).textContent = best;

      function reset() {
        snake = [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }];
        dir = { x: 1, y: 0 };
        nextDir = dir;
        score = 0;
        dead = false;
        speed = 130;
        snakeState.score = 0;
        snakeState.direction = "right";
        placeFood();
        $("#sk-score", body).textContent = "0";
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
        // Check wall collision
        if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N) {
          gameOver();
          return;
        }
        // Check self-collision (allow moving into tail position since tail moves)
        const tail = snake[snake.length - 1];
        const willEat = head.x === food.x && head.y === food.y;
        const newTail = willEat ? null : snake[snake.length - 1];
        // Check self-collision, but allow moving into tail's position if tail will move
        const hitsSelf = snake.some((s, i) => {
          if (!willEat && i === snake.length - 1) return false; // tail moves away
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
          $("#sk-score", body).textContent = score;
          Audio.sfx("eat");
          placeFood();
          if (speed > 70) speed -= 3;
        } else snake.pop();
      }
      function loop(now) {
        raf = requestAnimationFrame(loop);
        if (!running || dead) return;
        if (now - lastStep >= speed) {
          lastStep = now;
          step();
        }
        draw();
      }
      function gameOver() {
        dead = true;
        running = false;
        snakeState.paused = true;
        Audio.sfx("over");
        if (score > best) {
          best = score;
          store.set("snakeBest", best);
          $("#sk-best", body).textContent = best;
          $("#sk-ov-msg", body).textContent = t("newBest") + " " + score;
        } else $("#sk-ov-msg", body).textContent = t("score") + " : " + score;
        $("#sk-ov-title", body).textContent = t("gameover");
        $("#sk-start", body).innerHTML = icon("reset") + esc(t("restart"));
        $("#sk-overlay", body).classList.remove("hidden");
      }
      function start() {
        reset();
        running = true;
        dead = false;
        snakeState.paused = false;
        $("#sk-overlay", body).classList.add("hidden");
        lastStep = performance.now();
        try { cv.focus({ preventScroll: true }); } catch { /* noop */ }
        if (!raf) raf = requestAnimationFrame(loop);
      }
      $("#sk-start", body).addEventListener("click", start);

      function onKey(e) {
        if (WM.getActive() !== "snake") return;
        if (winEl && !winEl.contains(e.target)) return;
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
        } else if (k === " ") {
          e.preventDefault();
          if (dead) start();
          else if (running) {
            running = false;
            snakeState.paused = true;
            $("#sk-ov-title", body).textContent = t("pause");
            $("#sk-ov-msg", body).textContent = t("snakeHint");
            $("#sk-start", body).innerHTML = icon("play") + esc(t("resume"));
            $("#sk-overlay", body).classList.remove("hidden");
          } else {
            running = true;
            snakeState.paused = false;
            $("#sk-overlay", body).classList.add("hidden");
          }
        }
      }
      window.addEventListener("keydown", onKey);
      const offActive = env.bus.on("wm:active", (id) => {
        if (id !== "snake" && running && !dead) {
          running = false;
          snakeState.paused = true;
          $("#sk-ov-title", body).textContent = t("pause");
          $("#sk-start", body).innerHTML = icon("play") + esc(t("resume"));
          $("#sk-ov-msg", body).textContent = t("snakeHint");
          $("#sk-overlay", body).classList.remove("hidden");
        }
      });

      reset();
      draw();
      raf = requestAnimationFrame(loop);
      return function () {
        cancelAnimationFrame(raf);
        window.removeEventListener("keydown", onKey);
        offActive();
      };
    },
  };
}
