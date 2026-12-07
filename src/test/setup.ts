import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'

afterEach(() => cleanup())

// jsdom ne fait pas défiler la page : sans ce bouchon, chaque window.scrollTo affiche « Not implemented ».
if (typeof window !== 'undefined') window.scrollTo = () => {}
