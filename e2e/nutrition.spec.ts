import { expect, test, type Page } from '@playwright/test'

// Petit iPhone (SE) : c'est là que les mises en page se tassent.
test.use({ viewport: { width: 320, height: 640 } })

const LONG = 'Multivitamines et minéraux complet'

async function seed(page: Page) {
  await page.goto('./')
  await page.evaluate(async (LONG) => {
    const db: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => ko(r.error)
    })
    await new Promise<void>((ok, ko) => {
      const tx = db.transaction(['profile', 'customFoods', 'supplements'], 'readwrite')
      tx.objectStore('profile').put({
        id: 'me', sex: 'male', birthDate: '1995-05-10', heightCm: 180, activity: 'moderate', surplusKcal: 300, proteinGPerKg: 2, fatPct: 25,
        targets: { kcal: 3100, protein: 150, carbs: 400, fat: 86 }, manualTargets: false,
      })
      tx.objectStore('customFoods').put({ id: 'c2', name: 'Shaker whey maison', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
      tx.objectStore('supplements').put({ id: 's1', name: 'Créatine', dose: '5 g', order: 0 })
      tx.objectStore('supplements').put({ id: 's2', name: LONG, dose: '2 gélules', order: 1 })
      tx.oncomplete = () => ok()
      tx.onerror = () => ko(tx.error)
    })
    db.close()
  }, LONG)
  await page.reload()
}

/** Pas de défilement horizontal de la page. */
const noHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

const box = async (page: Page, role: 'button' | 'link' | 'checkbox', name: string) => {
  const b = await page.getByRole(role, { name, exact: true }).boundingBox()
  expect(b, name).not.toBeNull()
  return b!
}

test('Compléments : ajouter une whey reliée, puis la cocher dans le Journal', async ({ page }) => {
  await seed(page)
  await page.goto('./#/nutrition/complements')
  await expect(page.getByRole('heading', { name: 'Compléments alimentaires' })).toBeVisible()
  await noHorizontalScroll(page)
  const tabs = page.getByRole('navigation', { name: 'Sous-onglets Nutrition' })
  for (const name of ['Repas', 'Compléments']) {
    const b = await tabs.getByRole('link', { name, exact: true }).boundingBox()
    expect(b?.height).toBeGreaterThanOrEqual(44)
    expect(b && b.x + b.width).toBeLessThanOrEqual(320)
  }
  for (const name of [`Monter ${LONG}`, `Descendre Créatine`]) {
    const b = await box(page, 'button', name)
    expect(b.height).toBeGreaterThanOrEqual(44)
    expect(b.width).toBeGreaterThanOrEqual(44)
    expect(b.x + b.width).toBeLessThanOrEqual(320)
  }
  // Le nom long passe à la ligne au lieu de pousser les flèches hors de l'écran.
  expect((await page.locator('.supp-main', { hasText: LONG }).boundingBox())?.width ?? 0).toBeGreaterThan(120)
  expect((await box(page, 'button', 'Ajouter un complément')).height).toBeGreaterThanOrEqual(44)

  await page.getByRole('button', { name: 'Ajouter un complément' }).click()
  await page.getByLabel('Nom').fill('Whey')
  await page.getByLabel('Dose').fill('1 shaker')
  await page.getByRole('button', { name: 'Relier à un aliment' }).click()
  await page.getByLabel('Rechercher un aliment').fill('shaker')
  await page.getByRole('button', { name: /^Shaker whey maison/ }).click()
  await page.getByLabel('Quantité (g)').fill('30')
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(page.getByText('Shaker whey maison · 30 g — 114 kcal · 23 g prot.')).toBeVisible()
  await noHorizontalScroll(page)
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('button', { name: 'Modifier Whey' })).toContainText('Shaker whey maison 30 g · 114 kcal · 23 g prot.')

  await page.getByRole('link', { name: 'Journal' }).click()
  await expect(page.getByRole('heading', { name: 'Compléments', exact: true })).toBeVisible()
  await expect(page.getByText('0 / 3', { exact: true })).toBeVisible()
  await noHorizontalScroll(page)
  for (const name of ['Créatine pris', `${LONG} pris`, 'Whey pris']) {
    const row = await page.locator('label.supp-row', { has: page.getByRole('checkbox', { name, exact: true }) }).boundingBox()
    expect(row?.height, name).toBeGreaterThanOrEqual(44)
    expect(row && row.x + row.width, name).toBeLessThanOrEqual(320)
  }
  await expect(page.locator('.calories-left strong')).toHaveText(/^3\D?100$/)
  // Toucher la ligne (pas seulement la case) coche le complément.
  await page.locator('label.supp-row', { hasText: 'Whey' }).click()
  await expect(page.getByRole('checkbox', { name: 'Whey pris' })).toBeChecked()
  await expect(page.getByText('1 / 3', { exact: true })).toBeVisible()
  await expect(page.getByText('+114 kcal · 23 g prot.')).toBeVisible()
  await expect(page.locator('.calories-left strong')).toHaveText(/^2\D?986$/)
})

test('ancienne adresse Mes aliments mène à Nutrition', async ({ page }) => {
  await seed(page)
  await page.goto('./#/reglages/aliments')
  await expect(page.getByRole('heading', { name: 'Mes aliments' })).toBeVisible()
  await expect(page).toHaveURL(/#\/nutrition$/)
  await expect(page.getByRole('link', { name: 'Nutrition' })).toHaveAttribute('aria-current', 'page')
})
