import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import type { DayTemplate } from '../db/types'
import { fmtInt } from '../journal/format'
import { useInFlight } from '../lib/useInFlight'
import { applyDayTemplate, dayTemplateTotals, findDayTemplateByName, listDayTemplates, saveDayAsTemplate } from './dayTemplatesRepo'

export function dayTemplateDetail(t: DayTemplate): string {
  const totals = dayTemplateTotals(t)
  return `${t.meals.length} repas · ${fmtInt(totals.kcal)} kcal · ${fmtInt(totals.protein)} g prot.`
}

/** Sous « + Nouveau repas » : remettre une journée type sur le jour affiché, ou enregistrer ce jour comme journée type. */
export function DayTemplateActions({ date, hasFood }: { date: string; hasFood: boolean }) {
  const templates = useLiveQuery(listDayTemplates) ?? []
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, run] = useInFlight()

  const onSave = () =>
    run(async () => {
      const name = window.prompt('Nom de la journée type', 'Journée type')?.trim()
      if (!name) return
      const existing = await findDayTemplateByName(name)
      if (existing && !window.confirm(`Remplacer « ${existing.name} » par cette journée ?`)) return
      await saveDayAsTemplate(date, name)
      setStatus(`« ${name} » enregistrée dans tes journées types.`)
    })

  const onApply = (t: DayTemplate) =>
    run(async () => {
      if (hasFood && !window.confirm(`Ta journée a déjà des aliments : ceux de « ${t.name} » s'y ajoutent. Continuer ?`)) return
      await applyDayTemplate(t.id, date)
      setOpen(false)
      setStatus(null)
    })

  if (templates.length === 0 && !hasFood) return null
  return (
    <div className="day-actions">
      {templates.length > 0 && (
        <button aria-expanded={open} disabled={busy} onClick={() => setOpen((o) => !o)}>
          Remettre une journée type
        </button>
      )}
      {open && templates.length > 0 && (
        <ul className="list day-template-list">
          {templates.map((t) => (
            <li key={t.id}>
              <button className="food-pick" disabled={busy} onClick={() => onApply(t)}>
                <span className="entry-name">{t.name}</span>
                <span className="muted small">{dayTemplateDetail(t)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {hasFood && (
        <button disabled={busy} onClick={onSave}>
          Enregistrer cette journée
        </button>
      )}
      {status && (
        <p role="status" className="muted small">
          {status}
        </p>
      )}
    </div>
  )
}
