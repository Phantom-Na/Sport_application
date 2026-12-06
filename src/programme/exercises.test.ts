import license from './LICENSE-open-muscle-map?raw'
import svg from './male-muscle-map.svg?raw'
import { CATEGORY_NAMES, EXERCISES, FAMILY_NAMES, GROUPS, MAP_ZONES, MUSCLE_NAMES, exerciseImages, exercisesOf, familiesOf } from './exercises'

const group = (id: string) => {
  const g = GROUPS.find((x) => x.id === id)
  if (!g) throw new Error(`groupe absent : ${id}`)
  return g
}
const family = (groupId: string, familyId: string) => {
  const f = familiesOf(group(groupId)).find((x) => x.id === familyId)
  if (!f) throw new Error(`famille absente : ${familyId} dans ${groupId}`)
  return f
}

test('les 708 exercices RepDB, chacun avec un identifiant unique', () => {
  expect(EXERCISES).toHaveLength(708)
  expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(708)
})

test('chaque exercice a un nom français, une catégorie, des étapes et ses images (départ et effort, ou une seule)', () => {
  for (const e of EXERCISES) {
    expect(e.name.trim(), e.id).not.toBe('')
    expect(e.name, e.id).not.toMatch(/\b(the|and|with|your)\b/)
    expect(CATEGORY_NAMES[e.category], e.id).toBeTruthy()
    expect(e.steps.length, e.id).toBeGreaterThanOrEqual(3)
    expect(e.steps.every((s) => s.trim() !== ''), e.id).toBe(true)
    if (e.images.length === 2) expect(exerciseImages(e)).toEqual([`exos/${e.id}-start.webp`, `exos/${e.id}-peak.webp`])
    else expect(exerciseImages(e)).toEqual([`exos/${e.id}-main.webp`])
  }
  expect(EXERCISES.filter((e) => e.images.length === 1)).toHaveLength(185)
})

test('chaque muscle a un nom français et au moins une zone qui existe sur la silhouette', () => {
  const used = new Set(EXERCISES.flatMap((e) => [...e.primary, ...e.secondary]))
  expect(used.size).toBeGreaterThan(25)
  for (const m of used) {
    expect(MUSCLE_NAMES[m], m).toBeTruthy()
    expect(MAP_ZONES[m]?.length, m).toBeGreaterThan(0)
    for (const zone of MAP_ZONES[m]) expect(svg.includes(`data-muscle-id="${zone}"`), `${m} → ${zone}`).toBe(true)
  }
})

test('chaque exercice est rangé dans au moins un groupe ; la relaxation reçoit ceux sans muscle principal', () => {
  const placed = new Set(GROUPS.flatMap((g) => exercisesOf(g).map((e) => e.id)))
  expect(EXERCISES.filter((e) => !placed.has(e.id)).map((e) => e.id)).toEqual([])
  expect(exercisesOf(group('relaxation')).map((e) => e.id)).toEqual(['savasana'])
})

test("nombre d'exercices de chaque groupe : celui de la base, muscle principal", () => {
  expect(exercisesOf(group('pectoraux'))).toHaveLength(81)
  expect(exercisesOf(group('fessiers'))).toHaveLength(193)
  expect(exercisesOf(group('triceps'))).toHaveLength(62)
  expect(exercisesOf(group('abducteurs'))).toHaveLength(8)
})

test('une famille ne montre que les variantes qui travaillent ce groupe, la principale en tête', () => {
  const pecs = family('pectoraux', 'bench-press')
  expect(pecs.title).toBe('Développé couché')
  expect(pecs.variants).toHaveLength(24)
  expect(pecs.variants[0].id).toBe('bench-press')
  expect(pecs.variants.some((v) => v.id === 'close-grip-bench-press')).toBe(false)
  const tri = family('triceps', 'bench-press')
  // Un exercice à deux muscles principaux apparaît dans les deux groupes.
  expect(tri.variants.map((v) => v.id).sort()).toEqual(['close-grip-bench-press', 'close-grip-db-bench-press', 'close-grip-ez-bar-bench-press', 'close-grip-incline-bench', 'single-arm-dumbbell-bench-press'])
})

test("famille à une seule variante dans un groupe : le nom de l'exercice ; sinon le nom français de la famille", () => {
  for (const g of GROUPS) {
    for (const f of familiesOf(g)) {
      if (f.variants.length === 1) expect(f.title, `${g.id}/${f.id}`).toBe(f.variants[0].name)
      else expect(f.title, `${g.id}/${f.id}`).toBe(FAMILY_NAMES[f.id])
    }
  }
})

test("familles d'un groupe dans l'ordre alphabétique français, et toutes leurs variantes comptées", () => {
  for (const g of GROUPS) {
    const titles = familiesOf(g).map((f) => f.title)
    expect(titles, g.id).toEqual([...titles].sort((a, b) => a.localeCompare(b, 'fr')))
    expect(familiesOf(g).reduce((n, f) => n + f.variants.length, 0), g.id).toBe(exercisesOf(g).length)
  }
})

test('la silhouette embarque sa licence MIT complète, publiée avec le site', () => {
  expect(svg.startsWith('<!--')).toBe(true)
  expect(svg).toContain(license.trim())
})
