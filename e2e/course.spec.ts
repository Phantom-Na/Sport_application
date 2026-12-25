import { expect, test, type Page } from '@playwright/test'

test.use({ timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true })

const run = (id: string, day: number, km: number, seconds: number, more = {}) => ({
  id, date: `2026-12-${String(day).padStart(2, '0')}`, time: '17:10', meters: km * 1000, seconds, weeklyGoalKm: 15, ...more,
})
/** Des nombres longs : plus d'une heure, deux décimales, des kilomètres à trois chiffres. */
const RUNS = [
  run('a', 1, 10.55, 3999), run('b', 3, 100.25, 39_600), run('c', 7, 21.1, 7450, { feeling: 'dur' }), run('d', 8, 5.25, 1799, { feeling: 'facile' }),
  ...Array.from({ length: 8 }, (_, i) => ({ ...run(`n${i}`, 1, 12.35, 4321), date: `2026-11-${String(i * 3 + 2).padStart(2, '0')}` })),
  run('today', 10, 21.35, 7199, { feeling: 'normal' }),
]

async function open(page: Page, width: number, runs: object[], hash = '') {
  await page.setViewportSize({ width, height: width === 320 ? 640 : 844 })
  await page.clock.setFixedTime(new Date('2026-12-10T19:00:00+01:00'))
  await page.goto('./')
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await page.evaluate(async (runs) => {
    const db: IDBDatabase = await new Promise((ok) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
    })
    await new Promise<void>((ok) => {
      const tx = db.transaction(['runs', 'programSettings'], 'readwrite')
      for (const row of runs) tx.objectStore('runs').put(row)
      tx.objectStore('programSettings').put({ key: 'weeklyRunKm', value: 15 })
      tx.oncomplete = () => ok()
    })
    db.close()
  }, runs)
  await page.goto(`./${hash}`)
  await page.reload()
}
const countRuns = (page: Page) =>
  page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((ok) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
    })
    const n = await new Promise<number>((ok) => {
      const r = db.transaction('runs').objectStore('runs').count()
      r.onsuccess = () => ok(r.result)
    })
    db.close()
    return n
  })

test('noter une course depuis le Journal, lire son bilan, revenir au Journal sans repasser par le formulaire', async ({ page }) => {
  await open(page, 390, [run('old', 8, 5.25, 1799)])
  await page.getByRole('link', { name: 'Noter une course' }).click()
  await page.getByLabel('Distance en kilomètres').fill('8')
  await page.getByLabel('Minutes').fill('43')
  await page.getByLabel('Secondes').fill('12')
  await expect(page.getByRole('status', { name: 'Ton allure' })).toContainText('5:24')
  await expect(page.getByLabel('Départ')).toHaveValue('18:16')
  await page.getByRole('button', { name: 'Normal' }).click()
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Course enregistrée' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Expérience gagnée' })).toContainText('+120')

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Jeudi 10 décembre' })).toBeVisible()
  const tile = page.getByRole('link', { name: /^Course · 8/ })
  await expect(tile).toContainText(/\+120.XP/)
  await expect(page.locator('.line', { has: tile }).locator('.line-time')).toHaveText('18:16')
  await tile.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Course du 10 décembre' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Jeudi 10 décembre' })).toBeVisible()
  expect(await countRuns(page)).toBe(2)
})

test('double toucher sur « Enregistrer » : une seule course, et son bilan reste à l’écran', async ({ page }) => {
  await open(page, 390, [], '#/programme/course/noter')
  await page.getByLabel('Distance en kilomètres').fill('5')
  await page.getByLabel('Minutes').fill('28')
  const b = (await page.getByRole('button', { name: 'Enregistrer' }).boundingBox())!
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(170)
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(450)
  await expect(page.getByRole('heading', { level: 1, name: 'Course enregistrée' })).toBeVisible()
  expect(await countRuns(page)).toBe(1)
})

test('la page Course à pied s’ouvre hors ligne après une première visite', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  if (!(await page.evaluate(() => navigator.serviceWorker.controller !== null))) await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await context.setOffline(true)
  await page.goto('./#/programme/course')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Course à pied' })).toBeVisible()
  await expect(page.getByText('Aucune course pour l’instant.')).toBeVisible()
})

test('supprimer une course, puis revenir en arrière : la page Course à pied, pas une erreur', async ({ page }) => {
  await open(page, 390, [run('old', 8, 5.25, 1799)], '#/programme/course')
  page.on('dialog', (d) => d.accept())
  await page.getByRole('list', { name: 'Tes courses' }).getByRole('link').click()
  await page.getByRole('link', { name: 'Modifier' }).click()
  await page.getByRole('button', { name: 'Supprimer cette course' }).click()
  await expect(page.getByText('Aucune course pour l’instant.')).toBeVisible()
  for (let i = 0; i < 2; i++) {
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: 'Course à pied' })).toBeVisible()
  }
})

/** Ce qui sort de l'écran, les textes coupés, et les boutons, liens et cases de moins de 44 px sous le doigt. */
const defects = (page: Page) =>
  page.evaluate(() => {
    const shown = (e: Element) => e.getBoundingClientRect().width > 1 && !e.closest('.sr-only')
    const name = (e: Element) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)
    // Le bord du contenu, pas celui de l'écran : une case qui mange la marge est déjà un défaut.
    const main = document.querySelector('main')!
    const edge = main.getBoundingClientRect().right - parseFloat(getComputedStyle(main).paddingRight)
    const all = [...document.querySelectorAll('main *')].filter((e) => shown(e) && !(e instanceof SVGElement))
    const out = all.filter((e) => e.getBoundingClientRect().right > edge + 0.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'))
    // Le titre d'une tuile s'étire sur tout l'en-tête : c'est lui qu'on touche.
    const touched = (e: Element) => (e.matches('.tile-toggle') ? (e.closest('.tile-top') ?? e.closest('.tile-head'))! : e)
    const small = [...document.querySelectorAll('main button, main a, main input, nav a')].filter((e) => shown(e) && touched(e).getBoundingClientRect().height < 43.5)
    return { scroll: Math.max(0, document.documentElement.scrollWidth - innerWidth), out: out.map((e) => `${e.className || e.tagName} : ${name(e)}`), small: small.map(name) }
  })

for (const width of [320, 390]) {
  test(`à ${width} px, rien ne dépasse et tout se touche sur les écrans de la course`, async ({ page }) => {
    await open(page, width, RUNS)
    const NONE = { scroll: 0, out: [], small: [] }
    // Une ligne chacun : « + Nouveau repas » et « Course » côte à côte.
    const [meal, course] = await Promise.all([page.getByRole('button', { name: '+ Nouveau repas' }).boundingBox(), page.getByRole('link', { name: 'Noter une course' }).boundingBox()])
    expect([meal!.height, course!.height, course!.y - meal!.y]).toEqual([52, 52, 0])
    await expect(page.getByRole('link', { name: /^Course · 21,35/ })).toBeVisible()
    expect(await defects(page), 'journal').toEqual(NONE)

    for (const [hash, title] of [
      ['#/programme', 'Sport'],
      ['#/programme/musculation', 'Musculation'],
      ['#/programme/course', 'Course à pied'],
      ['#/programme/echelon?sport=course', 'Échelon'],
      ['#/programme/course/noter?id=b', 'Modifier la course'],
      ['#/programme/course/fin?id=b', 'Course du 3 décembre'],
      ['#/programme/course/fin?id=today', 'Course du 10 décembre'],
    ]) {
      await page.goto(`./${hash}`)
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await expect(page.locator('main[aria-busy="true"]')).toHaveCount(0)
      expect(await defects(page), title).toEqual(NONE)
    }

    // Les barres se remplissent, et les trois records tiennent sur une ligne.
    await page.goto('./#/programme')
    const fill = page.getByRole('link', { name: /^Course à pied/ }).locator('.bar-fill')
    expect((await fill.boundingBox())!.width).toBeGreaterThan(100)
    await page.goto('./#/programme/course')
    const records = page.getByRole('list', { name: 'Tes records' }).getByRole('listitem')
    await expect(records).toHaveCount(3)
    const tops = await records.evaluateAll((items) => items.map((i) => i.getBoundingClientRect().top))
    expect(new Set(tops).size).toBe(1)
  })
}
