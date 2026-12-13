import { expect, test, type Locator, type Page } from '@playwright/test'

/** Aucune page ne doit défiler à l'horizontale sur un petit iPhone. */
async function fitsWidth(page: Page, where: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${where} déborde de ${overflow} px`).toBeLessThanOrEqual(0)
}

/** Taille réelle d'une image une fois chargée. */
async function loadedSize(img: Locator, where: string): Promise<[number, number]> {
  await img.scrollIntoViewIfNeeded()
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth), { message: `${where} : image chargée` }).toBeGreaterThan(0)
  return img.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight] as [number, number])
}

test('mensurations et photos : saisie, évolution, photos, comparaison, sauvegarde et restauration (320 px)', async ({ page }) => {
  page.on('dialog', (dialog) => void dialog.accept())
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/reglages/profil')
  await expect(page.getByRole('link', { name: 'Mensurations Aucune mesure' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Photos Aucune photo' })).toBeVisible()
  await fitsWidth(page, 'le profil')

  // Mensurations : la fiche du jour, puis une fiche plus ancienne → l'écart du bras.
  await page.getByRole('link', { name: /^Mensurations/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Mensurations' })).toBeVisible()
  await fitsWidth(page, 'Mensurations')
  await page.getByLabel(/^Bras/).fill('36,5')
  await page.getByLabel(/^Taille/).fill('82')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('status')).toContainText('enregistrée.')
  await page.getByLabel('Date de la mesure').fill('2024-06-01')
  await expect(page.getByLabel(/^Bras/)).toHaveValue('')
  await page.getByLabel(/^Bras/).fill('35')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('status')).toHaveText('Fiche du 1 juin 2024 enregistrée.')
  const evolution = page.getByRole('table', { name: 'Évolution' })
  await expect(evolution.getByRole('row', { name: /Bras\s+35 cm\s+36,5 cm\s+\+1,5 cm/ })).toBeVisible()
  await fitsWidth(page, 'Mensurations avec deux fiches')
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await expect(page.getByRole('link', { name: 'Mensurations Aucune mesure' })).not.toBeVisible()

  // Photos : une petite image réelle, puis une photo de 12 Mpx (4 032 × 3 024) à une autre date.
  await page.getByRole('link', { name: /^Photos/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Photos' })).toBeVisible()
  await fitsWidth(page, 'Photos vide')
  const original = await page.evaluate(async () => {
    const img = new Image()
    img.src = './exos/bench-press-start.webp'
    await img.decode()
    return [img.naturalWidth, img.naturalHeight]
  })
  await page.getByLabel('Date des photos').fill('2024-06-01')
  await page.getByLabel('+ Face').setInputFiles('public/exos/bench-press-start.webp')
  await expect(page.getByRole('heading', { level: 2, name: '1 juin 2024' })).toBeVisible()
  const big = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 4032
    canvas.height = 3024
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createLinearGradient(0, 0, 4032, 3024)
    gradient.addColorStop(0, '#1d4ed8')
    gradient.addColorStop(1, '#f59e0b')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 4032, 3024)
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
  })
  await page.getByLabel('Date des photos').fill('2024-09-01')
  await page.getByLabel('+ Face').setInputFiles({ name: 'grande.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(big, 'base64') })
  await expect(page.getByRole('heading', { level: 2, name: '1 sept. 2024' })).toBeVisible()

  // Vignettes : 240 px au plus sur le grand côté ; la grande photo garde ses proportions (4:3).
  expect(await loadedSize(page.locator('.photo-grid').getByRole('img', { name: 'Photo de face du 1 sept. 2024' }), 'vignette de septembre')).toEqual([240, 180])
  const [tw, th] = await loadedSize(page.locator('.photo-grid').getByRole('img', { name: 'Photo de face du 1 juin 2024' }), 'vignette de juin')
  expect(Math.max(tw, th)).toBeLessThanOrEqual(240)

  // Comparer : les deux images en grand, réduites à 1 080 px, la petite jamais agrandie.
  const compare = page.getByRole('region', { name: 'Comparer' })
  await expect(compare.getByLabel('Avant')).toHaveValue('2024-06-01')
  await expect(compare.getByLabel('Après')).toHaveValue('2024-09-01')
  expect(await loadedSize(compare.getByRole('img', { name: 'Photo de face du 1 sept. 2024' }), 'comparer, après')).toEqual([1080, 810])
  expect(await loadedSize(compare.getByRole('img', { name: 'Photo de face du 1 juin 2024' }), 'comparer, avant')).toEqual(original)
  await compare.getByRole('button', { name: 'Dos' }).click()
  await expect(compare.getByText('Pas de photo de dos ce jour-là.')).toHaveCount(2)
  await fitsWidth(page, 'Photos avec Comparer')

  // Ouvrir une photo, puis la supprimer : une carte de moins, plus de comparaison.
  await page.getByRole('link', { name: 'Photo de face du 1 juin 2024' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Face' })).toBeVisible()
  expect(await loadedSize(page.getByRole('img', { name: 'Photo de face du 1 juin 2024' }), 'photo en grand')).toEqual(original)
  await fitsWidth(page, 'une photo en grand')
  await page.getByRole('button', { name: 'Supprimer cette photo' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Photos' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: '1 sept. 2024' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: '1 juin 2024' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Comparer' })).toHaveCount(0)

  // Sauvegarde : Chromium ne partage pas de fichier → téléchargement.
  await page.goto('./#/reglages/sauvegarde')
  await expect(page.getByText(/^Tes photos sont dans la sauvegarde \((moins d’1 Mo|environ \d+ Mo)\)\.$/)).toBeVisible()
  await fitsWidth(page, 'Sauvegarde')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exporter mes données' }).click()])
  const backupPath = await download.path()
  await expect(page.getByText('Sauvegarde créée.')).toBeVisible()

  // Base effacée, puis restauration de ce fichier : mesures et photo de retour.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase('sport')
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      }),
  )
  await page.goto('./#/reglages/profil')
  await page.reload()
  await expect(page.getByRole('link', { name: 'Mensurations Aucune mesure' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Photos Aucune photo' })).toBeVisible()
  await page.goto('./#/reglages/sauvegarde')
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles(backupPath)
  await expect(page.getByText('Données restaurées.')).toBeVisible()
  await page.goto('./#/reglages/profil')
  await expect(page.getByRole('link', { name: 'Photos 1 date' })).toBeVisible()
  await page.getByRole('link', { name: /^Mensurations/ }).click()
  await expect(page.getByRole('table', { name: 'Évolution' }).getByRole('row', { name: /Bras\s+35 cm\s+36,5 cm\s+\+1,5 cm/ })).toBeVisible()
  await page.goto('./#/reglages/profil/photos')
  await page.getByRole('link', { name: 'Photo de face du 1 sept. 2024' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Face' })).toBeVisible()
  expect(await loadedSize(page.getByRole('img', { name: 'Photo de face du 1 sept. 2024' }), 'photo restaurée')).toEqual([1080, 810])
})
