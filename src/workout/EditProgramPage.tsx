import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { BackLink, PageHeader } from '../app/nav'
import { ROUTES, navigate } from '../app/router'
import { useInFlight } from '../lib/useInFlight'
import { takeFlash } from './flash'
import { sessionSummary } from './format'
import { createSession, deleteSession, listSessions, moveSession } from './programRepo'

/** Modifier le programme : les séances du cycle, dans l'ordre. */
export function EditProgramPage() {
  const sessions = useLiveQuery(listSessions, [])
  const [notice] = useState(takeFlash)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const showForm = adding || sessions?.length === 0
  const [busy, run] = useInFlight()

  function create(e: FormEvent) {
    e.preventDefault()
    run(async () => {
      const id = await createSession(name)
      navigate(`${ROUTES.myProgrammeEdit}?seance=${id}`)
    })
  }

  return (
    <main className="page" aria-busy={sessions ? undefined : true}>
      <BackLink to={ROUTES.myProgramme} />
      <PageHeader title="Modifier le programme" from={ROUTES.myProgrammeEdit} />
      {notice && <p className="banner" role="status">{notice}</p>}
      {sessions && sessions.length > 0 && (
        <>
          <p className="muted small">Tes séances s'enchaînent dans cet ordre, puis le cycle recommence.</p>
          <ul className="card edit-list">
            {sessions.map((s, i) => (
              <li key={s.id}>
                <a className="edit-link" href={`#${ROUTES.myProgrammeEdit}?seance=${s.id}`}>
                  <strong>{s.name}</strong>
                  <span className="muted small">{s.exercises.length > 0 ? sessionSummary(s) : 'Aucun exercice'}</span>
                </a>
                <span className="row-actions">
                  <button type="button" className="square" aria-label={`Monter ${s.name}`} disabled={i === 0} onClick={() => moveSession(s.id, -1)}>↑</button>
                  <button type="button" className="square" aria-label={`Descendre ${s.name}`} disabled={i === sessions.length - 1} onClick={() => moveSession(s.id, 1)}>↓</button>
                  <button
                    type="button"
                    className="square danger"
                    aria-label={`Supprimer ${s.name}`}
                    onClick={() => {
                      if (window.confirm(`Supprimer « ${s.name} » ? Tes séances déjà faites ne changent pas.`)) deleteSession(s.id)
                    }}
                  >
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {sessions &&
        (showForm ? (
          <form className="card" onSubmit={create}>
            <label htmlFor="new-session">Nom de la nouvelle séance</label>
            <input id="new-session" value={name} placeholder="Ex. Pecs / Triceps" autoFocus={adding} onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="primary wide" disabled={busy}>Créer</button>
          </form>
        ) : (
          <button type="button" className="ghost-button wide" onClick={() => setAdding(true)}>+ Nouvelle séance</button>
        ))}
    </main>
  )
}
