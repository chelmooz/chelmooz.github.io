/**
 * js/apps/contact.js — Contact / Mail statique, deux onglets.
 * `buildMailtoUrl` est pur et importable sans DOM (tests TDD / Node).
 */
const EMAIL = "chelmooz@gmail.com";
const PORTFOLIO_URL = "https://chelmooz.github.io/";
const CV_URL = "https://chelmooz.github.io/assets/CV_Michel_Husson_nov_26.pdf";
const GITHUB_URL = "https://github.com/chelmooz";
const DRAFT_KEY = "contactDraft";
const TABS = ["write", "share"];

export const MAILTO_BODY_LIMIT = 1800;

function isValidEmail(value) {
  const email = String(value == null ? "" : value).trim();
  if (!email || email.length > 254 || /[\r\n]/.test(email)) return false;
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1 || email.indexOf("@") !== at) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (local.length > 64 || local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  if (!/^[A-Za-z0-9._%+-]+$/.test(local)) return false;
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(domain);
}

function cleanHeader(value) {
  return String(value == null ? "" : value).replace(/[\r\n]+/g, " ").trim();
}

function clipBody(value) {
  const body = typeof value === "string" ? value : "";
  if (body.length <= MAILTO_BODY_LIMIT) return body;
  return body.slice(0, MAILTO_BODY_LIMIT - 1).trimEnd() + "…";
}

export function buildMailtoUrl(payload = {}) {
  const { to, cc, subject, body } = payload || {};
  const recipient = cleanHeader(to);
  if (!isValidEmail(recipient)) return null;
  const copy = cleanHeader(cc);
  if (copy && !isValidEmail(copy)) return null;
  const cleanSubject = cleanHeader(subject);
  const params = [];
  if (copy) params.push("cc=" + encodeURIComponent(copy));
  if (cleanSubject) params.push("subject=" + encodeURIComponent(cleanSubject));
  const safeBody = clipBody(body);
  if (safeBody) params.push("body=" + encodeURIComponent(safeBody));
  return "mailto:" + recipient + (params.length ? "?" + params.join("&") : "");
}

const EMAILJS_PUBLIC_KEY = "ppY8STr-64csUB4WJ";
const EMAILJS_SERVICE_ID = "service_0vcpyj3";
const EMAILJS_TEMPLATE_ID = "template_etpvyy5";

export function createContactApp(env) {
  const { $, $$, esc, t, icon, toast, Audio, store } = env;
  const state = { tab: "write" };
  let sync = () => {};

  if (typeof window !== "undefined" && window.emailjs) {
    emailjs.init(EMAILJS_PUBLIC_KEY);
  }

  function applyOptions(opts) {
    if (!opts || typeof opts !== "object") return;
    if (TABS.includes(opts.tab) && opts.tab !== state.tab) {
      state.tab = opts.tab;
      sync();
    }
  }

  function shareMessage() {
    const links = [
      "- " + t("contactPortfolio") + " : " + PORTFOLIO_URL,
      "- " + t("contactCvLink") + " : " + CV_URL,
      "- " + t("github") + " : " + GITHUB_URL,
    ].join("\n");
    return t("contactShareBody") + "\n\n" + t("contactShareLinks") + "\n" + links + "\n\n" + t("contactSignoff");
  }

  function writeMessage(root) {
    const message = $("[data-contact-message]", root).value.trim();
    if (!message) return "";
    const from = $("[data-contact-from]", root).value.trim();
    return from ? message + "\n\n—\n" + from : message;
  }

  function copyText(text, okKey, root) {
    const done = (ok) => toast(ok ? t(okKey) : text.slice(0, 120), ok ? "success" : "info");
    const fallback = () => {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        root.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        done(ok);
      } catch {
        done(false);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true)).catch(fallback);
    } else {
      fallback();
    }
  }

  function openMailto(url) {
    if (!url) return;
    try {
      window.open(url, "_blank", "noopener");
    } catch {
      /* noop */
    }
  }

  return {
    icon: "mail",
    color: "linear-gradient(135deg,#22d3ee,#7c6cff)",
    w: 540,
    h: 540,
    applyOptions,
    render(body) {
      const quick = [t("contactSubjectJob"), t("contactSubjectTech"), t("contactSubjectHello")];
      body.innerHTML =
        '<div class="app contact">' +
        '<div class="contact-head"><div><h2>' +
        esc(t("contact")) +
        '</h2><p class="sub">' +
        esc(t("contactHeadline")) +
        '</p></div><span class="contact-mail">' +
        esc(EMAIL) +
        "</span></div>" +
        '<div class="contact-tabs" role="tablist" aria-label="' +
        esc(t("contactTabsLabel")) +
        '"><button type="button" role="tab" id="ct-tab-write" data-contact-tab="write" aria-controls="ct-panel-write" aria-selected="true">' +
        icon("mail") +
        "<span>" +
        esc(t("contactTabWrite")) +
        '</span></button><button type="button" role="tab" id="ct-tab-share" data-contact-tab="share" aria-controls="ct-panel-share" aria-selected="false" tabindex="-1">' +
        icon("external") +
        "<span>" +
        esc(t("contactTabShare")) +
        "</span></button></div>" +
        '<div class="contact-panels">' +
        '<section class="contact-panel" role="tabpanel" id="ct-panel-write" data-contact-panel="write" aria-labelledby="ct-tab-write">' +
        '<div class="contact-field"><span>' +
        esc(t("contactRecipient")) +
        '</span><div class="contact-recipient"><span class="contact-email">' +
        esc(EMAIL) +
        '</span><button type="button" class="btn ghost" data-contact-copy-email>' +
        icon("file") +
        esc(t("contactCopy")) +
        "</button></div></div>" +
        '<label class="contact-field"><span>' +
        esc(t("contactFrom")) +
        '</span><input type="text" data-contact-from placeholder="' +
        esc(t("contactFromPlaceholder")) +
        '" autocomplete="name email"></label>' +
        '<label class="contact-field"><span>' +
        esc(t("contactSubject")) +
        '</span><input type="text" data-contact-subject placeholder="' +
        esc(t("contactSubjectPlaceholder")) +
        '"></label>' +
        '<div class="contact-chips">' +
        quick
          .map((subject, i) => '<button type="button" data-contact-subject-value="' + i + '">' + esc(subject) + "</button>")
          .join("") +
        "</div>" +
        '<label class="contact-field contact-message-field"><span>' +
        esc(t("contactMessage")) +
        '</span><textarea data-contact-message spellcheck="true" placeholder="' +
        esc(t("contactMessagePlaceholder")) +
        '"></textarea></label>' +
        '<div class="contact-foot"><span data-contact-count>0 ' +
        esc(t("contactChars")) +
        '</span><span class="contact-status" data-contact-status></span></div>' +
        '<div class="contact-actions"><button type="button" class="btn primary" data-contact-send>' +
        icon("mail") +
        esc(t("contactSend")) +
        '</button><button type="button" class="btn ghost" data-contact-copy-message>' +
        icon("file") +
        esc(t("contactCopyMessage")) +
        '</button><button type="button" class="btn danger" data-contact-clear>' +
        icon("trash") +
        esc(t("contactClear")) +
        "</button></div></section>" +
        '<section class="contact-panel hidden" role="tabpanel" id="ct-panel-share" data-contact-panel="share" aria-labelledby="ct-tab-share">' +
        '<label class="contact-field"><span>' +
        esc(t("contactCorrespondent")) +
        '</span><input type="email" data-contact-to placeholder="' +
        esc(t("contactCorrespondentPlaceholder")) +
        '" autocomplete="email"></label>' +
        '<label class="contact-field"><span>' +
        esc(t("contactSubject")) +
        '</span><input type="text" data-contact-share-subject></label>' +
        '<label class="contact-field contact-message-field"><span>' +
        esc(t("contactMessage")) +
        '</span><textarea data-contact-share-message spellcheck="true"></textarea></label>' +
        '<div class="contact-foot"><span>' +
        esc(t("contactShareHint")) +
        '</span><a class="btn ghost" href="assets/CV_Michel_Husson_nov_26.pdf" download="CV_Michel_Husson_nov_26.pdf">' +
        icon("download") +
        esc(t("contactDownloadCv")) +
        "</a></div>" +
        '<div class="contact-actions"><button type="button" class="btn primary" data-contact-share-send>' +
        icon("mail") +
        esc(t("contactShareSend")) +
        '</button><button type="button" class="btn ghost" data-contact-copy-share>' +
        icon("file") +
        esc(t("contactShareCopy")) +
        "</button></div></section></div></div>";

      const area = $("[data-contact-message]", body);
      const status = $("[data-contact-status]", body);
      const shareTo = $("[data-contact-to]", body);
      const shareSubject = $("[data-contact-share-subject]", body);
      const shareArea = $("[data-contact-share-message]", body);
      const savedDraft = store.get(DRAFT_KEY, "");
      area.value = typeof savedDraft === "string" ? savedDraft : "";
      shareSubject.value = t("contactShareSubject");
      shareArea.value = shareMessage();
      let saveTimer = null;
      let isSending = false;
      const SEND_COOLDOWN_MS = 2000;
      let lastSendTime = 0;

      function counts() {
        const count = $("[data-contact-count]", body);
        if (count) count.textContent = area.value.length + " / " + MAILTO_BODY_LIMIT + " " + t("contactChars");
      }

      function saveDraft() {
        store.set(DRAFT_KEY, area.value);
        if (status) status.textContent = t("contactDraftSaved");
      }

      function scheduleSave() {
        clearTimeout(saveTimer);
        if (status) status.textContent = "";
        saveTimer = setTimeout(saveDraft, 400);
      }

      function updateTabs() {
        $$("[data-contact-tab]", body).forEach((btn) => {
          const on = btn.dataset.contactTab === state.tab;
          btn.setAttribute("aria-selected", on ? "true" : "false");
          btn.tabIndex = on ? 0 : -1;
        });
        $$("[data-contact-panel]", body).forEach((panel) => {
          panel.classList.toggle("hidden", panel.dataset.contactPanel !== state.tab);
        });
      }

      area.addEventListener("input", () => {
        counts();
        scheduleSave();
      });

      const tabs = $$("[data-contact-tab]", body);
      const tablist = $(".contact-tabs", body);
      tabs.forEach((btn) =>
        btn.addEventListener("click", () => {
          state.tab = btn.dataset.contactTab;
          updateTabs();
        })
      );
      if (tablist) {
        tablist.addEventListener("keydown", (e) => {
          if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
          e.preventDefault();
          const i = Math.max(0, tabs.findIndex((b) => b.dataset.contactTab === state.tab));
          let n = i;
          if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
          else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
          else if (e.key === "Home") n = 0;
          else n = tabs.length - 1;
          state.tab = tabs[n].dataset.contactTab;
          updateTabs();
          tabs[n].focus();
        });
      }

      $$("[data-contact-subject-value]", body).forEach((btn) =>
        btn.addEventListener("click", () => {
          const subject = $("[data-contact-subject]", body);
          if (subject) subject.value = quick[Number(btn.dataset.contactSubjectValue)] || "";
        })
      );

      $("[data-contact-copy-email]", body).addEventListener("click", () => copyText(EMAIL, "contactEmailCopied", body));

      $("[data-contact-copy-message]", body).addEventListener("click", () => {
        const text = writeMessage(body);
        if (!text) {
          toast(t("contactEmptyMessage"), "info");
          return;
        }
        copyText(text, "contactMessageCopied", body);
      });

      $("[data-contact-send]", body).addEventListener("click", () => {
        if (isSending) return;
        const now = Date.now();
        if (now - lastSendTime < SEND_COOLDOWN_MS) return;
        const text = writeMessage(body);
        if (!text) {
          toast(t("contactEmptyMessage"), "info");
          return;
        }
        const subject = $("[data-contact-subject]", body).value;
        if (subject.length > 200) {
          toast("Objet trop long (max 200 caractères)", "error");
          return;
        }
        if (text.length > 10000) {
          toast("Message trop long (max 10000 caractères)", "error");
          return;
        }
        const from = $("[data-contact-from]", body).value.trim();
        const btn = $("[data-contact-send]", body);
        if (btn) btn.disabled = true;
        isSending = true;
        lastSendTime = now;
        sendEmail({
          to_email: EMAIL,
          subject: subject || "Contact depuis portfolio",
          message: text,
          from_name: from || "Visiteur du portfolio",
          from_email: from || "noreply@portfolio",
          cc_email: ""
        }).finally(() => {
          isSending = false;
          if (btn) btn.disabled = false;
        });
      });

      $("[data-contact-clear]", body).addEventListener("click", () => {
        const prev = area.value;
        if (!prev) return;
        area.value = "";
        saveDraft();
        counts();
        if (Audio && typeof Audio.sfx === "function") Audio.sfx("close");
        toast(t("contactCleared"), "info", {
          label: t("undo"),
          fn: () => {
            area.value = prev;
            saveDraft();
            counts();
            toast(t("contactRestored"), "success");
          },
        });
      });

      shareTo.addEventListener("input", () => shareTo.removeAttribute("aria-invalid"));
      $("[data-contact-share-send]", body).addEventListener("click", () => {
        const to = shareTo.value;
        if (!isValidEmail(to)) {
          shareTo.setAttribute("aria-invalid", "true");
          toast(t("contactInvalidEmail"), "error");
          shareTo.focus();
          return;
        }
        const subject = shareSubject.value || "Partage de dossier";
        if (subject.length > 200) {
          toast("Objet trop long (max 200 caractères)", "error");
          return;
        }
        const message = shareArea.value;
        if (message.length > 10000) {
          toast("Message trop long (max 10000 caractères)", "error");
          return;
        }
        shareTo.removeAttribute("aria-invalid");
        const mailtoUrl = buildMailtoUrl({ to, subject, body: message });
        if (mailtoUrl) {
          openMailto(mailtoUrl);
          toast(t("contactShareOpened"), "success");
        } else {
          toast(t("contactInvalidEmail"), "error");
        }
      });
      $("[data-contact-copy-share]", body).addEventListener("click", () => copyText(shareArea.value, "contactMessageCopied", body));

      async function sendEmail(params) {
        if (typeof window === "undefined" || !window.emailjs) {
          toast(t("contactSendUnavailable"), "error");
          return;
        }
        try {
          await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, params);
          toast(t("contactSendSuccess"), "success");
        } catch (err) {
          console.error("EmailJS error:", err);
          toast(t("contactSendError") + " " + (err.text || err.message || t("contactSendUnknownError")), "error");
        }
      }

      sync = updateTabs;
      counts();
      updateTabs();
      return () => {
        clearTimeout(saveTimer);
        saveDraft();
      };
    },
  };
}
