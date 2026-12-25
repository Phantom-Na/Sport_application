import { expect, test } from '@playwright/test'
import { NONE, count, defects, note, open } from './sport'

test.use({ timezoneId: 'Europe/Paris', locale: 'fr-FR', hasTouch: true })

const training = (id: string, date: string, more = {}) => ({ id, date, time: '18:30', minutes: 75, weeklyGoal: 2, ...more })
const match = (id: string, date: string, us: number, them: number, goals = 0, assists = 0, more = {}) => training(id, date, { minutes: 90, match: { us, them, goals, assists }, ...more })
/** Une séance chaque jour jusqu'au 30 novembre : 800 XP par semaine pleine, 21 600 XP pour 189 jours. */
const days = (n: number) => Array.from({ length: n }, (_, i) => training(`s${i}`, new Date(Date.UTC(2026, 10, 30 - i)).toISOString().slice(0, 10)))
/** Des scores à deux chiffres, beaucoup de buts, deux heures d'entraînement. */
const LIST = [match('a', '2026-12-01', 12, 10, 7, 5, { feeling: 'normal' }), training('b', '2026-12-05', { feeling: 'facile', minutes: 120 }), match('today', '2026-12-10', 24, 19, 11, 13, { feeling: 'dur' })]

test('noter un match depuis le Journal, changer d’échelon, revenir au Journal sans repasser par le formulaire', async ({ page }) => {
  await open(page, 390, { football: [training('o1', '2026-12-01')] })
  await note(page, 'Football')
  await page.getByLabel('Temps de jeu en minutes').fill('90')
  await page.getByLabel('Buts de ton équipe').fill('3')
  await page.getByLabel('Buts de l’équipe en face').fill('1')
  await page.getByLabel('Tes buts').fill('1')
  await expect(page.getByRole('status', { name: 'Expérience gagnée' })).toContainText('+110')
  await expect(page.getByLabel('Départ')).toHaveValue('17:30')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  const party = page.getByRole('dialog', { name: 'Nouvel échelon !' })
  await expect(party).toContainText('Départemental 5')
  await party.getByRole('button', { name: 'Continuer' }).click()

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Jeudi 10 décembre' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const tile = page.getByRole('link', { name: /^Football · 90/ })
  await expect(page.locator('.line', { has: tile }).locator('.line-time')).toHaveText('17:30')
  await tile.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Match du 10 décembre' })).toBeVisible()
  expect([await count(page, 'football'), await count(page, 'runs')]).toEqual([2, 0])
})

test('corriger un match en entraînement, puis le supprimer', async ({ page }) => {
  await open(page, 390, { football: [match('m', '2026-12-08', 3, 1, 2)] }, '#/programme/football')
  await expect(page.getByRole('group', { name: 'Ta saison' })).toContainText('2buts')
  await page.getByRole('list', { name: 'Tes matchs et entraînements' }).getByRole('link').click()
  await page.getByRole('link', { name: 'Modifier' }).click()
  await page.getByRole('button', { name: 'Entraînement', exact: true }).click()
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Entraînement du 8 décembre' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Expérience gagnée' })).toContainText('+100')
  page.on('dialog', (d) => d.accept())
  await page.getByRole('link', { name: 'Modifier' }).click()
  await page.getByRole('button', { name: 'Supprimer cet entraînement' }).click()
  await expect(page.getByText('Aucun match ni entraînement pour l’instant.')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Ta saison' })).toContainText('0but')
})

for (const width of [320, 390]) {
  test(`à ${width} px, rien ne dépasse et tout se touche sur les écrans du football`, async ({ page }) => {
    await open(page, width, { football: LIST })
    await expect(page.getByRole('link', { name: /^Football · 90/ })).toBeVisible()
    expect(await defects(page), 'journal').toEqual(NONE)
    await page.getByRole('button', { name: '+ Noter un sport' }).click()
    const sheet = page.getByRole('dialog', { name: 'Quel sport ?' })
    await expect(sheet.getByRole('button', { name: 'Annuler' })).toBeInViewport({ ratio: 1 })
    for (const row of await sheet.locator('a, button').all()) expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await page.keyboard.press('Escape')

    for (const [hash, title] of [
      ['#/programme', 'Sport'],
      ['#/programme/football', 'Football'],
      ['#/programme/echelon?sport=football', 'Échelon'],
      ['#/programme/football/noter?id=today', 'Modifier le match'],
      ['#/programme/football/noter?id=b', 'Modifier l’entraînement'],
      ['#/programme/football/fin?id=today', 'Match du 10 décembre'],
      ['#/programme/football/fin?id=b', 'Entraînement du 5 décembre'],
    ]) {
      await page.goto(`./${hash}`)
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
      await expect(page.locator('main[aria-busy="true"]')).toHaveCount(0)
      expect(await defects(page), title).toEqual(NONE)
    }
  })

  test(`à ${width} px, le nom de la division en cours tient sur une ligne avec son numéro`, async ({ page }) => {
    for (const [football, name] of [
      [[], 'Départemental 6'],
      [[training('o1', '2026-11-25'), training('o2', '2026-12-01')], 'Départemental 5'],
      [days(9), 'Départemental 3'],
    ] as const) {
      await open(page, width, { football: [...football] }, '#/programme/echelon?sport=football')
      const row = page.locator('.journey > li.current')
      await expect(row).toContainText(name.replace(' ', '\u00a0'))
      // Entre le bas du numéro et celui du nom : quelques pixels sur la même ligne, une vingtaine s'il passe dessous.
      const drop = await row.locator('.journey-text > span').first().evaluate((el) => {
        const all = document.createRange()
        all.selectNodeContents(el)
        const bottoms = [...all.getClientRects()].map((r) => r.bottom)
        return Math.max(...bottoms) - Math.min(...bottoms)
      })
      expect(drop, name).toBeLessThan(8)
      expect(await defects(page), name).toEqual(NONE)
    }
  })

  test(`à ${width} px, la fête des divisions au nom long tient dans l’écran`, async ({ page }) => {
    // Tout juste 200 XP, puis tout juste 22 000 : « Départemental 5 » et « Ligue des champions ».
    for (const [football, name] of [
      [[training('o1', '2026-12-01'), training('new', '2026-12-10')], 'Départemental 5'],
      [[...days(189), match('new', '2026-12-10', 30, 0, 20, 10)], 'Ligue des champions'],
    ] as const) {
      await open(page, width, { football: [...football] }, '#/programme/football/fin?id=new&nouveau=1')
      await expect(page.getByRole('dialog', { name: 'Nouvel échelon !' })).toContainText(name)
      // Le nom entier sur une ligne : ni son chiffre, ni sa fin après le tiret ne passent dessous.
      const lines = await page.locator('.new-rank-name').evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)))
      if (name === 'Départemental 5') expect(lines, name).toBe(1)
      const cut = await page.locator('.new-rank').evaluate((d) => [...d.querySelectorAll('*')].filter((e) => !(e instanceof SVGElement) && e.scrollWidth > e.clientWidth + 1).map((e) => e.className))
      expect(cut, name).toEqual([])
      expect(await defects(page), name).toEqual(NONE)
    }
  })
}
