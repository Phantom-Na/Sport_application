import { STUDIES, SHEETS, adviceFor } from './advice'
import { EXERCISES } from './exercises'

/** Postures de yoga, Pilates et mobilité : pas de fiche, leurs conseils d'origine restent. */
const WITHOUT_SHEET = [
  'boat-pose', 'bow-pose', 'chair-pose', 'chin-tuck-hold', 'crescent-lunge', 'crow-pose', 'dancer-pose', 'db-somersault-squat', 'dolphin-pose',
  'downward-dog-knee-tuck', 'downward-dog-to-knee-drive', 'downward-dog-to-plank', 'downward-dog-to-upward-dog', 'eagle-pose', 'extended-side-angle',
  'half-moon-pose', 'inchworm', 'isometric-neck-side', 'jefferson-curl', 'locust-pose', 'pilates-kneeling-side-kick', 'pilates-leg-pull-back',
  'pilates-leg-pull-front', 'pilates-roll-over', 'pilates-side-bend', 'revolved-chair-pose', 'revolved-crescent-lunge', 'supported-shoulderstand',
  'thoracic-bridge', 'three-legged-dog', 'tree-pose', 'warrior-one', 'warrior-three', 'warrior-two',
]
const steps = (id: string) => {
  const e = EXERCISES.find((x) => x.id === id)
  if (!e) throw new Error(`exercice absent : ${id}`)
  return e.steps.join('\n')
}
const texts = SHEETS.flatMap((s) => [...s.cues, ...s.mistakes.flatMap((m) => [m.what, m.fix]), ...[s.safety, s.tip].filter((t) => t !== undefined)])

test('chaque exercice de musculation ou d’haltérophilie a une fiche, sauf les postures et la mobilité', () => {
  const strength = EXERCISES.filter((e) => e.category === 'strength' || e.category === 'olympic')
  expect(strength.filter((e) => !adviceFor(e.id)).map((e) => e.id).sort()).toEqual(WITHOUT_SHEET)
})

test('un exercice n’est que dans une fiche, et il existe', () => {
  const ids = SHEETS.flatMap((s) => s.exercises)
  expect(ids).toHaveLength(563)
  expect(new Set(ids).size).toBe(ids.length)
  const known = new Set(EXERCISES.map((e) => e.id))
  expect(ids.filter((id) => !known.has(id))).toEqual([])
})

test('une fiche ou les conseils d’origine, jamais les deux ni aucun', () => {
  expect(EXERCISES.filter((e) => (adviceFor(e.id) !== undefined) === e.tips.length > 0).map((e) => e.id)).toEqual([])
})

test('3 ou 4 points clés, 3 erreurs au plus, des phrases entières', () => {
  for (const s of SHEETS) {
    expect(s.cues.length, s.id).toBeGreaterThanOrEqual(3)
    expect(s.cues.length, s.id).toBeLessThanOrEqual(4)
    expect(s.mistakes.length, s.id).toBeLessThanOrEqual(3)
    for (const t of [...s.cues, ...s.mistakes.map((m) => m.fix), s.safety ?? 'A.', s.tip ?? 'A.']) expect(t, s.id).toMatch(/^[A-ZÀÉÊÇ«0-9].*\.$/)
    for (const m of s.mistakes) expect(m.what, s.id).toMatch(/^[A-ZÀÉÊÇ].*[^.: ]$/)
  }
})

test('espaces insécables devant : ; ? ! et entre un nombre et son unité', () => {
  const all = [...texts, ...Object.values(STUDIES).flatMap((s) => [s.text, s.source])]
  expect(all.filter((t) => / [:;?!»]|« |\d (cm|%|secondes?|mètres|minutes|semaines|répétitions|séries)/.test(t))).toEqual([])
})

test('chaque étude est citée par une fiche, et chaque fiche cite une étude connue', () => {
  const used = new Set(SHEETS.flatMap((s) => (s.study ? [s.study] : [])))
  expect([...used].sort()).toEqual(Object.keys(STUDIES).sort())
})

test('les étapes ne demandent plus ce que les fiches déconseillent', () => {
  expect(steps('behind-the-neck-lat-pulldown')).not.toMatch(/base de la nuque|avance légèrement le menton/)
  for (const id of ['upright-row', 'cable-upright-row', 'dumbbell-upright-row', 'ez-bar-upright-row', 'kettlebell-sumo-high-pull']) expect(steps(id), id).not.toMatch(/menton/)
  for (const id of ['dips', 'assisted-dips', 'weighted-dips']) expect(steps(id), id).not.toMatch(/passent sous les coudes/)
  expect(steps('medicine-ball-slam')).not.toMatch(/rebond/)
  expect(steps('banded-good-morning')).toMatch(/pas sur la nuque/)
})

test.each([
  ['banded-push-up', /sur les omoplates/], ['behind-the-neck-press', /hauteur des oreilles/], ['behind-the-neck-pull-ups', /hauteur des oreilles/],
  ['calf-raise-hold', /poids sur l'avant des pieds/], ['dumbbell-face-pull', /^Penche-toi dos plat/], ['dumbbell-side-bend', /recommence du même côté/],
  ['good-morning', /sans dépasser l'horizontale/], ['smith-machine-good-morning', /avant que le dos s'arrondisse/], ['handstand-push-ups', /contre un mur/],
  ['kettlebell-single-leg-deadlift', /tant que le dos reste plat/], ['lying-leg-raise', /sous les fessiers/], ['machine-back-extension', /buste soit droit/],
  ['step-ups', /d'abord l'autre pied/], ['straight-bar-dips', /à peu près parallèle/], ['lying-leg-raise', /jusqu'où le bas du dos reste collé/],
  ['dead-hang', /un peu de tension dans les épaules/], ['close-grip-incline-bench', /mains à largeur d'épaules\./], ['banded-romanian-deadlift', /élastique long/],
  ['seated-dip-machine', /coudes soient pliés à environ 90 degrés quand/], ['plate-loaded-seated-dip-machine', /coudes soient pliés à environ 90 degrés quand/],
])('étape corrigée : %s', (id, expected) => expect(steps(id)).toMatch(expected))

test.each([
  ['barbell-box-squat', /ne glisse pas/], ['barbell-bulgarian-split-squat', /barres de sécurité/], ['band-assisted-pull-ups', /élastique/], ['incline-bench-press', /barres de sécurité/],
  ['close-grip-bench-press', /barres de sécurité/], ['zercher-squat', /barres de sécurité/], ['squat', /sécurité/], ['medicine-ball-slam', /ne rebondit pas/],
])('ligne de sécurité : %s', (id, expected) => expect(adviceFor(id)?.safety).toMatch(expected))

test('squats, fentes, presse et montées sur banc : on pousse avec tout le pied', () => {
  const whole = ['squat', 'box-squat', 'front-squat', 'goblet', 'squat-libre', 'squat-tenu', 'squat-large', 'bulgare', 'fentes', 'fentes-arriere', 'presse', 'hack', 'step-up', 'pistol', 'overhead-squat']
  const ids = SHEETS.filter((s) => whole.includes(s.id)).flatMap((s) => s.exercises)
  expect(ids.length).toBeGreaterThan(60)
  expect(ids.filter((id) => /pouss\w* dans (les|le|ce) talons?/i.test(steps(id)))).toEqual([])
  expect(steps('squat')).toContain('Pousse avec tout le pied pour te relever.')
})

test('développé épaules à la machine : c’est un siège trop bas qui raccourcit le trajet', () => {
  expect(adviceFor('machine-shoulder-press')?.mistakes[0].what).toMatch(/^Siège trop bas/)
})
