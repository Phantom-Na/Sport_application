/** Onglet Programme : préparé, son contenu arrivera avec l'étape sport. */
export function ProgrammePage() {
  return (
    <main className="page">
      <h1>Programme</h1>
      <section className="card coming-soon">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
        </svg>
        <p>Ton programme d'entraînement arrive bientôt.</p>
      </section>
    </main>
  )
}
