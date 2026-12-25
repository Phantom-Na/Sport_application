# Onglet Sport et course à pied — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** l'onglet Programme devient Sport, avec Musculation et une course à pied qu'on note après coup, visible dans le Journal, la semaine et l'échelon commun.

**Architecture:** les règles de la course sont des fonctions pures (`src/running/runs.ts`) ; `computeProgress` additionne les gains des séances et des courses. Les écrans vivent dans `src/running/`, chargés avec `WorkoutModule`. Rien n'est figé en base sauf l'objectif copié sur chaque course.

**Tech Stack:** React 19, TypeScript, Dexie 4, Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-25-sport-course-a-pied-design.md

## Global Constraints

- Français, tutoiement ; 320 px sans débordement ; cibles de 44 px ; contraste 4,5 pour 1 ; nombre et unité liés par `NBSP`.
- Aucune nouvelle dépendance. Aucune donnée existante ne change ; la restauration d'une ancienne sauvegarde marche.
- Couleurs : `--run-bg: #22371a`, `--run-text: #b9ec8f`, `--run-bar: #7fc24a`, `--on-run: #13230c`.
- Jamais de push sur `main`.

## Review Focus

1. Double toucher sur « Enregistrer », ou retour arrière après l'enregistrement : une seule course (tâche 5, tâche 7).
2. Course notée après minuit, ou à cheval sur minuit : elle est du jour du départ (tâche 5).
3. Course ancienne ajoutée après coup, corrigée ou supprimée : XP, records et bonus se recalculent sans doublon (tâche 2).
4. Faute de frappe (0,8 km pour 8 km) : refusée, pas de record impossible (tâches 2 et 5).
5. Ancienne base et ancienne sauvegarde, sans courses (tâche 1).

---

### Task 1: Données et sauvegarde

**Files:** Modify `src/db/types.ts`, `src/db/db.ts`, `src/backup/backup.ts`, `src/lib/dates.ts`, `src/weight/weight.ts` ; Create `src/running/runsRepo.ts` ; Test `src/db/db.test.ts`, `src/backup/backup.test.ts`, `src/running/runsRepo.test.ts`

**Interfaces — Produces:**
- `type RunFeeling = 'facile' | 'normal' | 'dur'`
- `interface Run { id: string; date: string; time: string; meters: number; seconds: number; feeling?: RunFeeling; weeklyGoalKm: number }`
- `ProgramSetting.key: 'weeklyGoal' | 'weeklyRunKm'` ; `db.runs` (`id, date`) ; `weekStartKey(dateKey)` déménage de `weight.ts` vers `lib/dates.ts`
- `runsRepo` : `type RunInput = Omit<Run, 'id' | 'weeklyGoalKm'>`, `addRun(r): Promise<string>`, `updateRun(id, r): Promise<void>`, `deleteRun(id)`, `listRuns(): Promise<Run[]>`, `DEFAULT_RUN_GOAL = 10`, `getRunGoal()`, `setRunGoal(km)`, `stepRunGoal(km: number, dir: -1 | 1): number`

- [ ] Tests : base v7 → v8 sans perte et `runs` vide ; `DATA_TABLES` contient `runs` ; la sauvegarde aller-retour garde une course et l'objectif, `schemaVersion` 8 ; une sauvegarde v7 se restaure sans course ; `addRun` copie l'objectif en vigueur ; `updateRun` garde `weeklyGoalKm` et enlève un ressenti retiré ; `stepRunGoal` : 10→11, 20→25, 25→20, 20→19, 1→1, 150→150.
- [ ] Les voir échouer, écrire, les voir passer, commit.

### Task 2: Règles de la course

**Files:** Create `src/running/runs.ts`, `src/running/format.ts`, `src/workout/xp.ts` ; Test `src/running/runs.test.ts`, `src/running/format.test.ts`

**Interfaces — Produces:**
- `xp.ts` : `SESSION_XP`, `WEEK_XP`, `RECORD_XP` (retirés de `progress.ts`)
- `runs.ts` : `type RunRecordKind = '5km' | '10km' | 'distance'` ; `interface RunRecord { kind: RunRecordKind; value: number; previous: number }` ; `interface RunGain { runId: string; counted: boolean; weekBonus: boolean; records: RunRecord[]; xp: number }` ; `runsInOrder(runs)` ; `runEndedAt(run): string` (ISO) ; `paceOf({ meters, seconds }): number` (s/km arrondi) ; `bestOf(runs): Partial<Record<RunRecordKind, number>>` ; `runGains(runs): Map<string, RunGain>` ; `weekMeters(runs, dateKey)` ; `lastWeeks(runs, today, count = 8): { monday: string; meters: number }[]` ; `weekBonus(runs, dateKey): boolean` ; `runProblem(run, now: Date): string | null`
- `format.ts` : `formatKm(m)`, `formatDuration(s)`, `formatPace(run)`, `runDay(dateKey, today)`, `bonusLine(meters, goalKm, earned)`, `RECORD_NAMES`, `formatRecord(kind, value)`

- [ ] Tests : 8 km en 43:12 → allure 324, 5 km en 1620 ; première course sans record ; record strict (même temps arrondi = pas de record) ; 4,99 km ne donne pas de 5 km ; +100 une fois par jour, à la première course d'au moins 1 km (0,5 km puis 5 km le même jour : la seconde compte) ; bonus une fois par semaine, à la course qui atteint l'objectif, tous les kilomètres comptant ; objectif copié : le baisser ou le monter ensuite ne change pas un bonus gagné ; ajouter une course ancienne décale le record et garde un seul bonus ; semaines du lundi au dimanche, semaine vide à 0 ; `runEndedAt` passe minuit ; `runProblem` : 0,8 km en 43 min, 8 km en 4 min, 301 km, départ dans le futur, et `null` pour une course normale ; textes `8 km`, `5,2 km`, `43:12`, `1:05:20`, `5:24 /km`, `Aujourd’hui`, `Hier`, `Mardi 22 déc.`, l'année quand elle diffère.
- [ ] Les voir échouer, écrire, les voir passer, commit.

### Task 3: XP commune

**Files:** Modify `src/workout/progress.ts`, `useProgramData.ts`, `WorkoutSummary.tsx`, `JourneyPage.tsx`, `ProgrammeHome.tsx`, `src/journal/TodayPage.tsx` ; Test `progress.test.ts`, `WorkoutPage.test.tsx` (bilan), `JourneyPage.test.tsx`

**Interfaces — Produces:** `workoutGains(workouts): Map<string, WorkoutGain>` ; `computeProgress(workouts, runs: Run[]): Progress` (second argument obligatoire), `Progress` gagne `runGains: Map<string, RunGain>` et `runs: number`, `records` compte les deux ; `ProgramData` gagne `runs: Run[]` et `runGoal: number`

- [ ] Tests : total = séances + courses ; `reachedAt` suit l'ordre réel des deux ; une course ne change ni `weekDays`, ni `weekSessions`, ni le bonus de la musculation ; le bilan d'une séance additionne les courses finies avant elle ; la page Échelon montre « courses » seulement s'il y en a.
- [ ] Les voir échouer, écrire, les voir passer, commit.

### Task 4: Onglet Sport et page Musculation

**Files:** Modify `src/app/router.ts` (`ROUTES.programme` → `ROUTES.sport`, `strength`, `running`, `runForm`, `runDone`, `replaceWith(path)`), `TabBar.tsx`, `App.tsx`, `nav.tsx`, `WorkoutModule.tsx`, `styles.css`, pages à retour ; Create `src/workout/SportHome.tsx`, `src/workout/StrengthPage.tsx`, `src/running/RunnerIcon.tsx`, `src/workout/DumbbellIcon.tsx` ; Delete `ProgrammeHome.tsx` ; Test `SportHome.test.tsx` (repris de `ProgrammeHome.test.tsx`), `App.test.tsx`, `styles.test.ts`

- [ ] Tests : onglets Journal, Sport, Nutrition ; Sport montre Échelon, Musculation, Course à pied dans cet ordre avec les textes de la spec 3, vides et remplis ; « Reprendre la séance » sur Sport ; Musculation montre les trois cartes et revient à Sport ; Mon programme, Progression, Exercices reviennent à Musculation ; contrastes des couleurs de la course.
- [ ] Les voir échouer, écrire, les voir passer, commit.

### Task 5: Noter et relire une course

**Files:** Create `src/running/RunFormPage.tsx`, `RunDonePage.tsx`, `src/workout/NewRank.tsx` (sorti de `WorkoutSummary.tsx`) ; Modify `WorkoutModule.tsx`, `styles.css` ; Test `RunFormPage.test.tsx`, `RunDonePage.test.tsx`

- [ ] Tests du formulaire : 8 km, 43 min 12 → « 5:24 /km » ; éteint tant que distance ou durée manque ; départ proposé = maintenant − durée, veille si la course a commencé avant minuit ; `?d=` d'un autre jour → 12:00 ; phrase et bouton éteint sur une allure impossible et un départ futur ; ressenti facultatif et retirable ; double clic → une seule course ; après l'enregistrement, adresse du bilan et `history.length` inchangé ; correction préremplie, suppression confirmée, course introuvable.
- [ ] Tests du bilan : lignes d'XP des cinq cas (comptée, déjà une course ce jour, moins de 1 km, records, bonus) ; semaine en cours et semaine passée ; nouvel échelon seulement avec `nouveau=1` ; « Retour » vers `retour`, « Modifier ».
- [ ] Les voir échouer, écrire, les voir passer, commit.

### Task 6: Page Course à pied

**Files:** Create `src/running/RunningPage.tsx`, `WeekBars.tsx` ; Modify `WorkoutModule.tsx`, `styles.css` ; Test `RunningPage.test.tsx`

- [ ] Tests : semaine et objectif, − et + enregistrés ; graphique lu à voix haute (8 semaines, objectif) ; records et « — » ; 10 courses puis « Voir toutes les courses (12) » ; vide : « Aucune course pour l'instant. »
- [ ] Les voir échouer, écrire, les voir passer, commit.

### Task 7: Journal

**Files:** Modify `src/journal/timeline.ts`, `TodayPage.tsx`, `styles.css` ; Create `src/running/RunTile.tsx` ; Test `timeline.test.ts`, `TodayPage.test.tsx`

**Interfaces — Produces:** `TimelineItem` gagne `{ kind: 'run'; key: string; time: string; run: Run }` ; `TimelineInput.runs?: Run[]`

- [ ] Tests : la course à son heure, le bon jour ; la séance « À faire » reste ; la tuile ouvre le bilan avec `retour` ; le bouton ouvre le formulaire du jour affiché, absent d'un jour futur.
- [ ] Les voir échouer, écrire, les voir passer, commit.

### Task 8: Parcours complets et écrans

**Files:** Create `e2e/course.spec.ts` ; Modify `e2e/fil.spec.ts`, `e2e/workout.spec.ts`

- [ ] `course.spec.ts` : noter une course depuis le Journal, bilan, retour au Journal, retour arrière sans doublon ; page Course hors ligne ; à 320 px, aucun débordement ni cible sous 44 px sur les cinq écrans.
- [ ] `npm test`, `npm run build`, `npm run test:e2e -- --trace off --workers 4 --fully-parallel` : tout vert. Captures à 390 et 320 px, regardées. Commit et push de la branche de travail.
