/** « Tes records » : un tiret tant qu'il n'y a pas de marque. */
export function BestList({ bests, note }: { bests: { name: string; value: string | undefined }[]; note: string }) {
  return (
    <>
      <h2 id="records-title">Tes records</h2>
      <ul className="records run-records" aria-labelledby="records-title">
        {bests.map(({ name, value }) => (
          <li key={name}>
            <span>{name}</span>
            <strong>{value ?? '—'}</strong>
          </li>
        ))}
      </ul>
      <p className="muted small">{note}</p>
    </>
  )
}
