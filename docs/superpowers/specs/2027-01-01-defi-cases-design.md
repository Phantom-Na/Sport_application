# Les cases vidéo du défi en blanc et rouge, et le mois en grand

## Intention

Demande du 1er janvier 2027 : « Lorsque j'ai fait ma vidéo et que je l'ai envoyée, je veux que la case devienne blanche […]. Par
contre lorsque j'ai reçu la vidéo de Sam je clique et le fond devienne rouge ». Un premier exemple, trop peu contrasté, a été refusé
(« On voit pas assez la différence et le contraste »). Choix parmi cinq maquettes : « Blanc plein et rouge plein, avec le calendrier
du mois ».

## Objectifs

- **Les vidéos** : une grande tuile en deux moitiés, qu'on touche n'importe où. « Moi » devient toute blanche quand ma vidéo est
  envoyée, « Sam » toute rouge quand la sienne est reçue, avec une grosse coche à la place du rond. Toucher encore décoche.
- **Le mois** : un calendrier aux grandes cases numérotées, sous la tuile et le bilan, avec sa légende :
  - rouge plein : les deux vidéos sont là ;
  - contour blanc, fond vide : la mienne est envoyée, j'attends Sam ;
  - pointillés : il manque mes pompes ou ma vidéo ;
  - numéro barré, sans fond : pause.
- Toucher un jour passé du mois l'ouvre pour le corriger ; les flèches mènent aux mois d'avant, depuis janvier 2027.
- **L'année** garde ses petits carrés et prend les mêmes couleurs, avec un contour simple au lieu des pointillés, illisibles à cette
  taille. Aujourd'hui n'y est plus entouré de blanc : ce contour veut maintenant dire « j'attends Sam ». Il est souligné dans le mois.

## Règles

- Rien ne change dans ce qui compte : une journée est tenue avec toutes ses pompes et ma vidéo envoyée ; un jour passé reste « à
  vérifier » tant qu'il manque quelque chose, même la vidéo de l'autre. L'appli ne déclare jamais de perdant.
- « Moi » attend toutes les pompes du jour, mais se décoche toujours. « Sam » se coche quand on veut, même avant « Moi ».
- Aujourd'hui n'est jamais en pointillés : tant que ma journée n'est pas complète, c'est un jour à venir.
- « avant 23 h 59 » reste écrit, à côté du titre « Les vidéos », aujourd'hui seulement.
- Pour un lecteur d'écran : de vraies cases à cocher, « Moi : vidéo envoyée » et « Sam : vidéo reçue » ; chaque jour noté du mois dit
  ce que sa couleur montre. La couleur n'est jamais seule : coche, contour, pointillés.
- 320 px sans débordement, 44 px de haut à toucher, contraste 4,5:1 pour le texte et 3:1 pour les contours. Rien de nouveau dans la base.
- Le mois choisi est dans l'adresse (`?m=2027-01`) : il reste affiché au retour d'un jour corrigé et quand la date change, sans faire
  bouger la page ni ajouter d'étape au retour en arrière. Sans choix, le calendrier suit le mois d'aujourd'hui.
- Pendant une pause, aujourd'hui est barré et souligné. La ligne « à vérifier » dit « mes pompes » et « ma vidéo », comme le mois.
- Après la fin, le calendrier s'ouvre sur le dernier mois du défi ; avant le départ, il n'y est pas.

## Non-objectifs

- Envoyer ou garder des vidéos : elles vont dans l'album partagé.
- Changer la carte de l'accueil ou la tuile de Sport.

## Approches

1. **Deux moitiés pleines (retenue)** : le contraste le plus fort.
2. Deux cases, la mienne blanche au fond vide : plus proche de la première demande, mais moins visible.
3. Une seule case touchée deux fois : impossible de noter la vidéo de Sam avant la mienne.
