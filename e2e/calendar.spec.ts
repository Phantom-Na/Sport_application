import { expect, test, type Page } from '@playwright/test'
import { NONE, count, defects, open } from './sport'

test.use({ timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true })

const at = (date: string, time: string) => new Date(`${date}T${time}:00+01:00`).toISOString()
const strength = (id: string, date: string, from: string, to: string, name: string) => ({ id, templateId: 'a', name, startedAt: at(date, from), endedAt: at(date, to), status: 'terminee', weeklyGoal: 3, exercises: [] })
const run = (id: string, date: string, time = '18:30', meters = 6200, seconds = 2100) => ({ id, date, time, meters, seconds, weeklyGoalKm: 15 })
const ride = (id: string, date: string, time = '09:30') => ({ id, date, time, meters: 38200, seconds: 6000, weeklyGoalKm: 80 })
const swim = (id: string, date: string, time = '12:15') => ({ id, date, time, meters: 1800, seconds: 2700, weeklyGoalKm: 4 })
const foot = (id: string, date: string, match?: object) => ({ id, date, time: '19:00', minutes: 90, weeklyGoal: 2, ...(match ? { match } : {}) })
const plan = (id: string, sport: string, date: string, time: string, minutes: number, more = {}) => ({ id, sport, date, time, minutes, ...more })

/** Un mois bien rempli : des jours à deux et trois sports, des séances qui se chevauchent, un jour manqué, du prévu. */
const FULL = {
  workouts: [
    strength('w1', '2026-12-01', '18:05', '19:10', 'Dos / Biceps'),
    strength('w2', '2026-12-03', '17:50', '18:55', 'Jambes / Épaules / Abdominaux'),
    strength('w3', '2026-12-07', '12:10', '13:15', 'Pecs / Triceps'),
    strength('w4', '2026-12-08', '05:45', '06:50', 'Dos / Biceps'),
  ],
  runs: [run('r1', '2026-12-02'), run('r2', '2026-12-07'), run('r3', '2026-12-08', '12:20'), run('r4', '2026-11-25')],
  rides: [ride('b1', '2026-12-05'), ride('b2', '2026-11-28')],
  swims: [swim('s1', '2026-12-08')],
  football: [foot('f1', '2026-12-06', { us: 12, them: 10, goals: 3, assists: 2 }), foot('f2', '2026-12-03')],
  plans: [
    plan('p1', 'football', '2026-12-03', '19:00', 90, { weekly: true }),
    plan('p2', 'course', '2026-12-09', '18:00', 45),
    plan('p3', 'musculation', '2026-12-11', '17:45', 60, { weekly: true }),
    plan('p4', 'velo', '2026-12-12', '09:30', 105),
    plan('p5', 'natation', '2026-12-12', '10:00', 45),
    plan('p6', 'course', '2027-03-20', '08:00', 120),
  ],
}
const day = (page: Page, name: RegExp) => page.getByRole('button', { name })

test('prévoir chaque jeudi, changer un seul jour, supprimer la suite', async ({ page }) => {
  await open(page, 390, {}, '#/programme')
  await page.getByRole('link', { name: /^Calendrier/ }).click()
  await day(page, /^Jeudi 17 décembre/).click()
  await page.getByRole('link', { name: '+ Prévoir un entraînement' }).click()
  await page.getByRole('button', { name: 'Football' }).click()
  // La page prend la couleur du football, la musculation garde la sienne.
  await expect(page.getByRole('button', { name: 'Musculation' })).toHaveCSS('color', 'rgb(141, 180, 255)')
  await page.getByLabel('Début').fill('19:00')
  await page.getByLabel('Durée').selectOption('90')
  await page.getByRole('switch', { name: /Chaque jeudi/ }).click()
  await page.getByRole('button', { name: 'Prévoir jusqu’à 20:30' }).click()
  await expect(day(page, /^Jeudi 17 décembre\. Prévu : Football/)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: /Prévu : Football/ })).toHaveCount(3)

  await day(page, /^Jeudi 24/).click()
  await page.getByRole('link', { name: /^Football Prévu/ }).click()
  await page.getByLabel('Jour', { exact: true }).fill('2026-12-23')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(day(page, /^Mercredi 23 décembre\. Prévu : Football/)).toHaveAttribute('aria-pressed', 'true')
  await expect(day(page, /^Jeudi 24 décembre$/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Prévu : Football/ })).toHaveCount(3)

  page.on('dialog', (d) => d.accept())
  await day(page, /^Jeudi 31/).click()
  await page.getByRole('link', { name: /^Football Prévu/ }).click()
  await page.getByRole('button', { name: 'Et les suivants' }).click()
  await page.getByRole('button', { name: 'Supprimer ce jour-là et les suivants' }).click()
  await expect(page.getByRole('button', { name: /Prévu : Football/ })).toHaveCount(2)
  expect(await count(page, 'plans')).toBe(2)
})

test('la séance notée remplit la case prévue, s’ouvre et ramène au même jour', async ({ page }) => {
  await open(page, 390, { plans: [plan('p', 'football', '2026-12-10', '17:00', 90)] }, '#/programme/calendrier?vue=semaine')
  await expect(day(page, /^Jeudi 10 décembre, aujourd’hui\. Prévu : Football/)).toBeVisible()
  await page.goto('./#/programme/football/noter')
  await page.getByRole('button', { name: 'Entraînement', exact: true }).click()
  await page.getByLabel('Temps de jeu en minutes').fill('80')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await page.goto('./#/programme/calendrier?vue=semaine')
  await expect(day(page, /^Jeudi 10 décembre, aujourd’hui\. Fait : Football\.$/)).toBeVisible()
  await page.getByRole('link', { name: /^Football Entraînement/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Entraînement du 10 décembre' })).toBeVisible()
  await page.getByRole('button', { name: 'Retour' }).click()
  await expect(page.getByRole('heading', { level: 2, name: '7 – 13 décembre' })).toBeVisible()
})

test('aujourd’hui reste cerné de blanc quand un autre jour est choisi ; le détail du jour touché est à l’écran', async ({ page }) => {
  await open(page, 390, FULL, '#/programme')
  const ring = (selector: string) => page.locator(selector).evaluate((e) => getComputedStyle(e, '::after').border)
  await expect.poll(() => ring('.cal-strip [aria-current] .cal-marks')).toMatch(/^2[.0-9]*px solid rgb\(255, 255, 255\)$/)
  await page.goto('./#/programme/calendrier?d=2026-12-03')
  await expect.poll(() => ring('.cal-month [aria-current] .cal-marks')).toMatch(/^2[.0-9]*px solid rgb\(255, 255, 255\)$/)
  await page.getByRole('button', { name: 'Semaine', exact: true }).click()
  await day(page, /^Mardi 1er? décembre/).click()
  const nav = (await page.getByRole('navigation').last().boundingBox())!
  await expect.poll(async () => { const row = (await page.locator('.cal-row').first().boundingBox())!; return row.y + row.height <= nav.y }).toBe(true)
  // Le choix en cours se voit aussi en musculation, la couleur de départ de l'appli.
  await page.goto('./#/programme/calendrier/prevoir?d=2026-12-11&id=p3')
  await expect(page.getByRole('button', { name: 'Ce jour-là', exact: true })).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

for (const width of [320, 390]) {
  test(`à ${width} px, rien ne dépasse et tout se touche dans le calendrier`, async ({ page }) => {
    await open(page, width, FULL, '#/programme')
    await expect(page.getByRole('link', { name: /^Calendrier/ })).toContainText('5 séances faites, 4 prévues cette semaine')
    expect(await defects(page), 'sport').toEqual(NONE)
    for (const [hash, shown] of [
      ['?d=2026-12-08', /^Décembre 2026$/],
      ['?vue=semaine&d=2026-12-08', /^7 – 13 décembre$/],
      ['?vue=semaine&d=2026-12-30', /^28 déc\. – 3 janv\. 2027$/],
      ['?vue=liste', /^À venir$/],
    ] as const) {
      await page.goto(`./#/programme/calendrier${hash}`)
      await expect(page.getByRole('heading', { level: 2, name: shown })).toBeVisible()
      expect(await defects(page), hash).toEqual(NONE)
    }
    await page.getByRole('button', { name: /^Voir les \d+ suivantes/ }).click()
    expect(await defects(page), 'tout ce qui vient').toEqual(NONE)
    await page.goto('./#/programme/calendrier/prevoir?d=2026-12-17&id=p1')
    await page.getByRole('button', { name: 'Et les suivants' }).click()
    expect(await defects(page), 'formulaire').toEqual(NONE)
  })
}
