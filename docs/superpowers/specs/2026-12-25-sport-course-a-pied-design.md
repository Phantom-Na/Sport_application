# Onglet Sport et course à pied — conception

Date : 2026-12-25. L'utilisateur veut une seule appli pour tous ses sports. Il a choisi la course à pied comme premier
ajout, puis, devant les maquettes, a demandé : « Est ce que c'est pas mieux de crée un onglet et de l'appeler Sport et
de le mettre à l'intérieur ? » Après la maquette de l'onglet Sport et le résumé des règles, il a répondu « Oui, on part
là-dessus ». Pendant le code, il a demandé : « Tu peux différencier le experiences de chaque sports ? » : chaque sport a
donc son XP et son échelon à lui (section 4), au lieu d'une XP commune. Les points marqués *mon choix* n'ont pas été discutés avec lui. Rien n'est publié avant son « publie »,
et une relecture du code par un second assistant passe avant.

Maquettes (données d'exemple) : dossier `2026-12-25-sport-course-a-pied-maquettes/`. Quand une maquette et ce texte se
contredisent, le texte l'emporte (écarts en 6).

## 1. Intention

- **Objectifs** : noter une course en moins d'une demi-minute après l'avoir faite ; la voir dans la journée et dans la
  semaine ; un échelon par sport ; un onglet qui accueille un sport de plus sans rien déplacer.
- **Non-objectifs** : suivi GPS ou chronomètre en direct, programme de course (« 10 km en 8 semaines »), import depuis la
  montre (l'utilisateur s'occupe de la montre), calories de la course, fréquence cardiaque, autres sports.
- **Anti-objectifs** : perdre une fonction de la musculation ; compter deux fois les calories (la dépense notée depuis la
  montre contient déjà la course) ; un record faux à cause d'une faute de frappe.

## 2. Approches

- **Noter après la course (choisi)** : rapide, et les chiffres de la montre sont plus justes que ceux du téléphone.
- Programme de course : plus long, possible ensuite sur la même base.
- Suivre en direct avec l'iPhone : une appli web s'arrête quand l'écran s'éteint. Écarté.

Pour ranger la course : l'onglet « Programme » **devient** « Sport » (choisi) plutôt qu'un quatrième onglet, qui
mettrait les sports à deux endroits.

## 3. Écrans

Les adresses gardent leur préfixe `#/programme` (*mon choix*) : elles ne se voient pas dans l'appli installée, et les
anciens liens restent bons.

| Écran | Adresse | Contenu |
|---|---|---|
| Sport | `#/programme` | « Reprendre la séance » si une séance est en cours ; tuile **Musculation** (bleue) ; tuile **Course à pied** (verte). |
| Musculation | `#/programme/musculation` | Les quatre cartes d'aujourd'hui : Échelon, Mon programme, Progression, Exercices. |
| Course à pied | `#/programme/course` | Semaine et objectif, « + Noter une course », Échelon, graphique, records, liste des courses. |
| Noter une course | `#/programme/course/noter` | Le formulaire ; `?id=` pour corriger, `?d=` pour le jour, `?retour=` pour l'écran d'origine. |
| Échelon | `#/programme/echelon` | Le parcours des 12 planètes de la musculation ; `?sport=course` : celui de la course, ses 12 animaux, en vert. |
| Une course | `#/programme/course/fin?id=` | Le bilan d'une course ; `&nouveau=1` juste après l'enregistrement. |

**Retours** : Mon programme, Progression et Exercices reviennent à Musculation, et chaque Échelon à la page de son
sport. Musculation et Course à pied reviennent à Sport.

**Tuiles de l'onglet Sport** : icône sur fond de couleur, nom, « Pluton · 600 XP » et la planète (*mon choix*), « **2** / 3 séances cette semaine » avec une barre, et une
ligne : Musculation « Prochaine séance : Dos / Biceps » (« Crée ton programme » sans séance prête) ; Course « Dernière
course : 8 km à 5:24 /km » (« Note ta première course » quand il n'y en a pas).

**Page Course à pied**
- « **13,2 km** sur 15 cette semaine », barre, ligne du bonus, « Objectif : 15 km par semaine » avec − et +.
- Graphique : les 8 dernières semaines, lundi à dimanche, la semaine en cours en plus vif, l'objectif en pointillés.
- Records : 5 km, 10 km, plus longue. « — » tant qu'aucune course ne l'atteint.
- Tes courses : la plus récente d'abord, 10 au départ, puis « Voir toutes les courses » (*mon choix*). Toucher une course
  ouvre son bilan.

**Noter une course**
- Distance en km (virgule acceptée, 2 décimales), durée en h / min / s, allure calculée en direct, ressenti facultatif
  (Facile, Normal, Dur ; un second toucher l'enlève), date et heure de départ.
- Le départ est proposé tout seul (*mon choix*) : maintenant moins la durée, tant qu'on n'y a pas touché ; 12:00 pour un
  autre jour, comme les repas.
- « Enregistrer » reste éteint tant que la distance ou la durée manque. Refusé avec une phrase qui dit pourquoi
  (*mon choix*) : une allure hors de 2:00 à 30:00 /km, une distance de plus de 300 km, un départ dans le futur.
- En correction : les valeurs de la course, et « Supprimer cette course » avec confirmation.
- Après l'enregistrement, le retour en arrière du téléphone ne rouvre pas le formulaire (sinon la course serait notée
  deux fois).

**Bilan d'une course** : distance, durée, allure ; XP gagnée ligne par ligne ; records battus avec l'ancienne valeur ;
l'échelon de course ; les kilomètres de la semaine de cette course ; « Terminer » (ou « Retour » quand on la rouvre) et « Modifier ». Nouvel échelon
atteint en course : la même fête que pour une séance.

**Journal**
- La course se range à son heure de départ : contour vert, coureur, « Course · 8 km », « 43:12 · 5:24 /km », « +110 XP ».
- Un bouton « Course » à côté de « + Nouveau repas », pour le jour affiché ; absent d'un jour futur.
- La séance « À faire » reste proposée un jour de course.

## 4. Règles

- **Une course** : jour et heure de départ (heure locale), distance en mètres, durée en secondes, ressenti, et une copie
  de l'objectif de la semaine au moment où on la note. Son jour et sa semaine sont ceux du départ.
- **XP** : +100 pour la première course du jour d'au moins 1 km ; +10 par record battu ; +100 la première fois que les
  kilomètres de la semaine atteignent l'objectif.
- **Un échelon par sport** : la musculation garde l'XP et l'échelon d'avant, sans changement. La course a les siens, à
  partir de 0 XP, avec les mêmes 12 seuils (*mon choix*). Aucun total commun.
- **Des animaux pour la course** (choisi par l'utilisateur parmi quatre maquettes), du plus lent au plus rapide :
  Escargot, Tortue, Hérisson, Poule, Écureuil, Chat, Renard, Loup, Cerf, Cheval, Lièvre, Guépard. Ce sont les emojis
  du téléphone, dans un rond vert. La musculation garde ses planètes. Les sommets, de la butte Montmartre à
  l'Everest, sont gardés pour le vélo, qui n'est pas dans ce travail.
- **Départ proposé** : l'heure de la dernière saisie de la durée, moins la durée. Il ne suit pas l'horloge : ce qui est
  affiché est ce qui s'enregistre. Un échelon est daté du jour de la course.
- **Séparé de la musculation** : une course ne compte pas dans l'objectif de séances, et une séance n'empêche pas les
  +100 d'une course le même jour.
- **Records** : *plus longue distance* ; *5 km* et *10 km* = durée × 5 000 (ou 10 000) ÷ distance, arrondie à la seconde,
  pour les courses d'au moins 5 (ou 10) km. Comme en musculation, la première fois pose le record sans donner de points,
  et il faut faire strictement mieux.
- **Tous les kilomètres comptent** dans la semaine, même une course de moins de 1 km.
- **Objectif** : 10 km par semaine au départ (*mon choix*), de 1 à 150 km ; par pas de 1 km jusqu'à 20, puis de 5.
  Le changer ne retire jamais un bonus déjà gagné.
- **Corriger ou supprimer une course** recalcule tout (rien n'est figé, comme pour les séances).

## 5. Données et sauvegarde

- Table `runs` (base version 8) ; l'objectif va dans `programSettings` sous la clé `weeklyRunKm`.
- La sauvegarde contient les courses (version 8). Une ancienne sauvegarde se restaure : elle n'a simplement pas de course.

## 6. Couleurs et écarts avec les maquettes

- Course : fond #22371a, texte #b9ec8f, barre et contour #7fc24a ; sur le vert plein, texte #13230c. Le vert de l'eau
  (#8aeee3) reste celui de l'eau.
- Graphique : la valeur est écrite sur chaque barre au lieu d'une échelle à gauche, et l'objectif est nommé sous le
  graphique, pour qu'aucun texte n'en chevauche un autre.
- À 320 px, « + Nouveau repas » reste sur une ligne, et « Course · 8 km » aussi.
- L'onglet Sport n'a plus la carte Échelon commune de la maquette : l'échelon est sur la tuile et dans la page de chaque
  sport. Dans les pages de la course, le vert remplace le bleu des boutons, des liens et des barres.
