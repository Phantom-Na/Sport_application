# Agencement des écrans — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Barre du bas à 3 onglets (Journal de bord · Programme · Repas), Réglages derrière une roue en haut à droite, Poids rangé dans Profil et cibles, en-tête du Journal réduit à la date complète.

**Architecture:** Routage par hash existant (`src/app/router.ts`, `src/app/App.tsx`). Trois petits composants partagés dans `src/app/nav.tsx` (roue, lien retour, en-tête de page). Aucun changement de données.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-04-agencement-ecrans-design.md`

## Global Constraints

- Textes de l'interface en français.
- Aucune requête réseau à l'exécution.
- Aucune publication sur `main` sans validation explicite de l'utilisateur.
- Adresses : Journal `/aujourdhui` (inchangé), `/programme`, `/repas`, `/reglages/profil/poids` ; `/poids` et `/reglages/repas` disparaissent.
- Libellés d'onglets exacts : `Journal de bord`, `Programme`, `Repas`. Nom accessible de la roue : `Réglages`.

## Review Focus

1. Journal sur un jour passé → ⚙ → Réglages → ‹ Retour : on revient sur ce même jour.
2. `retour` trafiqué (`#/reglages?retour=https://exemple.fr`) → ‹ Retour mène au Journal, jamais hors de l'app.
3. Ancienne adresse rouverte par iOS (`#/poids`, `#/reglages/repas`) → le Journal s'ouvre, pas de page vide.
4. Vue 7 jours (`#/aujourdhui/semaine`) → l'onglet Journal de bord reste allumé.
5. Profil et cibles sans aucune pesée → la ligne Poids dit « Aucune pesée » et ouvre quand même la page Poids.

---

### Task 1: Trois onglets, pages Programme et Repas

**Files:**
- Modify: `src/app/router.ts` (ROUTES), `src/app/TabBar.tsx`, `src/app/App.tsx`, `src/savedMeals/SavedMealsPage.tsx`, `src/app/styles.css`, `e2e/offline.spec.ts`
- Create: `src/programme/ProgrammePage.tsx`
- Test: `src/app/App.test.tsx`, `src/settings/SettingsPage.test.tsx`

**Interfaces:**
- Produces: `ROUTES.programme = '/programme'`, `ROUTES.meals = '/repas'` (remplace `ROUTES.savedMeals`), `ROUTES.weight = '/reglages/profil/poids'` ; `TabBar({ path }: { path: string })` (plus de `badges`) ; `ProgrammePage()`.

- [ ] **Step 1: Tests qui échouent** dans `src/app/App.test.tsx` (remplacer « affiche les trois onglets », « cliquer sur Poids… », « pastille sur Réglages… ») :
  - `trois onglets : Journal de bord, Programme, Repas` — les 3 liens existent ; `queryByRole('link', { name: 'Poids' })` est null.
  - `l'onglet Programme annonce le programme à venir` — clic → heading `Programme` + texte `Ton programme d'entraînement arrive bientôt.`
  - `l'onglet Repas affiche les repas enregistrés` — clic → heading `Repas` + bouton `Nouveau repas enregistré`.
  - `ancienne adresse #/poids → le Journal` et idem `#/reglages/repas` — bouton `+ Nouveau repas` présent.
  - `la vue 7 jours garde l'onglet Journal de bord allumé` — `#/aujourdhui/semaine?d=2026-12-03` → lien `Journal de bord` a `aria-current="page"`.
  - Dans `SettingsPage.test.tsx`, remplacer le test « lien Mes repas enregistrés » par : le lien `Mes repas enregistrés` n'existe plus.
- [ ] **Step 2:** `npx vitest run src/app/App.test.tsx src/settings/SettingsPage.test.tsx` → Expected: FAIL (onglets introuvables).
- [ ] **Step 3: Implémenter.** TabBar : 3 onglets, icônes SVG (carnet, haltère, couverts), libellés ci-dessus, onglet actif si `path === t.path || path.startsWith(t.path + '/')`. App : routes `/programme` → `ProgrammePage`, `/repas` → `SavedMealsPage` ; supprimer la route `/poids` et `ROUTES.savedMeals` ; `TabBar` sans `badges`. SavedMealsPage : titre `Repas`. ProgrammePage : titre `Programme`, icône d'haltère, phrase exacte ci-dessus. SettingsPage : retirer la ligne Mes repas enregistrés. e2e offline : lien `Journal de bord`. CSS : onglets à 3 colonnes, libellés tenant en 320 px.
- [ ] **Step 4:** même commande → Expected: PASS ; puis `npm test` → tout vert.
- [ ] **Step 5: Commit** `feat: trois onglets Journal de bord, Programme et Repas`.

### Task 2: Roue des réglages et boutons Retour

**Files:**
- Create: `src/app/nav.tsx`
- Modify: `src/journal/TodayPage.tsx`, `src/programme/ProgrammePage.tsx`, `src/savedMeals/SavedMealsPage.tsx`, `src/settings/SettingsPage.tsx`, `src/settings/AboutPage.tsx`, `src/backup/BackupPage.tsx`, `src/profile/ProfilePage.tsx`, `src/foods/MyFoodsPage.tsx` (vue liste), `src/app/App.tsx`, `src/app/styles.css`
- Test: `src/app/App.test.tsx`, `src/settings/SettingsPage.test.tsx`

**Interfaces:**
- Consumes: `ROUTES` (Task 1), `useBackupOverdue()` (`src/backup/useBackupOverdue.ts`).
- Produces (dans `src/app/nav.tsx`) : `SettingsButton({ from }: { from: string })` — lien `#/reglages?retour=<from encodé>`, nom accessible `Réglages`, pastille `.badge` si `useBackupOverdue()` ; `BackLink({ to }: { to: string })` — lien `‹ Retour` vers `#<to>` ; `PageHeader({ title, from }: { title: string; from: string })` — `<h1>` + `SettingsButton` ; `safeReturn(retour: string | null): string` — renvoie `retour` s'il commence par `/aujourdhui`, `/programme` ou `/repas`, sinon `/aujourdhui`.

- [ ] **Step 1: Tests qui échouent :**
  - App : `la roue ouvre Réglages depuis le Journal` — lien `Réglages` a l'href `#/reglages?retour=%2Faujourdhui` ; depuis `#/aujourdhui?d=2026-11-20` l'href contient `retour=%2Faujourdhui%3Fd%3D2026-11-20`.
  - App : `la roue existe aussi sur Programme et Repas` (une roue par écran).
  - App : `pastille sur la roue quand la sauvegarde est en retard` (même mise en place que l'ancien test de pastille).
  - SettingsPage : `Retour ramène à l'écran d'où l'on vient` — `#/reglages?retour=%2Frepas` → lien `‹ Retour` href `#/repas`.
  - SettingsPage : `retour inconnu → Journal` — `#/reglages?retour=https%3A%2F%2Fexemple.fr` → href `#/aujourdhui` ; sans paramètre → `#/aujourdhui`.
  - SettingsPage : `chaque sous-page revient à Réglages` — pour `#/reglages/profil`, `/aliments`, `/sauvegarde`, `/a-propos` : lien `‹ Retour` href `#/reglages`.
- [ ] **Step 2:** `npx vitest run src/app/App.test.tsx src/settings/SettingsPage.test.tsx` → Expected: FAIL.
- [ ] **Step 3: Implémenter** `src/app/nav.tsx` ; roue dans l'en-tête du Journal (`from` = `/aujourdhui` ou `/aujourdhui?d=<date>` si ce n'est pas aujourd'hui), de Programme et Repas via `PageHeader` ; `SettingsPage` lit `retour` (App lui passe `params`) et affiche `BackLink` vers `safeReturn(...)` ; `BackLink to="/reglages"` en haut des 4 sous-pages. CSS : roue = bouton carré 44 px, pastille en haut à droite.
- [ ] **Step 4:** même commande → PASS ; `npm test` → tout vert.
- [ ] **Step 5: Commit** `feat: Réglages derrière une roue en haut à droite, boutons Retour`.

### Task 3: Poids dans Profil et cibles

**Files:**
- Modify: `src/profile/ProfilePage.tsx`, `src/weight/WeightPage.tsx`, `src/app/App.tsx`, `src/app/styles.css`
- Test: `src/profile/ProfilePage.test.tsx`, `src/weight/WeightPage.test.tsx`

**Interfaces:**
- Consumes: `ROUTES.weight` (Task 1), `BackLink` (Task 2), `latestWeighIn()` (`src/weight/weightRepo.ts`).

- [ ] **Step 1: Tests qui échouent :**
  - Profile : `ligne Poids avec la dernière pesée` — après `addWeighIn('2026-12-03', 78.4)`, lien de nom `/^Poids/` contenant `78,4 kg`, href `#/reglages/profil/poids`.
  - Profile : `ligne Poids sans pesée` — lien `/^Poids/` contenant `Aucune pesée`.
  - Weight : `Poids revient à Profil et cibles` — lien `‹ Retour` href `#/reglages/profil`.
  - App : `#/reglages/profil/poids affiche la page Poids` — heading `Poids`.
- [ ] **Step 2:** `npx vitest run src/profile src/weight src/app/App.test.tsx` → Expected: FAIL.
- [ ] **Step 3: Implémenter** la ligne en tête de Profil et cibles (style de ligne de Réglages), la route `ROUTES.weight` → `WeightPage` (avant la route profil), `BackLink to="/reglages/profil"` sur WeightPage.
- [ ] **Step 4:** même commande → PASS ; `npm test` → tout vert.
- [ ] **Step 5: Commit** `feat: Poids rangé dans Profil et cibles`.

### Task 4: En-tête du Journal = date complète

**Files:**
- Modify: `src/journal/format.ts`, `src/journal/TodayPage.tsx`, `src/app/styles.css`
- Test: `src/journal/format.test.ts`, `src/journal/TodayPage.test.tsx`

**Interfaces:**
- Produces: `fmtDayParts(key: string): { weekday: string; date: string }` — `'2026-12-04'` → `{ weekday: 'vendredi', date: '4 décembre 2026' }`. Supprime `fmtDayTitle` et `fmtDayFull` (plus utilisés).

- [ ] **Step 1: Tests qui échouent :**
  - format : `date du jour en deux parties, avec l'année` — valeur ci-dessus.
  - TodayPage (remplace « en-tête : titre relatif et date complète ») : `en-tête : uniquement la date complète` — heading niveau 1 de nom `vendredi 20 novembre 2026` ; aucun texte `Aujourd'hui` en heading.
- [ ] **Step 2:** `npx vitest run src/journal` → Expected: FAIL.
- [ ] **Step 3: Implémenter** : `<h1><span>{weekday}</span> <span>{date}</span></h1>` (jour de la semaine sur sa propre ligne), sélecteur de date transparent posé sur la date, roue en haut à droite et flèches dessous. Tests de fmtDayTitle/fmtDayFull supprimés avec les fonctions.
- [ ] **Step 4:** `npx vitest run src/journal` → PASS ; `npm test`, `npm run build` → verts.
- [ ] **Step 5: Commit** `feat: en-tête du Journal réduit à la date complète`.

### Fin

- `npm run test:e2e` (avec la table d'aliments temporaire, retirée ensuite, tant que CIQUAL est bloqué).
- Captures d'écran (Journal, Programme, Repas, Réglages, Profil et cibles, Poids) envoyées à l'utilisateur.
- Pousser la branche ; **publier sur `main` seulement après sa validation.**
