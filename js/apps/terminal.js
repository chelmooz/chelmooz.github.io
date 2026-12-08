/**
 * js/apps/terminal.js — Terminal émulé « kash » connecté au VFS partagé.
 * Toute sortie dynamique passe par `esc` (aucune injection HTML). `cat`/`ls` opèrent sur le VFS.
 */
export function createTerminalApp(env) {
  const { $, $$, el, esc, t, getLang, S, THEMES, setSetting, GLSL, Audio, WM, VFS, REPOS } = env;

  return {
    icon: "terminal",
    color: "linear-gradient(135deg,#a3e635,#34d399)",
    w: 640,
    h: 460,
    render(body) {
      body.innerHTML =
        '<div class="terminal"><div class="term-out" id="term-out" data-terminal-output></div><div class="term-inputline"><span class="ps1">chelmooz@os:~$</span><input type="text" id="term-input" autocomplete="off" spellcheck="false" data-terminal-input aria-label="Terminal"></div><div class="term-quick" id="term-quick"></div><canvas id="matrix-canvas" style="display:none"></canvas></div>';
      const out = $("#term-out", body);
      const input = $("#term-input", body);
      const quick = $("#term-quick", body);
      let cwd = "~";
      const history = [];
      let hIdx = -1;
      let matrixRaf = null;
      let matrixTimer = null;
      const CMDS = ["help", "ls", "cd", "pwd", "cat", "clear", "whoami", "neofetch", "projects", "cv", "open", "mail", "contact", "links", "music", "breach", "netbypass", "snake", "matrix", "echo", "date", "theme", "lang", "about"];

      function print(html, cls) {
        const d = el("div", { class: "ln " + (cls || "") }, html);
        out.appendChild(d);
        out.scrollTop = out.scrollHeight;
      }
      const line = (txt, cls) => print(esc(txt), cls);

      const banner = ["  ___ _  _ ___ _    __  __  ___   ___  ____", " / __| || | __| |  |  \\/  |/ _ \\ / _ \\/ ___|", "| (__| __ | _|| |__| |\\/| | (_) | (_) \\__ \\", " \\___|_||_|___|____|_|  |_|\\___/ \\___/|___/"].join("\n");
      print('<span class="accent">' + esc(banner) + "</span>");
      line(t("welcome") + " — " + t("typeHelp"), "info");
      line("");

      const QUICK = ["help", "cv", "mail", "neofetch", "projects", "ls", "links", "music", "breach", "netbypass", "snake", "matrix"];
      quick.innerHTML = QUICK.map((c) => '<button data-c="' + c + '">' + c + "</button>").join("");
      $$("button", quick).forEach((b) =>
        b.addEventListener("click", () => {
          run(b.dataset.c);
          input.focus();
        })
      );

      function resolvePath(p) {
        if (!p) return cwd;
        if (p.startsWith("~") || p.startsWith("/")) return VFS.norm(p);
        return VFS.norm(cwd + "/" + p);
      }

      function run(raw) {
        const cmd = raw.trim();
        if (!cmd) return;
        print('<span class="prompt-line">chelmooz@os:' + esc(cwd) + '$</span> <span class="cmd">' + esc(cmd) + "</span>");
        history.push(cmd);
        hIdx = history.length;
        const parts = cmd.split(/\s+/);
        const c = parts[0].toLowerCase();
        const arg = parts.slice(1).join(" ");
        switch (c) {
          case "help":
            print('<span class="info">' + esc(t("cmdHelp")) + " :</span>");
            line("  " + CMDS.join("  "), "dim");
            break;
          case "ls": {
            const p = resolvePath(arg);
            const items = VFS.list(p);
            if (!items.length && VFS.resolve(p) == null) {
              line("ls: " + arg + ": " + t("noResults"), "err");
              break;
            }
            print(items.map((e) => (e.type === "dir" ? '<span class="info">' + esc(e.name) + "/</span>" : '<span class="cmd">' + esc(e.name) + "</span>")).join("  ") || '<span class="dim">(vide)</span>');
            break;
          }
          case "cd": {
            const p = resolvePath(arg || "~");
            const n = VFS.resolve(p);
            if (n && n.type === "dir") cwd = p;
            else line("cd: " + esc(arg) + ": dossier introuvable", "err");
            break;
          }
          case "pwd":
            line(cwd);
            break;
          case "cat": {
            const p = resolvePath(arg);
            const content = VFS.read(p);
            if (content == null) line("cat: " + esc(arg) + ": fichier introuvable", "err");
            else print(esc(content));
            break;
          }
          case "clear":
            out.innerHTML = "";
            break;
          case "whoami":
            line("chelmooz — AI Engineering · Dev Agentique · Cybersécurité", "ok");
            break;
          case "neofetch":
            print(
              '<span class="accent">chelmooz@os</span>\n<span class="dim">───────────</span>\n<span class="info">OS</span>      chelmooz.os Web-OS\n<span class="info">Kernel</span>  vanilla-es2026\n<span class="info">Shell</span>   kash\n<span class="info">CPU</span>     AMD BC-250 (tuned)\n<span class="info">Stack</span>   Python · Rust · RAG · Multi-Agents\n<span class="info">Focus</span>   Local AI · Agentic Systems\n<span class="info">Repos</span>   ' + REPOS.length + ' publics\n<span class="info">Theme</span>   ' + S.theme
            );
            break;
          case "projects":
            print(REPOS.map((r) => '<span class="info">' + esc(r.name) + '</span> <span class="dim">[' + esc(r.lang) + "]</span> ★" + r.stars + " — " + esc(r.desc)).join("\n"));
            break;
          case "cv": {
            const f = VFS.resolve("~/Documents/CV_Michel_Husson.pdf");
            const url = f && f.meta && f.meta.url ? f.meta.url : "assets/CV_Michel_Husson_nov_26.pdf";
            WM.open("profil", { tab: "cv", view: "pdf" });
            print('<span class="info">CV Michel Husson</span> → <span class="cmd">' + esc(url) + "</span>");
            line("→ profil · onglet CV (PDF)", "ok");
            break;
          }
          case "mail":
          case "contact":
            WM.open("contact");
            line("→ contact", "ok");
            break;
          case "open": {
            const map = { profil: "profil", profile: "profil", documents: "explorer", files: "explorer", explorer: "explorer", terminal: "terminal", music: "music", contact: "contact", mail: "contact", breach: "breach", netbypass: "netbypass", settings: "settings", links: "links" };
            const a = map[arg.toLowerCase()];
            if (a) {
              WM.open(a);
              line("→ " + a, "ok");
            } else line("open: app inconnue '" + esc(arg) + "' (profil, documents, terminal, music, contact, mail, breach, netbypass, settings, links)", "err");
            break;
          }
          case "links":
            WM.open("links");
            line("→ links", "ok");
            break;
          case "music": {
            const sub = (arg || "").toLowerCase();
            if (sub === "play") Audio.play();
            else if (sub === "pause") Audio.pause();
            else if (sub === "next") Audio.next();
            else WM.open("music");
            line("♪ " + Audio.track.title + " — " + (Audio.playing ? "play" : "pause"), "ok");
            break;
          }
          case "breach":
            WM.open("breach");
            line("→ breach.protocol", "ok");
            break;
          case "netbypass":
            WM.open("netbypass");
            line("→ netbypass.protocol", "ok");
            break;
          case "matrix":
            startMatrix();
            break;
          case "echo":
            line(arg);
            break;
          case "date":
            line(new Date().toLocaleString(getLang() === "fr" ? "fr-FR" : "en-US"));
            break;
          case "theme": {
            if (THEMES[arg]) {
              setSetting("theme", arg);
              GLSL.applyCssTheme();
              line("theme → " + arg, "ok");
            } else line("themes: " + Object.keys(THEMES).join(", "), "info");
            break;
          }
          case "lang": {
            if (arg === "fr" || arg === "en") {
              env.setLang(arg);
              line("lang → " + arg, "ok");
            } else line("lang: fr | en", "info");
            break;
          }
          case "about":
            line(t("bio"), "dim");
            break;
          default:
            line("kash: " + esc(c) + ": " + t("unknown") + " — 'help'", "err");
            Audio.sfx("error");
        }
        line("");
      }

      function startMatrix() {
        const cv = $("#matrix-canvas", body);
        cv.style.display = "block";
        const term = cv.parentElement;
        cv.width = term.clientWidth;
        cv.height = term.clientHeight;
        const ctx = cv.getContext("2d");
        if (!ctx) {
          cv.style.display = "none";
          return;
        }
        const cols = Math.floor(cv.width / 14);
        const drops = new Array(cols).fill(0);
        const chars = "アカサタナハマヤラワ0123456789ABCDEF".split("");
        let lastT = 0;
        function step(now) {
          matrixRaf = requestAnimationFrame(step);
          if (now - lastT < 50) return;
          lastT = now;
          ctx.fillStyle = "rgba(5,8,16,.18)";
          ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.fillStyle = "#a3e635";
          ctx.font = "14px monospace";
          for (let i = 0; i < cols; i++) {
            const ch = chars[Math.floor(Math.random() * chars.length)];
            ctx.fillText(ch, i * 14, drops[i] * 14);
            if (drops[i] * 14 > cv.height && Math.random() > 0.975) drops[i] = 0;
            drops[i]++;
          }
        }
        matrixRaf = requestAnimationFrame(step);
        matrixTimer = setTimeout(() => {
          cancelAnimationFrame(matrixRaf);
          matrixRaf = null;
          cv.style.display = "none";
        }, 4500);
      }

      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const v = input.value;
          input.value = "";
          run(v);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (hIdx > 0) {
            hIdx--;
            input.value = history[hIdx] || "";
          }
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          if (hIdx < history.length - 1) {
            hIdx++;
            input.value = history[hIdx] || "";
          } else {
            hIdx = history.length;
            input.value = "";
          }
        } else if (e.key === "Tab") {
          e.preventDefault();
          const v = input.value;
          const m = CMDS.filter((c) => c.startsWith(v));
          if (m.length === 1) input.value = m[0] + " ";
          else if (m.length > 1) print(m.join("  "), "dim");
        }
        e.stopPropagation();
      });
      body.addEventListener("pointerdown", () => input.focus());

      return function destroy() {
        if (matrixRaf) cancelAnimationFrame(matrixRaf);
        if (matrixTimer) clearTimeout(matrixTimer);
      };
    },
  };
}
