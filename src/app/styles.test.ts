import { readFileSync } from 'node:fs'

const css = readFileSync('src/app/styles.css', 'utf8')

const token = (name: string): string => {
  const value = new RegExp(`${name}:\\s*(#[0-9a-f]{6});`).exec(css)?.[1]
  if (!value) throw new Error(`Variable absente : ${name}`)
  return value
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const TEXTS = ['--text', '--muted', '--accent-text', '--danger']
const GROUNDS = ['--bg', '--surface', '--surface-2', '--field']

test('toucher vite plusieurs fois ne zoome pas', () => {
  expect(css).toMatch(/html \{ touch-action: manipulation; \}/)
})

describe('lisibilité : 4,5 pour 1 au moins', () => {
  test.each(TEXTS.flatMap((t) => GROUNDS.map((g) => [t, g])))('%s sur %s', (text, ground) => {
    expect(contrast(token(text), token(ground))).toBeGreaterThanOrEqual(4.5)
  })

  test.each([
    ['--accent-contrast', '--accent'],
    ['--on-hero', '--accent-contrast'],
    ['--prot-text', '--prot-bg'],
    ['--carbs-text', '--carbs-bg'],
    ['--fat-text', '--fat-bg'],
    ['--water-text', '--water-bg'],
    ['--gold-text', '--gold-bg'],
    ['--run-text', '--run-bg'],
    ['--run-text', '--surface'],
    ['--run-text', '--bg'],
    ['--on-run', '--run-text'],
    ['--bike-text', '--bike-bg'],
    ['--bike-text', '--surface'],
    ['--bike-text', '--bg'],
    ['--on-bike', '--bike-text'],
    ['--swim-text', '--swim-bg'],
    ['--swim-text', '--surface'],
    ['--swim-text', '--bg'],
    ['--on-swim', '--swim-text'],
    ['--foot-text', '--foot-bg'],
    ['--foot-text', '--surface'],
    ['--foot-text', '--bg'],
    ['--on-foot', '--foot-text'],
    ['--duel-text', '--duel-bg'],
    ['--duel-text', '--surface'],
    ['--duel-text', '--bg'],
    ['--on-duel', '--duel-text'],
    ['--text', '--duel-bg'],
    ['--duel-sent', '--duel-both'],
    ['--on-duel-sent', '--duel-sent'],
    ['--duel-sent', '--surface'],
    ['--duel-text', '--surface-2'],
  ])('%s sur %s', (text, ground) => {
    expect(contrast(token(text), token(ground))).toBeGreaterThanOrEqual(4.5)
  })
})

test('barres et contours se distinguent de leur fond (3 pour 1)', () => {
  for (const mark of ['--bar', '--accent', '--prot-bar', '--carbs-bar', '--fat-bar', '--run-bar', '--bike-bar', '--swim-bar', '--foot-bar', '--duel-bar', '--duel-both']) {
    for (const ground of ['--bg', '--surface']) expect(contrast(token(mark), token(ground)), `${mark} sur ${ground}`).toBeGreaterThanOrEqual(3)
  }
})

test("il ne reste rien de l'ancien thème : capitales forcées, vert, anciennes polices", () => {
  expect(css).not.toMatch(/text-transform:\s*uppercase|letter-spacing:\s*0?\.0/)
  expect(css).not.toMatch(/#c8f031|200,\s*240,\s*49|#6f8a1f|Barlow|\bInter\b/)
  expect(css).not.toMatch(/(?<![-\w])color:\s*var\(--accent\)/)
})

test('toute variable utilisée est définie', () => {
  const used = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))
  const defined = new Set([...css.matchAll(/(--[\w-]+):/g)].map((m) => m[1]))
  expect([...used].filter((v) => !defined.has(v))).toEqual([])
})
