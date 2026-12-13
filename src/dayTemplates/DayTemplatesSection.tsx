import { useLiveQuery } from 'dexie-react-hooks'
import type { DayTemplate, Targets } from '../db/types'
import { fmtInt } from '../journal/format'
import { useTargets } from '../profile/profileRepo'
import { dayTemplateTotals, deleteDayTemplate, listDayTemplates, renameDayTemplate } from './dayTemplatesRepo'

function DayTemplateCard({ template, targets }: { template: DayTemplate; targets: Targets | null }) {
  const totals = dayTemplateTotals(template)
  return (
    <section className="card">
      <h3 style={{ margin: '4px 0' }}>{template.name}</h3>
      <p className="muted small">{template.meals.map((m) => m.name).join(', ')}</p>
      <p className="small">{`${fmtInt(totals.kcal)} kcal · ${fmtInt(totals.protein)} g prot. (hors compléments)`}</p>
      {targets && <p className="muted small">{`cible ${fmtInt(targets.kcal)} kcal · ${fmtInt(targets.protein)} g prot.`}</p>}
      <div className="meal-actions">
        <button
          onClick={() => {
            const name = window.prompt('Nouveau nom', template.name)
            if (name && name.trim()) void renameDayTemplate(template.id, name)
          }}
        >
          Renommer
        </button>
        <button
          className="danger"
          onClick={() => {
            if (window.confirm(`Supprimer « ${template.name} » ? Les jours déjà notés ne changent pas.`)) void deleteDayTemplate(template.id)
          }}
        >
          Supprimer
        </button>
      </div>
    </section>
  )
}

/** Section « Journées types » du sous-onglet Nutrition › Repas. On les crée depuis Aujourd'hui. */
export function DayTemplatesSection() {
  const templates = useLiveQuery(listDayTemplates) ?? []
  const targets = useTargets()
  return (
    <section>
      <h2>Journées types</h2>
      {templates.length === 0 ? (
        <p className="muted">Enregistre une journée depuis Aujourd'hui pour la remettre en un toucher.</p>
      ) : (
        templates.map((t) => <DayTemplateCard key={t.id} template={t} targets={targets} />)
      )}
    </section>
  )
}
