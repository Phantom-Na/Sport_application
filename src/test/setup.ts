import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'

afterEach(() => cleanup())

// jsdom ne sait pas ouvrir un <dialog> ; le vrai (retour du focus, Échap, fond inerte) est vérifié dans e2e/natation.spec.ts.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}

// jsdom ne fait pas défiler la page : sans ce bouchon, chaque window.scrollTo affiche « Not implemented ».
if (typeof window !== 'undefined') window.scrollTo = () => {}
