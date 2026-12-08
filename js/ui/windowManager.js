/**
 * js/ui/windowManager.js — Fenêtres : ouverture, focus, drag, min/max, fermeture.
 * Une seule instance par application (Map par id). `data-window="<app>"` posé sur chaque fenêtre.
 */
export function createWindowManager(env) {
  const { $, el, esc, t, clamp, bus, Audio, getApps } = env;
  const wins = new Map();
  let z = 100;
  let active = null;
  const host = () => $("#windows");
  const cascade = { x: 120, y: 70 };

  function bounds() {
    const d = $("#desktop");
    return { w: d ? d.clientWidth : window.innerWidth, h: d ? d.clientHeight : window.innerHeight };
  }

  function focus(id) {
    const w = wins.get(id);
    if (!w) return;
    if (active && active !== id) {
      const p = wins.get(active);
      if (p) p.el.classList.remove("active");
    }
    active = id;
    w.el.classList.add("active");
    w.el.style.zIndex = ++z;
    bus.emit("wm:active", id);
  }

  function open(appId, opts) {
    opts = opts && typeof opts === "object" ? opts : {};
    Audio.unlock();
    let w = wins.get(appId);
    if (w) {
      if (w.minimized) {
        w.minimized = false;
        w.el.classList.remove("minimized");
      }
      if (typeof w.app.applyOptions === "function") {
        try {
          w.app.applyOptions(opts);
        } catch (e) {
          console.warn("applyOptions", e);
        }
      }
      focus(appId);
      Audio.sfx("click");
      return w;
    }
    const app = getApps()[appId];
    if (!app) return null;
    const b = bounds();
    const optW = Number(opts.w);
    const optH = Number(opts.h);
    const optX = Number(opts.x);
    const optY = Number(opts.y);
    const wantW = Number.isFinite(optW) && optW > 0 ? optW : app.w || 560;
    const wantH = Number.isFinite(optH) && optH > 0 ? optH : app.h || 440;
    const ww = Math.min(wantW, b.w - 24);
    const wh = Math.min(wantH, b.h - 24);
    const x = clamp(Number.isFinite(optX) ? optX : cascade.x + (wins.size % 5) * 28, 8, Math.max(8, b.w - ww - 8));
    const y = clamp(Number.isFinite(optY) ? optY : cascade.y + (wins.size % 5) * 24, 8, Math.max(8, b.h - wh - 8));
    const win = el("div", {
      class: "window " + (appId === "snake" ? "snake-window" : ""),
      "data-window": appId,
      style: "left:" + x + "px;top:" + y + "px;width:" + ww + "px;height:" + wh + "px;z-index:" + ++z,
    });
    const tb = el(
      "div",
      { class: "titlebar" },
      '<span class="wicon" style="background:' + app.color + '">' + env.icon(app.icon) + "</span>" +
        '<span class="wtitle">' + esc(t("apps." + appId)) + " <small>· chelmooz.os</small></span>" +
        '<span class="wcontrols"><button class="min" aria-label="' + t("minimize") + '"></button><button class="max" aria-label="' + t("maximize") + '"></button><button class="close" aria-label="' + t("close") + '"></button></span>'
    );
    const body = el("div", { class: "wbody" });
    win.appendChild(tb);
    win.appendChild(body);
    const parent = host();
    if (parent) parent.appendChild(win);
    const rec = { id: appId, el: win, body, minimized: false, maximized: false, prev: null, app, destroy: null };
    wins.set(appId, rec);
    requestAnimationFrame(() => win.classList.add("shown"));
    $(".min", tb).addEventListener("click", (e) => {
      e.stopPropagation();
      minimize(appId);
    });
    $(".max", tb).addEventListener("click", (e) => {
      e.stopPropagation();
      toggleMax(appId);
    });
    $(".close", tb).addEventListener("click", (e) => {
      e.stopPropagation();
      close(appId);
    });
    win.addEventListener("pointerdown", () => focus(appId));
    drag(rec, tb);
    focus(appId);
    rec.destroy = app.render(body, rec) || null;
    if (typeof app.applyOptions === "function") {
      try {
        app.applyOptions(opts);
      } catch (e) {
        console.warn("applyOptions", e);
      }
    }
    Audio.sfx("open");
    bus.emit("wm:open", appId);
    return rec;
  }

  function drag(rec, tb) {
    let sx, sy, ox, oy, dragging = false;
    tb.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".wcontrols") || rec.maximized) return;
      dragging = true;
      sx = e.clientX;
      sy = e.clientY;
      ox = rec.el.offsetLeft;
      oy = rec.el.offsetTop;
      try {
        tb.setPointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
      e.preventDefault();
    });
    tb.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const b = bounds();
      const nx = clamp(ox + e.clientX - sx, -rec.el.offsetWidth + 80, b.w - 60);
      const ny = clamp(oy + e.clientY - sy, 0, b.h - 38);
      rec.el.style.left = nx + "px";
      rec.el.style.top = ny + "px";
    });
    const up = (e) => {
      dragging = false;
      try {
        tb.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    };
    tb.addEventListener("pointerup", up);
    tb.addEventListener("pointercancel", up);
    tb.addEventListener("dblclick", (e) => {
      if (!e.target.closest(".wcontrols")) toggleMax(rec.id);
    });
  }

  function minimize(id) {
    const w = wins.get(id);
    if (!w) return;
    w.minimized = true;
    w.el.classList.add("minimized");
    if (active === id) {
      active = null;
      w.el.classList.remove("active");
    }
    Audio.sfx("close");
    bus.emit("wm:minimize", id);
  }

  function toggleMax(id) {
    const w = wins.get(id);
    if (!w) return;
    const b = bounds();
    if (!w.maximized) {
      w.prev = { l: w.el.style.left, t: w.el.style.top, w: w.el.style.width, h: w.el.style.height };
      w.el.style.left = "0px";
      w.el.style.top = "0px";
      w.el.style.width = b.w + "px";
      w.el.style.height = b.h + "px";
      w.el.classList.add("maximized");
      w.maximized = true;
    } else {
      Object.assign(w.el.style, { left: w.prev.l, top: w.prev.t, width: w.prev.w, height: w.prev.h });
      w.el.classList.remove("maximized");
      w.maximized = false;
    }
    focus(id);
    setTimeout(() => bus.emit("wm:resize", id), 60);
  }

  function close(id) {
    const w = wins.get(id);
    if (!w) return;
    if (w.destroy) {
      try {
        w.destroy();
      } catch (e) {
        console.warn("destroy", e);
      }
    }
    w.el.classList.remove("shown");
    setTimeout(() => w.el.remove(), 180);
    wins.delete(id);
    if (active === id) {
      active = null;
      const rest = Array.from(wins.keys());
      if (rest.length) focus(rest[rest.length - 1]);
      else bus.emit("wm:active", null);
    }
    Audio.sfx("close");
    bus.emit("wm:close", id);
  }

  function closeAll() {
    Array.from(wins.keys()).forEach(close);
  }
  function isOpen(id) {
    return wins.has(id) && !wins.get(id).minimized;
  }
  function anyOpen() {
    return wins.size > 0;
  }
  function getActive() {
    return active;
  }

  function rerender() {
    wins.forEach((w, id) => {
      if (w.destroy) {
        try {
          w.destroy();
        } catch {
          /* noop */
        }
      }
      w.body.innerHTML = "";
      const title = $(".wtitle", w.el);
      if (title) title.innerHTML = esc(t("apps." + id)) + " <small>· chelmooz.os</small>";
      w.destroy = w.app.render(w.body, w) || null;
    });
  }

  window.addEventListener("resize", () => {
    const b = bounds();
    wins.forEach((w) => {
      if (w.maximized) {
        w.el.style.width = b.w + "px";
        w.el.style.height = b.h + "px";
      } else {
        w.el.style.left = clamp(w.el.offsetLeft, 0, Math.max(0, b.w - 80)) + "px";
        w.el.style.top = clamp(w.el.offsetTop, 0, Math.max(0, b.h - 38)) + "px";
      }
    });
    bus.emit("wm:resizeAll");
  });

  return { open, close, closeAll, minimize, toggleMax, focus, isOpen, anyOpen, getActive, rerender, wins, get active() { return active; } };
}
