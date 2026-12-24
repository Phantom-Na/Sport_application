import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import { useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { photosBytes } from '../body/bodyRepo'
import { photosSizeText } from '../body/photos'
import { BackupError, backupFileName, exportAll, importReplaceAll, isBackupOverdue, markBackupDone, parseBackup } from './backup'
import { downloadFile, shareFile } from './share'
import { useBackupMeta } from './useBackupOverdue'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export function BackupPage() {
  const meta = useBackupMeta()
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Fichier déjà préparé quand iOS a refusé la feuille de partage : un nouveau toucher la rouvre sans tout relire.
  const [ready, setReady] = useState<{ file: File; at: Date }>()
  const bytes = useLiveQuery(photosBytes)

  const done = async (at: Date) => {
    setReady(undefined)
    await markBackupDone(at)
    setMessage('Sauvegarde créée.')
  }

  const onExport = async () => {
    setBusy(true)
    setMessage(null)
    setReady(undefined)
    try {
      const now = new Date()
      const backup = await exportAll(now)
      const file = new File([JSON.stringify(backup)], backupFileName(now), { type: 'application/json' })
      const result = await shareFile(file)
      if (result === 'shared') await done(now)
      else if (result === 'refused') setReady({ file, at: now })
      else if (result === 'unsupported') {
        downloadFile(file)
        await done(now)
      }
    } catch {
      setMessage("La sauvegarde n'a pas pu être créée. Réessaie.")
    } finally {
      setBusy(false)
    }
  }

  // Le partage part dès le toucher, avant tout autre travail, pour qu'iOS l'accepte.
  const onShareReady = async () => {
    if (!ready || busy) return
    setBusy(true)
    try {
      const result = await shareFile(ready.file)
      if (result === 'shared') await done(ready.at)
      else if (result !== 'cancelled') {
        // Refusé une seconde fois ou partage impossible : téléchargement classique.
        downloadFile(ready.file)
        await done(ready.at)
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
        <p className="banner">Pense à sauvegarder tes données&nbsp;: ta dernière sauvegarde date de plus de 7 jours.</p>
      )}
      <p className="muted">
        Tes données restent uniquement sur ce téléphone. Sauvegarde-les régulièrement (dans Fichiers, par AirDrop ou par e-mail) pour ne
        rien perdre si tu changes de téléphone.
      </p>
      <p>{meta?.lastBackupAt ? `Dernière sauvegarde : ${formatDate(meta.lastBackupAt)}` : "Aucune sauvegarde pour l'instant"}</p>
      {!!bytes && <p className="muted">Tes photos sont dans la sauvegarde ({photosSizeText(bytes)}).</p>}
      <button className="primary" onClick={onExport} disabled={busy}>
        Exporter mes données
      </button>
      {ready && (
        <div className="card backup-ready">
          <p role="status">Ta sauvegarde est prête.</p>
          <button className="primary" onClick={onShareReady} disabled={busy}>
            Partager la sauvegarde
          </button>
        </div>
      )}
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
