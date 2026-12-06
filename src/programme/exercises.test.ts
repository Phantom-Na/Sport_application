import svg from './male-muscle-map.svg?raw'
import { GROUPS, MUSCLE_NAMES, variantImages } from './exercises'

const variants = GROUPS.flatMap((g) => g.exercises.flatMap((e) => e.variants))

test('chaque variante a un identifiant unique, des muscles, des étapes et deux images', () => {
  expect(new Set(variants.map((v) => v.id)).size).toBe(variants.length)
  for (const v of variants) {
    expect(v.primary.length).toBeGreaterThan(0)
    expect(v.steps.length).toBeGreaterThanOrEqual(3)
    expect(v.steps.some((s) => s.startsWith('Conseil'))).toBe(false)
    expect(variantImages(v)).toEqual([`exos/${v.image}-start.webp`, `exos/${v.image}-peak.webp`])
  }
})

test('chaque muscle utilisé a un nom français et existe sur la silhouette', () => {
  const used = new Set(variants.flatMap((v) => [...v.primary, ...v.secondary]))
  for (const m of used) {
    expect(MUSCLE_NAMES[m], m).toBeTruthy()
    expect(svg.includes(`data-muscle-id="${m}"`), m).toBe(true)
  }
})
