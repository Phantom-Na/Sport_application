import license from './LICENSE-open-muscle-map?raw'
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

test('la silhouette embarque sa licence MIT complète, publiée avec le site', () => {
  expect(svg.startsWith('<!--')).toBe(true)
  expect(svg).toContain(license.trim())
})
