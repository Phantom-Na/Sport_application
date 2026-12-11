# Créer ses propres exercices — conception

Date : 2026-12-11. Choisi dans la table de travail (« Ce qui manque, regroupé ») : c'est la demande faisable la plus
fréquente dans les avis des applis de musculation (environ 150 demandes : « plus d'exercices et de machines, et pouvoir
créer les siens »). L'utilisateur : « Commençons, c'est toi qui pilote ». Les choix ci-dessous sont donc les miens, à
valider par l'utilisateur avant tout code. Ensuite : relecture par un second assistant, puis attendre son top avant
toute publication.

## 1. Intention

Quand une machine de la salle ou un exercice manque parmi les 708 de la bibliothèque, on le crée en quelques secondes,
avec ses réglages (« siège cran 4 »), et il se comporte ensuite comme les autres : dans Mon programme, la séance, la
Progression, les records et les échelons.

- **Objectifs :**
  - créer, modifier et supprimer un exercice à soi : nom, groupe musculaire, saisie par défaut, notes ;
  - le retrouver en tête dans « Choisir un exercice » (recherche et groupes) et dans l'onglet Exercices ;
  - le créer directement depuis « Choisir un exercice » quand la recherche ne trouve rien, et l'ajouter aussitôt à la
    séance ;
  - voir ses notes pendant la séance, sous le nom de l'exercice ;
  - l'emporter dans la sauvegarde.
- **Non-objectifs :**
  - photo de la machine (stockage et taille de la sauvegarde) : plus tard si besoin ;
  - illustrations, étapes d'exécution ou carte des muscles pour un exercice perso ;
  - modifier ou masquer un des 708 exercices de la bibliothèque ;
  - partager ses exercices ;
  - muscles secondaires.
- **Anti-objectifs :**
  - une séance passée ou une courbe de progression qui change parce qu'on a modifié ou supprimé un exercice perso ;
  - deux exercices perso du même nom, ou un exercice recréé qui repart de zéro (deux courbes de progression pour la
    même machine) ;
  - une séance de Mon programme perdue à cause d'une suppression ;
  - des exercices perso noyés au milieu des 708 (même reproche que pour les aliments perso, relevé dans la table de
    travail).

## 2. Contraintes

- Tout marche hors ligne, à 320 px de large, boutons d'au moins 44 px, en français avec tutoiement.
- Nouvelle version de la base (Dexie version 4, une nouvelle table) et nouveau format de sauvegarde (`SCHEMA_VERSION` 4).
  Une sauvegarde plus ancienne se restaure sans exercices perso. Une sauvegarde au format 4 est refusée par une appli
  pas à jour, avec le message existant.
- La bibliothèque des 708 exercices reste un fichier fixe, chargé à part (`exercises.json`) ; les exercices perso
  viennent de la base locale.
- Garde du double toucher (`useInFlight`) sur les boutons qui écrivent, comme ailleurs.

## 3. Approches

1. **Une table « exercices perso » à part** (retenue) : chaque exercice perso a un identifiant `perso:<uuid>` ; les
   listes (« Choisir un exercice », onglet Exercices) l'ajoutent en tête à l'affichage. Mon programme et les séances ne
   changent pas : ils copient déjà l'identifiant, le nom et la saisie de chaque exercice, et la Progression, les records
   et les échelons travaillent sur ces copies.
2. Un exercice « libre » tapé dans une séance : plus rapide à coder, mais rien n'est réutilisable (le même exercice dans
   deux séances donnerait deux courbes), ni notes ni liste. Écartée.
3. Mélanger les exercices perso au fichier des 708 : ce fichier est fixe, sous licence RepDB, et chaque exercice y attend
   des illustrations. Écartée.

## 4. Ce qui est décidé

### Données

- Nouvelle table `customExercises` (clé `id`) :
  `{ id: 'perso:<uuid>', name: string, group?: string, mode: LogMode, notes?: string }`.
  - `group` : l'identifiant d'un des 17 groupes de `GROUPS` (« pectoraux », « dos »…), absent pour « Aucun groupe ».
  - `mode` : saisie proposée quand on l'ajoute à une séance (`'poids' | 'reps' | 'duree'`), comme `defaultMode` pour
    la bibliothèque. Changer la saisie d'un exercice perso ne change pas les séances où il est déjà : chaque exercice de
    séance garde sa saisie, modifiable dans « Modifier la séance ».
  - `notes` : texte libre, 300 caractères au plus.
- Nom : 1 à 60 caractères, espaces de début et de fin retirés. Deux exercices perso ne peuvent pas porter le même nom
  (comparaison sans accents ni majuscules, comme la recherche). Le même nom qu'un exercice de la bibliothèque est permis.
- Recréer un exercice supprimé (mon choix) : à la création, si une séance passée contient un exercice `perso:…` qui
  n'existe plus et qui porte ce nom (même comparaison), le nouvel exercice reprend cet identifiant. Son historique, sa
  courbe et ses records continuent au lieu de repartir de zéro. S'il y en a plusieurs, le plus récemment fait.
- Sauvegarde : la table entre dans `DATA_TABLES` et dans la sauvegarde.

### Formulaire d'un exercice perso

```
‹ Retour
NOUVEL EXERCICE
Nom
[ Presse à cuisses Technogym          ]
Groupe musculaire
[ Quadriceps                        ▾ ]
Saisie
[ Poids × rép.                      ▾ ]
Notes (facultatif)
[ Siège cran 4, dossier 2             ]
[             Enregistrer              ]
[               Annuler                ]
```

- Titre « Nouvel exercice » ou « Modifier l'exercice ».
- « Nom » : obligatoire. Nom déjà pris par un autre exercice perso : sous le champ, « Tu as déjà un exercice « X ». »,
  et « Enregistrer » reste grisé.
- « Groupe musculaire » : menu déroulant natif (la roue de l'iPhone), « Aucun groupe » puis les 17 groupes dans l'ordre
  de `GROUPS`. Par défaut : « Aucun groupe ».
- « Saisie » : menu déroulant natif avec les noms de `MODE_NAMES` (« Poids × rép. », « Répétitions », « Durée »), comme
  dans « Modifier la séance ». Par défaut : « Poids × rép. ».
- « Notes (facultatif) » : zone de texte, exemple en grisé « Réglages, consignes… ».
- « Enregistrer » (grisé tant que le nom est vide ou déjà pris) et « Annuler ».
- En modification, en bas, « Supprimer cet exercice » (bouton rouge), avec une confirmation (plus bas).
- Adresse : `/programme/exercices/perso` ; `?id=<id>` pour modifier ; `?seance=<id>` quand on vient de « Choisir un
  exercice » (voir plus bas) ; `?nom=<texte>` préremplit le nom.

### Onglet Exercices (bibliothèque)

```
EXERCICES
MES EXERCICES
Presse à cuisses Technogym     Quadriceps ›
Rameur Concept2                     Durée ›
[          Créer un exercice           ]
PAR MUSCLE
[ Pectoraux  52 ] [ Dos  61 ] …
```

- Au-dessus de « Par muscle », une section « Mes exercices » : une ligne par exercice perso, par ordre alphabétique,
  avec à droite en petit son groupe (ou sa saisie s'il n'a pas de groupe) et un ›. Toucher la ligne ouvre le formulaire
  en modification.
- Sous la liste, bouton « Créer un exercice ». Sans exercice perso, la section dit seulement : « Il te manque un exercice
  ou une machine ? Crée-le : tu le retrouveras dans « Choisir un exercice ». » et le bouton.
- Dans la liste d'un groupe, les exercices perso de ce groupe viennent en tête, avec « À toi » à droite, et ouvrent le
  formulaire. Le nombre sur la tuile du groupe les compte.
- « Retour » et « Enregistrer » ou « Annuler » ramènent à la page d'où l'on vient (accueil de l'onglet ou groupe).

### « Choisir un exercice » (Mon programme)

- Accueil (sans recherche) : s'il y a des exercices perso, une carte « Mes exercices » au-dessus de « Par muscle », une
  ligne par exercice avec « Ajouter » (ou « Déjà ajouté »), comme les autres. Sous la carte (ou à sa place s'il n'y en a
  pas), un bouton secondaire « Créer un exercice ».
- Recherche : les exercices perso qui correspondent passent en tête, avant ceux de la bibliothèque, avec « À toi » à la
  place de la catégorie. Sans résultat : « Aucun exercice ne correspond. » puis le bouton « Créer « <recherche> » ».
  Avec des résultats : sous la liste, « Pas dans la liste ? » et le même bouton.
- Dans un groupe : les exercices perso du groupe dans une carte « Mes exercices » en tête.
- « Créer… » ouvre le formulaire avec `?seance=<id>` (et le nom tapé). « Enregistrer » crée l'exercice, l'ajoute à la
  séance (même règle que « Ajouter » : trois séries, la saisie de l'exercice, 90 s de repos) et ramène à « Modifier la
  séance ». « Annuler » ou « Retour » ramène à « Choisir un exercice ».

### Pendant la séance

- Pour un exercice perso, le lien « Voir la démonstration » est remplacé par ses notes, en petit sous le nom (rien s'il
  n'en a pas). Les notes viennent de l'exercice perso tel qu'il est maintenant : les modifier se voit à la séance
  suivante, et même dans la séance en cours.
- Tout le reste (séries, minuteur de repos, « La dernière fois », records) marche déjà, sur l'identifiant `perso:…`.

### Modifier un exercice perso

- Le nouveau nom remplace aussi la copie du nom dans les séances de Mon programme (dans la même écriture). Les séances
  passées et la séance en cours gardent l'ancien nom. La Progression (liste et page d'un exercice) montre le nom actuel
  d'un exercice perso qui existe encore, et sinon le nom de la dernière séance faite, comme aujourd'hui.
- Le nouveau groupe et les nouvelles notes valent tout de suite partout. La nouvelle saisie ne vaut que pour les
  prochains ajouts (voir Données).

### Supprimer un exercice perso

- Confirmation : « Supprimer « Presse à cuisses Technogym » ? Il sera retiré de Mon programme. Tes séances passées et ta
  progression ne changent pas. » Si l'exercice n'est dans aucune séance du programme, la deuxième phrase disparaît.
- S'il est le seul exercice d'une séance du programme, la confirmation ajoute : « « Jambes » n'aura plus aucun
  exercice. » La séance reste, vide, comme après avoir retiré son dernier exercice avec ✕ dans « Modifier la séance » :
  Mon programme la montre avec « Aucun exercice » et le cycle la saute.
- La séance en cours, s'il y en a une, n'est pas touchée (copie figée) ; ses notes n'apparaissent plus.
- Les séances passées gardent leurs séries : la Progression et les records restent justes.

## 5. Laissé au constructeur

- Découpage en fichiers et en tâches ; noms des fonctions du dépôt des exercices perso.
- Où charger les exercices perso dans les pages chargées à part (bibliothèque, « Choisir un exercice ») et dans la
  séance.
- Le détail des styles, en réutilisant les classes existantes (listes, cartes, menus déroulants de « Modifier la
  séance »).
- Les tests : au moins un test de bout en bout à 320 px qui crée un exercice depuis « Choisir un exercice », fait une
  série dessus et le retrouve dans la Progression ; la sauvegarde aller-retour ; la suppression qui vide une séance ;
  le doublon de nom ; la recréation d'un exercice supprimé qui retrouve son historique.
