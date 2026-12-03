import { useState } from 'react'
import { INSTALL_HINT_TEXT, shouldShowInstallHint } from './installHint'

const KEY = 'installHintDismissed'

function readDismissed(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function InstallHint() {
  const [dismissed, setDismissed] = useState(readDismissed)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone
  if (!shouldShowInstallHint(navigator.userAgent, standalone, dismissed)) return null
  const dismiss = () => {
    try {
      localStorage.setItem(KEY, '1')
    } catch {
      /* stockage indisponible : on masque pour cette session seulement */
    }
    setDismissed(true)
  }
  return (
    <div className="banner" role="note">
      <p style={{ margin: '0 0 8px' }}>{INSTALL_HINT_TEXT}</p>
      <button onClick={dismiss}>Compris</button>
    </div>
  )
}
