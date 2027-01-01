import { expect, test, type Page } from '@playwright/test'
import { NONE, defects, open } from './sport'

test.use({ timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true })

const key = (n: number) => new Date(Date.UTC(2027, 0, n)).toISOString().slice(0, 10)
/** Les `n` premiers jours, tenus des deux côtés. */
const held = (n: number) => Array.from({ length: n }, (_, i) => ({ date: key(i + 1), sets: [i + 1], videoSent: true, videoReceived: true }))
const duel = (more = {}) => [{ id: 'pompes', rival: 'Sam', pauses: [], ...more }]
const at = (iso: string, hash = '#/programme/defi') => ({ now: iso, hash })

const show = (page: Page, width: number, tables: Parameters<typeof open>[2], { now, hash }: ReturnType<typeof at>) => open(page, width, tables, hash, now)
const mine = (page: Page) => page.getByRole('checkbox', { name: 'Moi : vidéo envoyée' })
const theirs = (page: Page) => page.getByRole('checkbox', { name: 'Sam : vidéo reçue' })
const hero = (page: Page) => page.getByRole('region', { name: 'Le jour' })

test('de la carte à une journée tenue, puis corriger la veille en touchant son carré', async ({ page }) => {
  await show(page, 390, { duel: duel(), duelDays: held(43) }, at('2027-02-14T18:30:00+01:00', '#/aujourdhui'))
  const tile = banner(page)
  await expect(tile).toContainText('Encore 45 pompes et ta vidéo avant 23 h 59')
  await tile.tap()
  await expect(page.getByRole('status')).toHaveText('0 / 45 pompes')
  await page.getByRole('button', { name: '+20' }).tap()
  await page.getByRole('button', { name: '+20' }).tap()
  await expect(page.getByRole('status')).toHaveText('40 / 45 pompes')
  await page.getByRole('button', { name: 'Tout est fait' }).tap()
  await expect(page.getByRole('status')).toHaveText('45 / 45 pompes')
  await mine(page).tap()
  await expect(page.getByRole('group', { name: 'Jours tenus' })).toContainText('Moi 44 jours')

  await expect(page.getByRole('link', { name: /^1 jour à vérifier/ })).toContainText('Samedi 13 février')
  await page.locator('[data-date="2027-02-13"]').tap()
  await expect(page.getByRole('heading', { level: 1, name: 'Jour 44' })).toBeVisible()
  await page.getByRole('button', { name: 'Tout est fait' }).tap()
  await mine(page).tap()
  await theirs(page).tap()
  await page.getByRole('link', { name: '‹ Retour' }).tap()
  await expect(page.getByRole('group', { name: 'Jours tenus' })).toContainText('Moi 45 jours')
  await expect(page.getByText('à vérifier')).toHaveCount(0)
  await page.getByRole('link', { name: '‹ Retour' }).tap()
  await expect(tile).toContainText('Journée tenue. Demain : 46 pompes')
})

test('toucher deux fois « Tout est fait » n’annule rien', async ({ page }) => {
  await show(page, 390, { duel: duel() }, at('2027-02-14T18:30:00+01:00'))
  const box = (await page.getByRole('button', { name: 'Tout est fait' }).boundingBox())!
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 4)
  await expect(page.getByRole('status')).toHaveText('45 / 45 pompes')
})

test('toucher deux fois un carré de l’année ne change rien au jour qui s’ouvre', async ({ page }) => {
  await show(page, 390, { duel: duel(), duelDays: held(150) }, at('2027-05-31T18:30:00+02:00'))
  const day = (n: number) => page.locator(`[data-date="${key(n)}"]`)
  for (const n of [139, 143, 147]) {
    const box = (await day(n).evaluate((e) => (e.scrollIntoView({ block: 'center' }), e.getBoundingClientRect().toJSON())))!
    const touch = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await touch()
    await page.waitForTimeout(120) // le temps que la page s'ouvre, comme au doigt
    await touch()
    await expect(page.getByRole('heading', { level: 1, name: `Jour ${n}` })).toBeVisible()
    await page.waitForTimeout(500)
    await expect(page.getByRole('status')).toHaveText(`${n} / ${n} pompes`)
    for (const video of await page.getByRole('checkbox').all()) await expect(video).toBeChecked()
    await page.getByRole('link', { name: '‹ Retour' }).tap()
    await expect(page.getByRole('heading', { level: 1, name: '365 pompes' })).toBeVisible()
  }
})

test('toucher deux fois un jour du mois ne change rien au jour qui s’ouvre', async ({ page }) => {
  await show(page, 390, { duel: duel(), duelDays: held(58) }, at('2027-02-28T18:30:00+01:00'))
  for (const n of [32, 40, 48, 55]) {
    const day = page.getByRole('region', { name: 'Février' }).getByRole('link', { name: `${n - 31} les deux vidéos sont là`, exact: true })
    for (const height of [844, 560]) {
      await page.setViewportSize({ width: 390, height })
      const box = await day.evaluate((e) => (e.scrollIntoView({ block: 'center' }), e.getBoundingClientRect().toJSON()))
      const touch = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
      await touch()
      await page.waitForTimeout(120) // le temps que la page s'ouvre, comme au doigt
      await touch()
      await expect(page.getByRole('heading', { level: 1, name: `Jour ${n}` })).toBeVisible()
      await page.waitForTimeout(500)
      await expect(page.getByRole('status')).toHaveText(`${n} / ${n} pompes`)
      for (const video of await page.getByRole('checkbox').all()) await expect(video).toBeChecked()
      await page.getByRole('link', { name: '‹ Retour' }).tap()
      await expect(page.getByRole('heading', { level: 1, name: '365 pompes' })).toBeVisible()
    }
  }
})

for (const width of [320, 390]) {
  test(`à ${width} px, « Moi » devient blanc et « Sam » rouge en touchant leur moitié, sans que rien ne bouge`, async ({ page }) => {
    await show(page, width, { duel: duel(), duelDays: held(44) }, at('2027-02-14T18:30:00+01:00'))
    const half = (box: ReturnType<typeof mine>) => box.locator('xpath=..')
    const look = () => Promise.all([mine, theirs].map((box) => half(box(page)).evaluate((e) => getComputedStyle(e).backgroundColor)))
    // Les ronds alignés d'une moitié à l'autre, et tout ce qui suit à sa place.
    const places = async () => {
      const middle = (e: Element) => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2 + scrollY)
      const [a, b, after] = await Promise.all([mine(page), theirs(page), page.getByRole('group', { name: 'Jours tenus' })].map((x) => x.evaluate(middle)))
      return { level: a === b, after }
    }
    const grey = 'rgb(38, 41, 55)', white = 'rgb(255, 255, 255)', red = 'rgb(224, 40, 30)'
    await expect(mine(page)).toBeDisabled()
    const start = await places()
    expect(start.level).toBe(true)
    await page.getByRole('button', { name: 'Tout est fait' }).tap()
    await expect(mine(page)).toBeEnabled()
    expect(await look()).toEqual([grey, grey])
    // Dans le coin de la moitié, loin du rond.
    await half(mine(page)).tap({ position: { x: 24, y: 100 } })
    await expect(mine(page)).toBeChecked()
    expect(await look()).toEqual([white, grey])
    expect(await places()).toEqual(start)
    const today = page.locator('.month [aria-current="date"]')
    await expect(today).toHaveClass('sent')
    await half(theirs(page)).tap({ position: { x: 100, y: 20 } })
    await expect(theirs(page)).toBeChecked()
    expect(await look()).toEqual([white, red])
    expect(await places()).toEqual(start)
    await expect(today).toHaveClass('both')
  })
}

test('les flèches du mois ne font pas bouger la page, et le mois choisi est encore là au retour d’un jour corrigé', async ({ page }) => {
  await show(page, 390, { duel: duel(), duelDays: held(44) }, at('2027-02-14T18:30:00+01:00'))
  const place = () => page.evaluate(() => ({ scroll: scrollY, steps: history.length }))
  const back = page.getByRole('button', { name: 'Mois précédent' })
  await expect(back).toBeVisible()
  await page.evaluate(() => scrollTo(0, 300))
  const before = await place()
  expect(before.scroll).toBe(300)
  await back.tap()
  const january = page.getByRole('region', { name: 'Janvier' })
  await expect(january).toBeVisible()
  expect(await place()).toEqual(before)
  await january.getByRole('link', { name: /^20 / }).tap()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Jour\s20$/)
  await page.goBack()
  await expect(january).toBeVisible()
})

test('le mois se lit sans la légende, même pendant une pause, et un prénom sans espace n’y déborde pas', async ({ page }) => {
  const days = held(44).map((d, i) => (i === 35 ? { ...d, videoReceived: false } : i === 36 ? { ...d, videoSent: false } : d))
  await show(page, 320, { duel: duel({ rival: 'W'.repeat(20), pauses: [{ from: '2027-02-12' }] }), duelDays: days }, at('2027-02-14T18:30:00+01:00'))
  const month = page.getByRole('region', { name: 'Février' })
  const look = (n: number) => month.locator('.month b').nth(n - 1).evaluate((e) => {
    const { backgroundColor, borderTopStyle, borderTopColor, textDecorationLine } = getComputedStyle(e)
    return `${backgroundColor} ${borderTopStyle === 'none' ? '' : `${borderTopStyle} ${borderTopColor}`} ${textDecorationLine}`.replace(/\s+/g, ' ')
  })
  const empty = 'rgba(0, 0, 0, 0)'
  expect(await look(4)).toBe('rgb(224, 40, 30) none')
  expect(await look(5)).toBe(`${empty} solid rgb(255, 255, 255) none`)
  expect(await look(6)).toBe(`${empty} dashed rgb(255, 98, 87) none`)
  expect(await look(13)).toBe(`${empty} line-through`)
  expect(await look(14)).toBe(`${empty} underline line-through`)
  expect(await defects(page)).toEqual(NONE)
})

test('toucher deux fois « Reprendre le défi » ouvre la page sans reprendre', async ({ page }) => {
  await show(page, 390, { duel: duel({ pauses: [{ from: '2027-02-10' }] }), duelDays: held(40) }, at('2027-02-14T18:30:00+01:00'))
  const box = (await page.getByRole('link', { name: 'Reprendre le défi' }).boundingBox())!
  // Le bas du lien : là où arrive le bouton de la page suivante.
  const touch = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 6)
  await touch()
  await page.waitForTimeout(120) // le temps que la page s'ouvre, comme au doigt
  await touch()
  await expect(page.getByRole('heading', { level: 1, name: 'Blessé ou malade' })).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.getByLabel('Jour de la reprise')).toBeVisible()
})

test('écrire le prénom avant le départ, puis mettre en pause et reprendre pendant le défi', async ({ page }) => {
  await show(page, 390, {}, at('2026-12-31T20:00:00+01:00'))
  await expect(page.getByRole('status')).toHaveText('1 jour avant le départ')
  await page.getByLabel('Prénom de l’autre').fill('Sam')
  await page.getByRole('button', { name: 'Enregistrer' }).tap()
  await expect(page.getByRole('button', { name: /^Contre Sam/ })).toBeVisible()

  await page.clock.setFixedTime(new Date('2027-01-10T20:00:00+01:00'))
  await page.reload()
  await expect(hero(page)).toContainText('Jour 10 sur 365')
  await page.getByRole('link', { name: /^Blessé ou malade/ }).tap()
  await page.getByLabel('Premier jour sans pompes').fill('2027-01-09')
  await page.getByRole('button', { name: 'Mettre en pause ce jour-là' }).tap()
  await expect(hero(page)).toContainText('En pause depuis le samedi 9 janvier')

  await page.clock.setFixedTime(new Date('2027-01-12T08:00:00+01:00'))
  await page.reload()
  await page.getByRole('link', { name: 'Reprendre le défi' }).tap()
  await expect(page.getByLabel('Jour de la reprise')).toHaveValue('2027-01-12')
  await page.waitForTimeout(450) // plus tôt, ce serait un double toucher : ignoré
  await page.getByRole('button', { name: 'Reprendre ce jour-là' }).tap()
  await expect(hero(page)).toContainText('Jour 9 sur 365')
  await expect(page.getByRole('status')).toHaveText('0 / 9 pompes')
  await page.getByRole('link', { name: /^Blessé ou malade/ }).tap()
  await expect(page.getByRole('list', { name: 'Vos pauses' })).toContainText('Du 9 au 11 janvier 3 jours')
  await expect(page.getByText('Dernier jour du défi : lundi 3 janvier 2028.')).toBeVisible()
})

for (const width of [320, 390]) {
  test(`à ${width} px, rien ne dépasse et tout se touche sur les écrans du défi`, async ({ page }) => {
    const long = { rival: 'Maximilienne-Aurélie' }
    const check = async (what: string) => expect(await defects(page), what).toEqual(NONE)
    // Le dernier jour, une journée presque pleine et deux jours à vérifier : les plus grands nombres.
    const days = [...held(364).filter((d) => !['2027-12-28', '2027-12-30'].includes(d.date)), { date: '2027-12-31', sets: [340, 20] }]
    await show(page, width, { duel: duel(long), duelDays: days }, at('2027-12-31T21:00:00+01:00', '#/aujourdhui'))
    await expect(banner(page)).toContainText('360 / 365 pompes')
    await check('carte')
    await page.goto('./#/programme/defi')
    await expect(page.getByRole('status')).toHaveText('360 / 365 pompes')
    await check('jour')
    await page.getByRole('button', { name: 'Tout est fait' }).click()
    await expect(page.getByRole('button', { name: /365 pompes faites/ })).toBeVisible()
    await check('jour fini')
    await page.getByRole('button', { name: /^Contre/ }).click()
    await expect(page.getByLabel('Prénom de l’autre')).toBeFocused()
    await check('prénom')
    await page.goto('./#/programme/defi?d=2027-12-30')
    await expect(page.getByRole('heading', { level: 1, name: 'Jour 364' })).toBeVisible()
    await check('jour passé')
    await page.goto('./#/programme/defi/regles')
    await expect(page.getByRole('heading', { level: 1, name: 'Les règles' })).toBeVisible()
    await check('règles')
    await page.goto('./#/programme/defi/pause')
    await expect(page.getByRole('button', { name: 'Mettre en pause ce jour-là' })).toBeVisible()
    await check('pause')
    await page.getByRole('button', { name: 'Mettre en pause ce jour-là' }).click()
    await expect(page.getByRole('status')).toHaveText('365 pompes à la reprise')
    await check('en pause')
    await page.goto('./#/programme/defi/pause')
    await expect(page.getByRole('list', { name: 'Vos pauses' })).toBeVisible()
    await check('reprise')
  })

  test(`à ${width} px, avant le départ et après une fin repoussée en 2028`, async ({ page }) => {
    await show(page, width, {}, at('2026-12-27T21:00:00+01:00'))
    await expect(page.getByRole('status')).toHaveText('5 jours avant le départ')
    await expect(page.getByLabel('Prénom de l’autre')).toBeVisible()
    expect(await defects(page), 'avant').toEqual(NONE)
    await show(page, width, { duel: duel({ pauses: [{ from: '2027-03-01', to: '2027-04-20' }] }), duelDays: held(59) }, at('2028-03-01T09:00:00+01:00'))
    await expect(page.getByRole('status')).toHaveText('59 / 365 jours')
    await expect(page.getByText('Févr. 2028')).toBeVisible()
    expect(await defects(page), 'après').toEqual(NONE)
  })
}

const banner = (page: Page) => page.getByRole('link', { name: /^Défi de l’année 2027/ })
const paused = { pauses: [{ from: '2027-02-15' }] }

for (const [name, now, tables] of [
  ['premier jour', '2027-01-01T10:00:00+01:00', { duel: duel() }],
  ['grand jour', '2027-12-31T10:00:00+01:00', { duel: duel(), duelDays: [{ date: '2027-12-31', sets: [100, 100] }] }],
  ['en pause', '2027-02-20T10:00:00+01:00', { duel: duel(paused) }],
  ['terminé', '2028-01-02T10:00:00+01:00', { duel: duel(), duelDays: held(365) }],
] as const)
  test(`tout en haut du Journal à 320 px, sans débordement (${name})`, async ({ page }) => {
    await show(page, 320, tables as never, at(now, '#/aujourdhui'))
    await expect(banner(page)).toBeVisible()
    const [card, date] = [(await banner(page).boundingBox())!, (await page.getByRole('heading', { level: 1 }).boundingBox())!]
    expect(card.y + card.height).toBeLessThan(date.y)
    expect(await defects(page)).toEqual(NONE)
  })

for (const [width, now, days] of [
  [390, '2027-02-14T18:30:00+01:00', 43],
  // La phrase la plus longue sur un petit écran : elle tient sur une ligne même avant l'arrivée des polices.
  [320, '2027-06-01T18:30:00+02:00', 151],
  [375, '2027-06-01T18:30:00+02:00', 151],
  // Après la fin, le bilan.
  [320, '2028-01-02T10:00:00+01:00', 365],
] as const)
  test(`la place du défi est gardée à l’ouverture : la date ne bouge pas (${width} px, ${now.slice(0, 10)})`, async ({ page }) => {
    await page.addInitScript(() => {
      const seen = ((window as never as { tops: number[] }).tops = [])
      const look = () => {
        const top = document.querySelector('.day-head')?.getBoundingClientRect().top
        if (top !== undefined) (seen as number[]).push(Math.round(top))
        requestAnimationFrame(look)
      }
      look()
    })
    await show(page, width, { duel: duel(), duelDays: held(days) }, at(now, '#/aujourdhui'))
    await page.reload()
    await expect(banner(page)).toBeVisible()
    await page.waitForTimeout(300)
    const tops = await page.evaluate(() => (window as never as { tops: number[] }).tops)
    expect(tops.length).toBeGreaterThan(3)
    // À un pixel près, pour l'arrondi des polices.
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1)
  })

for (const [name, width, more] of [
  ['390 px', 390, {}],
  // Avec le rappel de sauvegarde, la carte descend au-dessus des « + » du défi.
  ['320 px, sous le rappel de sauvegarde', 320, { meta: [{ key: 'firstUseAt', value: '2026-01-01T08:00:00.000Z' }] }],
] as const)
  test(`du Journal au défi et retour au même jour, sans rien compter en touchant deux fois (${name})`, async ({ page }) => {
    await show(page, width, { duel: duel(), ...more } as never, at('2027-02-14T18:30:00+01:00', '#/aujourdhui?d=2027-02-12'))
    if (width === 320) await expect(page.locator('.top-banners')).toContainText('sauvegarde')
    const box = (await banner(page).boundingBox())!
    for (const [x, y] of [0.15, 0.5, 0.85].flatMap((x) => [0.1, 0.3, 0.5, 0.7, 0.9].map((y) => [x, y]))) {
      const touch = () => page.touchscreen.tap(box.x + box.width * x, box.y + box.height * y)
      await touch()
      await page.waitForTimeout(120)
      await touch()
      await page.waitForTimeout(400)
      await expect(page.getByRole('heading', { level: 1, name: /^365/ }), `${x} ${y}`).toBeVisible()
      await expect(page.getByRole('status'), `${x} ${y}`).toHaveText('0 / 45 pompes')
      await page.getByRole('link', { name: '‹ Retour' }).tap()
      await expect(page).toHaveURL(/#\/aujourdhui\?d=2027-02-12$/)
      await expect(banner(page)).toBeVisible()
    }
  })

test('à 320 px, la carte garde la même hauteur toute l’année', async ({ page }) => {
  const heights: number[] = []
  for (const [now, tables] of [
    ['2027-01-01T10:00:00+01:00', { duel: duel() }],
    ['2027-12-31T10:00:00+01:00', { duelDays: [{ date: '2027-12-31', sets: [100] }] }],
    ['2027-12-31T20:00:00+01:00', { duelDays: [{ date: '2027-12-31', sets: [365], videoSent: true }] }],
    ['2027-12-30T20:00:00+01:00', { duelDays: [{ date: '2027-12-30', sets: [364] }] }],
    ['2027-07-02T20:00:00+02:00', { duelDays: held(183) }],
    ['2027-09-20T10:00:00+02:00', { duel: duel({ pauses: [{ from: '2027-09-14' }] }) }],
    ['2028-01-01T10:00:00+01:00', { duelDays: held(365) }],
  ] as const) {
    await show(page, 320, tables as never, at(now, '#/aujourdhui'))
    await expect(banner(page)).toBeVisible()
    await page.waitForTimeout(200)
    heights.push(Math.round((await banner(page).boundingBox())!.height))
  }
  expect(new Set(heights), String(heights)).toEqual(new Set([heights[0]]))
})
