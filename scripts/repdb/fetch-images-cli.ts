// npm run exos:fetch — télécharge les images des exercices avant `vite dev` et `vite build` (voir fetch-images.ts).
import { EXOS_DIR, fetchImages } from './fetch-images'
import lock from './images.lock.json' with { type: 'json' }

const { downloaded, removed } = await fetchImages(lock, EXOS_DIR)
console.log(`Images des exercices : ${downloaded} téléchargée(s), ${removed} retirée(s), ${Object.keys(lock.files).length} au total.`)
