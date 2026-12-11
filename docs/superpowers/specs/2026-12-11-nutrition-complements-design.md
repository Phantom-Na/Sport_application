# Onglet Nutrition : sous-onglets Repas et Compléments — conception

Date : 2026-12-11. Demandé par l'utilisateur, dans l'ordre :

- « L'onglet "Repas", nous allons désormais l'appeler Nutrition. Dans un premier temps, renomme donc l'onglet. Second
  temps, création de plusieurs sous onglets » — le renommage est fait (onglet et titre de page, commit 2bdd647, non
  publié) ;
- « Le premier sous onglet s'appelera Repas. Le deuxième Compléments alimentaires et sera en relation avec l'onglet repas
  vu que chaque fois qu'il sera inscrit quelque chose dedant il devra ce mettre à jour dans le cadre journal de bord. » ;
- « Repas dans un onglet avec la gestion des aliments et les repas enregistrés. Complément, a par mais qui soit en
  collaboration avec le sous onglet repas. […] je veux tous les voir apparaitre dans le journal quand je les prends, et
  oui un petit truc en mode je coche si je l'ai ai pris ou pas » ;
- au choix entre « ses calories comptent » et « rattaché à un repas » : « Choix 1 calories comptent » ;
- au choix de la façon de compter : « Choix 1 » (un carnet des prises à part).

Ensuite : relecture par un second assistant, puis attendre son top avant toute publication.

## 1. Intention

L'onglet Nutrition regroupe ce qui sert à composer ce qu'on mange : les repas enregistrés, les aliments perso, et
maintenant les compléments alimentaires. Chaque jour, le Journal de bord montre tous les compléments avec une case à
cocher. Cocher un complément relié à un aliment (une whey, par exemple) ajoute ses calories et ses macros à la journée :
pour une prise de masse, les protéines de la whey doivent compter.

C'était l'idée n° 3 de la table de travail (« suivre tes compléments : lesquels, quand, quelle dose »).

- **Objectifs :**
  - deux sous-onglets sous Nutrition : **Repas** (repas enregistrés et « Mes aliments ») et **Compléments** ;
  - une liste de compléments : nom, dose, et, si on veut que ses calories comptent, un aliment relié avec sa quantité ;
  - dans le Journal de bord, une carte « Compléments du jour » : une case par complément, cochée quand on l'a pris ;
  - un complément coché et relié à un aliment compte dans les anneaux, le « Reste », le surplus ou déficit et les
    7 derniers jours ;
  - les jours passés restent justes quand on modifie ou supprime un complément.
- **Non-objectifs :**
  - rappels ou notifications à l'heure de la prise (impossible pour une appli web sans serveur d'envoi) ;
  - suivi du stock ;
  - plusieurs prises du même complément dans la journée : on crée deux compléments, par exemple « Whey matin » et
    « Whey soir » ;
  - base de compléments ou conseils de dose ;
  - rattacher un complément à un repas ;
  - statistiques ou séries de jours sur les compléments.
- **Anti-objectifs :**
  - un jour passé qui change parce qu'on a modifié une dose ou supprimé un complément ;
  - un Journal encombré pour qui n'a aucun complément ;
  - des compléments qui apparaissent dans « Récents » ou dans les repas enregistrés ;
  - des coches perdues à la restauration d'une sauvegarde.

## 2. Contraintes

- Nouvelle version de la base (Dexie version 3, deux nouvelles tables) et nouveau format de sauvegarde
  (`SCHEMA_VERSION` 3). Une sauvegarde plus ancienne se restaure sans compléments. Une sauvegarde au format 3 est refusée
  par une appli pas à jour, avec le message existant.
- Tout marche hors ligne, à 320 px de large, boutons d'au moins 44 px, en français avec tutoiement.
- Les adresses déjà utilisées restent valables (redirection), comme pour les anciennes adresses du Journal.
- Le scan de code-barres (conception validée le 11 décembre, pas encore codée) vit dans la fenêtre « Ajouter un
  aliment » : il servira aussi à relier un complément à un aliment, sans travail en plus.

## 3. Approches

Sens de « en relation avec Repas » (choix de l'utilisateur) :

1. **Ses calories comptent** (retenue) : un complément peut être relié à un aliment ; coché, il compte dans la journée.
2. Rattaché à un repas : chaque complément apparaît dans la carte d'un repas. Écartée par l'utilisateur.

Façon de compter (choix de l'utilisateur) :

1. **Un carnet des prises à part** (retenue) : cocher enregistre une prise du jour, avec ses valeurs figées. Les totaux
   additionnent repas et prises. Les repas ne changent pas, la créatine sans calories entre dans le même carnet, et
   l'historique reste juste. Coût : trois calculs à adapter et la sauvegarde à étendre.
2. Un repas caché « Compléments » dans chaque journée : il faudrait le cacher partout, il polluerait « Récents », et la
   créatine demanderait un faux aliment. Écartée.
3. Recalculer à partir de la dose actuelle du complément : changer une dose fausserait tout l'historique. Écartée.

Lien entre un complément et son aliment (mon choix) :

1. **Valeurs de l'aliment copiées au moment où on le relie** (retenue), comme une ligne de repas : modifier ou supprimer
   l'aliment ensuite ne change pas le complément ; « Changer » le relie à nouveau. Simple, et la table Ciqual n'a pas à
   être chargée pour cocher.
2. Suivre l'aliment en direct : le complément changerait en silence quand on modifie l'aliment, et un aliment supprimé
   laisserait un complément cassé. Écartée.

## 4. Ce qui est décidé

### Adresses et sous-onglets

- `/nutrition` ouvre le sous-onglet Repas, `/nutrition/complements` le sous-onglet Compléments. L'onglet Nutrition de la
  barre du bas mène à `/nutrition` et reste allumé sur les deux.
- Anciennes adresses : `/repas` mène à `/nutrition`, `/reglages/aliments` mène à `/nutrition`.
- Sous le titre « Nutrition » (et sa roue des réglages), un sélecteur à deux boutons, en largeur pleine, de la forme des
  puces existantes : **Repas** | **Compléments**. L'actif est en couleur d'accent et porte `aria-current="page"`. Hauteur
  44 px au moins, tient à 320 px. « Compléments alimentaires » ne tiendrait pas à côté de « Repas » à 320 px : le
  sélecteur dit « Compléments », le titre de la section dit « Compléments alimentaires ».

```
NUTRITION                                  ⚙
[      Repas      ][   Compléments   ]
```

### Sous-onglet Repas

- D'abord une section « Repas enregistrés » : le contenu actuel de la page (phrase d'accueil, cartes, bouton « Nouveau
  repas enregistré »), inchangé.
- Puis une section « Mes aliments » : le contenu actuel de la page « Mes aliments » (liste, « Modifier », « Supprimer »,
  « Créer un aliment »), inchangé. Modifier ou créer un aliment ouvre le formulaire à la place de la page, comme
  aujourd'hui, et « Enregistrer » ou « Annuler » ramène au sous-onglet Repas.
- La ligne « Mes aliments » disparaît des Réglages.

### Sous-onglet Compléments

- Titre « Compléments alimentaires », puis la phrase : « Coche-les chaque jour dans le Journal de bord. Relie un
  complément à un aliment pour que ses calories comptent. »
- Une ligne par complément, dans l'ordre choisi : le nom, la dose à côté (« Créatine · 5 g »), et en dessous, en petit,
  s'il est relié : « Whey (Marque) 30 g · 117 kcal · 24 g prot. ». Toucher la ligne (avec un › à droite du texte) ouvre
  le formulaire. À droite : ↑ et ↓ pour changer l'ordre (même forme que dans « Modifier la séance »). Un bouton
  « Modifier » en plus ne laissait pas assez de place au nom à 320 px.
- Liste vide : « Aucun complément pour l'instant. Ajoute ceux que tu prends : créatine, whey, vitamines… »
- En bas, bouton principal « Ajouter un complément ».

```
COMPLÉMENTS ALIMENTAIRES
Créatine · 5 g                            ›  ↑ ↓
Whey · 1 shaker                           ›  ↑ ↓
  Whey (Marque) 30 g · 117 kcal · 24 g prot.
Oméga-3 · 2 gélules                       ›  ↑ ↓
[        Ajouter un complément        ]
```

### Formulaire d'un complément

- Titre « Nouveau complément » ou « Modifier le complément ».
- « Nom » (obligatoire, par exemple « Créatine »).
- « Dose » (facultatif, texte libre : « 5 g », « 2 gélules », « 1 shaker »). Elle n'est qu'affichée et ne compte pas.
- Bloc « Calories » :
  - pas relié : « Ne compte pas dans les calories. » et un bouton « Relier à un aliment » ;
  - relié : « Whey (Marque) · 30 g — 117 kcal · 24 g prot. » avec « Changer » et « Ne plus compter ».
- « Relier à un aliment » et « Changer » ouvrent la fenêtre « Ajouter un aliment » existante : recherche, favoris,
  récents, création d'aliment, et plus tard le scan. On choisit l'aliment puis la quantité. « Ajouter » relie l'aliment
  avec cette quantité et referme la fenêtre ; « Terminé » la referme sans rien changer. Choisir un aliment ici ne crée
  aucune ligne dans le Journal.
- Boutons « Enregistrer » (grisé tant que le nom est vide) et « Annuler ».
- En modification, en bas, « Supprimer ce complément » (bouton rouge), avec la confirmation « Supprimer « Créatine » ? Les
  jours où tu l'as coché ne changent pas. »
- Un nouveau complément se place en fin de liste.

### Carte « Compléments du jour » dans le Journal de bord

- Juste sous le résumé du jour (anneaux, Reste, Dépense), avant les repas : quelques lignes toujours visibles sans
  faire défiler. Mon choix ; les maquettes la montrent à cet endroit.
- En-tête : « Compléments du jour » et, à droite, le nombre de cases cochées sur le nombre de lignes (« 2 / 3 »).
- Une ligne par complément, dans l'ordre de la liste : une case à cocher (zone de toucher de 44 px au moins), le nom, la
  dose ; pour un complément relié, à droite, en petit, « +117 kcal · 24 g prot. ».
- Les lignes de la journée dont le complément a été supprimé depuis restent affichées, cochées, après les autres. Les
  décocher les fait disparaître.
- Même carte pour toutes les dates : aujourd'hui, un jour passé (pour cocher la créatine oubliée hier) ou futur.
- Carte absente si la liste est vide et qu'aucune prise n'est notée ce jour-là.
- Cocher enregistre la prise tout de suite ; décocher la supprime. Pas de confirmation.
- Les anneaux, « Reste » ou « Dépassé », et le surplus ou déficit du jour comptent les prises reliées. La mention
  « * certaines valeurs non renseignées sont comptées 0 » s'applique aussi à elles.
- Les cartes de repas ne changent pas. Une prise n'apparaît jamais dans « Récents », dans un repas, ni dans un repas
  enregistré.

```
COMPLÉMENTS DU JOUR                      2 / 3
☑ Créatine · 5 g
☑ Whey · 1 shaker          +117 kcal · 24 g prot.
☐ Oméga-3 · 2 gélules
```

### 7 derniers jours

- Les totaux de chaque jour comptent les prises reliées.
- Un jour compte comme « noté » s'il a au moins une ligne de repas ou une prise reliée à un aliment. Une créatine seule ne
  rend pas un jour « noté ».

### Données

- `Supplement { id; name; dose?: string; order: number; food?: { foodRef: FoodRef; foodName: string; grams: number;
  per100: Nutrients } }`. `food` est la copie de l'aliment au moment où on l'a relié.
- `SupplementIntake { id; date: 'AAAA-MM-JJ'; supplementId; name; dose?: string; food?: { foodName: string; grams:
  number; per100: Nutrients }; takenAt: number }`. C'est la copie du complément au moment de la coche.
- Une seule prise par complément et par jour. Cocher deux fois de suite, même vite, n'en crée pas deux.
- Les calculs des prises reprennent ceux des lignes de repas (`scaleNutrients`, `sumNutrients`). Une seule fonction
  donne le total d'un jour (repas plus prises) au Journal, à `dayTotals` et aux 7 derniers jours.
- Effets d'une modification :
  - modifier un complément ne change aucune prise déjà cochée, y compris celle du jour (la décocher puis la recocher
    reprend les nouvelles valeurs) ;
  - supprimer un complément garde ses prises ;
  - modifier ou supprimer l'aliment relié ne change ni le complément ni ses prises.
- Maquettes sur l'appli réelle montrées le 11 décembre, à 390 et 320 px : Nutrition › Repas, Nutrition › Compléments,
  formulaire d'un complément relié, Journal avec la carte « Compléments du jour ».
- Base : version 3 avec `supplements: 'id, order'` et `supplementIntakes: 'id, date, [date+supplementId]'`.
- Sauvegarde : les deux tables entrent dans la sauvegarde et la restauration.

### Textes exacts

Tous les textes sont donnés plus haut. Noms accessibles :
- cases : « Créatine pris » ;
- flèches : « Monter Créatine » et « Descendre Créatine » ;
- modifier : « Modifier Créatine » ;
- sélecteur : « Sous-onglets Nutrition ».

### Tests

- Unitaires :
  - total d'un jour avec repas et prises ;
  - une seule prise par jour et par complément ;
  - modifier ou supprimer un complément ne change pas les prises ;
  - jour « noté » ou non ;
  - ordre et déplacements ;
  - sauvegarde au format 3 aller-retour ;
  - restauration d'une sauvegarde au format 2 ;
  - passage de la base de la version 2 à la version 3 sans perte.
- Composants :
  - sous-onglets et anciennes adresses ;
  - « Mes aliments » dans le sous-onglet Repas, absent des Réglages ;
  - ajouter, modifier, réordonner, supprimer un complément ;
  - relier, changer, ne plus compter ;
  - cocher dans le Journal fait bouger les anneaux et le « Reste » ;
  - cocher un jour passé ;
  - ligne d'un complément supprimé ;
  - carte absente sans complément.
- De bout en bout, à 320 px :
  - le sélecteur, la liste des compléments et la carte du Journal tiennent en largeur ;
  - boutons et cases d'au moins 44 px.

### Petits choix réglés après relecture (mes choix)

- Une ligne cochée du Journal affiche le nom, la dose et les calories figés de la prise, pas ceux du complément actuel.
- Une prise a pour identifiant `date + supplementId` : un double toucher rapide ne crée pas deux prises.
- « Relier », « Changer » et « Ne plus compter » ne changent que le formulaire ; rien n'est enregistré avant
  « Enregistrer ».
- Le formulaire d'un complément s'ouvre à la place de la page, comme celui de « Mes aliments », sans nouvelle adresse.
- La roue des réglages ramène au sous-onglet qu'on a quitté (`/nutrition` et ce qui suit comptent comme écrans
  principaux).

## 5. Laissé au constructeur

- Le découpage des fichiers (un dossier `src/supplements/` par exemple), le composant de sélecteur, les styles exacts
  dans l'esprit des maquettes.
- La façon d'adapter la fenêtre « Ajouter un aliment » pour qu'elle se referme après un choix quand elle sert à relier
  un complément.
- Garder ou non la position de défilement en revenant du formulaire d'un aliment.
- La page « Mes aliments » actuelle peut devenir un composant réutilisé dans le sous-onglet Repas.
