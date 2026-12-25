import { expect, test, type Page } from '@playwright/test'

// Petit iPhone (SE) : c'est là que les mises en page se tassent.
test.use({ viewport: { width: 320, height: 640 } })

const per100 = { kcal: 165, protein: 31, carbs: 0, fat: 3.6 }
const LONG = 'Barre protéinée chocolat noisette'

async function seed(page: Page) {
  await page.goto('./')
  await page.evaluate(
    async ({ per100, LONG }) => {
      const d = new Date()
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const db: IDBDatabase = await new Promise((ok, ko) => {
        const r = indexedDB.open('sport')
        r.onsuccess = () => ok(r.result)
        r.onerror = () => ko(r.error)
      })
      await new Promise<void>((ok, ko) => {
        const tx = db.transaction(['profile', 'customFoods', 'meals', 'entries', 'expenditures'], 'readwrite')
        tx.objectStore('profile').put({
          id: 'me', sex: 'male', birthDate: '1995-05-10', heightCm: 180, activity: 'moderate', surplusKcal: 300, proteinGPerKg: 2, fatPct: 25,
          targets: { kcal: 3100, protein: 150, carbs: 400, fat: 86 }, manualTargets: false,
        })
        tx.objectStore('customFoods').put({ id: 'c1', name: LONG, per100 })
        tx.objectStore('customFoods').put({ id: 'c2', name: 'Shaker whey maison', per100 })
        tx.objectStore('meals').put({ id: 'm1', date: today, name: 'Déjeuner', time: '12:30' })
        tx.objectStore('entries').put({ id: 'e1', mealId: 'm1', foodRef: 'ciqual:1', foodName: 'Poulet, filet, cuit', grams: 180, per100, createdAt: Date.now() })
        tx.objectStore('expenditures').put({ date: today, kcal: 2900 })
        tx.oncomplete = () => ok()
        tx.onerror = () => ko(tx.error)
      })
      db.close()
    },
    { per100, LONG },
  )
  await page.reload()
}

const width = async (page: Page, selector: string, name: string) =>
  (await page.locator(selector, { hasText: name }).first().boundingBox())?.width ?? 0

test('Mes aliments : les noms longs restent lisibles, pas une lettre par ligne', async ({ page }) => {
  await seed(page)
  await page.goto('./#/reglages/aliments')
  await expect(page.getByText(LONG)).toBeVisible()
  expect(await width(page, '.entry-name', LONG)).toBeGreaterThan(120)
  expect(await width(page, '.entry-name', 'Shaker whey maison')).toBeGreaterThan(120)
})

test('Journal : modifier les grammes garde le nom lisible et les boutons dans l’écran', async ({ page }) => {
  await seed(page)
  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  await page.getByRole('button', { name: 'Modifier Poulet, filet, cuit' }).click()
  expect(await width(page, '.entry-edit .entry-name', 'Poulet, filet, cuit')).toBeGreaterThan(120)
  const del = await page.locator('.entry-edit').getByRole('button', { name: 'Supprimer' }).boundingBox()
  expect(del && del.x + del.width).toBeLessThanOrEqual(320)
})

test('Journal : la dépense et les lignes d’aliments font au moins 44 px de haut', async ({ page }) => {
  await seed(page)
  await page.getByRole('button', { name: 'Détails de la journée' }).click()
  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  const input = await page.getByLabel('Dépense totale du jour (kcal)').boundingBox()
  expect(input?.height).toBeGreaterThanOrEqual(44)
  const row = await page.getByRole('button', { name: 'Modifier Poulet, filet, cuit' }).boundingBox()
  expect(row?.height).toBeGreaterThanOrEqual(44)
})

test('Journal : le libellé et la case de la dépense sont alignés à la même hauteur', async ({ page }) => {
  await seed(page)
  await page.getByRole('button', { name: 'Détails de la journée' }).click()
  const libelle = await page.getByText('Dépense du jour', { exact: true }).boundingBox()
  const depense = await page.getByLabel('Dépense totale du jour (kcal)').boundingBox()
  const centre = (b: { y: number; height: number } | null) => (b ? b.y + b.height / 2 : 0)
  expect(Math.abs(centre(libelle) - centre(depense))).toBeLessThanOrEqual(3)
})

test('Sauvegarde : « Restaurer une sauvegarde » est un vrai bouton qui ouvre le choix du fichier', async ({ page }) => {
  await page.goto('./#/reglages/sauvegarde')
  const button = page.getByText('Restaurer une sauvegarde', { exact: true })
  const box = await button.boundingBox()
  expect(box?.height).toBeGreaterThanOrEqual(44)
  expect(box?.width).toBeGreaterThan(200)
  // Le sélecteur natif (« Choisir un fichier ») n'est plus visible…
  expect((await page.locator('#restore-input').boundingBox())?.width ?? 0).toBeLessThanOrEqual(1)
  // …mais toucher le bouton ouvre toujours le choix du fichier.
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button.click()])
  expect(chooser.isMultiple()).toBe(false)
})

const PECS = {
  id: 'pecs',
  name: 'Pecs',
  order: 0,
  exercises: [
    { exerciseId: 'overhead-db-ext', name: "Extension triceps au-dessus de la tête à l'haltère", sets: 3, mode: 'poids', rest: 150 },
    { exerciseId: 'bench-press', name: 'Développé couché', sets: 3, mode: 'poids' },
  ],
}

async function seedProgramme(page: Page, running: boolean) {
  await page.goto('./')
  await page.evaluate(
    async ({ PECS, running }) => {
      const db: IDBDatabase = await new Promise((ok, ko) => {
        const r = indexedDB.open('sport')
        r.onsuccess = () => ok(r.result)
        r.onerror = () => ko(r.error)
      })
      await new Promise<void>((ok, ko) => {
        const tx = db.transaction(['programSessions', 'workouts'], 'readwrite')
        tx.objectStore('programSessions').put(PECS)
        if (running) {
          const now = new Date().toISOString()
          tx.objectStore('workouts').put({
            id: 'run', templateId: 'pecs', name: 'Pecs', startedAt: now, status: 'en-cours', weeklyGoal: 3,
            exercises: PECS.exercises.map((e, i) => ({
              exerciseId: e.exerciseId, name: e.name, mode: e.mode, plannedSets: e.sets, rest: e.rest,
              sets: i === 0 ? [{ weight: 12.5, reps: 10, at: now }] : [],
            })),
          })
        }
        tx.oncomplete = () => ok()
        tx.onerror = () => ko(tx.error)
      })
      db.close()
    },
    { PECS, running },
  )
  await page.reload()
}

test('Modifier la séance : la ligne « Repos » tient dans l’écran, boutons de 44 px', async ({ page }) => {
  await seedProgramme(page, false)
  await page.goto('./#/programme/mon-programme/modifier?seance=pecs')
  const steppers = page.locator('.edit-ex-rest .sets-stepper')
  await expect(steppers).toHaveCount(2)
  for (const s of await steppers.all()) {
    const box = (await s.boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(320)
    for (const b of await s.getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  expect(await width(page, '.edit-ex-rest .rest-text', 'Repos')).toBeGreaterThan(40)
})

test('Séance : le bandeau de repos tient dans l’écran, boutons de 44 px', async ({ page }) => {
  await seedProgramme(page, true)
  await page.goto('./#/programme/seance')
  const band = page.getByRole('region', { name: 'Repos' })
  await expect(band).toBeVisible()
  await expect(band.getByRole('timer')).toBeVisible()
  const box = (await band.boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(320)
  for (const name of ['+30 s', 'Passer']) expect((await band.getByRole('button', { name }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

test('Séance : le bandeau garde la même hauteur pendant le repos et une fois fini (rien ne saute sous le doigt)', async ({ page }) => {
  const heights: number[] = []
  for (const agoSec of [10, 400]) {
    for (const second of [false, true]) {
      await seedProgramme(page, true)
      // Repos entre séries (série il y a 10 s) ou entre exercices (2e exercice entamé) ; fini quand la série date de 400 s.
      await page.evaluate(async ({ agoSec, second }) => {
        const db: IDBDatabase = await new Promise((ok, ko) => {
          const r = indexedDB.open('sport')
          r.onsuccess = () => ok(r.result)
          r.onerror = () => ko(r.error)
        })
        await new Promise<void>((ok) => {
          const tx = db.transaction(['workouts'], 'readwrite')
          const store = tx.objectStore('workouts')
          const get = store.get('run')
          get.onsuccess = () => {
            const w = get.result
            const at = new Date(Date.now() - agoSec * 1000).toISOString()
            w.exercises[0].sets = [{ weight: 12.5, reps: 10, at }]
            if (second) w.exercises[0].sets = [1, 2, 3].map(() => ({ weight: 12.5, reps: 10, at }))
            store.put(w)
          }
          tx.oncomplete = () => ok()
        })
        db.close()
      }, { agoSec, second })
      await page.goto('./#/programme/seance')
      await page.reload()
      const band = page.getByRole('region', { name: 'Repos' })
      await expect(band).toBeVisible()
      heights.push(Math.round((await band.boundingBox())!.height))
    }
  }
  expect(new Set(heights).size, `hauteurs : ${heights.join(', ')}`).toBe(1)
})
