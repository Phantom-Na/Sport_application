# Accueil de l'onglet Programme — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** L'onglet Programme s'ouvre sur un accueil à deux cartes (maquette B) ; la bibliothèque d'exercices passe sous `#/programme/exercices`.

**Architecture:** Le module chargé à part `src/programme/ProgrammePage.tsx` reçoit le chemin en plus des paramètres et choisit l'écran : accueil, page d'attente « Mon programme », ou bibliothèque (inchangée sauf adresses et titre). `App.tsx` y envoie tout chemin `/programme` et `/programme/…`.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-accueil-programme-design.md`

## Global Constraints
- Textes en français, tutoiement. Maquette B : cartes `var(--surface)`, contour 2px `var(--accent)`, titre et chevron `var(--accent)`, sous-titre `var(--muted)`, étiquette « Bientôt » pleine `var(--accent)` / `var(--accent-contrast)`.
- Aucune requête réseau à l'exécution ; rien de personnel dans le dépôt.
- Pas de publication sur `main` sans validation ; relecture par un second assistant avant de la demander.

## Review Focus
1. Ancien lien `#/programme?groupe=pectoraux&exo=bench-press` : ouvre la fiche, et ses liens pointent vers `#/programme/exercices…`.
2. Réglages ouverts depuis `#/programme/exercices?groupe=…` : la roue y revient ; l'onglet Programme reste allumé.
3. Chemin inconnu `#/programme/xyz` : l'accueil, pas un écran vide.
4. Retour à l'accueil depuis la liste des groupes défilée vers le bas : l'accueil s'affiche en haut.
5. Module impossible à charger depuis l'accueil : le message d'erreur (test existant `AppProgrammeError` sur `#/programme`).

---

### Task 1: Accueil, page d'attente et bibliothèque sous `/programme/exercices`

**Files:**
- Modify: `src/app/router.ts` (ROUTES), `src/app/App.tsx` (aiguillage, `onMainScreen`), `src/programme/ProgrammePage.tsx`, `src/app/styles.css`
- Test: `src/programme/ProgrammePage.test.tsx`, `src/app/App.test.tsx`, `e2e/programme.spec.ts`

**Interfaces:**
- Produces: `ROUTES.exercises = '/programme/exercices'`, `ROUTES.myProgramme = '/programme/mon-programme'` ; `ProgrammePage({ path, params }: { path: string; params?: URLSearchParams })`.

- [ ] **Step 1: Tests qui échouent** (dans `ProgrammePage.test.tsx`, l'aide `at` passe `path: ROUTES.exercises` ; les attentes d'adresse `#/programme?` deviennent `#/programme/exercices?`, le titre de la liste des groupes devient « Exercices »)
  - `accueil Programme : deux cartes, aucune bibliothèque ouverte` — `path '/programme'` : titre « Programme » ; lien `/Mon programme/` → `#/programme/mon-programme` contenant « Bientôt » ; lien `/Exercices/` → `#/programme/exercices` contenant `708 exercices · 16 groupes musculaires` ; aucun lien `/Pectoraux/`.
  - `chemin inconnu sous Programme : l'accueil` — `path '/programme/xyz'` → titre « Programme ».
  - `Mon programme : page d'attente avec retour` — titre « Mon programme », texte `/arrive bientôt/`, lien « ‹ Retour » → `#/programme`.
  - `bibliothèque : titre Exercices, retour vers l'accueil de Programme` — lien « ‹ Retour » → `#/programme` ; tuile Pectoraux → `#/programme/exercices?groupe=pectoraux`.
  - `groupe : retour vers la bibliothèque` — « ‹ Retour » → `#/programme/exercices`.
  - `ancien lien #/programme?groupe=…&exo=… : la fiche, avec les nouvelles adresses` — `path '/programme'`, `groupe=pectoraux&exo=dips` : titre « Dips », puce active → `#/programme/exercices?groupe=pectoraux&exo=dips&v=…`.
  - `revenir à l'accueil depuis la liste défilée l'affiche en haut` — `scrollY` simulé à 900 sur `/programme/exercices`, puis rerender `/programme` → `scrollTo(0, 0)`.
  - `App.test.tsx` : le parcours touche « Programme » (accueil), puis la carte « Exercices », puis Pectoraux… ; l'onglet reste `aria-current="page"` sur `#/programme/exercices?groupe=pectoraux` ; la roue depuis `#/programme/exercices?groupe=pectoraux` a `retour=%2Fprogramme%2Fexercices%3Fgroupe%3Dpectoraux`.
- [ ] **Step 2:** `npx vitest run src/programme src/app` → FAIL (accueil absent, adresses anciennes).
- [ ] **Step 3: Implémenter.** ROUTES ; `App` route `path === ROUTES.programme || path.startsWith(ROUTES.programme + '/')` vers `ProgrammePage path params`, et `onMainScreen` vrai sur ces chemins ; dans `ProgrammePage` : vue `library` si `path === ROUTES.exercises` ou (`path === ROUTES.programme` et `params.has('groupe')`), `waiting` si `ROUTES.myProgramme`, sinon `home` ; `href`, `here` et retours sur `ROUTES.exercises` ; l'effet de défilement dépend aussi de la vue. Groupes musculaires comptés = `GROUPS` ayant des muscles. Classes CSS `.hub`, `.hub-card`, `.hub-soon`.
- [ ] **Step 4:** `npx vitest run src/programme src/app` → PASS ; e2e : adresses de `programme.spec.ts` passées à `#/programme/exercices?…`, `npx playwright test --trace off` → 4 passed.
- [ ] **Step 5:** `npm test`, `npx tsc --noEmit -p .`, `npm run build` sans avertissement ; capture 375 px de l'accueil comparée à la maquette B ; commit `feat(programme): accueil à deux cartes, bibliothèque dans « Exercices »`.
