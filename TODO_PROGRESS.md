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
- [x] **Bloc 9** : Éditeur `Notes` (`localStorage`, export `.txt`, compteur mots/caractères)
  - Preuve : `js/apps/notes.js` : autosave 400 ms, corbeille + Annuler, export blob · TDD B9 + Monkey 10k
- [x] **Bloc 10** : Jeu `Snake` (`<canvas>`, `SCORE`/`BEST`, isolation stricte du focus clavier)
  - Preuve : `js/apps/snake.js` + `getSnakeState()` · TDD B10 · Monkey focus isolation vert
- [x] **Bloc 11** : `Réglages` (thèmes, langue, perf, animations, sons UI) + `Liens` + Audit final complet
  - Preuve : `js/apps/{settings,links}.js`, `window.__OS__` unifié, `npm test` → TDD 29/29, Monkey 6/6, 0 erreur runtime (seeds 7, 132141718, 1907854751)
- [x] **Déploiement** : GitHub Pages (dépôt public `chelmooz/chelmooz.github.io`, branche `main`, `/ (root)`, `.nojekyll`)
  - Preuve : https://chelmooz.github.io/ — HTTP 200, `window.__OS__.ready === true`, version 1.0.0, 12 blocs, 8 apps au dock, GitHub API `api`, WebGL `webgl`, 0 erreur console
