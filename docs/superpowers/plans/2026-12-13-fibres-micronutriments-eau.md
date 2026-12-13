# Fibres, micronutriments et eau — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Suivre fibres, sucres, sel, 8 vitamines et minéraux (en % des repères ANSES) et l'eau bue, sans changer les jours passés.

**Architecture:** Les valeurs pour 100 g (`Nutrients`) gagnent des clés facultatives (`fiber`, `sugars`, `salt`, groupe `micros`) et une liste `partial` posée par les recettes ; elles voyagent dans toutes les copies existantes. Le fichier CIQUAL passe de 6 à 17 colonnes. L'eau vit dans une nouvelle table Dexie (v6) ; une page « Détail du jour » lit les totaux et les repères.

**Tech Stack:** Vite 8, React 19, TypeScript, Dexie 4 + dexie-react-hooks, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-fibres-micronutriments-eau-design.md`

## Global Constraints

- Copies partout : rien de ce qui est déjà noté ne change ; les données existantes n'ont pas les nouvelles clés (absent = non renseigné, comme `null`).
- Français, tutoiement, écran de 320 px, cibles de toucher de 44 px ; jamais de rouge ni de mot « carence ».
- Teneurs CIQUAL : « traces » et « < x » → 0 ; « - » ou vide → non renseigné (`parseTeneur` inchangé).
- Repères : fibres 30 g ; sel 5 g au plus ; sucres sans repère ; ANSES 2021 — calcium 1 000 mg jusqu'à 24 ans (avant 18 ans aussi), 950 mg ensuite ; fer 11 mg ; magnésium 380 mg (homme) / 300 mg (femme) ; potassium 3 500 mg ; zinc 11,7 mg / 9,3 mg ; vitamine D 15 µg ; vitamine C 110 mg ; vitamine B12 4 µg.
- Eau : boutons « − 25 cl », « + 25 cl », « + 50 cl » ; bornes 0 à 20 L par jour ; pas de garde de double toucher, aucun toucher perdu.
- Cible d'eau : champ « Eau par jour (L, facultatif) » du profil ; sinon 35 ml/kg de la dernière pesée arrondi à 0,1 L ; sinon 2,5 L.
- Base Dexie version 6, sauvegarde version 6 ; une sauvegarde v5 se restaure sans eau.
- Tests unitaires : `npx vitest run <fichier>` ; type : `npx tsc --noEmit` ; bout en bout : `npx playwright test --trace off` (construit l'appli).

## Review Focus

1. Données anciennes (entrées, recettes, repas enregistrés, sauvegardes) sans les nouvelles clés : jamais de `NaN`, toujours « non renseigné » — tests en tâche 1 (`sumOptional` sur un `per100` à 4 clés) et tâche 2 (ligne CIQUAL à 6 colonnes).
2. Trois touchers d'eau très rapides : 750 ml, aucun perdu — test en tâche 4 (`Promise.all`).
3. Eau à 100 ml puis « − 25 cl » : 0, jamais négatif ; 20 L plafonne — tests en tâche 4.
4. Recette dans une recette : la marque « partielle » d'un ingrédient se propage — test en tâche 1.
5. Changer de jour sur Aujourd'hui : l'eau et les fibres affichées sont celles du jour affiché — test en tâche 5.

---

### Task 1: Valeurs facultatives, marque « partielle » et recettes

**Files:**
- Modify: `src/db/types.ts`, `src/nutrition/nutrients.ts`, `src/recipes/recipeMath.ts`
- Test: `src/nutrition/nutrients.test.ts`, `src/recipes/recipeMath.test.ts`

**Interfaces:**
- Produces (in `src/db/types.ts`):
  - `export const MICRO_KEYS = ['calcium','iron','magnesium','potassium','zinc','vitD','vitC','vitB12'] as const` ; `export type MicroKey = typeof MICRO_KEYS[number]`
  - `export const EXTRA_KEYS = ['fiber','sugars','salt'] as const` ; `export type ExtraKey = typeof EXTRA_KEYS[number]`
  - `export type DetailKey = ExtraKey | MicroKey` ; `export type PartialKey = 'protein' | 'carbs' | 'fat' | DetailKey`
  - `Nutrients` gagne `fiber?: number | null; sugars?: number | null; salt?: number | null; micros?: Partial<Record<MicroKey, number | null>>; partial?: PartialKey[]`
  - `Profile` gagne `waterMl?: number`
- Produces (in `src/nutrition/nutrients.ts`):
  - `valueOf(n: Nutrients, k: PartialKey): number | null` (absent → `null`)
  - `scaleNutrients` garde la même signature ; met à l'échelle chaque clé présente (`round2`), garde `partial`, n'ajoute aucune clé absente.
  - `sumNutrients` : `incomplete` devient vrai aussi quand un élément a `protein`, `carbs` ou `fat` dans `partial`.
  - `export interface OptionalTotal { total: number; known: boolean; incomplete: boolean }`
  - `sumOptional(items: Nutrients[], k: DetailKey): OptionalTotal` — `known` : au moins un élément a la valeur ; `incomplete` : un élément ne l'a pas ou l'a dans `partial` ; `total` en `round2`.
- Produces (in `src/recipes/recipeMath.ts`): `recipePer100` remplit aussi les 11 nouvelles valeurs et `partial` (clé présente seulement si non vide).

- [ ] **Step 1: Tests qui échouent**

```ts
// nutrients.test.ts
test('mise à l’échelle des nouvelles valeurs, marque gardée, rien ajouté', () => {
  expect(scaleNutrients({ kcal: 100, protein: 10, carbs: null, fat: 1, fiber: 4, salt: null, micros: { iron: 2, vitD: null }, partial: ['fiber'] }, 50))
    .toStrictEqual({ kcal: 50, protein: 5, carbs: null, fat: 0.5, fiber: 2, salt: null, micros: { iron: 1, vitD: null }, partial: ['fiber'] })
  expect(scaleNutrients({ kcal: 100, protein: 10, carbs: 0, fat: 1 }, 50)).toStrictEqual({ kcal: 50, protein: 5, carbs: 0, fat: 0.5 })
})
test('sumOptional : absent = non renseigné, compté 0', () => {
  expect(sumOptional([{ kcal: 1, protein: 1, carbs: 1, fat: 1 }], 'fiber')).toEqual({ total: 0, known: false, incomplete: true })
  expect(sumOptional([{ kcal: 1, protein: 1, carbs: 1, fat: 1, fiber: 3 }, { kcal: 1, protein: 1, carbs: 1, fat: 1 }], 'fiber')).toEqual({ total: 3, known: true, incomplete: true })
  expect(sumOptional([{ kcal: 1, protein: 1, carbs: 1, fat: 1, micros: { iron: 1.5 } }, { kcal: 1, protein: 1, carbs: 1, fat: 1, micros: { iron: 2 } }], 'iron')).toEqual({ total: 3.5, known: true, incomplete: false })
  expect(sumOptional([{ kcal: 1, protein: 1, carbs: 1, fat: 1, fiber: 2, partial: ['fiber'] }], 'fiber')).toEqual({ total: 2, known: true, incomplete: true })
})
test('sumNutrients : une macro partielle rend le total incomplet', () => {
  expect(sumNutrients([{ kcal: 10, protein: 1, carbs: 1, fat: 1, partial: ['protein'] }]).incomplete).toBe(true)
  expect(sumNutrients([{ kcal: 10, protein: 1, carbs: 1, fat: 1, partial: ['fiber'] }]).incomplete).toBe(false)
})
// recipeMath.test.ts
test('recette : nouvelles valeurs additionnées, marquées partielles si un ingrédient ne les a pas', () => {
  const items = [
    { foodRef: 'ciqual:1', foodName: 'A', grams: 100, per100: { kcal: 100, protein: 10, carbs: 10, fat: 1, fiber: 4, micros: { iron: 2 } } },
    { foodRef: 'custom:x', foodName: 'B', grams: 100, per100: { kcal: 50, protein: 5, carbs: 5, fat: 1 } },
  ]
  const p = recipePer100({ items })
  expect(p.fiber).toBe(2); expect(p.micros?.iron).toBe(1); expect(p.sugars).toBeNull(); expect(p.micros?.vitD).toBeNull()
  expect(p.partial).toEqual(['fiber', 'iron'])
})
test('recette dans une recette : la marque partielle se propage', () => {
  const inner = { foodRef: 'custom:r', foodName: 'R', grams: 100, per100: { kcal: 100, protein: 10, carbs: 10, fat: 1, fiber: 2, partial: ['fiber' as const] } }
  const full = { foodRef: 'ciqual:1', foodName: 'A', grams: 100, per100: { kcal: 100, protein: 10, carbs: 10, fat: 1, fiber: 4 } }
  expect(recipePer100({ items: [inner, full] }).partial).toEqual(['fiber'])
})
test('recette : macro manquante dans un ingrédient → partielle', () => {
  const items = [
    { foodRef: 'ciqual:1', foodName: 'A', grams: 100, per100: { kcal: 100, protein: 10, carbs: 10, fat: 1 } },
    { foodRef: 'ciqual:2', foodName: 'Sel', grams: 1, per100: { kcal: 0, protein: null, carbs: 0, fat: 0 } },
  ]
  expect(recipePer100({ items }).partial).toEqual(['protein'])
})
```

- [ ] **Step 2:** `npx vitest run src/nutrition src/recipes/recipeMath.test.ts` → FAIL (`sumOptional` absent, `partial` absent).
- [ ] **Step 3:** Implémenter les interfaces ci-dessus. Ordre de `partial` : `protein, carbs, fat` puis `EXTRA_KEYS` puis `MICRO_KEYS`. Dans `recipePer100`, une valeur qu'aucun ingrédient n'a → `null` (non partielle) ; `micros` toujours présent avec les 8 clés ; un ingrédient avec la clé dans son `partial` rend la valeur partielle. Les tests existants de `recipeMath` qui comparent `recipePer100` en entier passent à `toMatchObject` sur les 4 macros.
- [ ] **Step 4:** `npx vitest run src/nutrition src/recipes && npx tsc --noEmit` → PASS, aucune erreur.
- [ ] **Step 5:** Commit `feat: valeurs facultatives (fibres, sucres, sel, vitamines) et marque « partielle » des recettes`.

### Task 2: Table CIQUAL à 17 colonnes

**Files:**
- Modify: `scripts/ciqual/parse.ts`, `scripts/ciqual/__fixtures__/{const,compo}.xml`, `src/foods/types.ts`, `src/foods/foodsRepo.ts`, `public/ciqual-foods.json`
- Test: `scripts/ciqual/parse.test.ts`, `src/foods/foodsRepo.test.ts`

**Interfaces:**
- Consumes: `MICRO_KEYS`, `EXTRA_KEYS` (Task 1).
- Produces: `CiqualRow = [code, name, kcal, protein, carbs, fat, fiber, sugars, salt, calcium, iron, magnesium, potassium, zinc, vitD, vitC, vitB12]` (les 11 dernières `number | null`) ; `rowToFood` remplit `fiber`, `sugars`, `salt`, `micros` (8 clés) quand la ligne a 17 colonnes, rien de plus pour une ligne de 6.
- `CIQUAL_CONSTITUENTS` gagne, noms exacts : `fiber: 'Fibres alimentaires (g/100 g)'`, `sugars: 'Sucres (g/100 g)'`, `salt: 'Sel chlorure de sodium (g/100 g)'`, `calcium: 'Calcium (mg/100 g)'`, `iron: 'Fer (mg/100 g)'`, `magnesium: 'Magnésium (mg/100 g)'`, `potassium: 'Potassium (mg/100 g)'`, `zinc: 'Zinc (mg/100 g)'`, `vitD: 'Vitamine D (µg/100 g)'`, `vitC: 'Vitamine C (mg/100 g)'`, `vitB12: 'Vitamine B12 (µg/100 g)'`.

- [ ] **Step 1:** Ajouter les 11 constituants à `const.xml` (codes 34100, 32000, 10004, 10200, 10260, 10120, 10190, 10300, 52100, 55100, 56600) et, dans `compo.xml`, pour l'aliment 9811 : fibres `1,9`, sucres `traces`, sel `-`, fer `< 0,5`, vitamine D sans ligne. Tests :

```ts
test('valeurs converties', () => {
  const f = buildCiqualFile(fixtures, '2020')
  expect(f.foods.find((r) => r[0] === 9811)).toEqual([9811, 'Pâtes sèches, cuites', 157, 5.51, null, 0, 1.9, 0, null, null, 0, null, null, null, null, null, null])
})
// foodsRepo.test.ts
test('rowToFood : 17 colonnes → nouvelles valeurs ; 6 colonnes → 4 valeurs seulement', () => {
  expect(rowToFood([1, 'A', 100, 1, 2, 3, 4, 5, 0.1, 10, 1, 20, 300, 1.5, 0.2, 6, 0.3]).per100).toStrictEqual({
    kcal: 100, protein: 1, carbs: 2, fat: 3, fiber: 4, sugars: 5, salt: 0.1,
    micros: { calcium: 10, iron: 1, magnesium: 20, potassium: 300, zinc: 1.5, vitD: 0.2, vitC: 6, vitB12: 0.3 },
  })
  expect(rowToFood([1, 'A', 100, 1, 2, 3] as unknown as CiqualRow).per100).toStrictEqual({ kcal: 100, protein: 1, carbs: 2, fat: 3 })
})
```

- [ ] **Step 2:** `npx vitest run scripts/ciqual src/foods/foodsRepo.test.ts` → FAIL.
- [ ] **Step 3:** Implémenter (`buildCiqualFile` ajoute les 11 valeurs, `?? null`).
- [ ] **Step 4:** `npx vitest run scripts/ciqual src/foods` → PASS.
- [ ] **Step 5:** Refaire le fichier : `npm run ciqual:convert -- /tmp/claude-0/-home-user-Sport/a32df08f-aec9-5454-919b-ed35c2fd684d/scratchpad/ciqual2025-src 2025`. Expected : « 3341 aliments écrits » ; `wc -c public/ciqual-foods.json` entre 370 000 et 410 000 ; `node -e "const f=require('./public/ciqual-foods.json');console.log(f.foods.every(r=>r.length===17))"` → `true`.
- [ ] **Step 6:** `npx vitest run && npx tsc --noEmit` → tout vert. Commit `feat: table CIQUAL avec fibres, sucres, sel et 8 vitamines et minéraux`.

### Task 3: Aliment perso, scan, ajout d'aliment et résumé de recette

**Files:**
- Modify: `src/foods/CustomFoodForm.tsx`, `src/foods/foodsRepo.ts`, `src/scan/openFoodFacts.ts`, `src/foods/AddFoodFlow.tsx`, `src/recipes/RecipeEditor.tsx`
- Test: `src/foods/CustomFoodForm.test.tsx`, `src/foods/foodsRepo.test.ts`, `src/scan/openFoodFacts.test.ts`, `src/scan/ScannedFoodStep.test.tsx`, `src/foods/AddFoodFlow.test.tsx`, `src/recipes/RecipeEditor.test.tsx`

**Interfaces:**
- Consumes: `Nutrients` (Task 1).
- Produces: `saveCustomFood` accepte `per100: { kcal; protein; carbs; fat: number; fiber?: number | null; sugars?: number | null; salt?: number | null }` et n'enregistre pas une clé facultative vide ; `SavedCustomFood.per100` et `FoodPrefill.per100` gagnent ces trois clés ; `OffPrefill.per100` gagne `fiber`, `sugars`, `salt` (`fiber_100g`, `sugars_100g`, `salt_100g`, bornes 0–100 ; fibres et sucres au dixième, sel au centième).

- [ ] **Step 1: Tests qui échouent**
  - Formulaire : libellés exacts « Fibres (g / 100 g, facultatif) », « Sucres (g / 100 g, facultatif) », « Sel (g / 100 g, facultatif) » après « Lipides ». Vides : enregistrement permis, `per100` sans `fiber`. « 0 » accepté. « abc » dans Fibres : bouton grisé. Modifier un aliment à code-barres et vider ses fibres : code gardé, `fiber` absent.
  - Scan : un produit avec `fiber_100g: 6.04, sugars_100g: 12.3, salt_100g: 0.0325` → champs « 6 », « 12,3 », « 0,03 » ; un produit sans fibres → champ Fibres vide, sans « à compléter », bouton actif une fois les macros remplies.
  - Ajout d'aliment : en-tête « 113 kcal / 100 g · 7 g prot. · 3 g fibres » pour un aliment à `fiber: 3` ; sans `fiber`, pas de « fibres » ; aperçu à 300 g contient « · 9 g fibres ».
  - Recette : résumé « Pour 100 g : … g lip. · 3 g fibres » quand les ingrédients ont des fibres ; sans fibres connues, rien.
- [ ] **Step 2:** `npx vitest run src/foods src/scan src/recipes` → FAIL sur les nouveaux tests.
- [ ] **Step 3:** Implémenter. Le préremplissage remplit aussi les trois champs vides ; `todo()` ne s'applique qu'au nom et aux 4 macros. `parseOffProduct` : `hasValue` reste calculé sur les 4 macros. Mettre à jour les tests d'Open Food Facts qui comparent `per100` en entier.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → tout vert.
- [ ] **Step 5:** Commit `feat: fibres, sucres et sel dans l'aliment perso, le scan et l'ajout d'aliment`.

### Task 4: Eau — table, cible, carte et champ du profil

**Files:**
- Create: `src/water/waterRepo.ts`, `src/water/WaterCard.tsx`
- Modify: `src/db/types.ts` (`WaterRow`), `src/db/db.ts`, `src/backup/backup.ts`, `src/profile/ProfilePage.tsx`, `src/app/styles.css`
- Test: `src/water/waterRepo.test.ts`, `src/water/WaterCard.test.tsx`, `src/db/db.test.ts`, `src/backup/backup.test.ts`, `src/profile/ProfilePage.test.tsx`

**Interfaces:**
- Consumes: `Profile.waterMl` (Task 1), `latestWeighIn()`.
- Produces:
  - `export interface WaterRow { date: string; ml: number }` ; `db.water` (`version(6).stores({ water: 'date' })`), dans `DATA_TABLES` ; `SCHEMA_VERSION = 6`.
  - `WATER_MAX_ML = 20000` ; `getWaterMl(date: string): Promise<number>` (0 sans ligne) ; `addWater(date: string, deltaMl: number): Promise<number>` — transaction `rw` sur `db.water`, borne 0–20 000, renvoie la nouvelle quantité.
  - `waterTargetMl(manualMl: number | undefined, latestKg: number | undefined): number` ; `useWaterTargetMl(): number | undefined`.
  - `fmtLiters(ml: number): string` (fr-FR, 2 décimales au plus : 1250 → « 1,25 », 2600 → « 2,6 »).
  - `<WaterCard date={string} />`.

- [ ] **Step 1: Tests qui échouent**

```ts
test('trois ajouts simultanés : aucun perdu', async () => {
  await Promise.all([addWater('2026-12-13', 250), addWater('2026-12-13', 250), addWater('2026-12-13', 500)])
  expect(await getWaterMl('2026-12-13')).toBe(1000)
})
test('bornes 0 et 20 L', async () => {
  await addWater('2026-12-13', 100); expect(await addWater('2026-12-13', -250)).toBe(0)
  expect(await addWater('2026-12-13', 25000)).toBe(20000)
})
test.each([[undefined, undefined, 2500], [undefined, 74, 2600], [3000, 74, 3000], [undefined, 71.4, 2500]])('cible %s / %s kg → %s ml', (m, kg, ml) => expect(waterTargetMl(m, kg)).toBe(ml))
```

  - Carte : titre « Eau », « 0 / 2,5 L » sans pesée ; « + 25 cl » deux fois puis « − 25 cl » → « 0,25 / 2,5 L » ; « − 25 cl » désactivé à 0 ; cible 3 L saisie au profil → « / 3 L ».
  - Base : `db.verno` vaut 6 ; une sauvegarde v5 se restaure avec une table d'eau vide ; aller-retour d'une sauvegarde v6 garde l'eau.
  - Profil : champ « Eau par jour (L, facultatif) » ; « 3,2 » puis sortie du formulaire complet → `waterMl: 3200` ; vidé → `waterMl` absent ; « 0,2 » ou « 11 » → profil non enregistré (bornes 0,5–10 L).
- [ ] **Step 2:** `npx vitest run src/water src/db src/backup src/profile` → FAIL.
- [ ] **Step 3:** Implémenter. Cible : `manualMl ?? (kg ? Math.round(kg * 35 / 100) * 100 : 2500)`. Carte : `<section className="card water-card">`, `<h2>Eau</h2>`, montant à droite, trois boutons de 44 px en ligne (`.water-buttons`, tiennent à 320 px) ; aucune garde de double toucher ; libellés « − 25 cl » (signe U+2212), « + 25 cl », « + 50 cl ».
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → tout vert.
- [ ] **Step 5:** Commit `feat: compteur d'eau et cible d'eau du profil`.

### Task 5: Aujourd'hui (fibres, eau, lien) et page « Détail du jour »

**Files:**
- Create: `src/nutrition/references.ts`, `src/journal/DayDetailPage.tsx`
- Modify: `src/journal/journalRepo.ts`, `src/journal/TodayPage.tsx`, `src/app/router.ts`, `src/app/App.tsx`, `src/app/styles.css`
- Test: `src/nutrition/references.test.ts`, `src/journal/DayDetailPage.test.tsx`, `src/journal/TodayPage.test.tsx`

**Interfaces:**
- Consumes: `sumOptional`, `DetailKey`, `MICRO_KEYS` (Task 1) ; `WaterCard` (Task 4) ; `ageFromBirthDate` (`src/lib/dates`).
- Produces:
  - `FIBER_TARGET_G = 30`, `SALT_MAX_G = 5` ; `microReferences(p: { sex: Sex; birthDate: string } | undefined, today: Date): Record<MicroKey, number> | null` ; `MICRO_LABELS: Record<MicroKey, { label: string; unit: 'mg' | 'µg' }>` (Calcium, Fer, Magnésium, Potassium, Zinc, Vitamine D, Vitamine C, Vitamine B12).
  - `dayItemsOf(entries: Entry[], intakes: SupplementIntake[]): Nutrients[]` (repris par `dayTotalsOf`).
  - `ROUTES.dayDetail = '/aujourdhui/detail'` ; `<DayDetailPage date={string} />`, retour vers `#/aujourdhui?d=<date>` (ou `#/aujourdhui` pour aujourd'hui).

- [ ] **Step 1: Tests qui échouent**

```ts
test.each([['male', '2003-01-01', 1000, 380, 11.7], ['female', '1990-01-01', 950, 300, 9.3], ['male', '2010-01-01', 1000, 380, 11.7]])(
  'repères %s né le %s', (sex, birth, ca, mg, zn) => {
    const r = microReferences({ sex: sex as Sex, birthDate: birth }, new Date('2026-12-13T12:00:00'))!
    expect([r.calcium, r.magnesium, r.zinc, r.iron, r.potassium, r.vitD, r.vitC, r.vitB12]).toEqual([ca, mg, zn, 11, 3500, 15, 110, 4])
  })
test('calcium : 950 mg à 25 ans', () => expect(microReferences({ sex: 'male', birthDate: '2001-12-13' }, new Date('2026-12-13T12:00:00'))!.calcium).toBe(950))
test('sans profil : pas de repères', () => expect(microReferences(undefined, new Date())).toBeNull())
```

  - Aujourd'hui : un repas avec 200 g d'un aliment à `fiber: 9` → « Fibres 18 / 30 g » ; un deuxième aliment sans fibres → « Fibres 18 / 30 g* » et la note « * certaines valeurs non renseignées sont comptées 0 » ; seulement des aliments sans fibres → « Fibres non renseignées » ; jour vide → « Fibres 0 / 30 g » ; carte Eau présente avant la carte des compléments ; lien « Détail du jour › » vers `#/aujourdhui/detail?d=<date>` ; passer au jour précédent → eau et fibres de ce jour-là.
  - Détail : profil homme, 100 g d'un aliment à `micros.iron: 5.5` → ligne « Fer » « 5,5 / 11 mg » « 50 % » ; un aliment sans fer en plus → « Fer* » et « * certains aliments n'ont pas cette valeur : comptés 0. » ; aucun aliment avec vitamine D → « non renseigné » ; complément coché relié à un aliment à `micros.vitC: 100` (50 g) → « Vitamine C » 50 mg ; sans profil → pas de « % », message « Renseigne ton profil pour voir les repères. » ; pied « Repères ANSES 2021 pour un homme de ton âge. Hors gélules de vitamines et minéraux. » ; jour vide → « Rien de noté ce jour-là. » ; sel « 4,2 g » avec « repère : 5 g au plus » ; sucres sans repère ; 150 % → barre pleine, « 150 % » affiché.
- [ ] **Step 2:** `npx vitest run src/nutrition/references.test.ts src/journal` → FAIL.
- [ ] **Step 3:** Implémenter. Ligne des fibres dans `section.card.summary`, après les anneaux ou les kcal, avant la note ; la note s'affiche si `totals.incomplete` ou si les fibres sont incomplètes et connues. Valeurs : `fmtInt` pour les fibres d'Aujourd'hui ; dans le détail, entier à partir de 100, sinon une décimale au plus (fr-FR) ; % = `Math.round(total / repère * 100)` ; barre `.bar` / `.bar-fill` à `min(100, %)` de large, couleur d'accent. Ordre du détail : « Fibres, sucres, sel » (Fibres, Sucres, Sel) puis « Vitamines et minéraux » dans l'ordre de `MICRO_KEYS`.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → tout vert.
- [ ] **Step 5:** Commit `feat: fibres et eau sur Aujourd'hui, page « Détail du jour »`.

### Task 6: Bout en bout à 320 px

**Files:**
- Create: `e2e/fibres-eau.spec.ts`

- [ ] **Step 1:** Parcours à 320 px de large : renseigner le profil (sexe Homme, date de naissance, taille) ; ajouter à un repas un aliment CIQUAL riche en fibres et en fer (recherche « lentille ») et lire « g fibres » dans l'en-tête de la quantité ; sur Aujourd'hui, lire « Fibres » et un nombre ; toucher « + 25 cl » deux fois puis « − 25 cl » et lire « 0,25 » ; ouvrir « Détail du jour › », lire la ligne « Fer » avec un « % » ; vérifier qu'aucune page ne défile à l'horizontale.
- [ ] **Step 2:** `npx playwright test --trace off` → tous les tests passent (le nouveau compris).
- [ ] **Step 3:** Commit `test: fibres, eau et détail du jour de bout en bout à 320 px`.

## Vérifications finales

- `npx vitest run` → tout vert ; `npx tsc --noEmit` → aucune erreur ; `npx playwright test --trace off` → tout vert.
- Captures à 390 px de large (deviceScaleFactor 2) : Aujourd'hui (fibres + eau), Détail du jour, formulaire d'aliment perso, en-tête de quantité.
