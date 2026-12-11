# Scan de code-barres Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un bouton « Scanner » dans « Ajouter un aliment » lit le code-barres d'un produit (caméra ou numéro tapé), retrouve
l'aliment perso qui porte ce code, sinon cherche le produit sur Open Food Facts et préremplit « Créer un aliment ».

**Architecture:** Trois modules purs (`barcode.ts` : forme du code ; `openFoodFacts.ts` : requête et lecture ; dépôt des
aliments : champ `barcode`), un composant `Scanner` chargé à part (caméra + `barcode-detector` avec son `.wasm` servi par
l'appli), un composant `ScannedFoodStep` (formulaire prérempli, bandeaux, « Réessayer », rattachement), et trois étapes de
plus dans `AddFoodFlow`. Aucune nouvelle version Dexie.

**Tech Stack:** React 19, TypeScript, Dexie 4, `barcode-detector` 3.2.4 / `zxing-wasm` 3.1.7, Vite 8 + vite-plugin-pwa,
Vitest (jsdom), Playwright (Chromium, fausse caméra).

**Spec:** `docs/superpowers/specs/2026-12-11-scan-code-barres-design.md`

## Global Constraints

- Une seule requête réseau nouvelle : `https://world.openfoodfacts.org/api/v3/product/{code}?fields=product_name,product_name_fr,brands,nutriments,serving_quantity,serving_quantity_unit`,
  avec `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, **aucun en-tête ajouté**, délai max **8 s**. Jamais dans un test unitaire ni e2e (simulée).
- `barcode-detector` **3.2.4** et `zxing-wasm` **3.1.7** figés sans `^` ; `.wasm` servi par l'appli (`locateFile`), précaché
  par le service worker ; aucune requête vers jsDelivr ; scanner chargé seulement à sa première ouverture.
- Forme d'un code enregistré : chiffres seuls ; UPC-A → `0` + 12 chiffres ; UPC-E développé puis idem ; EAN-8 sur 8 chiffres.
  Un code n'appartient qu'à un aliment perso. Modifier un aliment garde son code.
- Pas de nouvelle version Dexie (`CustomFood.barcode?: string`, non indexé). Le scanner ne change jamais l'adresse.
- Caméra arrêtée dès qu'on quitte le scanner (code lu, « Retour », « Taper le numéro », « Terminé », appli en arrière-plan).
- Textes en français, tutoiement, copiés de la conception à la lettre. Boutons ≥ 44 px ; à moins de 360 px de large, le
  bouton « Scanner » ne garde que l'icône (nom accessible « Scanner un code-barres »).
- Aucune valeur d'Open Food Facts enregistrée sans passer par le formulaire. Aucun identifiant de modèle dans le code.

## Review Focus

1. Quitter le scanner par « Terminé » ou en passant l'appli en arrière-plan : la caméra s'éteint (pistes arrêtées), et se
   rallume au retour → tests Task 4.
2. Numéro tapé avec espaces, UPC-A à 12 chiffres, chiffre de contrôle faux → forme EAN-13 ou message d'erreur → tests Tasks 1 et 4.
3. Produit trouvé avec seulement des kJ, une valeur aberrante (lipides 250 g) ou en texte (« 12.5 ») → kJ convertis,
   aberrante laissée vide « à compléter », bouton grisé → tests Tasks 2 et 5.
4. « Réessayer » après « Pas de connexion » quand des champs sont déjà tapés → ce qui est tapé reste, seuls les champs vides
   se remplissent → test Task 5.
5. Code déjà porté par un autre aliment (enregistrement ou « C'est déjà un de mes aliments ») → le code passe au nouvel
   aliment et quitte l'ancien → tests Tasks 3 et 5.

---

### Task 1: Forme du code-barres

**Files:** Create `src/scan/barcode.ts`, `src/scan/barcode.test.ts`

**Interfaces:**
- Produces: `type BarcodeFormat = 'ean_13' | 'ean_8' | 'upc_a' | 'upc_e'` ; `checkDigitOk(digits: string): boolean` (GS1 mod 10,
  8/12/13 chiffres) ; `expandUpcE(upce: string): string | null` (8 chiffres → UPC-A 12 chiffres) ;
  `normalizeBarcode(raw: string, format: BarcodeFormat): string | null` (code lu par la caméra) ;
  `parseTypedBarcode(text: string): string | null` (espaces ignorés ; 8 → EAN-8, 12 → UPC-A, 13 → EAN-13 ; contrôle juste).

- [ ] **Step 1: Write the failing tests**

```ts
test('EAN-13, EAN-8, UPC-A, UPC-E', () => {
  expect(normalizeBarcode('3017620422003', 'ean_13')).toBe('3017620422003')
  expect(normalizeBarcode('96385074', 'ean_8')).toBe('96385074')
  expect(normalizeBarcode('036000291452', 'upc_a')).toBe('0036000291452')
  expect(expandUpcE('04252614')).toBe('042100005264')
  expect(normalizeBarcode('04252614', 'upc_e')).toBe('0042100005264')
  expect(normalizeBarcode('3017620422004', 'ean_13')).toBeNull()
  expect(normalizeBarcode('123', 'ean_13')).toBeNull()
})
test('numéro tapé', () => {
  expect(parseTypedBarcode(' 3017620 422003 ')).toBe('3017620422003')
  expect(parseTypedBarcode('036000291452')).toBe('0036000291452')
  expect(parseTypedBarcode('96385074')).toBe('96385074')
  for (const bad of ['3017620422004', '30176204', '301762042200a', '', '12345678901234']) expect(parseTypedBarcode(bad)).toBeNull()
})
```

- [ ] **Step 2:** Run `npx vitest run src/scan/barcode.test.ts` — Expected: FAIL (module introuvable).
- [ ] **Step 3: Implement.** Développement UPC-E (NS d1…d6 C), selon d6 :
  `0–2` → `NS d1 d2 d6 0000 d3 d4 d5 C` ; `3` → `NS d1 d2 d3 00000 d4 d5 C` ; `4` → `NS d1 d2 d3 d4 00000 d5 C` ;
  `5–9` → `NS d1 d2 d3 d4 d5 0000 d6 C` ; NS doit valoir 0 ou 1 ; le résultat doit passer `checkDigitOk`.
- [ ] **Step 4:** Run the same — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: forme et contrôle des codes-barres EAN et UPC`

---

### Task 2: Open Food Facts

**Files:** Create `src/scan/openFoodFacts.ts`, `src/scan/openFoodFacts.test.ts`

**Interfaces:**
- Produces: `interface OffPrefill { name: string; per100: { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null }; servingGrams: number | null }` ;
  `type LookupResult = { kind: 'found'; prefill: OffPrefill } | { kind: 'unknown' } | { kind: 'offline' } | { kind: 'down' }` ;
  `offUrl(code: string): string` ; `parseOffProduct(product: unknown): OffPrefill | null` (null : ni nom ni valeur utilisable) ;
  `lookupProduct(code: string, opts?: { fetchFn?: typeof fetch; timeoutMs?: number; isOnline?: () => boolean }): Promise<LookupResult>`
  (défauts : `fetch`, 8000, `() => navigator.onLine`).

Règles (conception, « Formulaire prérempli ») : nom = `product_name_fr` non vide sinon `product_name`, + ` (première marque)` si
`brands` et que le nom ne la contient pas (casse ignorée), espaces réduits, 80 caractères max ; kcal = `energy-kcal_100g`,
sinon `energy-kj_100g` ÷ 4,184, sinon `energy_100g` ÷ 4,184, arrondi à l'unité ; macros arrondies au dixième ; valeur reprise
si nombre ou texte numérique fini, ≥ 0, ≤ 100 (macros) / ≤ 900 (kcal), sinon `null` ; portion = `serving_quantity` entre 1 et
1000 avec unité `g`, `ml` ou absente, sinon `null`. Classement : `found` (200 + `status` `success`/`success_with_warnings` +
produit lisible) ; `unknown` (404, `result.id` `product_not_found`, ou produit sans nom ni valeur) ; `offline`
(`isOnline()` faux → **aucune requête** ; ou `fetch` rejeté hors délai) ; `down` (délai dépassé via `AbortController`,
429, 5xx, JSON illisible, autre statut).

- [ ] **Step 1: Write the failing tests** (réponses à la forme v3 réelle : `{ code, status, result: { id }, product: { … nutriments: { 'energy-kcal_100g': …, … } } }`)

```ts
test('nom FR, marque ajoutée, valeurs arrondies, portion', () => {
  expect(parseOffProduct({ product_name: 'Plain skyr', product_name_fr: ' Skyr  nature ', brands: "Siggi's, Arla",
    nutriments: { 'energy-kcal_100g': 63.4, proteins_100g: 11.04, carbohydrates_100g: 3.96, fat_100g: 0.2 }, serving_quantity: 150, serving_quantity_unit: 'g' }))
    .toEqual({ name: "Skyr nature (Siggi's)", per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 }, servingGrams: 150 })
})
test('marque déjà dans le nom, kJ seuls, valeurs aberrantes ou en texte, portion en oz', () => {
  const p = parseOffProduct({ product_name: 'Nutella Ferrero', brands: 'ferrero', serving_quantity: 1, serving_quantity_unit: 'oz',
    nutriments: { 'energy-kj_100g': 2252, proteins_100g: '6.3', carbohydrates_100g: -1, fat_100g: 250 } })
  expect(p).toEqual({ name: 'Nutella Ferrero', per100: { kcal: 538, protein: 6.3, carbs: null, fat: null }, servingGrams: null })
  expect(parseOffProduct({ nutriments: { energy_100g: 1674 } })?.per100.kcal).toBe(400)
  expect(parseOffProduct({ product_name: 'x'.repeat(120) })?.name).toHaveLength(80)
  expect(parseOffProduct({ brands: 'Marque', nutriments: {} })).toBeNull()
})
test('classement trouvé, inconnu, pas de connexion, panne', async () => { /* 200 success → found ; 200 success_with_warnings → found ;
  404 → unknown ; 200 { status: 'failure', result: { id: 'product_not_found' } } → unknown ; 200 produit vide → unknown ;
  isOnline false → offline et fetchFn jamais appelé ; fetchFn rejette TypeError → offline ; 429 et 503 → down ; json() rejette → down */ })
test('délai de 8 s dépassé → panne', async () => { /* vi.useFakeTimers ; fetchFn qui attend le signal d'abandon ; avance 8000 ms → down */ })
test('requête : adresse exacte, sans cookie, sans référent, sans en-tête', async () => {
  // fetchFn espion : appelé avec offUrl('3017620422003') et { credentials: 'omit', referrerPolicy: 'no-referrer', signal: expect.any(AbortSignal) }, sans clé headers
})
```

- [ ] **Step 2:** Run `npx vitest run src/scan/openFoodFacts.test.ts` — Expected: FAIL (module introuvable).
- [ ] **Step 3: Implement** selon les signatures et règles ci-dessus.
- [ ] **Step 4:** Run the same — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: recherche d'un produit sur Open Food Facts et lecture de ses valeurs`

---

### Task 3: Code-barres des aliments perso, « Mes aliments »

**Files:** Modify `src/db/types.ts`, `src/foods/foodsRepo.ts`, `src/foods/foodsRepo.test.ts`, `src/foods/MyFoods.tsx`, `src/foods/MyFoods.test.tsx`, `src/backup/backup.test.ts`

**Interfaces:**
- Produces: `CustomFood.barcode?: string` ; `saveCustomFood(input: { id?: string; name: string; per100: …; barcode?: string }): Promise<FoodRef>`
  (`barcode` donné → posé et retiré de tout autre aliment, même transaction ; absent → l'aliment garde celui qu'il avait) ;
  `findCustomFoodByBarcode(code: string): Promise<CustomFood | undefined>` ; `attachBarcode(id: string, code: string): Promise<void>`
  (même règle d'unicité) ; `removeBarcode(id: string): Promise<void>` ; `listCustomFoodsWithoutBarcode(): Promise<CustomFood[]>` (ordre alphabétique fr).
- `FoodEditor` : aliment avec code → `<p className="muted small">Code-barres {code}</p>` et bouton « Retirer le code » (immédiat).

- [ ] **Step 1: Write the failing tests**

`foodsRepo.test.ts` : « modifier un aliment garde son code » (save avec barcode, save sans barcode → code gardé) ; « un code
donné à un aliment quitte l'autre » (A porte le code, `saveCustomFood` de B avec ce code → A sans code ; puis `attachBarcode(A)`
→ B sans code) ; `findCustomFoodByBarcode` trouve / ne trouve pas ; `removeBarcode` ; `listCustomFoodsWithoutBarcode` trié
sans les aliments à code. `MyFoods.test.tsx` : « Modifier » d'un aliment à code affiche « Code-barres 3017620422003 » ;
« Enregistrer l'aliment » garde le code ; « Retirer le code » le retire et fait disparaître la ligne. `backup.test.ts` :
« un aliment à code-barres garde son code après sauvegarde et restauration » (même `SCHEMA_VERSION`, aucun changement de format).

- [ ] **Step 2:** Run `npx vitest run src/foods src/backup` — Expected: FAIL (le test de sauvegarde peut déjà passer : la
  sauvegarde recopie les lignes telles quelles ; il reste comme garde-fou).
- [ ] **Step 3: Implement** (le type d'abord ; `saveCustomFood` lit l'existant dans une transaction `rw` sur `customFoods`).
- [ ] **Step 4:** Run `npx tsc --noEmit && npx vitest run src/foods src/backup` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: un aliment perso peut porter un code-barres, Mes aliments sait le retirer`

---

### Task 4: Lecteur et écran du scanner

**Files:** Modify `package.json`, `package-lock.json`, `vite.config.ts` ; Create `src/scan/detector.ts`, `src/scan/Scanner.tsx`, `src/scan/Scanner.test.tsx` ; Modify `src/app/styles.css`

**Interfaces:**
- Consumes: `normalizeBarcode`, `parseTypedBarcode` (Task 1).
- Produces (`detector.ts`): `interface CodeDetector { detect(source: HTMLVideoElement): Promise<{ rawValue: string; format: string }[]> }` ;
  `createDetector(): Promise<CodeDetector>` — `prepareZXingModule({ overrides: { locateFile: (path, prefix) => path.endsWith('.wasm') ? wasmUrl : prefix + path } })`
  avec `import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'`, puis `new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })`
  importé de `barcode-detector/ponyfill`.
- Produces (`Scanner.tsx`, export **par défaut** pour `lazy`) : `Scanner({ onCode, onBack }: { onCode: (code: string) => void; onBack: () => void })`.

Comportement : `getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })` ;
`<video playsInline muted autoPlay>` ; lecture toutes les 200 ms quand `video.readyState >= 2` ; premier résultat dont
`normalizeBarcode` n'est pas nul → pistes arrêtées puis `onCode`. Pistes arrêtées aussi sur « Retour », « Taper le numéro »,
démontage et `visibilitychange` caché ; au retour visible en mode caméra, la caméra se rallume. Erreurs : `NotAllowedError`
ou `SecurityError` → refus ; pas de `mediaDevices` ou autre erreur → indisponible. Textes exacts : titre `<h2>Scanner un code-barres</h2>`,
« Ouverture de la caméra… », « Vise le code-barres, à une vingtaine de centimètres. », boutons « Taper le numéro » et « Retour »,
messages de refus et d'indisponibilité, « Réessayer la caméra », champ « Numéro du code-barres » (`inputMode="numeric"`),
bouton « Chercher », erreur « Ce numéro n'est pas valide : vérifie les chiffres sous le code-barres. ». Styles : `.scan-view`
(4:5, coins 16 px), `.scan-frame` (cadre d'accent, extérieur assombri), `.scan-hint`, `.scan-actions`, repris des maquettes.

- [ ] **Step 1: Install** `npm install --save-exact barcode-detector@3.2.4 zxing-wasm@3.1.7` ; `vite.config.ts` : `wasm` ajouté à `globPatterns`.
- [ ] **Step 2: Write the failing tests** (`vi.mock('./detector')` avec un faux `detect` piloté par le test ; `navigator.mediaDevices.getUserMedia`
  bouchonné, piste `{ stop: vi.fn() }` ; `HTMLMediaElement.prototype.play` et `readyState` (4) bouchonnés) :
  « code lu → onCode('3017620422003') une fois, piste arrêtée » ; « UPC-A lu → '0036000291452' » ; « code au contrôle faux ignoré,
  la lecture continue » ; « Retour arrête la caméra » ; « démontage arrête la caméra » ; « arrière-plan arrête, retour rallume »
  (`visibilityState` bouchonné + événement) ; « refus : message, saisie, Réessayer la caméra relance getUserMedia » ; « sans caméra :
  Caméra indisponible… » ; « saisie : ' 3017620 422003 ' + Chercher → onCode ; numéro faux → message » ; « Taper le numéro arrête la caméra ».
- [ ] **Step 3:** Run `npx vitest run src/scan/Scanner.test.tsx` — Expected: FAIL (module introuvable).
- [ ] **Step 4: Implement** `detector.ts`, `Scanner.tsx`, styles.
- [ ] **Step 5:** Run `npx tsc --noEmit && npx vitest run src/scan && npm run build` — Expected: PASS ; `dist/` contient `zxing_reader-*.wasm`
  et `dist/sw.js` le cite ; le scanner est dans un fichier JS à part (pas dans celui chargé au démarrage). L'adresse jsDelivr
  peut rester écrite dans la bibliothèque (valeur par défaut remplacée par `locateFile`) : le test e2e de Task 8 prouve
  qu'aucune requête n'y part.
- [ ] **Step 6: Commit** — `feat: écran du scanner, caméra et lecture des codes-barres servie par l'appli`

---

### Task 5: Formulaire après un scan

**Files:** Modify `src/foods/CustomFoodForm.tsx` ; Create `src/scan/ScannedFoodStep.tsx`, `src/scan/ScannedFoodStep.test.tsx` ; Modify `src/app/styles.css`

**Interfaces:**
- Consumes: `LookupResult`, `OffPrefill`, `lookupProduct` (Task 2) ; `saveCustomFood`, `attachBarcode`, `listCustomFoodsWithoutBarcode`, `customToFood`, `addPortion` (Task 3 et existant).
- Produces: `CustomFoodForm` reçoit en plus `barcode?: string` (passé à `saveCustomFood`), `prefill?: { name: string; per100: OffPrefill['per100'] }`
  (à chaque nouvel objet, remplit seulement les champs vides), `portionGrams?: number | null` (case cochée « Ajouter aussi la
  portion de {n} g » ; enregistrée → `addPortion(ref, '1 portion', n)`), `header?: ReactNode`, `footer?: ReactNode`. Avec
  `prefill`, un champ vide affiche « — à compléter » (`.todo`) dans son libellé.
- Produces: `ScannedFoodStep({ code, initial, lookup = lookupProduct, onSaved, onCancel }: { code: string; initial: LookupResult; lookup?: (code: string) => Promise<LookupResult>; onSaved: (food: Food) => void; onCancel: () => void })`.

Contenu : bandeau (`p.banner`) selon le résultat, textes exacts de la conception (trouvé, inconnu, pas de connexion,
panne) ; « Réessayer » pour pas de connexion et panne ; lien-bouton « C'est déjà un de mes aliments » s'il existe un aliment
perso sans code ; `<h2>Nouvel aliment</h2>` puis « Code-barres {code} » en petit ; le formulaire ; pour un produit trouvé,
« Données Open Food Facts, licence ODbL. » en bas. La vue « Lequel de tes aliments ? » (liste de boutons, « Retour ») cache
le formulaire sans le démonter (ce qui est tapé reste). Choisir un aliment → `attachBarcode` → `onSaved(customToFood(f))`.

- [ ] **Step 1: Write the failing tests**

```ts
test('produit trouvé : prérempli, à vérifier, portion, enregistré avec son code', async () => {
  // initial found : name "Skyr nature (Siggi's)", per100 { 63, 11, 4, 0.2 }, servingGrams 150
  // bandeau « Trouvé sur Open Food Facts. Vérifie les valeurs avec l'étiquette avant d'enregistrer. », « Code-barres 3017620422003 »,
  // « Données Open Food Facts, licence ODbL. », case « Ajouter aussi la portion de 150 g » cochée
  // Enregistrer l'aliment → db.customFoods a barcode '3017620422003', db.portions { name: '1 portion', grams: 150 }, onSaved({ source: 'custom', name: "Skyr nature (Siggi's)", … })
})
test('valeur manquante : « à compléter », bouton grisé jusqu'à la saisie', async () => { /* protein null → libellé /Protéines.*à compléter/, Enregistrer désactivé ; taper 11 → actif */ })
test('produit inconnu : formulaire vide avec le code', async () => { /* bandeau inconnu exact ; pas de mention ODbL ; enregistrer → barcode posé */ })
test('pas de connexion puis Réessayer : ce qui est tapé reste, le reste se remplit', async () => {
  // initial offline ; bandeau exact + « Réessayer » ; taper Nom « Mon skyr » ; lookup → found (Skyr…) ;
  // Nom reste « Mon skyr », Calories devient 63, bandeau « Trouvé… », case de portion présente
})
test('Réessayer qui échoue encore : rien ne change de ce qui est tapé', async () => { /* lookup → down ; bandeau panne ; Nom gardé */ })
test("C'est déjà un de mes aliments : liste des aliments sans code, rattachement", async () => {
  // aliments : « Whey » (sans code), « Barre » (avec un code) → la liste montre seulement « Whey » ; Retour garde le Nom tapé ;
  // choisir « Whey » → barcode posé sur Whey, onSaved(Whey) ; sans aliment sans code → le lien n'existe pas
})
test('Annuler : rien enregistré', async () => { /* onCancel appelé, db.customFoods vide */ })
```

- [ ] **Step 2:** Run `npx vitest run src/scan/ScannedFoodStep.test.tsx src/foods` — Expected: FAIL (module introuvable).
- [ ] **Step 3: Implement** (`CustomFoodForm` reste compatible : sans les nouvelles props, rien ne change ; `.todo` et `.check-row` repris des maquettes).
- [ ] **Step 4:** Run `npx tsc --noEmit && npx vitest run src/scan src/foods` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: formulaire prérempli après un scan, Réessayer et rattachement à un aliment existant`

---

### Task 6: « Scanner » dans « Ajouter un aliment »

**Files:** Modify `src/foods/AddFoodFlow.tsx`, `src/foods/AddFoodFlow.test.tsx`, `src/app/styles.css`

**Interfaces:**
- Consumes: `Scanner` (Task 4, `lazy(() => import('../scan/Scanner'))`), `findCustomFoodByBarcode`, `customToFood` (Task 3),
  `lookupProduct` (Task 2), `ScannedFoodStep` (Task 5).
- Étapes ajoutées : `'scan' | 'lookup' | 'scanned'` ; état `scanned: { code: string; result: LookupResult } | null`.

Recherche : `.search-row` = champ + bouton `.scan-btn` (`aria-label="Scanner un code-barres"`, icône code-barres des maquettes
+ `<span>Scanner</span>`, masqué visuellement sous 360 px). Code reçu : aliment perso à ce code → `pick` (quantité, sans
requête) ; sinon étape `lookup` (« Recherche du produit… » + code en `.scan-code`), `lookupProduct`, puis `scanned`.
`ScannedFoodStep.onSaved` → `pick` ; `onCancel` et `Scanner.onBack` → recherche.

- [ ] **Step 1: Write the failing tests** (`vi.mock('../scan/Scanner', …)` : faux scanner avec un bouton « code lu » qui
  appelle `onCode('3017620422003')` et « Retour » ; `vi.mock('../scan/openFoodFacts', …)` en gardant les types, `lookupProduct` espion)

  « bouton Scanner présent (nom accessible) » ; « code d'un aliment perso → quantité directe, aucune recherche Open Food Facts » ;
  « produit trouvé → formulaire prérempli → Enregistrer → quantité → Ajouter : onAdd(aliment perso, 150) et message « … ajouté (150 g). » » ;
  « Annuler le formulaire → recherche, rien enregistré » ; « Retour du scanner → recherche ».
- [ ] **Step 2:** Run `npx vitest run src/foods/AddFoodFlow.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** Run `npx tsc --noEmit && npx vitest run` — Expected: PASS, suite complète.
- [ ] **Step 5: Commit** — `feat: bouton Scanner dans Ajouter un aliment`

---

### Task 7: « À propos » et licences

**Files:** Modify `src/settings/AboutPage.tsx`, `src/settings/AboutPage.test.tsx` ; Create `src/scan/LICENSE-zxing` ;
Modify `docs/superpowers/specs/2026-12-03-*-design.md` (la conception du 3 décembre qui exclut le scan)

- [ ] **Step 1: Write the failing test** : « Tes données restent sur ce téléphone. Seul le scan d'un produit inconnu envoie
  son code-barres à Open Food Facts. », « Produits scannés : Open Food Facts, licence ODbL. », « Lecture des codes-barres :
  zxing-cpp (licence Apache 2.0), via zxing-wasm (licence MIT). » présents ; « L'app n'envoie rien sur internet. » absent.
- [ ] **Step 2:** Run `npx vitest run src/settings/AboutPage.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** ; `LICENSE-zxing` réunit la licence Apache 2.0 de zxing-cpp (raw.githubusercontent.com) et les
  licences MIT de `zxing-wasm` et `barcode-detector` (copiées de leurs paquets) ; ligne « Modifié le 11 décembre : scan de
  code-barres, voir 2026-12-11-scan-code-barres-design.md » dans la conception du 3 décembre.
- [ ] **Step 4:** Run the same — Expected: PASS.
- [ ] **Step 5: Commit** — `docs: À propos mentionne Open Food Facts et zxing, licences jointes`

---

### Task 8: De bout en bout avec la fausse caméra

**Files:** Create `e2e/scan.spec.ts`, `e2e/helpers/barcodeVideo.ts`

**Interfaces:**
- Produces (`barcodeVideo.ts`): `ean13Modules(code: string): string` (95 modules « 0/1 ») ; `writeBarcodeY4m(path: string, code: string): void`
  (vidéo Y4M 640 × 480, 4:2:0, quelques images identiques : code noir sur blanc centré, 3 px par module, zones de silence).

Le fichier est écrit au chargement du test (avant le lancement du navigateur), et le test utilise
`test.use({ viewport: { width: 320, height: 640 }, permissions: ['camera'], launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`] } })`.
Open Food Facts simulé par `page.route('https://world.openfoodfacts.org/**', …)` (réponse v3 « trouvé », en-tête
`Access-Control-Allow-Origin: *`). Toutes les requêtes notées : hôtes permis = celui de l'appli et `world.openfoodfacts.org`.

- [ ] **Step 1: Write the tests**
  - « la vraie bibliothèque lit le code de la fausse caméra, le produit est prérempli puis ajouté » : Journal → « + Nouveau repas »
    → repas → « + Aliment » → « Scanner un code-barres » → « Recherche du produit… » ou directement le bandeau « Trouvé sur Open
    Food Facts… » ; une seule requête vers Open Food Facts, à l'adresse exacte ; aucune vers `jsdelivr` ; Enregistrer → quantité
    → Ajouter ; à 320 px pas de défilement horizontal, bouton « Scanner » et boutons du scanner ≥ 44 px, le bouton « Scanner » ne
    montre pas son texte.
  - « un produit déjà enregistré se retrouve sans réseau » : aliment perso avec le code semé, `context.setOffline(true)` après
    chargement, scan → écran de quantité, aucune requête vers Open Food Facts.
  - « l'écran du scanner tient sur un iPhone de 390 × 844 » : `getUserMedia` remplacé par `page.addInitScript` par le flux
    d'un canevas blanc (aucun code lu) ; viewport 390 × 844 ; « Vise le code-barres… » affiché ; bas du bouton « Retour »
    ≤ 844 sans défilement ; pas de défilement horizontal.
- [ ] **Step 2:** Run `npx playwright test e2e/scan.spec.ts --trace off` — Expected: PASS. Si la fausse caméra se révèle peu
  fiable, repli prévu par la conception : faire lire une image fixe du code par `createDetector()` dans l'appli construite
  (Ruling au registre).
- [ ] **Step 3:** Run `npx playwright test --trace off` — Expected: PASS (tous les tests de bout en bout).
- [ ] **Step 4: Commit** — `test: scan de bout en bout avec la fausse caméra de Chromium`
