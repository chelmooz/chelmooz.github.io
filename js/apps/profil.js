/**
 * js/apps/profil.js — CV interactif (Cybersécurité → Dev Agentique → AI Engineering).
 */
export function createProfilApp(env) {
  const { $, esc, t, icon, WM } = env;
  return {
    icon: "user",
    color: "linear-gradient(135deg,#7c6cff,#5b4bd6)",
    w: 520,
    h: 560,
    render(body) {
      const avatar =
        '<svg class="avatar" viewBox="0 0 84 84" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c6cff"/><stop offset="1" stop-color="#f043a4"/></linearGradient></defs><rect width="84" height="84" rx="20" fill="#0b1020"/><circle cx="42" cy="33" r="15" fill="url(#av)"/><path d="M16 74c0-14 12-22 26-22s26 8 26 22" fill="url(#av)"/><circle cx="36" cy="31" r="2.4" fill="#0b1020"/><circle cx="48" cy="31" r="2.4" fill="#0b1020"/><path d="M36 39q6 4 12 0" stroke="#0b1020" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="2" y="2" width="80" height="80" rx="18" fill="none" stroke="url(#av)" stroke-width="1.5" opacity=".5"/></svg>';
      body.innerHTML =
        '<div class="app">' +
        '<div class="profil-head">' + avatar + '<div class="id"><b>chelmooz</b><div class="handle">USER · CHELMOOZ</div><div class="role">' + esc(t("profilRole")) + '</div><div class="status-pill"><i></i>' + esc(t("online")) + "</div></div></div>" +
        '<p class="bio">' + esc(t("bio")) + "</p>" +
        "<h3>" + esc(t("parcours")) + '</h3><div class="parcours">' +
        '<div class="step"><span class="n" style="background:linear-gradient(135deg,#22d3ee,#38bdf8)">' + icon("shield") + "</span><div><b>" + esc(t("p1")) + "</b><span>" + esc(t("p1d")) + "</span></div></div>" +
        '<div class="step"><span class="n" style="background:linear-gradient(135deg,#a3e635,#34d399)">' + icon("bot") + "</span><div><b>" + esc(t("p2")) + "</b><span>" + esc(t("p2d")) + "</span></div></div>" +
        '<div class="step"><span class="n" style="background:linear-gradient(135deg,#7c6cff,#f043a4)">' + icon("chip") + "</span><div><b>" + esc(t("p3")) + "</b><span>" + esc(t("p3d")) + "</span></div></div>" +
        "</div>" +
        "<h3>" + esc(t("stack")) + '</h3><div class="stack">' + ["Python", "Rust", "Linux", "RAG", "Multi-Agents", "MCP", "WebGL", "AMD BC-250", "Ollama", "ONNX"].map((s) => '<span class="chip">' + esc(s) + "</span>").join("") + "</div>" +
        '<div style="display:flex;gap:9px;margin-top:18px;flex-wrap:wrap"><button class="btn primary" id="pf-proj">' + icon("folder") + esc(t("viewProjects")) + '</button><a class="btn ghost" href="https://github.com/chelmooz" target="_blank" rel="noopener">' + icon("github") + esc(t("github")) + "</a></div>" +
        "</div>";
      const btn = $("#pf-proj", body);
      if (btn) btn.addEventListener("click", () => WM.open("explorer"));
      return null;
    },
  };
}
