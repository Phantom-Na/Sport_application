export function AboutPage() {
  return (
    <main className="page">
      <h1>À propos</h1>
      <p>Sport — version {__APP_VERSION__}</p>
      <p className="muted">Tes données restent sur ce téléphone. L'app n'envoie rien sur internet.</p>
    </main>
  )
}
