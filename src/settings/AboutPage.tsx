import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import { useEffect, useState } from 'react'
import { loadCiqual } from '../foods/foodsRepo'

export function AboutPage() {
  const [ciqualVersion, setCiqualVersion] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    loadCiqual()
      .then((f) => alive && setCiqualVersion(f.version))
      .catch(() => alive && setCiqualVersion(null))
    return () => {
      alive = false
    }
  }, [])
  return (
    <main className="page">
      <BackLink to={ROUTES.settings} />
      <h1>À propos</h1>
      <p>Sport — version {__APP_VERSION__}</p>
      <p className="muted">Tes données restent sur ce téléphone. L'app n'envoie rien sur internet.</p>
      {ciqualVersion !== undefined && (
        <p className="muted">
          {ciqualVersion
            ? `Source des données nutritionnelles : Anses. Table de composition nutritionnelle des aliments Ciqual ${ciqualVersion}.`
            : "Source des données nutritionnelles : Anses. Table de composition nutritionnelle des aliments Ciqual (table d'aliments non chargée)."}
        </p>
      )}
      <p className="muted">
        Illustrations et données des exercices : <a href="https://repdb.co" rel="nofollow noopener" target="_blank">Exercise data by RepDB (repdb.co)</a>
      </p>
      <p className="muted">Silhouette des muscles : Open-Muscle-Map, © 2026 PerspicaciousGuy, licence MIT.</p>
    </main>
  )
}
