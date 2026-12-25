# Refonte « Fil en tuiles » (version nuit et version jour) — conception

Date : 2026-12-25. L'utilisateur a vu 28 styles, a demandé un mélange du 12 (« Mosaïque nuit », des tuiles) et du 15
(« Fil du jour », la journée heure par heure), puis « Fait voir B ». Après avoir vu l'accueil B le matin, l'après-midi
et le soir, avec la liste de ce qui manquait par rapport à l'accueil actuel, il a dit « Vas-y ». Les points marqués
*mon choix* n'ont pas été discutés : à vérifier en lisant. Rien n'est publié avant son « publie », et une relecture du
code par un second assistant passe avant.

Maquettes (données d'exemple) : dossier `2026-12-25-refonte-fil-en-tuiles-maquettes/`, à côté de ce fichier.
`b-nuit.png` et `b-jour.png` : l'accueil. `b-journee-nuit.jpg` et `b-journee-jour.jpg` : matin, après-midi, soir.
`ecrans-nuit.jpg` et `ecrans-jour.jpg` : les autres écrans. Quand une maquette et ce texte se contredisent, le texte
l'emporte (les écarts sont listés en 4.7).

## 1. Intention

L'appli est belle mais l'accueil est une pile de cartes : on descend longtemps pour trouver ce qu'il reste à faire.
L'utilisateur veut un nouveau visage pour toute l'appli, et un accueil qui se lit de haut en bas comme sa journée.

- **Objectifs :**
  - un accueil qui montre la journée dans l'ordre : ce qui est fait avec son heure, puis ce qui reste ;
  - la séance du jour sur l'accueil, à lancer en un toucher (aujourd'hui elle n'y est pas) ;
  - un seul style partout : tuiles arrondies, bleu, police plus ronde, minuscules au lieu des capitales ;
  - deux versions, nuit et jour, au choix dans Réglages.
- **Non-objectifs :**
  - nouvelle donnée, nouveau calcul, planning de séances par jour de la semaine, rappels ;
  - changer ce que contiennent les onglets Programme et Nutrition ;
  - changer l'icône de l'appli ;
  - les autres sports (course…) : le fil est fait pour les accueillir plus tard, rien n'est construit d'avance.
- **Anti-objectifs :**
  - perdre une fonction d'aujourd'hui ;
  - noter un repas plus lentement qu'aujourd'hui (le test « 5 repas en moins de 2 minutes » reste vert) ;
  - une appli qui insiste : pas de séance « À faire » un jour où l'objectif de la semaine est déjà atteint ;
  - un texte peu lisible dans une des deux versions.

## 2. Contraintes

- PWA hors ligne : les polices sont embarquées dans l'appli (paquets `@fontsource`), rien ne vient d'un serveur.
- Aucune donnée ne bouge : base Dexie et sauvegarde inchangées.
- Français, tutoiement, écran de 320 px, cibles de toucher de 44 px, réglage « réduire les animations » respecté.
- Contraste : 4,5 pour 1 au moins pour le texte (3 pour 1 pour les grands chiffres dès 24 px), dans les deux versions.
- L'iPhone garde la barre du haut (heure, batterie) sous son contrôle : voir 4.6.

## 3. Approches

- **A. Couleurs par rôle, puis écran par écran (choisi).** Toutes les couleurs, polices et arrondis deviennent des
  variables avec une valeur nuit et une valeur jour ; les feuilles de style et les composants existants restent. Seul
  l'accueil est réécrit autour du fil ; les autres écrans sont remis au style, avec quelques changements de forme. On
  garde les fonctions et presque tous les tests.
- B. Seulement l'accueil : les autres onglets resteraient en vert et en capitales, deux applis en une. Écarté.
- C. Tout réécrire avec une bibliothèque de composants : plus long, plus lourd, risque de perdre des fonctions pour un
  résultat identique à l'œil. Écarté.

## 4. Ce qui est décidé

### 4.1 Style commun

- **Polices** : Lexend 700 pour les titres et les chiffres, Figtree 400 à 700 pour le reste. Inter et Barlow
  Condensed disparaissent. Plus de capitales forcées ni de lettres espacées.
- **Formes** : tuiles de 20 px d'arrondi (16 px dans le fil), boutons de 14 à 16 px, pas d'ombre.
- **Barre d'onglets** : une pilule posée à 16 px des bords, l'onglet actif dans une bulle. Libellés : « Journal »
  (au lieu de « Journal de bord », trop long dans la pilule, *mon choix*), « Programme », « Nutrition ».
- **Couleurs** (variable, nuit, jour) :

| Rôle | Nuit | Jour |
|---|---|---|
| Fond / tuile / tuile enfoncée | #0b0c12 / #181a23 / #262937 | #ffffff / #f0f4ff / #dbe5ff |
| Trait / texte / texte secondaire | #343849 / #f5f7ff / #a7aec4 | #cbd7f3 / #0d1b3d / #4d5a80 |
| Bouton et séance (fond, texte) | #2463ff, blanc | #0b5fff, blanc |
| Lien et mot en bleu | #8db4ff | #0b56e6 |
| Barre et point bleus | #5b93ff | #0b5fff |
| Protéines : tuile, texte / barre | #3a1c2b, #ffb3d1 / #ff9dc2 | #ffe0eb, #7d1343 / #c2256b |
| Glucides : tuile, texte / barre | #3d2417, #ffc39b / #ffb98a | #ffe7d6, #7a3405 / #b5480a |
| Lipides : tuile, texte / barre | #2b2347, #cfbeff / #c9b5ff | #ebe3ff, #46258f / #6a3fd1 |
| Eau : tuile, texte | #113937, #8aeee3 | #d0f3ee, #084f48 |
| Compléments, records, bonus : tuile, texte | #352e14, #ffe08a | #fff0bd, #5a4300 |

- Une couleur garde le même sens partout : bleu = séance et boutons, rose = protéines, orange = glucides,
  violet = lipides, vert = eau, jaune = compléments et récompenses. Le rouge reste pour supprimer et pour les erreurs.
- La planche des muscles, les graphiques, les photos d'exercices, le scanner et les planètes suivent les deux versions
  (une planète claire garde un contour visible sur fond blanc).

### 4.2 Nuit, jour, automatique

- Réglages gagne une ligne « Apparence » avec trois choix : Automatique, Nuit, Jour. L'effet est immédiat.
- « Automatique » suit le mode clair ou sombre de l'iPhone, y compris s'il change pendant que l'appli est ouverte.
  C'est le choix de départ (*mon choix*).
- Le choix est gardé sur le téléphone, hors de la sauvegarde (*mon choix* : c'est un goût d'écran, pas une donnée).
- La bonne version s'affiche dès la première image de la page, sans éclair. L'écran de lancement d'iOS, avant la page,
  reste noir : il est fixé à l'installation.

### 4.3 Accueil : en-tête et tuile du haut

- **En-tête** : jour et date (touche-les pour choisir une date, comme aujourd'hui), flèches ‹ et ›, roue des réglages.
  L'année ne s'affiche que si ce n'est pas l'année en cours (*mon choix*). « Revenir à aujourd'hui » reste, un autre
  jour qu'aujourd'hui.
- **Tuile des calories, fermée** : « 2 182 kcal restantes » (ou « 120 kcal en trop »), « 918 / 3 100 », barre, puis
  Prot., Gluc., Lip. avec quantité, cible et barre.
- **Touchée, elle s'ouvre** et montre : les fibres, la dépense du jour à saisir, le déficit ou surplus du jour, la note
  « valeurs non renseignées », et les liens « Détail du jour » et « 7 derniers jours ». Un petit chevron indique
  qu'elle s'ouvre. Elle se referme en changeant de jour (*mon choix*).
- Si des valeurs manquent, l'astérisque se voit aussi tuile fermée.
- Sans cibles : le total mangé et le lien vers « Profil et cibles » ; la tuile s'ouvre quand même (fibres, dépense,
  déficit), comme aujourd'hui.
- Les bandeaux (sauvegarde en retard, mise à jour, installation) restent au-dessus de la page.

### 4.4 Accueil : le fil

Chaque ligne a, de gauche à droite : l'heure (ou « À faire », ou « Eau »), un point relié au suivant (plein = fait,
anneau bleu = la séance à faire, creux = à venir), et une tuile.

**Repas noté** (au moins un aliment) : nom, calories, pastilles P, G, L, et un bouton « + » qui ouvre directement
« Ajouter un aliment ». Toucher la tuile l'ouvre : liste des aliments (toucher un aliment pour changer les grammes ou le
supprimer), « + Aliment », « + Repas enregistré », et les options d'aujourd'hui (Modifier, Enregistrer ce repas,
Supprimer le repas).

**Repas à venir** : contour en pointillés, nom et « + Ajouter ».
- Un repas créé mais encore vide s'affiche ainsi, avec ses options accessibles une fois ouvert.
- Aujourd'hui seulement, l'appli propose aussi Petit-déjeuner, Déjeuner et Dîner tant qu'ils ne sont pas notés. Rien
  n'est écrit dans la base tant qu'on n'y touche pas.
- Heure proposée : celle du dernier repas de ce nom si elle est à moins de 2 heures de l'heure habituelle (08:00, 12:30,
  20:00), sinon l'heure habituelle (*mon choix* : un dîner rattrapé le lendemain est noté à 12:00, il ne doit pas
  décaler la proposition).
- La proposition disparaît dès qu'un repas du jour porte ce nom, ou qu'un repas avec des aliments est à moins d'une
  heure et demie de l'heure proposée (sinon « Petit-déj habituel » laisserait un « Petit-déjeuner » à remplir). Une
  Collation, un Goûter, une Collation du soir ou un autre des trois grands repas ne la font pas disparaître.
- Toucher « + Ajouter » crée le repas, à l'heure proposée, s'il n'existe pas, et ouvre sa tuile avec « + Aliment » et
  « + Repas enregistré ». Si on n'ajoute rien, il reste en pointillés.

**Compléments** : tuile jaune.
- Pas encore pris : une seule tuile « À faire », avec le compte (« 1 / 2 ») et une ligne à cocher par complément.
- Pris : à l'heure de la coche ; ceux cochés à moins de 30 minutes l'un de l'autre partagent la même tuile. Décocher se
  fait au même endroit.
- Coché un autre jour que le jour affiché (rattrapage) : l'heure n'a pas de sens, la ligne porte « Fait ».
- Les calories d'un complément relié à un aliment restent affichées, et le complément supprimé depuis aussi.

**Séances finies** (nouveau sur l'accueil) : toujours affichées, une tuile fine à contour bleu par séance, sur le jour où
elle s'est terminée (la règle qui compte déjà l'XP et la semaine). Heure de début, ou heure de fin si elle a commencé la
veille. Nom, séries faites, records, XP gagnée ; « incomplète » si c'est le cas. Toucher la tuile rouvre l'écran de fin
de cette séance, avec « Gagné le 24 décembre », sans refaire la fête du nouvel échelon, et un retour vers le jour d'où
l'on vient (*mon choix*).

**Séance à faire** (nouveau) : aujourd'hui seulement, au plus une de ces trois tuiles, la première qui convient :
1. une séance est en cours : tuile bleue « En cours » avec « Reprendre la séance », à son heure de début ; si elle est
   restée ouverte depuis un autre jour, elle se place à l'heure qu'il est ;
2. aucune séance finie aujourd'hui et objectif de la semaine pas encore atteint : grande tuile bleue « À faire » avec la
   prochaine séance du cycle, « 2 exercices · 6 séries » et « Commencer » ;
3. aucune séance finie aujourd'hui et objectif déjà atteint : une ligne fine « Objectif de la semaine atteint », qui
   mène à Mon programme.

Sans programme, ou sans séance faisable dans le cycle, rien ne s'affiche.

**Eau** : toujours la dernière tuile. Fermée : quantité, cible et « + 25 cl ». Toucher la quantité ouvre « − 25 cl » et
« + 50 cl ». Chaque toucher compte, même rapide.

**Ordre** : ce qui a une heure est rangé par heure. Ce qui est « À faire » se place à l'heure qu'il est maintenant,
compléments puis séance. Un autre jour qu'aujourd'hui, les compléments non pris passent après les repas. L'eau ferme
toujours la marche.

**Sous le fil** : « + Nouveau repas » (même formulaire qu'aujourd'hui, avec les repas enregistrés), puis « Remettre une
journée type » et « Enregistrer cette journée ».

### 4.5 Les autres écrans

Ces lignes disent ce qui change. Tout ce qui n'est pas cité reste : durée, échauffement et étirements, « Machine
indisponible », raisons d'une séance sans XP, lien vers les échelons et fête du nouvel échelon sur l'écran de fin ;
« Reprendre la séance », « Prochaine », « Faite lundi (incomplète) » dans Mon programme. Seuls les pourcentages des
anneaux de l'accueil disparaissent, remplacés par les barres.

- **Mon programme** : la semaine en sept cases (jour rempli = séance comptée, contour = aujourd'hui) avec « 1 séance sur
  3 » et le bonus ; l'objectif de la semaine se règle au même endroit. Puis la tuile bleue de la prochaine séance avec
  la liste de ses exercices et « Commencer ». Puis le cycle, une tuile par séance ; toucher une tuile propose de la
  commencer, comme aujourd'hui. Puis « Modifier le programme ».
- **Séance en cours** : même fonctionnement (échauffement, minuteur, repos, records, démonstration, notes, machine
  indisponible) ; la série à faire est entourée de bleu.
- **Fin de séance** : la planète dans un grand anneau qui montre l'avancée vers l'échelon suivant, la ligne « Gagné
  aujourd'hui », le détail de l'XP, les records en jaune.
- **Accueil de Programme, Échelon, Progression, Exercices, Nutrition, Réglages et toutes leurs pages** : mêmes contenus,
  nouveau style.

### 4.6 Barre du haut de l'iPhone

La couleur derrière l'heure et la batterie dépend d'iOS, qui lit ce réglage à l'installation de l'icône. L'appli passe du
réglage « noir » au réglage par défaut, avec une couleur de thème posée avant le premier affichage. On accepte une bande
d'une autre couleur quand le choix Nuit ou Jour est l'inverse du mode de l'iPhone. Une appli déjà installée peut garder
sa bande noire : il faudrait alors supprimer l'icône de l'écran d'accueil et la remettre. Ce n'est vérifiable que sur l'iPhone de l'utilisateur : à lui dire au moment de publier, avec
le conseil de faire une sauvegarde avant de supprimer l'icône (les données partent avec elle).

### 4.7 Écarts avec les maquettes

- « 45 min » sur une séance à venir était inventé : l'appli ne le sait pas. On affiche exercices et séries.
- La maquette « Nutrition » montrait les repas du jour. Cet onglet range en réalité tes journées types, repas
  enregistrés, recettes, aliments et compléments : son contenu ne change pas, seulement son style.
- Les chiffres d'XP des maquettes sont des exemples ; les règles actuelles ne changent pas (100 par séance, 100 de
  bonus, 10 par record).

## 5. Livraison

Quatre étapes sur la branche de travail : couleurs, polices et réglage « Apparence » ; accueil ; Programme et séance ;
finitions des autres écrans. Captures montrées à l'utilisateur à la fin, en nuit et en jour. Une seule publication, après
la relecture par un second assistant et son « publie ».

## 6. Laissé au constructeur

- Les noms des variables et des composants, le découpage des fichiers, le dessin des icônes et des chevrons.
- La façon de calculer le fil : une fonction pure (jour, repas, prises, séances, heure → lignes) se teste bien.
- L'animation d'ouverture des tuiles, courte, absente si l'iPhone réduit les animations.
- Les tests : règles du fil (matin, après-midi, soir, jour passé, repas proposé masqué, regroupement des compléments,
  chaque cas de séance) ; contraste des couples de couleurs dans les deux versions ; réglage « Apparence » ; de bout
  en bout à 320 et 390 px, dans les deux versions : rien ne dépasse, cibles de 44 px, commencer une séance depuis
  l'accueil. Les tests existants qui visent l'ancien accueil sont adaptés, jamais supprimés sans équivalent.
