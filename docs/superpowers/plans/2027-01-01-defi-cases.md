# Les cases vidéo en blanc et rouge, et le mois en grand — plan

**Spec :** docs/superpowers/specs/2027-01-01-defi-cases-design.md

1. **Les états.** Tests `duel.test.ts` : `both` (les deux vidéos), `sent` (la mienne seule), `missing`, `paused`, `next` ; aujourd'hui
   incomplet reste `next`. Puis `CellState` et `yearMonths` dans `duel.ts`. Test `format.test.ts` : `monthName` (« Janvier », « Janvier 2028 »).
2. **Les couleurs.** Tests `styles.test.ts` : texte blanc sur le rouge, texte sombre sur le blanc, le rouge et le blanc contre leurs fonds.
3. **Les vidéos.** Tests `DuelPage.test.tsx` : noms des cases, textes « À envoyer / Envoyée / Après mes pompes / Pas encore reçue /
   Reçue », « avant 23 h 59 » aujourd'hui seulement. Puis `Videos` et ses styles.
4. **Le mois.** Tests `DuelPage.test.tsx` : états, liens des seuls jours passés hors pause, aujourd'hui, flèches bornées, après la fin.
   Puis `Month` (reçoit les mois déjà calculés, comme `Year`), les styles, et l'année aux mêmes couleurs.
5. **Vérifier.** e2e : couleurs réelles des deux moitiés, 320 et 390 px, double toucher sur un jour du mois. Suites complètes, relecture
   par un second assistant, écrans réels.

**À surveiller à la relecture :** page ouverte pendant le changement de mois ; pause en cours ou à cheval sur deux mois ; fin repoussée
en 2028 ; long prénom à 320 px ; second toucher sur la page qui s'ouvre.
