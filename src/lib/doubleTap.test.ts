import { ignoreStrayDoubleTaps } from './doubleTap'

const log: string[] = []
let stop: () => void

beforeEach(() => {
  log.length = 0
  document.body.innerHTML = '<button>A</button><button>B</button><p>texte</p><label for="c">Case</label><input id="c" type="checkbox"><label>Dedans<input type="checkbox"></label><i data-date="2027-02-13"></i>'
  document.querySelectorAll('button, input').forEach((e) => e.addEventListener('click', () => log.push(e.textContent || e.tagName)))
  stop = ignoreStrayDoubleTaps(document)
})
afterEach(() => stop())

/** Un toucher à `ms` depuis le début du test, au point (x, y). */
const tap = (e: Element, ms: number, x = 100, y = 200, { detail = 1, pointerType = 'touch' } = {}) => {
  if (detail > 0) e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType }))
  const click = new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail })
  Object.defineProperty(click, 'timeStamp', { value: ms })
  e.dispatchEvent(click)
  return click
}
const [a, b] = [() => document.querySelectorAll('button')[0], () => document.querySelectorAll('button')[1]]

test('second toucher au même endroit, sur un autre bouton arrivé sous le doigt : ignoré', () => {
  tap(a(), 1000)
  expect(tap(b(), 1200, 104, 197).defaultPrevented).toBe(true)
  expect(log).toEqual(['A'])
})

test('le carré d’un jour ouvre une page : le second toucher n’y touche rien', () => {
  tap(document.querySelector('[data-date]')!, 1000)
  expect(tap(a(), 1120).defaultPrevented).toBe(true)
  expect(log).toEqual([])
})

test('même bouton touché vite plusieurs fois : tout compte', () => {
  tap(a(), 1000)
  tap(a(), 1150)
  tap(a(), 1300)
  expect(log).toEqual(['A', 'A', 'A'])
})

test('« Retour » touché deux fois de suite remonte de deux écrans', () => {
  tap(a(), 1000)
  a().replaceWith(Object.assign(document.createElement('button'), { textContent: 'A' }))
  expect(tap(a(), 1200).defaultPrevented).toBe(false)
})

test('un autre bouton plus tard, ou ailleurs : il compte', () => {
  tap(a(), 1000)
  tap(b(), 1400)
  tap(a(), 1500, 100, 260)
  expect(log).toEqual(['A', 'B', 'A'])
})

test('un premier toucher dans le vide ne bloque rien', () => {
  tap(document.querySelector('p')!, 1000)
  tap(a(), 1100)
  expect(log).toEqual(['A'])
})

test('au clavier, rien n’est bloqué', () => {
  tap(a(), 1000)
  tap(b(), 1100, 100, 200, { detail: 0 })
  expect(log).toEqual(['A', 'B'])
})

test('à la souris, rien n’est bloqué', () => {
  tap(a(), 1000, 100, 200, { pointerType: 'mouse' })
  tap(b(), 1100, 100, 200, { pointerType: 'mouse' })
  expect(log).toEqual(['A', 'B'])
})

test('toucher le texte d’une case la coche toujours (le navigateur relaie le toucher à la case)', () => {
  const [byId, inside] = document.querySelectorAll('label')
  const [first, second] = document.querySelectorAll('input')
  tap(byId, 1000)
  expect(first.checked).toBe(true)
  tap(inside, 2000)
  expect(second.checked).toBe(true)
  // Et le toucher relayé au même point est bien celui de la même case.
  tap(byId, 3000)
  expect(tap(first, 3001).defaultPrevented).toBe(false)
})
