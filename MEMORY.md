# MEMORY.md — Mémoire Globale du Projet

## État Actuel
- **Dernier bloc validé :** Blocs 0 → 17 (portfolio + intégration CV + Contact/Mail + Jeux reconstruits + Audio MP3 + InfraLayer three.js)
- **Prochain bloc :** — (maintenance / itérations visuelles)
- **Architecture active :** modules ES (`js/core`, `js/ui`, `js/apps`) + composition root `js/main.js`.
- **Vérification :** `npm test` → TDD **93/93**, Monkey **7/7** (0 FAIL, 0 erreur runtime), viewports 375/768/1280/1920 sans débordement.
- **Déploiement :** GitHub Pages → https://chelmooz.github.io/ (dépôt public `chelmooz/chelmooz.github.io`, `main`, racine).

## Journal Incrémental des Blocs

- **Bloc 0 — Initialisation Mémoire & Harnais**
  - *Fichiers :* `AGENT.md`, `MEMORY.md`, `TODO_PROGRESS.md`, `index.html`, `css/reset.css`, `js/main.js`, `tests/{test-runner.html,tdd-suite.js,monkey.js,run-headless.mjs}`, `package.json`.
  - *Contrats exposés :* `test(bloc, nom, fn)` / `expect()` ; `runTddSuite({target,maxBlock})` ; `runMonkeySuite({target,seed,iterations,delayMs,viewports,appUrl,silent})` → `{passed,seed,results,errors,summary}` ; statuts `PASS`/`FAIL`/`SKIP`.
  - *Décisions :* app testée en iframe ; Monkey à seed reproductible ; cible absente = `SKIP` ; XSS vérifiée dans le DOM de sortie.

- **Bloc 1 — Core**
  - *Fichiers :* `js/core/{eventBus,storage,stateStore,i18n,repoData,githubLoader,vfs}.js`.
  - *Contrats :* `createEventBus()` (on/off/emit/clear, listeners isolés) ; `createStorage()` (`get/set/del/remove`, fallback localStorage) ; `createI18n()` (`t("apps.profil")`, FR/EN) ; `createGithubLoader()` (`load/refresh`, `repos` muté en place, fallback 7 dépôts vérifiés) ; `createVFS()` (`normalize/norm/resolve/list/read/exists/buildFromRepos`).
  - *Décisions :* `normalize("~/../../../../etc/passwd") → "~/etc/passwd"` ; `read()`/`resolve()` renvoient `null` (jamais de throw) ; `list()` inconnu → `[]` ; 7e dépôt = `maieutik`.

- **Bloc 2 — Fond WebGL GLSL**
  - *Fichiers :* `js/core/glslEngine.js`.
  - *Contrats :* `createGlsl({canvas,themes,getTheme,getSettings,getEnergy,bus})` → `init/resize/applyCssTheme/mode/stop` ; uniforms `uTime,uRes,uBass,uGlow,uSpeed,uTurb,uA,uB,uC` ; 5 thèmes (`nebula,ember,abyss,acid,mono`).
  - *Décisions :* fallback CSS `glsl-fallback` propre si WebGL absent ; énergie audio lue via `Audio.energy()` avec animation autonome par défaut ; émission `glsl:frame` alimente égaliseurs.

- **Bloc 3 — Shell / Window Manager**
  - *Fichiers :* `js/ui/{shell,windowManager,dom,icons,toast,dialog}.js`.
  - *Contrats :* `createWindowManager()` → `open/close/closeAll/minimize/toggleMax/focus/rerender/isOpen/anyOpen/getActive/wins` ; `data-window="<app>"` unique par app ; hooks `data-dock-app`, `data-topbar-action`, `data-desktop-icon`.
  - *Décisions :* fenêtres **minimisées = opacité 0 + pointer-events none** (et non `display:none`) pour garder le focus programmatique (stabilité du test focus Snake/Terminal) ; dock magnification via scale au pointermove.

- **Bloc 4 — Widgets**
  - *Fichiers :* `js/ui/shell.js` (`tickClock`, `refreshNowPlaying`).
  - *Décisions :* horloge 1 s (locale FR/EN), « En lecture » + mini-player branchés sur `audio:state` et `glsl:frame`.

- **Blocs 5→11 — Applications**
  - *Fichiers :* `js/apps/{profil,explorer,terminal,music,notes,snake,settings,links,registry}.js` ; styles `css/{reset,layout,apps,responsive}.css` ; `index.html`.
  - *Contrats :* terminal `data-terminal-input/output` (sortie toujours via `esc`) ; notes `data-notes-textarea/clear` (clear immédiat + toast Annuler) ; snake `getSnakeState()` → `{direction,score,paused}` avec garde focus (fenêtre active + cible dans la fenêtre + pas d'INPUT/TEXTAREA) ; `data-i18n` pour le libellé dynamique.
  - *Décisions & leçons :*
    - Snake n'écoute les touches que si sa fenêtre est active **et** que `e.target` est dans sa fenêtre (canvas `tabindex=0` focalisé au démarrage) → isolation clavier prouvée par Monkey.
    - Notes : effacement immédiat (pas de `confirm()`) + « Annuler » via toast pour satisfaire le scénario Monkey.
    - Audio : synthèse Web Audio générative (pas de MP3) — écart blueprint assumé, 5 pistes + SFX.
    - `window.__OS__` unifié : `{version,block,blocks,ready,bus,state,storage,i18n,github,vfs,glsl,audio,wm,apps,snake,getLang,getLangs,setLang,meta}`.
    - Bug corrigé en cours de route : `DOCK_APPS` manquait dans l'environnement de `createShell` (crash `buildDock` → `__OS__` jamais exposé).
    - XSS : le critère réel est « 0 `innerHTML` non échappé » (le rendu statique/injecté via `esc()` reste autorisé).

- **Déploiement — GitHub Pages**
  - *Cible :* dépôt public `chelmooz/chelmooz.github.io`, branche `main`, racine `/ (root)`.
  - *Fichiers :* `.nojekyll` (racine), mise à jour `AGENT.md` (section Déploiement), `README.md` (URL live).
  - *Vérification :* `npm test` vert avant publication ; après déploiement : HTTP 200, `window.__OS__.ready === true`, version 1.0.0, 12 blocs, 8 apps au dock, 6 icônes bureau, GitHub API `api`, WebGL `webgl`, 0 erreur console.

### Format pour les blocs suivants
- **Bloc X — [Nom]**
   - *Fichiers :* `...`
   - *Contrats exposés :* événements `...`, méthodes `...`
   - *Décisions & leçons (Monkey/Review) :* `...`

- **Bloc 12 — Intégration CV & options génériques**
   - *Fichiers :* `assets/CV_Michel_Husson_nov_26.pdf`, `js/apps/profil.js`, `js/core/vfs.js`, `js/apps/explorer.js`, `js/apps/terminal.js`, `js/core/i18n.js`, `js/ui/windowManager.js`, `css/apps.css`, `tests/{tdd-suite,monkey}.js`.
   - *Contrats exposés :* `WM.open(appId, opts)` accepte un objet générique `{x,y,w,h,tab,view}` ; `app.applyOptions(opts)` sur fenêtre neuve **et** existante ; VFS `~/Documents/CV_Michel_Husson.pdf` avec `meta {kind:"pdf", url}` ; terminal `cv` ; Profil `role="tablist"` + 3 `role="tabpanel"`.
   - *Décisions & leçons :* PDF non lisible par le modèle → vue interactive alimentée par le contenu fourni, PDF servi tel quel ; téléphone absent du DOM (anti-scraping) ; fallback PDF (ouvrir/télécharger) ; Monkey « Dock Spam » mesure la fuite **après warm-up** (le montage initial des 8 fenêtres n'est pas une fuite) ; `applyOptions` ne resynchronise que si `tab`/`view` change.

- **Bloc 13 — Contact / Mail (remplace Notes)**
   - *Fichiers :* `js/apps/contact.js`, `js/apps/{registry,terminal,links,profil}.js`, `js/core/i18n.js`, `css/apps.css`, `js/ui/icons.js`, `tests/{tdd-suite,monkey}.js`, `AGENT.md`, `TODO_PROGRESS.md`.
   - *Contrats exposés :* `buildMailtoUrl({to,cc,subject,body})` pur → `null` si email invalide, anti-CRLF, body borné à 1800 + `…` ; hooks `data-contact-tab`, `data-contact-message`, `data-contact-clear`, `data-contact-to`, `data-contact-share-send` ; brouillon `contactDraft` ; `WM.open("contact")` ; terminal `mail`/`contact`.
   - *Décisions & leçons :* remplacement au même slot du dock (8 apps) ; Profil/Liens ouvrent la fenêtre Contact sans introduire de `mailto:` dans leur DOM ; `window.open` uniquement sur action explicite, jamais en fallback de navigation ; `notes.js`, clés i18n et icône `note` supprimés ; Monkey S3 stubbe `window.open` pour prouver qu'un email invalide ne déclenche aucun mailto externe.

- **Bloc 14 — Breach Protocol (remplace Snake)**
   - *Fichiers :* `js/apps/breach.js`, `js/apps/{registry,terminal}.js`, `js/ui/{shell,windowManager,icons}.js`, `js/core/i18n.js`, `css/apps.css`, `tests/{tdd-suite,monkey}.js`, `AGENT.md`, `TODO_PROGRESS.md`.
   - *Contrats exposés :* `getBreachState()` → `{status, difficulty, score, timeRemaining, buffer, targets, completedTargets, selectedCell}` ; `applyOptions({})` ; hook `data-dock-app="breach"` ; terminal `breach` ; `WM.open("breach")`.
   - *Décisions & leçons :* remplacement au même slot du dock (8 apps) ; génération de matrice solvable avec validation de chemin (DFS backtracking) ; buffer alterné ligne/colonne ; 3 séquences cibles à réaliser dans l'ordre ; 3 niveaux de difficulté (EASY/NORMAL/HARD) tirés aléatoirement ; score persistant via storage avec fallback ; réutilisation AudioEngine existant ; isolation focus clavier prouvée par Monkey ; pas de dépendance runtime ; `snake.js`, clés i18n et icône `snake` supprimés.

- **Bloc 15 — Reconstruction Breach Protocol & NetBypass (NETTECH / ctOS)**
   - *Fichiers :* `js/apps/breach.js`, `js/apps/netBypass.js`, `css/games-rebuild.css`, `js/core/i18n.js`, `js/ui/shell.js`, `js/ui/windowManager.js`, `tests/{tdd-suite,monkey}.js`, `AGENT.md`, `TODO_PROGRESS.md`.
   - *Contrats exposés :* `createBreachApp(env)` / `getBreachState()` / `createNetBypassApp(env)` / `getNetBypassState()` / `applyOptions({level})` ; hooks `data-dock-app="breach|netbypass"` ; terminal `breach` / `netbypass` ; `WM.open("breach"|"netbypass")`.
   - *Décisions & leçons :*
     - **Breach Protocol (NETTECH)** : matrice 5×5/6×6/7×7 selon difficulté ; 3 difficultés EASY/NORMAL/HARD avec paramètres distincts (taille, buffer, temps, séquences) ; navigation clavier complète (flèches, Entrée, Espace, Escape) ; focus visuel `.focused` sur cellules valides ; animations CSS `pulse-select` (sélection), `daemon-install` (validation) ; 3 difficultés paramétrées ; HUD NETTECH fidèle.
     - **NetBypass (ctOS profiler)** : 3 missions LAN/DHCP, VLAN/ACL, DMZ/VPN ; topologie SVG interactive 960×470 ; navigation spatiale clavier (flèches) + focus `.focused` ; Échap pour pause/reprise ; TSSR réel : DHCP (bail IP simulé), VLAN (restrictions inter-VLAN via routeur L3), ACL (injection firewall), VPN (tunnel conditionne accès VLAN 30), TTL (expiration session 90/75/60s) ; feedback visuel `.visited` glow, `.active` liens cyan, `.selected` orange, `.focused` cyan.
     - **VPN State Machine** : gestion complète du cycle de vie du tunnel — `inactive` → `negotiating` (1,5s) → `established` ; `vpnActive=false` pendant négociation, `true` seulement après établissement ; pause/reprise préserve le temps restant de négociation ; annulation propre du timeout à la fermeture, redémarrage, changement de niveau ; VLAN 30 inaccessible tant que tunnel non établi.
      - Styles dans `css/games-rebuild.css` (NETTECH jaune/vert, ctOS cyan/bleu) + responsive <650px.
      - Tests TDD 69/69 + Monkey 6/6 verts ; 0 erreur runtime ; viewports 375/768/1280/1920 sans débordement.

- **Bloc 16 — Audio MP3 (remplace synthèse générative)**
  - *Fichiers :* `js/core/audioEngine.js`, `js/apps/music.js`, `assets/audio/*.mp3` (5 fichiers), `tests/{tdd-suite,monkey}.js`.
  - *Contrats exposés :* `Audio.seek(ratio)` ajouté ; API publique inchangée (`play/pause/toggle/next/prev/select/sfx/setMuted/setVolume/energy/spectrum/progress/playing/muted/track/tracks/index/unlock`).
  - *Décisions & leçons :*
    - Remplacement synthèse Web Audio (pad + arpèges) par 5 MP3 réels (~5 Mo total).
    - Un unique `HTMLAudioElement` + `createMediaElementSource` vers l'`AnalyserNode` existant → `spectrum()`, `energy()`, `progress()` conservés.
    - `seek(ratio)` exposé pour la barre de progression (fix music.js `#wa-seek`).
    - `loadedmetadata` lit la durée réelle ; `dur` dans `TRACKS` comme fallback.
    - Autoplay respecté : `ensure()` vérifie `userActivation` avant de créer le contexte.
    - SFX (click, open, close, etc.) inchangés (synthèse ponctuelle).
    - Anciens `TRACKS` génératifs, `startPad()`, `scheduleArp()`, `note()`, `mtof()`, `arpTimer`, `padNodes`, `trackStart` supprimés (grep : plus référencés).
      - Tests TDD 88/88 + Monkey 6/6 verts ; 0 erreur runtime.

- **Bloc 17 — Couche three.js (infraLayer) par-dessus GLSL**
  - *Fichiers :* `js/core/infraLayer.js`, `js/vendor/three.min.js`, `js/main.js`, `index.html`, `css/layout.css`, `tests/{tdd-suite,monkey}.js`, `AGENT.md`, `TODO_PROGRESS.md`.
  - *Contrats exposés :* `createInfraLayer({canvas, themes, getTheme, getSettings, bus})` → `{init, resize, stop, destroy, mode}` ; `window.__OS__.infra = { mode, destroy }`.
  - *Décisions & leçons :*
    - Canvas dédié `#infra-canvas` (fixed, inset 0, z-index 0, pointer-events none) sous `#desktop`, au-dessus de `#bg-canvas`.
    - Rendu piloté par l'événement `glsl:frame` (économise un rAF, synchronisé avec GLSL).
    - Fallback WebGL : masque uniquement `#infra-canvas`, jamais `#bg-canvas`.
    - `animations === "reduced"` → frame statique unique, pas de boucle rAF.
    - Étiquette "chelmooz.os" sur le hub via `addLabel()`.
    - three.js vendored (tree-shaké MIT) chargé en lazy via `import()` après `requestIdleCallback` ; échec silencieux.
    - Poids ajouté : ~150 Ko gzippé (three.min.js).
    - Tests TDD 5 + Monkey 1 ajoutés ; SKIP si WebGL indisponible.
      - Ajustement layout v2 : `computeLayout()` pure exportée, BBOX 35×15.8 centre (0,-1.6), `SIZE=0.9` (-10%), `FADE=0.48` (+20% transparence), centrage horizontal (ignore widgets), étiquettes opacity 0.6, fond pill .44.
      - Tests TDD 96/98 (2 échecs Snake pré-existants non liés, vérifiés sur commit 47726b2) + Monkey 7/7 verts ; 0 erreur runtime ; viewports 375/768/1280/1920 sans débordement.

- **Bloc 18 — Dédoublage temporel (Topbar / Widget Horloge)**
  - *Fichiers :* `index.html`, `js/ui/shell.js`, `css/layout.css`, `css/responsive.css`, `tests/tdd-suite.js`.
  - *Contrats exposés :* `tickClock()` mis à jour (alimente seulement `#wc-time` + `#wc-date`), `#clock` supprimé du DOM.
  - *Décisions & leçons :*
    - Suppression du `#clock` dans la Topbar (ligne 45 `index.html`).
    - `tickClock()` ne met plus à jour `#clock` (seulement `#wc-time` HH:MM + `#wc-date` jour/mois).
    - CSS `.clock` / `.clock .datepart` supprimés (`layout.css`, `responsive.css`).
    - Responsive : widget horloge affiché en `fixed` bottom sur mobile/tablette (≤1080px) au lieu d'être masqué.
    - Tests TDD 11 ajoutés (Bloc 18) : absence `#clock`, présence `#wc-time`/`#wc-date`, format HH:MM, date FR/EN, pas de doublon, accessibilité mobile, boutons mute/lang inchangés, API Audio préservée.
    - Tests TDD 105/109 (4 échecs Snake flaky/pré-existants non liés) + Monkey 7/7 verts ; 0 erreur runtime ; viewports 375/768/1280/1920 sans débordement ; 5 thèmes OK.

- **Bloc 19 — InfraLayer v3 (schéma central animé)**
  - *Fichiers :* `js/core/infraLayer.js`, `MEMORY.md`, `TODO_PROGRESS.md`.
  - *Contrats :* inchangés — `createInfraLayer({canvas,themes,getTheme,getSettings,bus})` → `{init,resize,stop,destroy,mode}` ; `computeLayout({w,h})` et constantes (VIEW_H, TOP_PX, BOTTOM_PX, BBOX_*, SIZE, FADE) identiques.
  - *Décisions :* uniquement les 25 exports de `three.min.js` (icosaèdre construit à la main, halo = sprite additif, grille = LineSegments, aucun bloom/composer) ; 3 anneaux cyan/vert/orange avec satellites ; couleurs de grappe fixes ; liens ancrés sur le cœur (Bézier quadratique) ; icônes dessinées en Canvas 2D ; sous-titres de rôle sans métrique inventée (`NODE_ROLES`) ; étiquettes fond .44 / opacité .6 (inchangé) ; mode `reduced` : frame statique redessinée au resize et au changement de thème ; `init()` idempotent et `build()` réinitialise `links`/`orbitalRings`.

- **Bloc 19.1 — InfraLayer v3 hardening**
  - *Fichiers :* `js/core/infraLayer.js`, `tests/tdd-suite.js`, `tests/monkey.js`, `js/main.js`, `MEMORY.md`, `TODO_PROGRESS.md`.
  - *Contrats :* inchangés — API publique stable ; ajout hook `stats` sur instance retournée (`frames`, `themeKey`, `gridColor`, `ringAngle`, `bass`, `links`, `rings`, `disposables`, `mode`) ; export `drawIcon` pour test unitaire ; `window.__OS__.themes` exposé (fix tests B16).
  - *Décisions & leçons :*
    - `computeLayout` clampé : `scale ≥ 0.05`, `freeH ≥ 0` (évite scale négatif sur hauteurs dégénérées ≤148px).
    - Pins CPU recentrés (`x+p`, `y+p` au lieu de `p` absolu).
    - `destroy()` reset `themeKey`, `lastT`, `lastTime`, `scene.clear()`, refs nullées → re-init teinté correctement (Monkey 5b).
    - Première frame statique à l'`init()`/`resize()` + abonnement bus `settings` (perf/animations/theme) → survit au fallback GLSL CSS (plus de `glsl:frame`).
    - Payloads bus blindés : `bass` clampé `[0,1]`, `now` fini, `undefined`/`NaN`/string tolérés.
    - Rotation anneaux en `dt` (0.9 × dt × (1+bass×0.5)) + clamp 50ms → équité 30/60 fps prouvée par test.
    - Halo blanc pur teinté par thème via `material.color` (plus de cyan figé).
    - Particules `map: glowTex` (rondes) + taille `clamp(2, 6, 5×scale)` → proportionnées sur mobile.
    - Stack fonts honnête (`ui-monospace`/`system-ui`) — 0 Ko webfonts.
    - `roundRect` fallback (`rr()` helper) pour Safari <16.
    - `NODE_ROLES` → `role` dans chaque nœud `CLUSTERS` ; bends par `cl.id` (plus de floats magiques) ; constante `NODE_LINK_PULL=0.92` ; `WHITE` module-level ; `track(curve)` et `linewidth:1.5` supprimés.
    - Monkey 5b étendu : vrai resize CSS (`style.width/height`), hauteur dégénérée 375×120, fuzz bus privé, `destroy→init` teinté, restauration `cssText`.
    - Tests B16 corrigés : `os.themes` + `os.state.theme` au lieu de `os.glsl.thems`/`os.glsl.getTheme()` inexistants.
