import type { PhotoPose, ProgressPhoto } from '../db/types'
import { compareDefaults, fitWithin, fmtDay, nearestWeighIn, photoDays, photosSizeText, POSES, weightGapText } from './photos'

const p = (id: string, date: string, pose: PhotoPose): ProgressPhoto => ({ id, date, pose, thumb: '', bytes: 1 })

test('trois poses, dans l’ordre', () => expect(POSES.map((x) => [x.key, x.label, x.of])).toEqual([['face', 'Face', 'de face'], ['profil', 'Profil', 'de profil'], ['dos', 'Dos', 'de dos']]))

test.each([
  [4032, 3024, 1080, 1080, 810],
  [3024, 4032, 1080, 810, 1080],
  [6000, 1000, 1080, 1080, 180],
  [800, 600, 1080, 800, 600],
  [4032, 3024, 240, 240, 180],
  [1080, 1080, 1080, 1080, 1080],
])('fitWithin(%d, %d, %d) → %d × %d', (w, h, m, ew, eh) => expect(fitWithin(w, h, m)).toEqual({ width: ew, height: eh }))

test('photoDays : une ligne par date, la plus récente d’abord, rangées par pose', () => {
  const days = photoDays([p('1', '2026-10-01', 'dos'), p('2', '2026-12-01', 'face'), p('3', '2026-10-01', 'face')])
  expect(days.map((d) => [d.date, Object.keys(d.byPose).sort()])).toEqual([
    ['2026-12-01', ['face']],
    ['2026-10-01', ['dos', 'face']],
  ])
  expect(days[1].byPose.face?.id).toBe('3')
})

test('compareDefaults : plus ancienne, plus récente, première pose présente aux deux', () => {
  expect(compareDefaults([p('1', '2026-10-01', 'dos'), p('2', '2026-10-01', 'profil'), p('3', '2026-12-01', 'profil'), p('4', '2026-11-01', 'face')])).toEqual({
    before: '2026-10-01',
    after: '2026-12-01',
    pose: 'profil',
  })
  expect(compareDefaults([p('1', '2026-10-01', 'face'), p('2', '2026-10-01', 'dos')])).toBeUndefined()
})

test('compareDefaults : aucune pose commune → la première pose de la date « avant »', () =>
  expect(compareDefaults([p('1', '2026-10-01', 'dos'), p('2', '2026-12-01', 'face')])).toEqual({ before: '2026-10-01', after: '2026-12-01', pose: 'dos' }))

test('nearestWeighIn : la plus proche à 3 jours au plus', () => {
  const w = [
    { id: 'a', date: '2026-12-01', kg: 70 },
    { id: 'b', date: '2026-12-05', kg: 71 },
  ]
  expect(nearestWeighIn('2026-12-04', w)?.kg).toBe(71)
  expect(nearestWeighIn('2026-12-02', w)?.kg).toBe(70)
  expect(nearestWeighIn('2026-12-09', w)).toBeUndefined()
  expect(nearestWeighIn('2026-12-08', w)?.kg).toBe(71)
  expect(nearestWeighIn('2026-12-04', [])).toBeUndefined()
})

test.each([
  ['2026-09-01', 70, '2026-11-24', 72.4, '+2,4 kg en 12 semaines'],
  ['2026-12-01', 72, '2026-12-06', 71.5, '−0,5 kg en 5 jours'],
  ['2026-12-01', 72, '2026-12-08', 72, '= en 1 semaine'],
  ['2026-12-01', 72, '2026-12-02', 72.25, '+0,25 kg en 1 jour'],
] as const)('weightGapText %s → %s', (da, ka, db, kb, t) =>
  expect(weightGapText({ id: 'a', date: da, kg: ka }, { id: 'b', date: db, kg: kb })).toBe(t))

test.each([
  [0, 'moins d’1 Mo'],
  [600_000, 'moins d’1 Mo'],
  [12_400_000, 'environ 12 Mo'],
  [1_500_000, 'environ 2 Mo'],
])('photosSizeText(%d)', (b, t) => expect(photosSizeText(b)).toBe(t))

test('fmtDay : jour, mois court, année', () => expect(fmtDay('2026-12-12')).toBe('12 déc. 2026'))
