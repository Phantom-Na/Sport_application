import { expect, test } from '@playwright/test'
import { NONE, count, defects, open } from './sport'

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

test('noter une course depuis le Journal, lire son bilan, revenir au Journal sans repasser par le formulaire', async ({ page }) => {
  await open(page, 390, { runs: [run('old', 8, 5.25, 1799)] })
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
  expect(await count(page, 'runs')).toBe(2)
})

test('double toucher sur « Enregistrer » : une seule course, et son bilan reste à l’écran', async ({ page }) => {
  await open(page, 390, { runs: [] }, '#/programme/course/noter')
  await page.getByLabel('Distance en kilomètres').fill('5')
  await page.getByLabel('Minutes').fill('28')
  const b = (await page.getByRole('button', { name: 'Enregistrer' }).boundingBox())!
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(170)
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(450)
  await expect(page.getByRole('heading', { level: 1, name: 'Course enregistrée' })).toBeVisible()
  expect(await count(page, 'runs')).toBe(1)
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
  await open(page, 390, { runs: [run('old', 8, 5.25, 1799)] }, '#/programme/course')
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

for (const width of [320, 390]) {
  test(`à ${width} px, rien ne dépasse et tout se touche sur les écrans de la course`, async ({ page }) => {
    await open(page, width, { runs: RUNS })
    // « Course » et « Vélo » côte à côte, sous « + Nouveau repas ».
    const box = async (role: 'button' | 'link', name: string) => (await page.getByRole(role, { name }).boundingBox())!
    const [meal, course, bike] = [await box('button', '+ Nouveau repas'), await box('link', 'Noter une course'), await box('link', 'Noter une sortie à vélo')]
    expect([meal.height, course.height, bike.height, bike.y - course.y, Math.round(bike.width - course.width)]).toEqual([52, 52, 52, 0, 0])
    expect(course.y).toBeGreaterThan(meal.y + meal.height)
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
