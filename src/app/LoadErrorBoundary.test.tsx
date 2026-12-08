import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoadErrorBoundary } from './LoadErrorBoundary'
import { reloadPage } from './updates'

vi.mock('./updates', async (importOriginal) => ({ ...(await importOriginal<typeof import('./updates')>()), reloadPage: vi.fn() }))

function Broken(): never {
  throw new Error('chargement impossible')
}

test("écran qui n'a pas pu se charger : un message et un bouton pour recharger, le reste de l'appli reste là", async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}) // React signale l'erreur attrapée
  render(
    <div>
      <nav>Onglets</nav>
      <LoadErrorBoundary>
        <Broken />
      </LoadErrorBoundary>
    </div>,
  )
  expect(screen.getByText('Onglets')).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent("Impossible de charger cet écran. Vérifie ta connexion, puis recharge l'appli.")
  await userEvent.click(screen.getByRole('button', { name: 'Recharger' }))
  expect(reloadPage).toHaveBeenCalledTimes(1)
})

test('sans erreur : le contenu normal', () => {
  render(<LoadErrorBoundary><p>Programme</p></LoadErrorBoundary>)
  expect(screen.getByText('Programme')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()
})
