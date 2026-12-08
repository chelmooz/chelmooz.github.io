/**
 * js/ui/shell.js — Coquille du bureau : Topbar, icônes, Dock (magnification), widgets,
 * horloge, son, langue, Spotlight. Tous les déclencheurs exposent les hooks `data-*`.
 */
export function createShell(env) {
  const { $, $$, esc, icon, pad, t, bus, Audio, GLSL, WM, S, apps, DOCK_APPS, i18n, store, REPOS, repoColor } = env;

  const wnBars = [];
  let Spot = null;

  function buildTopnav() {
    const items = [
      ["terminal", "terminal", t("terminal")],
      ["explorer", "folder", t("files")],
      ["explorer", "code", t("projects")],
      ["links", "link", t("links")],
    ];
    $("#topnav").innerHTML = items
      .map((it) => '<button class="tbtn" data-app="' + it[0] + '" data-topbar-action="' + it[0] + '">' + icon(it[1]) + "<span>" + esc(it[2]) + "</span></button>")
      .join("");
    $$("#topnav .tbtn").forEach((b) => b.addEventListener("click", () => WM.open(b.dataset.app)));
  }

  function buildIcons() {
    const items = [
      {
        id: "cv",
        app: "profil",
        icon: "file",
        label: t("desktopCv"),
        desc: t("desktopCvDesc"),
        badge: t("desktopBadgePdf"),
        opts: { tab: "cv" },
        gradient: "linear-gradient(135deg,#dc2626,#ef4444)",
      },
      {
        id: "jarvis",
        app: "explorer",
        icon: "code",
        label: t("desktopJarvis"),
        desc: t("desktopJarvisDesc"),
        badge: t("desktopBadgeMd"),
        opts: { view: "projects", repo: "Projet-JARVIS" },
        gradient: "linear-gradient(135deg,#7c6cff,#a855f7)",
      },
      {
        id: "maieutik",
        app: "explorer",
        icon: "code",
        label: t("desktopMaieutik"),
        desc: t("desktopMaieutikDesc"),
        badge: t("desktopBadgeRs"),
        opts: { view: "projects", repo: "maieutik" },
        gradient: "linear-gradient(135deg,#f97316,#fb923c)",
      },
      {
        id: "start-here",
        app: "explorer",
        icon: "file",
        label: t("desktopStartHere"),
        desc: t("desktopStartHereDesc"),
        badge: t("desktopBadgeMd"),
        opts: { view: "readme" },
        gradient: "linear-gradient(135deg,#22c55e,#16a34a)",
      },
    ];
    $("#icons").innerHTML = items
      .map(
        (it) =>
          '<button class="dicon" data-desktop-icon="' +
          it.id +
          '" style="--dicon-gradient:' +
          it.gradient +
          '"><span class="glyph">' +
          icon(it.icon) +
          '<span class="badge">' +
          esc(it.badge) +
          "</span></span><span class=\"dicon-label\">" +
          esc(it.label) +
          "</span><span class=\"dicon-desc\">" +
          esc(it.desc) +
          "</span></button>"
      )
      .join("");
    $$("#icons .dicon").forEach((b) =>
      b.addEventListener("click", () => {
        const item = items.find((it) => it.id === b.dataset.desktopIcon);
        if (item) WM.open(item.app, item.opts);
      })
    );
  }

  function updateDock() {
    $$(".dock-item[data-dock-app]").forEach((b) => b.classList.toggle("open", WM.wins.has(b.dataset.dockApp)));
  }

  function buildDock() {
    const dock = $("#dock");
    dock.innerHTML =
      DOCK_APPS.map((a) => {
        const app = apps[a];
        return '<button class="dock-item" data-dock-app="' + a + '" style="background:' + app.color + '" aria-label="' + esc(t("apps." + a)) + '">' + icon(app.icon) + '<span class="dot"></span><span class="tip">' + esc(t("apps." + a)) + "</span></button>";
      }).join("") +
      '<div class="dock-sep"></div>' +
      '<button class="dock-item" id="dock-trash" style="background:linear-gradient(135deg,#6b7392,#3a4160)" aria-label="' + esc(t("trash")) + '">' + icon("trash") + '<span class="tip">' + esc(t("trash")) + "</span></button>";

    $$(".dock-item[data-dock-app]", dock).forEach((b) =>
      b.addEventListener("click", () => {
        const a = b.dataset.dockApp;
        if (WM.isOpen(a)) WM.minimize(a);
        else WM.open(a);
      })
    );
    $("#dock-trash", dock).addEventListener("click", () => {
      if (!WM.anyOpen()) {
        env.toast(t("allClosed"), "info");
        return;
      }
      env.confirmDialog(t("trashEmpty"), t("trashMsg"), () => {
        WM.closeAll();
        env.toast(t("allClosed"), "success");
      });
    });

    const items = $$(".dock-item", dock);
    dock.addEventListener("pointermove", (e) => {
      items.forEach((it) => {
        const r = it.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const d = Math.abs(e.clientX - cx);
        const max = 140;
        const f = Math.max(0, 1 - d / max);
        const scale = 1 + f * 0.55;
        const lift = f * 14;
        it.style.transform = "scale(" + scale.toFixed(3) + ") translateY(" + (-lift).toFixed(1) + "px)";
        it.style.zIndex = Math.round(f * 10);
      });
    });
    dock.addEventListener("pointerleave", () => items.forEach((it) => { it.style.transform = ""; it.style.zIndex = ""; }));
  }

  function tickClock() {
    const now = new Date();
    const loc = i18n.lang === "fr" ? "fr-FR" : "en-US";
    const time = pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
    const date = now.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" });
    const clock = $("#clock");
    if (clock) clock.innerHTML = "<b>" + time + '</b> <span class="datepart">· ' + esc(date) + "</span>";
    const wcTime = $("#wc-time");
    if (wcTime) wcTime.textContent = pad(now.getHours()) + ":" + pad(now.getMinutes());
    const wcDate = $("#wc-date");
    if (wcDate) wcDate.textContent = date;
  }

  function refreshNowPlaying() {
    const tr = Audio.track;
    const wt = $("#wn-title");
    if (!wt) return;
    wt.textContent = tr.title;
    $("#wn-artist").textContent = tr.artist;
    const hue = (Audio.index * 67) % 360;
    $("#wn-cover").style.background = "linear-gradient(135deg,hsl(" + hue + ",70%,50%),hsl(" + ((hue + 70) % 360) + ",70%,35%))";
    const playIcon = Audio.playing ? icon("pause") : icon("play");
    $("#wn-play").innerHTML = playIcon;
    $("#wn-prev").innerHTML = icon("prev");
    $("#wn-next").innerHTML = icon("next");
  }

  function updateMuteBtn() {
    const b = $("#mute-btn");
    if (!b) return;
    b.innerHTML = Audio.muted ? icon("mute") : icon("volume");
    b.classList.toggle("muted", Audio.muted);
    b.classList.toggle("on", !Audio.muted);
    b.setAttribute("aria-pressed", String(Audio.muted));
    b.setAttribute("aria-label", Audio.muted ? "Réactiver le son" : "Couper le son");
  }

  function applyI18n() {
    $$("[data-i18n]").forEach((e) => (e.textContent = t(e.dataset.i18n)));
    const spot = $("#spot-input");
    if (spot) spot.placeholder = t("spotlightPlaceholder");
  }

  function setLang(l) {
    i18n.setLang(l);
    store.set("lang", i18n.lang);
    document.documentElement.lang = i18n.lang;
    const lb = $("#lang-btn");
    if (lb) lb.textContent = i18n.lang.toUpperCase();
    applyI18n();
    WM.rerender();
    buildTopnav();
    buildIcons();
    buildDock();
    updateDock();
    refreshNowPlaying();
    tickClock();
    bus.emit("lang", i18n.lang);
  }

  function buildSpotlight() {
    const overlay = $("#spotlight");
    const input = $("#spot-input");
    const results = $("#spot-results");
    let items = [];
    let sel = 0;
    let open = false;

    function build(q) {
      q = (q || "").toLowerCase();
      const out = [];
      DOCK_APPS.forEach((a) => {
        const name = t("apps." + a);
        if (!q || name.toLowerCase().includes(q)) out.push({ kind: t("spotApps"), icon: apps[a].icon, color: apps[a].color, title: name, sub: "chelmooz.os", run: () => WM.open(a) });
      });
      REPOS.forEach((r) => {
        if (!q || (r.name + " " + r.desc).toLowerCase().includes(q)) out.push({ kind: t("spotProjects"), icon: "code", color: "linear-gradient(135deg," + repoColor(r) + ",#5b4bd6)", title: r.name, sub: r.lang + " · ★ " + r.stars, run: () => WM.open("explorer") });
      });
      [["neofetch", "terminal"], ["matrix", "terminal"], ["projects", "explorer"], ["music play", "music"], ["breach", "breach"], ["snake", "snake"], ["netbypass", "netbypass"]].forEach((c) => {
        if (!q || c[0].includes(q)) out.push({ kind: t("spotCommands"), icon: "terminal", color: "linear-gradient(135deg,#a3e635,#34d399)", title: c[0], sub: "kash", run: () => WM.open(c[1]) });
      });
      return out.slice(0, 12);
    }

    function render() {
      if (!items.length) {
        results.innerHTML = '<div class="spot-empty">' + esc(t("noResults")) + "</div>";
        return;
      }
      results.innerHTML = items
        .map((it, i) => '<div class="spot-item ' + (i === sel ? "sel" : "") + '" data-i="' + i + '"><span class="si-icon" style="background:' + it.color + '">' + icon(it.icon) + '</span><div class="si-text"><b>' + esc(it.title) + "</b><span>" + esc(it.sub) + '</span></div><span class="si-kind">' + esc(it.kind) + "</span></div>")
        .join("");
      $$(".spot-item", results).forEach((elx) => {
        elx.addEventListener("click", () => {
          const it = items[+elx.dataset.i];
          close();
          it.run();
        });
        elx.addEventListener("mousemove", () => {
          sel = +elx.dataset.i;
          $$(".spot-item", results).forEach((e, j) => e.classList.toggle("sel", j === sel));
        });
      });
    }

    function show() {
      open = true;
      overlay.classList.add("open");
      input.value = "";
      items = build("");
      sel = 0;
      render();
      setTimeout(() => input.focus(), 30);
      Audio.sfx("open");
    }
    function close() {
      open = false;
      overlay.classList.remove("open");
    }

    input.addEventListener("input", () => { items = build(input.value); sel = 0; render(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); render(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); render(); }
      else if (e.key === "Enter") { e.preventDefault(); if (items[sel]) { const it = items[sel]; close(); it.run(); } }
      else if (e.key === "Escape") close();
      e.stopPropagation();
    });
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

    return { show, close, get open() { return open; } };
  }

  function init() {
    env.setLang = setLang;
    buildTopnav();
    buildIcons();
    buildDock();
    applyI18n();
    refreshNowPlaying();
    updateMuteBtn();

    $("#wn-eq").innerHTML = new Array(16).fill("<i></i>").join("");
    $$("#wn-eq i").forEach((b) => wnBars.push(b));

    bus.on("audio:state", refreshNowPlaying);
    bus.on("lm:noop", () => {});
    bus.on("glsl:frame", () => {
      const sp = Audio.spectrum(wnBars.length);
      wnBars.forEach((b, i) => (b.style.height = 12 + sp[i] * 88 + "%"));
    });
    bus.on("audio:mute", updateMuteBtn);

    $("#wn-play").addEventListener("click", () => Audio.toggle());
    $("#wn-prev").addEventListener("click", () => Audio.prev());
    $("#wn-next").addEventListener("click", () => Audio.next());
    $("#mute-btn").addEventListener("click", () => {
      Audio.unlock();
      Audio.setMuted(!Audio.muted);
      updateMuteBtn();
    });
    $("#lang-btn").addEventListener("click", () => setLang(i18n.lang === "fr" ? "en" : "fr"));

    Spot = buildSpotlight();
    env.Spot = Spot;
    $("#spot-btn").addEventListener("click", () => Spot.show());
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        Spot.open ? Spot.close() : Spot.show();
      } else if (e.key === "Escape" && Spot.open) Spot.close();
    });

    setInterval(tickClock, 1000);
    tickClock();
    return { updateDock };
  }

  return { init, setLang, applyI18n, refreshNowPlaying, updateMuteBtn, tickClock, buildTopnav, buildIcons, buildDock, updateDock, get Spot() { return Spot; } };
}
