# Application de suivi sport et nutrition — Document de conception

- **Date** : 2026-12-03
- **Statut** : validé par l'utilisateur le 2026-12-03, avec une correction : repas séparés, plusieurs fois par jour (§7.3)
- **Modifié le 11 décembre** : scan de code-barres, une seule requête réseau permise (Open Food Facts) — voir `2026-12-11-scan-code-barres-design.md`
- **Dépôt** : `Phantom-Na/Sport_application` (public). Le dépôt privé `Phantom-Na/Sport` n'est **pas** utilisé.

Légende : **[Utilisateur]** = décidé par l'utilisateur. **[Claude]** = choix de Claude, que l'utilisateur peut corriger.

---

## 1. Intention

L'utilisateur prépare une **prise de masse**. Il veut une application personnelle sur son iPhone pour :

- suivre ses **calories** (mangées et dépensées) ;
- suivre ses **repas, jour par jour** ;
- suivre son **programme sportif, séance par séance**, et pouvoir le modifier ;
- suivre sa **régularité**, pour mener sa prise de masse correctement.

Critère de réussite, dans ses mots : dans trois mois, l'app lui a permis de suivre ses calories, son programme et ses repas, et de rester régulier pour atteindre sa prise de masse.

## 2. Objectifs, non-objectifs, anti-objectifs

### Objectifs
- Saisie des repas rapide, avec calories, protéines, glucides et lipides. **[Utilisateur]** pour les calories ; **[Claude]** pour les macros (les protéines comptent pour une prise de masse).
- Comparaison entre ce qui est mangé et une **cible journalière**. **[Claude]**
- Saisie de la **dépense du jour** lue dans Whoop. **[Utilisateur]** veut une connexion à Apple Santé ou Whoop ; la version 1 passe par une saisie manuelle (voir §4).
- **Suivi du poids** et de sa courbe. **[Claude]** : c'est le repère le plus fiable pour piloter une prise de masse.
- Fonctionne **sur iPhone, sans internet, sans App Store**. **[Utilisateur]**
- **Gratuit** : pas de compte développeur Apple, pas d'hébergement payant. **[Utilisateur]**

### Non-objectifs (hors périmètre)
- Pas de compte utilisateur, pas de serveur, pas de synchronisation entre appareils.
- Pas de scan de code-barres ni de base d'aliments en ligne : ils demandent internet.
- Pas d'app iPhone native ni de lecture automatique d'Apple Santé (HealthKit) pour l'instant.
- Pas de connexion directe à l'API Whoop : elle demande internet et un serveur.
- Un seul utilisateur.
- Pas de recettes composées (plat fait d'ingrédients) ni de micronutriments en version 1. **[Claude]** Les repas enregistrés (§7.4) couvrent l'essentiel.
- Android n'est pas visé. L'app y fonctionnera probablement, mais elle n'y sera pas testée.

### Anti-objectifs (échec même si « ça marche »)
- **La saisie est si pénible que l'utilisateur arrête de noter.** C'est le risque n°1 pour la régularité. Repères **[Claude]** : une journée type se note en 2 minutes maximum ; un repas enregistré s'ajoute en 3 touchers maximum.
- **L'utilisateur perd ses données** (téléphone perdu ou changé) faute de sauvegarde.
- L'app a besoin du réseau à la salle ou à table.
- Des **données personnelles se retrouvent dans le dépôt public** (poids, repas, programme).
- La cible calorique change toute seule sans que l'utilisateur comprenne pourquoi.

## 3. Contraintes

- **Appareil** : iPhone. L'app est installée depuis Safari via « Partager → Sur l'écran d'accueil ».
- **Hors ligne** : après la première ouverture, tout fonctionne en mode avion, y compris la recherche d'aliments. Internet n'est nécessaire que pour installer l'app et recevoir les mises à jour.
- **Données** : stockées uniquement sur le téléphone (IndexedDB). Aucune requête réseau à l'exécution : pas de statistiques d'usage, pas de polices ni de scripts chargés depuis un CDN.
- **Hébergement** : GitHub Pages, gratuit parce que le dépôt est public. Adresse attendue : `https://phantom-na.github.io/Sport_application/`. Le chemin respecte la casse ; le constructeur vérifie le nom exact du dépôt.
- **Dépôt public** : aucun fichier contenant des données personnelles de l'utilisateur.
- **Branches** : le travail se fait sur une branche dédiée. Rien n'est fusionné sur `main` sans l'accord de l'utilisateur, et la publication sur Pages part de `main`.
- **Langue** : interface en français uniquement.
- **Données CIQUAL** : licence ouverte Etalab, qui impose de citer la source (« Anses. Table de composition nutritionnelle des aliments Ciqual », avec l'année de la version).
- **Réseau de l'environnement cloud de Claude** : au 2026-12-03, `ciqual.anses.fr` et `www.data.gouv.fr` y sont refusés. Aucun paquet npm ne fournit CIQUAL.
  - **Démarche retenue** **[Claude]** : à l'étape de la conversion CIQUAL, Claude demande l'autorisation des hôtes exacts nécessaires, et l'utilisateur approuve. Les liens de data.gouv.fr renvoient souvent vers un autre hôte, comme `static.data.gouv.fr` : il faut les identifier à ce moment-là.
  - **Si l'utilisateur refuse** : il fournit le fichier source lui-même.
  - Le format (XML ou XLSX) et l'année à citer suivent la version effectivement récupérée.
  - En attendant, la recherche se développe et se teste sur un petit échantillon fictif, mais l'étape 2 ne peut pas être livrée sans la vraie table.

## 4. Approches envisagées

### 4.1 Plateforme

| Option | Pour | Contre |
|---|---|---|
| **A. App web installable (PWA)** | Hors ligne, sans store, gratuite, mises à jour simples | Ne peut pas lire Apple Santé |
| B. App iPhone native avec HealthKit, installée sans store | Lit automatiquement la dépense dans Apple Santé (Whoop y écrit) | Un Mac (ou un service de compilation en ligne) et un compte développeur à 99 €/an. Avec un compte gratuit, l'app expire tous les 7 jours. Plus long à construire |
| C. Connexion directe à l'API Whoop | Données Whoop précises | Demande internet et un petit serveur pour l'authentification ; contredit le « sans internet » |

**Choix : A** **[Utilisateur]**, notamment parce qu'il ne peut pas payer le compte développeur pour l'instant.

Ce que A implique :
- la dépense est saisie à la main en version 1 ;
- un bonus semi-automatique via l'app Raccourcis est prévu (étape 5) ;
- la porte reste ouverte vers B : la même app web pourra plus tard être emballée dans une app iPhone native (par exemple avec Capacitor et un module HealthKit) sans tout réécrire.

Argument retenu en faveur de A : pour une prise de masse, la courbe de poids est le repère fiable. La dépense estimée par un bracelet est approximative et varie d'un jour à l'autre. Une cible fixe, ajustée selon l'évolution du poids, suffit.

### 4.2 Manière de construire

| Option | Pour | Contre |
|---|---|---|
| Page web écrite à la main (HTML/JS sans outillage) | Démarrage immédiat, aucune dépendance | Difficile à faire grandir (programme, courbes, régularité) ; hors ligne et mises à jour gérés à la main ; plus de bugs |
| **Outillage moderne** (Vite, React, TypeScript, plugin PWA, base locale, tests) | Structure solide pour grandir par étapes ; hors ligne et mises à jour gérés par des outils éprouvés ; calculs vérifiés par des tests | Un peu plus de mise en place |

**Choix : outillage moderne** **[Claude]**, l'utilisateur ayant laissé la technique à Claude.

### 4.3 Hébergement

Cloudflare Pages avait été envisagé quand on pensait utiliser le dépôt privé. Le dépôt public permet **GitHub Pages**, sans compte supplémentaire. **[Utilisateur]** pour le dépôt public ; **[Claude]** pour GitHub Pages.

## 5. Découpage en étapes

Chaque étape donne une app utilisable. **[Claude]**, ordre accepté par l'utilisateur.

1. **Socle** : app installable, hors ligne, stockage local, sauvegarde et restauration, publication sur Pages.
2. **Nutrition et poids** : profil et cibles, aliments, journal des repas, repas enregistrés, dépense du jour, poids, vue de la semaine.
3. **Programme sportif** : **reporté à la demande de l'utilisateur**. Il sera conçu dans une séance dédiée avant d'être construit.
4. **Régularité** : tableau de bord qui réunit nutrition, séances et pesées. Sera détaillé après l'étape 3.
5. **Bonus Apple Santé** : raccourci iPhone et bouton « Coller ».

**Point de contrôle après l'étape 1** **[Claude]** :
- L'environnement cloud n'a pas de navigateur WebKit. Les vérifications clés se font donc sur l'iPhone de l'utilisateur, à l'adresse GitHub Pages : installation, mode avion, export par la feuille de partage, import, et séparation éventuelle du stockage entre Safari et l'app installée.
- Pour y arriver, Claude demande l'accord de l'utilisateur pour fusionner l'étape 1 sur `main` et la publier, avant de construire l'étape 2. Cet accord est demandé à ce moment-là ; il n'est pas acquis par la validation de ce document.
- Claude tente d'activer GitHub Pages (source « GitHub Actions ») par l'API. Si ses droits ne suffisent pas, il guide l'utilisateur dans les réglages du dépôt.

Ce document détaille les étapes **1, 2 et 5**. Les étapes 3 et 4 ne sont qu'esquissées (§8). Le plan de construction à venir couvre les étapes 1 et 2.

## 6. Étape 1 — Socle

- **Installation** : manifeste web (nom « Sport », icônes, plein écran, couleur de thème). Une courte aide affichée dans Safari explique comment ajouter l'app à l'écran d'accueil. **[Claude]**
- **Hors ligne** : un service worker met en cache tous les fichiers de l'app, y compris la table d'aliments. Critère : l'app s'ouvre et fonctionne entièrement en mode avion après une première visite.
- **Mises à jour** : quand une nouvelle version est publiée, l'app affiche « Nouvelle version disponible — Mettre à jour ». Elle ne se recharge jamais d'elle-même pendant une saisie. **[Claude]**
- **Stockage** : base IndexedDB avec un schéma versionné et des migrations. Au démarrage, l'app demande au navigateur un stockage persistant (`navigator.storage.persist()`).
- **Sauvegarde (export)** : un fichier JSON contient toutes les données de l'utilisateur, avec la version du schéma et la date d'export. Sur iPhone, l'export passe par la feuille de partage (Web Share API avec fichier) pour enregistrer dans Fichiers, envoyer par AirDrop ou par e-mail. Si le partage n'est pas disponible, l'app propose un téléchargement classique.
- **Restauration (import)** : l'utilisateur choisit un fichier, l'app le valide, puis demande confirmation : « Ceci remplacera toutes tes données actuelles ». L'import **remplace** les données, sans fusion. **[Claude]**
- **Rappel de sauvegarde** : si la dernière sauvegarde date de plus de 7 jours, ou n'a jamais été faite, un bandeau discret le signale. **[Claude]**
- **Navigation** : barre d'onglets en bas de l'écran. En étape 2 : *Aujourd'hui · Poids · Réglages*. L'onglet *Programme* arrivera à l'étape 3.
- **Réglages** : profil, cibles, sauvegarde et restauration, page « À propos » (version de l'app, mention de la source CIQUAL).
- **Publication** : GitHub Actions construit l'app et la publie sur GitHub Pages à chaque push sur `main`. Pages doit être activé dans le dépôt, avec « GitHub Actions » comme source.

## 7. Étape 2 — Nutrition et poids

### 7.1 Profil et cibles **[Claude]**
- **Profil** : sexe, date de naissance, taille (cm), niveau d'activité. Le poids utilisé est la dernière pesée enregistrée.
- **Calcul proposé** :
  - métabolisme de base selon Mifflin-St Jeor :
    - homme : `10 × poids(kg) + 6,25 × taille(cm) − 5 × âge + 5` ;
    - femme : même formule, mais `− 161` au lieu de `+ 5` ;
  - multiplié par le facteur d'activité : 1,2 sédentaire ; 1,375 léger ; 1,55 modéré ; 1,725 élevé ; 1,9 très élevé ;
  - plus un **surplus** de +300 kcal par défaut (modifiable).
- **Répartition** :
  - protéines : 2 g par kg de poids par défaut (modifiable) ;
  - lipides : 25 % des calories par défaut (modifiable) ;
  - glucides : le reste.
- **Saisie libre** : chaque cible (kcal, protéines, glucides, lipides) peut être remplacée à la main, si l'utilisateur a déjà ses chiffres.
- **Pas de recalcul automatique.** Les cibles ne changent que si l'utilisateur appuie sur « Recalculer » (par exemple après une prise de poids). Cela évite l'anti-objectif « la cible bouge toute seule ».

### 7.2 Aliments
- **Table CIQUAL embarquée** **[Claude]**, environ 3 000 aliments génériques, avec la dernière version disponible :
  - un script du dépôt convertit le fichier source (XLSX ou XML) en un JSON compact : nom français, kcal, protéines, glucides, lipides pour 100 g ;
  - le JSON généré est **versionné dans le dépôt**, pour que la construction n'ait pas besoin du réseau ;
  - colonne d'énergie : « Energie, Règlement UE N° 1169/2011 (kcal/100 g) » ;
  - valeurs « traces » ou « < x » → 0 ; valeur absente (« - ») → non renseignée, affichée « n.d. », et comptée 0 dans les totaux avec une mention ;
  - les aliments sans valeur d'énergie sont exclus.
- **Aliments personnels** **[Claude]** : l'utilisateur crée un aliment en recopiant l'étiquette (nom, valeurs pour 100 g). Exemples : sa whey, un produit de marque. Il peut les modifier et les supprimer.
- **Portions** : la quantité se saisit **en grammes par défaut** **[Claude]**. Sur n'importe quel aliment, CIQUAL ou personnel, l'utilisateur peut créer des portions nommées (« 1 œuf = 60 g », « 1 dose = 30 g »). Elles sont ensuite proposées à la saisie.
- **Recherche** :
  - insensible aux accents et à la casse, par mots (« poulet cuit » trouve « Poulet, filet, sans peau, cuit ») ;
  - les aliments récents et favoris apparaissent en premier ;
  - les aliments personnels sont mêlés aux résultats CIQUAL et repérables.

### 7.3 Journal des repas
- **Organisation** : l'utilisateur mange plusieurs fois par jour et veut des **repas séparés** **[Utilisateur]**. Une journée (date locale) contient donc une **liste libre de repas**, autant que nécessaire.
  - Chaque repas a un **nom** et une **heure** **[Claude]**. Le nom se choisit parmi des suggestions (Petit-déjeuner, Collation, Déjeuner, Goûter, Dîner, Collation du soir) ou se tape librement. L'heure est préremplie avec l'heure actuelle et reste modifiable.
  - Les repas s'affichent dans l'ordre de leur heure. On peut les renommer, changer leur heure ou les supprimer.
  - Chaque repas contient des lignes « aliment + quantité » et affiche son propre total (kcal et protéines).
  - Un bouton « + Nouveau repas » en bas de la journée en crée un.
- **Navigation** : on passe d'un jour à l'autre (flèches et choix de date), ce qui permet de noter un repas oublié la veille.
- **Valeurs figées** : chaque ligne enregistre une **copie des valeurs nutritionnelles** de l'aliment au moment de la saisie. Modifier un aliment personnel plus tard ne change donc pas l'historique. **[Claude]**
- **Bilan du jour**, en haut de l'écran *Aujourd'hui* :
  - kcal mangées / cible, avec une barre de progression ;
  - protéines, glucides et lipides, chacun par rapport à sa cible ;
  - si une dépense est saisie : « Surplus du jour = mangé − dépense ».

### 7.4 Repas enregistrés **[Claude]**
- **Création** : depuis un repas du journal (« Enregistrer ce repas ») ou de zéro.
- **Ajout** : un repas enregistré s'ajoute en un geste, de deux façons :
  - comme **nouveau repas** de la journée : il reprend son nom, et l'heure actuelle ;
  - **dans un repas existant**.

  Ses lignes sont copiées dans le journal, et l'utilisateur peut ensuite ajuster les quantités.
- **Gestion** : renommer, modifier, supprimer.

### 7.5 Dépense du jour
- **Saisie** : un champ « Dépense totale du jour (kcal) » dans *Aujourd'hui*. C'est le chiffre « Calories » de Whoop, qui inclut le métabolisme de base.
- **Facultatif** : sans dépense saisie, le bilan compare seulement à la cible.

### 7.6 Poids
- **Saisie** : une pesée = date + poids en kg ; la virgule est acceptée (« 72,5 »). Recommandation affichée : une pesée par semaine minimum, le matin à jeun.
- **Courbe** : graphique des pesées, avec la moyenne hebdomadaire.
- **Indication de rythme** **[Claude]**, affichée seulement après au moins 3 semaines de pesées :
  - comparaison de l'évolution de la moyenne hebdomadaire à la fourchette visée pour une prise de masse, **+0,25 % à +0,5 % du poids par semaine** ;
  - message indicatif, par exemple : « Prise trop lente : envisage +100 à 150 kcal » ou « Prise trop rapide : envisage −100 à 150 kcal » ;
  - la cible n'est **jamais** modifiée automatiquement.

### 7.7 Vue de la semaine **[Claude]**
L'écran *Aujourd'hui* donne accès à une vue des 7 derniers jours. Pour chaque jour :
- kcal mangées par rapport à la cible ;
- protéines par rapport à la cible ;
- jour noté ou non.

C'est un premier élément de régularité, en attendant l'étape 4.

### 7.8 Écrans (esquisse, la présentation exacte est laissée au constructeur)

```
┌─────────────────────────────┐
│ ◀  Mercredi 3 déc.  ▶  [7j] │
│ 2 150 / 2 900 kcal  ▓▓▓▓▓░░ │
│ P 120/150  G 260/340  L 60/80│
│ Dépense : [ 3 050 ] → −900  │
├─────────────────────────────┤
│ 07:30 Petit-déjeuner 620kcal│
│  Flocons d'avoine 80 g      │
│  Whey 1 dose (30 g)         │
│  [+ Aliment] [+ Repas enreg.]│
│ 10:30 Collation      …      │
│ 12:45 Déjeuner       …      │
│ 16:30 Goûter         …      │
│ 20:00 Dîner          …      │
│ [+ Nouveau repas]           │
├─────────────────────────────┤
│ Aujourd'hui │ Poids │Réglages│
└─────────────────────────────┘
```

- **Ajouter un aliment** : champ de recherche → choix de l'aliment → quantité (grammes ou portion), avec clavier numérique → valider.
- **Poids** : nouvelle pesée, courbe, indication de rythme.
- **Réglages** : profil et cibles, mes aliments, mes repas enregistrés, sauvegarde et restauration, à propos.

Style **[Claude]** : conçu pour mobile, grandes zones tactiles, mode sombre qui suit le réglage de l'iPhone.

### 7.9 Modèle de données (indicatif)

- `profil` : sexe, dateNaissance, tailleCm, activité, surplusKcal, protéinesGParKg, lipidesPct, cibles {kcal, protéines, glucides, lipides}, ciblesManuelles (booléen), derniereSauvegarde.
- `alimentsPerso` : id, nom, kcal/protéines/glucides/lipides pour 100 g, favori.
- `portions` : id, refAliment (CIQUAL ou perso), nom, grammes.
- `favorisCiqual` : refs des aliments CIQUAL mis en favori.
- `repas` : id, date (AAAA-MM-JJ), nom, heure (HH:MM).
- `lignesJournal` : id, refRepas, refAliment, nomAliment, grammes, valeurs pour 100 g figées.
- `repasEnregistres` : id, nom, lignes [{refAliment, nomAliment, grammes, valeurs figées}].
- `depenses` : date, kcal.
- `pesees` : id, date, kg.

Le modèle de l'étape 3 (programme, séances) s'ajoutera par une migration. Rien ici ne doit l'empêcher.

## 8. Étapes 3 et 4 — Esquisse (à concevoir plus tard)

- **Étape 3, programme sportif** : l'utilisateur veut suivre son programme séance par séance et pouvoir le modifier. Structure probable : programme → séances → exercices avec objectifs ; pendant une séance, il note ce qu'il a réellement fait. **À détailler avec l'utilisateur avant toute construction.** Si son programme réel doit être préchargé dans l'app, attention : il deviendrait public via le dépôt.
- **Étape 4, régularité** : tableau de bord qui réunit les séances faites et prévues, les jours notés, les cibles atteintes et les pesées. Séries de jours consécutifs possibles. À détailler après l'étape 3.

## 9. Étape 5 — Bonus Apple Santé (semi-automatique)

- **Le raccourci** : un raccourci de l'app Raccourcis d'Apple lit dans Apple Santé l'« Énergie active » et l'« Énergie au repos » du jour, les additionne et copie le total dans le presse-papiers.
- **Dans l'app** : un bouton « Coller » à côté du champ dépense lit le presse-papiers et y extrait le nombre.
- **Guide** : une page de l'app explique pas à pas comment créer le raccourci.
- **À vérifier sur l'iPhone de l'utilisateur** :
  - que Whoop écrit bien ses calories dans Apple Santé ;
  - que la lecture du presse-papiers fonctionne dans une app web installée.

  Si l'un des deux échoue, on garde la saisie manuelle.

## 10. Choix techniques **[Claude]**

- **Base** : Vite + React + TypeScript.
- **Hors ligne et installation** : `vite-plugin-pwa` (Workbox), en mode « invite de mise à jour ».
- **Base de données locale** : Dexie, par-dessus IndexedDB.
- **Tests** : Vitest pour les calculs et la logique (métabolisme, cibles, totaux, rythme de poids, conversion CIQUAL, validation de l'import).
- **Publication** : workflow GitHub Actions vers GitHub Pages.
- **Vérification finale** sur l'iPhone de l'utilisateur : installation, mode avion, export et import. L'environnement cloud n'a pas de navigateur WebKit.

## 11. Laissé au constructeur

- Présentation visuelle exacte, palette, icônes.
- Bibliothèque de graphiques, ou SVG fait main ; routage (le routage par `#` est le plus simple sous un sous-chemin GitHub Pages).
- Organisation du code, nommage, détail du schéma Dexie.
- Algorithme de recherche, tant qu'il respecte §7.2 et reste rapide sur environ 3 000 aliments.
- Format exact du fichier de sauvegarde, tant qu'il est versionné et validé à l'import.
- Tests de bout en bout (facultatifs).

## 12. Choix de Claude à relire par l'utilisateur

1. Suivi des macros (protéines, glucides, lipides) en plus des calories.
2. Suivi du poids, avec indication de rythme après 3 semaines, sans changement automatique de la cible.
3. Calcul de la cible : Mifflin-St Jeor × activité + 300 kcal ; protéines 2 g/kg ; lipides 25 % ; tout reste modifiable, et rien n'est recalculé sans appui sur « Recalculer ».
4. Table CIQUAL embarquée, plus aliments personnels, plus portions ; grammes par défaut.
5. ~~Quatre sections fixes par jour~~ → corrigé par l'utilisateur : liste libre de repas séparés, chacun avec un nom et une heure ; valeurs nutritionnelles figées à la saisie.
6. Import qui remplace toutes les données ; rappel de sauvegarde après 7 jours.
7. Vue des 7 derniers jours dès l'étape 2.
8. Hébergement GitHub Pages et choix techniques du §10.
9. Point de contrôle sur l'iPhone après l'étape 1 (fusion sur `main` demandée à ce moment-là).
10. Récupération de CIQUAL par une autorisation réseau demandée au moment de la construction (§3).
