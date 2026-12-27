import { expect, test, type Page } from '@playwright/test'
import { NONE, defects, open } from './sport'

test.use({ timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true })

const key = (n: number) => new Date(Date.UTC(2027, 0, n)).toISOString().slice(0, 10)
/** Les `n` premiers jours, tenus des deux côtés. */
const held = (n: number) => Array.from({ length: n }, (_, i) => ({ date: key(i + 1), sets: [i + 1], videoSent: true, videoReceived: true }))
const duel = (more = {}) => [{ id: 'pompes', rival: 'Sam', pauses: [], ...more }]
const at = (iso: string, hash = '#/programme/defi') => ({ now: iso, hash })

const show = (page: Page, width: number, tables: Parameters<typeof open>[2], { now, hash }: ReturnType<typeof at>) => open(page, width, tables, hash, now)
const hero = (page: Page) => page.getByRole('region', { name: 'Le jour' })

test('de la tuile à une journée tenue, puis corriger la veille en touchant son carré', async ({ page }) => {
  await show(page, 390, { duel: duel(), duelDays: held(43) }, at('2027-02-14T18:30:00+01:00', '#/programme'))
  const tile = page.getByRole('link', { name: /^Défi/ })
  await expect(tile).toContainText('Encore 45 pompes et ta vidéo avant 23 h 59')
  await tile.tap()
  await expect(page.getByRole('status')).toHaveText('0 / 45 pompes')
  await page.getByRole('button', { name: '+20' }).tap()
  await page.getByRole('button', { name: '+20' }).tap()
  await expect(page.getByRole('status')).toHaveText('40 / 45 pompes')
  await page.getByRole('button', { name: 'Tout est fait' }).tap()
  await expect(page.getByRole('status')).toHaveText('45 / 45 pompes')
  await page.getByText('Ma vidéo est envoyée').tap()
  await expect(page.getByRole('group', { name: 'Jours tenus' })).toContainText('Toi 44 jours')

  await expect(page.getByRole('link', { name: /^1 jour à vérifier/ })).toContainText('Samedi 13 février')
  await page.locator('[data-date="2027-02-13"]').tap()
  await expect(page.getByRole('heading', { level: 1, name: 'Jour 44' })).toBeVisible()
  await page.getByRole('button', { name: 'Tout est fait' }).tap()
  await page.getByText('Ma vidéo est envoyée').tap()
  await page.getByText('Vidéo de Sam reçue').tap()
  await page.getByRole('link', { name: '‹ Retour' }).tap()
  await expect(page.getByRole('group', { name: 'Jours tenus' })).toContainText('Toi 45 jours')
  await expect(page.getByText('à vérifier')).toHaveCount(0)
  await page.getByRole('link', { name: '‹ Retour' }).tap()
  await expect(page.getByRole('link', { name: /^Défi/ })).toContainText('Journée tenue. Demain : 46 pompes')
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
    await show(page, width, { duel: duel(long), duelDays: days }, at('2027-12-31T21:00:00+01:00', '#/programme'))
    await expect(page.getByRole('link', { name: /^Défi/ })).toContainText('360 / 365 pompes')
    await check('tuile')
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
    await show(page, width, {}, at('2026-12-27T21:00:00+01:00', '#/programme'))
    await expect(page.getByRole('link', { name: /^Défi/ })).toContainText('5 jours avant le départ')
    expect(await defects(page), 'tuile avant').toEqual(NONE)
    await page.goto('./#/programme/defi')
    await expect(page.getByLabel('Prénom de l’autre')).toBeVisible()
    expect(await defects(page), 'avant').toEqual(NONE)
    await show(page, width, { duel: duel({ pauses: [{ from: '2027-03-01', to: '2027-04-20' }] }), duelDays: held(59) }, at('2028-03-01T09:00:00+01:00'))
    await expect(page.getByRole('status')).toHaveText('59 / 365 jours')
    await expect(page.getByText('Févr. 2028')).toBeVisible()
    expect(await defects(page), 'après').toEqual(NONE)
  })
}
