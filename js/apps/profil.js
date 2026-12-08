/**
 * js/apps/profil.js — Profil & CV interactif (Aperçu / CV / Stack & Méthode).
 * Le PDF reste la source téléchargeable ; la vue interactive reprend le parcours.
 */
const CV_URL = "assets/CV_Michel_Husson_nov_26.pdf";
const EMAIL = "chelmooz@gmail.com";
const TABS = ["overview", "cv", "stack"];
const VIEWS = ["interactive", "pdf"];

export function createProfilApp(env) {
  const { $, $$, esc, t, icon, WM, toast } = env;
  const state = { tab: "overview", view: "interactive" };
  let sync = () => {};

  function applyOptions(opts) {
    if (!opts || typeof opts !== "object") return;
    let changed = false;
    if (TABS.includes(opts.tab) && opts.tab !== state.tab) {
      state.tab = opts.tab;
      changed = true;
    }
    if (VIEWS.includes(opts.view) && opts.view !== state.view) {
      state.view = opts.view;
      changed = true;
    }
    if (changed) sync();
  }

  function copyEmail(body) {
    const done = (ok) => {
      if (typeof toast === "function") toast(ok ? t("cvEmailCopied") : EMAIL, ok ? "success" : "info");
    };
    const fallback = () => {
      try {
        const ta = document.createElement("textarea");
        ta.value = EMAIL;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        done(ok);
      } catch {
        done(false);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(EMAIL).then(() => done(true)).catch(fallback);
    } else {
      fallback();
    }
  }

  function avatarSvg() {
    return '<svg class="avatar" viewBox="0 0 84 84" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="av" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c6cff"/><stop offset="1" stop-color="#f043a4"/></linearGradient></defs><rect width="84" height="84" rx="20" fill="#0b1020"/><circle cx="42" cy="33" r="15" fill="url(#av)"/><path d="M16 74c0-14 12-22 26-22s26 8 26 22" fill="url(#av)"/><circle cx="36" cy="31" r="2.4" fill="#0b1020"/><circle cx="48" cy="31" r="2.4" fill="#0b1020"/><path d="M36 39q6 4 12 0" stroke="#0b1020" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="2" y="2" width="80" height="80" rx="18" fill="none" stroke="url(#av)" stroke-width="1.5" opacity=".5"/></svg>';
  }

  function metric(value, label) {
    return '<div class="pf-metric"><b>' + esc(value) + "</b><span>" + esc(label) + "</span></div>";
  }

  function timeline(items) {
    return (
      '<div class="pf-timeline">' +
      items
        .map(
          (it) =>
            '<div class="pf-item"><div class="pf-item-head"><b>' +
            esc(it.title) +
            "</b><span>" +
            esc(it.date) +
            "</span></div>" +
            (it.desc ? "<p>" + esc(it.desc) + "</p>" : "") +
            "</div>"
        )
        .join("") +
      "</div>"
    );
  }

  function skillGroup(title, items) {
    return (
      '<div class="pf-skill-group"><h4>' +
      esc(title) +
      '</h4><div class="stack">' +
      items.map((s) => '<span class="chip">' + esc(s) + "</span>").join("") +
      "</div></div>"
    );
  }

  function overviewPanel() {
    return (
      '<section class="pf-panel" role="tabpanel" id="pf-panel-overview" aria-labelledby="pf-tab-overview" data-panel="overview">' +
      '<div class="pf-metrics">' +
      metric(t("cvMetricTestsVal"), t("cvMetricTests")) +
      metric(t("cvMetricGoNoGoVal"), t("cvMetricGoNoGo")) +
      metric(t("cvMetricReposVal"), t("cvMetricRepos")) +
      metric(t("cvMetricLocalVal"), t("cvMetricLocal")) +
      "</div>" +
      '<p class="pf-bio">' +
      esc(t("cvBio")) +
      "</p>" +
      "<h3>" +
      esc(t("parcours")) +
      '</h3><div class="parcours">' +
      '<div class="step"><span class="n" style="background:linear-gradient(135deg,#22d3ee,#38bdf8)">' +
      icon("shield") +
      "</span><div><b>" +
      esc(t("p1")) +
      "</b><span>" +
      esc(t("p1d")) +
      "</span></div></div>" +
      '<div class="step"><span class="n" style="background:linear-gradient(135deg,#a3e635,#34d399)">' +
      icon("bot") +
      "</span><div><b>" +
      esc(t("p2")) +
      "</b><span>" +
      esc(t("p2d")) +
      "</span></div></div>" +
      '<div class="step"><span class="n" style="background:linear-gradient(135deg,#7c6cff,#f043a4)">' +
      icon("chip") +
      "</span><div><b>" +
      esc(t("p3")) +
      "</b><span>" +
      esc(t("p3d")) +
      "</span></div></div>" +
      "</div>" +
      '<div class="pf-actions-row"><button class="btn primary" data-pf-docs>' +
      icon("folder") +
      esc(t("documents")) +
      '</button><a class="btn ghost" href="https://github.com/chelmooz" target="_blank" rel="noopener">' +
      icon("github") +
      esc(t("github")) +
      '</a><button class="btn ghost" data-pf-contact>' +
      icon("mail") +
      esc(t("contact")) +
      "</button></div></section>"
    );
  }

  function cvInteractive() {
    return (
      "<h3>" +
      esc(t("cvExperience")) +
      "</h3>" +
      timeline([
        { title: t("cvBefree"), date: t("cvBefreeDate"), desc: t("cvBefreeDesc") },
        { title: t("cvFreight"), date: t("cvFreightDate"), desc: t("cvFreightDesc") },
      ]) +
      "<h3>" +
      esc(t("cvEducation")) +
      "</h3>" +
      timeline([
        { title: t("cvTssr"), date: t("cvTssrDate") },
        { title: t("cvSelfAI"), date: t("cvSelfAIDate") },
        { title: t("cvLogistics"), date: t("cvLogisticsDate") },
        { title: t("cvAfpa"), date: t("cvAfpaDate") },
      ]) +
      '<div class="pf-grid2"><div><h3>' +
      esc(t("cvLanguages")) +
      '</h3><p class="pf-note">' +
      esc(t("cvLanguagesValue")) +
      '</p></div><div><h3>' +
      esc(t("cvInfo")) +
      '</h3><p class="pf-note">' +
      esc(t("cvInfoValue")) +
      "</p></div></div>"
    );
  }

  function cvPdf() {
    return (
      '<div class="pf-pdf"><div class="pf-pdf-bar"><span class="pf-pdf-name">CV_Michel_Husson_nov_26.pdf</span>' +
      '<a class="btn ghost" href="' +
      CV_URL +
      '" target="_blank" rel="noopener">' +
      icon("external") +
      esc(t("cvOpenPdf")) +
      '</a><a class="btn primary" href="' +
      CV_URL +
      '" download="CV_Michel_Husson_nov_26.pdf">' +
      icon("download") +
      esc(t("cvDownload")) +
      '</a></div><iframe class="pf-pdf-frame" src="' +
      CV_URL +
      '" title="' +
      esc(t("cvPdfTitle")) +
      '" loading="lazy"></iframe><p class="pf-fallback">' +
      esc(t("cvPdfFallback")) +
      "</p></div>"
    );
  }

  function cvPanel() {
    return (
      '<section class="pf-panel" role="tabpanel" id="pf-panel-cv" aria-labelledby="pf-tab-cv" data-panel="cv">' +
      '<div class="pf-cv-switch" role="group" aria-label="' +
      esc(t("cvTabsLabel")) +
      '"><button data-cv-view="interactive" aria-pressed="' +
      (state.view === "interactive" ? "true" : "false") +
      '">' +
      icon("code") +
      esc(t("cvInteractive")) +
      '</button><button data-cv-view="pdf" aria-pressed="' +
      (state.view === "pdf" ? "true" : "false") +
      '">' +
      icon("file") +
      esc(t("cvPdf")) +
      "</button></div>" +
      '<div class="pf-cv-body" data-cv-body></div></section>'
    );
  }

  function stackPanel() {
    const projects = [
      ["cvProjectJarvis", "cvProjectJarvisDesc", "https://github.com/chelmooz/Projet-JARVIS"],
      ["cvProjectProf", "cvProjectProfDesc", "https://github.com/chelmooz/tuteur-socratique"],
      ["cvProjectRag", "cvProjectRagDesc", "https://github.com/chelmooz/rag-multi-agent-cluster"],
      ["cvProjectAgentic", "cvProjectAgenticDesc", "https://github.com/chelmooz/agentic-os"],
      ["cvProjectHomelab", "cvProjectHomelabDesc", "https://github.com/chelmooz"],
      ["cvProjectBc250", "cvProjectBc250Desc", "https://github.com/chelmooz/AMD-BC-250-at-his-Best"],
    ];
    return (
      '<section class="pf-panel" role="tabpanel" id="pf-panel-stack" aria-labelledby="pf-tab-stack" data-panel="stack">' +
      skillGroup(t("cvSkillsAI"), ["Python", "PyTorch", "LLM", "RAG", "pgvector", "Qdrant", "Ollama", "ONNX", "Multi-Agents", "MCP"]) +
      skillGroup(t("cvSkillsInfra"), ["Linux", "Proxmox", "Docker", "LXC", "GPU NVIDIA", "GPU AMD", "AMD BC-250", "Bash", "systemd"]) +
      skillGroup(t("cvSkillsDev"), ["FastAPI", "Ports & Adaptateurs", "SOLID", "Rust", "JavaScript ES Modules", "WebGL", "Git"]) +
      skillGroup(t("cvSkillsMethod"), ["TDD", "Pytest", "Monkey testing", "Observabilité", "Documentation", "Go/NoGo"]) +
      "<h3>" +
      esc(t("cvFeatured")) +
      '</h3><div class="pf-proj-grid">' +
      projects
        .map(
          ([name, desc, url]) =>
            '<a class="pf-proj" href="' +
            esc(url) +
            '" target="_blank" rel="noopener"><b>' +
            esc(t(name)) +
            "</b><span>" +
            esc(t(desc)) +
            '</span><small aria-hidden="true">' +
            icon("external") +
            "</small></a>"
        )
        .join("") +
      "</div></section>"
    );
  }

  return {
    icon: "user",
    color: "linear-gradient(135deg,#7c6cff,#5b4bd6)",
    w: 560,
    h: 600,
    applyOptions,
    setTab(tab) {
      applyOptions({ tab });
    },
    render(body) {
      body.innerHTML =
        '<div class="app pf">' +
        '<div class="pf-head">' +
        avatarSvg() +
        '<div class="pf-id"><b>Michel Husson</b><div class="handle">USER · CHELMOOZ</div><div class="role">' +
        esc(t("cvRole")) +
        '</div><div class="status-pill"><i></i>' +
        esc(t("cvLocation")) +
        "</div></div>" +
        '<div class="pf-actions"><a class="btn primary" href="' +
        CV_URL +
        '" download="CV_Michel_Husson_nov_26.pdf">' +
        icon("download") +
        esc(t("cvDownload")) +
        '</a><button class="btn ghost" data-pf-copy-email>' +
        icon("mail") +
        esc(t("cvCopyEmail")) +
        '</button><span class="pf-email">' +
        EMAIL +
        "</span></div></div>" +
        '<div class="pf-tabs" role="tablist" aria-label="' +
        esc(t("cvTabsLabel")) +
        '"><button role="tab" id="pf-tab-overview" data-tab="overview" aria-controls="pf-panel-overview">' +
        icon("user") +
        "<span>" +
        esc(t("cvTabOverview")) +
        '</span></button><button role="tab" id="pf-tab-cv" data-tab="cv" aria-controls="pf-panel-cv">' +
        icon("file") +
        "<span>" +
        esc(t("cvTabCv")) +
        '</span></button><button role="tab" id="pf-tab-stack" data-tab="stack" aria-controls="pf-panel-stack">' +
        icon("code") +
        "<span>" +
        esc(t("cvTabStack")) +
        "</span></button></div>" +
        '<div class="pf-panels">' +
        overviewPanel() +
        cvPanel() +
        stackPanel() +
        "</div></div>";

      function update() {
        $$("[data-tab]", body).forEach((btn) => {
          const on = btn.dataset.tab === state.tab;
          btn.setAttribute("aria-selected", on ? "true" : "false");
          btn.tabIndex = on ? 0 : -1;
        });
        $$("[data-panel]", body).forEach((panel) => {
          panel.classList.toggle("hidden", panel.dataset.panel !== state.tab);
        });
        $$("[data-cv-view]", body).forEach((btn) => {
          const on = btn.dataset.cvView === state.view;
          btn.classList.toggle("active", on);
          btn.setAttribute("aria-pressed", on ? "true" : "false");
        });
        const cvBody = $("[data-cv-body]", body);
        if (cvBody) cvBody.innerHTML = state.view === "pdf" ? cvPdf() : cvInteractive();
      }

      const tabs = $$("[data-tab]", body);
      const tablist = $(".pf-tabs", body);
      tabs.forEach((btn) =>
        btn.addEventListener("click", () => {
          state.tab = btn.dataset.tab;
          update();
        })
      );
      if (tablist) {
        tablist.addEventListener("keydown", (e) => {
          if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
          e.preventDefault();
          const i = Math.max(0, tabs.findIndex((b) => b.dataset.tab === state.tab));
          let n = i;
          if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
          else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
          else if (e.key === "Home") n = 0;
          else n = tabs.length - 1;
          state.tab = tabs[n].dataset.tab;
          update();
          tabs[n].focus();
        });
      }
      $$("[data-cv-view]", body).forEach((btn) =>
        btn.addEventListener("click", () => {
          state.view = btn.dataset.cvView;
          update();
        })
      );
      const copy = $("[data-pf-copy-email]", body);
      if (copy) copy.addEventListener("click", () => copyEmail(body));
      const docs = $("[data-pf-docs]", body);
      if (docs) docs.addEventListener("click", () => WM.open("explorer"));
      const contact = $("[data-pf-contact]", body);
      if (contact) contact.addEventListener("click", () => WM.open("contact"));

      sync = update;
      update();
      return () => {
        sync = () => {};
      };
    },
  };
}
