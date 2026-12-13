# Échauffement et étirements — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Des séries d'échauffement qui ne comptent nulle part, et un échauffement et des étirements de séance, au minuteur, pris dans la bibliothèque.

**Architecture:** Listes à part : `WorkoutExercise.warmUpSets` à côté de `sets` ; `warmUp` et `stretches` (mouvements avec durée et illustrations copiées) à côté de `exercises`, dans le modèle de séance puis dans la séance réalisée. Tout ce qui compte aujourd'hui ne lit que `sets` et `exercises` et reste juste sans changement ; seul `restFor` apprend à lire l'heure des échauffements.

**Tech Stack:** Vite 8, React 19, TypeScript, Dexie 4 + dexie-react-hooks, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-echauffement-etirements-design.md`

## Global Constraints

- Une série d'échauffement ou un mouvement ne compte jamais comme série, record, XP, Progression ni « la dernière fois ».
- Sauter l'échauffement ou les étirements n'empêche jamais de terminer ; « terminée » (100 XP) = toutes les séries prévues, comme aujourd'hui.
- Pas de nouvelle version de base ni de sauvegarde : champs facultatifs ; une séance ou un modèle sans eux se lit comme avant.
- Mouvements : bibliothèque seulement ; durée de 15 s à 15 min, pas de 15 s jusqu'à 2 min puis de 1 min ; 5 min pour le cardio, 30 s sinon ; un exercice une fois au plus par partie.
- Écritures d'élément (mouvement, échauffement) : transaction qui vérifie séance en cours + place + identifiant (comme `moveToEnd`) ; l'écran garde `useInFlight(TAP_GUARD_MS)`.
- Français, tutoiement, 320 px, cibles de 44 px. Textes exacts : « + Série d'échauffement », « Échauffement 1 », « Valider l'échauffement 1 », « Ne compte ni dans les séries ni dans les records. », « Échauffement · 2 sur 4 », « Étirements · 1 sur 5 », « Démarrer », « C'est fait », « Passer », « Passer l'échauffement », « Passer les étirements », « + Ajouter à l'échauffement », « + Ajouter un étirement », « Ajouter à l'échauffement », « Ajouter un étirement », « Cardio », « Pour cette séance ».
- Tests : `npx vitest run <fichier>` ; type : `npx tsc --noEmit` ; bout en bout : `npx playwright test --trace off`.

## Review Focus

1. Double toucher sur « Passer » ou « Retirer cet échauffement » : un seul élément touché, pas le suivant — tests en tâche 2 (identité vérifiée) et tâche 5 (écran).
2. Compte à rebours fini pendant que l'appli est en arrière-plan : au retour, mouvement fait, aucun bip rattrapé — test en tâche 5.
3. Séances et modèles d'avant (sans les nouveaux champs) : aucune carte de mouvement, rien ne casse — tests en tâche 1 (`restFor`, `pendingIndex(undefined)`) et tâche 5.
4. Échauffement plus lourd que le record : ni pastille « Record », ni annonce, ni pré-remplissage de la série 1 suivante — test en tâche 3.
5. Séance dont les exercices sont tous perso sans groupe : pas de suggestions, pas d'erreur — test en tâche 4.

---

### Task 1: Données et calculs

**Files:**
- Modify: `src/db/types.ts`, `src/workout/prefill.ts`, `src/workout/rest.ts`
- Create: `src/workout/moves.ts`
- Test: `src/workout/moves.test.ts`, `src/workout/prefill.test.ts`, `src/workout/rest.test.ts`

**Interfaces:**
- Produces (`src/db/types.ts`):
  - `export interface ProgramMove { exerciseId: string; name: string; seconds: number; images: string[] }`
  - `export type MoveBlock = 'warmUp' | 'stretches'`
  - `export interface WorkoutMove extends ProgramMove { status?: 'fait' | 'passe'; at?: string }`
  - `ProgramSession` gagne `warmUp?: ProgramMove[]; stretches?: ProgramMove[]` ; `Workout` gagne `warmUp?: WorkoutMove[]; stretches?: WorkoutMove[]` ; `WorkoutExercise` gagne `warmUpSets?: WorkoutSet[]`.
- Produces (`src/workout/moves.ts`): `MOVE_MIN = 15`, `MOVE_MAX = 900`, `stepDuration(seconds: number, dir: 1 | -1): number`, `defaultMoveSeconds(category: string): number`, `pendingIndex(moves: WorkoutMove[] | undefined): number` (−1 si rien), `doneCount(moves: WorkoutMove[] | undefined): number` (`status === 'fait'`).
- Produces (`src/workout/prefill.ts`): `lastTimeWarmUps(exerciseId: string, mode: LogMode, workouts: Workout[]): WorkoutSet[] | undefined` ; `warmUpPrefill(ex: WorkoutExercise, lastWarmUps: WorkoutSet[] | undefined, lastTime: WorkoutSet[] | undefined): { values: SetValues; hint: string }` (pour l'échauffement n° `warmUpSets.length + 1`).
- Produces (`src/workout/rest.ts`): `restFor` prend aussi l'heure des `warmUpSets`.

- [ ] **Step 1: Tests qui échouent**

```ts
// moves.test.ts
test('pas de 15 s jusqu’à 2 min, puis de 1 min ; de 15 s à 15 min', () => {
  expect([15, 30, 105, 120, 180, 840, 900].map((s) => stepDuration(s, 1))).toEqual([30, 45, 120, 180, 240, 900, 900])
  expect([15, 30, 120, 180, 900].map((s) => stepDuration(s, -1))).toEqual([15, 15, 105, 120, 840])
})
test('durée proposée : 5 min pour le cardio, 30 s sinon', () => {
  expect([defaultMoveSeconds('cardio'), defaultMoveSeconds('stretching'), defaultMoveSeconds('strength')]).toEqual([300, 30, 30])
})
test('pendingIndex et doneCount', () => {
  const m = (status?: 'fait' | 'passe') => ({ exerciseId: 'x', name: 'x', seconds: 30, images: [], ...(status ? { status } : {}) })
  expect(pendingIndex(undefined)).toBe(-1)
  expect(pendingIndex([m('fait'), m('passe'), m(), m()])).toBe(2)
  expect(pendingIndex([m('fait')])).toBe(-1)
  expect(doneCount([m('fait'), m('passe'), m()])).toBe(1)
  expect(doneCount(undefined)).toBe(0)
})
// prefill.test.ts
const warm = (sets: WorkoutSet[], warmUpSets: WorkoutSet[], mode: LogMode = 'poids'): WorkoutExercise => ({ ...ex(sets, mode), warmUpSets })
test('échauffement 1 : la moitié de la série 1 proposée (2,5 kg inférieur, mêmes rép.) ; en répétitions la moitié au-dessus', () => {
  expect(warmUpPrefill(ex([]), undefined, [kg(65, 8)])).toEqual({ values: { weight: 30, reps: 8 }, hint: 'la moitié de ta série 1' })
  expect(warmUpPrefill(ex([]), undefined, undefined)).toEqual({ values: { weight: 10, reps: 10 }, hint: 'la moitié de ta série 1' })
  expect(warmUpPrefill(ex([], 'reps'), undefined, [{ reps: 7, at: '' }]).values).toEqual({ reps: 4 })
  expect(warmUpPrefill(ex([], 'reps'), undefined, [{ reps: 1, at: '' }]).values).toEqual({ reps: 1 })
})
test('échauffement : comme la dernière fois, puis comme le précédent', () => {
  expect(warmUpPrefill(ex([]), [kg(40, 10), kg(50, 5)], [kg(65, 8)])).toEqual({ values: { weight: 40, reps: 10 }, hint: 'comme la dernière fois' })
  expect(warmUpPrefill(warm([], [{ weight: 45, reps: 6, at: 'x' }]), [kg(40, 10)], undefined)).toEqual({ values: { weight: 45, reps: 6 }, hint: 'comme l’échauffement 1' })
})
test('lastTimeWarmUps : dernière séance finie qui en avait, même exercice et même mode', () => {
  const withWarm = { ...w(7, 'terminee', [['bench', [kg(60, 10)]]]) }
  withWarm.exercises[0].warmUpSets = [kg(40, 10)]
  const without = w(8, 'terminee', [['bench', [kg(62.5, 10)]]])
  expect(lastTimeWarmUps('bench', 'poids', [withWarm, without])).toEqual([kg(40, 10)])
  expect(lastTimeWarmUps('bench', 'reps', [withWarm])).toBeUndefined()
  expect(lastTimeSets('bench', 'poids', [withWarm, without])).toEqual([kg(62.5, 10)])
})
// rest.test.ts
test('après un échauffement → repos de l’exercice avant la série 1', () => {
  const wk = workout([{ ...exo('bench', 'Développé couché', [], 120), warmUpSets: [set(at(18, 2))] }])
  expect(restFor(wk, 0)).toEqual({ startedAt: Date.parse(at(18, 2)), duration: 120, kind: 'series', nextName: 'Développé couché', nextSet: 1 })
})
```

- [ ] **Step 2:** `npx vitest run src/workout/moves.test.ts src/workout/prefill.test.ts src/workout/rest.test.ts` — Expected: FAIL (moves.ts absent, `warmUpPrefill` absent, repos `undefined`).
- [ ] **Step 3:** Types ; `moves.ts` ; `lastTimeWarmUps` (comme `lastTimeSets`, sur `warmUpSets` non vides) ; `warmUpPrefill` (précédent de la séance → `comme l’échauffement n` ; sinon `lastWarmUps[0]` → `comme la dernière fois` ; sinon moitié de `prefill(ex, 0, lastTime)` : poids `Math.floor(w / 2 / 2.5) * 2.5`, rép. inchangées ; mode `reps` : `Math.max(1, Math.ceil(r / 2))`) ; `restFor` parcourt `sets` puis `warmUpSets ?? []`.
- [ ] **Step 4:** même commande — Expected: PASS ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: données des échauffements et des mouvements`.

### Task 2: Écritures

**Files:**
- Modify: `src/workout/programRepo.ts`, `src/workout/workoutRepo.ts`
- Test: `src/workout/programRepo.test.ts`, `src/workout/workoutRepo.test.ts`

**Interfaces:**
- Consumes: Task 1 types, `MOVE_MIN`, `MOVE_MAX`.
- Produces (`programRepo.ts`): `addMove(sessionId: string, block: MoveBlock, move: ProgramMove): Promise<void>` (déjà là → rien) ; `removeMove(sessionId, block, index: number, exerciseId: string)` ; `shiftMove(sessionId, block, index: number, delta: -1 | 1, exerciseId: string)` ; `setMoveSeconds(sessionId, block, index: number, seconds: number)` (borné 15–900, entier).
- Produces (`workoutRepo.ts`): `startWorkout` copie `warmUp` et `stretches` non vides (clé absente sinon) ; `validateWarmUp(id, exIndex: number, exerciseId: string, set: SetValues, now: Date)` (rien si l'exercice a déjà une série de travail ou n'est plus à cette place) ; `editWarmUp(id, exIndex, warmIndex: number, at: string, set: SetValues)` (garde `at`) ; `removeWarmUp(id, exIndex, warmIndex: number, at: string)` ; `markMove(id, block: MoveBlock, index: number, exerciseId: string, status: 'fait' | 'passe', now: Date)` (rien si déjà fait/passé ou pas à cette place) ; `skipMoves(id, block, now: Date)`.

- [ ] **Step 1: Tests qui échouent**

```ts
// programRepo.test.ts
const move = (exerciseId: string, seconds = 30) => ({ exerciseId, name: exerciseId, seconds, images: [`exos/${exerciseId}-main.webp`] })
test('mouvements : ajout sans doublon par partie, déplacer, retirer avec vérification, durée bornée', async () => {
  const id = await createSession('Pecs')
  await addMove(id, 'warmUp', move('a'))
  await addMove(id, 'warmUp', move('b'))
  await addMove(id, 'warmUp', move('a'))
  await addMove(id, 'stretches', move('a'))
  let s = (await listSessions())[0]
  expect(s.warmUp?.map((m) => m.exerciseId)).toEqual(['a', 'b'])
  expect(s.stretches?.map((m) => m.exerciseId)).toEqual(['a'])
  await shiftMove(id, 'warmUp', 0, 1, 'a')
  await shiftMove(id, 'warmUp', 0, 1, 'a') // plus à cette place : rien
  await setMoveSeconds(id, 'warmUp', 0, 5)
  await setMoveSeconds(id, 'warmUp', 1, 2000)
  s = (await listSessions())[0]
  expect(s.warmUp).toEqual([{ ...move('b'), seconds: 15 }, { ...move('a'), seconds: 900 }])
  await removeMove(id, 'warmUp', 0, 'a') // pas à cette place : rien
  await removeMove(id, 'warmUp', 1, 'a')
  expect((await listSessions())[0].warmUp?.map((m) => m.exerciseId)).toEqual(['b'])
})
// workoutRepo.test.ts
test('startWorkout copie échauffement et étirements ; sans eux, pas de clé', async () => {
  const s = await template()
  const withMoves = { ...s, warmUp: [move('high-knees')], stretches: [move('cat-cow')] }
  const id = await startWorkout(withMoves, t(18))
  expect(await db.workouts.get(id)).toMatchObject({ warmUp: [move('high-knees')], stretches: [move('cat-cow')] })
  await abandonWorkout(id)
  const id2 = await startWorkout(s, t(19))
  expect(await db.workouts.get(id2)).not.toHaveProperty('warmUp')
})
test('échauffements : ajout tant qu’aucune série, correction et retrait vérifiés par l’heure', async () => {
  const id = await startWorkout(await template(), t(18))
  await validateWarmUp(id, 0, 'bench', { weight: 40, reps: 10 }, t(18, 1))
  await validateWarmUp(id, 0, 'dips', { weight: 40, reps: 10 }, t(18, 2)) // pas à cette place : rien
  await validateWarmUp(id, 0, 'bench', { weight: 50, reps: 5 }, t(18, 3))
  await editWarmUp(id, 0, 0, t(18, 1).toISOString(), { weight: 42.5, reps: 10 })
  await removeWarmUp(id, 0, 1, t(18, 1).toISOString()) // pas la bonne heure : rien
  let ex = (await currentWorkout())!.exercises[0]
  expect(ex.warmUpSets).toEqual([{ weight: 42.5, reps: 10, at: t(18, 1).toISOString() }, { weight: 50, reps: 5, at: t(18, 3).toISOString() }])
  expect(ex.sets).toEqual([])
  await removeWarmUp(id, 0, 1, t(18, 3).toISOString())
  await validateSet(id, 0, { weight: 60, reps: 10 }, t(18, 5))
  await validateWarmUp(id, 0, 'bench', { weight: 40, reps: 10 }, t(18, 6)) // déjà une série : rien
  ex = (await currentWorkout())!.exercises[0]
  expect(ex.warmUpSets).toHaveLength(1)
})
test('mouvements : fait ou passé une fois, à sa place ; passer tout le reste', async () => {
  const s = await template()
  const id = await startWorkout({ ...s, warmUp: [move('a'), move('b'), move('c')] }, t(18))
  await markMove(id, 'warmUp', 0, 'a', 'passe', t(18, 1))
  await markMove(id, 'warmUp', 0, 'a', 'fait', t(18, 2)) // déjà passé : rien
  await markMove(id, 'warmUp', 0, 'b', 'passe', t(18, 2)) // pas à cette place : rien
  await markMove(id, 'warmUp', 1, 'b', 'fait', t(18, 3))
  await skipMoves(id, 'warmUp', t(18, 4))
  expect((await currentWorkout())!.warmUp).toEqual([
    { ...move('a'), status: 'passe', at: t(18, 1).toISOString() },
    { ...move('b'), status: 'fait', at: t(18, 3).toISOString() },
    { ...move('c'), status: 'passe', at: t(18, 4).toISOString() },
  ])
})
```

- [ ] **Step 2:** `npx vitest run src/workout/programRepo.test.ts src/workout/workoutRepo.test.ts` — Expected: FAIL (fonctions absentes).
- [ ] **Step 3:** Implémenter (programRepo : un `editMoves(sessionId, block, change)` en transaction comme `editExercises` ; workoutRepo : par `editRunning`, en rendant `{}` quand la vérification échoue).
- [ ] **Step 4:** même commande — Expected: PASS ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: écritures des échauffements et des mouvements`.

### Task 3: Séries d'échauffement à l'écran

**Files:**
- Modify: `src/workout/WorkoutPage.tsx`, `src/app/styles.css`
- Test: `src/workout/WorkoutPage.test.tsx`

**Interfaces:**
- Consumes: `warmUpPrefill`, `lastTimeWarmUps`, `validateWarmUp`, `editWarmUp`, `removeWarmUp`.

Comportement (spec § Séries d'échauffement) : bouton-lien « + Série d'échauffement » au-dessus de `.set-entry` quand le mode n'est pas `duree`, l'exercice n'a aucune série de travail et rien n'est en correction ; saisie en échauffement (« Échauffement n », indice de `warmUpPrefill`, « Valider l'échauffement n », lien « Annuler », ligne « Ne compte ni dans les séries ni dans les records. ») ; après validation, retour à la série de travail ; échauffements faits listés au-dessus des séries (`Corriger l'échauffement n : 40 kg × 10`), correction avec « Enregistrer l'échauffement n », « Retirer cet échauffement », « Annuler la correction ». Pas d'annonce de record pour un échauffement.

- [ ] **Step 1: Tests qui échouent**

```ts
test('série d’échauffement : hors séries et records, puis retour à la série 1', async () => {
  await db.workouts.add(w(8, 'terminee', [['bench-press', [kg(60, 10)]]]))
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  await tap('+ Série d’échauffement')
  expect(card().getByText('Échauffement 1')).toBeInTheDocument()
  expect(card().getByText('la moitié de ta série 1')).toBeInTheDocument()
  expect(card().getByText('Ne compte ni dans les séries ni dans les records.')).toBeInTheDocument()
  expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('30')
  await userEvent.clear(card().getByRole('textbox', { name: 'Poids' }))
  await userEvent.type(card().getByRole('textbox', { name: 'Poids' }), '100')
  await tap('Valider l’échauffement 1')
  expect(await screen.findByRole('button', { name: 'Corriger l’échauffement 1 : 100 kg × 10' })).toBeInTheDocument()
  expect(screen.getByText('Exercice 1 sur 1 · 0 / 3 séries')).toBeInTheDocument()
  expect(screen.queryByText(/Record battu/)).toBeNull()
  expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('60')
  await tap('+ Série d’échauffement')
  expect(card().getByText('comme l’échauffement 1')).toBeInTheDocument()
  await tap('Annuler')
  await validate(1)
  expect(screen.queryByRole('button', { name: '+ Série d’échauffement' })).toBeNull()
  const ex = (await currentWorkout())!.exercises[0]
  expect(ex.warmUpSets).toHaveLength(1)
  expect(ex.sets).toHaveLength(1)
})
test('échauffement : corriger puis retirer', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  await tap('+ Série d’échauffement')
  await tap('Valider l’échauffement 1')
  await tap(/^Corriger l’échauffement 1/)
  await userEvent.clear(card().getByRole('textbox', { name: 'Répétitions' }))
  await userEvent.type(card().getByRole('textbox', { name: 'Répétitions' }), '5')
  await tap('Enregistrer l’échauffement 1')
  expect(await screen.findByRole('button', { name: 'Corriger l’échauffement 1 : 10 kg × 5' })).toBeInTheDocument()
  await tap(/^Corriger l’échauffement 1/)
  await tap('Retirer cet échauffement')
  await vi.waitFor(async () => expect((await currentWorkout())!.exercises[0].warmUpSets).toEqual([]))
})
test('pas d’échauffement pour un exercice noté en durée', async () => {
  await begin({ id: 'a', name: 'Gainage', order: 0, exercises: [{ exerciseId: 'plank', name: 'Planche', sets: 3, mode: 'duree' }] })
  render(<Routed />)
  await screen.findByRole('button', { name: 'Valider la série 1' })
  expect(screen.queryByRole('button', { name: '+ Série d’échauffement' })).toBeNull()
})
test('la fois suivante : série 1 comme la dernière série de travail, échauffement comme le dernier échauffement', async () => {
  const past = w(8, 'terminee', [['bench-press', [kg(60, 10)]]])
  past.exercises[0].warmUpSets = [kg(40, 10)]
  await db.workouts.add(past)
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [BENCH] })
  render(<Routed />)
  expect(await card().findByRole('textbox', { name: 'Poids' })).toHaveValue('60')
  expect(card().getByText(/^La dernière fois : 60 kg × 10/)).toBeInTheDocument()
  await tap('+ Série d’échauffement')
  expect(card().getByRole('textbox', { name: 'Poids' })).toHaveValue('40')
  expect(card().getByText('comme la dernière fois')).toBeInTheDocument()
})
```

- [ ] **Step 2:** `npx vitest run src/workout/WorkoutPage.test.tsx` — Expected: FAIL (bouton absent).
- [ ] **Step 3:** Implémenter dans `RunningWorkout` (état `warm: boolean` et `editingWarm?: number`, distincts de `editing` ; la clé de brouillon `slotKey` les inclut) ; styles `.warm-row` (même ligne que `.set-row`, texte atténué).
- [ ] **Step 4:** même commande — Expected: PASS (anciens tests compris) ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: séries d'échauffement pendant la séance`.

### Task 4: Modifier la séance et choisir un mouvement

**Files:**
- Create: `src/workout/moveSuggestions.ts`, `src/workout/MoveList.tsx`
- Modify: `src/workout/EditSessionPage.tsx`, `src/workout/ExercisePicker.tsx`, `src/workout/WorkoutModule.tsx` (passer `bloc` au choix), `src/app/styles.css`
- Test: `src/workout/moveSuggestions.test.ts`, `src/workout/EditProgram.test.tsx`, `src/workout/ExercisePicker.test.tsx`

**Interfaces:**
- Consumes: `addMove`, `removeMove`, `shiftMove`, `setMoveSeconds`, `stepDuration`, `defaultMoveSeconds`, `MOVE_MIN`, `MOVE_MAX` ; `exerciseImages`, `exercisesOf`, `GROUPS`, `EXERCISES`.
- Produces (`moveSuggestions.ts`, importé seulement par le choix d'exercice, qui charge déjà la bibliothèque) : `suggestedStretches(exercises: { exerciseId: string }[], customs: CustomExercise[]): { group: MuscleGroup; stretches: Exercise[] }[]`.
- Route : `#/programme/mon-programme/choisir?seance=<id>&bloc=echauffement|etirements` (`bloc` absent : comme aujourd'hui).

- [ ] **Step 1: Tests qui échouent**

```ts
// moveSuggestions.test.ts
test('étirements des groupes travaillés, dans l’ordre des groupes, chacun une fois', () => {
  const r = suggestedStretches([{ exerciseId: 'barbell-curl' }, { exerciseId: 'bench-press' }, { exerciseId: 'perso:x' }], [{ id: 'perso:x', name: 'X', mode: 'poids', group: 'triceps' }])
  // Biceps : la bibliothèque n'a aucun étirement des biceps, le groupe n'apparaît pas.
  expect(r.map((g) => g.group.id)).toEqual(['pectoraux', 'triceps'])
  expect(r[0].stretches.map((e) => e.id)).toContain('doorway-chest-stretch')
  expect(r.every((g) => g.stretches.every((e) => e.category === 'stretching'))).toBe(true)
  const ids = r.flatMap((g) => g.stretches.map((e) => e.id))
  expect(new Set(ids).size).toBe(ids.length)
  expect(r.find((g) => g.group.id === 'triceps')?.stretches.map((e) => e.id)).toContain('overhead-triceps-stretch')
})
test('exercices perso sans groupe : aucune suggestion', () => {
  expect(suggestedStretches([{ exerciseId: 'perso:y' }], [{ id: 'perso:y', name: 'Y', mode: 'poids' }])).toEqual([])
})
// EditProgram.test.tsx — séance { id: 's', exercises: [bench-press] } en base
test('parties Échauffement et Étirements : vides avec leur bouton', async () => {
  // … ouvrir #/programme/mon-programme/modifier?seance=s
  expect(screen.getByRole('heading', { name: 'Échauffement' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '+ Ajouter à l’échauffement' })).toHaveAttribute('href', '#/programme/mon-programme/choisir?seance=s&bloc=echauffement')
  expect(screen.getByRole('link', { name: '+ Ajouter un étirement' })).toHaveAttribute('href', '#/programme/mon-programme/choisir?seance=s&bloc=etirements')
})
test('mouvement : durée par pas, bornes grisées, déplacer et retirer', async () => {
  // séance avec warmUp [rameur 300 s, chat-vache 15 s]
  await userEvent.click(screen.getByRole('button', { name: 'Plus de temps : Rameur' }))
  await vi.waitFor(async () => expect((await db.programSessions.get('s'))!.warmUp![0].seconds).toBe(360))
  expect(screen.getByRole('button', { name: 'Moins de temps : Chat-vache' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Monter Chat-vache dans l’échauffement' }))
  await userEvent.click(screen.getByRole('button', { name: 'Retirer Rameur de l’échauffement' }))
  await vi.waitFor(async () => expect((await db.programSessions.get('s'))!.warmUp!.map((m) => m.exerciseId)).toEqual(['cat-cow']))
})
// ExercisePicker.test.tsx
test('échauffement : Cardio puis Pour cette séance ; ajout à 5 min avec illustrations, retour', async () => {
  // #/programme/mon-programme/choisir?seance=s&bloc=echauffement, séance avec bench-press
  expect(await screen.findByRole('heading', { level: 1, name: 'Ajouter à l’échauffement' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Cardio' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Pour cette séance' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Créer un exercice' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter Rameur' }))
  await vi.waitFor(() => expect(location.hash).toBe('#/programme/mon-programme/modifier?seance=s'))
  expect((await db.programSessions.get('s'))!.warmUp).toEqual([{ exerciseId: 'rowing-machine', name: 'Rameur', seconds: 300, images: ['exos/rowing-machine-start.webp', 'exos/rowing-machine-peak.webp'] }])
})
test('étirements : pas de cardio ni d’exercices perso, 30 s, « Déjà ajouté » propre à la partie', async () => {
  // séance avec bench-press, warmUp [doorway-chest-stretch], stretches [] ; un exercice perso en base
  expect(screen.queryByRole('heading', { name: 'Cardio' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Mes exercices' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter Étirement des pectoraux bras en chandelier' }))
  await vi.waitFor(async () => expect((await db.programSessions.get('s'))!.stretches).toEqual([expect.objectContaining({ exerciseId: 'doorway-chest-stretch', seconds: 30 })]))
})
```

- [ ] **Step 2:** `npx vitest run src/workout/moveSuggestions.test.ts src/workout/EditProgram.test.tsx src/workout/ExercisePicker.test.tsx` — Expected: FAIL.
- [ ] **Step 3:** Implémenter. `MoveList` : une partie (titre h2, ligne d'explication, liste, lien d'ajout) ; durée affichée par `formatSeconds` ; − grisé à `MOVE_MIN`, + grisé à `MOVE_MAX` ; libellés « Plus de temps : X », « Moins de temps : X », « Monter X dans l’échauffement » / « … dans les étirements », « Descendre … », « Retirer X de l’échauffement » / « … des étirements » ; garde `useInFlight(TAP_GUARD_MS)` + `inert` comme la liste d'exercices. Échauffement au-dessus de « Exercices », étirements après la ligne « Il se choisit… ». Le choix en mode `bloc` : titre, sections, ajout par `addMove` avec `images: exerciseImages(e)` et `seconds: defaultMoveSeconds(e.category)`, retour.
- [ ] **Step 4:** même commande — Expected: PASS ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: échauffement et étirements dans le programme`.

### Task 5: Pendant la séance et écran de fin

**Files:**
- Create: `src/workout/MoveCard.tsx`
- Modify: `src/workout/WorkoutPage.tsx`, `src/workout/WorkoutSummary.tsx`, `src/app/styles.css`
- Test: `src/workout/MoveCard.test.tsx`, `src/workout/WorkoutPage.test.tsx`

**Interfaces:**
- Consumes: `pendingIndex`, `doneCount`, `markMove`, `skipMoves`, `beep`, `primeSound`, `useWakeLock`, `clock`.
- Produces: `MoveCard({ move, label, onDone }: { move: WorkoutMove; label: string; onDone: (status: 'fait' | 'passe') => void })` — `label` = « Échauffement » ou « Étirements » ; région nommée `${label} : ${move.name}` ; compte à rebours recalculé depuis l'heure de départ (tick 250 ms + `visibilitychange`) ; bip seulement si la fin est vue en direct (`LIVE_MS` 1 500 ms, page visible), `onDone('fait')` une fois à zéro.

Comportement (spec § Pendant la séance) : carte d'échauffement tant que `pendingIndex(workout.warmUp) >= 0` (à la place de la carte d'exercice ; ligne « Échauffement · n sur N » ; « Ensuite » liste tous les exercices à faire ; lien « Passer l'échauffement ») ; carte d'étirements quand aucun exercice n'est ouvert et `pendingIndex(workout.stretches) >= 0` (ligne « Étirements · n sur N », lien « Passer les étirements ») ; « Terminer la séance » sans question de plus ; écran de fin : « Échauffement : x sur N · Étirements : y sur M » pour les parties présentes.

- [ ] **Step 1: Tests qui échouent**

```ts
// MoveCard.test.tsx — vi.mock('./restSignals', …) comme RestBanner.test ; vi.useFakeTimers({ toFake: ['Date'] })
test('Démarrer → compte à rebours → bip et fait à zéro', async () => {
  const onDone = vi.fn()
  render(<MoveCard move={{ exerciseId: 'cat-cow', name: 'Chat-vache', seconds: 30, images: ['exos/cat-cow-main.webp'] }} label="Étirements" onDone={onDone} />)
  const card = within(screen.getByRole('region', { name: 'Étirements : Chat-vache' }))
  expect(card.getByRole('timer')).toHaveTextContent('0:30')
  await userEvent.click(card.getByRole('button', { name: 'Démarrer' }))
  expect(card.getByRole('button', { name: 'C’est fait' })).toBeInTheDocument()
  vi.setSystemTime(Date.now() + 30_200)
  await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith('fait'))
  expect(beep).toHaveBeenCalledTimes(1)
  expect(onDone).toHaveBeenCalledTimes(1)
})
test('fin vue au retour dans l’appli : fait, sans bip', async () => {
  // Démarrer, puis document.visibilityState 'hidden', avancer de 5 min, revenir 'visible' + visibilitychange
  // → onDone('fait'), beep non appelé
})
test('Passer et C’est fait', async () => { /* Passer → onDone('passe') ; Démarrer puis C’est fait → onDone('fait') */ })
// WorkoutPage.test.tsx
test('échauffement de séance avant la première série, puis étirements avant Terminer', async () => {
  await begin({ id: 'a', name: 'Pecs', order: 0, exercises: [ex('bench-press', 'Développé couché', 1)],
    warmUp: [{ exerciseId: 'high-knees', name: 'Montées de genoux', seconds: 30, images: [] }, { exerciseId: 'cat-cow', name: 'Chat-vache', seconds: 30, images: [] }],
    stretches: [{ exerciseId: 'doorway-chest-stretch', name: 'Étirement des pectoraux', seconds: 30, images: [] }] })
  render(<Routed />)
  expect(await screen.findByText('Échauffement · 1 sur 2')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: /Exercice en cours/ })).toBeNull()
  expect(within(screen.getByRole('list', { name: 'Ensuite' })).getByText('Développé couché')).toBeInTheDocument()
  await tap('Passer')
  expect(await screen.findByText('Échauffement · 2 sur 2')).toBeInTheDocument()
  await tap('Passer l’échauffement')
  await validate(1)
  expect(await screen.findByText('Étirements · 1 sur 1')).toBeInTheDocument()
  await tap('Démarrer')
  await tap('C’est fait')
  await tap('Terminer la séance')
  expect(await screen.findByText('Échauffement : 0 sur 2 · Étirements : 1 sur 1')).toBeInTheDocument()
  expect(screen.getByText('+100 XP')).toBeInTheDocument()
})
test('« Passer » touché deux fois vite : un seul mouvement passé', async () => {
  // warmUp de 3 mouvements ; deux clics sans attendre → warmUp[0] passé, warmUp[1] encore à faire
})
test('séance d’avant (sans échauffement ni étirements) : comme avant', async () => {
  // w(…'en-cours') sans clés → carte d’exercice tout de suite, « Toutes les séries sont faites » à la fin, pas de ligne de mouvements à l’écran de fin
})
```

- [ ] **Step 2:** `npx vitest run src/workout/MoveCard.test.tsx src/workout/WorkoutPage.test.tsx` — Expected: FAIL.
- [ ] **Step 3:** Implémenter. Illustrations : `<img src={import.meta.env.BASE_URL + path} alt="">` côte à côte (`.move-images`, deux colonnes, carrés) ; « Voir la démonstration » comme la carte d'exercice ; garde `useInFlight(TAP_GUARD_MS)` + `inert` sur la carte ; la carte est montée avec `key={bloc + index}` pour repartir de zéro à chaque mouvement ; `useWakeLock(running)`.
- [ ] **Step 4:** même commande, puis `npx vitest run` — Expected: PASS ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: échauffement et étirements pendant la séance`.

### Task 6: Bout en bout à 320 px

**Files:**
- Create: `e2e/echauffement.spec.ts`

- [ ] **Step 1:** Parcours à 320 px : créer une séance « Pecs » avec « Développé couché à la barre » (1 série), ajouter « Rameur » à l'échauffement (5 min, durée baissée à 4 min) et un étirement suggéré « Pour cette séance » ; démarrer ; « Passer » le rameur ; « + Série d'échauffement », valider ; valider la série 1 ; « Démarrer » l'étirement puis « C'est fait » ; « Terminer la séance » ; écran de fin avec « Échauffement : 0 sur 1 · Étirements : 1 sur 1 ». `fitsWidth` (comme `e2e/fibres-eau.spec.ts`) à chaque écran ; l'illustration de l'étirement se charge (`naturalWidth > 0`).
- [ ] **Step 2:** `npx playwright test e2e/echauffement.spec.ts --trace off` — Expected: PASS ; puis toute la suite e2e — Expected: tout PASS.
- [ ] **Step 3:** commit `test: échauffement et étirements de bout en bout à 320 px`.
