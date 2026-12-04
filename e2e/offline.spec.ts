import { expect, test } from '@playwright/test'

test('l’app fonctionne hors ligne après une première visite', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  const controlled = await page.evaluate(() => navigator.serviceWorker.controller !== null)
  if (!controlled) await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('link', { name: 'Journal de bord' })).toBeVisible()

  // La table d'aliments n'a jamais été demandée en ligne : elle doit venir du cache hors ligne.
  await page.getByRole('button', { name: '+ Nouveau repas' }).click()
  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  await page.getByRole('button', { name: '+ Aliment' }).click()
  await page.getByLabel('Rechercher un aliment').fill('poulet')
  await expect(page.locator('.food-pick').first()).toContainText(/poulet/i)
})
