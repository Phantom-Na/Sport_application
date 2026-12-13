import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { BackupPage } from './BackupPage'
import { downloadFile, shareFile } from './share'

vi.mock('./share', () => ({ shareFile: vi.fn(), downloadFile: vi.fn() }))

beforeEach(async () => {
  await resetDb()
  vi.mocked(shareFile).mockReset()
  vi.mocked(downloadFile).mockReset()
})
afterEach(() => vi.restoreAllMocks())

const lastBackupAt = async () => (await db.meta.get('lastBackupAt'))?.value

test('aucune sauvegarde pour l’instant', async () => {
  render(<BackupPage />)
  expect(await screen.findByText('Aucune sauvegarde pour l\'instant')).toBeInTheDocument()
})

test('mauvais fichier → message clair, données intactes', async () => {
  await db.weighIns.add({ id: 'w1', date: '2026-12-01', kg: 70 })
  render(<BackupPage />)
  const input = screen.getByLabelText('Restaurer une sauvegarde')
  await userEvent.upload(input, new File(['pas du json'], 'photo.json', { type: 'application/json' }))
  expect(await screen.findByText("Ce fichier n'est pas une sauvegarde de l'app.")).toBeInTheDocument()
  expect(await db.weighIns.count()).toBe(1)
})

test('restauration confirmée → données restaurées', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  const backup = { format: 'sport-backup', schemaVersion: 1, exportedAt: '', data: { weighIns: [{ id: 'b', date: '2026-12-02', kg: 80 }] } }
  render(<BackupPage />)
  await userEvent.upload(screen.getByLabelText('Restaurer une sauvegarde'), new File([JSON.stringify(backup)], 's.json', { type: 'application/json' }))
  expect(await screen.findByText('Données restaurées.')).toBeInTheDocument()
  expect(window.confirm).toHaveBeenCalledWith('Ceci remplacera toutes tes données actuelles. Continuer ?')
  expect((await db.weighIns.toArray()).map((w) => w.id)).toEqual(['b'])
})

test('bandeau de rappel quand la sauvegarde est ancienne', async () => {
  await db.meta.put({ key: 'lastBackupAt', value: '2020-01-01T00:00:00.000Z' })
  render(<BackupPage />)
  expect(
    await screen.findByText('Pense à sauvegarder tes données : ta dernière sauvegarde date de plus de 7 jours.'),
  ).toBeInTheDocument()
})

test('partage réussi → « Sauvegarde créée. », sauvegarde marquée faite', async () => {
  vi.mocked(shareFile).mockResolvedValue('shared')
  render(<BackupPage />)
  await userEvent.click(screen.getByRole('button', { name: 'Exporter mes données' }))
  expect(await screen.findByText('Sauvegarde créée.')).toBeInTheDocument()
  expect(await lastBackupAt()).toBeTruthy()
  expect(downloadFile).not.toHaveBeenCalled()
})

test('partage annulé → rien, sauvegarde pas marquée', async () => {
  vi.mocked(shareFile).mockResolvedValue('cancelled')
  render(<BackupPage />)
  await userEvent.click(screen.getByRole('button', { name: 'Exporter mes données' }))
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Exporter mes données' })).toBeEnabled())
  expect(screen.queryByText('Sauvegarde créée.')).not.toBeInTheDocument()
  expect(screen.queryByText('Ta sauvegarde est prête.')).not.toBeInTheDocument()
  expect(await lastBackupAt()).toBeUndefined()
})

test('partage refusé : « Ta sauvegarde est prête. », puis « Partager la sauvegarde » partage le même fichier', async () => {
  vi.mocked(shareFile).mockResolvedValueOnce('refused').mockResolvedValueOnce('shared')
  render(<BackupPage />)
  await userEvent.click(screen.getByRole('button', { name: 'Exporter mes données' }))
  expect(await screen.findByText('Ta sauvegarde est prête.')).toBeInTheDocument()
  expect(await lastBackupAt()).toBeUndefined()
  await userEvent.click(screen.getByRole('button', { name: 'Partager la sauvegarde' }))
  expect(await screen.findByText('Sauvegarde créée.')).toBeInTheDocument()
  const calls = vi.mocked(shareFile).mock.calls
  expect(calls).toHaveLength(2)
  expect(calls[1][0]).toBe(calls[0][0])
  expect(downloadFile).not.toHaveBeenCalled()
  expect(await lastBackupAt()).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Partager la sauvegarde' })).not.toBeInTheDocument()
})

test('refusé deux fois → téléchargement, sauvegarde marquée faite', async () => {
  vi.mocked(shareFile).mockResolvedValue('refused')
  render(<BackupPage />)
  await userEvent.click(screen.getByRole('button', { name: 'Exporter mes données' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Partager la sauvegarde' }))
  expect(await screen.findByText('Sauvegarde créée.')).toBeInTheDocument()
  expect(downloadFile).toHaveBeenCalledTimes(1)
  expect(vi.mocked(downloadFile).mock.calls[0][0]).toBe(vi.mocked(shareFile).mock.calls[0][0])
  expect(await lastBackupAt()).toBeTruthy()
})

test('second partage annulé → le bouton reste, sauvegarde pas marquée', async () => {
  vi.mocked(shareFile).mockResolvedValueOnce('refused').mockResolvedValueOnce('cancelled')
  render(<BackupPage />)
  await userEvent.click(screen.getByRole('button', { name: 'Exporter mes données' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Partager la sauvegarde' }))
  await vi.waitFor(() => expect(shareFile).toHaveBeenCalledTimes(2))
  expect(await screen.findByRole('button', { name: 'Partager la sauvegarde' })).toBeEnabled()
  expect(await lastBackupAt()).toBeUndefined()
})

test('navigateur sans partage → téléchargement direct', async () => {
  vi.mocked(shareFile).mockResolvedValue('unsupported')
  render(<BackupPage />)
  await userEvent.click(screen.getByRole('button', { name: 'Exporter mes données' }))
  expect(await screen.findByText('Sauvegarde créée.')).toBeInTheDocument()
  expect(downloadFile).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Ta sauvegarde est prête.')).not.toBeInTheDocument()
  expect(await lastBackupAt()).toBeTruthy()
})

test('photos présentes → « Tes photos sont dans la sauvegarde (environ 12 Mo). »', async () => {
  await db.photos.add({ id: 'p1', date: '2026-12-01', pose: 'face', thumb: 'data:image/jpeg;base64,A', bytes: 7_000_000 })
  await db.photos.add({ id: 'p2', date: '2026-12-01', pose: 'dos', thumb: 'data:image/jpeg;base64,B', bytes: 5_200_000 })
  render(<BackupPage />)
  expect(await screen.findByText('Tes photos sont dans la sauvegarde (environ 12 Mo).')).toBeInTheDocument()
})

test('pas de photos → pas de ligne sur les photos', async () => {
  render(<BackupPage />)
  await screen.findByText("Aucune sauvegarde pour l'instant")
  expect(screen.queryByText(/Tes photos sont dans la sauvegarde/)).not.toBeInTheDocument()
})
