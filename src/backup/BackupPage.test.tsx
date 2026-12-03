import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { BackupPage } from './BackupPage'

beforeEach(resetDb)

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
