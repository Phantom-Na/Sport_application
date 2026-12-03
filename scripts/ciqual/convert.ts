/**
 * Convertit les fichiers XML de la table CIQUAL (Anses) en public/ciqual-foods.json.
 * Usage : npm run ciqual:convert -- <dossier-source> <version>
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { buildCiqualFile, pickFile } from './parse'

function decode(buf: Buffer): string {
  const head = buf.subarray(0, 200).toString('latin1')
  const encoding = /encoding=["']([^"']+)["']/i.exec(head)?.[1] ?? 'utf-8'
  return new TextDecoder(encoding).decode(buf)
}

function readOne(dir: string, kind: 'alim' | 'const' | 'compo'): string {
  const name = pickFile(readdirSync(dir), kind)
  if (!name) throw new Error(`Fichier ${kind}_*.xml introuvable dans ${dir}`)
  return decode(readFileSync(join(dir, name)))
}

const [dir, version] = process.argv.slice(2)
if (!dir || !version) {
  console.error('Usage : npm run ciqual:convert -- <dossier-source> <version>')
  process.exit(1)
}
const src = resolve(dir)
const file = buildCiqualFile({ alim: readOne(src, 'alim'), const: readOne(src, 'const'), compo: readOne(src, 'compo') }, version)
const out = resolve('public/ciqual-foods.json')
writeFileSync(out, JSON.stringify(file))
console.log(`${file.foods.length} aliments écrits dans ${out}`)
