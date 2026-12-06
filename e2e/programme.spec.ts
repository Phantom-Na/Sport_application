import { expect, test, type Page } from '@playwright/test'

const loaded = (page: Page, name: RegExp) =>
  page.getByRole('img', { name }).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)

test('développé couché : les illustrations se chargent, aussi hors ligne', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  if (!(await page.evaluate(() => navigator.serviceWorker.controller !== null))) await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await page.goto('./#/programme?groupe=pectoraux&exo=developpe-couche&v=halteres-incline')
  await expect.poll(() => loaded(page, /Haltères, banc incliné : position de départ/)).toBe(true)

  // Jamais affichée en ligne : l'image doit venir du cache hors ligne.
  await context.setOffline(true)
  await page.goto('./#/programme?groupe=pectoraux&exo=developpe-couche&v=smith-decline')
  await page.reload()
  await expect.poll(() => loaded(page, /Smith, banc décliné : position de départ/)).toBe(true)
})
