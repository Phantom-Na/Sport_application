# Onglet « Progression » : suivi des charges — conception courte

Date : 2026-12-09. Validé dans la conversation (croquis approuvé : « On valide ça »).

## Intention

En ouvrant l'onglet, l'utilisateur veut voir l'évolution des charges qu'il utilise en séance et pouvoir se dire
« j'ai commencé avec 10 kg, maintenant je suis à 20 kg ». C'est un écran de motivation et de constat, pas de conseil.

- **Objectifs :** pour chaque exercice déjà fait, la charge de départ, la charge actuelle, l'écart, une courbe séance par
  séance, le record et l'historique des séances.
- **Non-objectifs :** le poids de corps (il a déjà sa page dans les Réglages, l'utilisateur l'exclut explicitement),
  les conseils de charge pour la prochaine séance, la détection de stagnation, le zoom ou l'export.
- **Anti-objectifs :** saisir quoi que ce soit de plus ; une courbe qui dirait autre chose que les séries réellement
  notées ; un écran qui télécharge les 708 exercices de la bibliothèque.

## Approches

1. **Calcul à la volée depuis les séances enregistrées + courbe SVG maison** (retenue). Rien de nouveau n'est stocké ;
   même méthode que la courbe de poids existante (`src/weight/WeightChart.tsx`).
2. Table « progression » mise à jour à chaque fin de séance : écartée, copie qui peut diverger de l'historique
   (séance abandonnée, restauration d'une sauvegarde) pour un calcul de toute façon instantané.
3. Bibliothèque de graphiques : écartée, poids ajouté à une appli hors ligne pour des fonctions inutiles ici.

## Ce qui a été décidé

- **Un 4ᵉ onglet « Progression »** dans la barre du bas, avec une icône de courbe. Ordre (mon choix, pour le garder
  près des séances) : Journal de bord, Programme, Progression, Repas. Route `#/progression` ; détail
  `#/progression/exercice?id=<exerciseId>&mode=<mode>`.
- **Écran liste :** une ligne par exercice déjà fait (au moins une série dans une séance finie, terminée ou incomplète),
  du plus récemment fait au plus ancien : nom, « départ → maintenant », écart signé (« +10 kg ▲ », « Stable »,
  « −2,5 kg ▼ »).
- **Charge d'une séance :** la charge la plus lourde soulevée ce jour-là sur cet exercice (mode « Poids × rép. »).
  Exercices sans charge : les répétitions maximales (mode « Répétitions »), la durée maximale (mode « Durée »).
- **Départ** = première séance finie avec cet exercice ; **maintenant** = la dernière.
- **Écran détail :** « Tu as commencé à 10 kg le 9 décembre. Tu es maintenant à 20 kg : +10 kg (+100 %). » ; courbe
  (un point par séance, axe gradué en kg, rép. ou s) ; « Record : 22,5 kg × 6 » ; liste des séances, la plus récente en
  premier (« 12 janv. 20 kg × 10 · 9 · 8 »).
- **Une seule séance :** valeurs affichées et « Refais-le une fois pour voir ta progression » à la place de la courbe.
- **Aucune séance finie :** message qui renvoie vers Mon programme.

## Ce que le constructeur décide (mes choix, à confirmer à la relecture du plan)

- Exercice + mode forment une ligne : un exercice passé de « Poids » à « Répétitions » a deux lignes (même règle que les
  records, `historyKey` dans `src/workout/progress.ts`). Le nom affiché est celui de la séance la plus récente.
- Points espacés régulièrement par séance (lisible même avec des séances irrégulières), dates de la première et de la
  dernière séance sous l'axe.
- Le record réutilise `bestSet` / `isBetter` (à charge égale, plus de répétitions l'emporte).
- Pourcentage omis si le départ vaut 0 (exercice noté à 0 kg).
- Deux séances le même jour : deux points.
- Courbe accessible : `role="img"` avec un résumé (« De 10 kg à 20 kg en 8 séances »).
- Chargement à part comme le module des séances, avec son propre écran d'erreur.
- Textes en français, tutoiement, sans requête réseau.
