// Message à montrer une seule fois sur l'écran suivant (ex. « séance supprimée »).
let message: string | undefined

export function setFlash(text: string): void {
  message = text
}

export function takeFlash(): string | undefined {
  const text = message
  message = undefined
  return text
}
