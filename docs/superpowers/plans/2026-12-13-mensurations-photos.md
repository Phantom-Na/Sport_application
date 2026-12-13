# Mensurations et photos — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Noter ses mensurations et ses photos de progression, voir l'évolution, comparer deux dates, le tout dans la sauvegarde.

**Architecture:** Un dossier `src/body` (comme `src/weight`) : calculs purs (`measures.ts`, `photos.ts`), écritures (`bodyRepo.ts`), réduction d'image (`shrink.ts`, seul morceau qui touche au canevas), trois pages. Trois tables Dexie (version 7) ; les photos sont des data URL JPEG, la vignette dans `photos`, l'image en grand à part dans `photoFiles` pour que les listes ne lisent jamais les grandes images. La sauvegarde passe en version 7 et le partage garde le fichier préparé quand iOS refuse la feuille.

**Tech Stack:** Vite 8, React 19, TypeScript, Dexie 4 + dexie-react-hooks, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-mensurations-photos-design.md`

## Global Constraints

- Mesures : Cou · Épaules · Poitrine · Bras · Avant-bras · Taille · Hanches · Cuisse · Mollet ; cm, une décimale au plus, de 10 à 250 ; une fiche par date.
- Photos : poses Face, Profil, Dos ; une photo par date et par pose ; image 1 080 px sur le grand côté, JPEG 0,75 ; vignette 240 px ; jamais agrandie.
- Base et sauvegarde en version 7 ; sauvegardes de version 6 et moins restaurables (tables absentes = vides).
- Ajouter, remplacer, supprimer une photo : `photos` et `photoFiles` dans une même transaction.
- Les listes ne lisent que `photos` (vignettes) ; `photoFiles` seulement pour une photo ouverte ou « Comparer ».
- Français, tutoiement, 320 px, cibles de 44 px. Textes exacts : « Mensurations », « Photos », « Aucune mesure », « Aucune photo », « Mesure le matin, toujours du même côté. », « De 10 à 250 cm », « Enregistrer », « Évolution », « Fiches », « Modifier », « Supprimer », « Tes photos restent sur ce téléphone et dans tes sauvegardes. », « + Face », « + Profil », « + Dos », « Ajout… », « Cette image n'a pas pu être lue. », « Plus assez de place sur le téléphone pour cette photo. », « Supprimer cette photo », « Comparer », « Avant », « Après », « Ta sauvegarde est prête. », « Partager la sauvegarde ».
- Tests : `npx vitest run <fichier>` ; type : `npx tsc --noEmit` ; bout en bout : `npx playwright test --trace off`.

## Review Focus

1. Photo de 12 Mpx (4 032 × 3 024) ou panoramique, ou plus petite que 1 080 px : réduite sans déformation, jamais agrandie — test en tâche 1 (`fitWithin`).
2. Deux photos choisies coup sur coup pour la même date et la même pose : une seule photo à la fin, aucune image orpheline dans `photoFiles` — tests en tâche 2 (écritures en parallèle) et tâche 4 (bouton désactivé pendant l'ajout).
3. Sauvegarde de version 6 et moins : restaurée sans mesures ni photos ; sauvegarde avec photos : aller-retour identique — test en tâche 1.
4. Page Photos avec beaucoup de dates : les vignettes viennent de `photos`, aucune grande image lue tant qu'on ne compare ni n'ouvre — test en tâche 4.
5. Mesure notée une seule fois, date sans pesée proche, deux dates à moins d'une semaine : ni « NaN », ni écart inventé, ni « 0 semaine » — tests en tâche 1.

---

### Task 1: Données et calculs

**Files:**
- Modify: `src/db/types.ts`, `src/db/db.ts`, `src/backup/backup.ts`
- Create: `src/body/measures.ts`, `src/body/photos.ts`
- Test: `src/body/measures.test.ts`, `src/body/photos.test.ts`, `src/db/db.test.ts`, `src/backup/backup.test.ts`

**Interfaces:**
- Produces (types) : `MeasureKey = 'cou' | 'epaules' | 'poitrine' | 'bras' | 'avantBras' | 'taille' | 'hanches' | 'cuisse' | 'mollet'` ; `Measurement { id: string; date: string; cm: Partial<Record<MeasureKey, number>> }` ; `PhotoPose = 'face' | 'profil' | 'dos'` ; `ProgressPhoto { id: string; date: string; pose: PhotoPose; thumb: string; bytes: number }` ; `PhotoFile { id: string; data: string }`.
- Produces (db) : `db.measurements` (`'id, date'`), `db.photos` (`'id, date'`), `db.photoFiles` (`'id'`) en version 7, ajoutées à `DATA_TABLES` ; `SCHEMA_VERSION = 7`.
- Produces (`measures.ts`) : `MEASURES: { key: MeasureKey; label: string; hint?: string }[]` (ordre et repères de la spec) ; `parseCm(text: string): number | undefined | 'invalid'` (vide → `undefined`) ; `evolution(list: Measurement[]): { key: MeasureKey; label: string; first: number; last: number; delta?: number }[]` (par date, mesures notées seulement, `delta` absent si notée une fois, arrondi au dixième) ; `fmtCm(n): string` (« 36,5 cm ») ; `fmtDelta(d): string` (« +1,5 cm », « −2 cm », « = »).
- Produces (`photos.ts`) : `POSES: { key: PhotoPose; label: string; of: string }[]` (`of` : « de face », « de profil », « de dos ») ; `FULL_MAX = 1080`, `THUMB_MAX = 240`, `JPEG_QUALITY = 0.75` ; `fitWithin(width, height, max): { width: number; height: number }` ; `photoDays(photos): { date: string; byPose: Partial<Record<PhotoPose, ProgressPhoto>> }[]` (plus récente d'abord) ; `compareDefaults(photos): { before: string; after: string; pose: PhotoPose } | undefined` ; `nearestWeighIn(date, weighIns, maxDays = 3): WeighIn | undefined` ; `weightGapText(a: WeighIn, b: WeighIn): string` ; `photosSizeText(bytes: number): string` ; `fmtDay(dateKey): string` (« 12 déc. 2026 »).

- [ ] **Step 1: Tests qui échouent**

```ts
// measures.test.ts
test.each([['36,5', 36.5], ['82', 82], ['  ', undefined], ['9,9', 'invalid'], ['250,1', 'invalid'], ['36,55', 'invalid'], ['abc', 'invalid']])('parseCm(%j)', (t, r) => expect(parseCm(t)).toBe(r))
test('évolution : première, dernière, écart ; une seule valeur → pas d’écart', () => {
  const rows = evolution([
    { id: 'b', date: '2026-12-20', cm: { bras: 37, taille: 82 } },
    { id: 'a', date: '2026-11-01', cm: { bras: 35.5, cou: 40 } },
  ])
  expect(rows).toEqual([
    { key: 'cou', label: 'Cou', first: 40, last: 40 },
    { key: 'bras', label: 'Bras', first: 35.5, last: 37, delta: 1.5 },
    { key: 'taille', label: 'Taille', first: 82, last: 82 },
  ])
})
test('écart arrondi au dixième', () => expect(evolution([{ id: 'a', date: '2026-01-01', cm: { bras: 35.1 } }, { id: 'b', date: '2026-02-01', cm: { bras: 35.3 } }])[0].delta).toBe(0.2))
test.each([[1.5, '+1,5 cm'], [-2, '−2 cm'], [0, '=']])('fmtDelta(%d)', (d, t) => expect(fmtDelta(d)).toBe(t))
// photos.test.ts
test.each([[4032, 3024, 1080, 1080, 810], [3024, 4032, 1080, 810, 1080], [6000, 1000, 1080, 1080, 180], [800, 600, 1080, 800, 600], [4032, 3024, 240, 240, 180]])('fitWithin(%d, %d, %d)', (w, h, m, ew, eh) => expect(fitWithin(w, h, m)).toEqual({ width: ew, height: eh }))
test('compareDefaults : plus ancienne, plus récente, première pose présente aux deux', () => {
  const p = (id: string, date: string, pose: PhotoPose) => ({ id, date, pose, thumb: '', bytes: 1 })
  expect(compareDefaults([p('1', '2026-10-01', 'dos'), p('2', '2026-10-01', 'profil'), p('3', '2026-12-01', 'profil'), p('4', '2026-11-01', 'face')])).toEqual({ before: '2026-10-01', after: '2026-12-01', pose: 'profil' })
  expect(compareDefaults([p('1', '2026-10-01', 'face'), p('2', '2026-10-01', 'dos')])).toBeUndefined()
})
test('nearestWeighIn : la plus proche à 3 jours au plus', () => {
  const w = [{ id: 'a', date: '2026-12-01', kg: 70 }, { id: 'b', date: '2026-12-05', kg: 71 }]
  expect(nearestWeighIn('2026-12-04', w)?.kg).toBe(71)
  expect(nearestWeighIn('2026-12-09', w)).toBeUndefined()
})
test.each([[['2026-09-01', 70], ['2026-11-24', 72.4], '+2,4 kg en 12 semaines'], [['2026-12-01', 72], ['2026-12-06', 71.5], '−0,5 kg en 5 jours'], [['2026-12-01', 72], ['2026-12-08', 72], '= en 1 semaine']])('weightGapText', (a, b, t) =>
  expect(weightGapText({ id: 'a', date: a[0] as string, kg: a[1] as number }, { id: 'b', date: b[0] as string, kg: b[1] as number })).toBe(t))
test.each([[0, 'moins d’1 Mo'], [600_000, 'moins d’1 Mo'], [12_400_000, 'environ 12 Mo']])('photosSizeText(%d)', (b, t) => expect(photosSizeText(b)).toBe(t))
// db.test.ts : base v6 → v7 sans rien perdre, trois tables vides ; DATA_TABLES contient measurements, photos, photoFiles
// backup.test.ts : mesures + photo + fichier font l’aller-retour (texte JSON) ; une sauvegarde de version 6 se restaure sans mesures ni photos (tables vidées)
```

- [ ] **Step 2:** `npx vitest run src/body src/db/db.test.ts src/backup/backup.test.ts` — Expected: FAIL (modules et tables absents).
- [ ] **Step 3:** Implémenter les types, la version 7, `SCHEMA_VERSION = 7`, puis `measures.ts` et `photos.ts`. `fitWithin` arrondit au pixel et ne dépasse jamais l'original. `weightGapText` : écart signé (même forme que `fmtDelta`, en kg), puis « en N semaines » (arrondi, au moins 1) à partir de 7 jours, sinon « en N jours ». `photosSizeText` : Mo = 1 000 000 octets, arrondi à l'unité.
- [ ] **Step 4:** même commande, puis `npx vitest run` et `npx tsc --noEmit` — Expected: PASS, propre.
- [ ] **Step 5:** commit `feat: données des mensurations et des photos`.

### Task 2: Écritures

**Files:**
- Create: `src/body/bodyRepo.ts`
- Test: `src/body/bodyRepo.test.ts`

**Interfaces:**
- Consumes: tables et types de la tâche 1.
- Produces: `saveMeasurement(date: string, cm: Measurement['cm']): Promise<void>` (remplace la fiche de cette date en gardant son `id` ; sans valeur : rien n'est écrit) ; `deleteMeasurement(id)` ; `listMeasurements(): Promise<Measurement[]>` (par date) ; `putPhoto(date, pose, image: { data: string; thumb: string }): Promise<string>` (dans une transaction sur `photos` et `photoFiles` : retire la photo de cette date et pose si elle existe, ajoute la nouvelle ; `bytes = data.length`) ; `deletePhoto(id)` (les deux tables) ; `listPhotos(): Promise<ProgressPhoto[]>` ; `getPhotoFile(id): Promise<PhotoFile | undefined>` ; `photosBytes(): Promise<number>`.

- [ ] **Step 1: Tests qui échouent**

```ts
test('une fiche par date : la seconde remplace la première, même id', async () => {
  await saveMeasurement('2026-12-12', { bras: 36 })
  const [first] = await listMeasurements()
  await saveMeasurement('2026-12-12', { taille: 82 })
  expect(await listMeasurements()).toEqual([{ id: first.id, date: '2026-12-12', cm: { taille: 82 } }])
})
test('fiche sans valeur : rien n’est écrit', async () => { await saveMeasurement('2026-12-12', {}); expect(await listMeasurements()).toEqual([]) })
test('photo remplacée : une seule ligne dans chaque table', async () => {
  await putPhoto('2026-12-12', 'face', { data: 'data:image/jpeg;base64,AAAA', thumb: 't1' })
  const id = await putPhoto('2026-12-12', 'face', { data: 'data:image/jpeg;base64,BBBBBB', thumb: 't2' })
  expect((await listPhotos()).map((p) => [p.id, p.thumb, p.bytes])).toEqual([[id, 't2', 29]])
  expect((await db.photoFiles.toArray()).map((f) => f.id)).toEqual([id])
})
test('deux ajouts en même temps pour la même date et pose : une seule photo, aucun fichier orphelin', async () => {
  await Promise.all([putPhoto('2026-12-12', 'dos', { data: 'a', thumb: 'a' }), putPhoto('2026-12-12', 'dos', { data: 'b', thumb: 'b' })])
  const photos = await listPhotos()
  expect(photos).toHaveLength(1)
  expect((await db.photoFiles.toArray()).map((f) => f.id)).toEqual([photos[0].id])
})
test('suppression : les deux tables', async () => {
  const id = await putPhoto('2026-12-12', 'profil', { data: 'x', thumb: 'y' })
  await deletePhoto(id)
  expect(await db.photos.count()).toBe(0)
  expect(await db.photoFiles.count()).toBe(0)
})
test('photosBytes additionne les tailles', async () => { /* deux photos de 3 et 5 caractères → 8 */ })
```

- [ ] **Step 2:** `npx vitest run src/body/bodyRepo.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implémenter (`db.transaction('rw', db.photos, db.photoFiles, …)` ; recherche de la photo existante par `date` puis filtre sur `pose`).
- [ ] **Step 4:** même commande — Expected: PASS ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: écritures des mensurations et des photos`.

### Task 3: Page Mensurations et lignes du profil

**Files:**
- Create: `src/body/MeasurementsPage.tsx`
- Modify: `src/app/router.ts`, `src/app/App.tsx`, `src/profile/ProfilePage.tsx`, `src/app/styles.css`
- Test: `src/body/MeasurementsPage.test.tsx`, `src/profile/ProfilePage.test.tsx`

**Interfaces:**
- Consumes: `MEASURES`, `parseCm`, `evolution`, `fmtCm`, `fmtDelta`, `fmtDay`, `saveMeasurement`, `deleteMeasurement`, `listMeasurements`, `listPhotos`, `photoDays`.
- Produces: `ROUTES.measurements = '/reglages/profil/mensurations'`, `ROUTES.photos = '/reglages/profil/photos'`, `ROUTES.photo = '/reglages/profil/photos/photo'` ; `MeasurementsPage()`.

Comportement (spec § Mensurations, § Accès) : profil, sous « Poids », lignes « Mensurations » (détail `fmtDay` de la dernière fiche, sinon « Aucune mesure ») et « Photos » (« 1 date », « 3 dates », sinon « Aucune photo »). Page : retour vers le profil, h1 « Mensurations », ligne « Mesure le matin, toujours du même côté. », date (aujourd'hui), neuf champs étiquetés par leur nom (repère en petit sous le nom), deux par ligne ; choisir une date notée remplit les champs ; « Enregistrer » actif s'il y a au moins une valeur et aucune refusée ; erreur « De 10 à 250 cm » sous le champ quitté avec une valeur refusée ; « Évolution » (tableau nom / avant / maintenant / écart) ; « Fiches » (plus récente en haut, valeurs en une ligne « Bras 36,5 · Taille 82 », « Modifier » = cette date dans la saisie, « Supprimer » avec confirmation « Supprimer la fiche du 12 déc. 2026 ? »).

- [ ] **Step 1: Tests qui échouent**

```ts
test('fiche enregistrée puis complétée le même jour, évolution sur deux dates', async () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 12, 9), toFake: ['Date'] })
  await saveMeasurement('2026-11-01', { bras: 35.5, taille: 83 })
  render(<MeasurementsPage />)
  await userEvent.type(await screen.findByLabelText(/^Bras/), '36,5')
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  const evo = within(await screen.findByRole('table', { name: 'Évolution' }))
  expect(evo.getByRole('row', { name: /Bras 35,5 cm 36,5 cm \+1 cm/ })).toBeInTheDocument()
  expect(evo.getByRole('row', { name: /Taille 83 cm 83 cm$/ })).toBeInTheDocument()
})
test('date déjà notée : champs remplis ; champ vidé → mesure retirée', async () => { /* fiche { bras: 36, cou: 40 } ; vider Cou ; Enregistrer → cm { bras: 36 } */ })
test('valeur refusée : message sous le champ, Enregistrer désactivé', async () => { /* « 300 » dans Taille, blur → « De 10 à 250 cm », bouton disabled */ })
test('Modifier met la date de la fiche dans la saisie ; Supprimer demande confirmation', async () => {})
// ProfilePage.test.tsx
test('lignes Mensurations et Photos : dernière fiche, nombre de dates, ou rien', async () => {})
```

- [ ] **Step 2:** `npx vitest run src/body/MeasurementsPage.test.tsx src/profile/ProfilePage.test.tsx` — Expected: FAIL.
- [ ] **Step 3:** Implémenter (même mise en page que `WeightPage` : `.card`, `.list` ; tableau avec `aria-label="Évolution"`).
- [ ] **Step 4:** même commande, puis `npx vitest run` — Expected: PASS ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: page Mensurations et accès depuis le profil`.

### Task 4: Ajouter, lister, ouvrir une photo

**Files:**
- Create: `src/body/shrink.ts`, `src/body/PhotosPage.tsx`, `src/body/PhotoPage.tsx`
- Modify: `src/app/App.tsx`, `src/app/styles.css`
- Test: `src/body/PhotosPage.test.tsx`

**Interfaces:**
- Consumes: `POSES`, `FULL_MAX`, `THUMB_MAX`, `JPEG_QUALITY`, `fitWithin`, `photoDays`, `fmtDay`, `putPhoto`, `deletePhoto`, `listPhotos`, `getPhotoFile`.
- Produces: `readPhoto(file: File): Promise<{ data: string; thumb: string }>` dans `shrink.ts` (décodage par `<img>` sur une adresse d'objet, canevas à la taille de `fitWithin`, `toDataURL('image/jpeg', JPEG_QUALITY)` ; rejette si l'image ne se décode pas ; adresse d'objet libérée dans tous les cas) ; `PhotosPage()` ; `PhotoPage({ id }: { id: string | null })`.

Comportement (spec § Photos) : h1 « Photos », la phrase de confidentialité, une date, trois boutons-étiquettes « + Face », « + Profil », « + Dos » sur des `<input type="file" accept="image/*">` (sans `capture`) ; pendant l'ajout, l'étiquette touchée dit « Ajout… » et les trois champs sont désactivés ; remplacement : `confirm('Remplacer la photo de face du 12 déc. 2026 ?')` avant la lecture ; erreurs dans un `role="alert"`. Liste : une carte par date (`h2` = `fmtDay`), vignettes en liens `aria-label="Photo de face du 12 déc. 2026"` vers `#${ROUTES.photo}?id=…`, nom de la pose dessous. Page photo : retour aux photos, h1 « Face », la date, l'image en grand (`getPhotoFile`), « Supprimer cette photo » (confirmation « Supprimer la photo de face du 12 déc. 2026 ? », puis retour aux photos) ; id inconnu : « Photo introuvable. ».

- [ ] **Step 1: Tests qui échouent** (`vi.mock('./shrink', () => ({ readPhoto: vi.fn() }))`)

```ts
test('+ Face : la photo réduite est enregistrée à la date choisie, vignette dans la liste', async () => {
  vi.mocked(readPhoto).mockResolvedValue({ data: 'data:image/jpeg;base64,GRAND', thumb: 'data:image/jpeg;base64,PETIT' })
  render(<PhotosPage />)
  fireEvent.change(await screen.findByLabelText('Date des photos'), { target: { value: '2026-12-12' } })
  await userEvent.upload(screen.getByLabelText('+ Face'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
  const link = await screen.findByRole('link', { name: 'Photo de face du 12 déc. 2026' })
  expect(within(link).getByRole('img')).toHaveAttribute('src', 'data:image/jpeg;base64,PETIT')
})
test('pose déjà prise ce jour-là : confirmation ; refus → rien ne change', async () => {})
test('image illisible : « Cette image n’a pas pu être lue. »', async () => {})
test('plus de place (QuotaExceededError) : message dédié', async () => {})
test('pendant l’ajout, les trois boutons sont désactivés et l’étiquette dit « Ajout… »', async () => {})
test('la liste ne lit aucune grande image', async () => {
  const get = vi.spyOn(db.photoFiles, 'get')
  // une photo enregistrée, une seule date → pas de « Comparer » ; rendu de la page
  expect(get).not.toHaveBeenCalled()
})
test('page photo : grande image, suppression confirmée → retour aux photos, plus rien en base', async () => {})
```

- [ ] **Step 2:** `npx vitest run src/body/PhotosPage.test.tsx` — Expected: FAIL.
- [ ] **Step 3:** Implémenter ; vignettes en grille de trois colonnes (carrées, `object-fit: cover`), boutons d'ajout de 44 px au moins.
- [ ] **Step 4:** même commande, puis `npx vitest run` — Expected: PASS ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: photos de progression`.

### Task 5: Comparer, et la sauvegarde avec les photos

**Files:**
- Modify: `src/body/PhotosPage.tsx`, `src/backup/share.ts`, `src/backup/BackupPage.tsx`, `src/app/styles.css`
- Test: `src/body/PhotosPage.test.tsx`, `src/backup/share.test.ts`, `src/backup/BackupPage.test.tsx`

**Interfaces:**
- Consumes: `compareDefaults`, `nearestWeighIn`, `weightGapText`, `photosSizeText`, `photosBytes`, `getPhotoFile`, `listWeighIns`.
- Produces: `shareFile(file: File): Promise<'shared' | 'cancelled' | 'refused' | 'unsupported'>` et `downloadFile(file: File): void` dans `share.ts` (remplacent `shareOrDownload`) ; `refused` = `NotAllowedError` ou toute autre erreur que `AbortError`.

Comportement (spec § Comparer, § Données) : section « Comparer » (h2) dès deux dates : `select` « Avant » et « Après » (toutes les dates, les défauts de `compareDefaults`), trois boutons de pose à `aria-pressed` ; deux figures côte à côte (image en grand de chaque date, ou « Pas de photo de profil ce jour-là. »), légende : date et poids (« 72,4 kg ») si `nearestWeighIn` ; sous les figures, `weightGapText` si les deux poids existent. Sauvegarde : un toucher sur « Exporter mes données » ; `shared` → « Sauvegarde créée. » ; `cancelled` → rien ; `refused` → fichier gardé, « Ta sauvegarde est prête. » et bouton « Partager la sauvegarde » (nouveau toucher : `shareFile` du même fichier ; `refused` encore → `downloadFile`) ; `unsupported` → `downloadFile` ; sauvegarde marquée faite après `shared` ou un téléchargement. Ligne « Tes photos sont dans la sauvegarde (environ 12 Mo). » si `photosBytes() > 0`.

- [ ] **Step 1: Tests qui échouent**

```ts
// PhotosPage.test.tsx
test('Comparer : plus ancienne et plus récente, poids du jour, écart de poids', async () => {
  // photos face le 2026-09-01 et le 2026-11-24 ; pesées 70 kg le 2026-09-02 et 72,4 kg le 2026-11-24
  // → figures « 1 sept. 2026 · 70 kg » et « 24 nov. 2026 · 72,4 kg », grandes images (src des photoFiles), « +2,4 kg en 12 semaines »
})
test('Comparer : pose absente à une date → « Pas de photo de dos ce jour-là. »', async () => {})
// share.test.ts (remplace « NotAllowedError → téléchargement » : la décision revient à la page)
test('partage refusé (NotAllowedError) → refused, aucun téléchargement', async () => {})
test('pas de partage de fichier → unsupported', async () => {})
// BackupPage.test.tsx (vi.mock('./share'))
test('partage refusé : « Ta sauvegarde est prête. », puis « Partager la sauvegarde » partage le même fichier', async () => {
  vi.mocked(shareFile).mockResolvedValueOnce('refused').mockResolvedValueOnce('shared')
  // Exporter → message + bouton ; toucher → shareFile appelé deux fois avec le même File ; « Sauvegarde créée. » ; lastBackupAt écrit
})
test('refusé deux fois → téléchargement, sauvegarde marquée faite', async () => {})
test('navigateur sans partage → téléchargement direct', async () => {})
test('photos présentes → « Tes photos sont dans la sauvegarde (environ 12 Mo). »', async () => {})
```

- [ ] **Step 2:** `npx vitest run src/body/PhotosPage.test.tsx src/backup` — Expected: FAIL.
- [ ] **Step 3:** Implémenter ; les deux figures en deux colonnes égales même à 320 px (images `object-fit: contain` sur fond sombre, ratio 3/4).
- [ ] **Step 4:** même commande, puis `npx vitest run` — Expected: PASS ; `npx tsc --noEmit` propre.
- [ ] **Step 5:** commit `feat: comparer deux dates, sauvegarde avec photos`.

### Task 6: Bout en bout à 320 px

**Files:**
- Create: `e2e/mensurations-photos.spec.ts`

- [ ] **Step 1:** Parcours à 320 px, avec `fitsWidth` à chaque écran (comme `e2e/fibres-eau.spec.ts`) :
  - Profil › « Mensurations » : fiche du jour (Bras 36,5 ; Taille 82), puis une fiche d'une autre date (Bras 35) → « Évolution » montre l'écart du bras ;
  - Profil › « Photos » : « + Face » avec une vraie image (`public/exos/bench-press-start.webp`) à une date, puis à une autre → deux cartes, vignettes chargées (`naturalWidth > 0`) ; image en grand ≤ 1 080 px de large et de haut ; « Comparer » montre deux images chargées ; ouvrir une photo, « Supprimer cette photo » → une carte de moins ;
  - Sauvegarde : « Exporter mes données » (Chromium sans partage de fichier → téléchargement capturé) ; Réglages › Sauvegarde › restaurer ce fichier après avoir effacé la base (`indexedDB.deleteDatabase` puis rechargement) → mesures et photo de retour.
- [ ] **Step 2:** `npx playwright test e2e/mensurations-photos.spec.ts --trace off` — Expected: PASS ; puis toute la suite — Expected: tout PASS.
- [ ] **Step 3:** commit `test: mensurations et photos de bout en bout à 320 px`.
