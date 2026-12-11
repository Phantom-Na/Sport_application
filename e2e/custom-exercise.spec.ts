import { expect, test, type Page } from '@playwright/test'

/** Aucune page ne doit défiler à l'horizontale sur un petit iPhone. */
async function fitsWidth(page: Page, where: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${where} déborde de ${overflow} px`).toBeLessThanOrEqual(0)
}

test('exercice perso : créé depuis la recherche, fait en séance, suivi dans la Progression (320 px)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/programme/mon-programme')
  await page.getByRole('link', { name: 'Crée ta première séance' }).click()
  await page.getByLabel('Nom de la nouvelle séance').fill('Jambes')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('link', { name: '+ Ajouter un exercice' }).click()
  await page.getByRole('searchbox', { name: 'Rechercher un exercice' }).fill('Presse Technogym')
  await expect(page.getByText('Aucun exercice ne correspond.')).toBeVisible()
  await fitsWidth(page, 'Choisir un exercice')
  await page.getByRole('link', { name: 'Créer « Presse Technogym »' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Nouvel exercice' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Nom' })).toHaveValue('Presse Technogym')
  await page.getByRole('combobox', { name: 'Groupe musculaire' }).selectOption({ label: 'Quadriceps' })
  await page.getByRole('textbox', { name: 'Notes (facultatif)' }).fill('Siège cran 4')
  await fitsWidth(page, 'le formulaire')
  await page.getByRole('button', { name: 'Enregistrer' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Modifier la séance' })).toBeVisible()
  await expect(page.getByText('Presse Technogym', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await expect(page.getByRole('heading', { name: 'Modifier le programme' })).toBeVisible()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('button', { name: 'Commencer' }).click()

  await expect(page.getByRole('heading', { level: 2, name: 'Presse Technogym' })).toBeVisible()
  await expect(page.getByText('Siège cran 4')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Voir la démonstration' })).toHaveCount(0)
  await fitsWidth(page, 'la séance')
  for (const n of [1, 2, 3]) await page.getByRole('button', { name: `Valider la série ${n}` }).click()
  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible()
  await page.getByRole('button', { name: 'Terminer' }).click()

  await page.goto('./#/programme/progression')
  await expect(page.getByRole('list', { name: 'Exercices suivis' }).getByText('Presse Technogym')).toBeVisible()
  await page.goto('./#/programme/exercices')
  await expect(page.getByRole('heading', { level: 2, name: 'Mes exercices' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Presse Technogym Quadriceps/ })).toBeVisible()
  await fitsWidth(page, 'l’onglet Exercices')
})
