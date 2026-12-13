# Recettes et journée type — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une recette (ingrédients, poids cuit, parts) devient un aliment perso ; une journée entière s'enregistre comme
« journée type » et se remet sur un jour en un toucher.

**Architecture:** La recette est un `CustomFood` qui porte un champ `recipe` ; ses valeurs pour 100 g et sa portion
« 1 part » sont recalculées par `saveRecipe`. Les journées types vivent dans une nouvelle table `dayTemplates` (version 5)
qui copie repas et aliments, comme les repas enregistrés. Aujourd'hui reçoit un nouvel emplacement `dayActions`.

**Tech Stack:** Vite 8, React 19, TypeScript, Dexie 4 + dexie-react-hooks, Vitest (jsdom, fake-indexeddb), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-recettes-journee-type-design.md`

## Global Constraints

- Français, tutoiement ; apostrophe droite `'` dans les textes des composants, comme le code voisin.
- Écran de 320 px ; cibles de toucher de 44 px ; toute écriture déclenchée par un bouton passe par `useInFlight()`.
- Copies, jamais de lien vivant : une entrée, un repas enregistré, une recette ou une journée type garde les valeurs
  copiées au moment de l'ajout.
- Limites : nom 1 à 60 caractères ; au moins un ingrédient ; grammes d'un ingrédient et poids cuit de 1 à 20 000 g ;
  parts de 1 à 50, nombre entier. Nombres saisis avec `parseDecimal` (virgule acceptée).
- Nombres affichés avec `fmtInt` (`src/journal/format.ts`) ; dans les tests, comparer avec `fmtInt(…)` ou une regex
  (espace fine insécable).
- Base Dexie version 5, `SCHEMA_VERSION = 5` ; une sauvegarde de version 4 se restaure sans journée type.

## Review Focus

1. Poids cuit vide, « 0 », « 2,1 » ou texte, et grammes d'un ingrédient effacés dans le brouillon : Enregistrer grisé
   avec le message, jamais de division par zéro ni de `NaN` dans le résumé (Task 2).
2. Journée type remise sur un jour qui a déjà des repas du même nom, ou deux fois le même nom, ou sur un jour passé
   (`?d=`) : chaque repas du jour ne sert qu'une fois, le reste créé à son heure, sur le jour affiché (Task 3).
3. Double toucher sur « Enregistrer » d'une recette ou sur une journée type à remettre : une seule écriture (Tasks 2 et 3).
4. Aliment supprimé alors qu'il est ingrédient d'une recette, recette supprimée alors qu'elle est dans un repas
   enregistré ou une journée type : rien ne casse, les copies restent (Tasks 1 et 3).
5. « journée type » contre « Journée type » à l'enregistrement : proposé en remplacement, même identifiant (Task 3).

---

### Task 1: Calculs et dépôt des recettes

**Files:**
- Modify: `src/db/types.ts` (`RecipeData`, `CustomFood.recipe?`)
- Create: `src/recipes/recipeMath.ts`, `src/recipes/recipesRepo.ts`
- Modify: `src/foods/foodsRepo.ts` (`listCustomFoodsWithoutBarcode` sans recettes)
- Test: `src/recipes/recipeMath.test.ts`, `src/recipes/recipesRepo.test.ts`, `src/foods/foodsRepo.test.ts`

**Interfaces:**
- Produces (types) : `export interface RecipeData { items: SavedMealItem[]; cookedGrams?: number; servings?: number }` ;
  `CustomFood.recipe?: RecipeData`.
- Produces (`recipeMath.ts`) : `RECIPE_NAME_MAX = 60`, `GRAMS_MAX = 20000`, `SERVINGS_MAX = 50`, `PART_NAME = '1 part'` ;
  `rawGrams(items): number` ; `recipeWeight(r: RecipeData): number` (cuit sinon brut) ;
  `recipePer100(r: RecipeData): Nutrients` ; `missingValues(items): { foodName: string; keys: ('protein' | 'carbs' | 'fat')[] }[]` ;
  `partGrams(r: RecipeData): number | null` (`Math.round(poids / parts)`, `null` sans parts).
- Produces (`recipesRepo.ts`) : `saveRecipe(input: { id?: string; name: string; recipe: RecipeData }): Promise<FoodRef>` ;
  `listRecipes(): Promise<CustomFood[]>` (celles qui ont `recipe`, ordre `fr`) ; `deleteRecipe(id: string): Promise<void>`
  (= `deleteCustomFood`).

- [ ] **Step 1: Write the failing tests** (`recipeMath.test.ts`), avec pâtes 500 g (kcal 350, prot 12, gluc 70, lip 1.5),
  bœuf 400 g (kcal 170, prot 20, gluc 0, lip 5), sauce 300 g (kcal 40, prot 1.5, gluc 7, lip `null`) :
  - `poids : brut sans poids cuit, cuit sinon` — `rawGrams` = 1200 ; `recipeWeight({items})` = 1200 ;
    avec `cookedGrams: 2100` = 2100.
  - `pour 100 g : total ÷ poids × 100` — cuit 2100 : kcal `(1750 + 680 + 120) / 21` arrondi à 2 décimales = 121.43 ;
    prot `(60 + 80 + 4.5) / 21` = 6.88.
  - `une valeur absente partout reste vide, présente chez certains : leur somme` — lip = `(7.5 + 20) / 21` = 1.31 ;
    une recette dont aucun ingrédient n'a de lipides → `fat: null`.
  - `missingValues` — `[{ foodName: 'Sauce', keys: ['fat'] }]`.
  - `partGrams` — 2100 g et 6 parts → 350 ; sans parts → `null` ; 1000 g et 3 parts → 333.
- [ ] **Step 2:** Run `npx vitest run src/recipes/recipeMath.test.ts` — Expected: FAIL (module absent).
- [ ] **Step 3: Implement** `recipeMath.ts` (arrondi `round2` comme `scaleNutrients` ; additionner avec
  `scaleNutrients` de chaque ingrédient).
- [ ] **Step 4: Write the failing tests** (`recipesRepo.test.ts`, `resetDb`) :
  - `saveRecipe crée l'aliment, ses valeurs et la portion « 1 part »` — renvoie `custom:<id>` ; la ligne a `name`
    rogné et coupé à 60, `per100` = `recipePer100`, `recipe` copié ; `portions` contient `{ foodRef, name: '1 part', grams: 350 }`.
  - `modifier : même id, portion recalculée ; sans parts, portion retirée` — 6 → 4 parts : une seule portion
    « 1 part », 525 g ; puis sans `servings` : plus de portion « 1 part ». Une autre portion de l'aliment reste.
  - `les repas déjà notés ne changent pas` — une entrée ajoutée avec l'ancienne valeur garde son `per100`.
  - `listRecipes ne rend que les recettes` ; `deleteRecipe` retire l'aliment et ses portions.
  - `un ingrédient supprimé ensuite : la recette garde sa copie` — `deleteCustomFood(ingrédient)` puis
    `listRecipes()[0].recipe.items` inchangé.
  - Dans `foodsRepo.test.ts` : `listCustomFoodsWithoutBarcode n'offre pas les recettes`.
- [ ] **Step 5:** Run `npx vitest run src/recipes src/foods/foodsRepo.test.ts` — Expected: FAIL.
- [ ] **Step 6: Implement** `recipesRepo.ts` : une transaction `rw` sur `customFoods` et `portions` ; retirer les portions
  nommées `PART_NAME` de cet aliment puis en ajouter une si `partGrams` ; puis le filtre `!f.recipe` dans
  `listCustomFoodsWithoutBarcode`.
- [ ] **Step 7:** Run `npx vitest run src/recipes src/foods` — Expected: PASS.
- [ ] **Step 8: Commit** `feat: recettes : calculs et enregistrement comme aliment`

### Task 2: Formulaire de recette et « Mes recettes »

**Files:**
- Create: `src/recipes/RecipeEditor.tsx`, `src/recipes/RecipesSection.tsx`
- Modify: `src/nutrition/NutritionPage.tsx` (édition `{ kind: 'recipe' }`, section au-dessus de « Mes aliments »),
  `src/foods/MyFoods.tsx` (sans recettes), `src/foods/AddFoodFlow.tsx` (prop `exclude?: FoodRef`)
- Test: `src/recipes/RecipeEditor.test.tsx`, `src/recipes/RecipesSection.test.tsx`

**Interfaces:**
- Consumes: Task 1 en entier.
- Produces: `RecipeEditor({ recipe, onDone }: { recipe: CustomFood | 'new'; onDone: () => void })` ;
  `RecipesSection({ onEdit }: { onEdit: (r: CustomFood | 'new') => void })` ; `AddFoodFlow` accepte `exclude?: FoodRef`
  (cet aliment n'apparaît ni dans la recherche, ni dans les favoris, ni dans les récents).

Textes fixés :
- Titres : « Nouvelle recette » / « Modifier la recette ». Champs : « Nom » (`maxLength` 60), « Poids une fois cuit (g, facultatif) »,
  « Nombre de parts (facultatif) » ; grammes d'un ingrédient : `aria-label` « Grammes de <nom> ».
- Section « Ingrédients », bouton « + Ingrédient », bouton « Retirer <nom> » (✕).
- Aide sous le poids : « Pèse le plat fini. Sans poids, on prend celui des ingrédients (<fmtInt(brut)> g). »
- Résumé : « Pour 100 g : <kcal> kcal · <prot> g prot. · <gluc> g gluc. · <lip> g lip. » ; avec parts :
  « Par part (<g> g) : <kcal> kcal · <prot> g prot. » ; valeurs arrondies à l'unité ; une valeur vide s'écrit « ? ».
- Valeurs manquantes : « Valeurs incomplètes, comptées 0 : « Sauce » (lipides). » (plusieurs : séparées par « , »,
  noms des valeurs : protéines, glucides, lipides).
- Erreurs : « Entre un poids entre 1 et 20 000 g. » (poids cuit ou grammes) ; « Entre un nombre entier de parts entre 1 et 50. ».
- Boutons : « Annuler », « Enregistrer », « Supprimer la recette » ; confirmation
  « Supprimer « <nom> » ? Tes repas déjà notés ne changent pas. ».
- Section : titre « Mes recettes », ligne « <nom> » + « <kcal> kcal / 100 g » (+ « · 1 part = <g> g »)
  (+ « · valeurs incomplètes »), boutons « Modifier <nom> » / « Supprimer <nom> », bouton « Créer une recette » ;
  vide : « Un plat maison ? Crée sa recette une fois, puis ajoute-le à tes repas en grammes ou en parts. ».

- [ ] **Step 1: Write the failing tests** (`RecipeEditor.test.tsx`, CIQUAL simulé comme `SavedMealsSection.test.tsx`) :
  - `créer une recette : ingrédients, poids cuit, parts, résumé puis enregistrement` — deux ingrédients ajoutés par
    « + Ingrédient » ; poids 2100, parts 6 ; le résumé montre « Par part (350 g) » ; « Enregistrer » → `listRecipes()`
    a la recette, `onDone` appelé.
  - `Enregistrer grisé : nom vide, aucun ingrédient, poids 0 ou 25000, parts 2,5 ou 60, grammes effacés` — chaque
    cas avec son message ; le résumé ne montre jamais « NaN » ni « Infinity ».
  - `Annuler n'écrit rien` — après ajout d'un ingrédient, « Annuler » : `db.customFoods.count()` = 0.
  - `valeurs incomplètes signalées` — ingrédient perso sans lipides : le texte exact ci-dessus.
  - `la recette ne se propose pas comme son propre ingrédient` — en modification, la recherche de son nom ne la montre pas.
  - `double toucher sur Enregistrer : une seule recette`.
  - `supprimer avec confirmation` — refus : rien ; accord : l'aliment n'existe plus.
- [ ] **Step 2:** Run `npx vitest run src/recipes/RecipeEditor.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** `RecipeEditor` (brouillon en état local ; `AddFoodFlow` avec `exclude` ; `saveRecipe` dans
  `run`) et la prop `exclude` d'`AddFoodFlow` (filtrer `all` avant tout le reste).
- [ ] **Step 4: Write the failing tests** (`RecipesSection.test.tsx`) :
  - `liste des recettes avec kcal / 100 g et la part` — « Bolognaise » : texte « 1 part = 350 g ».
  - `sans recette : la phrase d'invitation et le bouton`.
  - `Mes aliments ne montre plus les recettes` (rendu de `MyFoodsSection`).
  - `Nutrition › Repas : Modifier ouvre le formulaire de recette, pas celui d'aliment` (rendu de `NutritionPage`).
- [ ] **Step 5:** Run `npx vitest run src/recipes src/foods src/nutrition` — Expected: FAIL puis, après
  l'implémentation de `RecipesSection`, du filtre et du branchement, PASS.
- [ ] **Step 6: Commit** `feat: formulaire de recette et section Mes recettes`

### Task 3: Journée type : données et Aujourd'hui

**Files:**
- Modify: `src/db/types.ts`, `src/db/db.ts` (version 5, `dayTemplates: 'id'`, `DATA_TABLES`), `src/backup/backup.ts`
  (`SCHEMA_VERSION = 5`), `src/journal/TodayPage.tsx` (emplacement `dayActions`), `src/app/TodayScreen.tsx`
- Create: `src/dayTemplates/dayTemplatesRepo.ts`, `src/dayTemplates/DayTemplateActions.tsx`
- Test: `src/dayTemplates/dayTemplatesRepo.test.ts`, `src/dayTemplates/DayTemplateActions.test.tsx`,
  `src/db/db.test.ts`, `src/backup/backup.test.ts`

**Interfaces:**
- Produces (types) : `DayTemplateMeal { name: string; time: string; items: SavedMealItem[] }` ;
  `DayTemplate { id: string; name: string; meals: DayTemplateMeal[] }`.
- Produces (repo) : `listDayTemplates(): Promise<DayTemplate[]>` (ordre `fr`) ;
  `findDayTemplateByName(name: string): Promise<DayTemplate | undefined>` (comparaison `normalizeText`) ;
  `saveDayAsTemplate(date: string, name: string): Promise<string>` (remplace la journée type de même nom, même id) ;
  `applyDayTemplate(id: string, date: string): Promise<void>` ; `renameDayTemplate(id, name)` ; `deleteDayTemplate(id)` ;
  `dayTemplateTotals(t: DayTemplate): NutrientTotals`.
- Produces (Aujourd'hui) : `TodayExtensions.dayActions?: (ctx: { date: string; hasFood: boolean }) => ReactNode`,
  rendu sous « + Nouveau repas » (et sous le formulaire de nouveau repas quand il est ouvert) ;
  `DayTemplateActions({ date, hasFood }: { date: string; hasFood: boolean })`.

Algorithme de `applyDayTemplate` (une transaction `rw` sur `dayTemplates`, `meals`, `entries`) : lire les repas du jour ;
pour chaque repas de la journée type, dans l'ordre, prendre le premier repas du jour de même nom (`normalizeText`) pas
encore utilisé, sinon créer `{ date, name, time }` ; y ajouter ses aliments (copies, `createdAt` via `nextCreatedAt()`).

Textes fixés : boutons « Remettre une journée type » (s'il en existe), « Enregistrer cette journée » (si `hasFood`) ;
invite « Nom de la journée type » (proposé « Journée type ») ; « Remplacer « <nom> » par cette journée ? » ;
« Ta journée a déjà des aliments : ceux de « <nom> » s'y ajoutent. Continuer ? » ; dans la liste, chaque journée :
bouton « <nom> » + « <n> repas · <kcal> kcal · <prot> g prot. ».

- [ ] **Step 1: Write the failing tests** (`dayTemplatesRepo.test.ts`) :
  - `enregistrer une journée copie les repas qui ont des aliments` — trois repas dont un vide : deux repas copiés avec
    nom, heure et aliments.
  - `même nom (accents et majuscules) : remplacée, même id` — « journee type » après « Journée type ».
  - `remettre : repas de même nom réutilisés une fois, les autres créés à leur heure` — journée type Petit-déjeuner,
    Collation 10:00, Collation 16:00 ; jour avec un « collation » : il reçoit la première, la seconde est créée à 16:00,
    Petit-déjeuner créé ; les entrées sont des copies.
  - `remettre sur un autre jour que celui enregistré` — date différente : rien n'est écrit sur la date d'origine.
  - `un aliment ou une recette supprimés ensuite : la journée type se remet quand même` (copies).
  - `dayTemplateTotals` — kcal et protéines additionnés.
  - `db.test.ts` : version 5, test « une base v4 passe en v5 » ; `backup.test.ts` : schemaVersion 5, la sauvegarde
    emporte les journées types, une sauvegarde de version 4 se restaure sans journée type.
- [ ] **Step 2:** Run `npx vitest run src/dayTemplates src/db src/backup` — Expected: FAIL.
- [ ] **Step 3: Implement** types, version 5, `DATA_TABLES`, `SCHEMA_VERSION`, `dayTemplatesRepo.ts`.
- [ ] **Step 4: Write the failing tests** (`DayTemplateActions.test.tsx`, rendu via `TodayScreen` sur `#/?d=2026-12-10`
  ou la route d'Aujourd'hui) :
  - `sans journée type ni aliment : aucun des deux boutons`.
  - `Enregistrer cette journée : demande le nom, puis l'enregistre` (`window.prompt` simulé) ; nom existant → confirmation
    de remplacement, refus → rien.
  - `Remettre une journée type sur un jour vide : sans confirmation, les repas apparaissent`.
  - `jour avec des aliments : confirmation d'abord ; refus → rien`.
  - `double toucher sur une journée type : appliquée une seule fois`.
- [ ] **Step 5:** Run `npx vitest run src/dayTemplates src/journal` — Expected: FAIL puis PASS après l'emplacement
  `dayActions` et `DayTemplateActions` (un seul `useInFlight` pour les deux actions).
- [ ] **Step 6: Commit** `feat: journée type : enregistrer une journée et la remettre en un toucher`

### Task 4: Nutrition › Repas : « Journées types »

**Files:**
- Create: `src/dayTemplates/DayTemplatesSection.tsx`
- Modify: `src/nutrition/NutritionPage.tsx` (section au-dessus de « Repas enregistrés »)
- Test: `src/dayTemplates/DayTemplatesSection.test.tsx`

**Interfaces:**
- Consumes: `listDayTemplates`, `dayTemplateTotals`, `renameDayTemplate`, `deleteDayTemplate`, `useTargets`.

Textes fixés : titre « Journées types » ; par journée : nom, « Petit-déjeuner, Déjeuner, … » (noms des repas joints par
« , »), « <kcal> kcal · <prot> g prot. (hors compléments) », et avec des cibles « cible <kcal> kcal · <prot> g prot. » ;
boutons « Renommer » / « Supprimer » ; confirmation « Supprimer « <nom> » ? Les jours déjà notés ne changent pas. » ;
vide : « Enregistre une journée depuis Aujourd'hui pour la remettre en un toucher. ».

- [ ] **Step 1: Write the failing tests** : `liste avec repas, total hors compléments et cible` ; `sans cible : pas de
  ligne cible` ; `renommer et supprimer` ; `vide : la phrase`.
- [ ] **Step 2:** Run `npx vitest run src/dayTemplates/DayTemplatesSection.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** la section et son branchement.
- [ ] **Step 4:** Run `npx vitest run` — Expected: PASS (toute la suite).
- [ ] **Step 5: Commit** `feat: Journées types dans Nutrition › Repas`

### Task 5: De bout en bout et construction

**Files:**
- Create: `e2e/recipes.spec.ts`

- [ ] **Step 1: Write the e2e test** `recette à 6 parts ajoutée au déjeuner, journée enregistrée puis remise le
  lendemain (320 px)` — Nutrition › Repas › « Créer une recette » ; nom « Bolognaise maison » ; deux ingrédients de
  CIQUAL ; poids cuit 2100, 6 parts ; Enregistrer ; « Mes recettes » montre « 1 part = 350 g » ; Aujourd'hui :
  « + Nouveau repas » « Déjeuner », ajouter « Bolognaise maison » en « 1 part » ; « Enregistrer cette journée »
  (invite acceptée) ; jour suivant ; « Remettre une journée type » ; le Déjeuner apparaît avec « Bolognaise maison » ;
  aucune page ne défile à l'horizontale (formulaire de recette, Aujourd'hui, Nutrition › Repas).
- [ ] **Step 2:** Run `npx playwright test e2e/recipes.spec.ts --trace off` — Expected: PASS (sinon corriger le code des
  tâches 1 à 4, pas le test).
- [ ] **Step 3:** `npx tsc --noEmit` sans erreur ; `npm run build` réussit.
- [ ] **Step 4:** Run `npx vitest run` et `npx playwright test --trace off` — Expected: tout passe.
- [ ] **Step 5: Commit** `test: recette et journée type de bout en bout à 320 px`
