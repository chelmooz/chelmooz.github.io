/**
 * js/apps/music.js — Lecteur façon Winamp, synchronisé avec l'AudioEngine unique.
 */
export function createMusicApp(env) {
  const { $, $$, esc, t, icon, pad, clamp, bus, Audio, S } = env;
  return {
    icon: "music",
    color: "linear-gradient(135deg,#f043a4,#7c6cff)",
    w: 440,
    h: 560,
    render(body) {
      body.innerHTML =
        '<div class="winamp">' +
        '<div class="wa-display"><div class="wa-title" id="wa-title"></div><div class="wa-artist" id="wa-artist"></div><div class="wa-time"><span id="wa-cur">0:00</span><span id="wa-dur">0:00</span></div><div class="wa-seek" id="wa-seek"><div class="fill" id="wa-fill"></div></div></div>' +
        '<div class="wa-eq" id="wa-eq"></div>' +
        '<div class="wa-transport"><button id="wa-prev" aria-label="' + t("prev") + '">' + icon("prev") + '</button><button class="play" id="wa-play" aria-label="play"></button><button id="wa-next" aria-label="' + t("next") + '">' + icon("next") + "</button></div>" +
        '<div class="wa-vol">' + icon("volume") + '<input type="range" id="wa-vol" min="0" max="1" step="0.01" value="' + S.volume + '"><span id="wa-volval">' + Math.round(S.volume * 100) + "%</span></div>" +
        '<div class="wa-list" id="wa-list"></div></div>';

      const eq = $("#wa-eq", body);
      eq.innerHTML = new Array(20).fill("<i></i>").join("");
      const bars = $$("i", eq);

      function renderList() {
        $("#wa-list", body).innerHTML = Audio.tracks
          .map((tr, i) => '<div class="wa-track ' + (i === Audio.index ? "active" : "") + '" data-i="' + i + '"><span class="tn">' + pad(i + 1) + '</span><div class="tt"><b>' + esc(tr.title) + "</b><span>" + esc(tr.artist) + '</span></div><span class="td">' + Math.floor(tr.dur / 60) + ":" + pad(tr.dur % 60) + "</span></div>")
          .join("");
        $$(".wa-track", body).forEach((tk) =>
          tk.addEventListener("click", () => {
            Audio.select(+tk.dataset.i);
            Audio.play();
            refresh();
          })
        );
      }

      function refresh() {
        const tr = Audio.track;
        $("#wa-title", body).textContent = tr.title;
        $("#wa-artist", body).textContent = tr.artist;
        $("#wa-dur", body).textContent = Math.floor(tr.dur / 60) + ":" + pad(tr.dur % 60);
        $("#wa-play", body).innerHTML = Audio.playing ? icon("pause") : icon("play");
        renderList();
      }

      $("#wa-play", body).addEventListener("click", () => { Audio.toggle(); refresh(); });
      $("#wa-prev", body).addEventListener("click", () => { Audio.prev(); refresh(); });
      $("#wa-next", body).addEventListener("click", () => { Audio.next(); refresh(); });
      $("#wa-vol", body).addEventListener("input", (e) => {
        Audio.setVolume(+e.target.value);
        env.setSetting("volume", +e.target.value);
        $("#wa-volval", body).textContent = Math.round(e.target.value * 100) + "%";
      });
      $("#wa-seek", body).addEventListener("click", (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        clamp((e.clientX - r.left) / r.width, 0, 1);
        Audio.select(Audio.index);
        Audio.play();
        refresh();
      });

      const offState = bus.on("audio:state", refresh);
      const offFrame = bus.on("glsl:frame", () => {
        const sp = Audio.spectrum(bars.length);
        bars.forEach((b, i) => (b.style.height = 8 + sp[i] * 92 + "%"));
        const pr = Audio.progress();
        $("#wa-fill", body).style.width = pr * 100 + "%";
        const cur = Math.floor(pr * Audio.track.dur);
        $("#wa-cur", body).textContent = Math.floor(cur / 60) + ":" + pad(cur % 60);
      });
      refresh();
      return function () {
        offState();
        offFrame();
      };
    },
  };
}
