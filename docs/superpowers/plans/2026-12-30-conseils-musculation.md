# Conseils de musculation — plan

**Spec :** docs/superpowers/specs/2026-12-30-conseils-musculation-design.md

1. **Données.** Test `src/programme/advice.test.ts` : chaque exercice de musculation ou d'haltérophilie a une fiche, sauf les 34
   postures et exercices de mobilité listés ; aucun n'est dans deux fiches ; fiche ou anciens conseils, jamais les deux ; forme
   des textes ; études toutes citées ; étapes corrigées. Puis `advice.json`, `advice.ts` (`adviceFor(id)`), `exercises.json`.
2. **Écran.** Test dans `ProgrammePage.test.tsx` : la carte « Conseils » du squat (points clés, erreurs, sécurité, recherche),
   celle qui change avec la variante, l'exercice sans fiche inchangé. Puis `AdviceCard.tsx` et les styles.
3. **Vérifier.** e2e : page du squat à 320 px sans débordement. Suites complètes, relecture par un second assistant, écrans réels.
