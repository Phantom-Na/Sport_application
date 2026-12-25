# Football et divisions — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Exécution dans la session, relecture finale par un
> second assistant, avec la natation.

**Goal:** le football dans Sport et dans le Journal, avec les douze divisions françaises montées à l'expérience.
**Architecture:** la course a déjà l'expérience et les échelons. On sépare ce qui est propre aux kilomètres (semaine, liste,
bilan, formulaire), puis le football s'y branche avec ses données et ses écussons.
**Spec:** `docs/superpowers/specs/2026-12-25-football-divisions-design.md`

## Global Constraints

Tutoiement, écrans de 320 px, cibles de 44 px, contraste 4,5:1, `NBSP` entre nombre et unité, aucune dépendance nouvelle,
course, vélo, natation et musculation inchangés à l'écran, aucune donnée existante touchée.

## Review Focus

1. Score à moitié écrit, buts plus nombreux que le score, « 900 » min pour 90 : refusés avec une phrase qui dit pourquoi.
2. Deux séances le même jour, séance corrigée, supprimée ou ajoutée après coup : expérience, semaine et échelon justes, sans
   fausse fête ; « Gagné » du formulaire dit la même chose que le bilan.
3. Un match changé en entraînement, et l'inverse : ni score ni buts fantômes.
4. Le 1er juillet : la saison repart de zéro, la liste et l'échelon non.
5. Noms longs et grands nombres à 320 px (Départemental 3, Ligue des champions, 12 – 10).
6. Bases v9 et v10, sauvegardes plus anciennes : ouvertes et restaurées sans perte.

## Tâches (tests d'abord, puis code, puis commit)

- [ ] **1. Mise en commun, sans rien changer à l'écran.**
  - `running/WeekLine.tsx` : `Week { count, goal, percent }`, `kmWeek(meters, goalKm): Week` ; `WeekCard` reçoit une `Week` et
    `goalText`.
  - `OutingList` : `title(outing)` et `words { title, none, all }` ; `OutingDone` : `useOuting` sans kilomètres, `week: Week & …`.
  - `running/OutingShell.tsx` : page d'un formulaire (chargement, séance introuvable), `useStart`, ressenti, date, départ,
    enregistrer, supprimer ; `OutingFormPage` garde ses champs.
  - `running/XpCard.tsx` ; `outingRepo` accepte `weeklyGoal` ; `JourneyPage` prend deux totaux par sport.
- [ ] **2. Données et règles.** `Football`, base v11, sauvegarde v11, `football/football.ts` (`footballGains`,
  `footballProgress`, `weekDaysPlayed`, `weekBonusWon`, `seasonOf`, `seasonStats`, `footballProblem`), `format.ts`,
  `footballRepo.ts`.
- [ ] **3. Échelons.** `Sport = … | 'football'`, `Crest.tsx`, `JourneyPage`, `NewRank`.
- [ ] **4. Noter une séance.** `FootballFormPage`.
- [ ] **5. Pages.** `FootballPage`, `FootballDonePage`.
- [ ] **6. Sport et Journal.** Tuile Football, `FootballTile`, `SportPicker`.
- [ ] **7. Parcours.** `e2e/football.spec.ts`, 320 et 390 px ; toute la suite.
