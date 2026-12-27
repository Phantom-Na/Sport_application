import { act, render, screen } from '@testing-library/react'
import { toLocalDateKey } from './dates'
import { useNow } from './useNow'

const Today = () => <p>{toLocalDateKey(useNow())}</p>

afterEach(() => vi.useRealTimers())

test('écran laissé ouvert : passe au jour suivant à minuit, nuit après nuit', () => {
  vi.useFakeTimers({ now: new Date(2027, 1, 14, 23, 58) })
  render(<Today />)
  expect(screen.getByText('2027-02-14')).toBeInTheDocument()
  act(() => vi.advanceTimersByTime(3 * 60_000))
  expect(screen.getByText('2027-02-15')).toBeInTheDocument()
  act(() => vi.advanceTimersByTime(24 * 3_600_000))
  expect(screen.getByText('2027-02-16')).toBeInTheDocument()
})
