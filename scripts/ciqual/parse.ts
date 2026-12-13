import { XMLParser } from 'fast-xml-parser'
import type { CiqualExtras, CiqualFile, CiqualRow } from '../../src/foods/types'

export const CIQUAL_CONSTITUENTS = {
  kcal: 'Energie, Règlement UE N° 1169/2011 (kcal/100 g)',
  protein: 'Protéines, N x facteur de Jones (g/100 g)',
  carbs: 'Glucides (g/100 g)',
  fat: 'Lipides (g/100 g)',
  fiber: 'Fibres alimentaires (g/100 g)',
  sugars: 'Sucres (g/100 g)',
  salt: 'Sel chlorure de sodium (g/100 g)',
  calcium: 'Calcium (mg/100 g)',
  iron: 'Fer (mg/100 g)',
  magnesium: 'Magnésium (mg/100 g)',
  potassium: 'Potassium (mg/100 g)',
  zinc: 'Zinc (mg/100 g)',
  vitD: 'Vitamine D (µg/100 g)',
  vitC: 'Vitamine C (mg/100 g)',
  vitB12: 'Vitamine B12 (µg/100 g)',
} as const

/** Ordre des 11 colonnes après les lipides (voir CiqualRow). */
const EXTRA_COLUMNS = ['fiber', 'sugars', 'salt', 'calcium', 'iron', 'magnesium', 'potassium', 'zinc', 'vitD', 'vitC', 'vitB12'] as const

type Key = keyof typeof CIQUAL_CONSTITUENTS

/** « 12,5 » → 12.5 ; « traces » et « < x » → 0 ; « - » ou vide → null. */
export function parseTeneur(raw: string | undefined): number | null {
  if (raw === undefined) return null
  const s = String(raw).trim()
  if (s === '' || s === '-') return null
  if (/^traces$/i.test(s) || s.startsWith('<')) return 0
  const n = Number(s.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const parser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
  trimValues: true,
  isArray: (name) => ['ALIM', 'CONST', 'COMPO'].includes(name),
})

function rows(xml: string, tag: 'ALIM' | 'CONST' | 'COMPO'): Record<string, string>[] {
  const doc = parser.parse(xml) as { TABLE?: Record<string, Record<string, string>[]> }
  return doc.TABLE?.[tag] ?? []
}

export function buildCiqualFile(xml: { alim: string; const: string; compo: string }, version: string): CiqualFile {
  const codeByName = new Map(rows(xml.const, 'CONST').map((c) => [String(c.const_nom_fr).trim(), String(c.const_code).trim()]))
  const keyByCode = new Map<string, Key>()
  for (const [key, name] of Object.entries(CIQUAL_CONSTITUENTS) as [Key, string][]) {
    const code = codeByName.get(name)
    if (!code) throw new Error(`Constituant CIQUAL introuvable : « ${name} »`)
    keyByCode.set(code, key)
  }

  const values = new Map<string, Partial<Record<Key, number | null>>>()
  for (const c of rows(xml.compo, 'COMPO')) {
    const key = keyByCode.get(String(c.const_code).trim())
    if (!key) continue
    const alim = String(c.alim_code).trim()
    const v = values.get(alim) ?? {}
    v[key] = parseTeneur(c.teneur)
    values.set(alim, v)
  }

  const foods: CiqualRow[] = []
  for (const a of rows(xml.alim, 'ALIM')) {
    const code = String(a.alim_code).trim()
    const v = values.get(code) ?? {}
    const kcal = v.kcal ?? null
    if (kcal === null) continue
    foods.push([
      Number(code),
      String(a.alim_nom_fr).trim(),
      kcal,
      v.protein ?? null,
      v.carbs ?? null,
      v.fat ?? null,
      ...(EXTRA_COLUMNS.map((k) => v[k] ?? null) as CiqualExtras),
    ])
  }
  foods.sort((x, y) => x[1].localeCompare(y[1], 'fr'))
  return { version, foods }
}

/** Choisit le fichier XML d'un type (« alim_2020_07_07.xml » ou « alim.xml »), sans confondre avec « alim_grp_… ». */
export function pickFile(names: string[], kind: 'alim' | 'const' | 'compo'): string | undefined {
  const re = new RegExp(`^${kind}(_\\d[\\w-]*)?\\.xml$`, 'i')
  return names.find((n) => re.test(n))
}
