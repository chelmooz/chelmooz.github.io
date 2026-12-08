/**
 * js/apps/links.js — Liens & dépôts GitHub.
 */
export function createLinksApp(env) {
  const { esc, t, icon, REPOS, repoColor, WM } = env;
  return {
    icon: "link",
    color: "linear-gradient(135deg,#34d399,#22d3ee)",
    w: 460,
    h: 520,
    render(body) {
      const repoLinks = REPOS.map(
        (r) =>
          '<a class="link-card" href="' + esc(r.url) + '" target="_blank" rel="noopener"><span class="lc-ic" style="background:linear-gradient(135deg,' + repoColor(r) + ',#5b4bd6)">' + icon("code") + "</span><div><b>" + esc(r.name) + "</b><span>" + esc(r.lang) + " · ★ " + r.stars + '</span></div><span class="arr">' + icon("external") + "</span></a>"
      ).join("");
      body.innerHTML =
        '<div class="links"><h2>' + esc(t("linksTitle")) + '</h2><p class="sub" style="margin-bottom:16px">github.com/chelmooz</p>' +
        '<a class="link-card" href="https://github.com/chelmooz" target="_blank" rel="noopener"><span class="lc-ic" style="background:linear-gradient(135deg,#7c6cff,#f043a4)">' + icon("github") + "</span><div><b>" + esc(t("profile")) + "</b><span>@chelmooz · " + REPOS.length + " " + esc(t("projects").toLowerCase()) + '</span></div><span class="arr">' + icon("external") + "</span></a>" +
        '<h3 style="margin:18px 0 10px;font-size:13px;color:var(--muted)">' + esc(t("githubProjects")) + "</h3>" + repoLinks +
        '<h3 style="margin:18px 0 10px;font-size:13px;color:var(--muted)">' + esc(t("contact")) + "</h3>" +
        '<button type="button" class="link-card" data-contact-open><span class="lc-ic" style="background:linear-gradient(135deg,#22d3ee,#7c6cff)">' + icon("mail") + '</span><div><b>' + esc(t("contact")) + '</b><span>chelmooz@gmail.com</span></div><span class="arr">' + icon("mail") + "</span></button>" +
        '<a class="link-card" href="https://github.com/chelmooz" target="_blank" rel="noopener"><span class="lc-ic" style="background:linear-gradient(135deg,#22d3ee,#38bdf8)">' + icon("globe") + "</span><div><b>GitHub</b><span>github.com/chelmooz</span></div><span class=\"arr\">" + icon("external") + "</span></a>" +
        "</div>";
      const contact = body.querySelector("[data-contact-open]");
      if (contact) contact.addEventListener("click", () => WM.open("contact"));
      return () => {};
    },
  };
}
