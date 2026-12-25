import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { WaterTile } from './WaterTile'

beforeEach(resetDb)

const amount = () => screen.getByTestId('water-amount')

test('sans pesée : 0 / 2,5 L ; + 25 cl deux fois puis − 25 cl → 0,25', async () => {
  render(<WaterTile date="2026-12-13" />)
  await vi.waitFor(() => expect(amount()).toHaveTextContent('0 / 2,5 L'))
  // Fermée : seul « + 25 cl » se voit ; toucher la quantité ouvre les deux autres.
  expect(screen.queryByRole('button', { name: '− 25 cl' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Eau 0 / 2,5 L' }))
  expect(screen.getByRole('button', { name: '− 25 cl' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: '+ 25 cl' }))
  await userEvent.click(screen.getByRole('button', { name: '+ 25 cl' }))
  await vi.waitFor(() => expect(amount()).toHaveTextContent('0,5 / 2,5 L'))
  await userEvent.click(screen.getByRole('button', { name: '− 25 cl' }))
  await vi.waitFor(() => expect(amount()).toHaveTextContent('0,25 / 2,5 L'))
  await userEvent.click(screen.getByRole('button', { name: '+ 50 cl' }))
  await vi.waitFor(() => expect(amount()).toHaveTextContent('0,75 / 2,5 L'))
  expect(await db.water.get('2026-12-13')).toEqual({ date: '2026-12-13', ml: 750 })
})

test('double toucher sur + 25 cl : deux verres comptés', async () => {
  render(<WaterTile date="2026-12-13" />)
  await userEvent.dblClick(screen.getByRole('button', { name: '+ 25 cl' }))
  await vi.waitFor(async () => expect((await db.water.get('2026-12-13'))?.ml).toBe(500))
})

test('cible : 35 ml par kilo de la dernière pesée, ou celle saisie au profil', async () => {
  await db.weighIns.add({ id: 'w', date: '2026-12-01', kg: 74 })
  const { unmount } = render(<WaterTile date="2026-12-13" />)
  await vi.waitFor(() => expect(amount()).toHaveTextContent('0 / 2,6 L'))
  unmount()
  await db.profile.put({
    id: 'me', sex: 'male', birthDate: '2001-06-15', heightCm: 180, activity: 'moderate',
    surplusKcal: 300, proteinGPerKg: 2, fatPct: 25, targets: null, manualTargets: false, waterMl: 3000,
  })
  render(<WaterTile date="2026-12-13" />)
  await vi.waitFor(() => expect(amount()).toHaveTextContent('0 / 3 L'))
})
