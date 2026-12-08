/**
 * js/apps/explorer.js — Explorateur Documents / Pictures / projets GitHub + visionneuse markdown.
 * Source des fiches projets : VFS (alimenté par le loader GitHub, fallback 7 dépôts).
 */
import { FALLBACK_REPOS } from "../core/repoData.js";

export function createExplorerApp(env) {
  const { $, $$, esc, t, icon, Audio, WM, REPOS, VFS, repoColor } = env;

  let pendingOpts = null;
  let renderFn = null;
  let view = "projects";
  let query = "";
  let fiche = null;
  let bodyRef = null;

  function num(v) { return Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0; }
  function safeUrl(u) { return (typeof u === "string" && /^https:\/\/github\.com\//.test(u)) ? u : "https://github.com/chelmooz"; }

  function findRepo(name) {
    return REPOS.find((r) => r.name === name) || FALLBACK_REPOS.find((r) => r.name === name);
  }

  function applyOptions(opts) {
    if (!opts || typeof opts !== "object") return;
    if (opts.view || opts.repo) {
      if (opts.view) view = opts.view;
      if (opts.repo) {
        const repo = findRepo(opts.repo);
        if (repo) {
          fiche = repo;
          view = "projects";
        }
      }
      if (renderFn && bodyRef) renderFn();
    }
  }

  function mdToHtml(md) {
    if (!md) return "";
    const lines = md.split("\n");
    let html = "";
    let inList = false;
    for (const ln of lines) {
      let s = esc(ln);
      s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");
      if (/^# /.test(ln)) {
        if (inList) { html += "</ul>"; inList = false; }
        html += "<h1>" + s.slice(2) + "</h1>";
      } else if (/^## /.test(ln)) {
        if (inList) { html += "</ul>"; inList = false; }
        html += "<h2>" + s.slice(3) + "</h2>";
      } else if (/^- /.test(ln)) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += "<li>" + s.slice(2) + "</li>";
      } else if (/^&gt; /.test(s)) {
        if (inList) { html += "</ul>"; inList = false; }
        html += "<p><em>" + s.slice(5) + "</em></p>";
      } else if (ln.trim() === "") {
        if (inList) { html += "</ul>"; inList = false; }
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += "<p>" + s + "</p>";
      }
    }
    if (inList) html += "</ul>";
    return html;
  }

  function cover(r) {
    return '<div class="fc-ic" style="background:linear-gradient(135deg,' + repoColor(r) + ',#7c6cff)">' + icon("code") + "</div>";
  }

  function renderFiche(body, r) {
    const content = $("#exp-content", body);
    if (r.name === "RAG-Harvard-IT-teacher") {
      content.innerHTML =
        '<div class="fiche"><button class="btn ghost" id="fiche-back" style="margin-bottom:14px">' + icon("prev") + esc(t("back")) + "</button>" +
        '<div class="fiche-head">' + cover(r) + "<div><h2>" + esc(r.name) + '</h2><span class="sub">' + esc(r.lang) + "</span></div></div>" +
        '<div class="meta"><span class="chip" style="color:' + repoColor(r) + '"><i style="width:8px;height:8px;border-radius:50%;background:' + repoColor(r) + ';display:inline-block"></i>' + esc(r.lang) + '</span><span class="chip" style="color:var(--amber)">★ ' + num(r.stars) + " " + esc(t("stars")) + '</span><span class="chip">⑂ ' + num(r.forks) + " " + esc(t("forks")) + '</span><span class="chip">' + esc(t("updated")) + " " + esc(r.updated) + "</span></div>" +
        '<p class="desc">' + esc(r.desc) + "</p>" +
        '<figure style="margin:14px 0 0"><iframe src="assets/arch/prof-ia-architecture.html" title="Architecture Prof-IA" sandbox="allow-scripts" loading="lazy" style="width:100%;height:600px;border:1px solid #ffffff1f;border-radius:10px"></iframe><figcaption><a class="btn ghost" href="assets/arch/prof-ia-architecture.html" target="_blank" rel="noopener">' + icon("external") + "Architecture en plein écran</a></figcaption></figure>" +
        '<div class="stack" style="margin-top:14px">' + r.topics.map((tp) => '<span class="chip">' + esc(tp) + "</span>").join("") + "</div>" +
        '<div style="margin-top:18px"><a class="btn primary" href="' + esc(safeUrl(r.url)) + '" target="_blank" rel="noopener">' + icon("external") + esc(t("viewRepo")) + "</a></div></div>";
    } else {
      content.innerHTML =
        '<div class="fiche"><button class="btn ghost" id="fiche-back" style="margin-bottom:14px">' + icon("prev") + esc(t("back")) + "</button>" +
        '<div class="fiche-head">' + cover(r) + "<div><h2>" + esc(r.name) + '</h2><span class="sub">' + esc(r.lang) + "</span></div></div>" +
        '<div class="meta"><span class="chip" style="color:' + repoColor(r) + '"><i style="width:8px;height:8px;border-radius:50%;background:' + repoColor(r) + ';display:inline-block"></i>' + esc(r.lang) + '</span><span class="chip" style="color:var(--amber)">★ ' + num(r.stars) + " " + esc(t("stars")) + '</span><span class="chip">⑂ ' + num(r.forks) + " " + esc(t("forks")) + '</span><span class="chip">' + esc(t("updated")) + " " + esc(r.updated) + "</span></div>" +
        '<p class="desc">' + esc(r.desc) + "</p>" +
        '<div class="stack" style="margin-top:14px">' + r.topics.map((tp) => '<span class="chip">' + esc(tp) + "</span>").join("") + "</div>" +
        '<div style="margin-top:18px"><a class="btn primary" href="' + esc(safeUrl(r.url)) + '" target="_blank" rel="noopener">' + icon("external") + esc(t("viewRepo")) + "</a></div></div>";
    }
    $("#fiche-back", body).addEventListener("click", () => { fiche = null; render(); });
  }

  function render() {
    if (!bodyRef) return;
    const side = $("#exp-side", bodyRef);
    const content = $("#exp-content", bodyRef);
    const crumb = $("#exp-crumb", bodyRef);
    const search = $("#exp-search", bodyRef);

    side.innerHTML = views.map((v) => '<button data-v="' + v[0] + '" class="' + (view === v[0] ? "active" : "") + '">' + icon(v[1]) + "<span>" + esc(v[2]) + "</span></button>").join("");
    $$("button", side).forEach((b) =>
      b.addEventListener("click", () => {
        view = b.dataset.v;
        fiche = null;
        query = "";
        search.value = "";
        render();
      })
    );

    crumb.innerHTML = "~/" + (view === "projects" ? "Documents/<b>projets</b>" : view === "readme" ? "<b>readme.md</b>" : view === "pictures" ? "<b>Pictures</b>" : "<b>Documents</b>");
    if (fiche) return renderFiche(bodyRef, fiche);

    if (view === "projects") {
      const list = REPOS.filter((r) => (r.name + " " + r.desc + " " + r.lang).toLowerCase().includes(query.toLowerCase()));
      if (!list.length) {
        content.innerHTML = '<div class="spot-empty">' + esc(t("noResults")) + "</div>";
        return;
      }
      content.innerHTML =
        '<div class="filegrid">' +
        list
          .map(
            (r) =>
              '<div class="filecard" data-r="' + esc(r.name) + '"><div class="fc-top">' + cover(r) + "<div><b>" + esc(r.name) + '</b><span class="lang"><i style="background:' + repoColor(r) + '"></i>' + esc(r.lang) + "</span></div></div><p>" + esc(r.desc) + '</p><div class="stars">★ ' + num(r.stars) + " · ⑂ " + num(r.forks) + "</div></div>"
          )
          .join("") +
        "</div>";
      $$(".filecard", content).forEach((c) =>
        c.addEventListener("click", () => {
          fiche = REPOS.find((r) => r.name === c.dataset.r);
          render();
          Audio.sfx("click");
        })
      );
    } else if (view === "readme") {
      content.innerHTML = '<div class="md-view">' + mdToHtml(VFS.read("~/readme.md")) + "</div>";
    } else if (view === "pictures") {
      const pics = VFS.list("~/Pictures");
      content.innerHTML =
        '<div class="picgrid">' +
        pics
          .map((p, i) => {
            const hue = (i * 57) % 360;
            return '<div class="pic" style="background:linear-gradient(135deg,hsl(' + hue + ',70%,45%),hsl(' + ((hue + 60) % 360) + ',70%,30%))"><span>' + esc(p.name) + "</span></div>";
          })
          .join("") +
        "</div>";
    } else {
      const entries = VFS.list("~/Documents");
      content.innerHTML =
        '<div class="filegrid">' +
        entries
          .map(
            (e) =>
              '<div class="filecard" data-n="' + esc(e.name) + '"><div class="fc-top"><div class="fc-ic" style="background:linear-gradient(135deg,#7c6cff,#22d3ee)">' + icon(e.type === "dir" ? "folder" : "file") + "</div><div><b>" + esc(e.name) + '</b><span class="lang">' + (e.type === "dir" ? t("dir") : e.meta && e.meta.kind === "pdf" ? "PDF" : t("file")) + "</span></div></div></div>"
          )
          .join("") +
        "</div>";
      $$(".filecard", content).forEach((c) =>
        c.addEventListener("click", () => {
          const n = c.dataset.n;
          if (n === "projets") { view = "projects"; render(); }
          else if (n === "readme.md") { view = "readme"; render(); }
          else if (n === "CV_Michel_Husson.pdf") WM.open("profil", { tab: "cv", view: "pdf" });
        })
      );
    }
  }

  const views = [["projects", "github", t("githubProjects")], ["documents", "folder", t("documents")], ["pictures", "image", t("pictures")], ["readme", "file", t("readme")]];

  return {
    icon: "folder",
    color: "linear-gradient(135deg,#fbbf24,#f59e0b)",
    w: 720,
    h: 520,
    applyOptions,
    render(body) {
      bodyRef = body;
      view = "projects";
      query = "";
      fiche = null;

      body.innerHTML =
        '<div class="explorer"><div class="exp-side" id="exp-side"></div><div class="exp-main"><div class="exp-toolbar"><div class="breadcrumb" id="exp-crumb"></div><input type="search" id="exp-search" placeholder="' + esc(t("searchFiles")) + '"></div><div class="exp-content" id="exp-content"></div></div></div>';

      const search = $("#exp-search", body);
      search.addEventListener("input", () => { query = search.value; render(); });

      renderFn = render;
      render();
      return {
        applyOptions,
        destroy: () => { renderFn = null; bodyRef = null; },
      };
    },
  };
}