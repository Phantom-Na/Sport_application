import { render, screen } from '@testing-library/react'
import { act } from 'react'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { Routed } from './testHarness'

vi.mock('./ExercisePicker', () => {
  throw new Error('fichier introuvable')
})

test('le choix d’un exercice en panne n’empêche pas de revenir à la séance-modèle', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await resetDb()
  await db.programSessions.add({ id: 's', name: 'Pecs', order: 0, exercises: [] })
  location.hash = '#/programme/mon-programme/choisir?seance=s'
  render(<Routed />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de charger cet écran')
  expect(screen.getByRole('link', { name: '‹ Retour' })).toHaveAttribute('href', '#/programme/mon-programme/modifier?seance=s')
  act(() => {
    location.hash = '#/programme/mon-programme/modifier?seance=s'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  expect(await screen.findByRole('textbox', { name: 'Nom de la séance' })).toBeInTheDocument()
})
