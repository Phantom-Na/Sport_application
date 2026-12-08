import { act, renderHook } from '@testing-library/react'
import { useInFlight } from './useInFlight'

test('pendant le délai de garde, un second toucher est ignoré même si l’action est finie', async () => {
  const { result } = renderHook(() => useInFlight(80))
  let calls = 0
  await act(() => result.current[1](() => calls++))
  expect(calls).toBe(1)
  expect(result.current[0]).toBe(true)
  await act(() => result.current[1](() => calls++))
  expect(calls).toBe(1)
  await act(() => new Promise((r) => setTimeout(r, 120)))
  expect(result.current[0]).toBe(false)
  await act(() => result.current[1](() => calls++))
  expect(calls).toBe(2)
})
