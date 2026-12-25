import { expect, test, type Page } from '@playwright/test'

/** Aucune page ne doit défiler à l'horizontale sur un petit iPhone. */
async function fitsWidth(page: Page, where: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${where} déborde de ${overflow} px`).toBeLessThanOrEqual(0)
}

const mealCard = (page: Page, name: string) =>
  page.locator('section.meal', { has: page.getByRole('button', { name, exact: true }) })

test('recette à 6 parts ajoutée au déjeuner, journée enregistrée puis remise le lendemain (320 px)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/nutrition')
  await page.getByRole('button', { name: 'Créer une recette' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Nouvelle recette' })).toBeVisible()
  await page.getByLabel('Nom', { exact: true }).fill('Bolognaise maison')

  await page.getByRole('button', { name: '+ Ingrédient' }).click()
  for (const [query, grams] of [['pates', '500'], ['boeuf hache', '400']]) {
    await page.getByLabel('Rechercher un aliment').fill(query)
    await page.locator('.food-pick').first().click()
    await page.getByLabel('Quantité (g)').fill(grams)
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  }
  await page.getByRole('button', { name: 'Terminé' }).click()
  await expect(page.getByRole('textbox', { name: /^Grammes de / })).toHaveCount(2)
  await page.getByLabel('Poids une fois cuit (g, facultatif)').fill('2100')
  await page.getByLabel('Nombre de parts (facultatif)').fill('6')
  await expect(page.getByText(/^Par part \(350 g\) : /)).toBeVisible()
  await fitsWidth(page, 'le formulaire de recette')
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()

  await expect(page.getByRole('heading', { level: 2, name: 'Mes recettes' })).toBeVisible()
  await expect(page.locator('li', { hasText: 'Bolognaise maison' }).getByText(/1 part = 350 g/)).toBeVisible()
  await fitsWidth(page, 'Nutrition › Repas')

  await page.goto('./#/aujourdhui?d=2026-12-10')
  await page.getByRole('button', { name: '+ Nouveau repas' }).click()
  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  await mealCard(page, 'Déjeuner').getByRole('button', { name: '+ Aliment' }).click()
  await page.getByLabel('Rechercher un aliment').fill('bolognaise maison')
  await page.getByRole('button', { name: /^Bolognaise maison/ }).click()
  await page.getByRole('button', { name: '1 part (350 g)' }).click()
  await page.getByLabel('Nombre de portions').fill('1')
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await page.getByRole('button', { name: 'Terminé' }).click()
  await expect(mealCard(page, 'Déjeuner').getByText('Bolognaise maison')).toBeVisible()

  page.once('dialog', (d) => d.accept('Journée type'))
  await page.getByRole('button', { name: 'Enregistrer cette journée' }).click()
  await expect(page.getByRole('status').filter({ hasText: '« Journée type » enregistrée dans tes journées types.' })).toBeVisible()
  await fitsWidth(page, "Aujourd'hui")

  await page.getByRole('button', { name: 'Jour suivant' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /11 décembre/ })).toBeVisible()
  await expect(page.locator('section.meal')).toHaveCount(0)
  await page.getByRole('button', { name: 'Remettre une journée type' }).click()
  await fitsWidth(page, 'la liste des journées types')
  await page.getByRole('button', { name: /^Journée type/ }).click()
  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  await expect(mealCard(page, 'Déjeuner').getByText('Bolognaise maison')).toBeVisible()

  await page.goto('./#/nutrition')
  await expect(page.getByRole('heading', { level: 3, name: 'Journée type' })).toBeVisible()
  await expect(page.getByText('Déjeuner', { exact: true })).toBeVisible()
  await fitsWidth(page, 'Nutrition › Repas avec une journée type')
})

test.describe('au doigt', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('double toucher sur ✕ : un seul ingrédient est retiré de la recette', async ({ page }) => {
    await page.goto('./#/nutrition')
    await page.getByRole('button', { name: 'Créer une recette' }).click()
    await page.getByRole('button', { name: '+ Ingrédient' }).click()
    for (const query of ['pates', 'boeuf hache', 'carotte']) {
      await page.getByLabel('Rechercher un aliment').fill(query)
      await page.locator('.food-pick').first().click()
      await page.getByLabel('Quantité (g)').fill('200')
      await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    }
    await page.getByRole('button', { name: 'Terminé' }).click()
    const names = page.locator('.list .entry-name')
    await expect(names).toHaveCount(3)
    const [, second, third] = await names.allTextContents()
    await page.waitForTimeout(450)
    const b = (await page.getByRole('button', { name: /^Retirer / }).first().boundingBox())!
    for (const pause of [170, 450]) {
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
      await page.waitForTimeout(pause)
    }
    await expect(names).toHaveText([second, third])
  })
})
