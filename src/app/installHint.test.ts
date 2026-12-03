import { INSTALL_HINT_TEXT, shouldShowInstallHint } from './installHint'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

test('iPhone dans Safari, non installée', () => expect(shouldShowInstallHint(IPHONE, false, false)).toBe(true))
test('déjà installée', () => expect(shouldShowInstallHint(IPHONE, true, false)).toBe(false))
test('masquée par l’utilisateur', () => expect(shouldShowInstallHint(IPHONE, false, true)).toBe(false))
test('pas un iPhone', () => expect(shouldShowInstallHint('Mozilla/5.0 (X11; Linux x86_64)', undefined, false)).toBe(false))
test('le texte prévient du stockage séparé', () =>
  expect(INSTALL_HINT_TEXT).toBe(
    "Pour installer l'app : touche Partager, puis « Sur l'écran d'accueil ». Installe-la avant de commencer : ce que tu notes dans Safari n'est pas repris dans l'app installée.",
  ))
