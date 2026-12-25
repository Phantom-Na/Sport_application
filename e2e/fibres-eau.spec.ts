import { expect, test, type Page } from '@playwright/test'

/** Aucune page ne doit défiler à l'horizontale sur un petit iPhone. */
async function fitsWidth(page: Page, where: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${where} déborde de ${overflow} px`).toBeLessThanOrEqual(0)
}

const mealCard = (page: Page, name: string) =>
  page.locator('section.meal', { has: page.getByRole('button', { name, exact: true }) })

test('lentilles au déjeuner : fibres, eau, puis détail du jour avec le fer en % (320 px)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })

  // Profil : le sexe donne les repères du détail.
  await page.goto('./#/reglages/profil')
  await page.getByLabel('Sexe').selectOption('male')
  await page.getByLabel('Date de naissance').fill('2000-01-01')
  await page.getByLabel('Taille (cm)').fill('180')
  await page.getByLabel('Eau par jour (L, facultatif)').click()
  await fitsWidth(page, 'Profil et cibles')

  await page.goto('./#/aujourdhui?d=2026-12-10')
  await page.getByRole('button', { name: '+ Nouveau repas' }).click()
  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  await mealCard(page, 'Déjeuner').getByRole('button', { name: '+ Aliment' }).click()
  await page.getByLabel('Rechercher un aliment').fill('lentille blonde bouillie')
  await page.getByRole('button', { name: /^Lentille blonde, bouillie/ }).click()
  await expect(page.getByText(/kcal \/ 100 g · .* g prot\. · \d+ g fibres/)).toBeVisible()
  await page.getByLabel('Quantité (g)').fill('250')
  await expect(page.getByText(/≈ .* · \d+ g fibres$/)).toBeVisible()
  await fitsWidth(page, "l'ajout d'aliment")
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await page.getByRole('button', { name: 'Terminé' }).click()

  // En haut à gauche : sans cible, le lien « Définis ta cible » occupe le milieu de la tuile.
  await page.getByRole('button', { name: 'Détails de la journée' }).click({ position: { x: 20, y: 20 } })
  await expect(page.locator('.fiber-line')).toHaveText(/^Fibres \d+ \/ 30 g$/)
  const water = page.getByTestId('water-amount')
  await page.getByRole('button', { name: '+ 25 cl' }).click()
  await page.getByRole('button', { name: '+ 25 cl' }).click()
  await expect(water).toHaveText(/^0,5 \/ /)
  await page.getByRole('button', { name: /^Eau 0,5 / }).click()
  await page.getByRole('button', { name: '− 25 cl' }).click()
  await expect(water).toHaveText(/^0,25 \/ /)
  await fitsWidth(page, "Aujourd'hui")

  await page.getByRole('link', { name: 'Détail du jour ›' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Détail du jour' })).toBeVisible()
  const fer = page.locator('li.detail-row', { has: page.locator('.detail-name', { hasText: /^Fer$/ }) })
  await expect(fer).toContainText('/ 11 mg')
  await expect(fer.locator('.detail-pct')).toHaveText(/^\d+ %$/)
  await fitsWidth(page, 'le détail du jour')
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /10 décembre/ })).toBeVisible()
  await expect(water).toHaveText(/^0,25 \/ /)
})

test('détail du jour à 320 px : un total à 4 chiffres ne chevauche ni le nom ni le %', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/reglages/profil')
  await page.getByLabel('Sexe').selectOption('male')
  await page.getByLabel('Date de naissance').fill('2000-01-01')
  await page.getByLabel('Taille (cm)').fill('180')
  await page.getByLabel('Eau par jour (L, facultatif)').click()

  await page.goto('./#/aujourdhui?d=2026-12-11')
  await page.getByRole('button', { name: '+ Nouveau repas' }).click()
  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  await mealCard(page, 'Déjeuner').getByRole('button', { name: '+ Aliment' }).click()
  await page.getByLabel('Rechercher un aliment').fill('lentille blonde bouillie')
  await page.getByRole('button', { name: /^Lentille blonde, bouillie/ }).click()
  await page.getByLabel('Quantité (g)').fill('1500')
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await page.getByRole('button', { name: 'Terminé' }).click()

  await page.getByRole('button', { name: 'Détails de la journée' }).click({ position: { x: 20, y: 20 } })
  await page.getByRole('link', { name: 'Détail du jour ›' }).click()
  const potassium = page.locator('li.detail-row', { has: page.locator('.detail-name', { hasText: /^Potassium\*?$/ }) })
  await expect(potassium.locator('.detail-amount')).toHaveText(/^\d\s\d{3} \/ 3\s500 mg$/)
  // Chaque morceau d'une ligne reste dans la carte et n'empiète pas sur son voisin de la même rangée.
  const clashes = await page.locator('.detail-line').evaluateAll((lines) =>
    lines.flatMap((line) => {
      const box = line.getBoundingClientRect()
      // La boîte d'un texte peut rétrécir sous son contenu : on mesure le texte lui-même.
      const parts = [...line.children].map((c) => {
        const range = document.createRange()
        range.selectNodeContents(c)
        return { text: c.textContent, r: range.getBoundingClientRect() }
      })
      const out = parts.filter((p) => p.r.right > box.right + 0.5).map((p) => `${p.text} sort de la ligne`)
      for (let i = 0; i < parts.length; i++)
        for (let j = i + 1; j < parts.length; j++) {
          const a = parts[i].r
          const b = parts[j].r
          if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)
            out.push(`${parts[i].text} chevauche ${parts[j].text}`)
        }
      return out
    }),
  )
  expect(clashes).toEqual([])
  await fitsWidth(page, 'le détail du jour')
})
