// Lecteur de codes-barres : barcode-detector (API standard BarcodeDetector) sur zxing-wasm.
// Le fichier .wasm est servi par l'appli (copié dans la construction, mis en cache hors ligne), jamais par jsDelivr.
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

export interface CodeDetector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string; format: string }[]>
}

let ready: Promise<unknown> | null = null

export async function createDetector(): Promise<CodeDetector> {
  ready ??= prepareZXingModule({
    overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) },
    fireImmediately: true,
  })
  try {
    await ready
  } catch (e) {
    ready = null // nouvel essai à la prochaine ouverture du scanner
    throw e
  }
  return new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
}
