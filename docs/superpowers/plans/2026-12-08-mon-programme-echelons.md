# Mon programme et échelons — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Programme en cycle, séances notées (poids × rép. pré-remplis), records, expérience calculée depuis l'historique, 12 échelons planètes, parcours.

**Architecture:** Données dans Dexie v2 (3 tables, incluses dans la sauvegarde). Règles pures et testées dans `src/workout/` (progression, cycle, pré-remplissage) ; dépôts Dexie à côté. Écrans dans un module chargé à part `src/workout/WorkoutModule.tsx` qui ne contient pas les 708 exercices : seul l'écran de choix d'exercice (chargé à part lui aussi) et la bibliothèque les importent.

**Tech Stack:** React 19, TypeScript, Dexie 4 + dexie-react-hooks (`useLiveQuery`), Vitest + Testing Library + fake-indexeddb, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-mon-programme-echelons-design.md` (maquettes : `docs/superpowers/specs/2026-12-08-mon-programme-maquettes/`)

## Global Constraints
- Français, tutoiement ; thème « Salle noire », vert `--accent` ; cibles tactiles ≥ 44 px ; style des maquettes validées.
- Hors ligne, aucune requête réseau ; données locales seulement ; rien de personnel dans le dépôt.
- XP : +100 séance terminée (une seule comptée par jour local), +10 par record (≤ 1 par exercice et par séance, pas à la première fois), +100 par semaine lundi–dimanche locale quand l'objectif (stocké dans chaque séance, défaut 3, réglable 1–7) est atteint. Jamais de perte.
- Seuils : Cérès 0 · Pluton 400 · Lune 1 000 · Mercure 1 800 · Mars 2 800 · Vénus 4 000 · Terre 5 500 · Neptune 7 500 · Uranus 10 000 · Saturne 13 000 · Jupiter 17 000 · Soleil 22 000.
- Pas de publication sur `main` sans relecture par un second assistant (publication demandée par l'utilisateur après relecture).

## Review Focus
1. iOS ferme l'appli en pleine séance → à la réouverture, « Reprendre la séance » retrouve toutes les séries validées.
2. Restaurer une ancienne sauvegarde (version 1) ou une sauvegarde contenant des séances : aucune erreur, programme vide ou retrouvé à l'identique.
3. Séance-modèle supprimée alors qu'elle est dans l'historique : XP, records et parcours inchangés ; la prochaine séance retombe sur la première.
4. Séance finie dimanche 23 h 30 puis lundi 0 h 10 (heure locale) : chacune compte dans sa propre semaine.
5. Poids tapé « 22,5 » accepté, « abc » et « 600 » refusés sans valider la série.

---

### Task 1: Données, migration v2, sauvegarde

**Files:** Modify `src/db/types.ts`, `src/db/db.ts`, `src/backup/backup.ts` · Test `src/db/db.test.ts`, `src/backup/backup.test.ts`

**Interfaces — Produces:**
```ts
export type LogMode = 'poids' | 'reps' | 'duree'
export interface ProgramExercise { exerciseId: string; name: string; sets: number; mode: LogMode }
export interface ProgramSession { id: string; name: string; order: number; exercises: ProgramExercise[] }
export interface WorkoutSet { weight?: number; reps?: number; seconds?: number; at: string }
export interface WorkoutExercise { exerciseId: string; name: string; mode: LogMode; plannedSets: number; sets: WorkoutSet[] }
export type WorkoutStatus = 'en-cours' | 'terminee' | 'incomplete'
export interface Workout { id: string; templateId: string; name: string; startedAt: string; endedAt?: string; status: WorkoutStatus; weeklyGoal: number; exercises: WorkoutExercise[] }
export interface ProgramSetting { key: 'weeklyGoal'; value: number }
// db: programSessions 'id, order' · workouts 'id, status, startedAt' · programSettings 'key' (version 2), toutes trois dans DATA_TABLES
// backup: SCHEMA_VERSION = 2
```
- [ ] Tests : `une base v1 existante passe en v2 sans perdre ses repas` (ouvrir une Dexie `sport` v1 avec un repas, puis `db.open()` → repas présent, `db.workouts.count() === 0`) ; `la sauvegarde contient séances-modèles, séances et objectif` (export → import → identiques) ; `une sauvegarde de version 1 se restaure avec un programme vide`.
- [ ] RED → implémenter → GREEN (`npx vitest run src/db src/backup`) → commit `feat(données): séances et programme dans la base et la sauvegarde`.

### Task 2: Règles pures — progression, cycle, pré-remplissage

**Files:** Create `src/workout/progress.ts`, `src/workout/cycle.ts`, `src/workout/prefill.ts` + tests homonymes

**Interfaces — Produces:**
```ts
// progress.ts
export const PLANETS = ['Cérès','Pluton','Lune','Mercure','Mars','Vénus','Terre','Neptune','Uranus','Saturne','Jupiter','Soleil'] as const
export type PlanetName = (typeof PLANETS)[number]
export const RANK_XP: readonly number[] // seuils ci-dessus
export function rankOf(xp: number): number            // 0..11
export function weekKey(iso: string): string           // date locale du lundi, AAAA-MM-JJ
export function isBetter(mode: LogMode, set: WorkoutSet, best: WorkoutSet | undefined): boolean
export function bestSet(mode: LogMode, sets: WorkoutSet[]): WorkoutSet | undefined
export function recordFlags(mode: LogMode, history: WorkoutSet[], sets: WorkoutSet[]): boolean[] // pastille « Record » en séance ; tout faux si history vide
export interface WorkoutGain { workoutId: string; counted: boolean; weekBonus: boolean; records: { exerciseId: string; name: string; set: WorkoutSet }[]; xp: number }
export interface Progress { totalXp: number; rank: number; reachedAt: (string | null)[]; gains: Map<string, WorkoutGain>; sessions: number; records: number }
export function computeProgress(workouts: Workout[]): Progress // ignore 'en-cours' ; ordre endedAt ; reachedAt[i] = endedAt de la séance qui franchit le seuil i (reachedAt[0] = null : « Au départ ») ; sessions = séances 'terminee'
export function weekSessions(workouts: Workout[], now: Date): number // séances comptées de la semaine de `now`
// cycle.ts
export function nextSession(sessions: ProgramSession[], workouts: Workout[]): ProgramSession | undefined // ignore les modèles sans exercice
export function lastDoneLabel(sessionId: string, workouts: Workout[], now: Date): { label: string; incomplete: boolean } | undefined // « Faite aujourd'hui » / « hier » / « lundi » ; rien au-delà de 6 jours
// prefill.ts
export const START: Record<LogMode, Omit<WorkoutSet, 'at'>> // poids {weight:20,reps:10} · reps {reps:10} · duree {seconds:30}
export function lastTimeSets(exerciseId: string, mode: LogMode, workouts: Workout[]): WorkoutSet[] | undefined
export function prefill(ex: WorkoutExercise, setIndex: number, lastTime: WorkoutSet[] | undefined): Omit<WorkoutSet, 'at'>
```
Règles de `isBetter` (spec 6.5) : poids → plus lourd, ou même poids et plus de rép. ; reps → plus de rép. ; durée → plus long. `prefill` : série 0 = 1re série de la dernière fois, sinon la série précédente validée de la séance, sinon `START`.

- [ ] Tests `progress.test.ts` (séances fabriquées par une aide `w(jour, statut, exos, objectif=3)`) :
  - seuils : `rankOf(399)=0`, `rankOf(400)=1`, `rankOf(5500)=6`, `rankOf(99999)=11` ;
  - `séance terminée +100 ; incomplète 0 ; deuxième terminée le même jour 0 (records comptés)` ;
  - `record : 62,5×10 après 60×10 et 60×10 après 60×9 ; jamais 40×15 après 60×10 ; rien la première fois ; un seul par exercice et par séance` ;
  - `bonus de semaine +100 à la 3e séance comptée, une seule fois ; objectif lu dans la séance qui l'atteint` ;
  - Review Focus 4 : `dimanche 23:30 et lundi 00:10 locaux → semaines différentes` ;
  - `reachedAt` : la date de la séance qui fait passer 400 XP est celle de Pluton ;
  - Review Focus 3 : `modèle supprimé : XP inchangée`.
- [ ] Tests `cycle.test.ts` : suivante après la dernière finie (terminée ou incomplète) ; première si rien ou modèle supprimé ; ignore un modèle vide ; libellés aujourd'hui/hier/lundi, rien à 7 jours, `incomplete` vrai.
- [ ] Tests `prefill.test.ts` : série 1 = dernière fois ; série 2 = série 1 validée ; jamais fait = `START` ; `lastTimeSets` ignore un autre mode et les séances en cours.
- [ ] RED → GREEN (`npx vitest run src/workout`) → commit `feat(programme): règles d'expérience, de records et de cycle`.

### Task 3: Dépôts Dexie — programme et séances

**Files:** Create `src/workout/programRepo.ts`, `src/workout/workoutRepo.ts` + tests

**Interfaces — Produces:**
```ts
// programRepo.ts
listSessions(): Promise<ProgramSession[]>                    // par order
createSession(name: string): Promise<string>                 // en fin de cycle, sans exercice
renameSession(id: string, name: string): Promise<void>
deleteSession(id: string): Promise<void>
moveSession(id: string, delta: -1 | 1): Promise<void>
addExercise(sessionId: string, ex: { exerciseId: string; name: string; category: string }): Promise<void> // 3 séries ; mode 'duree' si stretching|cardio, sinon 'poids'
removeExercise(sessionId: string, index: number): Promise<void>
moveExercise(sessionId: string, index: number, delta: -1 | 1): Promise<void>
setSets(sessionId: string, index: number, sets: number): Promise<void>   // borné 1..10
setMode(sessionId: string, index: number, mode: LogMode): Promise<void>
getWeeklyGoal(): Promise<number>                             // 3 par défaut
setWeeklyGoal(n: number): Promise<void>                      // borné 1..7
// workoutRepo.ts
currentWorkout(): Promise<Workout | undefined>
startWorkout(session: ProgramSession, now: Date): Promise<string>   // refuse s'il y a déjà une séance en cours
validateSet(id: string, exIndex: number, set: Omit<WorkoutSet, 'at'>, now: Date): Promise<void> // écrit tout de suite ; au-delà des séries prévues = « série en plus »
editSet(id: string, exIndex: number, setIndex: number, set: Omit<WorkoutSet, 'at'>): Promise<void>
moveToEnd(id: string, exIndex: number): Promise<void>        // « Plus tard »
finishWorkout(id: string, now: Date): Promise<Workout>       // 'terminee' si chaque exercice a ≥ plannedSets séries, sinon 'incomplete'
abandonWorkout(id: string): Promise<void>
listFinished(): Promise<Workout[]>
```
- [ ] Tests : ordre et déplacements ; bornes séries/objectif ; mode par catégorie ; `startWorkout` copie nom, exercices et objectif courant, puis refuse une 2e ; modifier le modèle après le départ ne change pas la séance ; Review Focus 1 : `séries validées relues après fermeture/réouverture de la base` ; fin terminée/incomplète ; `moveToEnd`.
- [ ] RED → GREEN → commit `feat(programme): enregistrer programme et séances`.

### Task 4: Aiguillage, accueil et lien vers une fiche

**Files:** Modify `src/app/router.ts`, `src/app/App.tsx`, `src/programme/ProgrammePage.tsx` (+ tests) · Create `src/programme/libraryStats.ts` (+ test), `src/workout/Planet.tsx`, `src/workout/WorkoutModule.tsx`, `src/workout/ProgrammeHome.tsx` (+ test)

**Interfaces — Produces:** `ROUTES.myProgrammeEdit = '/programme/mon-programme/modifier'`, `ROUTES.pickExercise = '/programme/mon-programme/choisir'`, `ROUTES.journey = '/programme/mon-programme/parcours'`, `ROUTES.workout = '/programme/seance'` ; `EXERCISE_COUNT = 708`, `MUSCLE_GROUP_COUNT = 16` ; `Planet({ name, size, dim }: { name: PlanetName; size: number; dim?: boolean })` (SVG des maquettes, identifiants via `useId`) ; `WorkoutModule({ path, params })` (chargé à part par `App`) ; bibliothèque `#/programme/exercices?exercice=<id>` → la fiche de cet exercice.
- `App` : bibliothèque si `path === ROUTES.exercises` ou (`path === ROUTES.programme` et `params.has('groupe')`) ; sinon tout `/programme…` → `WorkoutModule`. `ProgrammePage` ne garde que la bibliothèque.
- [ ] Tests : `libraryStats` égal aux données ; accueil : carte « Mon programme » avec la planète et le nom de l'échelon + « 2 / 3 séances cette semaine » (base remplie), ou « Crée ton programme » (base vide), plus de « Bientôt » ; carte Exercices `708 exercices · 16 groupes musculaires` ; `?exercice=bench-press` ouvre la fiche « Développé couché » ; anciens tests d'aiguillage toujours verts (ancien lien, roue, onglet allumé).
- [ ] RED → GREEN (`npx vitest run src/app src/programme src/workout`) → commit `feat(programme): accueil relié au programme, module des séances à part`.

### Task 5: Mon programme et parcours

**Files:** Create `src/workout/MyProgrammePage.tsx`, `src/workout/JourneyPage.tsx` (+ tests) ; styles dans `src/app/styles.css`

- Mon programme (maquette 1) : carte d'échelon (→ parcours) ; « Cette semaine » (pastilles, « n / objectif », réglage − / + de l'objectif) ; « Reprendre la séance » si une séance est en cours, sinon « Prochaine séance » + « Commencer » (→ `startWorkout` puis `#/programme/seance`) ; liste du cycle (prochaine, `lastDoneLabel`, toucher une séance → « Commencer cette séance ») ; « Modifier le programme » ; vide : « Crée ta première séance ».
- Parcours (maquette 5) : totaux (XP, séances, records) ; 12 échelons avec « Au départ » / « Atteint le 4 déc. » / barre actuelle / « À 10 000 XP » ; au Soleil « Échelon maximal atteint ».
- [ ] Tests : base vide ; prochaine séance et « Commencer » crée une séance en cours ; séance en cours → « Reprendre » ; objectif réglé 4 → « 2 / 4 » ; parcours affiche dates, échelon actuel, seuil suivant ; Soleil.
- [ ] RED → GREEN → commit `feat(programme): écran Mon programme et parcours des échelons`.

### Task 6: Modifier le programme, une séance, choisir un exercice

**Files:** Create `src/workout/EditProgramPage.tsx`, `src/workout/EditSessionPage.tsx`, `src/workout/ExercisePicker.tsx` (chargé à part, importe `../programme/exercises`) (+ tests)

- Programme : séances en ordre (monter/descendre, renommer, supprimer avec confirmation), « + Nouvelle séance » (nom demandé → modification de la séance).
- Séance (maquette 6, la spec l'emporte) : nom, exercices (monter/descendre, − / + séries 1–10, mode « Poids × rép. / Répétitions / Durée », retirer), « + Ajouter un exercice » ; « ‹ Retour » sur une séance sans exercice la supprime et le dit.
- Choix : champ « Rechercher un exercice » (sans accents ni majuscules, sous-chaîne, 30 résultats max), sinon groupes → familles → variantes ; « Ajouter » → retour à la séance.
- [ ] Tests : créer « Pecs / Triceps », chercher « developpe couche » → « Développé couché à la barre » ajouté avec 3 séries en poids ; étirement ajouté en durée ; séries bornées ; séance vide supprimée au retour ; réordonner.
- [ ] RED → GREEN → commit `feat(programme): créer et modifier ses séances`.

### Task 7: Séance en cours, fin, nouvel échelon

**Files:** Create `src/workout/WorkoutPage.tsx`, `src/workout/SetInput.tsx` (+ tests)

- En cours (maquette 2) : « ‹ Quitter » (garde la séance), « Exercice n sur N · x / y séries » + barre ; carte de l'exercice courant (premier non fini) : « La dernière fois : … », record, lien « Voir la démonstration » (`#/programme/exercices?exercice=<id>`), séries validées (toucher = corriger), pastille « Record » (`recordFlags`), saisie pré-remplie (`prefill`) avec − / + (2,5 kg ; 1 rép. ; 5 s ; bornes 0–500 kg, 1–100 rép., 5–3600 s) et nombre tapable (`parseDecimal`, ≤ 2 décimales), « Valider la série n », « + Série en plus », « Plus tard » ; « Ensuite » ; « Terminer la séance », « Abandonner » (confirmation).
- Fin `#/programme/seance?fin=<id>` (maquette 3) : terminée/incomplète/déjà comptée aujourd'hui (textes spec 6.4), détail des XP (`gains`), carte d'échelon ; « Nouvel échelon » (maquette 4) par-dessus si le rang après > avant (le plus haut), « Continuer » ; respecte `prefers-reduced-motion`.
- [ ] Tests : séance de 1 exercice × 3 séries validées → « Terminer » → `+100 XP` ; record → pastille et `+10` ; série corrigée ; « Plus tard » ; Review Focus 5 : `22,5` accepté, `abc` et `600` refusés (bouton désactivé, message) ; passage de 390 à 410 XP → « Nouvel échelon » Pluton ; Review Focus 1 : démonter/remonter la page → séries toujours là.
- [ ] RED → GREEN → commit `feat(programme): faire sa séance et gagner de l'expérience`.

### Task 8: Parcours complet dans le navigateur et finitions

**Files:** Create `e2e/workout.spec.ts`

- [ ] e2e : créer une séance (1 exercice cherché), la faire (3 séries), recharger la page au milieu (séance reprise), terminer → `+100 XP` ; hors ligne après première visite, Mon programme s'ouvre.
- [ ] `npm test`, `npx tsc --noEmit -p .`, `npm run build` (aucun avertissement de taille ; vérifier que le morceau de `WorkoutModule` ne contient pas les exercices), `npx playwright test --trace off` ; captures 375 px des 6 écrans comparées aux maquettes ; commit.
