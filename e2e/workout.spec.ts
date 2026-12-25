import { expect, test } from '@playwright/test'

test('mon programme : créer une séance, la faire, la reprendre après un rechargement, gagner 100 XP', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('./#/programme')
  await page.getByRole('link', { name: /^Musculation/ }).click()
  await page.getByRole('link', { name: /Mon programme/ }).click()
  await page.getByRole('link', { name: 'Crée ta première séance' }).click()
  await page.getByLabel('Nom de la nouvelle séance').fill('Pecs / Triceps')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('link', { name: '+ Ajouter un exercice' }).click()
  await page.getByRole('searchbox', { name: 'Rechercher un exercice' }).fill('developpe couche')
  await page.getByRole('button', { name: 'Ajouter Développé couché à la barre', exact: true }).click()
  await expect(page.getByText('Développé couché à la barre', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await expect(page.getByRole('heading', { name: 'Modifier le programme' })).toBeVisible()
  await page.getByRole('link', { name: '‹ Retour' }).click()

  await expect(page.getByText('1 exercice · 3 séries').first()).toBeVisible()
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pecs / Triceps' })).toBeVisible()
  await page.getByRole('button', { name: 'Valider la série 1' }).click()
  await expect(page.getByRole('button', { name: /Corriger la série 1 : 20 kg × 10/ })).toBeVisible()

  // L'appli est fermée en pleine séance : tout est déjà enregistré.
  await page.reload()
  await expect(page.getByRole('button', { name: /Corriger la série 1 : 20 kg × 10/ })).toBeVisible()
  await page.getByRole('button', { name: 'Valider la série 2' }).click()
  await page.getByRole('button', { name: 'Valider la série 3' }).click()
  await page.getByRole('button', { name: 'Terminer la séance' }).click()
  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible()
  await expect(page.getByText('+100 XP')).toBeVisible()
  await page.getByRole('button', { name: 'Terminer' }).click()
  await expect(page.getByText('1 séance sur 3 cette semaine')).toBeVisible()
})

test('mon programme s’ouvre hors ligne après une première visite', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  if (!(await page.evaluate(() => navigator.serviceWorker.controller !== null))) await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  // Jamais ouvert en ligne : le module des séances doit venir du cache hors ligne.
  await context.setOffline(true)
  await page.goto('./#/programme/mon-programme')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Mon programme' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Crée ta première séance' })).toBeVisible()
})

test('sur un iPhone de 375 px, un poids comme 102,5 kg reste lisible en entier', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('./#/programme/mon-programme')
  await page.getByRole('link', { name: 'Crée ta première séance' }).click()
  await page.getByLabel('Nom de la nouvelle séance').fill('Jambes')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('link', { name: '+ Ajouter un exercice' }).click()
  await page.getByRole('searchbox', { name: 'Rechercher un exercice' }).fill('developpe couche')
  await page.getByRole('button', { name: 'Ajouter Développé couché à la barre', exact: true }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('button', { name: 'Commencer' }).click()
  for (const value of ['102,5', '222,25']) {
    const weight = page.getByRole('textbox', { name: 'Poids' })
    await weight.fill(value)
    const cut = await weight.evaluate((el: HTMLInputElement) => el.scrollWidth > el.clientWidth)
    expect(cut, `${value} coupé`).toBe(false)
  }
})

test('sur iPhone, les petits boutons font au moins 44 px pour le doigt', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('./#/programme/mon-programme')
  await page.getByRole('link', { name: 'Crée ta première séance' }).click()
  await page.getByLabel('Nom de la nouvelle séance').fill('Pecs')
  await page.getByRole('button', { name: 'Créer' }).click()
  for (const search of ['developpe couche', 'dips']) {
    await page.getByRole('link', { name: '+ Ajouter un exercice' }).click()
    await page.getByRole('searchbox', { name: 'Rechercher un exercice' }).fill(search)
    await page.getByRole('button', { name: /^Ajouter / }).first().click()
  }
  const small: string[] = []
  const check = async (name: string) => {
    const box = await page.getByRole(name.startsWith('Voir') ? 'link' : 'button', { name, exact: true }).first().boundingBox()
    if (!box || box.width < 44 || box.height < 44) small.push(`${name} ${box?.width}×${box?.height}`)
  }
  for (const name of ['Descendre Développé couché à la barre', 'Retirer Développé couché à la barre', 'Moins de séries : Développé couché à la barre', 'Plus de séries : Développé couché à la barre']) await check(name)
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('button', { name: 'Commencer' }).click()
  await check('Voir la démonstration')
  expect(small).toEqual([])
})

test('double toucher sur « Valider » : le second toucher ne modifie pas la série suivante', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('./#/programme/mon-programme')
  await page.getByRole('link', { name: 'Crée ta première séance' }).click()
  await page.getByLabel('Nom de la nouvelle séance').fill('Pecs')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('link', { name: '+ Ajouter un exercice' }).click()
  await page.getByRole('searchbox', { name: 'Rechercher un exercice' }).fill('developpe couche')
  await page.getByRole('button', { name: 'Ajouter Développé couché à la barre', exact: true }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('button', { name: 'Commencer' }).click()
  for (const n of [1, 2]) {
    const valider = page.getByRole('button', { name: `Valider la série ${n}` })
    // Au milieu de l'écran, loin de la barre d'onglets, comme sous le pouce.
    await valider.evaluate((b) => b.scrollIntoView({ block: 'center' }))
    const box = (await valider.boundingBox())!
    await valider.click()
    // L'écran s'est mis à jour (le bouton a glissé) : le second toucher tombe là où était « Valider ».
    await page.getByRole('button', { name: `Valider la série ${n + 1}` }).waitFor()
    // Côté gauche du bouton : c'est là qu'arrive « Répétitions : moins » une fois l'écran décalé.
    await page.mouse.click(box.x + 30, box.y + box.height / 2)
  }
  await page.waitForTimeout(600)
  await expect(page.getByRole('textbox', { name: 'Répétitions' })).toHaveValue('10')
  await expect(page.getByRole('textbox', { name: 'Poids' })).toHaveValue('20')
  await expect(page.getByRole('button', { name: /Corriger la série 3/ })).toHaveCount(0)
})

test('progression : deux séances à 20 puis 22,5 kg, la courbe et l’écart apparaissent', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
  await page.goto('./#/programme/mon-programme')
  await page.getByRole('link', { name: 'Crée ta première séance' }).click()
  await page.getByLabel('Nom de la nouvelle séance').fill('Pecs')
  await page.getByRole('button', { name: 'Créer' }).click()
  await page.getByRole('link', { name: '+ Ajouter un exercice' }).click()
  await page.getByRole('searchbox', { name: 'Rechercher un exercice' }).fill('developpe couche')
  await page.getByRole('button', { name: 'Ajouter Développé couché à la barre', exact: true }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()
  await page.getByRole('link', { name: '‹ Retour' }).click()

  const session = async (weight?: string) => {
    await page.getByRole('button', { name: 'Commencer' }).click()
    for (const n of [1, 2, 3]) {
      await expect(page.locator('[inert]')).toHaveCount(0)
      if (weight) await page.getByRole('textbox', { name: 'Poids' }).fill(weight)
      await page.getByRole('button', { name: `Valider la série ${n}` }).click()
      if (n < 3) await expect(page.getByRole('button', { name: new RegExp(`Corriger la série ${n} :`) })).toBeVisible()
    }
    await expect(page.getByText('Toutes les séries sont faites')).toBeVisible()
    await page.getByRole('button', { name: 'Terminer la séance' }).click()
    await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible()
    await page.getByRole('button', { name: 'Terminer' }).click()
  }
  await session()
  await session('22,5')

  await page.goto('./#/programme/musculation')
  await expect(page.locator('.hub-card strong')).toHaveText(['Échelon', 'Mon programme', 'Progression', 'Exercices'])
  await expect(page.getByRole('link', { name: /^Progression/ })).toContainText('Meilleure progression : Développé couché à la barre +2,5 kg')
  expect(await noOverflow()).toBe(true)

  await page.getByRole('link', { name: /^Échelon/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Échelon' })).toBeVisible()
  await page.getByRole('link', { name: '‹ Retour' }).click()

  await page.getByRole('link', { name: /^Progression/ }).click()
  const row = page.getByRole('list', { name: 'Exercices suivis' }).getByRole('link').first()
  await expect(row).toContainText('Développé couché à la barre')
  await expect(row).toContainText('20 kg → 22,5 kg')
  await expect(row).toContainText('+2,5 kg')
  expect(await noOverflow()).toBe(true)
  await row.click()
  await expect(page.getByRole('img', { name: /De 20 kg à 22,5 kg en 2 séances/ })).toBeVisible()
  await expect(page.getByText('Tu es maintenant à 22,5 kg : +2,5 kg (+13 %).')).toBeVisible()
  expect(await noOverflow()).toBe(true)
})
