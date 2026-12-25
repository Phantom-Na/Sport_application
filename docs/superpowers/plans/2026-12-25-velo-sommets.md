# Vélo et sommets — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** un troisième sport, le vélo, dont les mètres grimpés font gravir douze sommets.

**Architecture:** une sortie est une course avec un dénivelé (`Ride extends Run`). Le formulaire, la carte de la semaine, la
liste et le graphique de la course servent aux deux ; les règles du vélo sont des fonctions pures dans `src/cycling/rides.ts`.

**Tech Stack:** React 19, TypeScript, Dexie 4, Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-25-velo-sommets-design.md

## Global Constraints

- Français, tutoiement ; 320 px sans débordement ; cibles de 44 px ; contraste 4,5 pour 1 ; nombre et unité liés par `NBSP`.
- Aucune nouvelle dépendance. La musculation et la course ne changent pas de comportement ; leurs tests restent verts.
- Jamais de push sur `main` sans un « publie » clair.

## Review Focus

1. Faute de frappe sur le dénivelé (5200 pour 520) : refusée, aucun sommet franchi à tort (tâches 2 et 4).
2. Sortie corrigée ou supprimée après un sommet : la montée redescend, sans date ni fête fausse (tâches 2 et 5).
3. Première sortie, ou sortie sans dénivelé : écrans lisibles à 0 m (tâches 5 et 6).
4. Les douze sommets gravis : pas de treizième, le total continue (tâches 2 et 6).
5. Ancienne base v8 et ancienne sauvegarde (tâche 1).

---

### Task 1: Données et sauvegarde
**Files:** `src/db/{types,db}.ts`, `src/backup/backup.ts`, `src/running/runsRepo.ts`, `src/cycling/ridesRepo.ts`, tests.
**Produces:** `Ride`, `db.rides`, `outingRepo(table, goalKey, goals)`, `listRides getRideGoal setRideGoal stepRideGoal addRide updateRide deleteRide`, `ProgramData.rides`, `.rideGoal`.
- [ ] Tests : base v8 → v9 sans perte ; aller-retour de sauvegarde ; sauvegarde v8 sans sortie ; objectif 50, bornes 5 et 500, pas 5 puis 10. Échec, code, vert, commit.

### Task 2: Règles
**Files:** `src/cycling/{rides,format}.ts`, `src/running/runs.ts` (génériques), tests.
**Produces:** `SUMMITS`, `climbing(rides): { total, reached, here, reachedOn: string[], outings: number[] }`, `rideRecords(rides): { best, beaten: Map<id, RideRecord[]> }`, `speedOf`, `rideProblem`, `formatClimb`, `formatSpeed`, `rideHref`.
- [ ] Tests : 0 m ; 130 m pile ; une sortie qui franchit deux sommets ; ordre des départs ; tout gravi ; records ; refus. Échec, code, vert, commit.

### Task 3: Couleur, icônes, dessins
**Files:** `src/app/styles.css`, `src/app/styles.test.ts`, `src/workout/sportIcons.tsx`, `src/cycling/Peak.tsx`.
**Produces:** `.bike-theme`, `--soft`, `BikeIcon`, `PeakIcon`, `ClimbCard`.
- [ ] Tests : contrastes ; altitude lue par VoiceOver ; montée à 0 m et tout gravi. Échec, code, vert, commit.

### Task 4: Formulaire commun
**Files:** `src/running/RunFormPage.tsx`, `src/cycling/rideKind.ts`, `src/app/router.ts`, `src/workout/WorkoutModule.tsx`.
**Produces:** `OutingKind`, `RunFormPage({ kind, params })`, routes `riding rideForm rideDone summits`.
- [ ] Tests : enregistrer avec et sans dénivelé, vitesse, refus d'un dénivelé impossible, modifier, supprimer, sortie introuvable. Échec, code, vert, commit.

### Task 5: Bilan et sommet atteint
**Files:** `src/cycling/{RideDonePage,NewSummit}.tsx`, `src/workout/{Celebration,NewRank}.tsx`.
- [ ] Tests : quatre chiffres, trois sans dénivelé ; records ; un puis deux sommets ; pas de fête en rouvrant ; sortie supprimée. Échec, code, vert, commit.

### Task 6: Vélo, Sommets, Sport
**Files:** `src/running/{WeekCard,OutingList,RunningPage}.tsx`, `src/cycling/{RidingPage,SummitsPage}.tsx`, `src/workout/SportHome.tsx`.
- [ ] Tests : base vide, semaine, objectif, records, liste, 12 sommets et leurs dates, tuile Vélo. Échec, code, vert, commit.

### Task 7: Journal
**Files:** `src/journal/{timeline.ts,TodayPage.tsx}`, `src/cycling/RideTile.tsx`.
- [ ] Tests : sortie à son heure, mètres à droite, boutons côte à côte, jour passé, jour futur. Échec, code, vert, commit.

### Task 8: Bout en bout
**Files:** `e2e/{sport.ts,course.spec.ts,velo.spec.ts}`.
- [ ] Noter depuis le Journal, franchir un sommet, revenir ; 320 et 390 px sans défaut ; toute la suite ; commit.
