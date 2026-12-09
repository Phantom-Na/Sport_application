# Progression des charges et sous-onglet Échelon — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dans l'onglet Programme, quatre cartes dans l'ordre Échelon, Mon programme, Progression, Exercices ; Progression montre la charge de départ, la charge actuelle et une courbe par exercice ; l'échelon quitte Mon programme.

**Architecture:** Un module pur `src/workout/loadProgress.ts` calcule, à partir des séances finies déjà en base, une progression par exercice + mode. Deux écrans (liste, détail) et une courbe SVG maison vivent dans le module des séances chargé à part (`WorkoutModule`). L'écran « Ton parcours » devient le sous-onglet Échelon.

**Tech Stack:** React 19, TypeScript, Dexie (`useProgramData`), Vitest + Testing Library + fake-indexeddb, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-09-progression-charges-design.md`

## Global Constraints

- Textes en français, tutoiement ; nombres à la française (« 22,5 kg ») ; signe moins « − » (U+2212) dans les écarts.
- Aucune requête réseau, aucune nouvelle dépendance, aucun changement de schéma Dexie.
- Progression et Échelon ne chargent pas la bibliothèque des 708 exercices (rien n'importe `src/programme/exercises`).
- Séance comptée = séance finie (`finishedInOrder` : statut ≠ en-cours, `endedAt` présent), terminée ou incomplète, avec au moins une série pour l'exercice.
- Charge d'une séance : poids max (mode `poids`), répétitions max (`reps`), durée max (`duree`).
- Pas de publication sur main sans « publie » de l'utilisateur ; relecture finale par un second assistant.

## Review Focus

1. Toutes les séances à la même charge (courbe plate) : pas de division par zéro ni de `NaN` dans le SVG ; écart « Stable ».
2. Départ à 0 kg (exercice noté à 0 kg) : pas de « Infinity % », pourcentage omis.
3. Beaucoup de séances (150) : la courbe reste un seul tracé valide, la liste s'affiche.
4. Nom d'exercice différent d'une séance à l'autre (même `exerciseId`) : le nom de la séance la plus récente.
5. Adresse de détail inconnue (`?id=` disparu après une restauration, `mode` absent) : message clair et retour, pas d'écran vide.

---

### Task 1: Calcul de la progression par exercice

**Files:**
- Create: `src/workout/loadProgress.ts`
- Test: `src/workout/loadProgress.test.ts`

**Interfaces:**
- Consumes: `finishedInOrder`, `bestSet` (`src/workout/progress.ts`) ; `formatSeconds` (`src/workout/format.ts`) ; types `Workout`, `WorkoutSet`, `LogMode`.
- Produces:
  - `interface LoadPoint { workoutId: string; at: string; value: number; sets: WorkoutSet[] }` (`at` = `endedAt`)
  - `interface ExerciseProgress { exerciseId: string; mode: LogMode; name: string; points: LoadPoint[]; start: number; current: number; delta: number; best: WorkoutSet; lastAt: string }` (`points` du plus ancien au plus récent)
  - `sessionValue(mode: LogMode, sets: WorkoutSet[]): number`
  - `exerciseProgressList(workouts: Workout[]): ExerciseProgress[]` — trié par `lastAt` décroissant
  - `bestGain(list: ExerciseProgress[]): ExerciseProgress | undefined`
  - `formatValue(mode: LogMode, value: number): string` — « 22,5 kg », « 9 rép. », « 1 min 30 s »
  - `formatDelta(mode: LogMode, delta: number): string` — « +10 kg », « −2,5 kg », « +4 rép. », « +15 s », « Stable »
  - `formatPercent(start: number, delta: number): string | undefined` — « +100 % », « −11 % », `undefined` si `start === 0`

- [ ] **Step 1: Write the failing tests** (`w`, `kg`, `at` de `src/workout/testWorkouts.ts` ; une séance `w(day, status, exos)` a ses exercices `[exerciseId, sets, mode?]`)

```ts
test('une progression par exercice et mode, du plus récemment fait au plus ancien', () => {
  const list = exerciseProgressList([
    w(1, 'terminee', [['bench', [kg(10, 10), kg(12.5, 8)]], ['plank', [{ seconds: 30, at: '' }], 'duree']]),
    w(3, 'incomplete', [['bench', [kg(15, 10)]], ['squat', [kg(40, 10)]]]),
    w(5, 'terminee', [['bench', [kg(20, 6)]], ['squat', []]]),
    w(6, 'en-cours', [['bench', [kg(30, 1)]]]),
  ])
  expect(list.map((p) => [p.exerciseId, p.mode])).toEqual([['bench', 'poids'], ['squat', 'poids'], ['plank', 'duree']])
  const bench = list[0]
  expect(bench.points.map((p) => p.value)).toEqual([12.5, 15, 20])
  expect([bench.start, bench.current, bench.delta]).toEqual([12.5, 20, 7.5])
  expect(bench.best).toMatchObject({ weight: 20, reps: 6 })
  expect(list[1].points).toHaveLength(1) // séance du 5 sans série de squat ignorée
})

test('le même exercice deux fois dans une séance fait un seul point ; le nom vient de la séance la plus récente', () => {
  const a = w(1, 'terminee', [['bench', [kg(10, 10)]], ['bench', [kg(20, 5)]]])
  const b = { ...w(2, 'terminee', [['bench', [kg(22.5, 5)]]]) }
  b.exercises[0].name = 'Développé couché à la barre'
  const [bench] = exerciseProgressList([a, b])
  expect(bench.points.map((p) => p.value)).toEqual([20, 22.5])
  expect(bench.name).toBe('Développé couché à la barre')
})

test('un exercice passé de « Poids » à « Répétitions » forme deux lignes', () => {
  const list = exerciseProgressList([w(1, 'terminee', [['dips', [kg(0, 8)]]]), w(2, 'terminee', [['dips', [{ reps: 10, at: '' }]], 'reps']])])
  expect(list.map((p) => p.mode)).toEqual(['reps', 'poids'])
})

test('sessionValue : poids max, répétitions max, durée max', () => {
  expect(sessionValue('poids', [kg(20, 10), kg(22.5, 3)])).toBe(22.5)
  expect(sessionValue('reps', [{ reps: 8, at: '' }, { reps: 11, at: '' }])).toBe(11)
  expect(sessionValue('duree', [{ seconds: 45, at: '' }, { seconds: 30, at: '' }])).toBe(45)
})

test('bestGain : le plus grand gain en kg, sinon en répétitions, sinon en durée ; à égalité le plus récent', () => {
  const list = exerciseProgressList([
    w(1, 'terminee', [['squat', [kg(40, 10)]], ['curl', [kg(10, 10)]], ['pullup', [{ reps: 5, at: '' }], 'reps']]),
    w(2, 'terminee', [['squat', [kg(45, 10)]], ['pullup', [{ reps: 15, at: '' }], 'reps']]),
    w(3, 'terminee', [['curl', [kg(15, 10)]]]),
  ])
  expect(bestGain(list)?.exerciseId).toBe('curl')
  expect(bestGain(exerciseProgressList([w(1, 'terminee', [['pullup', [{ reps: 5, at: '' }], 'reps']]), w(2, 'terminee', [['pullup', [{ reps: 9, at: '' }], 'reps']])]))?.exerciseId).toBe('pullup')
  expect(bestGain(exerciseProgressList([w(1, 'terminee'), w(2, 'terminee')]))).toBeUndefined()
})

test('formats : valeur, écart signé, pourcentage', () => {
  expect(formatValue('poids', 22.5)).toBe('22,5 kg')
  expect(formatValue('reps', 9)).toBe('9 rép.')
  expect(formatValue('duree', 90)).toBe('1 min 30 s')
  expect(formatDelta('poids', 10)).toBe('+10 kg')
  expect(formatDelta('poids', -2.5)).toBe('−2,5 kg')
  expect(formatDelta('reps', 4)).toBe('+4 rép.')
  expect(formatDelta('duree', 15)).toBe('+15 s')
  expect(formatDelta('poids', 0)).toBe('Stable')
  expect(formatPercent(10, 10)).toBe('+100 %')
  expect(formatPercent(22.5, -2.5)).toBe('−11 %')
  expect(formatPercent(0, 5)).toBeUndefined()
})
```

- [ ] **Step 2: Run** `npx vitest run src/workout/loadProgress.test.ts` — Expected: FAIL (module introuvable).
- [ ] **Step 3: Implement** `src/workout/loadProgress.ts` with the signatures above. Group key = `historyKey(exerciseId, mode)`; per finished workout, merge every exercise of that key, skip when no set; `best` = `bestSet(mode, all sets)`; `formatDelta` for `duree` uses `formatSeconds(Math.abs(delta))`; percent rounded to an integer; the space before « % » is a normal space.
- [ ] **Step 4: Run** `npx vitest run src/workout/loadProgress.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(progression): calcul de la progression des charges par exercice`.

### Task 2: Sous-onglet Échelon, accueil réordonné, Mon programme sans échelon

**Files:**
- Modify: `src/app/router.ts` (clé `journey` → `rank: '/programme/echelon'`), `src/workout/WorkoutModule.tsx`, `src/workout/JourneyPage.tsx`, `src/workout/RankCard.tsx`, `src/workout/MyProgrammePage.tsx`, `src/workout/WorkoutSummary.tsx`, `src/workout/ProgrammeHome.tsx`
- Test: `src/workout/JourneyPage.test.tsx`, `src/workout/MyProgrammePage.test.tsx`, `src/workout/ProgrammeHome.test.tsx`, `src/workout/WorkoutPage.test.tsx`

**Interfaces:**
- Produces: `ROUTES.rank = '/programme/echelon'` (plus de `ROUTES.journey`) ; `RankCard({ xp, link })` mène à `#/programme/echelon` avec « Voir tous les échelons › ».

- [ ] **Step 1: Write the failing tests**
  - `JourneyPage.test.tsx` : ouvrir `ROUTES.rank` ; titre h1 « Échelon » ; « ‹ Retour » → `#/programme` ; la carte de l'échelon est là (`getByText('Ton échelon · 2 sur 12')`) sans lien « Voir tous les échelons » ; totaux et lignes de planètes inchangés.
  - `MyProgrammePage.test.tsx` « base vide » : plus de lien `/Voir/` vers l'échelon, `queryByText(/Ton échelon/)` est `null` ; même chose avec un programme rempli.
  - `ProgrammeHome.test.tsx` : les liens de `.hub` dans l'ordre `['Échelon', 'Mon programme', 'Progression', 'Exercices']` (début du nom accessible) ; la carte Échelon (`href` `#/programme/echelon`) contient la planète et « Pluton · 2 sur 12 · 510 XP » pour la base remplie, « Cérès · 1 sur 12 · 0 XP » pour la base vide ; la carte Mon programme ne contient plus de planète ni « Échelon ». La carte Progression attendue ici n'est vérifiée qu'en Task 3 (ce test accepte son absence : n'écrire que l'ordre des trois autres en Task 2, l'ordre complet en Task 3).
  - `WorkoutPage.test.tsx` (fin de séance) : sur l'écran « Séance terminée », le lien « Voir tous les échelons › » a `href` `#/programme/echelon`.
- [ ] **Step 2: Run** `npx vitest run src/workout` — Expected: ces tests échouent.
- [ ] **Step 3: Implement.** Page Échelon : `JourneyPage` garde son nom de composant, `BackLink` vers `ROUTES.programme`, `PageHeader title="Échelon" from={ROUTES.rank}`, `RankCard` sans lien au-dessus des totaux. `MyProgrammePage` : retirer les deux `RankCard` (et `computeProgress` s'il ne sert plus). `WorkoutSummary` : `RankCard link`. Accueil : carte Échelon en premier (`Planet` 52, titre « Échelon », ligne `${PLANETS[rank]} · ${rank + 1} sur 12 · ${fmt(xp)} XP`), puis Mon programme sans planète.
- [ ] **Step 4: Run** `npx vitest run` et `npx tsc --noEmit` — Expected: tout passe.
- [ ] **Step 5: Commit** `feat(programme): sous-onglet Échelon, l'échelon quitte Mon programme`.

### Task 3: Écrans Progression et courbe

**Files:**
- Create: `src/workout/LoadChart.tsx`, `src/workout/ProgressionPage.tsx`, `src/workout/ExerciseProgressPage.tsx`, `src/workout/ProgressionPage.test.tsx`
- Modify: `src/app/router.ts` (`progression: '/programme/progression'`, `progressionExercise: '/programme/progression/exercice'`), `src/workout/WorkoutModule.tsx`, `src/workout/ProgrammeHome.tsx`, `src/workout/ProgrammeHome.test.tsx`, `src/app/styles.css`

**Interfaces:**
- Consumes: Task 1 (`exerciseProgressList`, `bestGain`, `formatValue`, `formatDelta`, `formatPercent`) ; `useProgramData`, `shortDate`, `formatSet`, `formatSets`, `plural`.
- Produces: `LoadChart({ progress }: { progress: ExerciseProgress })` ; `ProgressionPage()` ; `ExerciseProgressPage({ id, mode }: { id: string; mode: string | null })` ; lien de détail `#/programme/progression/exercice?id=<encodeURIComponent(id)>&mode=<mode>`.

- [ ] **Step 1: Write the failing tests** in `ProgressionPage.test.tsx` (même cadre que `JourneyPage.test.tsx` : `resetDb`, date figée au 10 déc. 2026, rendu de `WorkoutModule` avec `path` et `params`) :
  - `'aucune séance finie : invitation vers Mon programme'` — texte « Aucune séance terminée pour l'instant. » et lien « Mon programme » → `#/programme/mon-programme` ; « ‹ Retour » → `#/programme`.
  - `'liste : départ → maintenant et écart'` — séances du 1, 3 et 5 déc. (bench 10 → 15 → 20 kg ; squat 40 seul le 3) : lignes dans l'ordre bench puis squat ; bench `toHaveTextContent('10 kg → 20 kg')` et `'+10 kg'` ; squat `'40 kg · première séance'` ; lien bench → `#/programme/progression/exercice?id=bench&mode=poids`.
  - `'détail : phrases, courbe, record et séances'` — `?id=bench&mode=poids` : « Tu as commencé à 10 kg le 1 décembre. » (date longue, comme la spec : `day: 'numeric', month: 'long'`, année si ce n'est pas l'année en cours), « Tu es maintenant à 20 kg : +10 kg (+100 %). », `getByRole('img', { name: 'De 10 kg à 20 kg en 3 séances' })`, « Record : 20 kg × 10 », séances listées du 5 au 1 déc. (`'5 déc.'` avant `'1 déc.'`), « ‹ Retour » → `#/programme/progression`.
  - `'détail d’une seule séance : pas de courbe, invitation à refaire'` — « Refais-le une fois pour voir ta progression », `queryByRole('img')` `null`.
  - `'courbe plate et départ à 0 kg : ni NaN ni Infinity'` — bench à 0 kg trois fois : « Stable », pas de « % », et `container.innerHTML` ne contient ni `NaN` ni `Infinity`.
  - `'150 séances : un seul tracé'` — 150 séances bench (5 → 79,5 kg par 0,5) : un seul `polyline`, `points` sans `NaN`.
  - `'adresse inconnue : message et retour'` — `?id=inconnu&mode=poids` puis sans `mode` : « Pas de séance enregistrée pour cet exercice. » et « ‹ Retour » → `#/programme/progression`.
  - `ProgrammeHome.test.tsx` : ordre complet `['Échelon', 'Mon programme', 'Progression', 'Exercices']` ; carte Progression → `#/programme/progression` avec « Meilleure progression : bench +10 kg » (base avec progression), « 1 exercice suivi » (une seule séance), « Termine une séance pour suivre tes charges » (base vide).
- [ ] **Step 2: Run** `npx vitest run src/workout/ProgressionPage.test.tsx src/workout/ProgrammeHome.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `LoadChart` : SVG `viewBox="0 0 320 180"`, `className="load-chart"`, `role="img"`, `aria-label` « De {formatValue(start)} à {formatValue(current)} en {plural(n, 'séance')} » ; points régulièrement espacés ; échelle `min..max` élargie de 1 unité de chaque côté quand `min === max` ; un `polyline` + un `circle` par point ; libellés : valeur max et min à gauche (`formatValue`), dates de la première et de la dernière séance sous l'axe (`shortDate`). Classes réutilisant les couleurs de `.weight-chart`.
  - `ProgressionPage` : `BackLink` → `ROUTES.programme`, `PageHeader title="Progression"`, liste `ul.card.progress-list` d'`<a>` ; ligne : nom, « {départ} → {maintenant} » et `formatDelta` suivi de « ▲ »/« ▼ » (rien si Stable) ; une seule séance : « {valeur} · première séance ».
  - `ExerciseProgressPage` : retrouve `id` + `mode` dans `exerciseProgressList` ; textes du test ; pourcentage entre parenthèses seulement s'il existe ; écart nul : « Tu es maintenant à 20 kg : stable. » ; séances `ol` du plus récent au plus ancien : `shortDate(at)` puis `formatSets(mode, sets)`.
  - `WorkoutModule` : routes `progression` et `progressionExercise` (`params.get('id') ?? ''`, `params.get('mode')`).
  - Accueil : carte Progression après Mon programme (texte du test : `bestGain` → « Meilleure progression : {name} {formatDelta} », sinon `plural(n, 'exercice suivi', 'exercices suivis')`, sinon « Termine une séance pour suivre tes charges »).
- [ ] **Step 4: Run** `npx vitest run` et `npx tsc --noEmit` — Expected: tout passe.
- [ ] **Step 5: Commit** `feat(progression): liste, détail et courbe des charges`.

### Task 4: Parcours complet dans le navigateur

**Files:**
- Modify: `e2e/workout.spec.ts`

- [ ] **Step 1: Write the failing test** `'progression : deux séances à 20 puis 22,5 kg, la courbe et l’écart apparaissent'` (375 × 812) : créer une séance « Pecs » avec « Développé couché à la barre » (comme les tests existants), la faire à 20 kg (valeurs pré-remplies), terminer ; la recommencer, monter le poids à 22,5 avant chaque série, terminer ; Programme → carte « Progression » → ligne « Développé couché à la barre » contient « 20 kg → 22,5 kg » et « +2,5 kg » ; détail : `getByRole('img', { name: /De 20 kg à 22,5 kg en 2 séances/ })` visible ; l'accueil de Programme montre les cartes dans l'ordre Échelon, Mon programme, Progression, Exercices et aucune ne déborde (`scrollWidth <= clientWidth` sur `document.documentElement`).
- [ ] **Step 2: Run** `npx playwright test --trace off e2e/workout.spec.ts -g progression` — Expected: FAIL avant Task 3 (si Task 3 est déjà faite, constater PASS et noter au registre que le test couvre l'existant).
- [ ] **Step 3: Run** `npx playwright test --trace off` — Expected: tous les tests passent.
- [ ] **Step 4: Commit** `test(progression): parcours complet dans le navigateur`.
