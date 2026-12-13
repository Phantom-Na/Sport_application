import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addWeighIn } from '../weight/weightRepo'
import { listPhotos, putPhoto } from './bodyRepo'
import { PhotoPage } from './PhotoPage'
import { PhotosPage } from './PhotosPage'
import { readPhoto } from './shrink'

vi.mock('./shrink', () => ({ readPhoto: vi.fn() }))

const GRAND = 'data:image/jpeg;base64,GRAND'
const PETIT = 'data:image/jpeg;base64,PETIT'
const jpeg = () => new File(['x'], 'a.jpg', { type: 'image/jpeg' })

beforeEach(async () => {
  await resetDb()
  vi.useFakeTimers({ now: new Date(2026, 11, 12, 9), toFake: ['Date'] })
  vi.mocked(readPhoto).mockReset()
  vi.mocked(readPhoto).mockResolvedValue({ data: GRAND, thumb: PETIT })
  location.hash = ''
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('page : retour au profil, phrase de confidentialité, date du jour, trois boutons d’ajout', async () => {
  render(<PhotosPage />)
  expect(screen.getByRole('heading', { level: 1, name: 'Photos' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/reglages/profil')
  expect(screen.getByText('Tes photos restent sur ce téléphone et dans tes sauvegardes.')).toBeInTheDocument()
  expect(screen.getByLabelText('Date des photos')).toHaveValue('2026-12-12')
  for (const name of ['+ Face', '+ Profil', '+ Dos']) {
    const input = screen.getByLabelText(name)
    expect(input).toHaveAttribute('type', 'file')
    expect(input).toHaveAttribute('accept', 'image/*')
    expect(input).not.toHaveAttribute('capture')
  }
})

test('+ Face : la photo réduite est enregistrée à la date choisie, vignette dans la liste', async () => {
  render(<PhotosPage />)
  fireEvent.change(await screen.findByLabelText('Date des photos'), { target: { value: '2026-12-10' } })
  await userEvent.upload(screen.getByLabelText('+ Face'), jpeg())
  const link = await screen.findByRole('link', { name: 'Photo de face du 10 déc. 2026' })
  expect(within(link).getByRole('img')).toHaveAttribute('src', PETIT)
  const [photo] = await listPhotos()
  expect(link).toHaveAttribute('href', `#/reglages/profil/photos/photo?id=${photo.id}`)
  expect(photo).toMatchObject({ date: '2026-12-10', pose: 'face', thumb: PETIT, bytes: GRAND.length })
  expect(await db.photoFiles.get(photo.id)).toEqual({ id: photo.id, data: GRAND })
  expect(screen.getByRole('heading', { level: 2, name: '10 déc. 2026' })).toBeInTheDocument()
})

test('liste : une carte par date, la plus récente en haut, poses dans l’ordre Face, Profil, Dos', async () => {
  await putPhoto('2026-11-01', 'face', { data: GRAND, thumb: PETIT })
  await putPhoto('2026-12-01', 'dos', { data: GRAND, thumb: PETIT })
  await putPhoto('2026-12-01', 'face', { data: GRAND, thumb: PETIT })
  render(<PhotosPage />)
  await screen.findByRole('heading', { level: 2, name: '1 déc. 2026' })
  const dayTitles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => t !== 'Comparer')
  expect(dayTitles).toEqual(['1 déc. 2026', '1 nov. 2026'])
  expect(screen.getAllByRole('link', { name: /^Photo de / }).map((l) => l.getAttribute('aria-label') ?? within(l).getByRole('img').getAttribute('alt'))).toEqual([
    'Photo de face du 1 déc. 2026',
    'Photo de dos du 1 déc. 2026',
    'Photo de face du 1 nov. 2026',
  ])
  const day = screen.getByRole('heading', { level: 2, name: '1 déc. 2026' }).closest('section')!
  expect(within(day).getByText('Face')).toBeInTheDocument()
  expect(within(day).getByText('Dos')).toBeInTheDocument()
})

test('pose déjà prise ce jour-là : confirmation ; refus → rien ne change', async () => {
  const old = await putPhoto('2026-12-12', 'face', { data: 'data:image/jpeg;base64,ANCIEN', thumb: 'data:image/jpeg;base64,ANC' })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<PhotosPage />)
  await screen.findByRole('link', { name: 'Photo de face du 12 déc. 2026' })
  await userEvent.upload(screen.getByLabelText('+ Face'), jpeg())
  expect(confirm).toHaveBeenCalledWith('Remplacer la photo de face du 12 déc. 2026 ?')
  expect(readPhoto).not.toHaveBeenCalled()
  expect((await listPhotos()).map((p) => p.id)).toEqual([old])
})

test('pose déjà prise ce jour-là : confirmation acceptée → la nouvelle photo remplace l’ancienne', async () => {
  const old = await putPhoto('2026-12-12', 'face', { data: 'data:image/jpeg;base64,ANCIEN', thumb: 'data:image/jpeg;base64,ANC' })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<PhotosPage />)
  await screen.findByRole('link', { name: 'Photo de face du 12 déc. 2026' })
  await userEvent.upload(screen.getByLabelText('+ Face'), jpeg())
  await vi.waitFor(async () => expect((await listPhotos()).map((p) => p.thumb)).toEqual([PETIT]))
  expect(await db.photoFiles.get(old)).toBeUndefined()
})

test('autre pose le même jour : pas de confirmation', async () => {
  await putPhoto('2026-12-12', 'face', { data: GRAND, thumb: PETIT })
  const confirm = vi.spyOn(window, 'confirm')
  render(<PhotosPage />)
  await screen.findByRole('link', { name: 'Photo de face du 12 déc. 2026' })
  await userEvent.upload(screen.getByLabelText('+ Profil'), jpeg())
  expect(await screen.findByRole('link', { name: 'Photo de profil du 12 déc. 2026' })).toBeInTheDocument()
  expect(confirm).not.toHaveBeenCalled()
})

test('image illisible : « Cette image n’a pas pu être lue. »', async () => {
  vi.mocked(readPhoto).mockRejectedValue(new Error('illisible'))
  render(<PhotosPage />)
  await userEvent.upload(screen.getByLabelText('+ Dos'), jpeg())
  expect(await screen.findByRole('alert')).toHaveTextContent("Cette image n'a pas pu être lue.")
  expect(await listPhotos()).toEqual([])
  expect(screen.getByLabelText('+ Dos')).toBeEnabled()
})

test('plus de place (QuotaExceededError) : message dédié', async () => {
  vi.spyOn(db.photos, 'add').mockRejectedValue(new DOMException('plein', 'QuotaExceededError'))
  render(<PhotosPage />)
  await userEvent.upload(screen.getByLabelText('+ Face'), jpeg())
  expect(await screen.findByRole('alert')).toHaveTextContent('Plus assez de place sur le téléphone pour cette photo.')
  expect(await db.photoFiles.count()).toBe(0)
})

test('pendant l’ajout, les trois boutons sont désactivés et l’étiquette dit « Ajout… »', async () => {
  let finish!: (v: { data: string; thumb: string }) => void
  vi.mocked(readPhoto).mockReturnValue(new Promise((resolve) => (finish = resolve)))
  render(<PhotosPage />)
  await userEvent.upload(screen.getByLabelText('+ Profil'), jpeg())
  const adding = await screen.findByLabelText('Ajout…')
  expect(adding).toBeDisabled()
  expect(screen.getByLabelText('+ Face')).toBeDisabled()
  expect(screen.getByLabelText('+ Dos')).toBeDisabled()
  expect(screen.queryByLabelText('+ Profil')).not.toBeInTheDocument()
  finish({ data: GRAND, thumb: PETIT })
  expect(await screen.findByRole('link', { name: 'Photo de profil du 12 déc. 2026' })).toBeInTheDocument()
  expect(screen.getByLabelText('+ Profil')).toBeEnabled()
  expect(screen.getByLabelText('+ Face')).toBeEnabled()
})

test('la liste ne lit aucune grande image', async () => {
  await putPhoto('2026-12-12', 'face', { data: GRAND, thumb: PETIT })
  const get = vi.spyOn(db.photoFiles, 'get')
  const toArray = vi.spyOn(db.photoFiles, 'toArray')
  render(<PhotosPage />)
  await screen.findByRole('link', { name: 'Photo de face du 12 déc. 2026' })
  expect(get).not.toHaveBeenCalled()
  expect(toArray).not.toHaveBeenCalled()
})

test('page photo : grande image, suppression confirmée → retour aux photos, plus rien en base', async () => {
  const id = await putPhoto('2026-12-10', 'profil', { data: GRAND, thumb: PETIT })
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<PhotoPage id={id} />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Profil' })).toBeInTheDocument()
  expect(screen.getByText('10 déc. 2026')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/reglages/profil/photos')
  expect(await screen.findByRole('img', { name: 'Photo de profil du 10 déc. 2026' })).toHaveAttribute('src', GRAND)
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer cette photo' }))
  expect(confirm).toHaveBeenCalledWith('Supprimer la photo de profil du 10 déc. 2026 ?')
  await vi.waitFor(() => expect(location.hash).toBe('#/reglages/profil/photos'))
  expect(await db.photos.count()).toBe(0)
  expect(await db.photoFiles.count()).toBe(0)
})

test('page photo : suppression refusée → la photo reste', async () => {
  const id = await putPhoto('2026-12-10', 'dos', { data: GRAND, thumb: PETIT })
  vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<PhotoPage id={id} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Supprimer cette photo' }))
  expect(await db.photos.count()).toBe(1)
  expect(location.hash).toBe('')
})

test('page photo : id inconnu ou absent → « Photo introuvable. »', async () => {
  const { unmount } = render(<PhotoPage id="inconnu" />)
  expect(await screen.findByText('Photo introuvable.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Supprimer cette photo' })).not.toBeInTheDocument()
  unmount()
  render(<PhotoPage id={null} />)
  expect(await screen.findByText('Photo introuvable.')).toBeInTheDocument()
})

test('Comparer : absent avec une seule date', async () => {
  await putPhoto('2026-12-12', 'face', { data: GRAND, thumb: PETIT })
  render(<PhotosPage />)
  await screen.findByRole('link', { name: 'Photo de face du 12 déc. 2026' })
  expect(screen.queryByRole('heading', { name: 'Comparer' })).not.toBeInTheDocument()
})

test('Comparer : plus ancienne et plus récente, poids du jour, écart de poids', async () => {
  await putPhoto('2026-09-01', 'face', { data: 'data:image/jpeg;base64,SEPT', thumb: PETIT })
  await putPhoto('2026-10-15', 'face', { data: 'data:image/jpeg;base64,OCT', thumb: PETIT })
  await putPhoto('2026-11-24', 'face', { data: 'data:image/jpeg;base64,NOV', thumb: PETIT })
  await addWeighIn('2026-09-02', 70)
  await addWeighIn('2026-11-24', 72.4)
  render(<PhotosPage />)
  expect(await screen.findByRole('heading', { level: 2, name: 'Comparer' })).toBeInTheDocument()
  expect(screen.getByLabelText('Avant')).toHaveValue('2026-09-01')
  expect(screen.getByLabelText('Après')).toHaveValue('2026-11-24')
  expect(screen.getByRole('button', { name: 'Face' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'Dos' })).toHaveAttribute('aria-pressed', 'false')
  const before = await screen.findByRole('figure', { name: '1 sept. 2026 · 70 kg' })
  const after = await screen.findByRole('figure', { name: '24 nov. 2026 · 72,4 kg' })
  expect(await within(before).findByRole('img')).toHaveAttribute('src', 'data:image/jpeg;base64,SEPT')
  expect(await within(after).findByRole('img')).toHaveAttribute('src', 'data:image/jpeg;base64,NOV')
  expect(screen.getByText('+2,4 kg en 12 semaines')).toBeInTheDocument()
})

test('Comparer : une autre date « Avant », pas de pesée proche → date seule, pas d’écart', async () => {
  await putPhoto('2026-09-01', 'face', { data: 'data:image/jpeg;base64,SEPT', thumb: PETIT })
  await putPhoto('2026-10-15', 'face', { data: 'data:image/jpeg;base64,OCT', thumb: PETIT })
  await putPhoto('2026-11-24', 'face', { data: 'data:image/jpeg;base64,NOV', thumb: PETIT })
  await addWeighIn('2026-09-02', 70)
  await addWeighIn('2026-11-24', 72.4)
  render(<PhotosPage />)
  fireEvent.change(await screen.findByLabelText('Avant'), { target: { value: '2026-10-15' } })
  const before = await screen.findByRole('figure', { name: '15 oct. 2026' })
  expect(await within(before).findByRole('img')).toHaveAttribute('src', 'data:image/jpeg;base64,OCT')
  expect(screen.queryByText(/ kg en /)).not.toBeInTheDocument()
})

test('Comparer : pose absente à une date → « Pas de photo de dos ce jour-là. »', async () => {
  await putPhoto('2026-09-01', 'face', { data: GRAND, thumb: PETIT })
  await putPhoto('2026-09-01', 'dos', { data: 'data:image/jpeg;base64,DOS', thumb: PETIT })
  await putPhoto('2026-11-24', 'face', { data: GRAND, thumb: PETIT })
  render(<PhotosPage />)
  await userEvent.click(await screen.findByRole('button', { name: 'Dos' }))
  expect(screen.getByRole('button', { name: 'Dos' })).toHaveAttribute('aria-pressed', 'true')
  const before = screen.getByRole('figure', { name: '1 sept. 2026' })
  expect(await within(before).findByRole('img')).toHaveAttribute('src', 'data:image/jpeg;base64,DOS')
  const after = screen.getByRole('figure', { name: '24 nov. 2026' })
  expect(within(after).getByText('Pas de photo de dos ce jour-là.')).toBeInTheDocument()
  expect(within(after).queryByRole('img')).not.toBeInTheDocument()
})

test('Comparer : deux dates proches de la même pesée → le poids sous chacune, pas d’écart inventé', async () => {
  await putPhoto('2026-12-01', 'face', { data: GRAND, thumb: PETIT })
  await putPhoto('2026-12-03', 'face', { data: GRAND, thumb: PETIT })
  await addWeighIn('2026-12-02', 71.5)
  render(<PhotosPage />)
  expect(await screen.findByRole('figure', { name: '1 déc. 2026 · 71,5 kg' })).toBeInTheDocument()
  expect(screen.getByRole('figure', { name: '3 déc. 2026 · 71,5 kg' })).toBeInTheDocument()
  expect(screen.queryByText(/^([+−]\d|=)/)).not.toBeInTheDocument()
})
