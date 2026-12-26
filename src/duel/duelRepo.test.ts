import { db } from '../db/db'
import { resetDb } from '../test/resetDb'
import { addPushUps, deletePause, endPause, readDuel, setRival, setVideo, startPause, undoPushUps } from './duelRepo'

beforeEach(resetDb)

const day = (date: string) => db.duelDays.get(date)
const pauses = async () => (await readDuel()).pauses

test('base vide : ni prénom, ni pause, ni jour', async () => {
  expect(await readDuel()).toEqual({ rival: undefined, pauses: [], days: [] })
})

describe('les pompes', () => {
  test('chaque série s’ajoute, sans dépasser le nombre du jour', async () => {
    await addPushUps('2027-02-14', 20)
    await addPushUps('2027-02-14', 20)
    await addPushUps('2027-02-14', 20)
    expect((await day('2027-02-14'))?.sets).toEqual([20, 20, 5])
    await addPushUps('2027-02-14', 5)
    expect((await day('2027-02-14'))?.sets).toEqual([20, 20, 5])
  })

  test('« Tout est fait » (sans nombre) note ce qui reste', async () => {
    await addPushUps('2027-02-14', 20)
    await addPushUps('2027-02-14')
    expect((await day('2027-02-14'))?.sets).toEqual([20, 25])
  })

  test('deux touchers à la fois comptent tous les deux', async () => {
    await Promise.all([addPushUps('2027-02-14', 10), addPushUps('2027-02-14', 10)])
    expect((await day('2027-02-14'))?.sets).toEqual([10, 10])
  })

  test('annuler retire la dernière série et garde les vidéos cochées', async () => {
    await addPushUps('2027-02-14', 20)
    await addPushUps('2027-02-14', 5)
    await setVideo('2027-02-14', 'videoReceived', true)
    await undoPushUps('2027-02-14')
    expect(await day('2027-02-14')).toEqual({ date: '2027-02-14', sets: [20], videoReceived: true })
    await undoPushUps('2027-02-14')
    await undoPushUps('2027-02-14')
    expect((await day('2027-02-14'))?.sets).toEqual([])
    await undoPushUps('2027-02-13')
    expect(await day('2027-02-13')).toBeUndefined()
  })

  test('rien ne se note avant le départ, pendant une pause ni après la fin', async () => {
    await startPause('2027-02-14')
    await Promise.all(['2026-12-31', '2027-02-15', '2028-01-01'].map((d) => addPushUps(d, 5)))
    await Promise.all(['2026-12-31', '2027-02-15', '2028-01-01'].map((d) => setVideo(d, 'videoSent', true)))
    expect(await db.duelDays.count()).toBe(0)
  })
})

test('les vidéos se cochent et se décochent chacune de leur côté', async () => {
  await setVideo('2027-01-01', 'videoSent', true)
  await setVideo('2027-01-01', 'videoReceived', true)
  await setVideo('2027-01-01', 'videoSent', false)
  expect(await day('2027-01-01')).toEqual({ date: '2027-01-01', sets: [], videoSent: false, videoReceived: true })
})

test('le prénom : espaces retirés, corrigé, puis effacé, sans toucher aux pauses', async () => {
  await startPause('2027-02-14')
  await setRival('  Sam  ')
  expect(await readDuel()).toMatchObject({ rival: 'Sam', pauses: [{ from: '2027-02-14' }] })
  await setRival('Camille')
  expect((await readDuel()).rival).toBe('Camille')
  await setRival('   ')
  expect(await readDuel()).toMatchObject({ rival: undefined, pauses: [{ from: '2027-02-14' }] })
})

describe('les pauses', () => {
  test('commencer puis reprendre', async () => {
    await startPause('2027-02-14')
    expect(await pauses()).toEqual([{ from: '2027-02-14' }])
    await endPause('2027-02-20')
    expect(await pauses()).toEqual([{ from: '2027-02-14', to: '2027-02-20' }])
  })

  test('reprendre le jour même : pas de pause du tout', async () => {
    await startPause('2027-02-14')
    await endPause('2027-02-14')
    expect(await pauses()).toEqual([])
  })

  test('jamais deux pauses en cours, ni une pause à cheval sur une autre, ni hors du défi', async () => {
    await startPause('2026-12-31')
    await startPause('2028-01-01')
    expect(await pauses()).toEqual([])
    await startPause('2027-02-14')
    await startPause('2027-02-15')
    await endPause('2027-02-20')
    await startPause('2027-02-19')
    await startPause('2027-02-13')
    expect(await pauses()).toEqual([{ from: '2027-02-14', to: '2027-02-20' }])
    await startPause('2027-02-20')
    expect(await pauses()).toHaveLength(2)
  })

  test('reprendre sans pause en cours, ou avant son premier jour : rien ne change', async () => {
    await endPause('2027-02-20')
    expect(await pauses()).toEqual([])
    await startPause('2027-02-14')
    await endPause('2027-02-10')
    expect(await pauses()).toEqual([{ from: '2027-02-14' }])
  })

  test('supprimer une pause rend les pompes notées ces jours-là', async () => {
    await addPushUps('2027-02-14', 20)
    await startPause('2027-02-14')
    await endPause('2027-02-20')
    await deletePause('2027-02-14')
    expect(await pauses()).toEqual([])
    expect((await day('2027-02-14'))?.sets).toEqual([20])
  })
})
