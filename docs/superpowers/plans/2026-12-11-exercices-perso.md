# Exercices perso — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Créer, modifier et supprimer ses propres exercices, les retrouver en tête de « Choisir un exercice » et de l'onglet Exercices, et les utiliser comme les autres en séance et dans la Progression.

**Architecture:** Une table Dexie `customExercises` (version 4) et un dépôt `customExercisesRepo.ts` dans le module léger des séances. Le formulaire vit dans `WorkoutModule` (adresse `/programme/exercices/perso`) ; la bibliothèque et « Choisir un exercice » (chargés à part) lisent la table et placent les exercices perso en tête. Mon programme, les séances, la Progression et les échelons fonctionnent déjà sur les copies `exerciseId`/`name`/`mode`.

**Tech Stack:** React 19, TypeScript, Dexie 4 + `useLiveQuery`, Vitest (jsdom, fake-indexeddb), Playwright (Chromium).

**Spec:** `docs/superpowers/specs/2026-12-11-exercices-perso-design.md`

## Global Constraints

- Identifiant d'un exercice perso : `perso:<uuid>` (`crypto.randomUUID()`).
- Nom : 1 à 60 caractères après `trim()` ; notes : 300 caractères au plus ; notes ou groupe vides ne sont pas stockés.
- Deux exercices perso ne portent pas le même nom, comparé sans accents, sans majuscules, apostrophes unifiées.
- Dexie version 4 (`customExercises: 'id'`) ; `SCHEMA_VERSION` 4 ; la table entre dans `DATA_TABLES`.
- Le module léger (`WorkoutModule` et ce qu'il importe) n'importe jamais `src/programme/exercises.ts` ni `exercises.json`.
- 320 px de large sans débordement, boutons d'au moins 44 px, français avec tutoiement, textes exacts de la spec.
- Garde du double toucher `useInFlight` sur chaque bouton qui écrit.
- Les identifiants dans une adresse passent par `encodeURIComponent` (`perso:` contient deux-points).

## Review Focus

1. Nom fait seulement d'espaces, ou avec espaces autour, ou de plus de 60 caractères : « Enregistrer » grisé pour le vide, nom enregistré sans les espaces, champ limité à 60 (Task 2).
2. Exercice perso absent de la table (supprimé pendant une séance, ou séance d'une sauvegarde plus ancienne) : la séance s'affiche sans notes ni lien de démonstration, la Progression garde le nom de la dernière séance (Task 5).
3. Identifiant `perso:…` dans une adresse : le lien de la Progression et `?id=` du formulaire retrouvent le bon exercice (Tasks 2 et 5).
4. Double toucher sur « Enregistrer » ou « Créer « … » » : un seul exercice créé, ajouté une seule fois à la séance (Task 2).
5. « Presse à cuisses » contre « presse a cuisses » : refusé comme doublon, avec le message (Tasks 1 et 2).

---

### Task 1: Données, dépôt et sauvegarde

**Files:**
- Modify: `src/db/types.ts` (après `ProgramSetting`), `src/db/db.ts` (version 4, `DATA_TABLES`), `src/backup/backup.ts:4`, `src/workout/programRepo.ts:60-65`, `src/workout/useProgramData.ts`
- Create: `src/programme/groups.ts`, `src/workout/customExercisesRepo.ts`
- Test: `src/workout/customExercisesRepo.test.ts`, `src/backup/backup.test.ts`, `src/workout/programRepo.test.ts`

**Interfaces:**
- Produces:
  - `interface CustomExercise { id: string; name: string; group?: string; mode: LogMode; notes?: string }` (`src/db/types.ts`)
  - `db.customExercises: Table<CustomExercise, string>`
  - `src/programme/groups.ts` : `interface MuscleGroup`, `GROUPS` et `RepdbMuscle` déplacés tels quels depuis `exercises.ts`, qui les réexporte (aucun import de JSON dans `groups.ts`).
  - `src/workout/customExercisesRepo.ts` :
    - `CUSTOM_PREFIX = 'perso:'`, `NAME_MAX = 60`, `NOTES_MAX = 300`
    - `isCustomExercise(id: string): boolean`
    - `foldName(s: string): string` — NFD, sans diacritiques, `’` → `'`, minuscules, `trim()` (le `fold` de `ExercisePicker.tsx` passe à cette fonction)
    - `class NameTakenError extends Error { existing: CustomExercise }`
    - `listCustomExercises(): Promise<CustomExercise[]>` — par nom, `localeCompare(…, 'fr')`
    - `findNameClash(name: string, exceptId?: string): Promise<CustomExercise | undefined>`
    - `saveCustomExercise(input: { id?: string; name: string; group?: string; mode: LogMode; notes?: string }): Promise<string>` — renvoie l'id
    - `deleteCustomExercise(id: string): Promise<void>`
    - `deleteConfirmText(name: string, sessions: ProgramSession[], id: string): string`
  - `addExercise(sessionId, ex: { exerciseId: string; name: string; category?: string; mode?: LogMode })` — `mode ?? defaultMode(category ?? '')`
  - `ProgramData.customExercises: CustomExercise[]`

- [ ] **Step 1: Write the failing tests** in `src/workout/customExercisesRepo.test.ts` (fake-indexeddb, `db.delete()`/`db.open()` entre tests comme `supplementsRepo.test.ts`) :
  - `crée un exercice perso : id perso:, nom sans espaces autour, notes et groupe vides non gardés` — `saveCustomExercise({ name: '  Presse Technogym ', group: '', mode: 'poids', notes: ' ' })` → id commence par `perso:`, ligne `{ id, name: 'Presse Technogym', mode: 'poids' }` sans clé `group` ni `notes`.
  - `liste par nom` — « Rameur », « Abducteurs machine » → `['Abducteurs machine', 'Rameur']`.
  - `refuse un doublon sans accents ni majuscules` — après « Presse à cuisses », `saveCustomExercise({ name: 'presse a cuisses', mode: 'poids' })` rejette avec `NameTakenError` dont `existing.name === 'Presse à cuisses'` ; modifier « Presse à cuisses » sous son propre nom passe.
  - `renommer met à jour Mon programme, pas les séances passées` — séance-modèle avec `{ exerciseId: id, name: 'A' }`, séance réalisée avec le même `exerciseId` et `name: 'A'` ; après renommage en « B » : modèle `name === 'B'`, séance réalisée `name === 'A'`.
  - `supprimer retire l'exercice de toutes les séances, en garde l'historique` — deux séances-modèles (l'une n'a que lui) : après suppression, la première n'a plus que l'autre exercice, la seconde a `exercises: []` et existe toujours ; la séance réalisée est inchangée ; la table ne l'a plus.
  - `recréer un exercice supprimé reprend son identifiant` — séances réalisées terminées avec `perso:old1` « Presse » (startedAt 2026-12-01) et `perso:old2` « presse » (2026-12-05), aucun des deux dans la table : `saveCustomExercise({ name: 'Presse', mode: 'poids' })` renvoie `'perso:old2'`. Si `perso:old2` existe dans la table sous un autre nom, il n'est pas repris (nouvel id).
  - `texte de confirmation` — `deleteConfirmText('Presse', [], id)` === `'Supprimer « Presse » ? Tes séances passées et ta progression ne changent pas.'` ; avec une séance « Jambes » qui n'a que lui et une « Haut » qui en a deux : `'Supprimer « Presse » ? Il sera retiré de Mon programme. « Jambes » n'aura plus aucun exercice. Tes séances passées et ta progression ne changent pas.'` (une phrase « « X » n'aura plus aucun exercice. » par séance vidée, dans l'ordre des séances).
  - Dans `programRepo.test.ts` : `addExercise avec un mode le garde` — `addExercise(s, { exerciseId: 'perso:x', name: 'X', mode: 'duree' })` → `{ sets: 3, mode: 'duree' }`.
  - Dans `backup.test.ts` : `la sauvegarde emporte les exercices perso` (aller-retour `exportAll` → `importReplaceAll`) et `SCHEMA_VERSION vaut 4` ; une sauvegarde au format 3 sans `customExercises` se restaure avec une table vide.

- [ ] **Step 2: Run them to verify they fail**
  Run: `npx vitest run src/workout/customExercisesRepo.test.ts src/workout/programRepo.test.ts src/backup/backup.test.ts`
  Expected: FAIL (module `customExercisesRepo` introuvable, `customExercises` absent, version 3).

- [ ] **Step 3: Implement** les interfaces ci-dessus. `saveCustomExercise` : une transaction `rw` sur `customExercises`, `programSessions`, `workouts` ; `findNameClash` d'abord (lève `NameTakenError`) ; à la création, reprise d'id : parmi les séances réalisées triées par `startedAt` décroissant, le premier `exerciseId` qui commence par `perso:`, absent de la table, dont `foldName(name)` égale celui du nouveau nom ; à la modification, recopie du nom dans chaque `ProgramExercise` de même `exerciseId`. `deleteCustomExercise` : une transaction qui supprime la ligne et filtre `exercises` de chaque séance-modèle. `useProgramData` lit aussi `db.customExercises.toArray()`.

- [ ] **Step 4: Run the tests to verify they pass**
  Run: `npx vitest run src/workout src/backup src/programme`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git commit -m "feat: table et dépôt des exercices perso, dans la sauvegarde"`

### Task 2: Formulaire d'un exercice perso

**Files:**
- Modify: `src/app/router.ts` (`ROUTES.customExercise: '/programme/exercices/perso'`), `src/workout/WorkoutModule.tsx`, `src/index.css` si besoin
- Create: `src/workout/CustomExercisePage.tsx`
- Test: `src/workout/CustomExercisePage.test.tsx` (avec `Routed` de `testHarness.tsx`)

**Interfaces:**
- Consumes: Task 1 (`saveCustomExercise`, `findNameClash`, `deleteCustomExercise`, `deleteConfirmText`, `addExercise`, `GROUPS` de `groups.ts`, `NAME_MAX`, `NOTES_MAX`), `MODE_NAMES` de `EditSessionPage.tsx`.
- Produces: `CustomExercisePage({ params }: { params: URLSearchParams })`, routée par `WorkoutModule` quand `path === ROUTES.customExercise`. Paramètres : `id` (modifier), `seance` (venir de « Choisir un exercice »), `nom` (préremplir), `retour` (accepté seulement s'il vaut `/programme/exercices` ou `/programme/exercices?groupe=<[a-z-]+>`).
- Navigation : sans `seance`, Retour/Annuler/Enregistrer/Supprimer → `retour` ou `ROUTES.exercises`. Avec `seance`, Retour/Annuler → `${ROUTES.pickExercise}?seance=<id>`, Enregistrer → crée, `addExercise(seance, { exerciseId, name, mode })`, puis `${ROUTES.myProgrammeEdit}?seance=<id>`.

- [ ] **Step 1: Write the failing tests:**
  - `crée un exercice depuis l'onglet Exercices et y revient` — `#/programme/exercices/perso` ; titre « Nouvel exercice » ; remplir « Nom », choisir « Quadriceps » dans « Groupe musculaire », « Durée » dans « Saisie », « Notes (facultatif) » ; « Enregistrer » → ligne en base `{ group: 'quadriceps', mode: 'duree', notes }`, adresse `#/programme/exercices`.
  - `depuis une séance : préremplit le nom, crée et ajoute à la séance` — `?seance=<s>&nom=Presse%20Technogym` ; « Nom » vaut « Presse Technogym » ; « Enregistrer » → séance-modèle contient `{ name: 'Presse Technogym', sets: 3, mode: 'poids' }`, adresse `#/programme/mon-programme/modifier?seance=<s>`.
  - `Enregistrer grisé pour un nom vide ou fait d'espaces` ; le champ « Nom » a `maxLength` 60 et « Notes (facultatif) » 300.
  - `un nom déjà pris est signalé` — exercice « Presse à cuisses » en base ; taper « presse a cuisses » → texte « Tu as déjà un exercice « Presse à cuisses ». » et « Enregistrer » grisé.
  - `un double toucher sur Enregistrer ne crée qu'un exercice` — deux clics rapides → une ligne, la séance ne l'a qu'une fois.
  - `modifier : champs préremplis, titre « Modifier l'exercice »` — `?id=perso%3Aabc` retrouve l'exercice.
  - `supprimer demande confirmation puis revient` — `window.confirm` espionné reçoit le texte de `deleteConfirmText` ; accepté → ligne supprimée, retour à `#/programme/exercices` ; refusé → rien ne change.
  - `un exercice qui n'existe plus` — `?id=perso%3Ainconnu` → « Cet exercice n'existe plus. »

- [ ] **Step 2:** Run `npx vitest run src/workout/CustomExercisePage.test.tsx` — Expected: FAIL (page absente).

- [ ] **Step 3: Implement `CustomExercisePage`**, suivant la spec (section « Formulaire ») : `PageHeader` « Nouvel exercice » / « Modifier l'exercice » ; `<select>` natifs « Groupe musculaire » (option vide « Aucun groupe » puis `GROUPS` dans l'ordre) et « Saisie » (`MODE_NAMES`) ; textarea placeholder « Réglages, consignes… » ; le doublon se calcule en direct (`useLiveQuery` sur la liste + `foldName`) ; « Enregistrer » (grisé si nom vide ou doublon), « Annuler », « Supprimer cet exercice » (classe `danger`, seulement en modification, `window.confirm(deleteConfirmText(…))`). Un seul `useInFlight()` couvre Enregistrer et Supprimer.

- [ ] **Step 4:** Run `npx vitest run src/workout` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "feat: formulaire pour créer, modifier et supprimer un exercice perso"`

### Task 3: Onglet Exercices

**Files:**
- Modify: `src/programme/ProgrammePage.tsx` (accueil et liste d'un groupe)
- Test: `src/programme/ProgrammePage.test.tsx`

**Interfaces:**
- Consumes: `listCustomExercises` (Task 1, via `useLiveQuery`), `ROUTES.customExercise`, `MODE_NAMES`.
- Lien vers le formulaire : `#${ROUTES.customExercise}?${new URLSearchParams({ id, retour })}` ; « Créer un exercice » : `?retour=…` sans `id`.

- [ ] **Step 1: Write the failing tests:**
  - `l'accueil montre Mes exercices avant Par muscle` — deux exercices perso (« Rameur » sans groupe en `duree`, « Presse » en `quadriceps`) : titre « Mes exercices » avant « Par muscle » ; lignes « Presse » (détail « Quadriceps ») puis « Rameur » (détail « Durée ») ; liens vers le formulaire avec `id` ; bouton-lien « Créer un exercice ».
  - `sans exercice perso : la phrase d'invitation et le bouton` — texte « Il te manque un exercice ou une machine ? Crée-le : tu le retrouveras dans « Choisir un exercice ». ».
  - `dans un groupe, les exercices perso viennent en tête avec « À toi »` — groupe Quadriceps : premier lien « Presse À toi », href avec `retour=/programme/exercices?groupe=quadriceps` ; la tuile Quadriceps de l'accueil compte un exercice de plus qu'avant.

- [ ] **Step 2:** Run `npx vitest run src/programme/ProgrammePage.test.tsx` — Expected: FAIL.

- [ ] **Step 3: Implement** dans `ProgrammePage` : section `<h2 className="section-title">Mes exercices</h2>` + `ul.list.settings-list` (même forme que la liste d'un groupe) + lien `button`-like « Créer un exercice » ; dans la liste d'un groupe, les exercices perso du groupe d'abord (`link-detail` « À toi ») ; compte des tuiles = `exercisesOf(g).length` + exercices perso du groupe.

- [ ] **Step 4:** Run `npx vitest run src/programme` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "feat: Mes exercices en tête de l'onglet Exercices"`

### Task 4: « Choisir un exercice »

**Files:**
- Modify: `src/workout/ExercisePicker.tsx`
- Test: `src/workout/ExercisePicker.test.tsx` (nouveau)

**Interfaces:**
- Consumes: `listCustomExercises`, `foldName`, `addExercise(…, { mode })`, `ROUTES.customExercise`.
- Lien « Créer… » : `#${ROUTES.customExercise}?${new URLSearchParams({ seance: sessionId, nom: query.trim() })}` (`nom` absent si la recherche est vide).

- [ ] **Step 1: Write the failing tests:**
  - `accueil : carte Mes exercices avec Ajouter, puis Créer un exercice` — « Ajouter Presse » ajoute `{ exerciseId: id, mode: <mode de l'exercice perso> }` ; un exercice déjà dans la séance montre « Déjà ajouté ».
  - `sans exercice perso, seul le bouton Créer un exercice apparaît`.
  - `recherche : les exercices perso d'abord, marqués « À toi »` — recherche « presse » avec un exercice perso « Presse Technogym » : premier résultat « Presse Technogym À toi », puis ceux de la bibliothèque ; sous la liste « Pas dans la liste ? » et le lien « Créer « presse » ».
  - `recherche sans résultat : Créer « … » préremplit le nom` — « zzz machine » → « Aucun exercice ne correspond. » et lien dont l'adresse contient `seance=<id>` et `nom=zzz+machine`.
  - `dans un groupe, carte Mes exercices en tête`.

- [ ] **Step 2:** Run `npx vitest run src/workout/ExercisePicker.test.tsx` — Expected: FAIL.

- [ ] **Step 3: Implement** : `searchExercises` reste pour la bibliothèque ; les exercices perso filtrés par `foldName(name).includes(foldName(query))`, triés comme la bibliothèque (commence par d'abord), placés avant. `Choice` accepte un libellé de catégorie (« À toi » pour un exercice perso). « Créer un exercice » / « Créer « … » » sont des liens `className="button secondary"` (ou la classe de bouton secondaire existante).

- [ ] **Step 4:** Run `npx vitest run src/workout` — Expected: PASS.

- [ ] **Step 5: Commit** `git commit -m "feat: exercices perso en tête de Choisir un exercice, création depuis la recherche"`

### Task 5: Séance et Progression

**Files:**
- Modify: `src/workout/WorkoutPage.tsx:148-150`, `src/workout/loadProgress.ts` (`exerciseProgressList`), `src/workout/ProgressionPage.tsx`, `src/workout/ExerciseProgressPage.tsx`
- Test: `src/workout/WorkoutPage.test.tsx`, `src/workout/ProgressionPage.test.tsx`

**Interfaces:**
- Consumes: `isCustomExercise`, `db.customExercises`, `ProgramData.customExercises`.
- Produces: `exerciseProgressList(workouts: Workout[], currentNames?: ReadonlyMap<string, string>): ExerciseProgress[]` — le nom vient de `currentNames.get(exerciseId)` s'il existe, sinon de la dernière séance.

- [ ] **Step 1: Write the failing tests:**
  - `séance : un exercice perso montre ses notes, pas la démonstration` — séance en cours avec `perso:p1` et l'exercice perso `{ notes: 'Siège cran 4' }` : texte « Siège cran 4 », aucun lien « Voir la démonstration ». Modifier les notes en base pendant la séance → le nouveau texte s'affiche.
  - `séance : exercice perso supprimé ou sans notes → ni notes ni démonstration`.
  - `séance : un exercice de la bibliothèque garde « Voir la démonstration »` (déjà couvert ? sinon l'ajouter).
  - `Progression : le nom actuel d'un exercice perso` — séances finies avec `perso:p1` nommé « A », exercice perso renommé « B » : la liste montre « B » ; supprimé : « A ». Le lien de la ligne a `id=perso%3Ap1` et ouvre la page de l'exercice, titre « B ».

- [ ] **Step 2:** Run `npx vitest run src/workout/WorkoutPage.test.tsx src/workout/ProgressionPage.test.tsx` — Expected: FAIL.

- [ ] **Step 3: Implement** : dans `WorkoutPage`, pour `isCustomExercise(ex.exerciseId)`, `useLiveQuery(() => db.customExercises.get(id))` et `<p className="muted small exercise-notes">{notes}</p>` à la place du lien ; `ProgressionPage` et `ExerciseProgressPage` passent `new Map(data.customExercises.map((c) => [c.id, c.name]))`.

- [ ] **Step 4:** Run `npx vitest run` — Expected: PASS (toute la suite).

- [ ] **Step 5: Commit** `git commit -m "feat: notes d'un exercice perso en séance, son nom actuel dans la Progression"`

### Task 6: De bout en bout et construction

**Files:**
- Create: `e2e/custom-exercise.spec.ts`

- [ ] **Step 1: Write the e2e test** `exercice perso : créé depuis la recherche, fait en séance, suivi dans la Progression (320 px)` — 320 × 640 ; créer une séance « Jambes » ; « + Ajouter un exercice » ; rechercher « Presse Technogym » ; « Créer « Presse Technogym » » ; choisir « Quadriceps », notes « Siège cran 4 » ; « Enregistrer » → « Modifier la séance » montre « Presse Technogym » ; retour, « Commencer » ; « Siège cran 4 » visible, pas de « Voir la démonstration » ; valider 3 séries, terminer ; Progression montre « Presse Technogym » ; onglet Exercices : « Mes exercices » montre « Presse Technogym » ; aucune page ne défile à l'horizontale (`document.documentElement.scrollWidth <= 320` sur le formulaire, « Choisir un exercice » et la séance).

- [ ] **Step 2:** Run `npx playwright test e2e/custom-exercise.spec.ts --trace off` — Expected: PASS (si FAIL, corriger le code des tâches 2 à 5, pas le test).

- [ ] **Step 3: Verify the build** : `npx tsc --noEmit` sans erreur ; `npm run build` ; le fichier `dist/assets/WorkoutModule-*.js` ne contient pas « Développé couché à la barre » (`grep -L`), la bibliothèque reste à part.

- [ ] **Step 4:** Run `npx vitest run` et `npx playwright test --trace off` — Expected: tout passe.

- [ ] **Step 5: Commit** `git commit -m "test: exercice perso de bout en bout à 320 px"`
