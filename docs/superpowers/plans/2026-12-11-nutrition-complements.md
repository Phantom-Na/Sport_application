# Nutrition : sous-onglets Repas et Compléments Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** L'onglet Nutrition a deux sous-onglets, Repas (repas enregistrés + Mes aliments) et Compléments (liste de
compléments, reliables à un aliment). Le Journal de bord a une carte « Compléments du jour » à cocher, et les prises
reliées comptent dans les totaux du jour et des 7 jours.

**Architecture:** Deux nouvelles tables Dexie (version 3) : `supplements` (la liste) et `supplementIntakes` (le carnet
des prises, copie figée du complément à la coche, identifiant `date|supplementId`). Une seule fonction pure,
`dayTotalsOf(entries, intakes)`, donne le total d'un jour au Journal, à `dayTotals` et aux 7 jours. La page
`NutritionPage` porte le sélecteur de sous-onglets et prend toute la page pour les formulaires (aliment ou complément).

**Tech Stack:** React 19, TypeScript, Dexie 4 (`useLiveQuery`), Vitest + Testing Library (jsdom, fake-indexeddb), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-11-nutrition-complements-design.md`

## Global Constraints

- Textes en français, tutoiement, copiés de la conception à la lettre (section « Textes exacts » et sections 4).
- Adresses : `/nutrition` (Repas), `/nutrition/complements` (Compléments) ; `/repas` et `/reglages/aliments` mènent à
  `/nutrition` (URL remplacée). L'onglet Nutrition reste allumé sur les deux.
- Dexie **version 3** : `supplements: 'id, order'`, `supplementIntakes: 'id, date, [date+supplementId]'` ; sauvegarde
  `SCHEMA_VERSION = 3`, les deux tables dans `DATA_TABLES`.
- Une prise par complément et par jour : id `${date}|${supplementId}`. Une prise est une copie figée ; modifier ou
  supprimer un complément (ou son aliment) ne change aucune prise.
- Jour « noté » (7 jours) : au moins une ligne de repas **ou** une prise reliée à un aliment.
- Calculs des prises : `scaleNutrients` / `sumNutrients` ; nombres via `fmtInt`, grammes via `fmtGrams`.
- 320 px sans défilement horizontal ; boutons et cases ≥ 44 px ; flèches ↑ ↓ en `button.square` (44 px).
- Aucune ligne de prise dans « Récents », dans un repas ni dans un repas enregistré. Aucun identifiant de modèle dans le code.

## Review Focus

1. Aliment relié dont les macros sont inconnues (`protein: null`) : lignes sans « prot. », et l'astérisque « * certaines
   valeurs non renseignées sont comptées 0 » au Journal → tests Task 4 et Task 5.
2. Nom ou dose longs à 320 px (« Multivitamines et minéraux complet · 2 gélules ») : le texte passe à la ligne, flèches et
   cases restent dans l'écran → test e2e Task 6.
3. Complément renommé ou relié autrement après avoir été coché aujourd'hui : la ligne cochée garde nom et calories figés
   → test Task 5.
4. Double toucher rapide sur une case : une seule prise → test Task 1 (deux `takeSupplement` en parallèle).
5. « Relier à un aliment » puis « Terminé » sans choisir, ou « Annuler » après avoir relié : rien n'est enregistré
   → test Task 4.

---

### Task 1: Données, base v3, sauvegarde v3, dépôt des compléments

**Files:**
- Modify: `src/db/types.ts`, `src/db/db.ts`, `src/db/db.test.ts`
- Modify: `src/backup/backup.ts`, `src/backup/backup.test.ts`
- Create: `src/supplements/supplementsRepo.ts`, `src/supplements/supplementsRepo.test.ts`

**Interfaces:**
- Produces (types): `SupplementFood { foodRef: FoodRef; foodName: string; grams: number; per100: Nutrients }`;
  `Supplement { id: string; name: string; dose?: string; order: number; food?: SupplementFood }`;
  `SupplementIntake { id: string; date: string; supplementId: string; name: string; dose?: string;
  food?: { foodName: string; grams: number; per100: Nutrients }; takenAt: number }`.
- Produces (`db.ts`): `db.supplements: EntityTable<Supplement,'id'>`, `db.supplementIntakes: EntityTable<SupplementIntake,'id'>`.
- Produces (`supplementsRepo.ts`):
  `listSupplements(): Promise<Supplement[]>` (par `order`) ;
  `saveSupplement(input: { id?: string; name: string; dose?: string; food?: SupplementFood }): Promise<string>` (nom et
  dose rognés, dose vide → absente, `food` absent → champ absent ; nouveau → `order` = max + 1, 0 si liste vide ;
  modification → garde son `order`) ;
  `deleteSupplement(id: string): Promise<void>` (ne touche pas aux prises) ;
  `moveSupplement(id: string, dir: -1 | 1): Promise<void>` (échange `order` avec le voisin ; sans effet aux bouts) ;
  `intakeId(date: string, supplementId: string): string` ; `listIntakes(date: string): Promise<SupplementIntake[]>`
  (par `takenAt`) ; `takeSupplement(date: string, s: Supplement): Promise<void>` (transaction rw : déjà là → rien,
  sinon ajoute la copie figée sans `foodRef`) ; `untakeSupplement(date: string, supplementId: string): Promise<void>`.

- [ ] **Step 1: Write the failing tests**

`supplementsRepo.test.ts` (avec `beforeEach(resetDb)`) :

```ts
const whey: SupplementFood = { foodRef: 'custom:w', foodName: 'Whey (Marque)', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } }

test('ajout en fin de liste, ordre, déplacements', async () => {
  const a = await saveSupplement({ name: ' Créatine ', dose: '5 g' })
  const b = await saveSupplement({ name: 'Whey', dose: ' ', food: whey })
  expect((await listSupplements()).map((s) => [s.name, s.dose, s.order])).toEqual([['Créatine', '5 g', 0], ['Whey', undefined, 1]])
  await moveSupplement(b, -1)
  expect((await listSupplements()).map((s) => s.id)).toEqual([b, a])
  await moveSupplement(b, -1)
  expect((await listSupplements()).map((s) => s.id)).toEqual([b, a])
})

test('une seule prise par jour, même en double toucher', async () => {
  await saveSupplement({ name: 'Whey', food: whey })
  const [s] = await listSupplements()
  await Promise.all([takeSupplement('2026-12-11', s), takeSupplement('2026-12-11', s)])
  const intakes = await listIntakes('2026-12-11')
  expect(intakes).toHaveLength(1)
  expect(intakes[0]).toMatchObject({ id: intakeId('2026-12-11', s.id), supplementId: s.id, name: 'Whey', food: { foodName: 'Whey (Marque)', grams: 30 } })
  expect(intakes[0].food).not.toHaveProperty('foodRef')
  await untakeSupplement('2026-12-11', s.id)
  expect(await listIntakes('2026-12-11')).toEqual([])
})

test('modifier ou supprimer un complément ne change pas ses prises', async () => {
  const id = await saveSupplement({ name: 'Whey', dose: '1 shaker', food: whey })
  await takeSupplement('2026-12-10', (await listSupplements())[0])
  await saveSupplement({ id, name: 'Whey isolat', food: { ...whey, grams: 50 } })
  expect((await listIntakes('2026-12-10'))[0]).toMatchObject({ name: 'Whey', dose: '1 shaker', food: { grams: 30 } })
  await deleteSupplement(id)
  expect(await listSupplements()).toEqual([])
  expect(await listIntakes('2026-12-10')).toHaveLength(1)
})

test('modifier sans aliment retire le champ food', async () => {
  const id = await saveSupplement({ name: 'Whey', food: whey })
  await saveSupplement({ id, name: 'Whey' })
  expect((await listSupplements())[0]).not.toHaveProperty('food')
})
```

`db.test.ts` : le test v1 → v2 attend désormais `db.verno` 3 ; nouveau test « une base v2 existante passe en v3 sans
perdre ses repas » (ouvre une `Dexie('sport')` aux stores v1 + v2, ajoute un repas et une séance-modèle, ferme, rouvre
`db` : `db.verno` 3, repas et séance intacts, `await db.supplements.count()` 0) ; `DATA_TABLES` contient
`supplements` et `supplementIntakes`.

`backup.test.ts` : le test séances attend `schemaVersion` 3 ; nouveau test « compléments et prises font l'aller-retour »
(export → `parseBackup` → `resetDb` → `importReplaceAll` → `toEqual` sur les deux tables) ; nouveau test « une sauvegarde
de version 2 se restaure sans compléments » (un complément présent avant, sauvegarde v2 avec un repas → 0 complément,
0 prise, 1 repas).

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/supplements src/db src/backup`
Expected: FAIL (module `./supplementsRepo` introuvable, `verno` 2, `schemaVersion` 2).

- [ ] **Step 3: Implement** types, `this.version(3).stores({ supplements: 'id, order', supplementIntakes: 'id, date, [date+supplementId]' })`,
`DATA_TABLES` (+2), `SCHEMA_VERSION = 3`, et `supplementsRepo.ts` selon les signatures ci-dessus (`intakeId` →
`` `${date}|${supplementId}` ``, `takenAt: Date.now()`, `saveSupplement` en `put` de l'objet complet).

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/supplements src/db src/backup && npx tsc --noEmit`
Expected: PASS, aucune erreur de type.

- [ ] **Step 5: Commit** — `feat: compléments et carnet des prises en base (version 3), sauvegarde au format 3`

---

### Task 2: Total d'un jour avec les prises, 7 jours

**Files:**
- Modify: `src/journal/journalRepo.ts`, `src/journal/journalRepo.test.ts`
- Modify: `src/week/weekSummary.ts`, `src/week/weekSummary.test.ts`

**Interfaces:**
- Consumes: `listIntakes`, `takeSupplement`, `saveSupplement` (Task 1).
- Produces: `dayTotalsOf(entries: Entry[], intakes: SupplementIntake[]): NutrientTotals` (dans `journalRepo.ts` ; les
  prises sans `food` ne comptent pas) ; `dayTotals(date)` et `loadWeek(endDate)` l'utilisent.

- [ ] **Step 1: Write the failing tests**

```ts
// journalRepo.test.ts
test('dayTotalsOf additionne lignes de repas et prises reliées', () => {
  const entry = { id: 'e', mealId: 'm', foodRef: 'ciqual:1', foodName: 'Riz', grams: 200, per100: { kcal: 130, protein: 2.5, carbs: 28, fat: 0.3 }, createdAt: 1 } as Entry
  const whey = { id: 'i1', date: '2026-12-11', supplementId: 's1', name: 'Whey', food: { foodName: 'Whey', grams: 30, per100: { kcal: 390, protein: 80, carbs: 6, fat: 5 } }, takenAt: 1 }
  const crea = { id: 'i2', date: '2026-12-11', supplementId: 's2', name: 'Créatine', takenAt: 2 }
  expect(dayTotalsOf([entry], [whey, crea])).toMatchObject({ kcal: 377, protein: 29, incomplete: false })
})
test('dayTotals compte les prises du jour', async () => { /* saveSupplement Whey relié 30 g, takeSupplement('2026-12-03') → dayTotals('2026-12-03').kcal 117 */ })

// weekSummary.test.ts (dans describe('loadWeek'))
test('une prise reliée rend le jour noté, une créatine seule non', async () => {
  // Whey relié 30 g (390 kcal / 100 g, 80 g prot.) pris le 2026-12-01 ; Créatine sans aliment prise le 2026-12-02
  const week = await loadWeek('2026-12-03')
  expect(week[4]).toEqual({ date: '2026-12-01', kcal: 117, protein: 24, logged: true })
  expect(week[5]).toEqual({ date: '2026-12-02', kcal: 0, protein: 0, logged: false })
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/journal/journalRepo.test.ts src/week/weekSummary.test.ts`
Expected: FAIL (`dayTotalsOf` n'existe pas ; le jour du 1er non noté).

- [ ] **Step 3: Implement** `dayTotalsOf` (`sumNutrients` sur les lignes et `scaleNutrients(i.food.per100, i.food.grams)`
des prises reliées), `dayTotals` via `listIntakes(date)`, `loadWeek` : noté si `entries.length > 0 || intakes.some((i) => i.food)`.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/journal src/week`
Expected: PASS.

- [ ] **Step 5: Commit** — `feat: les prises reliées comptent dans le total du jour et les 7 jours`

---

### Task 3: Adresses, page Nutrition et sous-onglet Repas

**Files:**
- Modify: `src/app/router.ts`, `src/app/App.tsx`, `src/app/TabBar.tsx`, `src/app/nav.tsx`, `src/settings/SettingsPage.tsx`, `src/app/styles.css`
- Create: `src/nutrition/NutritionPage.tsx`, `src/nutrition/NutritionPage.test.tsx`
- Move: `src/savedMeals/SavedMealsPage.tsx` → `SavedMealsSection.tsx` (+ son test) ; `src/foods/MyFoodsPage.tsx` → `MyFoods.tsx` (+ son test)
- Modify tests: `src/app/App.test.tsx`, `src/app/AppProgrammeError.test.tsx` (si besoin), `src/settings/SettingsPage.test.tsx`

**Interfaces:**
- Produces (`router.ts`): `ROUTES.nutrition = '/nutrition'`, `ROUTES.supplements = '/nutrition/complements'` ;
  `ROUTES.meals` et `ROUTES.myFoods` disparaissent ; `REDIRECTS: Record<string, string>` = `{ '/repas': ROUTES.nutrition,
  '/reglages/aliments': ROUTES.nutrition }`, appliqué par `parse` au chemin.
- Produces: `NutritionPage({ tab }: { tab: 'repas' | 'complements' })` ; `SavedMealsSection()` (contenu actuel, sous un
  `<h2>Repas enregistrés</h2>`, sans `PageHeader`) ; `MyFoodsSection({ onEdit }: { onEdit: (f: CustomFood | 'new') => void })`
  (`<h2>Mes aliments</h2>`, sans `BackLink`) ; `FoodEditor({ food, onDone }: { food: CustomFood | 'new'; onDone: () => void })`
  (la page formulaire actuelle : `<main className="page">`, titre « Nouvel aliment » / « Modifier l'aliment »).
- `NutritionPage` : état `editing: { kind: 'food'; food: CustomFood | 'new' } | { kind: 'supplement'; supplement: Supplement | 'new' } | null` ;
  s'il est posé, rend seulement l'éditeur (le cas `supplement` est branché en Task 4) ; sinon `PageHeader title="Nutrition"
  from={chemin du sous-onglet}`, puis `<nav className="subtabs" aria-label="Sous-onglets Nutrition">` avec deux liens
  « Repas » (`#/nutrition`) et « Compléments » (`#/nutrition/complements`), l'actif en `className="active"` et
  `aria-current="page"`, puis le contenu du sous-onglet. App rend `<NutritionPage key={tab} tab={tab} />`.

- [ ] **Step 1: Write the failing tests**

`App.test.tsx` :

```ts
test.each([['#/repas'], ['#/reglages/aliments']])('ancienne adresse %s → Nutrition › Repas', async (hash) => {
  location.hash = hash
  render(<App />)
  expect(await screen.findByRole('heading', { level: 2, name: 'Mes aliments' })).toBeInTheDocument()
  expect(location.hash).toBe('#/nutrition')
  expect(screen.getByRole('link', { name: 'Nutrition' })).toHaveAttribute('aria-current', 'page')
})
test('sous-onglet Compléments : onglet Nutrition allumé, sous-onglet actif, roue qui y ramène', async () => {
  location.hash = '#/nutrition/complements'
  render(<App />)
  const tabs = await screen.findByRole('navigation', { name: 'Sous-onglets Nutrition' })
  expect(within(tabs).getByRole('link', { name: 'Compléments' })).toHaveAttribute('aria-current', 'page')
  expect(within(tabs).getByRole('link', { name: 'Repas' })).not.toHaveAttribute('aria-current')
  expect(screen.getByRole('link', { name: 'Nutrition' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Réglages' })).toHaveAttribute('href', '#/reglages?retour=%2Fnutrition%2Fcomplements')
})
```

Mettre à jour : la ligne `['#/repas', '#/reglages?retour=%2Frepas']` devient `['#/nutrition', '#/reglages?retour=%2Fnutrition']` ;
l'onglet Nutrition mène à `#/nutrition`.

`NutritionPage.test.tsx` : sur `tab="repas"`, les titres de niveau 2 sont, dans l'ordre, « Repas enregistrés » puis
« Mes aliments » ; « Créer un aliment » ouvre « Nouvel aliment » à la place de la page (le sélecteur disparaît), et
« Annuler » ramène les deux sections. Les tests de `MyFoods.test.tsx` rendent `<NutritionPage tab="repas" />` (au
lieu de `MyFoodsPage`) et gardent leurs assertions.

`SettingsPage.test.tsx` : le test « lien Mes aliments » devient « pas de ligne Mes aliments »
(`queryByRole('link', { name: 'Mes aliments' })` nul) ; retirer `'#/reglages/aliments'` du `test.each` « revient à
Réglages » ; le retour `#/repas` devient `#/nutrition`.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/app src/nutrition src/settings src/foods src/savedMeals`
Expected: FAIL (pas de sous-onglets, pas de redirection).

- [ ] **Step 3: Implement** le routage (`REDIRECTS` dans `parse` ; dans `App`, un `useEffect` qui fait
`history.replaceState(null, '', '#' + here)` quand le chemin brut de `location.hash` est une clé de `REDIRECTS`),
`onMainScreen` et `RETURNABLE` sur `ROUTES.nutrition` (et ses sous-chemins), `TabBar` sur `ROUTES.nutrition`, la ligne
« Mes aliments » retirée des Réglages, les déplacements de fichiers (`git mv`) et `NutritionPage`. Styles : `.subtabs`
(grille 2 colonnes, `gap: 8px`, liens `min-height: 44px`, arrondis 22 px, bordure `--border-strong`, actif en
`--accent` / `--accent-contrast`), comme dans les maquettes.

- [ ] **Step 4: Run to verify they pass**

Run: `npx tsc --noEmit && npx vitest run`
Expected: PASS, suite complète verte.

- [ ] **Step 5: Commit** — `feat: Nutrition en deux sous-onglets, Mes aliments quitte les Réglages`

---

### Task 4: Sous-onglet Compléments et formulaire

**Files:**
- Create: `src/supplements/format.ts`, `src/supplements/SupplementsSection.tsx`, `src/supplements/SupplementEditor.tsx`, `src/supplements/Supplements.test.tsx`
- Modify: `src/nutrition/NutritionPage.tsx`, `src/app/styles.css`

**Interfaces:**
- Consumes: Task 1 (repo, types), Task 3 (`NutritionPage` et son état `editing`), `AddFoodFlow({ onAdd, onClose })` inchangé.
- Produces (`format.ts`): `kcalProt(n: Nutrients): string` → « 117 kcal · 24 g prot. » (sans « · … prot. » si
  `protein === null`) ; `supplementNutrients(food: { grams: number; per100: Nutrients }): Nutrients`.
- Produces: `SupplementsSection({ onEdit }: { onEdit: (s: Supplement | 'new') => void })`,
  `SupplementEditor({ supplement, onDone }: { supplement: Supplement | 'new'; onDone: () => void })`.

Textes : ligne de liste `${foodName} ${fmtGrams(grams)} · ${kcalProt}` ; bloc relié du formulaire
`${foodName} · ${fmtGrams(grams)} — ${kcalProt}` ; titres « Nouveau complément » / « Modifier le complément » ; libellés
« Nom » (placeholder « Créatine »), « Dose » (placeholder « 5 g, 2 gélules… ») ; `<h2>Calories</h2>`. Le formulaire garde
`name`, `dose`, `food`, `linking` en état local ; « Relier à un aliment » / « Changer » ouvrent `AddFoodFlow` dont
`onAdd` pose `food` (copie `{ foodRef: f.ref, foodName: f.name, grams, per100: { ...f.per100 } }`) puis le ferme ;
« Ne plus compter » efface `food`. « Enregistrer » (désactivé si nom rogné vide) appelle `saveSupplement` puis `onDone`.

- [ ] **Step 1: Write the failing tests** (`Supplements.test.tsx`, Ciqual bouchonnée comme dans `SavedMealsSection.test.tsx`,
aliment perso `Whey (Marque)` à 390 kcal, 80 g prot. pour 100 g ; rendu `<NutritionPage tab="complements" />`)

```ts
test('liste vide, puis ajouter un complément relié à 30 g de whey', async () => {
  expect(await screen.findByText('Aucun complément pour l\'instant. Ajoute ceux que tu prends : créatine, whey, vitamines…')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter un complément' }))
  expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Nom'), 'Whey')
  await userEvent.type(screen.getByLabelText('Dose'), '1 shaker')
  expect(screen.getByText('Ne compte pas dans les calories.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Relier à un aliment' }))
  // recherche « whey », choix, 30 g, « Ajouter »
  expect(screen.queryByRole('dialog', { name: 'Ajouter un aliment' })).toBeNull()
  expect(screen.getByText('Whey (Marque) · 30 g — 117 kcal · 24 g prot.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  expect(await screen.findByRole('button', { name: 'Modifier Whey' })).toHaveTextContent('Whey (Marque) 30 g · 117 kcal · 24 g prot.')
})
test('Relier puis Terminé sans choisir, ou Annuler après avoir relié : rien ne change', async () => { /* complément Créatine existant sans aliment ; DB inchangée dans les deux cas */ })
test('Ne plus compter retire l\'aliment à l\'enregistrement', async () => { /* Whey relié → Modifier Whey → Ne plus compter → Enregistrer → pas de champ food */ })
test('réordonner : Monter et Descendre, désactivés aux bouts', async () => { /* Créatine, Whey : Monter Créatine désactivé, Descendre Whey désactivé ; Monter Whey → ordre Whey, Créatine */ })
test('supprimer avec confirmation', async () => {
  // confirm espionné : texte exact « Supprimer « Créatine » ? Les jours où tu l'as coché ne changent pas. » ; refus → reste ; accord → disparaît
})
test('aliment aux protéines inconnues : pas de « prot. »', () => {
  expect(kcalProt({ kcal: 117.4, protein: null, carbs: null, fat: null })).toBe('117 kcal')
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/supplements/Supplements.test.tsx`
Expected: FAIL (modules introuvables).

- [ ] **Step 3: Implement** `format.ts`, `SupplementsSection` (titre `<h2>Compléments alimentaires</h2>`, phrase d'intro,
`<ul className="list supp-list">` : un bouton `supp-open` `aria-label="Modifier {nom}"` contenant nom, « · dose »
(`.muted`), la ligne reliée en petit et un `›` ; puis ↑ ↓ `button.square` `aria-label="Monter {nom}"` /
`"Descendre {nom}"` ; bouton principal « Ajouter un complément » pleine largeur), `SupplementEditor` (« Supprimer ce
complément » en `button.danger` pleine largeur, seulement en modification ; boutons « Annuler » puis « Enregistrer »
en `.row`) et le cas `supplement` de `NutritionPage`. Styles : `.supp-list`, `.supp-open`, `.supp-main`, `.supp-link`
repris des maquettes (`min-width: 0` sur le texte pour qu'il passe à la ligne).

- [ ] **Step 4: Run to verify they pass**

Run: `npx tsc --noEmit && npx vitest run`
Expected: PASS.

- [ ] **Step 5: Commit** — `feat: sous-onglet Compléments, liste et formulaire avec aliment relié`

---

### Task 5: Carte « Compléments du jour » et totaux du Journal

**Files:**
- Create: `src/supplements/SupplementsDayCard.tsx`, `src/supplements/SupplementsDayCard.test.tsx`
- Modify: `src/journal/TodayPage.tsx`, `src/journal/TodayPage.test.tsx`, `src/app/styles.css`

**Interfaces:**
- Consumes: `listSupplements`, `listIntakes`, `takeSupplement`, `untakeSupplement` (Task 1), `dayTotalsOf` (Task 2), `kcalProt`, `supplementNutrients` (Task 4).
- Produces: `SupplementsDayCard({ date, intakes }: { date: string; intakes: SupplementIntake[] })`. `TodayPage` lit
  `listIntakes(date)` en direct, calcule `dayTotalsOf(entries, intakes)` et rend la carte juste après `section.summary`.

Règles : lignes = compléments dans l'ordre (cochée si une prise existe ; une ligne cochée affiche le nom, la dose et
« +{kcalProt} » **de la prise**), puis les prises dont le complément n'existe plus (par `takenAt`), cochées. En-tête
`<h2>Compléments du jour</h2>` et « {cochées} / {lignes} ». Carte absente si aucun complément et aucune prise. Case :
`<label className="supp-row">` contenant `<input type="checkbox" aria-label="{nom} pris">` ; cocher → `takeSupplement`,
décocher → `untakeSupplement`, sous `useInFlight`.

- [ ] **Step 1: Write the failing tests**

`TodayPage.test.tsx` (date `2026-11-20`, cibles posées comme dans les tests d'anneaux existants) :

```ts
test('cocher la whey fait bouger les anneaux et le Reste, sur un jour passé', async () => {
  // Whey relié (30 g, 390 kcal / 100 g) ; Créatine · 5 g sans aliment
  render(<TodayPage />)
  expect(await screen.findByText('0 / 2')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Whey pris' }))
  expect(await screen.findByText('1 / 2')).toBeInTheDocument()
  expect(screen.getByText('+117 kcal · 24 g prot.')).toBeInTheDocument()
  expect((await db.supplementIntakes.toArray())[0].date).toBe('2026-11-20')
  // la valeur de « Reste » baisse de 117 ; décocher la remet
})
test('ligne cochée figée : renommer après la coche ne change pas la ligne', async () => { /* coche Whey, saveSupplement({ id, name: 'Whey isolat', food: 50 g }) → la case s'appelle toujours « Whey pris », « +117 kcal · 24 g prot. » */ })
test('complément supprimé : sa ligne reste cochée à la fin, décocher la fait disparaître', async () => { /* … */ })
test('aucun complément et aucune prise : pas de carte', async () => {
  render(<TodayPage />)
  await screen.findByRole('button', { name: '+ Nouveau repas' })
  expect(screen.queryByRole('heading', { name: 'Compléments du jour' })).toBeNull()
})
test('prise reliée aux protéines inconnues : astérisque affiché', async () => {
  // aliment relié { kcal: 300, protein: null, carbs: null, fat: null } coché
  expect(await screen.findByText('* certaines valeurs non renseignées sont comptées 0')).toBeInTheDocument()
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/journal/TodayPage.test.tsx src/supplements`
Expected: FAIL (pas de carte).

- [ ] **Step 3: Implement** la carte, son branchement dans `TodayPage` et les styles `.supp-day`, `.supp-day-head`,
`.supp-count`, `.supp-row` (`min-height: 48px`) repris des maquettes.

- [ ] **Step 4: Run to verify they pass**

Run: `npx tsc --noEmit && npx vitest run`
Expected: PASS.

- [ ] **Step 5: Commit** — `feat: carte Compléments du jour dans le Journal, les prises reliées comptent`

---

### Task 6: De bout en bout à 320 px

**Files:**
- Create: `e2e/nutrition.spec.ts`

**Interfaces:**
- Consumes: tout ce qui précède. Base remplie comme `e2e/layout.spec.ts` (`indexedDB.open('sport')` après `page.goto('./')`),
  viewport 320 × 640 ; profil aux cibles 3100 kcal ; aliment perso `Shaker whey maison` (380 kcal, 78 g prot.) ;
  compléments `Créatine · 5 g` et `Multivitamines et minéraux complet · 2 gélules`.

- [ ] **Step 1: Write the tests**

```ts
test('Compléments : ajouter une whey reliée, puis la cocher dans le Journal', async ({ page }) => {
  // #/nutrition/complements : sélecteur et liste sans défilement horizontal (scrollWidth <= clientWidth),
  // liens du sélecteur, flèches et « Ajouter un complément » d'au moins 44 px de haut, flèches dans l'écran (x + largeur <= 320)
  // Ajouter « Whey » relié à 30 g de « Shaker whey maison » → ligne « Shaker whey maison 30 g · 114 kcal · 23 g prot. »
  // Journal (#/aujourdhui) : carte sans débordement, lignes ≥ 44 px ; cocher « Whey pris » → Reste passe de 3 100 à 2 986 (regex /2\D?986/)
})
test('ancienne adresse Mes aliments mène à Nutrition', async ({ page }) => {
  // ./#/reglages/aliments → l'URL finit par #/nutrition, titre « Mes aliments » visible
})
```

- [ ] **Step 2: Run**

Run: `npx playwright test --trace off`
Expected: PASS, y compris les tests existants (`layout.spec.ts` ouvre toujours `#/reglages/aliments`). Arrêter avant tout
serveur d'aperçu lancé à la main sur 4173.

- [ ] **Step 3: Commit** — `test: Nutrition et compléments de bout en bout à 320 px`
