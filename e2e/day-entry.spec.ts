import { expect, test, type Locator, type Page } from '@playwright/test'

/**
 * Saisie d'une journée type : 5 repas, dont 2 repas enregistrés.
 * Le navigateur de test va plus vite qu'une personne : on compte donc les gestes et
 * on estime le temps humain (toucher 1,5 s ; caractère tapé 0,4 s ; lire une liste de résultats 2 s).
 * Objectif du plan : moins de 2 minutes.
 */
const TAP_S = 1.5
const CHAR_S = 0.4
const SCAN_S = 2

const per100 = { kcal: 200, protein: 10, carbs: 20, fat: 5 }
const SAVED = [
  { id: 's1', name: 'Petit-déj habituel', items: [{ foodRef: 'custom:a', foodName: 'Avoine', grams: 80, per100 }, { foodRef: 'custom:w', foodName: 'Whey', grams: 30, per100 }] },
  { id: 's2', name: 'Midi poulet riz', items: [{ foodRef: 'custom:p', foodName: 'Poulet', grams: 150, per100 }, { foodRef: 'custom:r', foodName: 'Riz', grams: 250, per100 }] },
]

const DAY: ({ saved: string } | { name: string; foods: [string, string][] })[] = [
  { saved: 'Petit-déj habituel' },
  { name: 'Collation', foods: [['banane', '120'], ['amande', '30']] },
  { saved: 'Midi poulet riz' },
  { name: 'Goûter', foods: [['yaourt', '125']] },
  { name: 'Dîner', foods: [['saumon', '150'], ['pates', '200'], ['haricot vert', '150']] },
]

test('une journée type de 5 repas se saisit en moins de 2 minutes', async ({ page }) => {
  await page.goto('./')
  await page.evaluate(async (saved) => {
    const db: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => ko(r.error)
    })
    await new Promise<void>((ok, ko) => {
      const tx = db.transaction('savedMeals', 'readwrite')
      for (const m of saved) tx.objectStore('savedMeals').put(m)
      tx.oncomplete = () => ok()
      tx.onerror = () => ko(tx.error)
    })
    db.close()
  }, SAVED)
  await page.reload()

  let taps = 0
  let chars = 0
  let scans = 0
  const tap = async (l: Locator) => {
    await l.click()
    taps++
  }
  const type = async (l: Locator, text: string) => {
    await l.fill(text)
    chars += text.length
  }
  const card = (p: Page, name: string) =>
    p.locator('section.meal', { has: p.getByRole('button', { name, exact: true }) })

  const started = Date.now()
  for (const meal of DAY) {
    await tap(page.getByRole('button', { name: '+ Nouveau repas' }))
    if ('saved' in meal) {
      await tap(page.getByRole('button', { name: meal.saved, exact: true }))
      continue
    }
    await tap(page.getByRole('button', { name: meal.name, exact: true }))
    await tap(card(page, meal.name).getByRole('button', { name: '+ Aliment' }))
    for (const [query, grams] of meal.foods) {
      await type(page.getByLabel('Rechercher un aliment'), query)
      scans++
      await tap(page.locator('.food-pick').first())
      await type(page.getByLabel('Quantité (g)'), grams)
      await tap(page.getByRole('button', { name: 'Ajouter', exact: true }))
    }
    await tap(page.getByRole('button', { name: 'Terminé' }))
  }
  const wallSeconds = (Date.now() - started) / 1000

  // Les repas proposés mais pas encore notés sont en pointillés.
  await expect(page.locator('section.meal:not(.to-fill)')).toHaveCount(5)
  const humanSeconds = taps * TAP_S + chars * CHAR_S + scans * SCAN_S
  console.log(`gestes : ${taps} touchers, ${chars} caractères, ${scans} recherches → ~${Math.round(humanSeconds)} s estimées (navigateur : ${wallSeconds.toFixed(1)} s)`)
  expect(humanSeconds).toBeLessThan(120)
})
