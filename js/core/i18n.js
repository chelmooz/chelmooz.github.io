/**
 * js/core/i18n.js — Internationalisation FR/EN.
 * Clés pointées ("apps.profil") résolues dans les dictionnaires imbriqués.
 * Fallback : clé de langue courante → français → clé brute.
 */
export const DICTS = {
  fr: {
    search: "Recherche", clock: "Horloge", nowplaying: "En lecture", terminal: "Terminal", files: "Fichiers", projects: "Projets", links: "Liens",
    apps: { profil: "Profil", explorer: "Documents", terminal: "Terminal", music: "Musique", contact: "Contact", breach: "Breach Protocol", netbypass: "NetBypass", snake: "Snake", settings: "Réglages", links: "Liens" },
    open: "Ouvrir", close: "Fermer", minimize: "Réduire", maximize: "Agrandir", restore: "Restaurer",
    score: "Score", best: "Record", start: "Jouer", pause: "Pause", resume: "Reprendre", restart: "Rejouer", gameover: "Game Over",
    snakeHint: "Flèches / WASD · Espace = pause", newBest: "Nouveau record !",
    settings: "Réglages", theme: "Thème GLSL", language: "Langue", perf: "Performances", perfMax: "Qualité max", perfEco: "Éco",
    animations: "Animations", animAll: "Toutes", animReduced: "Réduites", sounds: "Sons de l'interface", volume: "Volume",
    glow: "Lueur", speed: "Vitesse", turbulence: "Turbulence", reset: "Réinitialiser", randomize: "Aléatoire",
    quality: "Niveau de qualité", on: "Activés", off: "Coupés", prev: "Précédent", next: "Suivant",
    profilRole: "AI Engineering · Dev Agentique · Cybersécurité", online: "Disponible · ouvert aux opportunités",
    viewProjects: "Voir les projets", github: "GitHub", parcours: "Parcours", stack: "Stack",
    p1: "Cybersécurité", p1d: "Systèmes Linux, hardening, analyse & diagnostic.",
    p2: "Développement Agentique", p2d: "Systèmes multi-agents, diagnostic autonome, orchestration.",
    p3: "AI Engineering", p3d: "IA locale, pipelines RAG, optimisation matérielle (AMD BC-250).",
    bio: "Ingénieur orienté IA locale et systèmes autonomes. Je construis des pipelines RAG, des clusters multi-agents et j'optimise le matériel pour faire tourner l'IA en local — du silicium au modèle.",
    cvTabsLabel: "Sections du profil", cvTabOverview: "Aperçu", cvTabCv: "CV", cvTabStack: "Stack & Méthode",
    cvRole: "AI Engineer · Développeur IA & Infrastructure", cvLocation: "Marseille · Télétravail / Présentiel · Permis B",
    cvDownload: "Télécharger le CV", cvCopyEmail: "Copier l'email", cvEmailCopied: "Email copié dans le presse-papiers",
    cvMetricTests: "Tests Pytest", cvMetricTestsVal: "830+", cvMetricGoNoGo: "Go/NoGo", cvMetricGoNoGoVal: "58 → 87/100",
    cvMetricRepos: "Repos publics", cvMetricReposVal: "7", cvMetricLocal: "100 % local", cvMetricLocalVal: "bare-metal",
    cvBio: "Ingénieur IA orienté systèmes locaux et autonomes : LLM, RAG (pgvector, Qdrant), multi-agents et API FastAPI en architecture Ports-Adaptateurs (SOLID). J'exploite Linux, Proxmox et des GPU NVIDIA & AMD pour faire tourner l'IA en local, du bare-metal au modèle.",
    cvExperience: "Expériences", cvEducation: "Formations", cvLanguages: "Langues", cvInfo: "Informations",
    cvInteractive: "Vue Interactive", cvPdf: "Document PDF", cvOpenPdf: "Ouvrir dans un onglet",
    cvPdfFallback: "Si le PDF ne s'affiche pas, utilisez « Ouvrir » ou « Télécharger ».", cvPdfTitle: "CV Michel Husson — PDF",
    cvBefree: "Befree — FTTH", cvBefreeDate: "Août – Nov. 2025", cvBefreeDesc: "Installation et raccordement fibre optique (FTTH).",
    cvFreight: "Affréteur / Helpdesk BtoB", cvFreightDate: "Avr. 2015 – Déc. 2025", cvFreightDesc: "Affrètement et support helpdesk BtoB.",
    cvTssr: "TSSR — Studi", cvTssrDate: "Fév. – Déc. 2025", cvSelfAI: "Auto-formation IA", cvSelfAIDate: "En continu",
    cvLogistics: "Logistique — Montpellier", cvLogisticsDate: "2020 – 2021", cvAfpa: "AFPA — Avignon", cvAfpaDate: "2015 – 2016",
    cvLanguagesValue: "Français · Anglais", cvInfoValue: "Permis B · Marseille · Télétravail / Présentiel",
    cvSkillsAI: "IA & Data", cvSkillsInfra: "Infra & Systèmes", cvSkillsDev: "Dev & Architecture", cvSkillsMethod: "Méthode",
    cvFeatured: "Projets phares", cvProjectJarvis: "JARVIS", cvProjectJarvisDesc: "Assistant local multi-agents",
    cvProjectProf: "Prof IA", cvProjectProfDesc: "Tuteur socratique & RAG pédagogique",
    cvProjectRag: "Cluster RAG multi-agents", cvProjectRagDesc: "Recherche vectorielle distribuée",
    cvProjectAgentic: "Agentic OS", cvProjectAgenticDesc: "Orchestration d'agents autonomes",
    cvProjectHomelab: "HomeLab IA", cvProjectHomelabDesc: "Proxmox, GPU & services locaux",
    cvProjectBc250: "AMD BC-250", cvProjectBc250Desc: "Optimisation IA sur matériel AMD",
    documents: "Documents", pictures: "Images", readme: "readme.md", githubProjects: "Projets GitHub", searchFiles: "Rechercher…",
    stars: "étoiles", forks: "forks", updated: "Mis à jour", viewRepo: "Voir le dépôt", back: "Retour", language2: "Langage",
    noResults: "Aucun résultat", help: "aide", dir: "dossier", file: "fichier",
    cancel: "Annuler", confirm: "Confirmer", undo: "Annuler l'action", closed: "Fenêtre fermée",
    trash: "Corbeille", trashEmpty: "Vider le bureau", trashMsg: "Fermer toutes les fenêtres ouvertes ?", allClosed: "Bureau vidé",
    cmdHelp: "Commandes disponibles", unknown: "commande introuvable", welcome: "Bienvenue sur chelmooz.os",
    typeHelp: "Tape 'help' pour la liste des commandes.", neofetch: "Profil système",
    playlist: "Playlist", nowPlaying: "En lecture", paused: "En pause",
    linksTitle: "Liens & dépôts", contact: "Contact", profile: "Profil GitHub",
    contactTabWrite: "M'écrire", contactTabShare: "Partager le dossier", contactTabsLabel: "Sections du contact",
    contactHeadline: "Un message, une opportunité, un échange technique.", contactRecipient: "Destinataire", contactCopy: "Copier",
    contactFrom: "Votre email / Nom (optionnel)", contactFromPlaceholder: "nom@exemple.com ou Prénom Nom",
    contactSubject: "Objet", contactSubjectPlaceholder: "Objet de votre message",
    contactSubjectJob: "Opportunité AI Engineering", contactSubjectTech: "Échange technique · RAG & Agents", contactSubjectHello: "Prise de contact",
    contactMessage: "Message", contactMessagePlaceholder: "Votre message…", contactChars: "caractères",
    contactSend: "Envoyer", contactCopyMessage: "Copier le message", contactClear: "Effacer",
    contactEmailCopied: "Email copié", contactMessageCopied: "Message copié", contactCleared: "Message effacé", contactRestored: "Message restauré",
    contactDraftSaved: "Brouillon enregistré", contactEmptyMessage: "Écrivez un message avant l'envoi.", contactInvalidEmail: "Adresse email invalide.",
    contactCorrespondent: "Email du correspondant", contactCorrespondentPlaceholder: "recruteur@entreprise.com",
    contactShareSubject: "Profil AI Engineering & Infrastructure IA locale — Michel Husson (chelmooz)",
    contactShareBody: "Bonjour,\n\nJe vous partage le dossier de Michel Husson, ingénieur orienté AI Engineering et infrastructure IA locale. Son travail couvre les LLM et le RAG local (pgvector, Qdrant), les systèmes multi-agents, FastAPI en architecture Ports-Adaptateurs/SOLID, avec 830+ tests Pytest, des audits Go/NoGo et une pratique bare-metal (AMD BC-250, GPU NVIDIA & AMD).\n\nVous trouverez ci-dessous son portfolio interactif, son CV complet et ses 7 dépôts GitHub.",
    contactShareLinks: "Liens utiles :", contactPortfolio: "Portfolio interactif", contactCvLink: "CV complet (PDF)",
    contactShareSend: "Préparer l'envoi", contactShareCopy: "Copier le message complet", contactDownloadCv: "Télécharger le CV (PDF)",
    contactShareHint: "Message prérempli et modifiable.", contactSignoff: "Bien cordialement,\nMichel Husson — chelmooz",
    contactShareOpened: "Client mail ouvert avec le partage prérempli",
    contactSubjectTooLong: "Objet trop long (max 200 caractères)", contactMessageTooLong: "Message trop long (max 10000 caractères)",
    contactSendSuccess: "Email envoyé avec succès", contactSendError: "Échec de l'envoi :", contactSendUnknownError: "erreur inconnue", contactSendUnavailable: "Service d'envoi non disponible",
    spotlightPlaceholder: "Rechercher apps, projets, commandes…", spotApps: "Applications", spotProjects: "Projets", spotCommands: "Commandes",
    langName: "Français", settingsDesc: "Personnalise le bureau, le fond et le son.",
    breachProtocol: "BREACH PROTOCOL", breachHint: "Clic ou flèches pour sélectionner · Espace = pause/reprendre · R = nouvelle partie",
    breachDifficulty: "NIVEAU", breachDiffEasy: "FACILE", breachDiffNormal: "NORMAL", breachDiffHard: "DIFFICILE",
    breachTime: "TEMPS", breachScore: "SCORE", breachBuffer: "BUFFER", breachTarget: "CIBLE",
    breachCompleted: "VALIDÉE", breachPending: "EN ATTENTE", breachSuccess: "PIRATAGE RÉUSSI",
    netbypassProtocol: "NETBYPASS", netbypassHint: "Clic sur un nœud pour le pivoter · Flèches = naviguer · Entrée = pivoter · Espace = pause · R = rejouer",
    netbypassLevel: "NIVEAU", netbypassDiffEasy: "FACILE", netbypassDiffNormal: "NORMAL", netbypassDiffHard: "DIFFICILE",
    netbypassTime: "TEMPS", netbypassMoves: "COUPS", netbypassTargets: "CIBLES",
    netbypassBest: "MEILLEUR",
    desktopCv: "CV Michel Husson", desktopCvDesc: "PDF — Parcours, Stack & Méthode",
    desktopJarvis: "JARVIS", desktopJarvisDesc: "Assistant local multi-agents (MD)",
    desktopMaieutik: "maieutik", desktopMaieutikDesc: "Génération de code Rust via LLM (RS)",
    desktopStartHere: "START_HERE", desktopStartHereDesc: "Bienvenue &amp; commandes clés (MD)",
    desktopBadgePdf: "PDF", desktopBadgeMd: "MD", desktopBadgeRs: "RS",
    themeNames: { nebula: "Nebula", ember: "Ember", abyss: "Abyss", acid: "Acid", mono: "Mono" },
  },
  en: {
    search: "Search", clock: "Clock", nowplaying: "Now playing", terminal: "Terminal", files: "Files", projects: "Projects", links: "Links",
    apps: { profil: "Profile", explorer: "Documents", terminal: "Terminal", music: "Music", contact: "Contact", breach: "Breach Protocol", netbypass: "NetBypass", snake: "Snake", settings: "Settings", links: "Links" },
    open: "Open", close: "Close", minimize: "Minimize", maximize: "Maximize", restore: "Restore",
    score: "Score", best: "Best", start: "Play", pause: "Pause", resume: "Resume", restart: "Restart", gameover: "Game Over",
    snakeHint: "Arrows / WASD · Space = pause", newBest: "New best!",
    settings: "Settings", theme: "GLSL Theme", language: "Language", perf: "Performance", perfMax: "Max quality", perfEco: "Eco",
    animations: "Animations", animAll: "All", animReduced: "Reduced", sounds: "UI sounds", volume: "Volume",
    glow: "Glow", speed: "Speed", turbulence: "Turbulence", reset: "Reset", randomize: "Randomize",
    quality: "Quality level", on: "On", off: "Off", prev: "Previous", next: "Next",
    profilRole: "AI Engineering · Agentic Dev · Cybersecurity", online: "Available · open to opportunities",
    viewProjects: "View projects", github: "GitHub", parcours: "Journey", stack: "Stack",
    p1: "Cybersecurity", p1d: "Linux systems, hardening, analysis & diagnostics.",
    p2: "Agentic Development", p2d: "Multi-agent systems, autonomous diagnostics, orchestration.",
    p3: "AI Engineering", p3d: "Local AI, RAG pipelines, hardware optimization (AMD BC-250).",
    bio: "Engineer focused on local AI and autonomous systems. I build RAG pipelines, multi-agent clusters and optimize hardware to run AI locally — from silicon to model.",
    cvTabsLabel: "Profile sections", cvTabOverview: "Overview", cvTabCv: "CV", cvTabStack: "Stack & Method",
    cvRole: "AI Engineer · AI & Infrastructure Developer", cvLocation: "Marseille · Remote / On-site · Driving licence",
    cvDownload: "Download CV", cvCopyEmail: "Copy email", cvEmailCopied: "Email copied to clipboard",
    cvMetricTests: "Pytest tests", cvMetricTestsVal: "830+", cvMetricGoNoGo: "Go/NoGo", cvMetricGoNoGoVal: "58 → 87/100",
    cvMetricRepos: "Public repos", cvMetricReposVal: "7", cvMetricLocal: "100% local", cvMetricLocalVal: "bare-metal",
    cvBio: "AI engineer focused on local and autonomous systems: LLMs, RAG (pgvector, Qdrant), multi-agent systems and FastAPI APIs using a Ports & Adapters (SOLID) architecture. I run Linux, Proxmox and NVIDIA & AMD GPUs to keep AI local — from bare metal to model.",
    cvExperience: "Experience", cvEducation: "Education", cvLanguages: "Languages", cvInfo: "Information",
    cvInteractive: "Interactive view", cvPdf: "PDF document", cvOpenPdf: "Open in a tab",
    cvPdfFallback: "If the PDF does not display, use “Open” or “Download”.", cvPdfTitle: "Michel Husson — CV PDF",
    cvBefree: "Befree — FTTH", cvBefreeDate: "Aug – Nov 2025", cvBefreeDesc: "Fibre optic installation and connection (FTTH).",
    cvFreight: "Freight coordinator / B2B Helpdesk", cvFreightDate: "Apr 2015 – Dec 2025", cvFreightDesc: "Freight operations and B2B helpdesk support.",
    cvTssr: "TSSR — Studi", cvTssrDate: "Feb – Dec 2025", cvSelfAI: "Self-taught AI", cvSelfAIDate: "Ongoing",
    cvLogistics: "Logistics — Montpellier", cvLogisticsDate: "2020 – 2021", cvAfpa: "AFPA — Avignon", cvAfpaDate: "2015 – 2016",
    cvLanguagesValue: "French · English", cvInfoValue: "Driving licence · Marseille · Remote / On-site",
    cvSkillsAI: "AI & Data", cvSkillsInfra: "Infra & Systems", cvSkillsDev: "Dev & Architecture", cvSkillsMethod: "Method",
    cvFeatured: "Featured projects", cvProjectJarvis: "JARVIS", cvProjectJarvisDesc: "Local multi-agent assistant",
    cvProjectProf: "AI Tutor", cvProjectProfDesc: "Socratic tutor & educational RAG",
    cvProjectRag: "Multi-agent RAG cluster", cvProjectRagDesc: "Distributed vector search",
    cvProjectAgentic: "Agentic OS", cvProjectAgenticDesc: "Autonomous agent orchestration",
    cvProjectHomelab: "AI HomeLab", cvProjectHomelabDesc: "Proxmox, GPUs & local services",
    cvProjectBc250: "AMD BC-250", cvProjectBc250Desc: "AI optimization on AMD hardware",
    documents: "Documents", pictures: "Pictures", readme: "readme.md", githubProjects: "GitHub Projects", searchFiles: "Search…",
    stars: "stars", forks: "forks", updated: "Updated", viewRepo: "View repository", back: "Back", language2: "Language",
    noResults: "No results", help: "help", dir: "folder", file: "file",
    cancel: "Cancel", confirm: "Confirm", undo: "Undo", closed: "Window closed",
    trash: "Trash", trashEmpty: "Empty desktop", trashMsg: "Close all open windows?", allClosed: "Desktop cleared",
    cmdHelp: "Available commands", unknown: "command not found", welcome: "Welcome to chelmooz.os",
    typeHelp: "Type 'help' for the command list.", neofetch: "System profile",
    playlist: "Playlist", nowPlaying: "Now playing", paused: "Paused",
    linksTitle: "Links & repositories", contact: "Contact", profile: "GitHub profile",
    contactTabWrite: "Write to me", contactTabShare: "Share the profile", contactTabsLabel: "Contact sections",
    contactHeadline: "A message, an opportunity, a technical exchange.", contactRecipient: "Recipient", contactCopy: "Copy",
    contactFrom: "Your email / name (optional)", contactFromPlaceholder: "name@example.com or First Last",
    contactSubject: "Subject", contactSubjectPlaceholder: "Message subject",
    contactSubjectJob: "AI Engineering opportunity", contactSubjectTech: "Technical exchange · RAG & Agents", contactSubjectHello: "Say hello",
    contactMessage: "Message", contactMessagePlaceholder: "Your message…", contactChars: "characters",
    contactSend: "Send", contactCopyMessage: "Copy message", contactClear: "Clear",
    contactEmailCopied: "Email copied", contactMessageCopied: "Message copied", contactCleared: "Message cleared", contactRestored: "Message restored",
    contactDraftSaved: "Draft saved", contactEmptyMessage: "Write a message before sending.", contactInvalidEmail: "Invalid email address.",
    contactCorrespondent: "Recipient email", contactCorrespondentPlaceholder: "recruiter@company.com",
    contactShareSubject: "AI Engineering & Local AI Infrastructure Profile — Michel Husson (chelmooz)",
    contactShareBody: "Hello,\n\nI'm sharing Michel Husson's profile: an engineer focused on AI Engineering and local AI infrastructure. His work covers LLMs and local RAG (pgvector, Qdrant), multi-agent systems, FastAPI with a Ports & Adapters/SOLID architecture, 830+ Pytest tests, Go/NoGo audits, and bare-metal practice (AMD BC-250, NVIDIA & AMD GPUs).\n\nBelow are his interactive portfolio, full CV and 7 public GitHub repositories.",
    contactShareLinks: "Useful links:", contactPortfolio: "Interactive portfolio", contactCvLink: "Full CV (PDF)",
    contactShareSend: "Prepare email", contactShareCopy: "Copy full message", contactDownloadCv: "Download CV (PDF)",
    contactShareHint: "Message prefilled and editable.", contactSignoff: "Best regards,\nMichel Husson — chelmooz",
    contactShareOpened: "Mail client opened with prefilled share",
    contactSubjectTooLong: "Subject too long (max 200 characters)", contactMessageTooLong: "Message too long (max 10000 characters)",
    contactSendSuccess: "Email sent successfully", contactSendError: "Failed to send:", contactSendUnknownError: "unknown error", contactSendUnavailable: "Sending service unavailable",
    spotlightPlaceholder: "Search apps, projects, commands…", spotApps: "Applications", spotProjects: "Projects", spotCommands: "Commands",
    langName: "English", settingsDesc: "Customize the desktop, background and sound.",
    breachProtocol: "BREACH PROTOCOL", breachHint: "Click or arrows to select · Space = pause/resume · R = new game",
    breachDifficulty: "LEVEL", breachDiffEasy: "EASY", breachDiffNormal: "NORMAL", breachDiffHard: "HARD",
    breachTime: "TIME", breachScore: "SCORE", breachBuffer: "BUFFER", breachTarget: "TARGET",
    breachCompleted: "COMPLETED", breachPending: "PENDING", breachSuccess: "BREACH SUCCESSFUL",
    netbypassProtocol: "NETBYPASS", netbypassHint: "Click a node to rotate · Arrows = navigate · Enter = rotate · Space = pause · R = replay",
    netbypassLevel: "LEVEL", netbypassDiffEasy: "EASY", netbypassDiffNormal: "NORMAL", netbypassDiffHard: "HARD",
    netbypassTime: "TIME", netbypassMoves: "MOVES", netbypassTargets: "TARGETS",
    netbypassBest: "BEST",
    desktopCv: "Michel Husson CV", desktopCvDesc: "PDF — Journey, Stack &amp; Method",
    desktopJarvis: "JARVIS Assistant", desktopJarvisDesc: "Local Multi-Agent Assistant (MD)",
    desktopMaieutik: "maieutik Project", desktopMaieutikDesc: "Rust Code Generation via LLM (RS)",
    desktopStartHere: "START_HERE.md", desktopStartHereDesc: "Welcome &amp; Key Commands (MD)",
    desktopBadgePdf: "PDF File", desktopBadgeMd: "MD File", desktopBadgeRs: "RS File",
    themeNames: { nebula: "Nebula", ember: "Ember", abyss: "Abyss", acid: "Acid", mono: "Mono" },
  },
};

function resolve(dict, key) {
  let v = dict;
  for (const part of String(key).split(".")) {
    if (v == null) return undefined;
    v = v[part];
  }
  return v;
}

export function createI18n(options = {}) {
  const dicts = options.dicts ?? DICTS;
  const fallbackLang = options.fallbackLang ?? "fr";
  let lang = options.initial && dicts[options.initial] ? options.initial : fallbackLang;

  function t(key, langOverride) {
    const useLang = langOverride && dicts[langOverride] ? langOverride : lang;
    let value = resolve(dicts[useLang], key);
    if (value == null) value = resolve(dicts[fallbackLang], key);
    return value == null ? key : value;
  }

  return {
    t,
    get lang() {
      return lang;
    },
    setLang(next) {
      if (dicts[next]) lang = next;
      return lang;
    },
    hasLang(l) {
      return !!dicts[l];
    },
    dicts,
  };
}
