# Le défi tout en haut de l'accueil

## Intention

Demande du 1er janvier 2027, jour du départ : « L'onglet défi j'aimerai que tu le places tout en haut de l'accueil, pour bien montrer
que c'est un défi exceptionnel et qui durera toute cette année ». La spec du 27 décembre laissait le défi hors du Journal :
cette demande la remplace sur ce point.

## Objectifs

- Une grande carte rouge en tout premier dans le Journal, au-dessus de la date, dans le rouge du défi.
- Elle montre le caractère exceptionnel (« Défi de l'année 2027 ») et la durée : « Jour 1 sur 365 », et une barre de l'année qui va
  du 1er janvier au dernier jour (le 31 décembre, plus tard si une pause l'a repoussé).
- Elle dit où en est la journée, avec les mêmes mots que la tuile de Sport : « 0 / 1 pompe aujourd'hui », « Encore 1 pompe et ta
  vidéo avant 23 h 59 », « Journée tenue. Demain : 2 pompes ».
- Un appui n'importe où dessus ouvre le défi ; « Retour » ramène alors au Journal, sur le jour qu'on regardait.
- En pause : « En pause », les pompes à la reprise, et « fin repoussée » au bout de la barre tant que la reprise n'est pas datée.

## Règles

> La place dans Sport et la disparition après le dernier jour sont remplacées par `2027-01-01-defi-hors-de-sport-design.md`.

- La carte parle toujours d'aujourd'hui, même quand le Journal montre un autre jour : les flèches ne bougent pas sous le doigt.
- Elle n'apparaît que pendant le défi : ni avant le 1er janvier 2027, ni après le dernier jour.
- Pas de saut à l'ouverture : sa place est gardée le temps que les données arrivent, sans afficher de faux chiffre.
- Le Journal s'ouvre toujours tout en haut, sur le défi, même en venant d'une page défilée. La carte garde la même hauteur d'un jour à l'autre, dès 320 px.
- La tuile Défi reste aussi dans Sport, où elle a été demandée.
- 320 px sans débordement, contraste 4,5:1, rien de nouveau dans la base.

## Non-objectifs

- Compter ses pompes depuis l'accueil : la saisie reste sur la page du défi.
- Garder des vidéos : question à part, à décider.

## Approches

1. **Carte en tête du Journal (retenue)** : toujours visible à l'ouverture, sans toucher au menu.
2. Un quatrième onglet en bas : il resterait après l'année, et le menu serait plus serré à 320 px.
3. Une ligne fine au-dessus de la date : trop discrète pour un défi exceptionnel.
