import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import { useState, type ChangeEvent } from 'react'
import { BackupError, backupFileName, exportAll, importReplaceAll, isBackupOverdue, markBackupDone, parseBackup } from './backup'
import { shareOrDownload } from './share'
import { useBackupMeta } from './useBackupOverdue'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export function BackupPage() {
  const meta = useBackupMeta()
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onExport = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const now = new Date()
      const backup = await exportAll(now)
      const file = new File([JSON.stringify(backup)], backupFileName(now), { type: 'application/json' })
      const result = await shareOrDownload(file)
      if (result !== 'cancelled') {
        await markBackupDone(now)
        setMessage('Sauvegarde créée.')
      }
    } catch {
      setMessage("La sauvegarde n'a pas pu être créée. Réessaie.")
    } finally {
      setBusy(false)
    }
  }

  const onRestore = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setMessage(null)
    try {
      const backup = parseBackup(await file.text())
      if (!window.confirm('Ceci remplacera toutes tes données actuelles. Continuer ?')) return
      await importReplaceAll(backup)
      setMessage('Données restaurées.')
    } catch (err) {
      setMessage(err instanceof BackupError ? err.message : "La restauration a échoué. Tes données actuelles n'ont pas été modifiées.")
    }
  }

  return (
    <main className="page">
      <BackLink to={ROUTES.settings} />
      <h1>Sauvegarde</h1>
      {meta && isBackupOverdue(meta, new Date()) && (
        <p className="banner">Pense à sauvegarder tes données : ta dernière sauvegarde date de plus de 7 jours.</p>
      )}
      <p className="muted">
        Tes données restent uniquement sur ce téléphone. Sauvegarde-les régulièrement (dans Fichiers, par AirDrop ou par e-mail) pour ne
        rien perdre si tu changes de téléphone.
      </p>
      <p>{meta?.lastBackupAt ? `Dernière sauvegarde : ${formatDate(meta.lastBackupAt)}` : "Aucune sauvegarde pour l'instant"}</p>
      <button className="primary" onClick={onExport} disabled={busy}>
        Exporter mes données
      </button>
      {/* Le sélecteur natif (« Choisir un fichier ») reste dans la page pour VoiceOver, mais c'est l'étiquette, au style d'un bouton, qu'on touche. */}
      <input id="restore-input" className="sr-only" type="file" accept="application/json,.json" onChange={onRestore} />
      <label htmlFor="restore-input" className="file-button">
        Restaurer une sauvegarde
      </label>
      {message && (
        <p role="status" className="card">
          {message}
        </p>
      )}
    </main>
  )
}
