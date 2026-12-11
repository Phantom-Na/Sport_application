import { writeFileSync } from 'node:fs'

// Codes EAN-13 : jeux A (L), B (G) et C (R) de la norme GS1, et parité des 6 premiers chiffres selon le premier.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const R = L.map((c) => [...c].map((b) => (b === '0' ? '1' : '0')).join(''))
const G = R.map((c) => [...c].reverse().join(''))
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

/** Les 95 modules (« 1 » = barre noire) d'un EAN-13 dont le chiffre de contrôle est déjà juste. */
export function ean13Modules(code: string): string {
  const d = [...code].map(Number)
  const parity = PARITY[d[0]]
  let s = '101'
  for (let i = 1; i <= 6; i++) s += (parity[i - 1] === 'L' ? L : G)[d[i]]
  s += '01010'
  for (let i = 7; i <= 12; i++) s += R[d[i]]
  return s + '101'
}

/**
 * Vidéo Y4M (640 × 480, 4:2:0) pour la fausse caméra de Chromium : le code en noir sur blanc, centré,
 * 3 px par module, larges zones de silence. Quelques images identiques, que Chromium repasse en boucle.
 */
export function writeBarcodeY4m(path: string, code: string): void {
  const W = 640
  const H = 480
  const M = 3
  const modules = ean13Modules(code)
  const y = Buffer.alloc(W * H, 235)
  const x0 = Math.floor((W - modules.length * M) / 2)
  for (let row = 140; row < 340; row++)
    for (let m = 0; m < modules.length; m++) if (modules[m] === '1') y.fill(16, row * W + x0 + m * M, row * W + x0 + (m + 1) * M)
  const uv = Buffer.alloc((W / 2) * (H / 2) * 2, 128)
  const parts = [Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`)]
  for (let f = 0; f < 5; f++) parts.push(Buffer.from('FRAME\n'), y, uv)
  writeFileSync(path, Buffer.concat(parts))
}
