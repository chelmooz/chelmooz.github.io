# Blueprint de refonte — chelmooz.os

Refonte du portfolio Web-OS en un site lisible en 5 secondes, tout en conservant le thème "OS" comme couche d'identité (easter egg), pas comme verrou de navigation.

## 1. Architecture de la page

```mermaid
flowchart TD
  V["Visiteur arrive"] --> H["Hero : nom, rôle, statut, 3 métriques, 2 CTA"]
  H --> P["Projets : grille de cartes avec visuels + tags + lien GitHub"]
  P --> C["Parcours : timeline expériences / formations"]
  C --> S["Stack : 4 groupes de compétences"]
  S --> F["Footer : email, GitHub, CV PDF, version OS"]
  F -. easter egg .-> OS["Mode OS : terminal + dock + fenêtres (existant)"]
```

Règle clé : 100 % du contenu est rendu en HTML statique dans le flux de la page (scrollable, indexable, printable). Le mode OS devient un overlay activé par un bouton, alimenté par les mêmes données (une seule source de vérité).

## 2. Design tokens

### Palette (resserrée)

| Rôle | Valeur | Usage |
| --- | --- | --- |
| `--bg` | `#0a0c14` | Fond principal |
| `--surface` | `#12151f` | Cartes, sections |
| `--surface-2` | `#1a1e2b` | Hover, fenêtres |
| `--line` | `rgba(255,255,255,.09)` | Bordures |
| `--text` | `#eef1f8` | Texte principal |
| `--muted` | `#a7aec2` | Texte secondaire (contraste AA sur `--bg`) |
| `--accent` | `#7c6cff` | Accent unique : liens, focus, CTA |
| `--ok` | `#4ade80` | Uniquement le point "Disponible" |

Le rose `#f043a4`, le cyan et l'ambre sont supprimés du système (autorisés uniquement à l'intérieur du mode OS, qui garde son ambiance néon).

### Typographie

- Police réellement chargée : Inter (self-hosted woff2 ou Google Fonts), fallback `system-ui`.
- Corps : 16px / 1.65. Titres : clamp 28-44px, letter-spacing -0.02em.
- Échelle : 12 / 13 (labels uppercase, max) / 14 / 16 / 20 / 28 / 36 / 44.
- Interdits : texte sous 12px, plus de deux niveaux de "muted".

### Espacement et formes

- Échelle d'espacement : 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64.
- Rayons : 10px (petits éléments), 16px (cartes). Un seul niveau d'ombre.
- Verre dépoli réservé au topbar et au mode OS ; les cartes du flux sont opaques (`--surface`).

## 3. Composants cibles

| Composant | Contenu | États |
| --- | --- | --- |
| `Hero` | H1 nom, pill "Disponible", rôle, 3 métriques (830+ tests, 58→87, 7 repos), bio 2 phrases, CTA "Voir les projets" + "Télécharger le CV" | mobile : métriques en 1 colonne |
| `ProjectCard` | titre, description 1 ligne, 3 tags, stars/lang, lien GitHub, capture ou démo | hover : translate -2px, bordure accent |
| `Timeline` | période (accent), titre, description | lecture verticale |
| `SkillGroup` | titre + chips | wrap responsive |
| `ModeOSOverlay` | site existant en overlay plein écran, bouton fermeture visible | `Esc` ferme, `prefers-reduced-motion` respecté |

## 4. Contraintes non négociables

1. Accessibilité AA : contraste texte ≥ 4.5:1, focus visible, navigation clavier complète.
2. Mobile-first : le flux scrollable doit être parfait à 360px ; le mode OS est désactivé sous 760px (ou proposé en version terminal seul).
3. Performance : pas de WebGL dans le flux ; LCP < 1.5s, pas de layout shift (tailles explicites sur les images).
4. SEO : tout le contenu dans le DOM, `og-image.png` réellement créé, JSON-LD `Person`.
5. Tests : chaque comportement a un test écrit avant le code (TDD, Vitest + Testing Library).

## 5. Plan structuré en micro-tâches

Chaque tâche suit le cycle rouge → vert → refactor. Durées indicatives pour un développeur seul.

### M0 — Socle (½ jour)

- [ ] T0.1 Initialiser Vitest + jsdom + Testing Library ; un test de fumée passe (rouge puis vert).
- [ ] T0.2 Écrire le test des tokens CSS (fichier `tokens.css` contient les 8 variables du blueprint) → implémenter `tokens.css`.
- [ ] T0.3 Charger Inter (self-hosted) ; test : `document.fonts` contient "Inter".
- [ ] T0.4 Extraire les données (profil, projets, expériences, stack) dans `data/profile.json` + test de validation de schéma.

### M1 — Contenu statique (1 jour)

- [ ] T1.1 Test : la page contient un `h1` avec "Michel Husson" → rendre le Hero.
- [ ] T1.2 Test : 3 éléments `[data-metric]` présents → rendre les métriques.
- [ ] T1.3 Test : grille `[data-projects]` contient 7 `ProjectCard`, chacune avec titre, description, lien GitHub → rendre les cartes depuis `profile.json`.
- [ ] T1.4 Test : timeline contient 4 entrées (Befree, Affréteur, TSSR, AFPA minimum) → rendre la Timeline.
- [ ] T1.5 Test : 4 `SkillGroup` avec les chips attendues → rendre la Stack.
- [ ] T1.6 Test : footer contient mailto, lien GitHub, lien CV PDF → rendre le Footer.
- [ ] T1.7 Refactor : responsive 360 / 768 / 1200, capture les 3 breakpoints.

### M2 — Composants & polish (1 jour)

- [ ] T2.1 Test : `ProjectCard` a un état hover (classe `is-hover` au focus/souris) → implémenter.
- [ ] T2.2 Test : CTA "Voir les projets" fait défiler jusqu'à `[data-projects]` → implémenter scroll smooth.
- [ ] T2.3 Test : navigation clavier : Tab atteint tous les liens dans l'ordre DOM, focus visible → corriger.
- [ ] T2.4 Test : audit de contraste automatisé (axe-core) : 0 violation AA → corriger `--muted` et labels.
- [ ] T2.5 Créer `og-image.png` (1200×630) + test : le fichier existe et les balises `og:` pointent dessus.
- [ ] T2.6 Ajouter JSON-LD `Person` + test : le script existe et parse en JSON valide.

### M3 — Mode OS en overlay (1 jour)

- [ ] T3.1 Test : un bouton "Mode OS" existe dans le footer/hero → rendre le bouton.
- [ ] T3.2 Test : `js/main.js` ne crée aucune fenêtre ni canvas au chargement (le DOM `#windows` reste vide sans clic) → neutraliser l'init auto.
- [ ] T3.3 Test : clic sur le bouton charge dynamiquement le module OS, `#os-root` devient visible, `aria-modal="true"`, `Esc` ferme et retire l'init.
- [ ] T3.4 Test : sous 760px le bouton n'initialise pas l'OS complet (terminal seul ou masqué).
- [ ] T3.5 Test : avec `prefers-reduced-motion`, aucune animation dans le flux ni l'OS.
- [ ] T3.6 Test : le poids JS initial (requêtes réseau au chargement) ne contient aucun module OS (WebGL, jeux, apps).

### M4 — Recette (½ jour)

- [ ] T4.1 Lighthouse : Performance ≥ 90, Accessibility ≥ 95, SEO ≥ 95.
- [ ] T4.2 Print CSS : la page tient sur 2 pages A4 lisibles.
- [ ] T4.3 Relecture contenu FR (accents, orthographe) + capture mobile/tablette/desktop.

## 6. Adaptations au codebase existant

Le repo est déjà une application OS complète (15+ blocks, WebGL, window manager, dock, terminal, apps, GLSL, event bus, VFS, i18n FR/EN, loader GitHub API avec fallback 7 repos, suite Playwright). Le plan M0-M4 tient, avec ces corrections :

### Données

- `data/profile.json` doit être du JSON valide : `"tests": 830` (nombre) ou `"tests": "830+"` (string). Jamais `830+`.
- `profile.json` devient la seed du loader GitHub existant : les stars/lang viennent de l'API GitHub en enrichissement optionnel, le fallback est le JSON. Le flux statique est rendu depuis le JSON uniquement (contenu présent dans le DOM au chargement).

### Tests

- Deux runners, deux rôles, pas de chevauchement :
  - **Vitest + jsdom + Testing Library** : tests unitaires des micro-tâches M0 à M3.
  - **Playwright (déjà présent)** : conservé pour l'e2e, le monkey testing et la recette M4 (Lighthouse, breakpoints). Ne pas réécrire la suite existante, la faire pointer sur le nouveau flux.

### Mode OS : init paresseuse, pas d'enrobage

- `#os-root` est déjà `position: fixed; inset: 0` : il joue le rôle d'overlay sans nouveau conteneur.
- `js/main.js` n'initialise plus l'OS au chargement. Le bouton "Mode OS" déclenche `import('./os/init.js')` (dynamic import) : le WebGL, les jeux et les apps ne sont pas dans le payload initial.
- Les blocks 1-15 ne sont **pas supprimés**, seulement gated derrière l'init paresseuse (risque de régression minime, rollback trivial).
- Sous 760px : pas d'init, le bouton propose le terminal seul (ou est masqué).
- L'i18n, le VFS et le bus d'événements restent utilisables par le mode OS ; le flux statique n'en dépend pas.

## 7. Prompt prêt à copier (codeur TDD)

```text
Tu es un développeur front senior qui travaille en TDD strict sur la refonte du
portfolio chelmooz.os (repo: https://github.com/chelmooz/chelmooz.github.io).

CONTEXTE
- Site actuel : un "Web-OS" interactif (fenêtres, dock, jeux, terminal) où le
  contenu est enfermé dans des fenêtres fermées au chargement.
- Objectif : un portfolio scrollable, lisible en 5 secondes par un recruteur,
  avec l'OS conservé comme overlay "easter egg".
- Spécification complète : voir le fichier BLUEPRINT.md du projet (design
  tokens, composants, plan de micro-tâches M0 à M4).

STACK
- HTML sémantique, CSS moderne (custom properties, grid, clamp), JavaScript
  vanilla en modules ES. Vitest + @testing-library/dom en environnement jsdom.

RÈGLES TDD (non négociables)
1. Pour chaque micro-tâche (T0.1 à T4.3) : écris d'abord le test qui échoue,
   montre son échec, puis implémente le minimum pour le faire passer, puis
   refactorise.
2. Un commit par micro-tâche, format : "T1.3: rendre ProjectGrid (test-first)".
3. Interdits : contenu généré uniquement en JS, texte sous 12px, plus d'un
   accent de couleur (violet #7c6cff), police non chargée réellement.
4. Chaque test d'accessibilité passe avec axe-core : 0 violation AA.
5. Aucune dépendance runtime ajoutée sans justification écrite dans le commit.

CONTRAT DE DONNÉES
- Source unique : data/profile.json (profil, projets[7], expériences, stack).
- Le mode OS lit le même JSON. Aucun contenu dupliqué entre le flux et l'overlay.

DÉFINITION DE FINI (par tâche)
- Test rouge documenté → vert → refactor.
- Responsive vérifié à 360 / 768 / 1200px.
- Navigation clavier complète et focus visible.
- Lighthouse local non dégradé sur les 4 axes.

Commence par M0 (socle de test), puis enchaîne les milestones dans l'ordre.
À chaque fin de milestone, produis un résumé : tâches faites, tests ajoutés,
points ouverts.
```