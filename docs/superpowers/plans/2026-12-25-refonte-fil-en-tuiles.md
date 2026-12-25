# Refonte « Fil en tuiles » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** donner à toute l'appli le style « Fil en tuiles » (nuit) et faire de l'accueil un fil de la journée.

**Architecture:** une seule feuille de style, réécrite autour de variables par rôle. L'accueil est une fonction pure
`buildTimeline` (données du jour + heure → lignes) et une tuile par sorte de ligne. Les autres écrans gardent leur
logique ; Mon programme et la fin de séance changent de forme.

**Tech Stack:** React 19, TypeScript, Dexie, Vitest, Playwright, `@fontsource/lexend`, `@fontsource/figtree`.

**Spec:** docs/superpowers/specs/2026-12-25-refonte-fil-en-tuiles-design.md

## Global Constraints

- Version nuit seulement ; valeurs exactes des couleurs : tableau 4.1 de la spec.
- Lexend 700 (titres, chiffres), Figtree 400/500/600/700 (texte). Plus de `text-transform: uppercase` ni d'interlettrage.
- Base Dexie, sauvegarde et règles d'XP inchangées. Aucune fonction perdue (4.4).
- 320 px sans défilement horizontal, cibles de 44 px, contraste 4,5:1, `prefers-reduced-motion` respecté.
- Français, tutoiement, espaces insécables (`NBSP`). Pas de publication (jamais de push sur main).
- Commits par chemin, avec les deux lignes d'attribution. Aucun identifiant de modèle dans le dépôt.

## Review Focus

1. L'appli rouverte le matin après une nuit en arrière-plan : elle montre le nouveau jour, pas la veille. (tâche 3)
2. Cocher deux compléments d'affilée ou toucher deux fois : la liste bouge, un seul coche par toucher. (tâche 3)
3. Une séance ouverte la veille et jamais finie : « Reprendre » reste proposé aujourd'hui, à l'heure qu'il est. (tâche 2)
4. Un repas au nom libre (« Post-training », « petit dejeuner » sans accent) : ni doublon de proposition, ni crash. (tâche 2)
5. Ajouter plusieurs aliments d'affilée dans un repas vide : la feuille d'ajout ne se ferme pas quand la tuile en
   pointillés devient un repas noté. (tâche 3)

---

### Task 1: Couleurs, polices, barre d'onglets

**Files:** Modify `src/app/styles.css`, `src/main.tsx`, `src/app/TabBar.tsx`, `index.html`, `vite.config.ts`, `package.json`,
`src/weight/WeightChart.tsx`, `src/workout/LoadChart.tsx`, `src/supplements/SupplementsSection.tsx`. Test: `src/app/styles.test.ts`.

**Interfaces — Produces** (variables CSS) : `--bg --surface --surface-2 --field --text --muted --border --border-strong --track
--accent --accent-contrast --accent-text --bar --on-hero --prot-bg --prot-text --prot-bar --carbs-* --fat-* --water-bg
--water-text --gold-bg --gold-text --danger --display`.

- [ ] Écrire `styles.test.ts` : lit `styles.css`, vérifie `contrast(texte, fond) >= 4.5` pour texte/secondaire/lien/danger sur
  fond, tuile et tuile enfoncée ; blanc sur `--accent` ; `--on-hero` sur blanc ; chaque texte sur sa tuile de couleur ; ni
  `text-transform: uppercase`, ni `#c8f031`, ni `200, 240, 49`, ni `Barlow` dans la feuille. Rouge.
- [ ] Installer Lexend et Figtree, retirer Inter et Barlow ; importer `lexend/latin-700`, `figtree/latin-400|500|600|700`.
- [ ] Réécrire les variables et les règles ; `color: var(--accent)` devient `var(--accent-text)` ; barres, points et courbes en
  `var(--bar)`. `theme-color`, `theme_color` et `background_color` : `#0b0c12`.
- [ ] Barre d'onglets en pilule (16 px des bords), libellé « Journal ». Adapter les tests qui cherchent « Journal de bord ».
- [ ] `npx vitest run && npx tsc --noEmit` verts. Commit.

### Task 2: Le calcul du fil

**Files:** Create `src/journal/timeline.ts`, `src/journal/timeline.test.ts`.

**Interfaces — Produces:**

```ts
export type TimelineItem =
  | { kind: 'meal'; key: string; time: string; meal: Meal; entries: Entry[] }
  | { kind: 'proposal'; key: string; time: string; name: string }
  | { kind: 'taken'; key: string; time: string | null; intakes: SupplementIntake[] }
  | { kind: 'to-take'; key: string; supplements: Supplement[] }
  | { kind: 'done-workout'; key: string; time: string; workout: Workout & { endedAt: string } }
  | { kind: 'running'; key: string; time: string | null; workout: Workout }
  | { kind: 'next-workout'; key: string; session: ProgramSession }
  | { kind: 'goal-reached'; key: string }
export interface TimelineInput {
  date: string; now: Date; meals: MealWithEntries[]
  /** Heure du dernier repas de chaque nom (clé : mealKey). */
  lastTimes: ReadonlyMap<string, string>
  supplements: Supplement[]; intakes: SupplementIntake[]
  program?: { sessions: ProgramSession[]; workouts: Workout[]; goal: number }
}
export function buildTimeline(input: TimelineInput): TimelineItem[]
export const mealKey: (name: string) => string // sans accent, casse ni ponctuation
export function lastMealTimes(before: string): Promise<Map<string, string>> // 60 jours avant `before`
```

- [ ] Tests (jour 2026-12-10, un jeudi) : matin vide → propositions 08:00, 12:30, 20:00 ; dernière heure 07:30 reprise, 12:00
  pour un dîner ignorée ; « petit dejeuner » masque Petit-déjeuner ; « Petit-déj habituel » à 08:40 avec aliments aussi, vide
  non ; Collation à 11:15 ne masque pas Déjeuner ; jour passé sans proposition ni séance à faire ; compléments cochés à 08:00
  et 08:20 ensemble, 08:40 à part ; coche d'un autre jour → `time: null` après les repas ; non pris à l'heure qu'il est
  aujourd'hui, après les repas sinon ; séance finie sur le jour de fin, heure de fin si commencée la veille ; en cours
  (commencée aujourd'hui → son heure ; la veille → `null`, placée maintenant) ; prochaine ; objectif atteint ; séance
  incomplète aujourd'hui → rien de plus ; sans programme → rien. Rouge, puis coder, vert, commit.

### Task 3: L'accueil

**Files:** Create `src/journal/CaloriesTile.tsx`, `src/journal/MealTile.tsx`, `src/journal/TimelineRow.tsx`,
`src/supplements/SupplementTile.tsx`, `src/water/WaterTile.tsx`, `src/workout/HomeWorkout.tsx`, `src/lib/useNow.ts`.
Modify `src/journal/TodayPage.tsx`, `src/journal/NewMealForm.tsx`, `src/journal/AddFoodToMeal.tsx`, `src/journal/format.ts`,
`src/app/TodayScreen.tsx`, `src/workout/workoutRepo.ts` (`startOrResume(session)` partagé avec Mon programme), styles.
Delete `MealCard.tsx`, `Ring.tsx`, `SupplementsDayCard.tsx`, `WaterCard.tsx`. Tests: `TodayPage.test.tsx`,
`TodayScreen.test.tsx`, `WaterTile.test.tsx`, `src/journal/TodayWorkout.test.tsx`.

**Interfaces:**
- Consumes: `buildTimeline`, `lastMealTimes`.
- Produces: `fmtDayParts(key, now?)` (sans année si c'est celle de `now`) ; `NewMealForm.onDone(createdId?: string)` ;
  `useNow(): Date` (se rafraîchit au retour au premier plan) ; `ext.mealQuickAdd?: (meal) => ReactNode` ;
  lien d'une séance finie : `#/programme/seance?fin=<id>&retour=/aujourdhui[?d=…]`.

- [ ] Adapter les tests de l'accueil (aucun retiré sans équivalent) et ajouter : tuile fermée puis ouverte ; « + Ajouter »
  sur Dîner crée le repas à 20:00 et ouvre sa tuile ; plusieurs aliments d'affilée dans un repas vide ; coche rapide de deux
  compléments ; « Commencer » lance la séance ; tuile de séance finie et son lien ; retour au premier plan le lendemain.
- [ ] Coder les tuiles ; ouverture des repas tenue par la page (`Set` d'identifiants) ; tuile créée amenée à l'écran.
- [ ] Vert, commit.

### Task 4: Programme et séance

**Files:** Modify `src/workout/MyProgrammePage.tsx`, `src/workout/WorkoutSummary.tsx`, `src/workout/WorkoutModule.tsx`,
`src/workout/progress.ts`, `src/workout/ProgrammeHome.tsx`, `src/workout/WorkoutPage.tsx` si besoin, styles et tests.

**Interfaces — Produces:** `weekDays(workouts: Workout[], now: Date): { key: string; counted: boolean; today: boolean }[]`
(7 jours, lundi d'abord) ; `WorkoutSummary({ id, retour }: { id: string; retour?: string | null })`.

- [ ] Tests : `weekDays` ; semaine « 1 séance sur 3 cette semaine » et jours cochés ; exercices de la prochaine séance ;
  résumé rouvert (`retour`) : « Gagné le 9 décembre », pas de fête, bouton vers le jour d'où l'on vient, `retour` étranger
  ignoré ; résumé normal inchangé (raisons sans XP, échauffement, machine indisponible, fête). Rouge, coder, vert, commit.

### Task 5: Finitions et contrôle de tous les écrans

**Files:** styles, e2e (`fil.spec.ts` nouveau ; day-entry, fibres-eau, layout, nutrition, offline, recipes, scan adaptés).

- [ ] `fil.spec.ts` à 320 et 390 px : journée remplie, tuiles ouvertes, rien ne dépasse, tout bouton ou lien de la page fait
  44 px de haut, « Commencer » mène à la séance, une séance finie se rouvre et revient au Journal.
- [ ] Capturer chaque écran à 390 px, corriger ce qui cloche.
- [ ] `npm test`, `npx tsc --noEmit`, `npm run test:e2e` verts. Commit, push de la branche de travail.
- [ ] Relecture du diff entier par un second assistant, corrections, captures à l'utilisateur, attendre « publie ».
