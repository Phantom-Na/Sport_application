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
      <p className="muted">Tes données restent sur ce téléphone. Seul le scan d'un produit inconnu envoie son code-barres à Open Food Facts.</p>
      {ciqualVersion !== undefined && (
        <p className="muted">
          {ciqualVersion
            ? `Source des données nutritionnelles\u00a0: Anses. Table de composition nutritionnelle des aliments Ciqual ${ciqualVersion}.`
            : "Source des données nutritionnelles\u00a0: Anses. Table de composition nutritionnelle des aliments Ciqual (table d'aliments non chargée)."}
        </p>
      )}
      <p className="muted">
        Illustrations et données des exercices&nbsp;: <a href="https://repdb.co" rel="nofollow noopener" target="_blank">Exercise data by RepDB (repdb.co)</a>
      </p>
      <p className="muted">Silhouette des muscles&nbsp;: Open-Muscle-Map, © 2026 PerspicaciousGuy, licence MIT.</p>
      <p className="muted">Produits scannés&nbsp;: Open Food Facts, licence ODbL.</p>
      <p className="muted">Lecture des codes-barres&nbsp;: zxing-cpp (licence Apache 2.0), via zxing-wasm (licence MIT).</p>
    </main>
  )
}
