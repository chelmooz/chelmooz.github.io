/**
 * js/apps/notes.js — Bloc-notes local (localStorage), export .txt, compteur, effacement + annulation.
 * Le bouton corbeille est exposé via `data-notes-clear`.
 */
export function createNotesApp(env) {
  const { $, el, esc, t, icon, toast, Audio, store } = env;
  return {
    icon: "note",
    color: "linear-gradient(135deg,#fbbf24,#f043a4)",
    w: 520,
    h: 460,
    render(body) {
      body.innerHTML =
        '<div class="notes"><div class="notes-toolbar"><button class="btn ghost" id="nt-export">' + icon("download") + esc(t("export")) + '</button><button class="btn danger" id="nt-clear" data-notes-clear>' + icon("trash") + esc(t("clear")) + '</button><span class="save-badge" id="nt-badge">' + icon("check") + esc(t("saved")) + '</span></div><div class="notes-area"><textarea id="nt-area" data-notes-textarea spellcheck="false" placeholder="…"></textarea></div><div class="notes-foot"><span id="nt-chars">0 ' + esc(t("chars")) + '</span><span id="nt-words">0 ' + esc(t("words")) + "</span></div></div>";

      const area = $("#nt-area", body);
      const badge = $("#nt-badge", body);
      area.value = store.get("notes", "");
      let saveTimer = null;

      function counts() {
        const v = area.value;
        $("#nt-chars", body).textContent = v.length + " " + t("chars");
        $("#nt-words", body).textContent = (v.trim() ? v.trim().split(/\s+/).length : 0) + " " + t("words");
      }
      function save() {
        store.set("notes", area.value);
        badge.style.opacity = "1";
      }

      area.addEventListener("input", () => {
        counts();
        badge.style.opacity = ".4";
        clearTimeout(saveTimer);
        saveTimer = setTimeout(save, 400);
      });

      $("#nt-export", body).addEventListener("click", () => {
        const blob = new Blob([area.value], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = el("a", { href: url, download: "chelmooz-notes.txt" });
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast(t("exported"), "success");
        Audio.sfx("success");
      });

      $("#nt-clear", body).addEventListener("click", () => {
        const prev = area.value;
        if (!prev) return;
        area.value = "";
        save();
        counts();
        Audio.sfx("close");
        toast(t("cleared"), "info", {
          label: t("undo"),
          fn: () => {
            area.value = prev;
            save();
            counts();
            toast(t("restored"), "success");
          },
        });
      });

      counts();
      return function () {
        clearTimeout(saveTimer);
        store.set("notes", area.value);
      };
    },
  };
}
