import { render } from '@testing-library/react'
import { ClimbCard } from './Peak'
import { climbing } from './rides'

test('au pied du sommet, le point passe devant la ligne du sol', () => {
  const { container } = render(<ClimbCard climb={climbing([])} />)
  const [ground, dot] = [container.querySelector('.ground')!, container.querySelector('circle')!]
  expect(ground.compareDocumentPosition(dot)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
})
