import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import '@fontsource/figtree/latin-400.css'
import '@fontsource/figtree/latin-500.css'
import '@fontsource/figtree/latin-600.css'
import '@fontsource/figtree/latin-700.css'
import '@fontsource/lexend/latin-700.css'
import './app/styles.css'
import { ensureFirstUse, requestPersistentStorage } from './db/db'
import { ignoreStrayDoubleTaps } from './lib/doubleTap'

ignoreStrayDoubleTaps(document)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

void requestPersistentStorage()
void ensureFirstUse(new Date()).catch(() => {})
