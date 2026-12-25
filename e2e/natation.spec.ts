import { expect, test } from '@playwright/test'
import { NONE, count, defects, note, open } from './sport'

test.use({ timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true })

const swim = (id: string, date: string, meters: number, seconds: number, more = {}) => ({ id, date, time: '12:15', meters, seconds, weeklyGoalKm: 4, ...more })
/** Des nombres longs : cinq chiffres de mètres, plusieurs heures. */
const SWIMS = [
  swim('a', '2026-11-04', 21_250, 28_799), swim('b', '2026-11-20', 25_975, 36_605, { feeling: 'normal', openWater: true }), swim('c', '2026-12-02', 32_675, 43_210),
  swim('d', '2026-12-08', 1500, 13_499, { feeling: 'facile' }), swim('today', '2026-12-10', 12_425, 17_999, { feeling: 'normal', openWater: true }),
]

test('noter une séance depuis le Journal, changer d’échelon, revenir au Journal sans repasser par le formulaire', async ({ page }) => {
  await open(page, 390, { swims: [swim('o1', '2026-11-24', 1500, 1980), swim('o2', '2026-12-01', 1500, 1980), swim('o3', '2026-12-08', 1500, 1980)] })
  await note(page, 'Natation')
  await page.getByLabel('Distance en mètres').fill('1 800')
  await page.getByLabel('Minutes').fill('38')
  await page.getByLabel('Secondes').fill('24')
  await expect(page.getByRole('status', { name: 'Ton allure' })).toContainText('2:08')
  await expect(page.getByLabel('Départ')).toHaveValue('18:21')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  const party = page.getByRole('dialog', { name: 'Nouvel échelon !' })
  await expect(party.locator('.new-rank-name')).toHaveText(/^Poisson-\u2060clown$/)
  await party.getByRole('button', { name: 'Continuer' }).click()
  await expect(page.getByRole('region', { name: 'Expérience gagnée' })).toContainText('+120')

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Jeudi 10 décembre' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const tile = page.getByRole('link', { name: /^Natation · 1/ })
  await expect(tile).toContainText('+120')
  await expect(page.locator('.line', { has: tile }).locator('.line-time')).toHaveText('18:21')
  await tile.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Séance du 10 décembre' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect([await count(page, 'swims'), await count(page, 'runs'), await count(page, 'rides')]).toEqual([4, 0, 0])
})

test('supprimer une séance fait redescendre', async ({ page }) => {
  await open(page, 390, { swims: [swim('old', '2026-12-08', 4000, 5200)] }, '#/programme/natation')
  await expect(page.getByRole('link', { name: /^Échelon/ })).toContainText('200')
  page.on('dialog', (d) => d.accept())
  await page.getByRole('list', { name: 'Tes séances' }).getByRole('link').click()
  await page.getByRole('link', { name: 'Modifier' }).click()
  await page.getByRole('button', { name: 'Supprimer cette séance' }).click()
  await expect(page.getByText('Aucune séance pour l’instant.')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Échelon/ })).toContainText('Crevette · 1 sur 12 · 0')
})

test.describe('« Quel sport ? »', () => {
  test('Échap, « Annuler » et toucher à côté la ferment, et rendent la main au bouton', async ({ page }) => {
    await open(page, 390, {})
    const button = page.getByRole('button', { name: '+ Noter un sport' })
    const sheet = page.getByRole('dialog', { name: 'Quel sport ?' })
    for (const close of [
      () => page.keyboard.press('Escape'),
      () => sheet.getByRole('button', { name: 'Annuler' }).click(),
      () => page.touchscreen.tap(195, 60),
    ]) {
      await button.click()
      await expect(sheet).toBeVisible()
      await page.waitForTimeout(450)
      await close()
      await expect(sheet).toBeHidden()
      await expect(button).toBeFocused()
    }
    await expect(page.getByRole('heading', { level: 1, name: 'Jeudi 10 décembre' })).toBeVisible()
  })

  test('double toucher sur le bouton : la feuille reste ouverte, aucun sport n’est choisi', async ({ page }) => {
    await open(page, 390, {})
    const button = page.getByRole('button', { name: '+ Noter un sport' })
    const sheet = page.getByRole('dialog', { name: 'Quel sport ?' })
    // À toutes les hauteurs : le doigt tomberait sinon sur un sport, sur « Annuler » ou à côté.
    for (const y of [300, 520, 600, 680, 780]) {
      await button.evaluate((b, y) => {
        document.body.style.paddingBottom = '900px'
        window.scrollBy(0, b.getBoundingClientRect().top - y)
      }, y)
      const b = (await button.boundingBox())!
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
      await page.waitForTimeout(170)
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
      await page.waitForTimeout(450)
      await expect(sheet, `à ${y} px`).toBeVisible()
      expect(page.url()).not.toContain('noter')
      await page.keyboard.press('Escape')
    }
  })
})

for (const width of [320, 390]) {
  test(`à ${width} px, rien ne dépasse et tout se touche sur les écrans de la natation`, async ({ page }) => {
    await open(page, width, { swims: SWIMS })
    await expect(page.getByRole('link', { name: /^Natation · 12/ })).toBeVisible()
    expect(await defects(page), 'journal').toEqual(NONE)

    // La feuille tient dans l'écran, collée en bas, et chaque ligne se touche.
    await page.getByRole('button', { name: '+ Noter un sport' }).click()
    const sheet = page.getByRole('dialog', { name: 'Quel sport ?' })
    await expect(sheet).toBeVisible()
    const box = (await sheet.boundingBox())!
    expect([box.x, box.width, box.y + box.height]).toEqual([0, width, page.viewportSize()!.height])
    for (const row of await sheet.locator('a, button').all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await page.keyboard.press('Escape')

    for (const [hash, title] of [
      ['#/programme', 'Sport'],
      ['#/programme/natation', 'Natation'],
      ['#/programme/echelon?sport=natation', 'Échelon'],
      ['#/programme/natation/noter?id=b', 'Modifier la séance'],
      ['#/programme/natation/fin?id=b', 'Séance du 20 novembre'],
      ['#/programme/natation/fin?id=today', 'Séance du 10 décembre'],
    ]) {
      await page.goto(`./${hash}`)
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await expect(page.locator('main[aria-busy="true"]')).toHaveCount(0)
      expect(await defects(page), title).toEqual(NONE)
    }

    // Les deux records se partagent la ligne à égalité.
    await page.goto('./#/programme/natation')
    const records = page.getByRole('list', { name: 'Tes records' }).getByRole('listitem')
    await expect(records).toHaveCount(2)
    const [a, b] = await records.evaluateAll((items) => items.map((i) => i.getBoundingClientRect()))
    expect([a.top, Math.round(a.width)]).toEqual([b.top, Math.round(b.width)])

  })

  test(`à ${width} px, la fête puis la liste des animaux au nom long tiennent dans l’écran`, async ({ page }) => {
    // 100 XP par jour, sans record ni objectif : tout juste 1 800, puis tout juste 7 500.
    for (const [count, name] of [[18, 'Poisson-globe'], [75, 'Tortue de mer']] as const) {
      const swims = Array.from({ length: count }, (_, i) => swim(i ? `s${i}` : 'new', new Date(Date.UTC(2026, 11, 10 - i)).toISOString().slice(0, 10), 1000, 1300, { weeklyGoalKm: 50 }))
      await open(page, width, { swims }, '#/programme/natation/fin?id=new&nouveau=1')
      await expect(page.locator('.new-rank-name')).toHaveText(new RegExp(name.replace('-', '-\\u2060')))
      // Le nom entier sur une ligne : ni son chiffre, ni sa fin après le tiret ne passent dessous.
      const lines = await page.locator('.new-rank-name').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
      expect(lines, name).toBe(1)
      const cut = await page.locator('.new-rank').evaluate((d) => [...d.querySelectorAll('*')].filter((e) => !(e instanceof SVGElement) && e.scrollWidth > e.clientWidth + 1).map((e) => e.className))
      expect(cut, name).toEqual([])
      expect(await defects(page), name).toEqual(NONE)
      await page.goto('./#/programme/echelon?sport=natation')
      await expect(page.locator('.journey > li.current')).toHaveAttribute('aria-label', new RegExp(name))
      expect(await defects(page), `liste, ${name}`).toEqual(NONE)
    }
  })
}
