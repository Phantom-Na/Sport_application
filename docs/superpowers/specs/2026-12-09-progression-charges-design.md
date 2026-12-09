# Programme : sous-onglets « Échelon » et « Progression » (suivi des charges) — conception courte

Date : 2026-12-09. Validé dans la conversation : croquis de Progression (« On valide ça »), puis placement demandé par
l'utilisateur : « un sous-onglet dans l'onglet Programme, sous Mon programme », et l'échelon « sous-onglet de Programme,
à part, pas dans Mon programme », dans l'ordre « Échelon ; Programme ; Progression ; Exercices ».

## Intention

1. **Progression :** en l'ouvrant, l'utilisateur veut voir l'évolution des charges qu'il utilise en séance et pouvoir se
   dire « j'ai commencé avec 10 kg, maintenant je suis à 20 kg ». Écran de motivation et de constat, pas de conseil.
2. **Échelon :** l'échelon (planète, XP, parcours des 12 planètes) devient un sous-onglet à part ; il ne doit plus être
   dans Mon programme.

- **Objectifs :** pour chaque exercice déjà fait, la charge de départ, la charge actuelle, l'écart, une courbe séance par
  séance, le record et l'historique ; un écran Échelon autonome ; Mon programme centré sur la semaine et les séances.
- **Non-objectifs :** le poids de corps (déjà dans les Réglages, exclu explicitement), un 4ᵉ onglet dans la barre du bas
  (refusé), des conseils de charge, la détection de stagnation, le zoom ou l'export, une nouvelle règle d'XP.
- **Anti-objectifs :** saisir quoi que ce soit de plus ; une courbe qui dirait autre chose que les séries réellement
  notées ; un échelon encore visible dans Mon programme ; Progression ou Échelon qui téléchargent les 708 exercices.

## Approches

1. **Calcul à la volée depuis les séances enregistrées + courbe SVG maison** (retenue). Rien de nouveau n'est stocké ;
   même méthode que la courbe de poids existante (`src/weight/WeightChart.tsx`).
2. Table « progression » mise à jour à chaque fin de séance : écartée, copie qui peut diverger de l'historique
   (séance abandonnée, restauration d'une sauvegarde) pour un calcul de toute façon instantané.
3. Bibliothèque de graphiques : écartée, poids ajouté à une appli hors ligne pour des fonctions inutiles ici.

## Ce qui a été décidé

### Accueil de Programme

Quatre cartes, dans cet ordre (demandé) :

1. **Échelon** (au singulier) — planète, « Terre · 7 sur 12 · 7 410 XP ».
2. **Mon programme** — « 2 / 3 séances cette semaine » ou « Crée ton programme » ; plus de planète ni d'« Échelon … ».
3. **Progression** — « Meilleure progression : Squat +15 kg », ou une invitation à terminer une première séance.
4. **Exercices** — inchangée.

Le bouton « Reprendre la séance » (séance en cours) reste au-dessus des cartes.

### Sous-onglet Échelon

Route `#/programme/echelon` (remplace `#/programme/mon-programme/parcours`), retour vers l'accueil de Programme.
Titre « Échelon ». Contenu : la carte de la planète actuelle (barre d'XP, « encore N XP avant … »), les totaux, puis la
liste des 12 planètes de l'actuel écran « Ton parcours ».

### Mon programme

La carte de l'échelon et son lien « Voir ton parcours » disparaissent : l'écran commence par « Cette semaine », puis la
séance en cours ou la prochaine séance, le cycle et « Modifier le programme ».

### Fin de séance

Inchangée (« +100 XP », « Nouvel échelon ! », carte de l'échelon : c'est le moment où l'XP se gagne) ; la carte mène au
sous-onglet Échelon.

### Sous-onglet Progression

Routes `#/programme/progression` et `#/programme/progression/exercice?id=<exerciseId>&mode=<mode>`, retour vers
l'accueil de Programme puis vers la liste.

- **Liste :** une ligne par exercice déjà fait (au moins une série dans une séance finie, terminée ou incomplète), du plus
  récemment fait au plus ancien : nom, « départ → maintenant », écart signé (« +10 kg ▲ », « Stable », « −2,5 kg ▼ »).
- **Charge d'une séance :** la charge la plus lourde soulevée ce jour-là sur cet exercice (mode « Poids × rép. »).
  Exercices sans charge : répétitions maximales (mode « Répétitions »), durée maximale (mode « Durée »).
- **Départ** = première séance finie avec cet exercice ; **maintenant** = la dernière.
- **Détail :** « Tu as commencé à 10 kg le 9 décembre. Tu es maintenant à 20 kg : +10 kg (+100 %). » ; courbe (un point
  par séance, axe gradué en kg, rép. ou s) ; « Record : 22,5 kg × 6 » ; liste des séances, la plus récente en premier
  (« 12 janv. 20 kg × 10 · 9 · 8 »).
- **Une seule séance :** valeurs affichées et « Refais-le une fois pour voir ta progression » à la place de la courbe.
- **Aucune séance finie :** message qui renvoie vers Mon programme.
- **Carte d'accueil :** l'exercice au plus grand écart positif dans son unité (en cas d'égalité, le plus récent) ; si
  aucun écart positif, le nombre d'exercices suivis.

## Ce que le constructeur décide (mes choix)

- La carte garde le nom « Mon programme » (l'ordre donné par l'utilisateur dit « Programme » ; à renommer s'il le demande).
- Exercice + mode forment une ligne : un exercice passé de « Poids » à « Répétitions » a deux lignes (même règle que les
  records, `historyKey` dans `src/workout/progress.ts`). Le nom affiché est celui de la séance la plus récente.
- Points espacés régulièrement par séance, dates de la première et de la dernière séance sous l'axe.
- Le record réutilise `bestSet` / `isBetter` (à charge égale, plus de répétitions l'emporte).
- Pourcentage omis si le départ vaut 0 (exercice noté à 0 kg). Deux séances le même jour : deux points.
- Courbe accessible : `role="img"` avec un résumé (« De 10 kg à 20 kg en 8 séances »).
- Progression et Échelon vivent dans le module des séances déjà chargé à part (pas de bibliothèque d'exercices).
- L'ancienne adresse du parcours n'est pas redirigée (aucun lien externe ; elle retombe sur l'accueil de Programme).
- Textes en français, tutoiement, sans requête réseau.
