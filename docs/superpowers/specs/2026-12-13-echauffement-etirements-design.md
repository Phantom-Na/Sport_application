# Échauffement et étirements — conception

Date : 2026-12-13. Troisième sujet de la liste validée par l'utilisateur (« échauffement, étirements, mobilité ;
séries d'échauffement hors records », 26 avis ; chez nous : rien de prévu pour). L'utilisateur a demandé de tout
préparer jusqu'au dernier sujet et décidera à la fin de publier ou non (« prépare tout jusqu'au dernier point qu'on a
dit et je verrai si je publie le tout à la fin ») : il m'a laissé les choix, tous marqués *mon choix* ci-dessous, à
vérifier en lisant. Relecture par un second assistant ; aucune publication sans son « publie ».

## 1. Intention

En prise de masse, on monte en charge séance après séance. Deux manques reviennent dans les avis :

1. **les séries d'échauffement** (une barre à vide, puis 50 %, puis 70 % avant les séries de travail) : notées comme
   des séries, elles faussent tout. Elles comptent dans « 3 / 3 séries », elles deviennent « la dernière fois » et
   pré-remplissent la première série de la séance suivante avec la charge d'échauffement ;
2. **l'échauffement et les étirements autour de la séance** : on veut les avoir dans la séance, guidés par un minuteur,
   sans qu'ils pèsent sur les séries, l'XP ou les records.

La bibliothèque RepDB a déjà de quoi faire : 88 étirements et mouvements de mobilité (balancements de jambe, 90/90,
chat-vache…) et 19 exercices de cardio (vélo, rameur, corde à sauter…), tous illustrés et traduits.

- **Objectifs :**
  - noter des séries d'échauffement avant les séries de travail d'un exercice, sans qu'elles comptent nulle part ;
  - donner à une séance du programme un **échauffement** (avant) et des **étirements** (après) : des mouvements de la
    bibliothèque, chacun avec une durée ;
  - pendant la séance, les faire un par un avec l'illustration et un compte à rebours, ou les passer ;
  - proposer, au moment de choisir, les étirements des muscles que travaille la séance.
- **Non-objectifs :**
  - une routine de mobilité à part, hors séance (on peut déjà créer une séance faite d'étirements) ;
  - les exercices perso dans l'échauffement et les étirements (bibliothèque seulement, *mon choix* : elle a les
    illustrations, et renommer ou supprimer un exercice perso n'a pas à toucher ces listes) ;
  - un enchaînement automatique d'un mouvement au suivant, un minuteur par côté ;
  - un calculateur de pourcentages pour l'échauffement (un pré-remplissage simple suffit) ;
  - des séries d'échauffement pour un exercice noté en durée ;
  - voir les séries d'échauffement dans Progression ou dans le détail d'un exercice ;
  - changer une série de travail en série d'échauffement après coup.
- **Anti-objectifs :**
  - une série d'échauffement ou un étirement qui compte comme série, comme record ou dans l'XP ;
  - une séance qu'on ne peut pas terminer, ou qui perd ses 100 XP, parce qu'on a sauté l'échauffement ou les
    étirements ;
  - la première série de travail pré-remplie avec une charge d'échauffement.

## 2. Contraintes

- PWA hors ligne (IndexedDB par Dexie) ; les illustrations `exos/*.webp` sont déjà dans le cache hors ligne.
- Le module des séances se charge sans la bibliothèque des 708 exercices : ce qu'il affiche d'un exercice (nom,
  illustrations) doit être copié au moment du choix.
- Une séance réalisée est une copie figée du modèle au démarrage : la règle s'étend à l'échauffement et aux étirements.
- Aucune table ni index nouveau : pas de nouvelle version de la base ni de la sauvegarde (les nouveaux champs sont
  facultatifs ; une séance ou une sauvegarde d'avant n'en a pas et se lit comme avant).
- Français, tutoiement, écran de 320 px, cibles de toucher de 44 px, double toucher sans effet double.

## 3. Approches

- **A. Des listes à part (choisi, *mon choix*).** Les séries d'échauffement vont dans une liste à elles, à côté des
  séries de l'exercice ; l'échauffement et les étirements sont deux listes de mouvements de la séance, à côté des
  exercices. Tout ce qui compte aujourd'hui (séries faites, séance terminée, records, XP, Progression, « la dernière
  fois », reprise) ne lit que les séries et les exercices : il reste juste sans qu'on y touche.
- B. Une marque sur chaque série (« échauffement ») et sur chaque exercice (« avant », « après ») : un seul endroit où
  ranger, mais chaque calcul existant devrait apprendre à les écarter ; un seul oubli et un échauffement devient un
  record. Écarté.
- C. Une routine d'échauffement et d'étirement indépendante des séances : utile un jour de repos, mais les avis parlent
  de la séance elle-même, et une séance d'étirements se crée déjà. Écarté pour l'instant.

## 4. Ce qui est décidé (tout est *mon choix*)

### Séries d'échauffement (séance en cours)

- Tant qu'un exercice noté en « Poids × rép. » ou « Répétitions » n'a aucune série de travail, la carte de l'exercice
  propose, au-dessus de la saisie, un bouton-lien **« + Série d'échauffement »**.
- Le toucher bascule la saisie en échauffement : en-tête « Échauffement 1 », mêmes champs − / +, bouton
  « Valider l'échauffement 1 », lien « Annuler » (retour à la saisie de la série 1), et sous le bouton la ligne
  « Ne compte ni dans les séries ni dans les records. ». Une fois validée, la saisie revient à la série de travail :
  le défaut reste toujours la vraie série (deux touchers par échauffement, *mon choix* : moins de risque de noter des
  séries de travail en échauffement).
- Pré-remplissage de l'échauffement n : l'échauffement n − 1 de cette séance ; sinon le premier échauffement de la
  dernière séance finie où cet exercice, dans ce mode, en avait (*mon choix* : une séance sans échauffement ne fait pas
  oublier la charge habituelle) ; sinon la moitié de ce que propose la série 1 (poids divisé par 2, arrondi
  au 2,5 kg inférieur, mêmes répétitions ; en « Répétitions », la moitié arrondie au-dessus, au moins 1). Indice :
  « comme l'échauffement n − 1 », « comme la dernière fois », « la moitié de ta série 1 ».
- Les échauffements faits s'affichent au-dessus des séries de travail, en plus discret : « Échauffement 1 ·
  40 kg × 10 ». Un toucher ouvre la correction (« Enregistrer l'échauffement 1 », « Retirer cet échauffement »,
  « Annuler la correction »). Ils restent corrigeables après la première série de travail ; on ne peut plus en ajouter.
- Après un échauffement, le repos de l'exercice part comme après une série (« Repos avant la série 1 »).
- Ils n'apparaissent ni dans « Faits », ni sur l'écran de fin, ni dans Progression, ni dans « la dernière fois ».

### Échauffement et étirements de la séance (programme)

- « Modifier la séance » gagne deux parties, dans l'ordre de la séance :
  - **Échauffement**, au-dessus de « Exercices » : « Avant la première série, au minuteur. Ne compte ni dans les séries
    ni dans l'XP. » ;
  - **Étirements**, sous « + Ajouter un exercice » : « Après la dernière série, au minuteur. ».
- Chaque mouvement : son nom, sa durée avec − / + (« 30 s », « 5 min »), ↑ ↓ ✕. Pas de 15 s jusqu'à 2 min, puis de
  1 min ; de 15 s à 15 min. Durée proposée à l'ajout : 5 min pour un exercice de cardio, 30 s pour le reste.
- Boutons « + Ajouter à l'échauffement » et « + Ajouter un étirement » : ils ouvrent le choix d'exercice pour cette
  partie. Un même exercice une fois au plus par partie ; il peut être aussi dans l'autre partie ou parmi les exercices.
- Une partie vide ne montre que son titre, sa ligne d'explication et son bouton.

### Choisir un mouvement

- Titre « Ajouter à l'échauffement » ou « Ajouter un étirement » ; la recherche et la grille « Par muscle » restent,
  sur toute la bibliothèque. Ni exercices perso ni « Créer un exercice » ici.
- Sans recherche, en tête :
  - pour l'échauffement : « Cardio » (les 19, par ordre alphabétique), puis les suggestions ;
  - pour les étirements : les suggestions.
- Suggestions « Pour cette séance » : pour chaque groupe musculaire (dans l'ordre de la bibliothèque) que travaillent
  les exercices de la séance (muscles principaux des exercices de la bibliothèque, groupe des exercices perso), les
  étirements de ce groupe ; un étirement n'apparaît que sous le premier groupe qui le contient. Aucun groupe : pas de
  suggestions.
- « Déjà ajouté » se rapporte à la partie choisie. Après un ajout, retour à « Modifier la séance », comme aujourd'hui.

### Pendant la séance

- Au démarrage, la séance copie l'échauffement et les étirements du modèle (nom, durée, illustrations).
- **Échauffement** : tant qu'un mouvement d'échauffement n'est ni fait ni passé, la carte du mouvement remplace celle
  de l'exercice. Ligne de progression : « Échauffement · 2 sur 4 ». Carte : nom, illustrations (une ou deux côte à
  côte), « Voir la démonstration », grand compte à rebours « 0:30 », boutons « Démarrer » et « Passer ». Pendant le
  compte : « C'est fait » et « Passer ». À zéro : deux bips (comme la fin du repos, seulement si l'appli est ouverte à
  ce moment-là), le mouvement est fait, le suivant attend son « Démarrer » (*pas d'enchaînement automatique* : le temps
  de se mettre en place). L'écran reste allumé pendant le compte. Sous la carte, « Passer l'échauffement » passe tous
  les mouvements restants. La liste « Ensuite » montre tous les exercices à faire.
- **Étirements** : quand toutes les séries prévues sont faites, la carte du mouvement d'étirement s'affiche au-dessus
  de « Terminer la séance » (« Étirements · 1 sur 5 », « Passer les étirements »). Rouvrir un exercice la remet après.
- Le compte à rebours ne survit pas à un rechargement ni à « Voir la démonstration » : le mouvement reste à faire et
  on retouche « Démarrer » (*mon choix* : 30 s, pas d'enjeu). S'il finit pendant que l'appli est en arrière-plan (écran
  verrouillé, autre appli), au retour le mouvement est fait, sans bip rattrapé (comme le repos).
- Un mouvement passé ou fait ne se reprend pas (*mon choix* : il ne compte pour rien ; on peut toujours le faire sans
  l'appli).
- La carte des étirements n'apparaît que lorsqu'aucun exercice n'a de série à faire.
- « Terminer la séance » ne demande rien de plus pour des mouvements restants ; la séance est « terminée » (100 XP)
  dès que toutes les séries prévues sont faites, comme aujourd'hui.
- Écran de fin : sous le titre, « Échauffement : 4 sur 4 · Étirements : 3 sur 5 » (mouvements faits), pour les parties
  qui existent.

### Données

- `ProgramMove { exerciseId, name, seconds, images }` (images : chemins des illustrations, copiés au choix) ;
  `ProgramSession.warmUp?`, `ProgramSession.stretches?` : listes de `ProgramMove`.
- `WorkoutMove` = `ProgramMove` + `status?: 'fait' | 'passe'` + `at?` (heure) ; `Workout.warmUp?`,
  `Workout.stretches?`.
- `WorkoutExercise.warmUpSets?: WorkoutSet[]` : séries d'échauffement, à part de `sets`.
- Écritures dans une transaction qui vérifie la séance en cours, la place **et** l'identifiant (le mouvement ou
  l'heure de la série visée), comme « Plus tard » et le retrait d'un exercice — pas comme la validation d'une série,
  qui ne vérifie que la séance en cours et compte sur la garde de l'écran : après « Passer » ou « Retirer cet
  échauffement », l'élément suivant prend la place de celui touché, et un second toucher ne doit pas l'atteindre.
  L'écran garde en plus sa garde de 400 ms contre le double toucher.

## 5. Laissé au constructeur

- Le découpage des composants, les noms des fonctions, le style exact des cartes (dans le ton de la carte d'exercice).
- Les textes d'accessibilité des boutons (« Monter X dans l'échauffement », « Moins de temps : X »…).
- Les tests : unitaires pour le pré-remplissage, le pas des durées, les suggestions, le repos, les écritures ; un
  parcours de bout en bout à 320 px (échauffement de séance, série d'échauffement, séries, étirements, fin).
