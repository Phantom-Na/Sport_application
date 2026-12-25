# Natation : animaux marins — conception

Date : 2026-12-25. Devant les deux idées d'échelons de la natation, l'utilisateur avait répondu « Valide pour tout ». Cela a été
compris comme un oui aux traversées, à tort. Une fois publiées, il a écrit : « Concernant l'échelon de progression pour la
natation, on avait dis les animaux marins et pas ton truc chelou là ». Les animaux marins remplacent donc les traversées.
Rien n'est publié sans un « publie » ; relecture par un second assistant avant.

Maquette : à droite de `2026-12-25-natation-traversees-maquettes/echelons.jpg` (« Idée 2 »).

## Approches

- **Mêmes règles que la course (choisi)** : la maquette montre de l'XP, des séances et des records, aux mêmes seuils.
- Garder les vrais mètres nagés avec des noms d'animaux : ne correspond pas à la maquette validée.

## Échelons

Aux seuils communs (0, 400, 1 000 … 22 000 XP) : Crevette, Poisson-clown, Crabe, Poisson-globe, Homard, Pieuvre, Manchot,
Tortue de mer, Phoque, Dauphin, Requin, Baleine. Chacun dans un rond bleu.

## Expérience

- 100 XP pour la première séance de la journée d'au moins 200 m ; les suivantes gardent leurs mètres et leurs records.
- 10 XP par record battu (la plus longue ; la plus rapide à partir de 400 m). La première marque n'en est pas un.
- 100 XP quand la semaine atteint l'objectif copié sur la séance, une fois par semaine.
- Tout se recalcule depuis les séances : celles déjà notées comptent, corriger ou supprimer fait redescendre.

## Écrans

- Sport : « Crevette · 0 XP » et son dessin. Natation : carte « Échelon », qui ouvre `#/programme/echelon?sport=natation`.
- Bilan : « Expérience gagnée », records, « Ton échelon », puis la semaine et son bonus ; « Nouvel échelon ! » s'il y a lieu.
- Journal : « +110 XP » à droite de la séance.
- Les traversées disparaissent : page, carte, dessins, fête. L'ancienne adresse ramène à l'accueil de Sport.

Rien ne change dans le formulaire ni dans les données (base v11, sauvegarde v11).
