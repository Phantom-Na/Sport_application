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

  await page.goto('./#/programme/exercices?groupe=pectoraux&exo=bench-press&v=incline-db-press')
  await expect.poll(() => loaded(page, /Développé incliné aux haltères : position de départ/)).toBe(true)

  // Jamais affichées en ligne : l'onglet et ses images doivent venir du cache hors ligne.
  await context.setOffline(true)
  await page.goto('./#/programme/exercices?groupe=pectoraux&exo=bench-press&v=smith-machine-decline-bench-press')
  await page.reload()
  await expect.poll(() => loaded(page, /Développé décliné à la Smith machine : position de départ/)).toBe(true)
  await page.goto('./#/programme/exercices?groupe=relaxation&exo=savasana')
  await expect.poll(() => loaded(page, /Posture du cadavre \(relaxation\) : illustration/)).toBe(true)
})

test('programme : sur un petit iPhone, chaque pastille montre le nom complet de sa variante', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('./#/programme/exercices?groupe=triceps&exo=overhead-tricep-extension')
  const chips = page.locator('.variant-chips .chip-link')
  await expect(chips).toHaveCount(9)
  const sizes = await chips.evaluateAll((els) =>
    els.map((el) => ({
      text: el.textContent,
      cut: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
      width: el.getBoundingClientRect().width,
      height: el.getBoundingClientRect().height,
    })),
  )
  for (const s of sizes) {
    expect(s.cut, `${s.text} coupé`).toBe(false)
    expect(s.width, `${s.text} plus large que l'écran`).toBeLessThanOrEqual(375 - 32)
    expect(s.height, `${s.text} trop petit pour le doigt`).toBeGreaterThanOrEqual(44)
  }
})

test('programme : la fiche de conseils du squat tient sur un écran de 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/programme/exercices?exercice=squat')
  await expect(page.getByRole('list', { name: 'Conseils' }).getByRole('listitem')).toHaveCount(4)
  await expect(page.getByRole('list', { name: 'Erreurs à éviter' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  const cut = await page.locator('.advice-list li, .advice-note').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent))
  expect(cut).toEqual([])
})
