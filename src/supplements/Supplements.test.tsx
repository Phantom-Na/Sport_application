import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resetCiqualCache, saveCustomFood } from '../foods/foodsRepo'
import { NutritionPage } from '../nutrition/NutritionPage'
import { resetDb } from '../test/resetDb'
import { doseText, kcalProt } from './format'
import { listSupplements, saveSupplement } from './supplementsRepo'

const WHEY = { kcal: 390, protein: 80, carbs: 6, fat: 5 }

beforeEach(async () => {
  await resetDb()
  resetCiqualCache()
  vi.unstubAllGlobals()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ version: '2020', foods: [] }) }))
  await saveCustomFood({ name: 'Whey (Marque)', per100: WHEY })
})

afterEach(() => vi.restoreAllMocks())

/** Ouvre la fenêtre (« Relier à un aliment » ou « Changer ») et choisit la whey à `grams` g. */
async function linkWhey(button: string, grams: string) {
  await userEvent.click(screen.getByRole('button', { name: button }))
  await userEvent.type(await screen.findByLabelText('Rechercher un aliment'), 'whey')
  await userEvent.click(await screen.findByRole('button', { name: /^Whey \(Marque\)/ }))
  await userEvent.type(screen.getByLabelText('Quantité (g)'), grams)
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
}

test('liste vide, puis ajouter un complément relié à 30 g de whey', async () => {
  render(<NutritionPage tab="complements" />)
  expect(await screen.findByRole('heading', { level: 2, name: 'Compléments alimentaires' })).toBeInTheDocument()
  expect(screen.getByText('Coche-les chaque jour dans le Journal de bord. Relie un complément à un aliment pour que ses calories comptent.')).toBeInTheDocument()
  expect(await screen.findByText("Aucun complément pour l'instant. Ajoute ceux que tu prends : créatine, whey, vitamines…")).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Ajouter un complément' }))
  expect(screen.getByRole('heading', { level: 1, name: 'Nouveau complément' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Nom'), '   ')
  expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  await userEvent.clear(screen.getByLabelText('Nom'))
  await userEvent.type(screen.getByLabelText('Nom'), 'Whey')
  await userEvent.type(screen.getByLabelText('Dose'), '1 shaker')
  expect(screen.getByText('Ne compte pas dans les calories.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Supprimer ce complément' })).toBeNull()
  await linkWhey('Relier à un aliment', '30')
  expect(screen.queryByRole('dialog', { name: 'Ajouter un aliment' })).toBeNull()
  expect(screen.getByText('Whey (Marque) · 30 g — 117 kcal · 24 g prot.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  expect(await screen.findByRole('button', { name: 'Modifier Whey' })).toHaveTextContent('Whey (Marque) 30 g · 117 kcal · 24 g prot.')
  const [s] = await listSupplements()
  expect(s).toMatchObject({ name: 'Whey', dose: '1 shaker', order: 0, food: { foodName: 'Whey (Marque)', grams: 30, per100: WHEY } })
  expect(s.food?.foodRef).toMatch(/^custom:/)
})

test('Relier puis Terminé sans choisir, ou Annuler après avoir relié : rien ne change', async () => {
  await saveSupplement({ name: 'Créatine', dose: '5 g' })
  render(<NutritionPage tab="complements" />)
  await userEvent.click(await screen.findByRole('button', { name: 'Modifier Créatine' }))
  expect(screen.getByRole('heading', { level: 1, name: 'Modifier le complément' })).toBeInTheDocument()
  expect(screen.getByLabelText('Nom')).toHaveValue('Créatine')
  expect(screen.getByLabelText('Dose')).toHaveValue('5 g')
  await userEvent.click(screen.getByRole('button', { name: 'Relier à un aliment' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Terminé' }))
  expect(screen.getByText('Ne compte pas dans les calories.')).toBeInTheDocument()
  await linkWhey('Relier à un aliment', '30')
  expect(screen.getByText('Whey (Marque) · 30 g — 117 kcal · 24 g prot.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(await screen.findByRole('button', { name: 'Modifier Créatine' })).toBeInTheDocument()
  expect((await listSupplements())[0]).toEqual(expect.not.objectContaining({ food: expect.anything() }))
})

test('Changer puis Ne plus compter : enregistré sans aliment', async () => {
  await saveSupplement({ name: 'Whey', food: { foodRef: 'custom:x', foodName: 'Whey (Marque)', grams: 30, per100: WHEY } })
  render(<NutritionPage tab="complements" />)
  await userEvent.click(await screen.findByRole('button', { name: 'Modifier Whey' }))
  expect(screen.getByText('Whey (Marque) · 30 g — 117 kcal · 24 g prot.')).toBeInTheDocument()
  await linkWhey('Changer', '50')
  expect(screen.getByText('Whey (Marque) · 50 g — 195 kcal · 40 g prot.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Ne plus compter' }))
  expect(screen.getByText('Ne compte pas dans les calories.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await screen.findByRole('button', { name: 'Modifier Whey' })
  expect((await listSupplements())[0]).not.toHaveProperty('food')
})

test('réordonner : Monter et Descendre, désactivés aux bouts', async () => {
  await saveSupplement({ name: 'Créatine' })
  await saveSupplement({ name: 'Whey' })
  render(<NutritionPage tab="complements" />)
  expect(await screen.findByRole('button', { name: 'Monter Créatine' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Descendre Whey' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Monter Whey' }))
  await vi.waitFor(async () => expect((await listSupplements()).map((s) => s.name)).toEqual(['Whey', 'Créatine']))
  await vi.waitFor(() =>
    expect(screen.getAllByRole('button', { name: /^Modifier / }).map((b) => b.getAttribute('aria-label'))).toEqual(['Modifier Whey', 'Modifier Créatine']),
  )
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Monter Créatine' })).toBeEnabled())
  expect(screen.getByRole('button', { name: 'Monter Whey' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Descendre Créatine' })).toBeDisabled()
})

test("double toucher sur ↓ : le second toucher, tombé sur la ligne remontée, ne défait pas l'échange", async () => {
  await saveSupplement({ name: 'Créatine' })
  await saveSupplement({ name: 'Whey' })
  await saveSupplement({ name: 'Oméga 3' })
  render(<NutritionPage tab="complements" />)
  await userEvent.click(await screen.findByRole('button', { name: 'Descendre Créatine' }))
  const order = () => screen.getAllByRole('button', { name: /^Modifier / }).map((b) => b.getAttribute('aria-label'))
  await vi.waitFor(() => expect(order()).toEqual(['Modifier Whey', 'Modifier Créatine', 'Modifier Oméga 3']))
  // Second toucher au même endroit, quelques dizaines de millisecondes plus tard : c'est maintenant « Descendre Whey ».
  await userEvent.click(screen.getByRole('button', { name: 'Descendre Whey' }))
  await new Promise((r) => setTimeout(r, 50))
  expect((await listSupplements()).map((s) => s.name)).toEqual(['Whey', 'Créatine', 'Oméga 3'])
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Descendre Whey' })).toBeEnabled(), { timeout: 2000 })
})

test('supprimer avec confirmation', async () => {
  await saveSupplement({ name: 'Créatine', dose: '5 g' })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  render(<NutritionPage tab="complements" />)
  await userEvent.click(await screen.findByRole('button', { name: 'Modifier Créatine' }))
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce complément' }))
  expect(confirm).toHaveBeenCalledWith("Supprimer « Créatine » ? Les jours où tu l'as coché ne changent pas.")
  expect(await listSupplements()).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce complément' }))
  expect(await screen.findByText("Aucun complément pour l'instant. Ajoute ceux que tu prends : créatine, whey, vitamines…")).toBeInTheDocument()
  expect(await listSupplements()).toEqual([])
})

test('aliment aux protéines inconnues : pas de « prot. » ; nombre et unité ne se séparent pas', () => {
  expect(kcalProt({ kcal: 117.4, protein: null, carbs: null, fat: null })).toBe('117\u00a0kcal')
  expect(kcalProt({ kcal: 117.4, protein: 23.6, carbs: 1, fat: 1 })).toBe('117\u00a0kcal · 24\u00a0g prot.')
})

test('la dose reste attachée au nom et à son unité', () => {
  expect(doseText('2 gélules')).toBe('\u00a0· 2\u00a0gélules')
  expect(doseText('1 dosette de 30 g')).toBe('\u00a0· 1\u00a0dosette de 30\u00a0g')
})
