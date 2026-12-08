# TODO_PROGRESS.md — Avancement Interactif

> Légende : `[ ]` À faire · `[~]` En cours · `[x]` Validé (TDD + Monkey + Review OK)

- [x] **Bloc 0** : Initialisation arborescence, `AGENT.md`, `MEMORY.md`, `TODO_PROGRESS.md`, runner TDD & Monkey
  - Preuve : RED 10 échecs attendus → GREEN 12/12 TDD · Monkey 0 FAIL, 0 erreur runtime (scénarios sans cible en SKIP)
- [x] **Bloc 1** : Core (`EventBus`, `VFS`, `GitHub Loader chelmooz` + fallback, `i18n FR/EN`, `Storage`)
  - Preuve : `js/core/{eventBus,storage,i18n,repoData,githubLoader,vfs}.js` · TDD B1 : EventBus/Storage/i18n/VFS (chemins `~`) + 7 dépôts OK
- [x] **Bloc 2** : Fond WebGL GLSL audio-réactif (5 thèmes + mode Qualité/Éco + fallback CSS)
  - Preuve : `js/core/glslEngine.js` (fbm nebula, uniforms uTime/uRes/uBass/uGlow/uSpeed/uTurb/uA/uB/uC, fallback `glsl-fallback`) · TDD B2 vert
- [x] **Bloc 3** : Shell Bureau OS (`Topbar`, `Desktop Icons`, `Dock macOS` magnification, `Window Manager`)
  - Preuve : `js/ui/{shell,windowManager}.js` · 8 `[data-dock-app]`, `[data-topbar-action]`, `[data-desktop-icon]`, 1 fenêtre/app (TDD B3)
- [x] **Bloc 4** : Widgets Bureau (`Horloge` + `En lecture` avec égaliseur)
  - Preuve : widgets `#clock`, `#wc-time`, `#wn-eq i` montés et alimentés par `glsl:frame` (TDD B4)
- [x] **Bloc 5** : Application `Profil` (CV professionnel AI Engineering / Dev Agentique / Cybersécu)
  - Preuve : `js/apps/profil.js` : identité `chelmooz`, parcours 3 étapes, ≥ 5 chips stack (TDD B5)
- [x] **Bloc 6** : Explorateur `Documents` / `Pictures` + visionneuse `readme.md` (projets GitHub)
  - Preuve : `js/apps/explorer.js` : 4 vues, fiches projets depuis le VFS partagé (TDD B6)
- [x] **Bloc 7** : Terminal Linux émulé (`kash`) connecté au VFS + commandes + autocomplétion
  - Preuve : `js/apps/terminal.js` : `data-terminal-input/output`, `help` OK, XSS `<script>` inerte (TDD B7 + Monkey)
- [x] **Bloc 8** : Lecteur Audio façon Winamp (`Music`) synchronisé avec Topbar, Widget et GLSL
  - Preuve : `js/core/audioEngine.js` (5 pistes génératives Web Audio) + `js/apps/music.js` · TDD B8 vert
- [x] **Bloc 9** : Éditeur `Notes` (`localStorage`, export `.txt`, compteur mots/caractères) — remplacé par `Contact / Mail` au Bloc 13
  - Preuve historique : `js/apps/notes.js` : autosave 400 ms, corbeille + Annuler, export blob · TDD B9 + Monkey 10k
- [x] **Bloc 10** : Jeu `Snake` (`<canvas>`, `SCORE`/`BEST`, isolation stricte du focus clavier) — remplacé par `Breach Protocol` au Bloc 14
  - Preuve historique : `js/apps/snake.js` + `getSnakeState()` · TDD B10 · Monkey focus isolation vert
- [x] **Bloc 11** : `Réglages` (thèmes, langue, perf, animations, sons UI) + `Liens` + Audit final complet
  - Preuve : `js/apps/{settings,links}.js`, `window.__OS__` unifié, `npm test` → TDD 29/29, Monkey 6/6, 0 erreur runtime (seeds 7, 132141718, 1907854751)
- [x] **Bloc 12** : Intégration CV PDF + Profil 3 onglets (`Aperçu` / `CV` / `Stack & Méthode`), VFS Documents, commande terminal `cv`, options génériques `WM.open(appId, opts)`
   - Preuve : `assets/CV_Michel_Husson_nov_26.pdf` (89 774 octets) ; VFS `~/Documents/CV_Michel_Husson.pdf` (`meta.kind=pdf`) ; clic Explorateur → Profil onglet CV mode PDF ; `WM.open("profil",{tab:"cv",view:"pdf"})` ; parité i18n FR/EN ; téléphone absent du DOM ; `npm test` → TDD 37/37, Monkey 6/6, 0 erreur runtime
- [x] **Déploiement** : GitHub Pages (dépôt public `chelmooz/chelmooz.github.io`, branche `main`, `/ (root)`, `.nojekyll`)
   - Preuve : https://chelmooz.github.io/ — HTTP 200, `window.__OS__.ready === true`, version 1.0.0, 12 blocs, 8 apps au dock, GitHub API `api`, WebGL `webgl`, 0 erreur console
- [x] **Bloc 13** : Remplacement de `Notes` par `Contact / Mail` (2 onglets ARIA, brouillon `contactDraft`, partage du dossier avec CC, `buildMailtoUrl` pur et sécurisé)
   - Preuve : `js/apps/contact.js` (`buildMailtoUrl`, validation emails, anti-CRLF, body ≤ 1800 + `…`) ; dock/registry `contact` ; terminal `mail`/`contact` ; i18n FR/EN ; `notes.js` supprimé ; TDD B13 5 tests ; `npm test` → TDD 41/41, Monkey 6/6, 0 erreur runtime (seed 1613231762)
- [x] **Bloc 14** : Remplacement de `Snake` par `Breach Protocol` (matrice hexadécimale, buffer alterné, 3 séquences cibles, 3 difficultés aléatoires, score persistant, API de debug)
   - Preuve : `js/apps/breach.js` (génération solvable, buffer alterné ligne/colonne, 3 séquences, 3 difficultés, score persistant, `getBreachState()`) ; dock/registry `breach` ; terminal `breach` ; i18n FR/EN ; `snake.js` supprimé ; TDD B10/B14 · Monkey focus isolation vert ; `npm test` → TDD 57/57, Monkey 6/6, 0 erreur runtime
- [x] **Bloc 15** : Reconstruction Breach Protocol & NetBypass (NETTECH / ctOS)
   - Preuve : `js/apps/breach.js` (matrices 5×5/6×6/7×7, 3 difficultés EASY/NORMAL/HARD distinctes, navigation clavier complète, focus `.focused`, animations `pulse-select`/`daemon-install`, HUD NETTECH) ; `js/apps/netBypass.js` (3 missions, SVG 960×470, navigation spatiale clavier, Échap pause, TSSR réel DHCP/VLAN/ACL/VPN/TTL, feedback visuel `.visited`/`.active`/`.focused`) ; `css/games-rebuild.css` (NETTECH jaune/vert, ctOS cyan/bleu, responsive) ; `npm test` → TDD 69/69, Monkey 6/6, 0 erreur runtime, viewports 375/768/1280/1920 sans débordement
