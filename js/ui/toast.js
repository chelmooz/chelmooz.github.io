/**
 * js/ui/toast.js — Notifications non bloquantes + action « Annuler ».
 */
export function createToast(env) {
  const { $, el, esc, icon } = env;
  return function toast(msg, type, action) {
    type = type || "info";
    const ic = { success: "check", error: "x", info: "spark" }[type] || "spark";
    const node = el("div", { class: "toast " + type }, '<span class="t-ic">' + icon(ic) + "</span><span>" + esc(msg) + "</span>");
    let done = false;
    function dismiss() {
      if (done) return;
      done = true;
      node.classList.add("out");
      setTimeout(() => node.remove(), 240);
    }
    if (action && typeof action.fn === "function") {
      const btn = el("button", {});
      btn.textContent = action.label || "↺";
      btn.addEventListener("click", () => {
        try {
          action.fn();
        } finally {
          dismiss();
        }
      });
      node.appendChild(btn);
    }
    const host = $("#toasts");
    if (host) host.appendChild(node);
    setTimeout(dismiss, action ? 6000 : 3200);
    return dismiss;
  };
}
