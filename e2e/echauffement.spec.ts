import { expect, test, type Locator, type Page } from '@playwright/test'

/** Aucune page ne doit défiler à l'horizontale sur un petit iPhone. */
async function fitsWidth(page: Page, where: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `${where} déborde de ${overflow} px`).toBeLessThanOrEqual(0)
}

/** Chaque illustration de la carte est bien chargée (pas d'image cassée hors du précache). */
async function imagesLoad(card: Locator, where: string) {
  const imgs = card.locator('.move-images img')
  await expect(imgs.first()).toBeVisible()
  for (const img of await imgs.all()) {
    await img.scrollIntoViewIfNeeded()
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth), { message: `${where} : illustration` }).toBeGreaterThan(0)
  }
}

test('échauffement et étirements : de « Modifier la séance » à l’écran de fin (320 px)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./#/programme/mon-programme')
  await page.getByRole('link', { name: 'Crée ta première séance' }).click()
  await page.getByLabel('Nom de la nouvelle séance').fill('Pecs')
  await page.getByRole('button', { name: 'Créer' }).click()

  // Un exercice, une série.
  await page.getByRole('link', { name: '+ Ajouter un exercice' }).click()
  await page.getByRole('searchbox', { name: 'Rechercher un exercice' }).fill('developpe couche')
  await page.getByRole('button', { name: 'Ajouter Développé couché à la barre', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Modifier la séance' })).toBeVisible()
  await page.getByRole('button', { name: 'Moins de séries : Développé couché à la barre' }).click()
  await page.getByRole('button', { name: 'Moins de séries : Développé couché à la barre' }).click()

  // Échauffement : le rameur, proposé à 5 min, ramené à 4 min.
  await page.getByRole('link', { name: '+ Ajouter à l’échauffement' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Ajouter à l’échauffement' })).toBeVisible()
  await fitsWidth(page, 'le choix de l’échauffement')
  await page.getByRole('list', { name: 'Cardio' }).getByRole('button', { name: 'Ajouter Rameur', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Modifier la séance' })).toBeVisible()
  const warmList = page.getByRole('list', { name: 'Échauffement' })
  await expect(warmList).toContainText('5 min')
  await page.getByRole('button', { name: 'Moins de temps : Rameur' }).click()
  await expect(warmList).toContainText('4 min')

  // Étirements : une suggestion « Pour cette séance ».
  await page.getByRole('link', { name: '+ Ajouter un étirement' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Pour cette séance' })).toBeVisible()
  await fitsWidth(page, 'le choix d’un étirement')
  await page.getByRole('button', { name: 'Ajouter Étirement des pectoraux bras en chandelier', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Étirements' })).toContainText('30 s')
  await fitsWidth(page, 'Modifier la séance')
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await expect(page.getByText('1 exercice · 1 série').first()).toBeVisible()
  await page.getByRole('button', { name: 'Commencer' }).click()

  // La séance commence par l'échauffement, à la place de la carte d'exercice.
  await expect(page.getByText('Échauffement · 1 sur 1')).toBeVisible()
  const rowing = page.getByRole('region', { name: 'Échauffement : Rameur' })
  await expect(rowing.getByRole('timer')).toHaveText('4:00')
  await expect(page.getByRole('region', { name: /Exercice en cours/ })).toHaveCount(0)
  await imagesLoad(rowing, 'le rameur')
  await fitsWidth(page, 'la carte d’échauffement')
  await rowing.getByRole('button', { name: 'Passer', exact: true }).click()

  // Série d'échauffement, puis la vraie série 1.
  const exercise = page.getByRole('region', { name: 'Exercice en cours : Développé couché à la barre' })
  await exercise.getByRole('button', { name: '+ Série d’échauffement' }).click()
  await expect(exercise.getByText('Ne compte ni dans les séries ni dans les records.')).toBeVisible()
  await fitsWidth(page, 'la saisie d’un échauffement')
  await exercise.getByRole('button', { name: 'Valider l’échauffement 1' }).click()
  await expect(exercise.getByRole('button', { name: /^Corriger l’échauffement 1 : / })).toBeVisible()
  await exercise.getByRole('button', { name: 'Valider la série 1' }).click()

  // Plus rien à faire : la carte d'étirement, au minuteur.
  await expect(page.getByText('Étirements · 1 sur 1')).toBeVisible()
  const stretch = page.getByRole('region', { name: 'Étirements : Étirement des pectoraux bras en chandelier' })
  await expect(stretch.getByRole('timer')).toHaveText('0:30')
  await imagesLoad(stretch, 'l’étirement')
  await fitsWidth(page, 'la carte d’étirement')
  await stretch.getByRole('button', { name: 'Démarrer' }).click()
  await expect(stretch.getByRole('timer')).not.toHaveText('0:30')
  await stretch.getByRole('button', { name: 'C’est fait' }).click()
  await expect(page.getByText('Toutes les séries sont faites')).toBeVisible()

  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Séance terminée' })).toBeVisible()
  await expect(page.getByText('Échauffement : 0 sur 1 · Étirements : 1 sur 1')).toBeVisible()
  await expect(page.getByText('+100 XP')).toBeVisible()
  await fitsWidth(page, 'l’écran de fin')
})
