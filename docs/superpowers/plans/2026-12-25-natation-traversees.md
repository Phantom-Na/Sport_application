# Natation et traversées — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Exécution dans la session, relecture finale par un
> second assistant.

**Goal:** la natation dans Sport et dans le Journal, avec douze traversées nagées en vrais mètres.
**Architecture:** le vélo a déjà les mêmes règles : on met en commun la montée, les records, le bilan et la liste des étapes,
puis la natation s'y branche avec ses données et ses dessins.
**Spec:** `docs/superpowers/specs/2026-12-25-natation-traversees-design.md`

## Global Constraints

Tutoiement, écrans de 320 px, cibles de 44 px, contraste 4,5:1, `NBSP` entre nombre et unité, aucune dépendance nouvelle,
course et vélo inchangés à l'écran, aucune donnée existante touchée.

## Review Focus

1. Zéro en trop ou en moins (18000 ou 180 pour 1800) : refusé.
2. Séance corrigée, supprimée ou ajoutée après coup : la traversée recule ou avance, sans fausse date ni fausse fête.
3. Première séance, 0 m, presque fini : le dessin reste lisible à 320 px, jamais « Encore 0 m ».
4. Les douze faites : pas de treizième, le total continue.
5. Base v9 et sauvegardes v9 ou plus anciennes : ouvertes et restaurées sans perte.

## Tâches (tests d'abord, puis code, puis commit)

- [ ] **1. Mise en commun, sans rien changer à l'écran.** `workout/stages.ts` : `passStages(steps: {date, amount}[], sizes): Stages`
  (`total, reached, here, reachedOn, outings`) ; `running/records.ts` : `recordsOf(rows, kinds, marksOf, lower)` et `improve` ;
  `workout/JourneyList.tsx` ; `running/OutingDone.tsx` ; `running/OutingTile.tsx`. Les tests existants gardent la course, le vélo
  et la musculation.
- [ ] **2. Données et règles.** `Swim`, base v10, sauvegarde v10, `swimming/swims.ts` (`CROSSINGS`, `crossing`, `paceOf100`,
  `swimRecords`, `swimProblem`), `format.ts`, `swimsRepo.ts`.
- [ ] **3. Noter une séance.** `OutingFormPage` accepte des mètres et un lieu ; `SwimFormPage`.
- [ ] **4. Pages.** `Strait.tsx` (`StraitIcon`, `CrossingCard`), `SwimmingPage`, `SwimDonePage`, `NewCrossing`, `CrossingsPage`.
- [ ] **5. Sport et Journal.** Tuile Natation, `SwimTile`, `SportPicker` à la place des deux boutons.
- [ ] **6. Parcours.** `e2e/natation.spec.ts`, 320 et 390 px ; adapter course et vélo au nouveau bouton ; toute la suite.
