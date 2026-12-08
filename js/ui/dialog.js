/**
 * js/ui/dialog.js — Modale de confirmation in-app (jamais de confirm() natif).
 * Retourne une promesse résolue à la fermeture (true = confirmer, false = annuler).
 */
export function createConfirmDialog(env) {
  const { $, el, esc, t } = env;
  return function confirmDialog(title, msg, onYes) {
    const overlay = el(
      "div",
      { style: "position:fixed;inset:0;z-index:1400;display:flex;align-items:center;justify-content:center;background:var(--scrim);backdrop-filter:blur(4px)" },
      '<div style="width:min(380px,90vw);background:var(--surface-2);border:1px solid var(--line-2);border-radius:16px;padding:22px;box-shadow:var(--shadow)"><h3 style="font-size:16px;margin-bottom:8px">' +
        esc(title) +
        '</h3><p style="color:var(--muted);font-size:13.5px;margin-bottom:18px">' +
        esc(msg) +
        '</p><div style="display:flex;gap:9px;justify-content:flex-end"><button class="btn ghost" id="cd-no">' +
        esc(t("cancel")) +
        '</button><button class="btn danger" id="cd-yes">' +
        esc(t("confirm")) +
        "</button></div></div>"
    );
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
    $("#cd-no", overlay).addEventListener("click", close);
    $("#cd-yes", overlay).addEventListener("click", () => {
      close();
      try {
        onYes();
      } catch (e) {
        console.warn("confirmDialog", e);
      }
    });
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });
  };
}
