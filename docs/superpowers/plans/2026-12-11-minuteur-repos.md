# Minuteur de repos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Régler un repos entre séries par exercice et un repos entre exercices par séance, et afficher pendant la séance un
compte à rebours qui part à la validation d'une série.

**Architecture:** Deux champs optionnels sur le programme, copiés dans la séance au démarrage. L'état du repos est
**calculé** à partir de l'heure (`at`) de la dernière série validée et de l'exercice affiché (`restFor`), jamais stocké.
Un bandeau (`RestBanner`) affiche ce calcul, garde l'écran allumé pendant le repos et fait un bip à la fin.

**Tech Stack:** React 19, TypeScript, Dexie 4 (`useLiveQuery`), Vitest + Testing Library (jsdom, fake-indexeddb), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-11-minuteur-repos-design.md`

## Global Constraints

- Textes en français, tutoiement ; durées au format de `formatSeconds` (« 1 min 30 s », « 45 s », « 2 min ») ; 0 s → « Aucun ».
- Défauts : repos entre séries **90 s**, repos entre exercices **120 s** (valeur absente = défaut).
- Réglage : pas de **15 s**, de **0 à 300 s** ; 0 = pas de minuteur.
- Minuteur : départ à la validation d'une série (jamais à une correction) ; même exercice ensuite → repos de l'exercice ;
  sinon → repos de la séance ; plus rien à faire ou durée 0 → pas de bandeau.
- « +30 s » et « Passer » ne valent que pour le repos en cours, en mémoire (perdus au rechargement, c'est voulu).
- Bip seulement si la fin est vue en direct (appli visible) ; pas de bip rattrapé au retour dans l'appli.
- Pas de nouvelle version Dexie (champs non indexés). Boutons d'au moins 44 px. Aucun identifiant de modèle dans le code.

## Review Focus

1. Retour dans l'appli après la fin du repos (onglet caché puis visible) : « Repos terminé » sans bip → test Task 4.
2. Correction d'une série pendant le repos : le compte à rebours ne repart pas de zéro → test Task 4.
3. Séance en cours démarrée avant la mise à jour (aucun champ de repos) : défauts 90 s / 120 s → test Task 1.
4. « Plus tard » pendant un repos entre séries : le bandeau devient « avant l'exercice suivant » avec le repos de séance → test Task 1.
5. Écran 320 px : ligne « Repos » de l'éditeur et bandeau sans débordement, boutons ≥ 44 px → tests e2e Tasks 2 et 4.

---

### Task 1: Données et calcul du repos

**Files:**
- Modify: `src/db/types.ts` (ProgramExercise, ProgramSession, WorkoutExercise, Workout)
- Create: `src/workout/rest.ts`, `src/workout/rest.test.ts`
- Modify: `src/workout/programRepo.ts`, `src/workout/programRepo.test.ts`
- Modify: `src/workout/workoutRepo.ts`, `src/workout/workoutRepo.test.ts`

**Interfaces:**
- Produces (types): `ProgramExercise.rest?: number`, `ProgramSession.restBetween?: number`, `WorkoutExercise.rest?: number`,
  `Workout.restBetween?: number` (secondes).
- Produces (`rest.ts`): `DEFAULT_REST = 90`, `DEFAULT_REST_BETWEEN = 120`, `REST_STEP = 15`, `REST_MAX = 300`;
  `formatRest(seconds: number): string`; `clock(seconds: number): string` (« 1:24 », « 0:05 », « 2:00 »);
  `interface RestState { startedAt: number; duration: number; kind: 'series' | 'exercice'; nextName: string; nextSet: number }`;
  `restFor(workout: Workout, current: number): RestState | undefined`.
- Produces (`programRepo.ts`): `setRest(sessionId: string, index: number, seconds: number): Promise<void>`,
  `setRestBetween(sessionId: string, seconds: number): Promise<void>` (arrondi au multiple de 15, borné 0–300).

- [ ] **Step 1: Write the failing tests** in `rest.test.ts`

```ts
test('formatRest et clock', () => {
  expect([0, 45, 90, 120, 300].map(formatRest)).toEqual(['Aucun', '45 s', '1 min 30 s', '2 min', '5 min'])
  expect([84, 5, 120, 0].map(clock)).toEqual(['1:24', '0:05', '2:00', '0:00'])
})
test('même exercice ensuite → repos de l’exercice, depuis l’heure de la dernière série', () => {
  // séance : bench (rest 150, 1 série faite à 18:00) puis dips ; current = 0
  expect(restFor(wk, 0)).toEqual({ startedAt: Date.parse(at18), duration: 150, kind: 'series', nextName: 'Développé couché', nextSet: 2 })
})
test('exercice suivant (ou « Plus tard ») → repos de séance', () => {
  // même séance, current = 1 (dips) ; restBetween 90
  expect(restFor(wk, 1)).toMatchObject({ duration: 90, kind: 'exercice', nextName: 'Dips', nextSet: 1 })
})
test('valeurs absentes → 90 s entre séries, 120 s entre exercices', () => { /* exercices et séance sans rest */ })
test('pas de série, plus rien à faire (current −1) ou durée 0 → undefined', () => { /* trois expect(...).toBeUndefined() */ })
test('la dernière série est celle à l’heure la plus récente, tous exercices confondus', () => {
  // bench : série à 18:00 ; dips : série à 18:05 ; current = 0 → kind 'exercice', startedAt 18:05
})
```

Add to `programRepo.test.ts`: `setRest(id, 0, 140)` → `rest` 135 ; `setRest(id, 0, 400)` → 300 ; `setRest(id, 0, -5)` → 0 ;
`setRestBetween(id, 50)` → `restBetween` 45. Add to `workoutRepo.test.ts`: a session with `rest: 150` on bench and
`restBetween: 60` → `startWorkout` copies `exercises[0].rest === 150` and `restBetween === 60`; the existing
« startWorkout copie … » test stays green unchanged (absent values stay absent).

- [ ] **Step 2: Run** `npx vitest run src/workout/rest.test.ts src/workout/programRepo.test.ts src/workout/workoutRepo.test.ts` — Expected: FAIL (module `./rest` introuvable, `setRest` non exporté, `rest` undefined).
- [ ] **Step 3: Implement** types, `rest.ts`, the two setters (same pattern as `setSets`), and the copy in `startWorkout`
  (`rest: e.rest`, `restBetween: session.restBetween`). `restFor`: last set = max of `Date.parse(s.at)` over all sets,
  ignoring NaN; `current < 0` or no set → undefined; same `exerciseId` as the current exercise → `kind 'series'`,
  `duration = lastEx.rest ?? DEFAULT_REST`; else `kind 'exercice'`, `duration = workout.restBetween ?? DEFAULT_REST_BETWEEN`;
  `duration <= 0` → undefined; `nextSet = current exercise sets.length + 1`. `formatRest(0)` → 'Aucun', else `formatSeconds`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat: temps de repos dans le programme et calcul du repos en séance`.

### Task 2: Réglage dans « Modifier la séance »

**Files:**
- Create: `src/workout/RestStepper.tsx`
- Modify: `src/workout/EditSessionPage.tsx`, `src/app/styles.css`, `src/workout/EditProgram.test.tsx`, `e2e/layout.spec.ts`

**Interfaces:**
- Consumes: `setRest`, `setRestBetween`, `DEFAULT_REST`, `DEFAULT_REST_BETWEEN`, `REST_STEP`, `REST_MAX`, `formatRest` (Task 1).
- Produces: `RestStepper({ value, less, more, onChange }: { value: number; less: string; more: string; onChange: (s: number) => void })`
  — `less`/`more` are the buttons' accessible names; − disabled at 0, + disabled at 300; value shown with `formatRest`.

- [ ] **Step 1: Write the failing test** in `EditProgram.test.tsx`

```ts
test('repos entre séries par exercice et repos entre exercices, par pas de 15 s', async () => {
  await db.programSessions.add({ id: 's', name: 'Pecs', order: 0, exercises: [ex('bench', 'Développé couché')] })
  location.hash = '#/programme/mon-programme/modifier?seance=s'
  render(<Routed />)
  const row = within(await screen.findByRole('listitem'))
  expect(row.getByText('Repos')).toBeInTheDocument()
  expect(row.getByText('1 min 30 s')).toBeInTheDocument()
  await userEvent.click(row.getByRole('button', { name: 'Plus de repos : Développé couché' }))
  await vi.waitFor(async () => expect((await db.programSessions.get('s'))?.exercises[0].rest).toBe(105))
  expect(screen.getByRole('heading', { name: 'Repos entre exercices' })).toBeInTheDocument()
  expect(screen.getByText("Avant l'exercice suivant")).toBeInTheDocument()
  expect(screen.getByText('2 min')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Moins de repos entre exercices' }))
  await vi.waitFor(async () => expect((await db.programSessions.get('s'))?.restBetween).toBe(105))
})
test('à 0 s le repos affiche « Aucun » et − est grisé', async () => { /* rest: 0 → 'Aucun', bouton « Moins de repos : … » disabled */ })
```

In `e2e/layout.spec.ts` (320 px), seed `programSessions` « Pecs » with « Extension triceps au-dessus de la tête à
l'haltère » and « Développé couché », open `#/programme/mon-programme/modifier?seance=…`: every `.edit-ex-rest .sets-stepper`
right edge ≤ 320, its buttons ≥ 44 px tall, the « Repos » text wider than 40 px.

- [ ] **Step 2: Run** `npx vitest run src/workout/EditProgram.test.tsx` and `npx playwright test e2e/layout.spec.ts --trace off` — Expected: FAIL (texte « Repos » introuvable ; `.edit-ex-rest` absent).
- [ ] **Step 3: Implement** `RestStepper` with the `.sets-stepper` markup (value in `.sets-count.rest-count`), then in
  `SessionEditor`: per exercise a `span.edit-ex-rest` after `.edit-ex-controls` — label `span.rest-text` (« Repos » +
  `span.muted.small` « entre les séries ») and `RestStepper` (`less` « Moins de repos : {name} », `more` « Plus de repos : {name} »,
  value `e.rest ?? DEFAULT_REST`, step `REST_STEP`); after the list, before « + Ajouter un exercice » and only when the séance
  has exercises: `h2.label.edit-heading` « Repos entre exercices » + `div.card.rest-between` (« Avant l'exercice suivant »,
  small « Après la dernière série d'un exercice », `RestStepper` with « Moins/Plus de repos entre exercices »). CSS from the
  mockup script (`scratchpad/mock/mock.cjs`): `.edit-ex-rest`, `.rest-text`, `.rest-count` (min-width 96px, nowrap), `.rest-between`.
- [ ] **Step 4: Run** the same commands — Expected: PASS.
- [ ] **Step 5: Commit** `feat: réglage des temps de repos dans Modifier la séance`.

### Task 3: Bip et écran allumé

**Files:**
- Create: `src/workout/restSignals.ts`, `src/workout/restSignals.test.ts`

**Interfaces:**
- Produces: `primeSound(): void` (à appeler dans le toucher de « Valider » : crée ou relance l'`AudioContext`, et met
  `navigator.audioSession.type = 'ambient'` quand il existe) ; `beep(): void` (deux bips courts ~880 Hz, ~150 ms,
  rien si pas d'`AudioContext` préparé) ; `useWakeLock(active: boolean): void`.

- [ ] **Step 1: Write the failing tests** (`renderHook` from Testing Library; stub `navigator.wakeLock` with
  `request = vi.fn(async () => ({ release: vi.fn(async () => {}) }))`):
  - `useWakeLock(true)` → `request('screen')` once; rerender `false` → the sentinel's `release` called.
  - while active, `document.visibilityState` becomes `'hidden'` then `'visible'` (dispatch `visibilitychange`) → `request` called again.
  - without `navigator.wakeLock` or with `request` rejecting → no throw.
  - `beep()` before `primeSound()` and without `AudioContext` → no throw; with a stub `AudioContext` (createOscillator/createGain
    spies), `primeSound(); beep()` → two oscillators started, `navigator.audioSession.type === 'ambient'` when stubbed.
- [ ] **Step 2: Run** `npx vitest run src/workout/restSignals.test.ts` — Expected: FAIL (module introuvable).
- [ ] **Step 3: Implement** in `restSignals.ts` (module-level `AudioContext` singleton; hook keeps the sentinel in a ref,
  releases on inactive/unmount, re-requests on `visibilitychange` → visible while active; every call wrapped in try/catch).
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat: bip de fin de repos et écran allumé pendant le repos`.

### Task 4: Bandeau de repos dans la séance

**Files:**
- Create: `src/workout/RestBanner.tsx`, `src/workout/RestBanner.test.tsx`
- Modify: `src/workout/WorkoutPage.tsx`, `src/app/styles.css`, `src/workout/WorkoutPage.test.tsx`, `e2e/layout.spec.ts`

**Interfaces:**
- Consumes: `RestState`, `restFor`, `clock` (Task 1); `beep`, `primeSound`, `useWakeLock` (Task 3).
- Produces: `RestBanner({ rest }: { rest: RestState })`, rendered by `WorkoutPage` as `<RestBanner key={rest.startedAt} rest={rest} />`
  right after `.xp-bar` (the key resets « +30 s » and « Passer » at each new set).

- [ ] **Step 1: Write the failing tests**

`RestBanner.test.tsx` (`vi.useFakeTimers({ now: T })`, `vi.mock('./restSignals')`, advance with `act(() => vi.advanceTimersByTime(ms))`):
- running: `section` named « Repos » shows « Repos avant la série 2 », « Développé couché », `role="timer"` « 1:30 »; after
  66 s → « 0:24 »; `useWakeLock` last called with `true`.
- « +30 s » → « 0:54 » ; « Passer » → `section` gone, `useWakeLock` last called with `false`.
- kind `'exercice'` → « Repos avant l'exercice suivant ».
- end seen live: advance past the end → « Repos terminé, c'est reparti ! », « Série 2 · Développé couché », no buttons,
  `beep` called once, `useWakeLock(false)`.
- end not seen live: render with `startedAt` 10 min ago → « Repos terminé… » and `beep` not called; same when the interval
  first ticks more than 1,5 s after the end (simulate: hide the document, jump 5 min, show it and dispatch `visibilitychange`).

`WorkoutPage.test.tsx` (existing harness, only `Date` faked):
- 1 exercise × 3 séries, `rest: 150`: after `validate(1)` → timer « 2:30 » and « Repos avant la série 2 »; after `validate(3)` → no « Repos » region.
- 2 exercises, no rest values: after the 3rd set of the first → « Repos avant l'exercice suivant » + timer « 2:00 ».
- correction: `validate(1)`, `vi.setSystemTime(+60 s)`, correct série 1 (« Corriger la série 1 … » → « Enregistrer la série 1 ») → timer « 0:30 ».

`e2e/layout.spec.ts` (320 px): seed the same séance plus a running `workouts` entry whose first exercise has one set at
`new Date().toISOString()`, open `#/programme/seance`: `.rest-band` right edge ≤ 320, « +30 s » and « Passer » ≥ 44 px tall,
`role=timer` visible.

- [ ] **Step 2: Run** `npx vitest run src/workout/RestBanner.test.tsx src/workout/WorkoutPage.test.tsx` and the e2e file — Expected: FAIL (module introuvable / région « Repos » absente / `.rest-band` absent).
- [ ] **Step 3: Implement** `RestBanner`: state `extra` (s), `skipped`, `now` (ticks every 250 ms while running, and on
  `visibilitychange`); `end = startedAt + (duration + extra) * 1000`; `left = ceil((end - now) / 1000)`; running → label,
  small `nextName`, `role="timer"` with `clock(left)`, bar `.rest-bar i` width = `left / (duration + extra)` (bar empties, as
  in the approved mockup), buttons « +30 s » / « Passer »; done → class `done`, title + `Série {nextSet} · {nextName}`.
  An always-present `span.sr-only[role=status]` gets « Repos terminé » at the end. Beep only when the tick that first sees
  `now >= end` is within 1 500 ms of `end` and the document is visible. `useWakeLock(running && !skipped)`.
  `WorkoutPage`: `const rest = restFor(workout, current)`; render the banner; on « Valider » (not « Enregistrer ») call
  `primeSound()` synchronously in `onClick` before `save()`. CSS from the mockup (`.rest-band` sticky at
  `top: calc(env(safe-area-inset-top) + 8px)`, `z-index: 5`, `.rest-top`, `.rest-what`, `.rest-time`, `.rest-bar`, `.rest-actions`, `.rest-band.done`).
- [ ] **Step 4: Run** the same commands — Expected: PASS.
- [ ] **Step 5: Commit** `feat: bandeau du minuteur de repos pendant la séance`.

### Task 5: Vérification complète

**Files:**
- Modify: `docs/superpowers/specs/2026-12-11-minuteur-repos-design.md` (« barre qui se remplit » → « barre bleue qui se vide »,
  comme sur la maquette validée)

- [ ] **Step 1: Run the whole suite** `npx tsc --noEmit && npx vitest run && npx playwright test --trace off` — Expected: all green.
- [ ] **Step 2: Screenshots** of « Modifier la séance » and the séance banner at 320 and 390 px, checked by eye against the mockup.
- [ ] **Step 3: Commit** `docs: minuteur de repos, barre qui se vide`.
