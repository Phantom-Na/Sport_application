# Scan de code-barres des produits — conception

Date : 2026-12-11. Demandé par l'utilisateur : « Concernant, le scan de code-barres on peux se pencher sur le sujet ? »,
puis, après avoir lu que le scan demande internet au moment du scan : « Fait ce qui est le mieux pour pouvoir scanner un
produit ou aliment afin de l'ajouter à nos repas ... Je l'utiliserai pour pouvoir créer les repas ». Il m'a laissé le
choix de la méthode. Ensuite : relecture par un second assistant, puis attendre son top avant toute publication.

**Conception validée par l'utilisateur le 11 décembre** (« Je valide la conception, mais ne code pas tout de suite »).
Le plan et le code attendent qu'il le demande.

## 1. Intention

Ajouter un produit emballé (skyr, whey, barre, plat préparé…) à un repas en visant son code-barres, au lieu de recopier
l'étiquette à la main. L'usage annoncé : composer les repas, ceux du Journal comme les repas enregistrés de l'onglet
Repas. Les deux passent déjà par la même fenêtre « Ajouter un aliment » (`AddFoodFlow`).

Aujourd'hui, cette fenêtre propose la table Ciqual (environ 3 000 aliments génériques, aucune marque) et « Créer un
aliment », où l'on recopie 4 valeurs pour 100 g. Les produits de marque passent donc tous par la recopie.

C'était l'idée n° 2 de la table de travail. Dans les avis des applis de nutrition (relevés le 10 décembre), le scan est
attendu partout ; les plaintes portent sur le scan devenu payant (MyFitnessPal), sur des valeurs fausses dans la base et
sur un scanner qui ne marche pas.

- **Objectifs :**
  - un bouton « Scanner » dans « Ajouter un aliment », donc dans le Journal et dans l'onglet Repas ;
  - un produit déjà scanné une fois est retrouvé tout de suite, même sans réseau, et mène droit à la quantité ;
  - un produit inconnu de l'appli est cherché sur Open Food Facts ; ses valeurs remplissent le formulaire « Créer un
    aliment », qu'on vérifie avant d'enregistrer ;
  - si Open Food Facts ne le connaît pas, ou s'il n'y a pas de réseau, on recopie l'étiquette une fois, et le code est
    gardé pour la fois suivante ;
  - le numéro peut être tapé à la main si la caméra est refusée ou si le code est abîmé.
- **Non-objectifs :** recherche de produits par leur nom sur Open Food Facts ; envoi de produits ou de photos à Open Food
  Facts ; reconnaissance d'une assiette en photo ; notes de type Nutri-Score, additifs, Yuka ; scan en rafale de
  plusieurs produits d'affilée ; lampe torche et zoom (non disponibles pour une appli web sur iPhone) ; scan depuis
  « Mes aliments ».
- **Anti-objectifs :**
  - des valeurs d'Open Food Facts enregistrées sans que l'utilisateur les ait vues ;
  - une appli qui ne marche plus hors ligne : tout le reste doit rester utilisable en mode avion, et le scan doit
    échouer proprement, jamais bloquer ;
  - envoyer autre chose que le numéro du code-barres ;
  - une caméra laissée allumée en quittant le scanner ;
  - faire télécharger la bibliothèque de lecture depuis un autre site que celui de l'appli ;
  - perdre le code-barres d'un aliment quand on le modifie dans « Mes aliments ».

## 2. Contraintes

- **Règle de départ assouplie.** La conception du 3 décembre excluait le scan (« ils demandent internet ») et interdisait
  toute requête réseau à l'exécution. Nouvelle règle : **une seule exception**, la recherche sur Open Food Facts d'un
  code-barres inconnu de l'appli, lancée par l'utilisateur. Rien d'autre ne part. La page « À propos » le dit.
- **iPhone, appli installée sur l'écran d'accueil :**
  - Safari ne sait pas lire un code-barres seul (pas de `BarcodeDetector`) : il faut une bibliothèque de lecture ;
  - la caméra passe par `getUserMedia`, qui marche dans une appli installée. iOS peut redemander l'autorisation à chaque
    relance de l'appli, et aussi quand l'adresse change (bug WebKit 215884, avec un routeur à `#` comme le nôtre) : le
    scanner ne doit pas changer l'adresse ;
  - un développeur a signalé sous iOS 26 une image de caméra tournée de 90° dans les applis installées (forum Apple,
    sujet 801146). La lecture d'un code-barres n'en dépend pas : pas de correctif prévu tant que ce n'est pas vu sur le
    téléphone de l'utilisateur ;
  - pas de vibration, pas de lampe torche, pas de zoom pour une appli web.
- **Open Food Facts** (vérifié le 11 décembre dans sa documentation et son code sur GitHub ; le site lui-même n'est pas
  joignable depuis l'environnement de Claude) :
  - lecture : `GET https://world.openfoodfacts.org/api/v3/product/{code}?fields=…`, sans compte ;
  - appel depuis une page web autorisé (en-tête `Access-Control-Allow-Origin: *`) ;
  - réponse trouvée : `status` = `success` ou `success_with_warnings`, `result.id` = `product_found`, `product` avec
    `nutriments` à plat : `energy-kcal_100g`, `energy-kj_100g`, `energy_100g` (en kJ), `proteins_100g`,
    `carbohydrates_100g`, `fat_100g` ;
  - réponse inconnue : `status` = `failure`, `result.id` = `product_not_found` ;
  - l'API v2 est dépréciée. Les versions v3.5 et suivantes changent la forme des nutriments : on reste sur `/api/v3/`,
    dont la forme est fixe ;
  - limite : 15 lectures de produit par minute et par adresse IP ;
  - données sous licence ODbL, fournies par des bénévoles, sans garantie d'exactitude : mention « Open Food Facts,
    licence ODbL » visible là où leurs données apparaissent, et dans « À propos ».
- **Pas de nouvelle version de la base Dexie** (champ non indexé), comme pour le minuteur.
- **Pas de CDN** : la bibliothèque et son fichier `.wasm` sont servis par le site de l'appli.

## 3. Approches

Méthode de lecture (mon choix, l'utilisateur m'a laissé décider) :

1. **Caméra en direct dans l'appli** (retenue). On vise, le code est lu sans autre geste ; c'est ce que font toutes les
   applis du genre. Inconvénients : la bibliothèque (environ 950 Ko) et l'autorisation caméra qu'iOS peut redemander.
2. Photo du code-barres avec l'appareil photo de l'iPhone (`<input type="file" capture>`), puis lecture de la photo. Pas
   d'autorisation et une meilleure mise au point, mais trois gestes au lieu d'un, et une photo floue oblige à recommencer.
3. Saisie des chiffres seulement. Aucune bibliothèque, mais fastidieux. **Gardée en secours** de la 1.

Source des valeurs :

1. **Open Food Facts en ligne, au moment du scan** (retenue) : gratuite, la plus fournie en produits vendus en France.
2. Base embarquée : la base complète pèse plusieurs gigaoctets, et un extrait français reste trop lourd pour un téléphone.
   Écartée.

Où garder le produit scanné :

1. **Comme aliment perso, avec son code-barres** (retenue) : il apparaît dans la recherche, les favoris, les récents et
   « Mes aliments », se modifie et se supprime comme les autres, part dans les sauvegardes. Aucun nouvel écran.
2. Table à part pour les produits scannés : écartée, un deuxième endroit pour la même chose.

## 4. Ce qui est décidé

### Parcours

```
Ajouter un aliment
[ poulet, riz, whey…          ] [▥ Scanner]
         │
         ▼
Scanner un code-barres
┌────────────────────────────┐
│        (caméra)            │
│      ┌──────────────┐      │
│      │ ||| || |||| │      │
│      └──────────────┘      │
└────────────────────────────┘
Vise le code-barres, à une vingtaine de centimètres.
[Taper le numéro]      [Retour]
         │  code lu
         ▼
1. Un aliment perso a ce code → écran de quantité (même hors ligne)
2. Sinon Open Food Facts le connaît → formulaire prérempli, à vérifier → Enregistrer → quantité
3. Sinon produit inconnu → formulaire vide avec le code → Enregistrer → quantité
4. Pas de réseau ou Open Food Facts en panne → formulaire vide avec le code, bouton « Réessayer »
```

Après « Ajouter » sur l'écran de quantité, on revient à la recherche avec le message habituel (« … ajouté (150 g). »),
comme aujourd'hui. « Annuler » sur le formulaire revient à la recherche sans rien enregistrer.

### Bouton « Scanner »

- À droite du champ « Rechercher un aliment », sur la même ligne : icône de code-barres et texte « Scanner »
  (nom accessible : « Scanner un code-barres »), au moins 44 px de haut. En dessous de 360 px de large, le bouton ne
  garde que l'icône, pour que l'exemple « poulet, riz, whey… » reste lisible dans le champ.
- Maquettes sur l'appli réelle montrées le 11 décembre : recherche, scanner, recherche du produit, produit trouvé, pas
  de connexion, caméra refusée.
- Présent seulement à l'étape de recherche de la fenêtre « Ajouter un aliment ».

### Écran du scanner

- Une étape de plus dans la fenêtre, comme la quantité ou la création : titre « Scanner un code-barres », aperçu de la
  caméra arrière en largeur pleine (format 4:5 environ, coins arrondis), cadre de visée horizontal au centre, extérieur
  assombri, puis la phrase « Vise le code-barres, à une vingtaine de centimètres. » et deux boutons « Taper le numéro »
  et « Retour ». Tout tient sans faire défiler sur un iPhone de 390 × 844.
- Pendant l'ouverture de la caméra : « Ouverture de la caméra… ».
- Formats lus : EAN-13, EAN-8, UPC-A, UPC-E (ceux des produits alimentaires). Pas de QR codes.
- Dès qu'un code est lu : la caméra s'arrête, l'écran affiche « Recherche du produit… » et le code en chiffres.
- La caméra s'arrête dans tous les cas où l'on quitte le scanner : code lu, « Retour », « Taper le numéro », « Terminé »
  (fermeture de la fenêtre), appli mise en arrière-plan. Au retour au premier plan sur le scanner, elle se rallume.
- Caméra refusée : « L'appli n'a pas accès à la caméra. Tape le numéro écrit sous le code-barres, ou autorise la caméra
  pour cette appli puis réessaie. » avec la saisie du numéro affichée et un bouton « Réessayer la caméra ».
- Pas de caméra ou autre erreur : « Caméra indisponible. Tape le numéro écrit sous le code-barres. » avec la saisie.

### Saisie du numéro

- Champ « Numéro du code-barres », clavier numérique, bouton « Chercher ».
- Espaces ignorés. Acceptés : 8, 12 ou 13 chiffres dont le dernier (chiffre de contrôle) est juste. 8 chiffres tapés
  sont lus comme un EAN-8 (les UPC-E tapés à la main, rares en France, ne sont pas reconnus). Sinon : « Ce numéro n'est
  pas valide : vérifie les chiffres sous le code-barres. »

### Code-barres enregistré

- Forme unique pour comparer : chiffres seuls ; un UPC-A (12 chiffres) devient EAN-13 avec un 0 devant ; un UPC-E est
  d'abord développé en UPC-A (règle standard). Un EAN-8 reste sur 8 chiffres.
- `CustomFood.barcode?: string` sous cette forme. Champ non indexé : la recherche locale parcourt les aliments perso (il
  y en a peu).
- Un code n'appartient qu'à un seul aliment : donner un code à un aliment (enregistrement ou rattachement) le retire de
  tout autre aliment perso qui l'avait, dans la même transaction.
- Modifier un aliment dans « Mes aliments » garde son code-barres. Le supprimer supprime son code avec lui.
- Dans « Mes aliments », le formulaire « Modifier l'aliment » d'un aliment qui a un code affiche « Code-barres
  3760123456784 » et un bouton « Retirer le code ». C'est le seul moyen de corriger un code rattaché au mauvais aliment.
  Il n'y a pas de saisie de code à cet endroit.

### Rattacher le code à un de mes aliments

Un produit créé à la main avant le scan n'a pas de code. Sans ce rattachement, le premier scan créerait un doublon
(deux « whey »), et le nouvel aliment n'aurait ni les portions, ni l'étoile, ni la place dans les récents de l'ancien.

- Sur le formulaire qui suit un scan (trouvé, inconnu, pas de connexion, panne), sous le bandeau, un bouton-lien
  « C'est déjà un de mes aliments » apparaît s'il existe au moins un aliment perso sans code.
- Il ouvre la liste de ces aliments perso, par ordre alphabétique, sous le titre « Lequel de tes aliments ? », avec un
  bouton « Retour » vers le formulaire.
- Toucher un aliment lui donne le code, puis ouvre l'écran de quantité pour cet aliment. Ses valeurs ne changent pas.
- Au scan suivant, ce produit est retrouvé directement.
- Les sauvegardes emportent le champ sans changement de format ; une ancienne sauvegarde se restaure sans code.

### Recherche sur Open Food Facts

- Une seule requête, sans en-tête ajouté, sans cookie (`credentials: 'omit'`) et sans adresse d'origine
  (`referrerPolicy: 'no-referrer'`) :
  `https://world.openfoodfacts.org/api/v3/product/{code}?fields=product_name,product_name_fr,brands,nutriments,serving_quantity,serving_quantity_unit`.
- Pas d'en-tête d'identification. Open Food Facts demande un « User-Agent » qui identifie l'appli avec une adresse de
  contact. Un navigateur ne peut pas modifier son User-Agent, et un en-tête ajouté coûterait une requête de plus à chaque
  scan. L'usage est minime : quelques produits par jour. Mon choix ; à revoir si Open Food Facts le réclame.
- Délai maximum : 8 secondes.
- Classement du résultat :
  - **trouvé** : réponse 200, `status` = `success` ou `success_with_warnings`, et au moins un nom ou une valeur
    utilisable ;
  - **inconnu** : réponse 404, ou `result.id` = `product_not_found`, ou un produit sans nom ni valeur utilisable ;
  - **pas de connexion** : téléphone hors ligne (`navigator.onLine` faux) ou requête qui échoue avant toute réponse ;
  - **Open Food Facts ne répond pas** : délai dépassé, réponse 429 ou 5xx, réponse illisible.
- Rien n'est mis en cache par le service worker : le produit est gardé quand on l'enregistre, pas avant.

### Formulaire prérempli (produit trouvé)

C'est le formulaire « Créer un aliment » existant (`CustomFoodForm`), avec en plus :

- en haut, un bandeau : « Trouvé sur Open Food Facts. Vérifie les valeurs avec l'étiquette avant d'enregistrer. » ;
- sous le titre, en petit : « Code-barres 3017620422003 » ;
- en bas, en petit : « Données Open Food Facts, licence ODbL. »

Les champs sont remplis ainsi :

- **Nom :** `product_name_fr` s'il n'est pas vide, sinon `product_name`. Si `brands` existe, on ajoute la première
  marque (avant la première virgule) entre parenthèses, sauf si le nom la contient déjà : « Skyr nature (Siggi's) ».
  Espaces en trop retirés, 80 caractères au plus.
- **Calories :** `energy-kcal_100g` ; à défaut `energy-kj_100g` ÷ 4,184 ; à défaut `energy_100g` (en kJ) ÷ 4,184.
  Arrondi à l'unité.
- **Protéines, glucides, lipides :** `proteins_100g`, `carbohydrates_100g`, `fat_100g`, arrondis au dixième.
- **Valeur reprise** seulement si c'est un nombre (ou un texte numérique) fini, positif ou nul, d'au plus 100 g pour les
  macros et 900 kcal pour l'énergie. Sinon le champ reste vide avec la mention « à compléter » dans son libellé. Le
  bouton « Enregistrer l'aliment » reste grisé tant qu'un champ manque, comme aujourd'hui.
- **Boissons :** Open Food Facts donne alors les valeurs pour 100 ml. Elles sont reprises comme pour 100 g, ce qui est
  une approximation acceptée. Pas de mention à l'écran.
- **Portion :** si `serving_quantity` est un nombre entre 1 et 1 000 et que `serving_quantity_unit` vaut `g`, `ml` ou
  est absent, une case cochée « Ajouter aussi la portion de 30 g » apparaît. À l'enregistrement, case cochée, une portion
  « 1 portion » de ce poids est créée pour l'aliment et apparaît en puce sur l'écran de quantité. Il n'existe pas d'écran
  pour supprimer une portion, d'où la case.

### Produit inconnu, pas de connexion, panne

- Même formulaire, vide, avec le code-barres gardé et ces messages en bandeau :
  - inconnu : « Produit inconnu d'Open Food Facts. Recopie l'étiquette une fois : au prochain scan, l'appli le
    retrouvera. »
  - pas de connexion : « Pas de connexion : impossible de chercher ce produit. Recopie l'étiquette, ou réessaie quand tu
    auras du réseau. » avec un bouton « Réessayer » ;
  - panne : « Open Food Facts ne répond pas pour l'instant. Recopie l'étiquette, ou réessaie dans un moment. » avec un
    bouton « Réessayer ».
- « Réessayer » relance la recherche sur le même code, sans repasser par la caméra. Si elle échoue encore, rien de ce
  qui a été tapé ne change. Si le produit est trouvé, seuls les champs encore vides sont remplis, la case de portion
  apparaît, et le bandeau devient celui du produit trouvé.

### Bibliothèque de lecture

- `barcode-detector` **3.2.4** (MIT, sortie le 15 novembre 2026), qui s'appuie sur `zxing-wasm` 3.1.7 (MIT), portage de
  zxing-cpp (Apache 2.0). Elle reprend l'API standard `BarcodeDetector`. Sur iPhone, elle lit avec le fichier
  `zxing_reader.wasm` (environ 950 Ko).
- Version figée exactement dans `package.json`, sans `^`, comme une dépendance de l'appli.
- Par défaut, la bibliothèque télécharge son `.wasm` depuis jsDelivr. Elle doit être réglée (`locateFile`) pour le
  prendre sur le site de l'appli. Le `.wasm` est copié dans la construction et mis en cache hors ligne par le service
  worker. Un produit déjà enregistré se scanne donc en mode avion.
- Code chargé à part, seulement à la première ouverture du scanner : l'écran du Journal ne s'alourdit pas.
- Mentions dans « À propos » : la ligne sur zxing, et le texte de licence joint au dépôt, comme pour Open-Muscle-Map.

### Page « À propos »

- « Tes données restent sur ce téléphone. L'app n'envoie rien sur internet. » devient : « Tes données restent sur ce
  téléphone. Seul le scan d'un produit inconnu envoie son code-barres à Open Food Facts. »
- Nouvelles lignes : « Produits scannés : Open Food Facts, licence ODbL. » et « Lecture des codes-barres : zxing-cpp
  (licence Apache 2.0), via zxing-wasm (licence MIT). »

### Tests

- Unitaires : forme du code (UPC-A, UPC-E, EAN-8, EAN-13, chiffre de contrôle) ; lecture de la réponse Open Food Facts
  (exemples tirés de la forme v3 réelle : kcal présentes, seulement kJ, valeurs manquantes ou aberrantes, nom FR ou
  non, marque déjà dans le nom, portion) ; classement trouvé, inconnu, pas de connexion, panne, délai ; un code déjà
  enregistré ne fait aucune requête.
- Composants : le parcours complet dans « Ajouter un aliment », avec la caméra et la bibliothèque remplacées par des
  doublures ; caméra refusée ; saisie manuelle ; « Réessayer » (champs déjà tapés gardés) ; « C'est déjà un de mes
  aliments » ; un code donné à un aliment est retiré de l'autre ; « Mes aliments » garde le code et sait le retirer ; la
  caméra est arrêtée en quittant le scanner.
- De bout en bout (Playwright, appli construite) :
  - la fausse caméra de Chromium montre un vrai EAN-13 et la vraie bibliothèque le lit ;
  - Open Food Facts est simulé par `page.route` ;
  - aucune requête ne part vers un autre site que celui de l'appli et Open Food Facts, en particulier aucune vers
    jsDelivr ;
  - tout tient à 320 px avec des boutons d'au moins 44 px.
- Aucun test n'appelle le vrai Open Food Facts.

## 5. Laissé au constructeur

- Le découpage des fichiers (un module de lecture du code, un module Open Food Facts, un composant de scanner), le nom
  des étapes dans `AddFoodFlow`, la cadence de lecture des images de la caméra, la résolution demandée à la caméra.
- La façon de fournir une vidéo de code-barres à la fausse caméra de Chromium. Si elle se révèle peu fiable, un test de
  bout en bout qui fait lire une image fixe par la même bibliothèque dans l'appli construite suffit.
- Le dessin exact de l'icône et du cadre de visée, dans le style des maquettes.
- Ajouter une ligne « modifié le 11 décembre » dans la conception du 3 décembre, qui renvoie à celle-ci.

## 6. À vérifier sur l'iPhone de l'utilisateur

Ce que l'environnement de Claude ne peut pas tester :

- l'autorisation caméra : demandée une fois, ou à chaque relance de l'appli ;
- la mise au point à 20 cm ;
- l'image peut-elle apparaître tournée sous iOS 26 ;
- un vrai produit trouvé sur Open Food Facts ;
- un produit inconnu ;
- le mode avion avec un produit déjà scanné.
