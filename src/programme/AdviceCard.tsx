import { STUDIES, type AdviceSheet } from './advice'

function Mark({ ok }: { ok: boolean }) {
  return (
    <svg className={ok ? 'advice-ok' : 'advice-no'} viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
      <circle cx="10" cy="10" r="10" />
      <path d={ok ? 'M5.8 10.4l2.8 2.8 5.6-6' : 'M6.8 6.8l6.4 6.4M13.2 6.8l-6.4 6.4'} />
    </svg>
  )
}

/** Conseils d'un mouvement : points clés, erreurs à éviter, puis sécurité, astuce et recherche s'il y en a. `role="list"` : Safari oublie sinon qu'une liste sans puces en est une. */
export function AdviceCard({ sheet }: { sheet: AdviceSheet }) {
  const study = sheet.study ? STUDIES[sheet.study] : undefined
  return (
    <section className="card">
      <h2 className="section-title">Conseils</h2>
      <ul className="advice-list" role="list" aria-label="Conseils">
        {sheet.cues.map((c) => (
          <li key={c}>
            <Mark ok />
            <span>{c}</span>
          </li>
        ))}
      </ul>
      {sheet.mistakes.length > 0 && (
        <>
          <h3 className="tips-title">Erreurs à éviter</h3>
          <ul className="advice-list" role="list" aria-label="Erreurs à éviter">
            {sheet.mistakes.map((m) => (
              <li key={m.what}>
                <Mark ok={false} />
                <span>
                  <b>{m.what}</b>
                  <span className="sr-only">{'\u00a0: '}</span>
                  <span className="advice-fix">{m.fix}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {sheet.safety && (
        <p className="advice-note safety">
          <b>Sécurité</b> · {sheet.safety}
        </p>
      )}
      {sheet.tip && (
        <p className="advice-note tip">
          <b>Astuce</b> · {sheet.tip}
        </p>
      )}
      {study && (
        <p className="advice-note study">
          <b>La recherche</b> · {study.text} <small>{study.source}</small>
        </p>
      )}
    </section>
  )
}
