# chelmooz-os-portfolio

Portfolio interactif de type Web-OS (HTML/CSS/JS vanilla) pour https://github.com/chelmooz.
Construit bloc par bloc (0 → 11) avec TDD + Monkey Testing. Voir `AGENT.md` (règles), `MEMORY.md` (état), `TODO_PROGRESS.md` (avancement).

**Live :** https://chelmooz.github.io/ · **Statut :** blocs 0 → 11 livrés · `npm test` → TDD 29/29, Monkey 6/6, 0 erreur runtime.

## Démarrage rapide
```bash
npm run serve                      # http://localhost:8000/
# Tests dans le navigateur : http://localhost:8000/tests/test-runner.html
```

Tests headless (optionnel) :
```bash
npm install && npx playwright install chromium
npm test            # TDD + Monkey
npm run test:tdd    # TDD seul
```

## Déploiement (GitHub Pages)
- Dépôt public `chelmooz/chelmooz.github.io`, branche `main`, racine `/ (root)`.
- HTTPS automatique, `.nojekyll` présent, 100 % statique, chemins relatifs uniquement.
- Repli GitHub API : fallback 7 dépôts + cache `localStorage` si rate limit / hors ligne.

## Lancer l'agent de code
Donne-lui `AGENT.md`, `MEMORY.md`, `TODO_PROGRESS.md` et le texte du bloc courant (un seul à la fois). Il suit le cycle : relecture → CoT → TDD → Monkey → Review → mise à jour des mémoires.
