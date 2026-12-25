import { expect, test, type Page } from '@playwright/test'

test.use({ timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true })

const DAY = '2026-12-10' // un jeudi
const at = (day: number, time: string) => new Date(`2026-12-${String(day).padStart(2, '0')}T${time}:00+01:00`).toISOString()
const per100 = { kcal: 200, protein: 45, carbs: 75, fat: 48 }
const ex = (exerciseId: string, name: string) => ({ exerciseId, name, sets: 1, mode: 'poids', rest: 90 })
const PECS = { id: 'pecs', name: 'Pectoraux / Épaules / Triceps', order: 0, exercises: [ex('bench-press', 'Développé couché à la barre'), ex('dips', 'Dips')] }
const DOS = { id: 'dos', name: 'Dos / Biceps', order: 1, exercises: [ex('row', 'Rowing')] }
const workout = (id: string, s: typeof PECS, day: number, weight: number) => ({
  id, templateId: s.id, name: s.name, startedAt: at(day, '18:04'), endedAt: at(day, '18:56'), status: 'terminee', weeklyGoal: 3,
  exercises: s.exercises.map((e) => ({ exerciseId: e.exerciseId, name: e.name, mode: e.mode, plannedSets: 1, sets: [{ weight, reps: 10, at: at(day, '18:10') }] })),
})
const DATA = {
  profile: [{
    id: 'me', sex: 'male', birthDate: '1995-05-10', heightCm: 180, activity: 'moderate', surplusKcal: 300, proteinGPerKg: 2, fatPct: 25,
    targets: { kcal: 3100, protein: 160, carbs: 400, fat: 86 }, manualTargets: false,
  }],
  meals: [{ id: 'm1', date: DAY, name: 'Petit-déjeuner', time: '07:30' }, { id: 'm2', date: DAY, name: 'Déjeuner', time: '12:45' }],
  // De grosses quantités : trois chiffres dans chaque pastille.
  entries: [
    { id: 'e1', mealId: 'm1', foodRef: 'custom:a', foodName: 'Flocons d’avoine complets aux fruits rouges', grams: 300, per100, createdAt: 1 },
    { id: 'e2', mealId: 'm2', foodRef: 'custom:a', foodName: 'Poulet, filet, sans peau, cuit', grams: 400, per100, createdAt: 2 },
  ],
  supplements: [{ id: 'cr', name: 'Créatine', dose: '5 g', order: 0 }, { id: 'mv', name: 'Multivitamines et minéraux complet', dose: '2 gélules', order: 1 }],
  supplementIntakes: [{ id: `${DAY}|cr`, date: DAY, supplementId: 'cr', name: 'Créatine', dose: '5 g', takenAt: Date.parse(at(10, '08:00')) }],
  water: [{ date: DAY, ml: 1250 }],
  savedMeals: [],
  programSessions: [PECS, DOS],
  workouts: [workout('w1', PECS, 1, 60), workout('w2', DOS, 8, 50)],
}

async function openHome(page: Page, width: number, more: Partial<Record<keyof typeof DATA, unknown[]>> = {}) {
  await page.setViewportSize({ width, height: width === 320 ? 640 : 844 })
  await page.clock.setFixedTime(new Date(at(10, '16:00')))
  await page.goto('./')
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await page.evaluate(async (data) => {
    const db: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => ko(r.error)
    })
    await new Promise<void>((ok, ko) => {
      const tx = db.transaction(Object.keys(data), 'readwrite')
      for (const [table, rows] of Object.entries(data)) for (const row of rows) tx.objectStore(table).put(row)
      tx.oncomplete = () => ok()
      tx.onerror = () => ko(tx.error)
    })
    db.close()
  }, { ...DATA, ...more })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Compléments', exact: true })).toBeVisible()
}

/** Ce qui sort de l'écran, et les boutons ou liens de moins de 44 px sous le doigt. */
const defects = (page: Page) =>
  page.evaluate(() => {
    const shown = (e: Element) => e.getBoundingClientRect().width > 1 && !e.closest('.sr-only')
    const name = (e: Element) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)
    // Le titre d'une tuile s'étire sur tout l'en-tête : c'est lui qu'on touche.
    const touched = (e: Element) => (e.matches('.tile-toggle') ? (e.closest('.tile-top') ?? e.closest('.tile-head'))! : e)
    const out = [...document.querySelectorAll('main *')].filter((e) => shown(e) && e.getBoundingClientRect().right > innerWidth + 0.5)
    const small = [...document.querySelectorAll('main button, main a, main label.supp-row, nav a')].filter((e) => shown(e) && touched(e).getBoundingClientRect().height < 43.5)
    return { scroll: Math.max(0, document.documentElement.scrollWidth - innerWidth), out: out.map((e) => `${e.className || e.tagName} : ${name(e)}`), small: small.map(name) }
  })
const NONE = { scroll: 0, out: [], small: [] }

for (const width of [320, 390]) {
  test(`le fil à ${width} px : l'ordre du jour, rien ne dépasse, tout se touche`, async ({ page }) => {
    await openHome(page, width)
    await expect(page.locator('.line-time')).toHaveText(['07:30', '08:00', '12:45', /^À.faire$/, /^À.faire$/, '20:00', 'Eau'])
    expect(await defects(page)).toEqual(NONE)

    await page.getByRole('button', { name: 'Détails de la journée' }).click()
    await page.getByRole('button', { name: 'Petit-déjeuner', exact: true }).click()
    await page.getByRole('button', { name: 'Options du repas Petit-déjeuner' }).click()
    await page.getByRole('button', { name: /^Eau 1,25/ }).click()
    await expect(page.getByRole('button', { name: '+ 50 cl' })).toBeVisible()
    expect(await defects(page)).toEqual(NONE)

    // Toucher la tuile n'importe où (ici ses pastilles, sous le bouton étiré) la referme.
    await page.getByRole('img', { name: 'Protéines 135 g' }).click({ force: true })
    await expect(page.getByRole('button', { name: 'Petit-déjeuner', exact: true })).toHaveAttribute('aria-expanded', 'false')
  })
}

for (const width of [320, 390]) {
  test(`« + Ajouter » sur Dîner à ${width} px : le repas se crée à son heure et s’ouvre au-dessus de la barre d’onglets`, async ({ page }) => {
    await openHome(page, width)
    await page.getByRole('button', { name: 'Ajouter au repas Dîner' }).dblclick()
    const add = page.getByRole('button', { name: '+ Repas enregistré' })
    await expect(add).toBeVisible()
    await expect(page.locator('.line', { has: add }).locator('.line-time')).toHaveText('20:00')
    const [button, bar] = await Promise.all([add.boundingBox(), page.locator('.tabbar-pill').boundingBox()])
    expect(button!.y + button!.height).toBeLessThanOrEqual(bar!.y)
    await expect(page.locator('section.meal')).toHaveCount(3)
  })
}

test('un repas enregistré ajouté le matin apparaît à l’écran, même quand le fil est long', async ({ page }) => {
  const savedMeals = [{ id: 's1', name: 'Petit-déj habituel', items: [{ foodRef: 'custom:a', foodName: 'Avoine', grams: 80, per100 }] }]
  await openHome(page, 320, { savedMeals })
  await page.clock.setFixedTime(new Date(at(10, '06:30')))
  await page.reload()
  await page.getByRole('button', { name: '+ Nouveau repas' }).click()
  await page.getByRole('button', { name: 'Petit-déj habituel' }).click()
  const tile = page.locator('section.meal', { has: page.getByRole('button', { name: 'Petit-déj habituel' }) })
  await expect(tile).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.line', { has: tile }).locator('.line-time')).toHaveText('06:30')
})

test('commencer la séance depuis le Journal, la finir, la rouvrir et revenir au Journal', async ({ page }) => {
  await openHome(page, 390)
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: PECS.name })).toBeVisible()
  await page.getByRole('link', { name: 'Journal' }).click()
  await page.getByRole('button', { name: 'Reprendre la séance' }).click()
  await page.getByRole('button', { name: 'Valider la série 1' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Dips' })).toBeVisible()
  await page.waitForTimeout(500) // la carte ignore les touchers juste après un changement
  await page.getByRole('button', { name: 'Valider la série 1' }).click()
  await expect(page.getByText('Toutes les séries sont faites')).toBeVisible()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Séance terminée' })).toBeVisible()

  await page.getByRole('link', { name: 'Journal' }).click()
  const done = page.getByRole('link', { name: /Pectoraux/ })
  await expect(done).toContainText(/2.séries/)
  await expect(page.getByRole('button', { name: 'Commencer' })).toHaveCount(0)
  await done.click()
  await expect(page.getByText('Gagné aujourd’hui')).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Jeudi 10 décembre' })).toBeVisible()
})

/** Deux touchers rapides au même point de l'écran, comme un doigt : le second tombe sur ce qui vient d'arriver là. */
async function doubleTap(page: Page, x: number, y: number) {
  await page.touchscreen.tap(x, y)
  await page.waitForTimeout(170)
  await page.touchscreen.tap(x, y)
  await page.waitForTimeout(450)
}
const middle = async (page: Page, selector: string, nth = 0) => {
  const b = (await page.locator(selector).nth(nth).boundingBox())!
  return [b.x + b.width / 2, b.y + b.height / 2] as const
}
const stored = (page: Page, table: string) =>
  page.evaluate(async (table) => {
    const db: IDBDatabase = await new Promise((ok) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
    })
    const rows = await new Promise<any[]>((ok) => {
      const r = db.transaction(table).objectStore(table).getAll()
      r.onsuccess = () => ok(r.result)
    })
    db.close()
    return rows
  }, table)

test('toucher les calories restantes ouvre puis referme la tuile du haut', async ({ page }) => {
  await openHome(page, 390)
  const [x, y] = await middle(page, '.calories-left strong')
  await page.touchscreen.tap(x, y)
  await expect(page.getByLabel('Dépense totale du jour (kcal)')).toBeVisible()
  await page.getByLabel('Dépense totale du jour (kcal)').click()
  await expect(page.getByLabel('Dépense totale du jour (kcal)')).toBeFocused()
  await page.touchscreen.tap(x, y)
  await expect(page.getByLabel('Dépense totale du jour (kcal)')).toHaveCount(0)
})

test('double toucher sur un complément : lui seul est coché, puis lui seul est décoché', async ({ page }) => {
  const supplements = ['Créatine', 'Magnésium', 'Oméga 3'].map((name, order) => ({ id: `s${order}`, name, order }))
  await openHome(page, 390, { supplements, supplementIntakes: [] })
  await doubleTap(page, ...(await middle(page, 'label.supp-row', 1)))
  expect((await stored(page, 'supplementIntakes')).map((i) => i.name)).toEqual(['Magnésium'])

  await page.getByRole('checkbox', { name: 'Créatine pris' }).click()
  await expect(page.locator('section[aria-label="Compléments pris"] label')).toHaveCount(2)
  await page.waitForTimeout(450)
  await doubleTap(page, ...(await middle(page, 'section[aria-label="Compléments pris"] label', 0)))
  expect(await stored(page, 'supplementIntakes')).toHaveLength(1)
})

for (const scroll of [0, 100, 150]) {
  test(`double toucher sur « Commencer » (page descendue de ${scroll} px) : la séance s'ouvre intacte`, async ({ page }) => {
    await openHome(page, 390)
    // L'écran de séance déjà chargé, il s'affiche aussitôt.
    await page.getByRole('link', { name: 'Sport', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Sport' })).toBeVisible()
    await page.getByRole('link', { name: 'Journal' }).click()
    const start = page.getByRole('button', { name: 'Commencer' })
    await expect(start).toBeVisible()
    await page.waitForTimeout(450)
    await page.evaluate((y) => window.scrollTo(0, y), scroll)
    const b = (await start.boundingBox())!
    await doubleTap(page, b.x + b.width / 2, b.y + b.height / 2)
    await expect(page.getByRole('heading', { level: 1, name: PECS.name })).toBeVisible()
    const running = (await stored(page, 'workouts')).filter((w) => w.status === 'en-cours')
    expect(running).toHaveLength(1)
    expect(running[0].exercises.map((e: any) => [e.exerciseId, e.sets.length, e.unavailable ?? false])).toEqual([['bench-press', 0, false], ['dips', 0, false]])
  })
}
