// npm run exos:fetch — télécharge les images des exercices avant `vite dev` et `vite build` (voir fetch-images.ts).
import { EXOS_DIR, fetchImages } from './fetch-images'
import lock from './images.lock.json' with { type: 'json' }

const n = await fetchImages(lock, EXOS_DIR)
console.log(`Images des exercices : ${n} téléchargée(s), ${Object.keys(lock.files).length} au total.`)
