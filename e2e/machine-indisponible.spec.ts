import { expect, test, type Page } from '@playwright/test'

/** Aucune page ne doit défiler à l'horizontale sur un petit iPhone. */
async function fitsWidth(page: Page, where: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${where} déborde de ${overflow} px`).toBeLessThanOrEqual(0)
}

async function addExercise(page: Page, search: string, name: string) {
  await page.getByRole('link', { name: '+ Ajouter un exercice' }).click()
  await page.getByRole('searchbox', { name: 'Rechercher un exercice' }).fill(search)
  await page.getByRole('button', { name: `Ajouter ${name}`, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Modifier la séance' })).toBeVisible()
}

test('machine indisponible : l’exercice est sauté, la séance compte quand même (320 px)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/programme/mon-programme')
  await page.getByRole('link', { name: 'Crée ta première séance' }).click()
  await page.getByLabel('Nom de la nouvelle séance').fill('Jambes')
  await page.getByRole('button', { name: 'Créer' }).click()
  await addExercise(page, 'presse a cuisses', 'Presse à cuisses')
  await addExercise(page, 'developpe couche', 'Développé couché à la barre')
  for (const name of ['Presse à cuisses', 'Développé couché à la barre'])
    for (let i = 0; i < 2; i++) await page.getByRole('button', { name: `Moins de séries : ${name}` }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('button', { name: 'Commencer' }).click()

  // La presse est prise : on la marque indisponible.
  await expect(page.getByRole('heading', { level: 2, name: 'Presse à cuisses' })).toBeVisible()
  await expect(page.getByText('Exercice 1 sur 2 · 0 / 2 séries')).toBeVisible()
  await fitsWidth(page, 'la séance avec « Machine indisponible »')
  await page.getByRole('button', { name: 'Machine indisponible' }).click()

  await expect(page.getByRole('heading', { level: 2, name: 'Développé couché à la barre' })).toBeVisible()
  await expect(page.getByText('Exercice 2 sur 2 · 0 / 1 série', { exact: true })).toBeVisible()
  const skipped = page.getByRole('list', { name: 'Machine indisponible' })
  await expect(skipped.getByText('Presse à cuisses')).toBeVisible()
  await fitsWidth(page, 'la liste « Machine indisponible »')

  // Reste prêt à reprendre après un rechargement : la marque est enregistrée.
  await page.reload()
  await expect(page.getByRole('list', { name: 'Machine indisponible' }).getByText('Presse à cuisses')).toBeVisible()
  await page.getByRole('button', { name: 'Valider la série 1' }).click()
  await page.getByRole('button', { name: 'Terminer la séance' }).click()

  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible()
  await expect(page.getByText('+100 XP')).toBeVisible()
  await expect(page.getByText('Machine indisponible : Presse à cuisses')).toBeVisible()
  await fitsWidth(page, 'l’écran de fin')
  await page.getByRole('button', { name: 'Terminer' }).click()
  await expect(page.getByText('1 séance sur 3 cette semaine')).toBeVisible()
})
