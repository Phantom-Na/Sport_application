import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { LogMode } from '../db/types'
import { SetInput, fromRaw, toRaw, type RawSet } from './SetInput'

function Harness({ mode, start }: { mode: LogMode; start: RawSet }) {
  const [raw, setRaw] = useState(start)
  return (
    <>
      <SetInput mode={mode} raw={raw} onChange={setRaw} />
      <output>{JSON.stringify(fromRaw(mode, raw) ?? null)}</output>
    </>
  )
}
const out = () => JSON.parse(screen.getByRole('status').textContent ?? 'null')

test('toRaw écrit les nombres à la française, fromRaw les relit', () => {
  expect(toRaw({ weight: 62.5, reps: 10 })).toEqual({ weight: '62,5', reps: '10' })
  expect(fromRaw('poids', { weight: '22,5', reps: '8' })).toEqual({ weight: 22.5, reps: 8 })
  expect(fromRaw('poids', { weight: '1.25', reps: '8' })).toEqual({ weight: 1.25, reps: 8 })
  expect(fromRaw('poids', { weight: '0', reps: '8' })).toEqual({ weight: 0, reps: 8 })
  expect(fromRaw('reps', { reps: '12' })).toEqual({ reps: 12 })
  expect(fromRaw('duree', { seconds: '45' })).toEqual({ seconds: 45 })
  // Une virgule finale ne gêne pas : « 22, » vaut 22.
  expect(fromRaw('poids', { weight: '22,', reps: '8' })).toEqual({ weight: 22, reps: 8 })
})

test.each([
  ['poids', { weight: 'abc', reps: '10' }],
  ['poids', { weight: '600', reps: '10' }],
  ['poids', { weight: '22,555', reps: '10' }],
  ['poids', { weight: '20', reps: '0' }],
  ['poids', { weight: '20', reps: '8,5' }],
  ['duree', { seconds: '4000' }],
] as const)('%s %o refusé', (mode, raw) => {
  expect(fromRaw(mode, raw)).toBeUndefined()
})

test('− / + : 2,5 kg, 1 répétition, bornes respectées', async () => {
  render(<Harness mode="poids" start={{ weight: '1,25', reps: '1' }} />)
  await userEvent.click(screen.getByRole('button', { name: 'Poids : moins' }))
  expect(screen.getByRole('textbox', { name: 'Poids' })).toHaveValue('0')
  await userEvent.click(screen.getByRole('button', { name: 'Poids : plus' }))
  await userEvent.click(screen.getByRole('button', { name: 'Poids : plus' }))
  await userEvent.click(screen.getByRole('button', { name: 'Répétitions : moins' }))
  await userEvent.click(screen.getByRole('button', { name: 'Répétitions : plus' }))
  expect(out()).toEqual({ weight: 5, reps: 2 })
})

test('durée par pas de 5 s', async () => {
  render(<Harness mode="duree" start={{ seconds: '30' }} />)
  await userEvent.click(screen.getByRole('button', { name: 'Durée : plus' }))
  expect(out()).toEqual({ seconds: 35 })
})

test('une valeur tapée invalide est signalée', async () => {
  render(<Harness mode="poids" start={{ weight: '20', reps: '10' }} />)
  const weight = screen.getByRole('textbox', { name: 'Poids' })
  await userEvent.clear(weight)
  await userEvent.type(weight, '600')
  await userEvent.tab()
  expect(screen.getByRole('alert')).toHaveTextContent('Poids de 0 à 500 kg, 2 décimales au plus')
  expect(weight).toHaveAttribute('aria-invalid', 'true')
  expect(out()).toBeNull()
})

test('« 22, » en cours de frappe est accepté, sans message d’erreur', async () => {
  render(<Harness mode="poids" start={{ weight: '20', reps: '10' }} />)
  const weight = screen.getByRole('textbox', { name: 'Poids' })
  await userEvent.clear(weight)
  await userEvent.type(weight, '22,')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(out()).toEqual({ weight: 22, reps: 10 })
  await userEvent.type(weight, '5')
  expect(out()).toEqual({ weight: 22.5, reps: 10 })
})

test('une valeur qu’aucune frappe ne peut rattraper est signalée tout de suite, sans quitter le champ', async () => {
  render(<Harness mode="poids" start={{ weight: '20', reps: '10' }} />)
  const weight = screen.getByRole('textbox', { name: 'Poids' })
  for (const bad of ['600', 'abc', '22,555']) {
    await userEvent.clear(weight)
    await userEvent.type(weight, bad)
    expect(weight).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent('Poids de 0 à 500 kg')
  }
})

test('un champ vidé pour retaper n’affiche l’erreur qu’une fois quitté', async () => {
  render(<Harness mode="duree" start={{ seconds: '30' }} />)
  const seconds = screen.getByRole('textbox', { name: 'Durée' })
  await userEvent.clear(seconds)
  expect(screen.queryByRole('alert')).toBeNull()
  await userEvent.type(seconds, '4')
  expect(screen.queryByRole('alert')).toBeNull()
  await userEvent.tab()
  expect(screen.getByRole('alert')).toHaveTextContent('Durée de 5 à 3 600 secondes')
})
