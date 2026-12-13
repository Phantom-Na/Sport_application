# Recettes et journée type — conception

Date : 2026-12-13. Deuxième demande faisable la plus fréquente dans les avis (98 demandes « recettes et plans de
repas » ; chez nous : repas enregistrés seulement). Proposition faite à l'utilisateur, qu'il a acceptée (« On peut
faire ça ») : une recette devient un aliment ; un plan de repas commence par une « journée type » remise en un toucher ;
le planning de la semaine avec liste de courses viendra dans un second temps. Les détails ci-dessous sont mes choix, à
valider avant tout code. Ensuite : relecture par un second assistant, puis attendre son top avant toute publication.

## 1. Intention

En prise de masse, on mange souvent les mêmes plats faits maison et les mêmes journées. Aujourd'hui, un plat maison se
note ingrédient par ingrédient, en devinant la part de chacun dans son assiette, et une journée habituelle se refait
repas par repas.

- **Objectifs :**
  - créer une recette (ingrédients et leurs grammes, poids une fois cuit, nombre de parts) qui devient un aliment :
    on l'ajoute à un repas en grammes ou en parts, comme tout aliment ;
  - voir pendant la saisie ce que donne la recette pour 100 g et par part ;
  - enregistrer une journée entière comme « journée type » et la remettre sur un jour en un toucher ;
  - voir le total d'une journée type face à ses cibles ;
  - tout emporter dans la sauvegarde.
- **Non-objectifs (pour plus tard, ou jamais) :**
  - planning de la semaine et liste de courses (étape suivante, après celle-ci) ;
  - étapes de préparation, photo, import d'une recette depuis un site ;
  - modifier une journée type aliment par aliment (on la ré-enregistre depuis une journée) ;
  - fibres et micronutriments des recettes (ils arrivent avec l'étape « fibres, micronutriments, eau ») ;
  - menus proposés automatiquement.
- **Anti-objectifs :**
  - un jour passé dont les totaux changent parce qu'on a modifié une recette ou une journée type ;
  - une journée type remise deux fois par un double toucher ;
  - une recette qui se contient elle-même.

## 2. Contraintes

- PWA hors ligne, données dans IndexedDB (Dexie) ; rien n'est envoyé ailleurs.
- Même règle que partout : une entrée de repas copie le nom et les valeurs de l'aliment au moment de l'ajout ; un repas
  enregistré copie ses aliments. Une recette copie ses ingrédients de la même façon.
- Français, tutoiement, écran de 320 px, cibles de toucher de 44 px, doubles touchers neutralisés (`useInFlight`).
- Sauvegarde : version du schéma relevée ; une sauvegarde plus ancienne se restaure sans recettes ni journées types.

## 3. Approches

**Recettes**
- **A. Un aliment perso qui porte sa recette (choisi).** `CustomFood` reçoit un champ facultatif `recipe` (ingrédients,
  poids cuit, parts) ; ses valeurs pour 100 g sont recalculées à chaque enregistrement. La recherche, les favoris, les
  récents, les portions et la sauvegarde fonctionnent déjà pour les aliments perso : rien à refaire de ce côté.
- B. Une table `recipes` et une nouvelle sorte de référence `recipe:…` : plus « propre », mais il faudrait toucher la
  recherche, les favoris, les récents, les portions et le scan. Plus long pour le même résultat.
- C. Un repas enregistré avec un nombre de parts : pas de valeurs pour 100 g, donc pas de « 1 part » ni de grammes
  dans l'assiette. Écarté.

**Journée type**
- **A. Une table de journées qui copie leurs repas et leurs aliments (choisi).** Indépendante du reste, comme les repas
  enregistrés.
- B. Une liste de repas enregistrés : casse si l'un est supprimé, et ne capture pas un repas fait une seule fois.

## 4. Ce qui est décidé

### Données

- `CustomFood.recipe?: { items: SavedMealItem[]; cookedGrams?: number; servings?: number }`.
  - `items` : comme les repas enregistrés (référence, nom, grammes, valeurs pour 100 g copiés).
  - Poids de la recette = `cookedGrams` s'il est donné, sinon la somme des grammes des ingrédients.
  - `per100` = total des ingrédients ÷ poids × 100, arrondi comme `scaleNutrients`. Une valeur que n'a aucun ingrédient
    reste vide (`null`). Si seuls certains l'ont, on garde leur somme (*mon choix* : une pincée de sel sans protéines
    renseignées ne doit pas mettre les protéines du plat à zéro). Contrepartie assumée : dans Aujourd'hui, ce plat ne
    porte pas la mention « valeurs non renseignées » ; le formulaire et la ligne de « Mes recettes » disent
    « valeurs incomplètes » et lesquelles.
  - Parts : si `servings` est donné, la portion « 1 part » de cet aliment vaut `poids ÷ servings` grammes (arrondi au
    gramme), créée ou mise à jour à l'enregistrement ; sans parts, cette portion est retirée.
- Une recette s'enregistre par sa propre fonction (`saveCustomFood` reconstruit la ligne sans `recipe` et exige des
  nombres) ; une recette ne s'ouvre jamais dans le formulaire d'aliment.
- Les recettes ne figurent ni dans « Mes aliments » ni dans la liste « C'est déjà un de mes aliments » du scan
  (`listCustomFoodsWithoutBarcode`) : une recette n'a pas de code-barres.
- Table `dayTemplates` : `{ id, name, meals: { name, time, items: SavedMealItem[] }[] }`. Version 5 de la base,
  dans `DATA_TABLES`, version 5 de la sauvegarde.
- Limites : nom 1 à 60 caractères ; au moins un ingrédient ; grammes d'un ingrédient et poids cuit de 1 à 20 000 g ;
  parts de 1 à 50, nombre entier.

### Nutrition › Repas : « Mes recettes »

```
MES RECETTES
Bolognaise maison             118 kcal / 100 g · 1 part = 350 g   [Modifier] [Supprimer]
Porridge du matin             142 kcal / 100 g                    [Modifier] [Supprimer]
[            Créer une recette            ]
MES ALIMENTS
…
```

- Nouvelle section au-dessus de « Mes aliments », par ordre alphabétique. « Mes aliments » ne montre plus les recettes.
- Sans recette : « Un plat maison ? Crée sa recette une fois, puis ajoute-le à tes repas en grammes ou en parts. » et
  le bouton.
- Supprimer : confirmation « Supprimer « Bolognaise maison » ? Tes repas déjà notés ne changent pas. ».

### Formulaire d'une recette (page entière, comme « Modifier l'aliment »)

```
NOUVELLE RECETTE
Nom                [Bolognaise maison        ]
INGRÉDIENTS
Pâtes sèches                 [500] g   ✕
Bœuf haché 5 %               [400] g   ✕
Sauce tomate                 [300] g   ✕
[ + Ingrédient ]
Poids une fois cuit (g, facultatif)   [2100]
  Pèse le plat fini. Sans poids, on prend celui des ingrédients (1 200 g).
Nombre de parts (facultatif)          [6]
┌ Pour 100 g : 118 kcal · 8 g prot. · 16 g gluc. · 2 g lip.
│ Par part (350 g) : 413 kcal · 28 g prot. …
└ (Valeurs incomplètes : « Sauce tomate » n'a pas de lipides renseignés.)
[ Annuler ]  [ Enregistrer ]
[ Supprimer la recette ]            (en modification)
```

- « + Ingrédient » ouvre l'ajout d'aliment habituel (recherche, scan, grammes). Les ingrédients sont un brouillon
  en mémoire : « Annuler » le jette, seul « Enregistrer » écrit. Un aliment créé ou scanné pendant l'ajout reste dans
  « Mes aliments » même si on annule la recette (*mon choix* : c'est déjà le cas ailleurs, et l'aliment servira).
- Une recette peut contenir une autre recette (ses valeurs sont copiées, aucun lien vivant). Elle-même n'apparaît pas
  dans la recherche de ses ingrédients (*mon choix*, plutôt qu'un message d'erreur : l'ajout d'aliment reçoit
  l'aliment à cacher).
- Le résumé se met à jour à chaque frappe. « Enregistrer » est grisé tant que le nom est vide, qu'il n'y a aucun
  ingrédient ou qu'un nombre est hors limites (message sous le champ).
- Modifier une recette recalcule ses valeurs pour la suite ; les repas déjà notés et les repas enregistrés qui la
  contiennent ne changent pas (copies).

### Ajouter une recette à un repas

Rien de nouveau : la recherche la trouve comme un aliment perso, avec la portion « 1 part » quand elle a des parts.

### Journée type

```
AUJOURD'HUI
… repas du jour …
[          + Nouveau repas          ]
[ Remettre une journée type ]  [ Enregistrer cette journée ]
```

- Les deux boutons viennent sous « + Nouveau repas », par un nouvel emplacement de `TodayPage` pour la journée entière
  (comme `mealActions` pour un repas).

- **Enregistrer cette journée** (visible quand la journée a au moins un aliment) : demande un nom (proposé :
  « Journée type »), puis copie chaque repas qui a des aliments : son nom, son heure et ses aliments. Les compléments
  n'y sont pas (ils ont leur liste à cocher). Si une journée type porte déjà ce nom (sans tenir compte des accents ni
  des majuscules) : « Remplacer « Journée type » par cette journée ? » ; oui la remplace (même identifiant), non
  n'enregistre rien (*mon choix* : c'est la façon de « modifier » une journée type).
- **Remettre une journée type** (visible quand il en existe une) : la liste des journées types, chacune avec
  « 4 repas · 3 120 kcal · 165 g prot. ». En toucher une la remet sur le jour affiché : chaque repas de la journée
  type va dans un repas du même nom de ce jour-là, chaque repas du jour ne servant qu'une fois, sinon il est créé à son
  heure (*mon choix* : deux « Collation » dans la journée type restent deux collations). Si le jour a déjà des
  aliments, une confirmation d'abord : « Ta journée a déjà des aliments : ceux de « Journée type » s'y ajoutent.
  Continuer ? ».
- **Nutrition › Repas : « Journées types »** (au-dessus de « Repas enregistrés ») : chaque journée avec ses repas
  (« Petit-déjeuner, Déjeuner, Collation, Dîner »), son total « hors compléments » et, si tes cibles sont définies,
  « cible 3 000 kcal · 150 g prot. » (*mon choix* : les compléments reliés à un aliment, comme la whey, comptent dans
  la vraie journée mais pas ici ; la mention l'explique) ; boutons Renommer et Supprimer. Sans journée type : « Enregistre une journée
  depuis Aujourd'hui pour la remettre en un toucher. ».

## 5. Laissé au constructeur

- Les noms internes (fonctions, fichiers), en suivant `savedMealsRepo` et `foodsRepo`.
- Où se branche la recette dans `MyFoodsSection` / `FoodEditor` (un formulaire à part est attendu, pas
  `CustomFoodForm`).
- Le détail des styles, en réutilisant les classes existantes (listes, cartes, `button-link`, champs).
- Les tests : unitaires sur les calculs (poids cuit, parts, valeurs manquantes, limites), de composant sur les deux
  formulaires et Aujourd'hui, un test de bout en bout à 320 px : créer une recette à 6 parts, en ajouter 1 part au
  déjeuner, enregistrer la journée, la remettre le lendemain.
