import { expect, type Page } from '@playwright/test'

type Table = 'workouts' | 'runs' | 'rides' | 'swims' | 'football' | 'duel' | 'duelDays' | 'plans'

/** Ouvre l'appli le jeudi 10 décembre 2026 à 19 h (ou à `now`), avec ces sorties et ces objectifs de la semaine. */
export async function open(page: Page, width: number, tables: Partial<Record<Table, object[]>>, hash = '', now = '2026-12-10T19:00:00+01:00') {
  await page.setViewportSize({ width, height: width === 320 ? 640 : 844 })
  await page.clock.setFixedTime(new Date(now))
  await page.goto('./')
  await expect(page.getByRole('navigation').first()).toBeVisible()
  await page.evaluate(async (tables) => {
    const db: IDBDatabase = await new Promise((ok) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
    })
    await new Promise<void>((ok) => {
      const tx = db.transaction([...Object.keys(tables), 'programSettings'], 'readwrite')
      for (const [name, rows] of Object.entries(tables)) for (const row of rows) tx.objectStore(name).put(row)
      tx.objectStore('programSettings').put({ key: 'weeklyRunKm', value: 15 })
      tx.objectStore('programSettings').put({ key: 'weeklyRideKm', value: 80 })
      tx.objectStore('programSettings').put({ key: 'weeklySwimKm', value: 4 })
      tx.oncomplete = () => ok()
    })
    db.close()
  }, tables)
  await page.goto(`./${hash}`)
  await page.reload()
}

export const count = (page: Page, table: Table) =>
  page.evaluate(async (table) => {
    const db: IDBDatabase = await new Promise((ok) => {
      const r = indexedDB.open('sport')
      r.onsuccess = () => ok(r.result)
    })
    const n = await new Promise<number>((ok) => {
      const r = db.transaction(table).objectStore(table).count()
      r.onsuccess = () => ok(r.result)
    })
    db.close()
    return n
  }, table)

/** Ce qui sort de l'écran, les textes coupés, et les boutons, liens et cases de moins de 44 px sous le doigt. */
export const defects = (page: Page) =>
  page.evaluate(() => {
    const shown = (e: Element) => e.getBoundingClientRect().width > 1 && !e.closest('.sr-only')
    const name = (e: Element) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)
    // Le bord du contenu, pas celui de l'écran : une case qui mange la marge est déjà un défaut.
    const main = document.querySelector('main')!
    const edge = main.getBoundingClientRect().right - parseFloat(getComputedStyle(main).paddingRight)
    const all = [...document.querySelectorAll('main *')].filter((e) => shown(e) && !(e instanceof SVGElement) && !e.matches('[role="dialog"]'))
    const out = all.filter((e) => e.getBoundingClientRect().right > edge + 0.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'))
    // Le titre d'une tuile s'étire sur tout l'en-tête, une case sur toute sa ligne : c'est cela qu'on touche.
    const touched = (e: Element) => (e.matches('.tile-toggle') ? (e.closest('.tile-top') ?? e.closest('.tile-head'))! : (e.matches('[type="checkbox"]') && e.closest('label')) || e)
    const small = [...document.querySelectorAll('main button, main a, main input, nav a')].filter((e) => shown(e) && touched(e).getBoundingClientRect().height < 43.5)
    return { scroll: Math.max(0, document.documentElement.scrollWidth - innerWidth), out: out.map((e) => `${e.className || e.tagName} : ${name(e)}`), small: small.map(name) }
  })

/** Depuis le Journal : « + Noter un sport », puis ce sport. */
export async function note(page: Page, sport: string) {
  await page.getByRole('button', { name: '+ Noter un sport' }).click()
  await page.getByRole('dialog', { name: 'Quel sport ?' }).getByRole('link', { name: sport }).click()
}

export const NONE = { scroll: 0, out: [], small: [] }
