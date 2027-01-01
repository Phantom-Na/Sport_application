# Le défi tout en haut de l'accueil — plan

**Spec :** docs/superpowers/specs/2027-01-01-defi-accueil-design.md

1. **La carte.** Test `src/duel/DuelBanner.test.tsx` : premier jour, journée tenue, pause, pause terminée (fin repoussée datée),
   rien avant ni après, place gardée sans chiffre pendant le chargement. Puis `DuelBanner({ data, today })`.
2. **Dans le Journal.** Test dans `TodayPage.test.tsx` : premier enfant de `<main>`, au-dessus de la date ; le même état
   d'aujourd'hui sur un autre jour ; absente en décembre 2026. Puis `TodayPage.tsx` et les styles.
3. **Le retour.** Test dans `App.test.tsx` : du Journal (un autre jour) au défi, aux règles, puis retour au même jour ; de Sport, retour à
   Sport. Puis `nav.tsx` (dernier accueil affiché) et `DuelPage.tsx`.
4. **Vérifier.** e2e : largeur 320 px, pas de saut à l'ouverture, double appui sans rien cocher. Suites complètes, relecture par un
   second assistant, écrans réels.
