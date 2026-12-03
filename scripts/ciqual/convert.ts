/**
 * Convertit les fichiers XML de la table CIQUAL (Anses) en public/ciqual-foods.json.
 * Usage : npm run ciqual:convert -- <dossier-source> <version>
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { buildCiqualFile } from './parse'

function decode(buf: Buffer): string {
  const head = buf.subarray(0, 200).toString('latin1')
  const encoding = /encoding=["']([^"']+)["']/i.exec(head)?.[1] ?? 'utf-8'
  return new TextDecoder(encoding).decode(buf)
}

function readOne(dir: string, prefix: string): string {
  const name = readdirSync(dir).find((f) => f.toLowerCase().startsWith(prefix) && f.toLowerCase().endsWith('.xml'))
  if (!name) throw new Error(`Fichier ${prefix}*.xml introuvable dans ${dir}`)
  return decode(readFileSync(join(dir, name)))
}

const [dir, version] = process.argv.slice(2)
if (!dir || !version) {
  console.error('Usage : npm run ciqual:convert -- <dossier-source> <version>')
  process.exit(1)
}
const src = resolve(dir)
const file = buildCiqualFile({ alim: readOne(src, 'alim_'), const: readOne(src, 'const_'), compo: readOne(src, 'compo_') }, version)
const out = resolve('public/ciqual-foods.json')
writeFileSync(out, JSON.stringify(file))
console.log(`${file.foods.length} aliments écrits dans ${out}`)
