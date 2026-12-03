# Socle, nutrition et poids — Plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construire une app web installable sur iPhone, utilisable hors ligne, avec le socle (étape 1) puis le suivi nutrition et poids (étape 2).

**Architecture:** App React monopage servie en statique par GitHub Pages. Un service worker (vite-plugin-pwa) met tout en cache, y compris la table d'aliments CIQUAL convertie en JSON. Toutes les données de l'utilisateur vivent dans IndexedDB via Dexie. La logique (calculs, recherche, sauvegarde) est faite de fonctions pures testées ; les écrans lisent la base avec `useLiveQuery`.

**Tech Stack:** Node 22, Vite 8, React 19, TypeScript 7, vite-plugin-pwa 2 (Workbox), Dexie 4 + dexie-react-hooks, Vitest 5 + jsdom + Testing Library + fake-indexeddb, fast-xml-parser 5 (script CIQUAL), Playwright 1.63.0 (test hors ligne).

**Spec:** `docs/superpowers/specs/2026-12-03-suivi-sport-nutrition-design.md`

## Global Constraints

- Interface **en français uniquement**. Les textes entre guillemets dans ce plan sont à reprendre mot pour mot. Le code (identifiants) est en anglais.
- Cible : iPhone, Safari, app installée via « Partager → Sur l'écran d'accueil ».
- **Aucune requête réseau à l'exécution** en dehors des fichiers de l'app : pas de statistiques, pas de CDN, polices système uniquement.
- Après une première visite, **tout fonctionne en mode avion**, y compris la recherche d'aliments (`ciqual-foods.json` précaché).
- Données uniquement dans IndexedDB. **Aucune donnée personnelle dans le dépôt** (il est public).
- Vite `base: '/Sport_application/'`. URL publique : `https://phantom-na.github.io/Sport_application/`.
- Travail sur la branche `claude/sports-tracking-app-plan-or6wpm`. **Jamais de push sur `main` sans l'accord explicite de l'utilisateur, demandé au moment voulu** (tâches 6 et 18).
- Versions minimales : vite ^8.4.1, react/react-dom ^19.3.1, typescript ^7.0.2, @vitejs/plugin-react ^6.3.1, vite-plugin-pwa ^2.0.0, dexie ^4.4.7, dexie-react-hooks ^4.4.0, vitest ^5.1.2, jsdom ^31.0.1, fake-indexeddb ^6.2.8, @testing-library/react ^16.3.3, fast-xml-parser ^5.12.1, tsx ^4.23.15. **@playwright/test exactement 1.63.0** : c'est la version du Chromium préinstallé dans l'environnement cloud.
- Champs numériques : `inputmode="decimal"`, virgule acceptée, via `parseDecimal` (tâche 7).
- Style : conçu pour mobile, zones tactiles d'au moins 44 px, mode sombre via `prefers-color-scheme`.
- Les cibles ne changent **que** sur « Recalculer mes cibles » ou par saisie manuelle.
- Repères d'usage : une journée type se note en 2 minutes maximum ; un repas enregistré s'ajoute en 3 touchers maximum.
- Mention obligatoire de la source dans « À propos » : « Source des données nutritionnelles : Anses. Table de composition nutritionnelle des aliments Ciqual <version>. »
- Chaque message de commit se termine par :
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01EpkKSVZdP2BJkh31sJAsHz
  ```

## Review Focus

1. **Repas noté après 23 h** : il doit tomber le jour local, pas le lendemain (piège `toISOString()` en UTC). Test en tâche 4.
2. **Saisies numériques** : « 72,5 », « 72.5 », vide, « abc », « 0 », négatif. Les valeurs valides sont acceptées ; les autres sont refusées proprement, et jamais `NaN` en base. Tests en tâches 7 et 14.
3. **Mauvais fichier de restauration** (photo, autre JSON, sauvegarde d'une version plus récente) : message clair, données actuelles intactes. Test en tâche 4.
4. **Saisie dans Safari avant l'installation** : sur iOS, l'app installée a son propre stockage, séparé de Safari. L'aide d'installation doit prévenir de l'installer avant de commencer. Test en tâche 2.
5. **Recherche sans accents ni ligature** : « oeuf » trouve « Œuf », « pates » trouve « Pâtes ». Test en tâche 8.

---

## Structure des fichiers

```
index.html, package.json, tsconfig.json, vite.config.ts, playwright.config.ts
public/icon.svg (+ PNG générés), public/ciqual-foods.json (tâche 9)
.github/workflows/deploy.yml
e2e/offline.spec.ts
scripts/ciqual/{parse.ts, parse.test.ts, convert.ts, __fixtures__/*.xml}
src/main.tsx
src/app/      App, router, TabBar, UpdatePrompt, InstallHint, installHint, styles.css
src/lib/      dates, parseDecimal
src/db/       db (schéma Dexie), types
src/test/     setup, resetDb
src/backup/   backup (export/validation/import/rappel), share, BackupPage
src/settings/ SettingsPage, AboutPage
src/nutrition/ nutrients, targets
src/foods/    types, search, foodsRepo, AddFoodFlow, CustomFoodForm, MyFoodsPage
src/weight/   weight (logique), weightRepo, WeightPage, WeightChart
src/profile/  profileRepo, ProfilePage
src/journal/  journalRepo, TodayPage, MealCard, NewMealForm
src/savedMeals/ savedMealsRepo, SavedMealsPage, SavedMealPicker
src/week/     weekSummary, WeekPage
```

Les tests sont placés à côté du fichier testé (`x.test.ts`, `X.test.tsx`).

---

# Partie 1 — Socle

### Tâche 1 : Projet de base et navigation par onglets

**Files:**
- Create: `package.json`, `index.html`, `tsconfig.json`, `vite.config.ts`, `src/main.tsx`, `src/app/App.tsx`, `src/app/router.ts`, `src/app/TabBar.tsx`, `src/app/styles.css`, `src/test/setup.ts`
- Test: `src/app/App.test.tsx`, `src/app/router.test.ts`

**Interfaces:**
- Produces :
  - `currentRoute(): { path: string; params: URLSearchParams }` : partie après `#`, découpée au `?`. Le chemin vaut `'/aujourdhui'` par défaut ;
  - `useHashRoute(): { path: string; params: URLSearchParams }` ;
  - `navigate(path: string): void` (le chemin peut contenir `?d=…`) ;
  - `ROUTES = { today: '/aujourdhui', week: '/aujourdhui/semaine', weight: '/poids', settings: '/reglages', profile: '/reglages/profil', myFoods: '/reglages/aliments', savedMeals: '/reglages/repas', backup: '/reglages/sauvegarde', about: '/reglages/a-propos' }` ;
  - `<App />` affiche une page selon la route, plus `<TabBar />` avec les onglets « Aujourd'hui », « Poids », « Réglages ».

- [ ] **Step 1 : Initialiser le projet.**
  - `npm init -y`, puis installer les dépendances de la section Global Constraints (sauf fast-xml-parser, tsx et Playwright, ajoutés plus tard).
  - Scripts : `"dev": "vite"`, `"build": "tsc --noEmit && vite build"`, `"preview": "vite preview"`, `"test": "vitest run"`.
  - `"version": "0.1.0"`.
  - `index.html` : `lang="fr"`, `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, titre « Sport ».
  - `vite.config.ts` :
    - `base: '/Sport_application/'` ;
    - `define: { __APP_VERSION__: JSON.stringify(pkg.version) }` ;
    - `test: { environment: 'jsdom', setupFiles: ['src/test/setup.ts'] }`.
  - `src/test/setup.ts` importe `@testing-library/jest-dom/vitest` et `fake-indexeddb/auto`.
- [ ] **Step 2 : Écrire les tests qui échouent.**

```tsx
// router.test.ts
test('route par défaut', () => { location.hash = ''; expect(currentRoute().path).toBe('/aujourdhui') })
test('navigate change le hash', () => { navigate('/poids'); expect(location.hash).toBe('#/poids') })
test('paramètres de route', () => { navigate('/aujourdhui?d=2026-12-01')
  expect(currentRoute().path).toBe('/aujourdhui'); expect(currentRoute().params.get('d')).toBe('2026-12-01') })
// App.test.tsx
test('affiche les trois onglets', () => {
  render(<App />)
  for (const n of ["Aujourd'hui", 'Poids', 'Réglages']) expect(screen.getByRole('link', { name: n })).toBeInTheDocument()
})
test('cliquer sur Poids affiche la page Poids', async () => {
  render(<App />); await userEvent.click(screen.getByRole('link', { name: 'Poids' }))
  expect(screen.getByRole('heading', { name: 'Poids' })).toBeInTheDocument()
})
```

- [ ] **Step 3 : Lancer `npm test`.** Attendu : ÉCHEC (modules absents).
- [ ] **Step 4 : Implémenter.**
  - `router.ts` : `currentRoute()` et `navigate()`, plus `useHashRoute()` via `useSyncExternalStore` sur l'événement `hashchange`.
  - `TabBar` : barre `<nav>` en bas de l'écran, avec des liens `href="#/…"` ; l'onglet actif est mis en évidence.
  - Pages provisoires : `<h1>` « Aujourd'hui », « Poids », « Réglages ».
  - `styles.css` : variables de couleur claires et sombres, `padding-bottom: env(safe-area-inset-bottom)`.
- [ ] **Step 5 : Lancer `npm test && npm run build`.** Attendu : tests OK et `dist/` créé.
- [ ] **Step 6 : Commit** `feat: scaffold app with tab navigation`.

### Tâche 2 : Installation et hors ligne

**Files:**
- Create: `public/icon.svg`, icônes générées dans `public/`, `src/app/UpdatePrompt.tsx`, `src/app/InstallHint.tsx`, `src/app/installHint.ts`, `playwright.config.ts`, `e2e/offline.spec.ts`
- Modify: `vite.config.ts`, `index.html`, `src/app/App.tsx`, `package.json`
- Test: `src/app/installHint.test.ts`, `e2e/offline.spec.ts`

**Interfaces:**
- Produces :
  - `shouldShowInstallHint(ua: string, standalone: boolean | undefined, dismissed: boolean): boolean` ;
  - `INSTALL_HINT_TEXT` ;
  - script npm `test:e2e`.

- [ ] **Step 1 : Écrire les tests qui échouent.**

```ts
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
test('iPhone dans Safari, non installée', () => expect(shouldShowInstallHint(IPHONE, false, false)).toBe(true))
test('déjà installée', () => expect(shouldShowInstallHint(IPHONE, true, false)).toBe(false))
test('masquée par l’utilisateur', () => expect(shouldShowInstallHint(IPHONE, false, true)).toBe(false))
test('pas un iPhone', () => expect(shouldShowInstallHint('Mozilla/5.0 (X11; Linux x86_64)', undefined, false)).toBe(false))
test('le texte prévient du stockage séparé', () => expect(INSTALL_HINT_TEXT).toBe(
  "Pour installer l'app : touche Partager, puis « Sur l'écran d'accueil ». Installe-la avant de commencer : ce que tu notes dans Safari n'est pas repris dans l'app installée."))
```

- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter l'aide d'installation.**
  - `installHint.ts` détecte `/iPhone|iPad|iPod/`.
  - `InstallHint` lit `navigator.standalone` et l'état masqué dans `localStorage` (clé `installHintDismissed`, accès entouré de try/catch). Il affiche le texte et un bouton « Compris ».
- [ ] **Step 4 : Configurer `VitePWA`.**
  - `registerType: 'prompt'` ;
  - manifest : `name: 'Sport'`, `short_name: 'Sport'`, `lang: 'fr'`, `display: 'standalone'`, `start_url` et `scope` = `'/Sport_application/'`, couleurs au choix ;
  - icônes 192, 512 et maskable 512 ;
  - `workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico,json,webmanifest}'], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024 }`.
- [ ] **Step 5 : Créer les icônes.** Écrire `public/icon.svg` (dessin au choix), puis générer les PNG une fois avec `npx @vite-pwa/assets-generator --preset minimal-2023 public/icon.svg`. Les fichiers PNG sont versionnés. Ajouter `<link rel="apple-touch-icon" href="apple-touch-icon-180x180.png">` dans `index.html`.
- [ ] **Step 6 : Implémenter la mise à jour.** `UpdatePrompt` utilise `useRegisterSW` (`virtual:pwa-register/react`). Quand `needRefresh` est vrai, il affiche « Nouvelle version disponible » et un bouton « Mettre à jour » qui appelle `updateServiceWorker(true)`. Aucun rechargement automatique.
- [ ] **Step 7 : Écrire le test hors ligne.**
  - Installer `@playwright/test@1.63.0`, puis ajouter `"test:e2e": "playwright test --trace off"`.
  - `playwright.config.ts` :
    - `webServer` : `npm run build && npm run preview -- --port 4173 --strictPort` ;
    - `baseURL: 'http://localhost:4173/Sport_application/'`.
  - Le test :
    1. ouvre la page et attend `navigator.serviceWorker.ready` ;
    2. recharge si `navigator.serviceWorker.controller` est nul ;
    3. passe hors ligne avec `context.setOffline(true)` et recharge ;
    4. vérifie que le lien « Aujourd'hui » est visible.
- [ ] **Step 8 : Lancer `npm test && npm run test:e2e`.** Attendu : tout passe, y compris `offline.spec.ts`.
- [ ] **Step 9 : Commit** `feat: installable offline PWA with update prompt`.

### Tâche 3 : Base de données locale

**Files:**
- Create: `src/db/types.ts`, `src/db/db.ts`, `src/test/resetDb.ts`
- Modify: `src/main.tsx`
- Test: `src/db/db.test.ts`

**Interfaces:**
- Produces, dans `src/db/types.ts` :

```ts
export type FoodRef = `ciqual:${number}` | `custom:${string}`
export interface Nutrients { kcal: number; protein: number | null; carbs: number | null; fat: number | null }
export type Sex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high' | 'very_high'
export interface Targets { kcal: number; protein: number; carbs: number; fat: number }
export interface Profile { id: 'me'; sex: Sex; birthDate: string; heightCm: number; activity: ActivityLevel;
  surplusKcal: number; proteinGPerKg: number; fatPct: number; targets: Targets | null; manualTargets: boolean }
export interface CustomFood { id: string; name: string; per100: Nutrients }
export interface Portion { id: string; foodRef: FoodRef; name: string; grams: number }
export interface Favorite { foodRef: FoodRef }
export interface Meal { id: string; date: string; name: string; time: string }          // date 'AAAA-MM-JJ', time 'HH:MM'
export interface Entry { id: string; mealId: string; foodRef: FoodRef; foodName: string; grams: number; per100: Nutrients; createdAt: number }
export interface SavedMealItem { foodRef: FoodRef; foodName: string; grams: number; per100: Nutrients }
export interface SavedMeal { id: string; name: string; items: SavedMealItem[] }
export interface Expenditure { date: string; kcal: number }
export interface WeighIn { id: string; date: string; kg: number }
export interface MetaRow { key: 'firstUseAt' | 'lastBackupAt'; value: string }        // value : date ISO
```

- Produces, dans `src/db/db.ts` :
  - `db` : instance Dexie nommée `'sport'`, `version(1)` avec ces tables :
    `profile: 'id'`, `customFoods: 'id'`, `portions: 'id, foodRef'`, `favorites: 'foodRef'`, `meals: 'id, date'`, `entries: 'id, mealId, createdAt'`, `savedMeals: 'id'`, `expenditures: 'date'`, `weighIns: 'id, date'`, `meta: 'key'` ;
  - `DATA_TABLES` : toutes les tables sauf `meta` ;
  - `requestPersistentStorage(): Promise<boolean>` ;
  - `ensureFirstUse(now: Date): Promise<void>`.
- Produces, dans `src/test/resetDb.ts` : `resetDb(): Promise<void>` (`db.delete()` puis `db.open()`).

- [ ] **Step 1 : Écrire les tests qui échouent.**

```ts
beforeEach(resetDb)
test('ensureFirstUse écrit la date une seule fois', async () => {
  await ensureFirstUse(new Date('2026-12-03T10:00:00Z')); await ensureFirstUse(new Date('2026-12-10T10:00:00Z'))
  expect((await db.meta.get('firstUseAt'))?.value).toBe('2026-12-03T10:00:00.000Z')
})
test('DATA_TABLES exclut meta', () => expect(DATA_TABLES.map(t => t.name)).not.toContain('meta'))
test('requestPersistentStorage renvoie false si l’API manque', async () => expect(await requestPersistentStorage()).toBe(false))
```

- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter `db.ts`.** `requestPersistentStorage` appelle `navigator.storage?.persist?.()` dans un try/catch. `main.tsx` appelle `requestPersistentStorage()` et `ensureFirstUse(new Date())` au démarrage, sans bloquer l'affichage.
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: Dexie schema v1 and persistent storage`.

### Tâche 4 : Sauvegarde, restauration et rappel

**Files:**
- Create: `src/lib/dates.ts`, `src/backup/backup.ts`, `src/backup/share.ts`, `src/backup/BackupPage.tsx`
- Modify: `src/app/App.tsx`, `src/app/TabBar.tsx`
- Test: `src/lib/dates.test.ts`, `src/backup/backup.test.ts`, `src/backup/share.test.ts`

**Interfaces:**
- Consumes : `db`, `DATA_TABLES` (tâche 3).
- Produces :
  - `toLocalDateKey(d: Date): string` ;
  - `SCHEMA_VERSION = 1` ;
  - `interface BackupFile { format: 'sport-backup'; schemaVersion: number; exportedAt: string; data: Record<string, unknown[]> }` ;
  - `exportAll(now: Date): Promise<BackupFile>` ;
  - `backupFileName(now: Date): string`, qui renvoie `sport-sauvegarde-AAAA-MM-JJ.json` ;
  - `class BackupError extends Error` ;
  - `parseBackup(text: string): BackupFile` (lève `BackupError`) ;
  - `importReplaceAll(b: BackupFile): Promise<void>` ;
  - `isBackupOverdue(meta: { lastBackupAt: string | null; firstUseAt: string | null }, now: Date): boolean` ;
  - `shareOrDownload(file: File): Promise<'shared' | 'downloaded' | 'cancelled'>` ;
  - `markBackupDone(now: Date): Promise<void>` ;
  - `useBackupOverdue(): boolean`.

- [ ] **Step 1 : Écrire les tests qui échouent.**

```ts
test('jour local même à 23 h 30', () => expect(toLocalDateKey(new Date(2026, 11, 3, 23, 30))).toBe('2026-12-03'))
test('aller-retour export → import', async () => {
  await db.weighIns.add({ id: 'w1', date: '2026-12-03', kg: 72.5 })
  const b = await exportAll(new Date()); await resetDb(); await importReplaceAll(b)
  expect(await db.weighIns.get('w1')).toEqual({ id: 'w1', date: '2026-12-03', kg: 72.5 })
})
test('l’import remplace tout', async () => { /* données A, import de B → seules les données de B restent */ })
test.each([
  ['pas du JSON', '\x89PNG…', "Ce fichier n'est pas une sauvegarde de l'app."],
  ['autre JSON', '{"foo":1}', "Ce fichier n'est pas une sauvegarde de l'app."],
  ['version future', JSON.stringify({ format: 'sport-backup', schemaVersion: 99, exportedAt: '', data: {} }),
   "Cette sauvegarde vient d'une version plus récente de l'app. Mets l'app à jour puis réessaie."],
])('%s → message clair', (_, text, msg) => expect(() => parseBackup(text)).toThrow(msg))
test('import en échec → données intactes', async () => {
  await db.weighIns.add({ id: 'w1', date: '2026-12-01', kg: 70 })
  const bad = { format: 'sport-backup', schemaVersion: 1, exportedAt: '', data: { weighIns: [{ id: 'x' }, { id: 'x' }] } } as BackupFile
  await expect(importReplaceAll(bad)).rejects.toThrow(); expect(await db.weighIns.count()).toBe(1)
})
test('rappel : jamais sauvegardé, première utilisation il y a 3 j → non', () =>
  expect(isBackupOverdue({ lastBackupAt: null, firstUseAt: '2026-11-30T00:00:00Z' }, new Date('2026-12-03T00:00:00Z'))).toBe(false))
test('rappel : jamais sauvegardé, première utilisation il y a 8 j → oui', () =>
  expect(isBackupOverdue({ lastBackupAt: null, firstUseAt: '2026-11-25T00:00:00Z' }, new Date('2026-12-03T00:00:00Z'))).toBe(true))
test('rappel : dernière sauvegarde il y a plus de 7 j → oui', () =>
  expect(isBackupOverdue({ lastBackupAt: '2026-11-25T00:00:00Z', firstUseAt: '2026-01-01T00:00:00Z' }, new Date('2026-12-03T00:00:00Z'))).toBe(true))
// share.test.ts : canShare true + share OK → 'shared' ; share rejette AbortError → 'cancelled' ; pas de canShare → 'downloaded' (clic sur <a download>)
```

- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter `backup.ts`.**
  - `parseBackup` vérifie, dans l'ordre :
    1. le JSON est valide ;
    2. `format === 'sport-backup'` ;
    3. `schemaVersion` est un entier inférieur ou égal à `SCHEMA_VERSION` ;
    4. chaque entrée de `data` est un tableau d'objets ; une table absente devient `[]`.
  - Si une vérification échoue, `parseBackup` lève l'un des deux messages du test.
  - `importReplaceAll` fait tout dans **une seule** transaction `rw` sur `DATA_TABLES` : `clear()`, puis `bulkAdd`. La table `meta` n'est ni exportée ni remplacée.
- [ ] **Step 4 : Implémenter `share.ts`.**
  - Si `navigator.canShare?.({ files: [file] })` est vrai : `navigator.share({ files: [file], title: 'Sauvegarde Sport' })`.
  - Sinon : `<a download>` sur une URL d'objet.
- [ ] **Step 5 : Implémenter `BackupPage`.**
  - Bouton « Exporter mes données » : `exportAll` → `File` JSON → `shareOrDownload`. Si le résultat n'est pas `'cancelled'`, appeler `markBackupDone`.
  - Affiche « Dernière sauvegarde : <date> » ou « Aucune sauvegarde pour l'instant ».
  - Bouton « Restaurer une sauvegarde » : `<input type="file" accept="application/json,.json">` → `parseBackup` → `confirm("Ceci remplacera toutes tes données actuelles. Continuer ?")` → `importReplaceAll`. Afficher « Données restaurées. » ou le message de `BackupError`.
- [ ] **Step 6 : Ajouter le rappel.** `useBackupOverdue()` lit `meta`. Quand il vaut vrai, l'onglet « Réglages » porte une pastille, et `BackupPage` affiche le bandeau « Pense à sauvegarder tes données : ta dernière sauvegarde date de plus de 7 jours. »
- [ ] **Step 7 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 8 : Commit** `feat: backup export/import with reminder`.

### Tâche 5 : Réglages, À propos et publication sur GitHub Pages

**Files:**
- Create: `src/settings/SettingsPage.tsx`, `src/settings/AboutPage.tsx`, `.github/workflows/deploy.yml`
- Modify: `src/app/App.tsx`
- Test: `src/settings/SettingsPage.test.tsx`

**Interfaces:**
- Consumes : `ROUTES`, `BackupPage`.
- Produces : `SettingsPage`, qui accepte de nouveaux liens (ajoutés aux tâches 12, 15 et 16) ; `AboutPage`, qui affiche « Sport — version <__APP_VERSION__> ».

- [ ] **Step 1 : Écrire le test qui échoue.** Réglages affiche les liens « Sauvegarde » et « À propos » ; cliquer sur « À propos » affiche « Sport — version 0.1.0 ».
- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter les deux pages.**
- [ ] **Step 4 : Écrire `deploy.yml`.**
  - Déclencheurs : `push` sur `main` et `workflow_dispatch`.
  - Permissions : `pages: write`, `id-token: write`, `contents: read`.
  - Job `build` : `actions/checkout@v4`, `actions/setup-node@v4` (node 22, cache npm), `npm ci`, `npm test`, `npm run build`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3` (`path: dist`).
  - Job `deploy` : `actions/deploy-pages@v4`, environnement `github-pages`.
- [ ] **Step 5 : Lancer `npm test && npm run build`.** Attendu : OK.
- [ ] **Step 6 : Commit** `feat: settings, about page, Pages deploy workflow`, puis push sur la branche de travail.

### Tâche 6 : Point de contrôle sur l'iPhone — ARRÊT

- [ ] **Step 1 : Activer GitHub Pages.**
  - Lancer `gh api -X POST repos/Phantom-Na/Sport_application/pages -f build_type=workflow`.
  - En cas de 409 (Pages déjà activé) : même appel en `-X PUT`.
  - En cas de 403 ou 404 : guider l'utilisateur dans Réglages du dépôt → Pages → Source : « GitHub Actions ».
- [ ] **Step 2 : Demander l'accord de fusion.** Demander explicitement à l'utilisateur la permission de fusionner la branche sur `main` et de publier. **Ne rien pousser sur `main` sans un oui explicite.**
- [ ] **Step 3 : Fusionner et vérifier la publication.** Après accord, fusionner, pousser `main`, puis vérifier que le workflow réussit (`gh api repos/Phantom-Na/Sport_application/actions/runs?per_page=1`).
- [ ] **Step 4 : Envoyer la liste de vérification à l'utilisateur.**
  1. Ouvrir `https://phantom-na.github.io/Sport_application/` dans Safari.
  2. Partager → Sur l'écran d'accueil, puis ouvrir l'app depuis l'icône.
  3. Activer le mode avion, fermer l'app, la rouvrir : elle s'affiche.
  4. Réglages → Sauvegarde → Exporter : la feuille de partage s'ouvre ; enregistrer dans Fichiers.
  5. Restaurer ce fichier : confirmation, puis « Données restaurées. »
- [ ] **Step 5 : Attendre son retour.** S'il y a un échec, utiliser superpowers:systematic-debugging avant de passer à la partie 2.

---

# Partie 2 — Nutrition et poids

### Tâche 7 : Calculs nutritionnels et saisie des nombres

**Files:**
- Create: `src/lib/parseDecimal.ts`, `src/nutrition/nutrients.ts`, `src/nutrition/targets.ts`
- Modify: `src/lib/dates.ts`
- Test: `src/lib/parseDecimal.test.ts`, `src/nutrition/nutrients.test.ts`, `src/nutrition/targets.test.ts`, `src/lib/dates.test.ts`

**Interfaces:**
- Produces :
  - `parseDecimal(raw: string, opts?: { allowZero?: boolean }): number | null` (`null` si invalide) ;
  - `scaleNutrients(per100: Nutrients, grams: number): Nutrients` ;
  - `interface NutrientTotals { kcal: number; protein: number; carbs: number; fat: number; incomplete: boolean }` ;
  - `sumNutrients(items: Nutrients[]): NutrientTotals` ;
  - `ACTIVITY_FACTORS: Record<ActivityLevel, number>` = `{ sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725, very_high: 1.9 }` ;
  - `ACTIVITY_LABELS` = « Sédentaire », « Léger », « Modéré », « Élevé », « Très élevé » ;
  - `DEFAULT_SURPLUS_KCAL = 300`, `DEFAULT_PROTEIN_G_PER_KG = 2`, `DEFAULT_FAT_PCT = 25` ;
  - `computeBmr(p: { sex: Sex; weightKg: number; heightCm: number; ageYears: number }): number` ;
  - `computeTargets(p: { sex; weightKg; heightCm; ageYears; activity: ActivityLevel; surplusKcal: number; proteinGPerKg: number; fatPct: number }): Targets` ;
  - `ageFromBirthDate(birthDate: string, today: Date): number`.

- [ ] **Step 1 : Écrire les tests qui échouent.**

```ts
test.each([['72,5', 72.5], ['72.5', 72.5], [' 80 ', 80], ['', null], ['abc', null], ['-3', null], ['0', null], ['1,2,3', null]])
  ('parseDecimal(%s)', (s, v) => expect(parseDecimal(s)).toBe(v))
test('zéro autorisé sur demande', () => expect(parseDecimal('0', { allowZero: true })).toBe(0))
test('scale 80 g', () => expect(scaleNutrients({ kcal: 375, protein: 13, carbs: 60, fat: 7 }, 80)).toEqual({ kcal: 300, protein: 10.4, carbs: 48, fat: 5.6 }))
test('valeur n.d. → comptée 0 et total incomplet', () =>
  expect(sumNutrients([{ kcal: 100, protein: null, carbs: 10, fat: 1 }, { kcal: 50, protein: 5, carbs: 0, fat: 0 }]))
    .toEqual({ kcal: 150, protein: 5, carbs: 10, fat: 1, incomplete: true }))
test('BMR homme', () => expect(computeBmr({ sex: 'male', weightKg: 75, heightCm: 180, ageYears: 25 })).toBe(1755))
test('BMR femme', () => expect(computeBmr({ sex: 'female', weightKg: 60, heightCm: 165, ageYears: 30 })).toBeCloseTo(1320.25))
test('cibles homme modéré', () => expect(computeTargets({ sex: 'male', weightKg: 75, heightCm: 180, ageYears: 25,
  activity: 'moderate', surplusKcal: 300, proteinGPerKg: 2, fatPct: 25 })).toEqual({ kcal: 3020, protein: 150, carbs: 416, fat: 84 }))
test('glucides jamais négatifs', () => expect(computeTargets({ sex: 'female', weightKg: 60, heightCm: 165, ageYears: 30,
  activity: 'sedentary', surplusKcal: 0, proteinGPerKg: 5, fatPct: 60 }).carbs).toBe(0))
test.each([['2001-06-15', 25], ['2001-12-03', 25], ['2001-12-04', 24]])('âge au 3 déc. 2026 (%s)', (b, a) =>
  expect(ageFromBirthDate(b, new Date(2026, 11, 3))).toBe(a))
```

- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter.**
  - `computeTargets` :
    - `kcal = round(bmr × facteur + surplus)` ;
    - `protein = round(g/kg × poids)` ;
    - `fat = round(kcal × pct / 100 / 9)` ;
    - `carbs = max(0, round((kcal − protein×4 − fat×9) / 4))`.
  - `parseDecimal` remplace la virgule par un point, accepte seulement `^\d+(\.\d+)?$` et refuse 0 sauf avec `allowZero`.
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: nutrition calculations and decimal parsing`.

### Tâche 8 : Conversion CIQUAL et recherche d'aliments

**Files:**
- Create: `src/foods/types.ts`, `src/foods/search.ts`, `scripts/ciqual/parse.ts`, `scripts/ciqual/convert.ts`, `scripts/ciqual/__fixtures__/{alim,const,compo}.xml`
- Test: `scripts/ciqual/parse.test.ts`, `src/foods/search.test.ts`

**Interfaces:**
- Produces, dans `src/foods/types.ts` :

```ts
export type CiqualRow = [code: number, name: string, kcal: number, protein: number | null, carbs: number | null, fat: number | null]
export interface CiqualFile { version: string; foods: CiqualRow[] }
export interface Food { ref: FoodRef; name: string; per100: Nutrients; source: 'ciqual' | 'custom' }
```

- Produces aussi :
  - `parseTeneur(raw: string | undefined): number | null` ;
  - `CIQUAL_CONSTITUENTS = { kcal: 'Energie, Règlement UE N° 1169/2011 (kcal/100 g)', protein: 'Protéines, N x facteur de Jones (g/100 g)', carbs: 'Glucides (g/100 g)', fat: 'Lipides (g/100 g)' }` ;
  - `buildCiqualFile(xml: { alim: string; const: string; compo: string }, version: string): CiqualFile` ;
  - script npm `"ciqual:convert": "tsx scripts/ciqual/convert.ts"`, avec les arguments `<dossier-source> <version>` ;
  - `normalizeText(s: string): string` ;
  - `searchFoods(query: string, foods: Food[], opts: { favorites: Set<FoodRef>; recents: FoodRef[]; limit?: number }): Food[]`.

- [ ] **Step 1 : Créer les fichiers d'exemple.** Écrire des fixtures XML au format CIQUAL :
  - `<TABLE><ALIM><alim_code>`, `<alim_nom_fr>` ;
  - `<CONST><const_code>`, `<const_nom_fr>` ;
  - `<COMPO><alim_code>`, `<const_code>`, `<teneur>`.

  Elles contiennent 4 aliments : « Poulet, filet, sans peau, cuit » (teneurs normales), « Œuf, cru » (une teneur « traces »), « Pâtes sèches, cuites » (une teneur « < 0,5 » et une « - »), et un aliment sans énergie.
- [ ] **Step 2 : Écrire les tests qui échouent.**

```ts
test.each([['12,5', 12.5], ['traces', 0], ['< 0,5', 0], ['-', null], [undefined, null]])('parseTeneur(%s)', (r, v) => expect(parseTeneur(r)).toBe(v))
test('aliment sans énergie exclu, tri par nom', () => {
  const f = buildCiqualFile(fixtures, '2020'); expect(f.version).toBe('2020')
  expect(f.foods.map(r => r[1])).toEqual(['Œuf, cru', 'Pâtes sèches, cuites', 'Poulet, filet, sans peau, cuit'])
})
test('constituant introuvable → erreur explicite', () => expect(() => buildCiqualFile({ ...fixtures, const: '<TABLE></TABLE>' }, 'x')).toThrow(/Energie/))
// search.test.ts
test('« poulet cuit » trouve le filet', () => expect(names(searchFoods('poulet cuit', foods, none))).toContain('Poulet, filet, sans peau, cuit'))
test('« oeuf » trouve « Œuf »', () => expect(names(searchFoods('oeuf', foods, none))).toContain('Œuf, cru'))
test('« pates » trouve « Pâtes »', () => expect(names(searchFoods('PATES', foods, none))).toContain('Pâtes sèches, cuites'))
test('favoris, puis récents, puis le reste', () => { /* favori listé en 1er, récent en 2e */ })
test('requête vide → favoris puis récents uniquement', () => { /* … */ })
test('limit par défaut 50', () => expect(searchFoods('a', many, none)).toHaveLength(50))
```

- [ ] **Step 3 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 4 : Implémenter.**
  - `buildCiqualFile` :
    - lit les trois fichiers avec fast-xml-parser ;
    - retrouve les codes des constituants par leur **nom exact** ;
    - supprime les espaces autour des valeurs ;
    - exclut les aliments sans kcal ;
    - trie par `localeCompare(…, 'fr')`.
  - `convert.ts` :
    - lit `alim_*.xml`, `const_*.xml` et `compo_*.xml` du dossier ;
    - décode chaque fichier selon l'encodage de sa déclaration XML (`TextDecoder`) ;
    - écrit `public/ciqual-foods.json` et affiche `<N> aliments écrits`.
  - `normalizeText` : minuscules, `œ`→`oe`, `æ`→`ae`, suppression des accents (NFD), ponctuation remplacée par des espaces.
  - Chaque mot de la requête doit apparaître dans le nom normalisé.
- [ ] **Step 5 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 6 : Commit** `feat: CIQUAL converter and food search`.

### Tâche 9 : Récupérer la vraie table CIQUAL (peut demander d'attendre l'utilisateur)

**Files:** Create: `public/ciqual-foods.json`

- [ ] **Step 1 : Tester l'accès.** Lancer `curl -sSI https://ciqual.anses.fr/`. En cas de refus du proxy (403) :
  - suivre la démarche des outils d'environnement (`get_environment`, puis la proposition d'autorisation adaptée), en demandant les hôtes exacts nécessaires (`ciqual.anses.fr`, et ceux vers lesquels pointent les liens de téléchargement, par exemple `static.data.gouv.fr`) ;
  - si l'utilisateur refuse, lui demander d'envoyer les fichiers XML de la dernière version.

  **En attendant, continuer les tâches 10 à 17**, puis revenir ici.
- [ ] **Step 2 : Télécharger.** Récupérer l'archive XML de la dernière version dans un dossier vide de l'espace de travail temporaire, puis la décompresser.
- [ ] **Step 3 : Convertir.** Lancer `npm run ciqual:convert -- <dossier> <année>`. Attendu : `N aliments écrits`, avec N entre 2 500 et 3 500. Vérifier à la main que « Poulet, filet, sans peau, cuit » est présent avec des valeurs plausibles.
- [ ] **Step 4 : Commit** `data: add CIQUAL <année> food table`.

### Tâche 10 : Dépôt d'aliments (CIQUAL, aliments perso, portions, favoris, récents)

**Files:**
- Create: `src/foods/foodsRepo.ts`
- Modify: `src/settings/AboutPage.tsx`
- Test: `src/foods/foodsRepo.test.ts`

**Interfaces:**
- Consumes : `db`, `CiqualFile`, `Food`.
- Produces :
  - `class CiqualUnavailableError extends Error` ;
  - `loadCiqual(): Promise<CiqualFile>` (fetch `import.meta.env.BASE_URL + 'ciqual-foods.json'`, résultat mémorisé) ;
  - `rowToFood(r: CiqualRow): Food`, avec `ref` de la forme `ciqual:<code>` ;
  - `listCustomFoods(): Promise<Food[]>` ;
  - `saveCustomFood(input: { id?: string; name: string; per100: { kcal: number; protein: number; carbs: number; fat: number } }): Promise<FoodRef>` ;
  - `deleteCustomFood(id: string): Promise<void>` ;
  - `listPortions(ref: FoodRef): Promise<Portion[]>`, `addPortion(ref: FoodRef, name: string, grams: number): Promise<string>`, `deletePortion(id: string): Promise<void>` ;
  - `listFavorites(): Promise<Set<FoodRef>>`, `toggleFavorite(ref: FoodRef): Promise<boolean>` ;
  - `recentFoodRefs(limit?: number): Promise<FoodRef[]>` (20 par défaut ; références distinctes, de la plus récente à la plus ancienne, d'après `entries.createdAt`).

- [ ] **Step 1 : Écrire les tests qui échouent.**
  - `saveCustomFood` puis `listCustomFoods` renvoie l'aliment, avec `source: 'custom'` et `ref` `custom:<id>` ; une modification avec `id` remplace l'aliment.
  - `toggleFavorite` deux fois → absent des favoris.
  - `recentFoodRefs` : entrées A (t=1), B (t=2), A (t=3) → `[A, B]`.
  - `loadCiqual` avec un `fetch` simulé en échec → lève `CiqualUnavailableError`.
- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter.** Identifiants générés par `crypto.randomUUID()`. Dans `AboutPage`, ajouter la mention CIQUAL avec `version`, ou « (table d'aliments non chargée) » si le chargement échoue.
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: foods repository`.

### Tâche 11 : Poids

**Files:**
- Create: `src/weight/weight.ts`, `src/weight/weightRepo.ts`, `src/weight/WeightPage.tsx`, `src/weight/WeightChart.tsx`
- Modify: `src/app/App.tsx`
- Test: `src/weight/weight.test.ts`, `src/weight/WeightPage.test.tsx`

**Interfaces:**
- Produces :
  - `weekStartKey(dateKey: string): string` (lundi de la semaine) ;
  - `weeklyAverages(w: WeighIn[]): { weekStart: string; avgKg: number }[]` (ordre croissant) ;
  - `type RhythmKind = 'too_slow' | 'on_track' | 'too_fast'` ;
  - `rhythmAdvice(avgs: { weekStart: string; avgKg: number }[]): { kind: RhythmKind; pctPerWeek: number } | null` ;
  - `RHYTHM_MESSAGES: Record<RhythmKind, string>` :
    - `too_slow` : « Prise trop lente : envisage +100 à 150 kcal » ;
    - `too_fast` : « Prise trop rapide : envisage −100 à 150 kcal » ;
    - `on_track` : « Rythme dans la cible (+0,25 % à +0,5 % par semaine) » ;
  - `addWeighIn(date: string, kg: number): Promise<string>`, `deleteWeighIn(id: string)`, `listWeighIns(): Promise<WeighIn[]>` (ordre croissant), `latestWeighIn(): Promise<WeighIn | undefined>`.

- [ ] **Step 1 : Écrire les tests qui échouent.**

```ts
test.each([['2026-12-03', '2026-11-30'], ['2026-11-30', '2026-11-30'], ['2026-12-06', '2026-11-30']])('weekStartKey(%s)', (d, m) => expect(weekStartKey(d)).toBe(m))
test('moyenne hebdo', () => expect(weeklyAverages([w('2026-11-30', 75), w('2026-12-03', 76)])).toEqual([{ weekStart: '2026-11-30', avgKg: 75.5 }]))
const weeks = (a: number[]) => a.map((kg, i) => ({ weekStart: ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'][i], avgKg: kg }))
test('moins de 3 semaines → pas d’indication', () => expect(rhythmAdvice(weeks([75, 75.3]))).toBeNull())
test('dans la cible', () => expect(rhythmAdvice(weeks([75, 75.3, 75.6]))?.kind).toBe('on_track'))
test('trop lent', () => expect(rhythmAdvice(weeks([75, 75.05, 75.1]))?.kind).toBe('too_slow'))
test('trop rapide', () => expect(rhythmAdvice(weeks([75, 75.5, 76]))?.kind).toBe('too_fast'))
test('perte de poids → trop lent', () => expect(rhythmAdvice(weeks([75, 74.8, 74.6]))?.kind).toBe('too_slow'))
// WeightPage.test.tsx : saisir « 72,5 » → la pesée apparaît dans la liste ; « abc » → bouton « Ajouter » désactivé
```

- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter `rhythmAdvice`.**
  - Ne garder que les 4 dernières moyennes, et exiger au moins 3 moyennes.
  - `semaines = (jours entre la première et la dernière weekStart) / 7`.
  - `pct = (dernière − première) / première / semaines × 100`.
  - Résultat : `< 0.25` → `too_slow` ; `> 0.5` → `too_fast` ; sinon `on_track`.
- [ ] **Step 4 : Implémenter `WeightPage`.**
  - Formulaire : date (aujourd'hui par défaut) et poids, avec bouton « Ajouter ».
  - Texte : « Pèse-toi au moins une fois par semaine, le matin à jeun. »
  - `WeightChart` : SVG fait main, avec une ligne pour les pesées et des points pour les moyennes hebdomadaires.
  - Encadré : `RHYTHM_MESSAGES[kind]` quand l'indication existe.
  - Liste des pesées, chacune avec un bouton « Supprimer ».
- [ ] **Step 5 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 6 : Commit** `feat: weight tracking with rhythm advice`.

### Tâche 12 : Profil et cibles

**Files:**
- Create: `src/profile/profileRepo.ts`, `src/profile/ProfilePage.tsx`
- Modify: `src/settings/SettingsPage.tsx`, `src/app/App.tsx`
- Test: `src/profile/profileRepo.test.ts`, `src/profile/ProfilePage.test.tsx`

**Interfaces:**
- Consumes : `computeTargets`, `ageFromBirthDate`, `latestWeighIn`, `addWeighIn`.
- Produces :
  - `getProfile(): Promise<Profile | undefined>`, `saveProfile(p: Profile): Promise<void>` ;
  - `class NoWeighInError extends Error` ;
  - `recalculateTargets(today: Date): Promise<Targets>` : écrit les cibles et met `manualTargets` à `false` ;
  - `setManualTargets(t: Targets): Promise<void>` : écrit les cibles et met `manualTargets` à `true` ;
  - `useTargets(): Targets | null`.

- [ ] **Step 1 : Écrire les tests qui échouent.**
  - Profil homme, né le 2001-06-15, 180 cm, activité modérée, valeurs par défaut, pesée de 75 kg : `recalculateTargets(new Date(2026, 11, 3))` → `{ kcal: 3020, protein: 150, carbs: 416, fat: 84 }`.
  - **Une nouvelle pesée ne change pas les cibles** : `addWeighIn(…, 80)` → les cibles restent identiques.
  - Sans pesée → `NoWeighInError`.
  - Page : sans pesée, un champ « Poids actuel (kg) » apparaît, et l'enregistrer crée une pesée datée du jour.
  - Page : si `manualTargets` vaut `true`, « Recalculer mes cibles » demande confirmation avec « Tes cibles manuelles seront remplacées. Continuer ? ».
- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter.**
  - Champs du formulaire : sexe (« Homme », « Femme »), date de naissance, taille (cm), activité (`ACTIVITY_LABELS`), surplus (kcal), protéines (g/kg), lipides (%).
  - Bouton « Recalculer mes cibles ».
  - Les 4 cibles sont modifiables ; modifier l'une d'elles appelle `setManualTargets`.
  - Ajouter le lien « Profil et cibles » dans Réglages.
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: profile and targets`.

### Tâche 13 : Journal des repas et écran Aujourd'hui

**Files:**
- Create: `src/journal/journalRepo.ts`, `src/journal/TodayPage.tsx`, `src/journal/MealCard.tsx`, `src/journal/NewMealForm.tsx`
- Modify: `src/lib/dates.ts`, `src/app/App.tsx`
- Test: `src/journal/journalRepo.test.ts`, `src/journal/TodayPage.test.tsx`, `src/lib/dates.test.ts`

**Interfaces:**
- Consumes : `db`, `Food`, `scaleNutrients`, `sumNutrients`, `useTargets`.
- Produces :
  - `addDays(dateKey: string, n: number): string`, `nowTimeHHMM(now: Date): string` ;
  - `MEAL_NAME_SUGGESTIONS = ['Petit-déjeuner', 'Collation', 'Déjeuner', 'Goûter', 'Dîner', 'Collation du soir']` ;
  - `createMeal(date: string, name: string, time: string): Promise<string>`, `updateMeal(id: string, patch: { name?: string; time?: string }): Promise<void>`, `deleteMeal(id: string): Promise<void>` (supprime aussi ses lignes) ;
  - `listMealsWithEntries(date: string): Promise<{ meal: Meal; entries: Entry[] }[]>` (tri par heure, puis par nom) ;
  - `addEntry(mealId: string, food: Food, grams: number): Promise<string>` (copie `name` et `per100`, `createdAt = Date.now()`) ;
  - `updateEntryGrams(id: string, grams: number)`, `deleteEntry(id: string)` ;
  - `dayTotals(date: string): Promise<NutrientTotals>` ;
  - `setExpenditure(date: string, kcal: number | null)`, `getExpenditure(date: string): Promise<number | null>`.

- [ ] **Step 1 : Écrire les tests qui échouent.**

```ts
test('addDays passe les mois', () => expect(addDays('2026-11-30', 1)).toBe('2026-12-01'))
test('nowTimeHHMM', () => expect(nowTimeHHMM(new Date(2026, 11, 3, 7, 5))).toBe('07:05'))
test('repas triés par heure', async () => { /* 20:00 Dîner, 07:30 Petit-déjeuner, 12:45 Déjeuner → ordre 07:30, 12:45, 20:00 */ })
test('valeurs figées', async () => { /* addEntry, puis modification de l'aliment perso → l'entrée garde l'ancien per100 */ })
test('deleteMeal supprime ses lignes', async () => { /* … entries.count() === 0 */ })
test('totaux du jour', async () => { /* 80 g à 375 kcal + 30 g à 400 kcal → kcal 420 */ })
// TodayPage.test.tsx
test('nouveau repas avec suggestion', async () => { /* « + Nouveau repas » → touche « Collation » → carte « Collation » affichée */ })
test('surplus affiché', async () => { /* mangé 2 150, dépense 3 050 → « Surplus du jour : −900 kcal » */ })
test('sans cible', async () => { /* « Définis ta cible dans Réglages → Profil et cibles » */ })
```

- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter l'écran Aujourd'hui.** Il suit l'esquisse §7.8 du spec.
  - **Jour affiché** : `params.get('d')` s'il est présent, sinon aujourd'hui.
  - **En-tête** :
    - flèches ◀ ▶ et date en toutes lettres (`toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })`) ;
    - bouton « Aujourd'hui » si le jour affiché n'est pas aujourd'hui ;
    - lien « 7 j » vers `ROUTES.week`.
  - **Bilan** :
    - « <mangé> / <cible> kcal » avec une barre ;
    - « P <x>/<y> g · G … · L … » ;
    - si le total est incomplet : « * certaines valeurs non renseignées sont comptées 0 ».
  - **Dépense** : champ « Dépense totale du jour (kcal) », enregistré quand on quitte le champ. Si une dépense est saisie, afficher « Surplus du jour : <±n> kcal » avec un signe « + » ou « − ».
  - **`MealCard`** :
    - en-tête : heure, nom, kcal et protéines du repas ;
    - lignes : nom, quantité, kcal ; toucher une ligne permet de modifier les grammes ou de supprimer ;
    - boutons « + Aliment » (branché à la tâche 14) et « + Repas enregistré » (branché à la tâche 16) ;
    - menu : « Modifier », « Supprimer le repas » (confirmation si le repas contient des lignes).
  - **`NewMealForm`** :
    - suggestions et nom libre ;
    - heure par défaut : `nowTimeHHMM(new Date())` si le jour affiché est aujourd'hui, sinon `'12:00'`.
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: meal journal and Today screen`.

### Tâche 14 : Ajouter un aliment (recherche, quantité, aliment perso, portions)

**Files:**
- Create: `src/foods/AddFoodFlow.tsx`, `src/foods/CustomFoodForm.tsx`
- Modify: `src/journal/MealCard.tsx`
- Test: `src/foods/AddFoodFlow.test.tsx`

**Interfaces:**
- Consumes : `loadCiqual`, `rowToFood`, `listCustomFoods`, `saveCustomFood`, `listPortions`, `addPortion`, `listFavorites`, `toggleFavorite`, `recentFoodRefs`, `searchFoods`, `parseDecimal`, `scaleNutrients`.
- Produces :
  - `<AddFoodFlow onAdd={(food: Food, grams: number) => Promise<void>} onClose={() => void} />`, réutilisé à la tâche 16 ;
  - `<CustomFoodForm initial?: CustomFood onSaved={(ref: FoodRef) => void} />`, réutilisé à la tâche 15.

- [ ] **Step 1 : Écrire les tests qui échouent.** `fetch` simulé avec 3 aliments CIQUAL.
  - Taper « poulet », toucher le résultat, saisir « 80 », « Ajouter » → `onAdd(poulet, 80)`.
  - Portion « 1 dose = 30 g », choisir la portion et saisir « 2 » → `onAdd(whey, 60)`.
  - Quantité « 0 », vide ou « abc » → « Ajouter » désactivé.
  - « Créer un aliment » : remplir et enregistrer → passage à l'étape quantité avec ce nouvel aliment.
  - CIQUAL indisponible → le message « La table d'aliments n'est pas disponible pour l'instant. Tes aliments perso restent utilisables. » s'affiche, et les aliments perso restent cherchables.
  - Requête vide → sections « Favoris » et « Récents ».
- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter.**
  - **Recherche** : champ avec focus automatique. Chaque résultat affiche le nom, « <kcal> kcal / 100 g », une étoile de favori et un badge « perso » pour les aliments personnels.
  - **Étape quantité** :
    - champ en grammes, et puces pour les portions (le nombre de portions accepte les décimales) ;
    - aperçu kcal et protéines ;
    - « + Créer une portion » (nom, grammes).
  - **`CustomFoodForm`** : nom, puis kcal, protéines, glucides et lipides pour 100 g. Les 4 valeurs sont obligatoires ; 0 est accepté (`allowZero`).
  - Dans `MealCard`, « + Aliment » ouvre `AddFoodFlow` avec `onAdd = (f, g) => addEntry(meal.id, f, g)`.
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: add-food flow with custom foods and portions`.

### Tâche 15 : Mes aliments

**Files:**
- Create: `src/foods/MyFoodsPage.tsx`
- Modify: `src/settings/SettingsPage.tsx`, `src/app/App.tsx`
- Test: `src/foods/MyFoodsPage.test.tsx`

- [ ] **Step 1 : Écrire les tests qui échouent.**
  - La liste est triée par nom.
  - « Modifier » ouvre `CustomFoodForm` prérempli.
  - **Supprimer un aliment déjà noté** : après confirmation « Supprimer cet aliment ? Tes repas déjà notés ne changent pas. », l'entrée du journal garde son nom et ses kcal.
- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter la page et ajouter le lien « Mes aliments » dans Réglages.**
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: manage custom foods`.

### Tâche 16 : Repas enregistrés

**Files:**
- Create: `src/savedMeals/savedMealsRepo.ts`, `src/savedMeals/SavedMealsPage.tsx`, `src/savedMeals/SavedMealPicker.tsx`
- Modify: `src/journal/MealCard.tsx`, `src/journal/NewMealForm.tsx`, `src/settings/SettingsPage.tsx`, `src/app/App.tsx`
- Test: `src/savedMeals/savedMealsRepo.test.ts`, `src/savedMeals/SavedMealPicker.test.tsx`

**Interfaces:**
- Consumes : `createMeal`, `addEntry`, `AddFoodFlow`.
- Produces :
  - `saveMealAsTemplate(mealId: string, name: string): Promise<string>`, `createSavedMeal(name: string, items: SavedMealItem[]): Promise<string>` ;
  - `listSavedMeals(): Promise<SavedMeal[]>`, `renameSavedMeal(id: string, name: string)`, `updateSavedMealItems(id: string, items: SavedMealItem[])`, `deleteSavedMeal(id: string)` ;
  - `addSavedMealAsNewMeal(savedId: string, date: string, time: string): Promise<string>` : le nouveau repas prend le nom du repas enregistré ;
  - `addSavedMealToMeal(savedId: string, mealId: string): Promise<void>`.

- [ ] **Step 1 : Écrire les tests qui échouent.**
  - Un modèle créé depuis un repas copie toutes ses lignes (aliment, grammes, valeurs).
  - `addSavedMealAsNewMeal` crée un repas portant le nom du modèle, avec les mêmes lignes.
  - Modifier le modèle ensuite ne change pas les lignes déjà ajoutées au journal.
  - **3 touchers maximum** : depuis Aujourd'hui, « + Nouveau repas » (1), puis toucher « Mon petit-déj » dans la liste des repas enregistrés (2) → le repas est créé avec ses lignes.
- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter.**
  - Menu de `MealCard` : « Enregistrer ce repas », avec le nom du repas proposé par défaut.
  - « + Repas enregistré » de `MealCard` ouvre `SavedMealPicker` → `addSavedMealToMeal`.
  - `NewMealForm` affiche, sous les suggestions, la section « Ou un repas enregistré » → `addSavedMealAsNewMeal`.
  - `SavedMealsPage`, lien « Mes repas enregistrés » dans Réglages :
    - liste, renommer, modifier les grammes, retirer une ligne, supprimer ;
    - « Nouveau repas enregistré » : un nom, puis `AddFoodFlow`, dont `onAdd` ajoute au modèle la ligne `{ foodRef: f.ref, foodName: f.name, grams: g, per100: f.per100 }`.
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: saved meals`.

### Tâche 17 : Vue de la semaine

**Files:**
- Create: `src/week/weekSummary.ts`, `src/week/WeekPage.tsx`
- Modify: `src/app/App.tsx`
- Test: `src/week/weekSummary.test.ts`

**Interfaces:**
- Consumes : `addDays`, `dayTotals`, `useTargets`.
- Produces :
  - `interface DaySummary { date: string; kcal: number; protein: number; logged: boolean }` ;
  - `buildWeek(endDate: string, totals: Map<string, NutrientTotals>): DaySummary[]` (fonction pure) ;
  - `loadWeek(endDate: string): Promise<DaySummary[]>`.

- [ ] **Step 1 : Écrire les tests qui échouent.**
  - `buildWeek('2026-12-03', …)` → 7 jours, du `2026-11-27` au `2026-12-03`, dans l'ordre croissant.
  - Un jour sans entrée → `logged: false`, kcal 0.
- [ ] **Step 2 : Lancer `npm test`.** Attendu : ÉCHEC.
- [ ] **Step 3 : Implémenter `WeekPage`.**
  - Une ligne par jour : « lun. 30 », barre kcal/cible, protéines/cible, ou « non noté ».
  - Toucher un jour ouvre Aujourd'hui sur ce jour (date dans la route : `#/aujourdhui?d=AAAA-MM-JJ`).
- [ ] **Step 4 : Lancer `npm test`.** Attendu : OK.
- [ ] **Step 5 : Commit** `feat: 7-day view`.

### Tâche 18 : Vérification finale et publication de l'étape 2

- [ ] **Step 1 : Vérifier que la vraie table CIQUAL est en place.** La tâche 9 doit être terminée : `public/ciqual-foods.json` existe et contient au moins 2 500 aliments.
- [ ] **Step 2 : Compléter le test hors ligne.** Ajouter dans `e2e/offline.spec.ts` : hors ligne, ouvrir un repas, « + Aliment », taper « poulet » → au moins un résultat.
- [ ] **Step 3 : Lancer `npm test && npm run test:e2e && npm run build`.** Attendu : tout passe.
- [ ] **Step 4 : Mesurer la saisie.** Chronométrer la saisie d'une journée type de 5 repas dans le navigateur de test, avec 2 repas enregistrés. Attendu : moins de 2 minutes. Sinon, simplifier le parcours avant de livrer.
- [ ] **Step 5 : Commit et push sur la branche.** Demander ensuite l'accord de l'utilisateur pour fusionner sur `main` et publier, comme à la tâche 6.
- [ ] **Step 6 : Envoyer la liste de vérification sur l'iPhone.**
  1. Mettre à jour l'app via « Nouvelle version disponible ».
  2. Remplir le profil, recalculer les cibles.
  3. En mode avion : noter 3 repas, dont un repas enregistré.
  4. Saisir une dépense, ajouter une pesée.
  5. Exporter une sauvegarde.
