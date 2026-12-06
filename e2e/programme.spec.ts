import { expect, test, type Page } from '@playwright/test'

const loaded = (page: Page, name: RegExp) =>
  page.getByRole('img', { name }).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)

test('programme : les illustrations se chargent, aussi hors ligne', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  if (!(await page.evaluate(() => navigator.serviceWorker.controller !== null))) await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await page.goto('./#/programme?groupe=pectoraux&exo=bench-press&v=incline-db-press')
  await expect.poll(() => loaded(page, /Développé incliné aux haltères : position de départ/)).toBe(true)

  // Jamais affichées en ligne : l'onglet et ses images doivent venir du cache hors ligne.
  await context.setOffline(true)
  await page.goto('./#/programme?groupe=pectoraux&exo=bench-press&v=smith-machine-decline-bench-press')
  await page.reload()
  await expect.poll(() => loaded(page, /Développé décliné à la Smith machine : position de départ/)).toBe(true)
  await page.goto('./#/programme?groupe=relaxation&exo=savasana')
  await expect.poll(() => loaded(page, /Posture du cadavre \(relaxation\) : illustration/)).toBe(true)
})
