# AGENT.md — Direction Permanente & Invariants

> Mémoire permanente. À relire AVANT chaque tâche. Ne la modifier que pour graver une nouvelle règle d'architecture.

## Identité du Projet
Portfolio Web-OS professionnel pour `https://github.com/chelmooz`
Parcours : Cybersécurité → Développement Agentique → AI Engineering.
Stack : HTML5 / CSS3 / JavaScript Vanilla (ES Modules), WebGL (GLSL), Web Audio API. Aucune dépendance runtime (exception : three.js vendored tree-shaké MIT, chargé en lazy via import() dynamique, fallback obligatoire, ~150 Ko gzippé dans js/vendor/three.min.js).

## Bloc 14 — Bureau « Dossier Recruteur » + UX/SEO Polish
- *Fichiers :* `js/core/device.js`, `js/ui/shell.js`, `js/apps/explorer.js`, `css/layout.css`, `css/responsive.css`, `index.html`, `js/main.js`, `js/core/i18n.js`, `js/core/device.js`, `tests/tdd-suite.js`, `tests/monkey.js`, `AGENT.md`, `MEMORY.md`, `TODO_PROGRESS.md`.
- *Contrats exposés :* `detectDevice({ua,width,touchPoints,coarse})` pure → `"desktop"|"tablet"|"mobile"` ; `window.__OS__.device` expose `{type, ua, width, touchPoints, coarse, detect}` ; `explorer.applyOptions({view, repo})` pour navigation directe ; bureau 4 fichiers (`cv`, `jarvis`, `maieutik`, `start-here`) remplaçant les 6 apps dupliquées ; widget `.mini` supprimé ; viewport zoomable ; OG/Twitter tags + `<noscript>` 7 repos.
- *Décisions & leçons :* séparation claire Dock (apps) vs Bureau (documents directs) ; `detectDevice()` pure &amp; testable (UA/width/touch/coarse) ; auto-open adaptatif (desktop: profil+terminal, tablette: profil, mobile: rien) ; viewport accessible (zoom autorisé) ; `<noscript>` SEO-friendly avec 7 repos GitHub ; widget `.mini` redondant supprimé ; parité FR/EN maintenue.

## Règles Non Négociables
1. Toujours relire `AGENT.md`, `MEMORY.md` et `TODO_PROGRESS.md` avant toute action.
2. Toujours formuler une analyse Chain of Thought avant de coder.
3. Un bloc à la fois : TDD (Red → Green → Refactor) → Monkey Test → Review → Update Mémoires.
4. État unique : 1 seul `EventBus`, 1 seul `VFS` (partagé `Documents` + `Terminal`), 1 seul `AudioEngine` (partagé `Topbar` + `Widget` + `Winamp` + `GLSL`).
5. Sécurité : jamais d'`innerHTML` avec une entrée utilisateur ou API non échappée (préférer `textContent`). Fallback obligatoire si API GitHub, WebGL, `localStorage` ou `AudioContext` indisponibles.
6. Zéro régression : tous les tests des blocs précédents restent verts.
7. Un test qui ne peut pas s'exécuter est `SKIP`, jamais `PASS`.

## Cycle obligatoire par bloc (6 étapes)
1. **Relecture mémoire** : AGENT.md, MEMORY.md, TODO_PROGRESS.md.
2. **Chain of Thought** : dépendances, contrats d'interface, risques de régression, edge cases — écrit avant le code.
3. **TDD** : RED (écrire les tests dans `tests/tdd-suite.js`, les voir échouer) → GREEN (code minimal) → REFACTOR.
4. **Monkey** : `tests/monkey.js` — spam de clics, inputs extrêmes (10 000 caractères, `<script>`, `../../..`), conflits de focus, resize 375↔1920, pannes externes (GitHub 403/offline, `localStorage` off, `AudioContext` bloqué).
5. **Review** : 0 erreur console, contraste/lisibilité, responsive sans débordement horizontal, états synchronisés (VFS, Audio, i18n, storage).
6. **Mémoires** : cocher `TODO_PROGRESS.md` avec preuves chiffrées, enrichir `MEMORY.md`. Les commits, push et publication GitHub Pages ne se font qu'après validation explicite de l'utilisateur.

## Contrats transverses (hooks de test — à respecter dès la création des blocs)
| Hook | Où |
|---|---|
| `data-dock-app="<app>"` | boutons du dock |
| `data-topbar-action="<action>"` | boutons de la barre supérieure |
| `data-desktop-icon="<app>"` | icônes du bureau |
| `data-window="<app>"` | une fenêtre par app : `profil`, `documents`, `terminal`, `music`, `contact`, `breach`, `settings`, `links` (jamais de doublon dans le DOM) |
| `data-terminal-input` / `data-terminal-output` | terminal kash |
| `data-contact-message` / `data-contact-clear` / `data-contact-share-send` | Contact / Mail |
| `window.__OS__` | objet de debug : `{ version, blocks[], bus, state, vfs, audio, breach }` — chaque bloc y expose son API |
| `window.__OS__.breach.getState()` | retourne `{ status, difficulty, score, timeRemaining, buffer, targets, completedTargets, selectedCell }` ; API pour tests TDD/Monkey |

## Exécution des tests
- Serveur statique obligatoire (les ES Modules ne chargent pas en `file://`) : `npm run serve` (ou `python3 -m http.server 8000`).
- Navigateur : `http://localhost:8000/tests/test-runner.html` (`?monkey=0`, `?seed=123`, `?iterations=80`, `?block=3`)
- Headless : `npm test` (Playwright, voir `package.json`) ; `npm run test:tdd` pour le TDD seul.
- Prérequis (une fois) : `npm install && npx playwright install chromium`.
- Reproduire un échec Monkey : relancer avec la même `seed` affichée dans le rapport.

## Déploiement
- Cible : dépôt public `chelmooz/chelmooz.github.io`, branche `main`, dossier `/ (root)`.
- Site : https://chelmooz.github.io/
- Le code reste 100 % statique et relatif ; ne jamais introduire de chemin absolu (`/css/...`, `/js/...`, `/assets/...`).
- Aucun secret dans le dépôt ; l'API GitHub est consommée côté navigateur avec fallback statique.
