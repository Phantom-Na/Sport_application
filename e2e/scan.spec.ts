import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { writeBarcodeY4m } from './helpers/barcodeVideo'

// La fausse caméra de Chromium montre un vrai EAN-13 ; c'est la vraie bibliothèque (zxing-wasm) qui le lit.
const CODE = '3017620422003'
const Y4M = join(tmpdir(), `sport-scan-${CODE}.y4m`)
writeBarcodeY4m(Y4M, CODE)

const OFF_URL = `https://world.openfoodfacts.org/api/v3/product/${CODE}?fields=product_name,product_name_fr,brands,nutriments,serving_quantity,serving_quantity_unit`
const OFF_FOUND = {
  code: CODE,
  status: 'success',
  result: { id: 'product_found' },
  errors: [],
  warnings: [],
  product: {
    product_name: 'Plain skyr',
    product_name_fr: 'Skyr nature',
    brands: "Siggi's",
    nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 },
    serving_quantity: 150,
    serving_quantity_unit: 'g',
  },
}

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${Y4M}`],
  },
})

/** Toutes les requêtes http(s) de la page et du service worker. */
function recordRequests(context: BrowserContext) {
  const urls: string[] = []
  context.on('request', (r) => {
    if (/^https?:/.test(r.url())) urls.push(r.url())
  })
  return urls
}

async function openAddFood(page: Page) {
  await page.getByRole('button', { name: '+ Nouveau repas' }).click()
  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  await page.getByRole('button', { name: '+ Aliment' }).click()
}

const noHorizontalScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

test.describe('sans service worker (requêtes visibles par page.route)', () => {
  test.use({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block' })

  test('la vraie bibliothèque lit le code de la fausse caméra, le produit est prérempli puis ajouté', async ({ page, context }) => {
    const urls = recordRequests(context)
    const off: string[] = []
    await page.route('https://world.openfoodfacts.org/**', (route) => {
      off.push(route.request().url())
      return route.fulfill({
        status: 200,
        headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' },
        body: JSON.stringify(OFF_FOUND),
      })
    })
    await page.goto('./')
    await openAddFood(page)

    const scan = page.getByRole('button', { name: 'Scanner un code-barres' })
    const b = await scan.boundingBox()
    expect(b?.height).toBeGreaterThanOrEqual(44)
    expect(b && b.x + b.width).toBeLessThanOrEqual(320)
    // Sous 360 px, le bouton ne garde que l'icône (le texte reste lu par VoiceOver).
    expect((await scan.locator('span').boundingBox())?.width ?? 0).toBeLessThanOrEqual(1)
    await noHorizontalScroll(page)

    await scan.click()
    await expect(page.getByText("Trouvé sur Open Food Facts. Vérifie les valeurs avec l'étiquette avant d'enregistrer.")).toBeVisible({
      timeout: 15_000,
    })
    await expect(page.getByText(`Code-barres ${CODE}`)).toBeVisible()
    await expect(page.getByLabel('Nom')).toHaveValue("Skyr nature (Siggi's)")
    await expect(page.getByText('Données Open Food Facts, licence ODbL.')).toBeVisible()
    await noHorizontalScroll(page)
    expect(off).toEqual([OFF_URL])

    await page.getByRole('button', { name: "Enregistrer l'aliment" }).click()
    await expect(page.getByRole('button', { name: '1 portion (150 g)' })).toBeVisible()
    await page.getByLabel('Quantité (g)').fill('150')
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    await expect(page.getByText("« Skyr nature (Siggi's) » ajouté (150 g).")).toBeVisible()

    const hosts = new Set(urls.map((u) => new URL(u).host))
    expect([...hosts].sort()).toEqual(['localhost:4173', 'world.openfoodfacts.org'])
    expect(urls.filter((u) => u.includes('jsdelivr'))).toEqual([])
    expect(urls.some((u) => /zxing_reader-[\w-]+\.wasm$/.test(u))).toBe(true)
  })

  test("l'écran du scanner tient sur un iPhone de 390 × 844, boutons de 44 px", async ({ page }) => {
    // Flux d'un canevas blanc : aucun code à lire, l'écran du scanner reste affiché.
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const c = document.createElement('canvas')
        c.width = 640
        c.height = 480
        const g = c.getContext('2d')!
        g.fillStyle = '#fff'
        g.fillRect(0, 0, 640, 480)
        return c.captureStream(5)
      }
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./')
    await openAddFood(page)
    await page.getByRole('button', { name: 'Scanner un code-barres' }).click()
    await expect(page.getByText('Vise le code-barres, à une vingtaine de centimètres.')).toBeVisible()
    const back = await page.getByRole('button', { name: 'Retour' }).boundingBox()
    expect(back && back.y + back.height).toBeLessThanOrEqual(844)
    expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0)
    await noHorizontalScroll(page)

    await page.setViewportSize({ width: 320, height: 640 })
    for (const name of ['Taper le numéro', 'Retour']) {
      const box = await page.getByRole('button', { name }).boundingBox()
      expect(box?.height, name).toBeGreaterThanOrEqual(44)
      expect(box && box.x + box.width, name).toBeLessThanOrEqual(320)
    }
    await noHorizontalScroll(page)
  })
})

test('un produit déjà enregistré se retrouve sans réseau', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  if (!(await page.evaluate(() => navigator.serviceWorker.controller !== null))) await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await page.evaluate(async (code) => {
    const db: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => ko(r.error)
    })
    await new Promise<void>((ok, ko) => {
      const tx = db.transaction('customFoods', 'readwrite')
      tx.objectStore('customFoods').put({ id: 'k1', name: 'Skyr maison', per100: { kcal: 60, protein: 10, carbs: 4, fat: 0 }, barcode: code })
      tx.oncomplete = () => ok()
      tx.onerror = () => ko(tx.error)
    })
    db.close()
  }, CODE)

  const urls = recordRequests(context)
  await context.setOffline(true)
  await page.reload()
  await openAddFood(page)
  await page.getByRole('button', { name: 'Scanner un code-barres' }).click()
  await expect(page.getByRole('heading', { name: 'Skyr maison' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByLabel('Quantité (g)')).toBeVisible()
  expect(urls.filter((u) => u.includes('openfoodfacts'))).toEqual([])
  expect(urls.filter((u) => u.includes('jsdelivr'))).toEqual([])
})
