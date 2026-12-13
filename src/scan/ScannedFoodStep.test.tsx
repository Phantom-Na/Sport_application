import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { db } from '../db/db'
import { saveCustomFood } from '../foods/foodsRepo'
import { resetDb } from '../test/resetDb'
import type { LookupResult } from './openFoodFacts'
import { ScannedFoodStep } from './ScannedFoodStep'

const CODE = '3017620422003'
const FOUND: LookupResult = {
  kind: 'found',
  prefill: { name: "Skyr nature (Siggi's)", per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 }, servingGrams: 150 },
}
const TEXT = {
  found: "Trouvé sur Open Food Facts. Vérifie les valeurs avec l'étiquette avant d'enregistrer.",
  unknown: "Produit inconnu d'Open Food Facts. Recopie l'étiquette une fois : au prochain scan, l'appli le retrouvera.",
  offline: "Pas de connexion : impossible de chercher ce produit. Recopie l'étiquette, ou réessaie quand tu auras du réseau.",
  down: "Open Food Facts ne répond pas pour l'instant. Recopie l'étiquette, ou réessaie dans un moment.",
  odbl: 'Données Open Food Facts, licence ODbL.',
}

beforeEach(resetDb)

function setup(initial: LookupResult, lookup = vi.fn<(code: string) => Promise<LookupResult>>()) {
  const onSaved = vi.fn()
  const onCancel = vi.fn()
  render(<ScannedFoodStep code={CODE} initial={initial} lookup={lookup} onSaved={onSaved} onCancel={onCancel} />)
  return { onSaved, onCancel, lookup }
}

test('produit trouvé : prérempli, à vérifier, portion, enregistré avec son code', async () => {
  const { onSaved } = setup(FOUND)
  expect(screen.getByText(TEXT.found)).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 2, name: 'Nouvel aliment' })).toBeInTheDocument()
  expect(screen.getByText(`Code-barres ${CODE}`)).toBeInTheDocument()
  expect(screen.getByText(TEXT.odbl)).toBeInTheDocument()
  expect(screen.getByLabelText('Nom')).toHaveValue("Skyr nature (Siggi's)")
  expect(screen.getByLabelText('Lipides (g / 100 g)')).toHaveValue('0,2')
  expect(screen.queryByText(/à compléter/)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
  expect(screen.getByRole('checkbox', { name: 'Ajouter aussi la portion de 150 g' })).toBeChecked()
  await userEvent.click(screen.getByRole('button', { name: "Enregistrer l'aliment" }))
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalled())
  const [food] = await db.customFoods.toArray()
  expect(food).toMatchObject({ name: "Skyr nature (Siggi's)", per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 }, barcode: CODE })
  expect(await db.portions.toArray()).toEqual([expect.objectContaining({ foodRef: `custom:${food.id}`, name: '1 portion', grams: 150 })])
  expect(onSaved).toHaveBeenCalledWith({ ref: `custom:${food.id}`, name: "Skyr nature (Siggi's)", per100: food.per100, source: 'custom' })
})

test('portion décochée : aucune portion créée', async () => {
  setup(FOUND)
  await userEvent.click(screen.getByRole('checkbox', { name: 'Ajouter aussi la portion de 150 g' }))
  await userEvent.click(screen.getByRole('button', { name: "Enregistrer l'aliment" }))
  await vi.waitFor(async () => expect(await db.customFoods.count()).toBe(1))
  expect(await db.portions.count()).toBe(0)
})

test('valeur manquante : « à compléter », bouton grisé jusqu’à la saisie', async () => {
  setup({ kind: 'found', prefill: { ...FOUND.prefill, per100: { ...FOUND.prefill.per100, protein: null }, servingGrams: null } })
  expect(screen.getByLabelText(/Protéines.*à compléter/)).toHaveValue('')
  expect(screen.getByRole('button', { name: "Enregistrer l'aliment" })).toBeDisabled()
  expect(screen.queryByRole('checkbox')).toBeNull()
  await userEvent.type(screen.getByLabelText(/Protéines/), '11')
  expect(screen.getByRole('button', { name: "Enregistrer l'aliment" })).toBeEnabled()
  expect(screen.queryByText(/à compléter/)).toBeNull()
})

test('produit inconnu : formulaire vide avec le code', async () => {
  setup({ kind: 'unknown' })
  expect(screen.getByText(TEXT.unknown)).toBeInTheDocument()
  expect(screen.queryByText(TEXT.odbl)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
  expect(screen.queryByText(/à compléter/)).toBeNull()
  expect(screen.getByLabelText('Nom')).toHaveValue('')
  await userEvent.type(screen.getByLabelText('Nom'), 'Barre maison')
  for (const [label, v] of [['Calories', '400'], ['Protéines', '20'], ['Glucides', '50'], ['Lipides', '12']])
    await userEvent.type(screen.getByLabelText(new RegExp(`^${label}`)), v)
  await userEvent.click(screen.getByRole('button', { name: "Enregistrer l'aliment" }))
  await vi.waitFor(async () => expect((await db.customFoods.toArray())[0]).toMatchObject({ name: 'Barre maison', barcode: CODE }))
})

test('pas de connexion puis Réessayer : ce qui est tapé reste, le reste se remplit', async () => {
  const lookup = vi.fn<(code: string) => Promise<LookupResult>>().mockResolvedValue(FOUND)
  setup({ kind: 'offline' }, lookup)
  expect(screen.getByText(TEXT.offline)).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Nom'), 'Mon skyr')
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText(TEXT.found)).toBeInTheDocument()
  expect(lookup).toHaveBeenCalledWith(CODE)
  expect(screen.getByLabelText('Nom')).toHaveValue('Mon skyr')
  expect(screen.getByLabelText(/^Calories/)).toHaveValue('63')
  expect(screen.getByRole('checkbox', { name: 'Ajouter aussi la portion de 150 g' })).toBeChecked()
  expect(screen.getByText(TEXT.odbl)).toBeInTheDocument()
})

test('Réessayer qui échoue encore : rien ne change de ce qui est tapé', async () => {
  const lookup = vi.fn<(code: string) => Promise<LookupResult>>().mockResolvedValue({ kind: 'down' })
  setup({ kind: 'offline' }, lookup)
  await userEvent.type(screen.getByLabelText('Nom'), 'Mon skyr')
  await userEvent.type(screen.getByLabelText(/^Calories/), '60')
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText(TEXT.down)).toBeInTheDocument()
  expect(screen.getByLabelText('Nom')).toHaveValue('Mon skyr')
  expect(screen.getByLabelText(/^Calories/)).toHaveValue('60')
  expect(screen.getByRole('button', { name: 'Réessayer' })).toBeEnabled()
})

test("C'est déjà un de mes aliments : liste des aliments sans code, rattachement", async () => {
  const whey = await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  await saveCustomFood({ name: 'Barre', per100: { kcal: 350, protein: 30, carbs: 35, fat: 10 }, barcode: '96385074' })
  const { onSaved } = setup({ kind: 'offline' })
  await userEvent.type(screen.getByLabelText('Nom'), 'Mon skyr')
  await userEvent.click(await screen.findByRole('button', { name: "C'est déjà un de mes aliments" }))
  expect(screen.getByRole('heading', { name: 'Lequel de tes aliments ?' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Whey' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Barre' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
  expect(screen.getByLabelText('Nom')).toHaveValue('Mon skyr')
  await userEvent.click(screen.getByRole('button', { name: "C'est déjà un de mes aliments" }))
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Whey' })).toBeEnabled(), { timeout: 2000 })
  await userEvent.click(screen.getByRole('button', { name: 'Whey' }))
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith({ ref: whey, name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 }, source: 'custom' }))
  expect((await db.customFoods.get(whey.slice('custom:'.length)))?.barcode).toBe(CODE)
  expect(await db.customFoods.count()).toBe(2)
})

test("double toucher sur « C'est déjà un de mes aliments » : le second toucher ne rattache pas l'aliment arrivé sous le doigt", async () => {
  const whey = await saveCustomFood({ name: 'Whey', per100: { kcal: 380, protein: 78, carbs: 6, fat: 5 } })
  const { onSaved } = setup({ kind: 'found', prefill: FOUND.prefill })
  await userEvent.click(await screen.findByRole('button', { name: "C'est déjà un de mes aliments" }))
  // Second toucher, quelques dizaines de millisecondes plus tard, sur la ligne qui vient d'apparaître.
  await userEvent.click(screen.getByRole('button', { name: 'Whey' }))
  await new Promise((r) => setTimeout(r, 50))
  expect(onSaved).not.toHaveBeenCalled()
  expect((await db.customFoods.get(whey.slice('custom:'.length)))?.barcode).toBeUndefined()
  // Passé le délai de garde, toucher la ligne rattache bien le code.
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Whey' })).toBeEnabled(), { timeout: 2000 })
  await userEvent.click(screen.getByRole('button', { name: 'Whey' }))
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
})

test("sans aliment perso sans code, pas de lien « C'est déjà un de mes aliments »", async () => {
  await saveCustomFood({ name: 'Barre', per100: { kcal: 350, protein: 30, carbs: 35, fat: 10 }, barcode: '96385074' })
  setup({ kind: 'unknown' })
  await new Promise((r) => setTimeout(r, 30))
  expect(screen.queryByRole('button', { name: "C'est déjà un de mes aliments" })).toBeNull()
})

test('Annuler : rien enregistré', async () => {
  const { onCancel } = setup(FOUND)
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(onCancel).toHaveBeenCalled()
  expect(await db.customFoods.count()).toBe(0)
})

test('double toucher sur Enregistrer : un seul aliment', async () => {
  const { onSaved } = setup(FOUND)
  await userEvent.dblClick(screen.getByRole('button', { name: "Enregistrer l'aliment" }))
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalled())
  await new Promise((r) => setTimeout(r, 30))
  expect(await db.customFoods.count()).toBe(1)
  expect(await db.portions.count()).toBe(1)
  expect(onSaved).toHaveBeenCalledTimes(1)
})

test('produit trouvé : fibres, sucres et sel préremplis', async () => {
  setup({ kind: 'found', prefill: { name: 'Muesli', per100: { kcal: 370, protein: 9, carbs: 60, fat: 6, fiber: 6, sugars: 12.3, salt: 0.03 }, servingGrams: null } })
  expect(screen.getByLabelText('Fibres (g / 100 g, facultatif)')).toHaveValue('6')
  expect(screen.getByLabelText('Sucres (g / 100 g, facultatif)')).toHaveValue('12,3')
  expect(screen.getByLabelText('Sel (g / 100 g, facultatif)')).toHaveValue('0,03')
})

test('produit sans fibres : champ vide, sans « à compléter », enregistrement possible', async () => {
  const { onSaved } = setup({ kind: 'found', prefill: { name: 'Skyr', per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2, fiber: null, sugars: null, salt: null }, servingGrams: null } })
  expect(screen.getByLabelText('Fibres (g / 100 g, facultatif)')).toHaveValue('')
  expect(screen.queryByText(/à compléter/)).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: "Enregistrer l'aliment" }))
  expect(onSaved).toHaveBeenCalled()
})
