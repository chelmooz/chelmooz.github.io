/**
 * js/apps/settings.js — Réglages : thème GLSL, perf, lueur/vitesse/turbulence, langue, animations, son.
 */
export function createSettingsApp(env) {
  const { $, $$, esc, t, icon, toast, getLang, S, THEMES, rgbStr, setSetting, saveSettings, DEFAULTS, applyHtmlFlags, GLSL, Audio } = env;
  return {
    icon: "settings",
    color: "linear-gradient(135deg,#22d3ee,#5b4bd6)",
    w: 520,
    h: 600,
    render(body) {
      function render() {
        const themeSw = Object.keys(THEMES)
          .map((k) => {
            const th = THEMES[k];
            return '<div class="theme-sw ' + (S.theme === k ? "active" : "") + '" data-th="' + k + '" style="background:linear-gradient(135deg,' + rgbStr(th.a) + "," + rgbStr(th.b) + ')"><span>' + esc(t("themeNames." + k)) + "</span></div>";
          })
          .join("");
        body.innerHTML =
          '<div class="settings">' +
          "<h2>" + esc(t("settings")) + '</h2><p class="sub" style="margin-bottom:18px">' + esc(t("settingsDesc")) + "</p>" +
          '<div class="set-group"><h3>' + icon("spark") + esc(t("theme")) + '</h3><div class="themes">' + themeSw + "</div></div>" +
          '<div class="set-group"><h3>' + icon("chip") + esc(t("perf")) + "</h3>" +
          '<div class="set-row"><div class="sr-text"><b>' + esc(t("quality")) + "</b><span>" + esc(S.perf === "eco" ? t("perfEco") : t("perfMax")) + '</span></div><button class="switch ' + (S.perf === "eco" ? "on" : "") + '" id="set-perf" role="switch" aria-checked="' + (S.perf === "eco") + '"></button></div>' +
          '<div class="set-row"><div class="sr-text"><b>' + esc(t("glow")) + "</b><span>" + Math.round(S.glow * 100) + '%</span></div><input type="range" id="set-glow" min="0" max="1" step="0.01" value="' + S.glow + '"></div>' +
          '<div class="set-row"><div class="sr-text"><b>' + esc(t("speed")) + "</b><span>" + S.speed.toFixed(2) + '×</span></div><input type="range" id="set-speed" min="0.2" max="2.5" step="0.01" value="' + S.speed + '"></div>' +
          '<div class="set-row"><div class="sr-text"><b>' + esc(t("turbulence")) + "</b><span>" + S.turb.toFixed(2) + '</span></div><input type="range" id="set-turb" min="0.2" max="2.5" step="0.01" value="' + S.turb + '"></div>' +
          "</div>" +
          '<div class="set-group"><h3>' + icon("globe") + esc(t("language")) + " & " + esc(t("animations")) + "</h3>" +
          '<div class="set-row"><div class="sr-text"><b>' + esc(t("language")) + "</b><span>" + esc(t("langName")) + '</span></div><select id="set-lang"><option value="fr"' + (getLang() === "fr" ? " selected" : "") + '>Français</option><option value="en"' + (getLang() === "en" ? " selected" : "") + ">English</option></select></div>" +
          '<div class="set-row"><div class="sr-text"><b>' + esc(t("animations")) + "</b><span>" + esc(S.animations === "reduced" ? t("animReduced") : t("animAll")) + '</span></div><button class="switch ' + (S.animations === "reduced" ? "on" : "") + '" id="set-anim" role="switch"></button></div>' +
          "</div>" +
          '<div class="set-group"><h3>' + icon("volume") + esc(t("sounds")) + "</h3>" +
          '<div class="set-row"><div class="sr-text"><b>' + esc(t("sounds")) + "</b><span>" + esc(Audio.muted ? t("off") : t("on")) + '</span></div><button class="switch ' + (Audio.muted ? "" : "on") + '" id="set-sound" role="switch"></button></div>' +
          '<div class="set-row"><div class="sr-text"><b>' + esc(t("volume")) + "</b><span>" + Math.round(S.volume * 100) + '%</span></div><input type="range" id="set-vol" min="0" max="1" step="0.01" value="' + S.volume + '"></div>' +
          "</div>" +
          '<div class="set-actions"><button class="btn ghost" id="set-reset">' + icon("reset") + esc(t("reset")) + '</button><button class="btn primary" id="set-random">' + icon("dice") + esc(t("randomize")) + "</button></div>" +
          "</div>";

        $$(".theme-sw", body).forEach((sw) => sw.addEventListener("click", () => { setSetting("theme", sw.dataset.th); GLSL.applyCssTheme(); Audio.sfx("click"); render(); }));
        $("#set-perf", body).addEventListener("click", () => { setSetting("perf", S.perf === "eco" ? "max" : "eco"); applyHtmlFlags(); GLSL.resize(); Audio.sfx("click"); render(); });
        $("#set-glow", body).addEventListener("input", (e) => { setSetting("glow", +e.target.value); render(); });
        $("#set-speed", body).addEventListener("input", (e) => { setSetting("speed", +e.target.value); render(); });
        $("#set-turb", body).addEventListener("input", (e) => { setSetting("turb", +e.target.value); render(); });
        $("#set-lang", body).addEventListener("change", (e) => env.setLang(e.target.value));
        $("#set-anim", body).addEventListener("click", () => { setSetting("animations", S.animations === "reduced" ? "all" : "reduced"); applyHtmlFlags(); render(); });
        $("#set-sound", body).addEventListener("click", () => { Audio.setMuted(!Audio.muted); env.updateMuteBtn(); render(); });
        $("#set-vol", body).addEventListener("input", (e) => { Audio.setVolume(+e.target.value); setSetting("volume", +e.target.value); render(); });
        $("#set-reset", body).addEventListener("click", () => {
          Object.assign(S, DEFAULTS);
          saveSettings();
          GLSL.applyCssTheme();
          GLSL.resize();
          applyHtmlFlags();
          Audio.setVolume(S.volume);
          toast(t("reset"), "success");
          render();
        });
        $("#set-random", body).addEventListener("click", () => {
          const ks = Object.keys(THEMES);
          setSetting("theme", ks[Math.floor(Math.random() * ks.length)]);
          setSetting("glow", Math.random());
          setSetting("speed", 0.4 + Math.random() * 1.8);
          setSetting("turb", 0.4 + Math.random() * 1.8);
          GLSL.applyCssTheme();
          Audio.sfx("success");
          render();
        });
      }
      render();
      return env.bus.on("settings", () => {});
    },
  };
}
