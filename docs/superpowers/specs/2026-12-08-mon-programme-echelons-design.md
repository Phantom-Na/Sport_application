# Mon programme et échelons : conception

Ce document a été rédigé avec l'utilisateur le 2026-12-08. Il a validé les maquettes et les propositions (« Valide-moi tout ça ! »).
Les choix de l'utilisateur sont notés comme siens. Les choix de Claude sont marqués **[Claude]**.

## 1. Intention

Rendre le sport amusant et aider l'utilisateur à rester régulier pendant sa prise de masse :
- il suit son programme séance par séance ;
- il note ce qu'il soulève ;
- il gagne de l'expérience qui le fait monter d'échelon.

C'est l'étape 3 du projet (programme sportif), avec la ludification demandée par l'utilisateur.

Le critère de réussite du projet, dans les mots de l'utilisateur : dans trois mois, l'appli lui a permis de suivre ses calories, son programme et ses repas, et de rester régulier pour atteindre sa prise de masse.

## 2. Ce qu'a décidé l'utilisateur

- **Écran d'accueil de l'onglet Programme** : deux cartes, « Mon programme » et « Exercices ». C'est déjà publié.
- **Une séance** est une suite d'exercices, chacun avec un nombre de séries. Son exemple : « Pecs / Triceps », avec 3 exercices pectoraux puis 3 exercices triceps, 3 séries chacun.
- **Saisie à chaque série** : le poids et les répétitions, pré-remplis avec la dernière fois (option 2).
- **Organisation en cycle** : l'appli propose la séance suivante de sa liste, quel que soit le jour. Il n'y a pas de jours fixes.
- **Objectif** : au minimum 3 séances par semaine.
- **Expérience** : il en gagne chaque fois qu'une séance est terminée en suivant le programme.
- **Échelons** : 12 échelons sur le thème des planètes, du plus petit au plus grand. L'univers grec a été refusé ; il a choisi les planètes parmi cinq autres idées.
- **Maquettes validées** : Mon programme, séance en cours, séance terminée, nouvel échelon, parcours, modifier une séance.

## 3. Objectifs, non-objectifs, anti-objectifs

**Objectifs**
- Créer et modifier son programme : des séances nommées, en cycle ordonné. Chaque séance contient des exercices pris dans la bibliothèque, avec un nombre de séries.
- Faire une séance :
  - noter chaque série, pré-remplie ;
  - voir la dernière fois et son record ;
  - reprendre une séance interrompue.
- Gagner de l'expérience et monter dans les 12 échelons.
- Voir sa semaine, sa prochaine séance et son parcours.
- Que tout soit compris dans la sauvegarde et la restauration existantes.

**Non-objectifs** (pas dans cette version)
- Minuteur de repos entre les séries.
- Courbes de progression par exercice, et historique détaillé des séances passées. Seule la « dernière fois » est affichée.
- Modifier une séance déjà terminée.
- Programmes préchargés ou multiples. Il n'y a qu'un seul programme, celui de l'utilisateur.
- Échelons ou expérience pour la nutrition et les pesées.

**Anti-objectifs** (échec même si ça marche)
- Récompenser ce qui ne fait pas progresser : des records faciles à « farmer », des points pour une séance bâclée.
- Décourager :
  - perdre de l'expérience ou redescendre d'échelon ;
  - une semaine ratée qui efface quelque chose ;
  - un message culpabilisant.
- Une saisie lente entre deux séries. Le cas courant, « même chose que la dernière fois », doit se faire en un toucher.
- Perdre une séance en cours parce que l'iPhone a fermé l'appli.
- Des données personnelles dans le dépôt public.

## 4. Contraintes (reprises du projet)

- **Appli** : PWA iPhone, hors ligne après la première visite, aucune requête réseau à l'exécution.
- **Stockage** : local (IndexedDB via Dexie). Les données ne quittent l'iPhone que par la sauvegarde manuelle.
- **Code** : TypeScript et React 19, avec des tests (Vitest, et Playwright pour les parcours clés).
- **Textes** : en français, avec le tutoiement.
- **Thème** : « Salle noire » avec le vert `--accent`. Le style des maquettes est validé : cartes sombres, contour vert pour ce qui est mis en avant, boutons pleins verts.
- **Publication** :
  - jamais de publication sur `main` sans la validation explicite de l'utilisateur ;
  - toujours une relecture par un second assistant avant de la demander.

## 5. Approches envisagées

**Où vit l'expérience**
- **Calculée à partir de l'historique des séances (retenue)** **[Claude]** :
  - une seule source de vérité ;
  - toujours cohérente après une restauration de sauvegarde ;
  - rien de plus à sauvegarder ;
  - les règles peuvent être ajustées plus tard sans migration.

  Le coût est un recalcul à l'ouverture : il est négligeable, à peu près 150 séances par an.
- **Compteur stocké et incrémenté** : écarté. Il risque de diverger de l'historique, et il faut le migrer si une règle change.

**Où vit le code**
- **Module « Mon programme » chargé à part, léger, distinct de la bibliothèque (retenue)** **[Claude]**. Les séances gardent une copie du nom des exercices. L'usage quotidien ne dépend donc pas du gros fichier des 708 exercices (environ 810 Ko), qui ne se charge que pour choisir un exercice ou voir une démonstration.
- **Tout dans le module de la bibliothèque** : écarté. Une panne de chargement de ce fichier bloquerait les séances, ce que le relecteur de l'accueil avait déjà signalé.

**Comment on choisit un exercice**
- **Recherche par nom et parcours par muscle, sur un écran de choix dédié (retenue)** **[Claude]**. Avec 708 exercices, la recherche est le chemin rapide, et le parcours par muscle reste pour flâner.
- **Réutiliser la bibliothèque telle quelle avec un bouton « Ajouter »** : écarté. On ne peut pas y chercher, et il faut 3 écrans par exercice.

## 6. Conception

### 6.1 Écrans et adresses

Tout vit sous l'onglet Programme, qui reste allumé.

| Écran | Adresse | Contenu |
|---|---|---|
| Accueil Programme (existant) | `#/programme` | La carte « Mon programme » perd « Bientôt ». Elle affiche l'échelon actuel (planète + nom) et « 2 / 3 séances cette semaine ». **[Claude]** |
| Mon programme | `#/programme/mon-programme` | La maquette 1 : carte d'échelon (→ parcours), « Cette semaine » (pastilles + « 2 / 3 »), « Prochaine séance » avec « Commencer », la liste du cycle (prochaine, et « Faite lundi » pour une séance faite dans les 7 derniers jours), et « Modifier le programme ». |
| Programme vide | même adresse | Au premier usage : un court texte et « Crée ta première séance ». La carte d'échelon montre Cérès à 0 XP. **[Claude]** |
| Modifier le programme | `#/programme/mon-programme/modifier` | La liste des séances du cycle, dans l'ordre (réordonner, renommer, supprimer, « + Nouvelle séance ») ; toucher une séance ouvre sa modification. |
| Modifier une séance | `…/modifier?seance=<id>` | La maquette 6 : nom, exercices réordonnables, nombre de séries (− / +, de 1 à 10), mode de saisie, suppression d'un exercice, « + Ajouter un exercice ». |
| Choisir un exercice | `…/choisir?seance=<id>` | Un champ de recherche (nom, sans accents ni majuscules), sinon le parcours par muscle puis famille puis variante, puis « Ajouter ». Ce choix ajoute l'exercice avec 3 séries. **[Claude]** |
| Séance en cours | `#/programme/seance` | La maquette 2. |
| Séance terminée | même écran, après « Terminer » | La maquette 3. |
| Nouvel échelon | par-dessus « Séance terminée » | La maquette 4, quand l'échelon a augmenté. |
| Parcours | `#/programme/mon-programme/parcours` | La maquette 5. |

### 6.2 Programme et cycle

- **Le programme** est une liste ordonnée de séances-modèles. Une séance-modèle a :
  - un nom ;
  - une liste ordonnée d'exercices, chacun avec `exerciseId` (bibliothèque), la copie du nom, le nombre de séries prévues et le mode de saisie.
- **Prochaine séance** : celle qui suit, dans l'ordre du cycle, le modèle de la dernière séance finie, qu'elle soit terminée ou incomplète. S'il n'y a rien, ou si ce modèle a été supprimé, c'est la première. **[Claude]**
- **Liste du cycle** : une séance finie dans les 7 derniers jours affiche « Faite lundi ». Si elle est incomplète, elle affiche « Faite lundi (incomplète) ». **[Claude]**
- **Une séance-modèle contient au moins un exercice.** On ne peut pas en enregistrer une vide.
- **Faire une autre séance** : depuis la liste du cycle, toucher une séance permet de la « Commencer » à la place de la prochaine. Le cycle reprend ensuite après celle qu'on vient de faire. **[Claude]**
- **Modifier le programme ne change jamais l'historique.** Une séance faite garde ses propres copies (nom de la séance, exercices, séries).

### 6.3 Saisie pendant la séance

**Modes de saisie** d'un exercice **[Claude]** (la catégorie RepDB ne suffit pas à les deviner : gainage, tractions et dips sont tous en « strength ») :
- **poids × répétitions** : par défaut. Les boutons − / + changent le poids de 2,5 kg. Une valeur tapée peut être n'importe quel poids de 0 à 500 kg, avec au plus 2 décimales (haltères de 22 kg, disques de 1,25 kg). 0 kg est accepté (barre à vide, poids du corps).
- **répétitions** : poids du corps, sans champ de poids.
- **durée** : en secondes, par pas de 5 s.

Le mode par défaut à l'ajout est « durée » pour les catégories étirement et cardio, et « poids × répétitions » sinon. Il se change dans « Modifier une séance ».

**Pré-remplissage d'une série** **[Claude]** :
- la série 1 reprend la série 1 de la dernière fois où cet exercice a été fait ;
- les séries suivantes reprennent la série qu'on vient de valider ;
- un exercice jamais fait démarre à 20 kg × 10 (ou 10 répétitions, ou 30 s).

**Saisie et validation :**
- On règle avec − / + (cibles d'au moins 44 px). Toucher le nombre permet de le taper, avec la virgule acceptée (`parseDecimal` existant).
- « Valider la série N » enregistre aussitôt la série dans la base (voir 6.7).
- Une série validée peut être corrigée en la touchant, tant que la séance n'est pas terminée.

**Ajuster la séance en cours** **[Claude]** :
- ajouter une série en plus ;
- « Plus tard » : l'exercice passe en fin de séance, par exemple quand la machine est prise.

Ces changements ne touchent pas le modèle. On ne peut pas retirer un exercice de la séance du jour : s'il ne peut pas être fait, on termine la séance plus tôt, et elle est alors incomplète (voir 6.4).

**Informations affichées :**
- « La dernière fois : 60 kg × 10 · 10 · 9 » et le record de l'exercice.
- Un lien vers la démonstration de l'exercice (fiche de la bibliothèque).

**Quitter et terminer :**
- « ‹ Quitter » garde la séance en cours. Mon programme propose alors « Reprendre la séance ».
- « Terminer la séance » est toujours possible.
- « Abandonner » supprime une séance en cours, après confirmation.

### 6.4 Séance terminée, séance incomplète

- **Séance terminée** : chaque exercice prévu a au moins son nombre de séries prévu de validées.
  - Elle rapporte +100 XP.
  - Elle compte pour l'objectif de la semaine.
  - **Une seule séance comptée par jour** **[Claude]**. Une deuxième séance terminée le même jour est enregistrée, et ses records comptent, mais elle ne rapporte pas les +100 et ne compte pas une deuxième fois pour la semaine. Cela évite de gagner des points avec des séances bâclées enchaînées. L'écran de fin le dit simplement.
- **Séance incomplète** (terminée avant la fin) **[Claude]** :
  - elle est enregistrée ;
  - ses records comptent ;
  - elle ne rapporte pas les +100 et ne compte pas pour l'objectif de la semaine ;
  - l'écran de fin le dit sans reproche : « Séance enregistrée — termine toutes les séries pour gagner les 100 XP ».

### 6.5 Records

**Définition** **[Claude]** : chaque exercice a une seule **meilleure série**. Une série est un record si elle bat cette meilleure série. Le record ne peut donc que monter : une série plus légère avec plus de répétitions n'est jamais un record.
- **En poids × répétitions** : la meilleure série est la plus lourde ; à poids égal, c'est celle qui a le plus de répétitions. Une série est un record si son poids est plus lourd que celui de la meilleure série, ou si, au même poids, elle a plus de répétitions. C'est « plus lourd, ou plus de répétitions à ton poids record ».
- **En répétitions seules** : la meilleure série est celle qui a le plus de répétitions.
- **En durée** : la meilleure série est la plus longue.
- **Le record affiché** (« record 62,5 kg × 10 ») est la meilleure série actuelle.

**Règles anti-abus :**
- La toute première fois qu'on fait un exercice, il n'y a pas de record : c'est la référence.
- Au plus un record compté par exercice et par séance, soit +10 XP au maximum par exercice.
- Toutes les séries précédentes comptent, y compris celles des séances incomplètes.

### 6.6 Expérience et échelons

**Gains d'expérience** (calculés à partir de l'historique, jamais perdus) :
- +100 par séance terminée.
- +10 par record, avec au plus un par exercice et par séance.
- +100 par semaine (du lundi au dimanche, heure de l'iPhone) où l'objectif est atteint. Le bonus est compté au moment où la séance qui atteint l'objectif est terminée, une seule fois par semaine.

**Objectif de la semaine** : 3 séances par défaut, réglable de 1 à 7 dans Mon programme. **[Claude]** Changer l'objectif ne recalcule pas les semaines passées : chaque semaine garde l'objectif en vigueur à sa fin. On stocke donc l'objectif de la semaine dans la séance qui l'atteint.

**Échelons, du plus petit au plus grand** (seuils en XP cumulés) :

| # | Échelon | Seuil |
|---|---|---|
| 1 | Cérès | 0 |
| 2 | Pluton | 400 |
| 3 | Lune | 1 000 |
| 4 | Mercure | 1 800 |
| 5 | Mars | 2 800 |
| 6 | Vénus | 4 000 |
| 7 | Terre | 5 500 |
| 8 | Neptune | 7 500 |
| 9 | Uranus | 10 000 |
| 10 | Saturne | 13 000 |
| 11 | Jupiter | 17 000 |
| 12 | Soleil | 22 000 |

- **Rythme** : à 3 séances par semaine avec quelques records (environ 450 XP par semaine), Pluton arrive en une semaine, la Terre en 3 mois environ, et le Soleil en un peu moins d'un an.
- **Au Soleil**, l'expérience continue de monter, la barre reste pleine, et le texte devient « Échelon maximal atteint ». **[Claude]**
- **Date d'atteinte d'un échelon**, montrée dans le parcours : la date de la séance qui a fait franchir le seuil.
- **Nouvel échelon** : l'écran de la maquette 4 s'affiche après « Séance terminée » quand l'échelon calculé après la séance dépasse celui d'avant. Si deux échelons sont franchis d'un coup, c'est le plus haut qui s'affiche.
- **Planètes** : dessins SVG faits main (pas d'images externes), comme dans les maquettes. Tailles croissantes, sans échelle réelle.

### 6.7 Données (migration Dexie, version 2)

- **`programSessions`** : `id`, `name`, `order`, `exercises: { exerciseId, name, sets, mode }[]`.
- **`workouts`** :
  - `id`, `templateId`, `name` ;
  - `startedAt`, `endedAt?`, `status: 'en-cours' | 'terminee' | 'incomplete'` ;
  - `weeklyGoal` ;
  - `exercises: { exerciseId, name, mode, plannedSets, sets: { weight?, reps?, seconds?, at }[] }[]`.
  - Il y a au plus une séance `en-cours`. Chaque série validée est écrite tout de suite, pour survivre à une fermeture de l'appli par iOS.
- **`meta`** : la clé `weeklyGoal` (3 par défaut).
- **Sauvegarde** :
  - ajouter `programSessions` et `workouts` à `DATA_TABLES` ;
  - passer `SCHEMA_VERSION` de la sauvegarde à 2 ;
  - une sauvegarde de version 1 se restaure avec un programme vide ;
  - l'objectif de la semaine est sauvegardé lui aussi (dans `meta` ou dans une table de réglages ; au choix du constructeur, mais il doit faire partie de la sauvegarde).

### 6.8 Maquettes

Les six maquettes validées sont dans `docs/superpowers/specs/2026-12-08-mon-programme-maquettes/` (`1-mon-programme.png` … `6-modifier.png`).
- Le programme qu'elles montrent est inventé : il ne s'agit pas des données de l'utilisateur.
- Leurs chiffres sont des exemples.
- En cas d'écart, ce document l'emporte. Par exemple, la maquette 6 renvoie à la bibliothèque, alors que le document prévoit un écran de choix avec recherche, le mode de saisie et la suppression d'un exercice.

## 7. Laissé au constructeur

- Le découpage exact des composants et des fichiers, à condition de respecter le chargement à part décrit en 5.
- La façon de réordonner : glisser la poignée ≡ ou boutons monter/descendre. Une solution accessible et utilisable au doigt sur iPhone est exigée.
- Les animations : l'écran « Nouvel échelon » peut s'animer légèrement, en respectant `prefers-reduced-motion`.
- Le détail visuel au-delà des maquettes validées.
