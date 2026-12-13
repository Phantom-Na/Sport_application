import { BackLink } from '../app/nav'
import { ROUTES } from '../app/router'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { ActivityLevel, Profile, Sex, Targets } from '../db/types'
import { toLocalDateKey } from '../lib/dates'
import { parseDecimal } from '../lib/parseDecimal'
import { ACTIVITY_LABELS, DEFAULT_FAT_PCT, DEFAULT_PROTEIN_G_PER_KG, DEFAULT_SURPLUS_KCAL } from '../nutrition/targets'
import { addWeighIn, latestWeighIn } from '../weight/weightRepo'
import { latestMeasurementDate, photoDateCount } from '../body/bodyRepo'
import { fmtDay } from '../body/photos'
import { recalculateTargets, saveProfile, setManualTargets } from './profileRepo'

const fmtWeighIn = (kg: number, date: string) =>
  `${kg.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg · ${new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`

interface Form {
  sex: Sex | ''
  birthDate: string
  heightCm: string
  activity: ActivityLevel
  surplusKcal: string
  proteinGPerKg: string
  fatPct: string
  /** Litres, facultatif. */
  water: string
}

const emptyForm: Form = {
  sex: '',
  birthDate: '',
  heightCm: '',
  activity: 'moderate',
  surplusKcal: String(DEFAULT_SURPLUS_KCAL),
  proteinGPerKg: String(DEFAULT_PROTEIN_G_PER_KG),
  fatPct: String(DEFAULT_FAT_PCT),
  water: '',
}

const toText = (n: number) => String(n).replace('.', ',')

function formFromProfile(p: Profile): Form {
  return {
    sex: p.sex,
    birthDate: p.birthDate,
    heightCm: toText(p.heightCm),
    activity: p.activity,
    surplusKcal: toText(p.surplusKcal),
    proteinGPerKg: toText(p.proteinGPerKg),
    fatPct: toText(p.fatPct),
    water: p.waterMl === undefined ? '' : toText(p.waterMl / 1000),
  }
}

/** Eau par jour : vide → aucune (`undefined`) ; 0,5 à 10 L → millilitres ; sinon `null` (refusée). */
function parseWater(text: string): number | undefined | null {
  if (text.trim() === '') return undefined
  const l = parseDecimal(text)
  return l !== null && l >= WATER_MIN_L && l <= WATER_MAX_L ? Math.round(l * 1000) : null
}

const WATER_MIN_L = 0.5
const WATER_MAX_L = 10

/** Champs du profil ; une eau refusée garde `storedWaterMl` (l'eau est facultative : elle ne bloque pas le reste). */
function profileFields(f: Form, storedWaterMl?: number): Omit<Profile, 'id' | 'targets' | 'manualTargets'> | null {
  const heightCm = parseDecimal(f.heightCm)
  const surplusKcal = parseDecimal(f.surplusKcal, { allowZero: true })
  const proteinGPerKg = parseDecimal(f.proteinGPerKg)
  const fatPct = parseDecimal(f.fatPct)
  const parsed = parseWater(f.water)
  const waterMl = parsed === null ? storedWaterMl : parsed
  if (!f.sex || !/^\d{4}-\d{2}-\d{2}$/.test(f.birthDate) || heightCm === null || surplusKcal === null || proteinGPerKg === null || fatPct === null)
    return null
  const fields = { sex: f.sex, birthDate: f.birthDate, heightCm, activity: f.activity, surplusKcal, proteinGPerKg, fatPct }
  return waterMl === undefined ? fields : { ...fields, waterMl }
}

const TARGET_FIELDS: { key: keyof Targets; label: string }[] = [
  { key: 'kcal', label: 'Calories (kcal)' },
  { key: 'protein', label: 'Protéines (g)' },
  { key: 'carbs', label: 'Glucides (g)' },
  { key: 'fat', label: 'Lipides (g)' },
]

export function ProfilePage() {
  const profile = useLiveQuery(() => db.profile.get('me'), [], null)
  const weighIn = useLiveQuery(latestWeighIn, [], null)
  const lastMeasure = useLiveQuery(latestMeasurementDate, [], null)
  const photoDates = useLiveQuery(photoDateCount, [], null)
  const [form, setForm] = useState<Form>(emptyForm)
  const [loaded, setLoaded] = useState(false)
  const [weightText, setWeightText] = useState('')
  const [targetTexts, setTargetTexts] = useState<Record<keyof Targets, string> | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  // L'erreur de l'eau attend qu'on quitte le champ (« 0 » avant « 0,5 »).
  const [waterLeft, setWaterLeft] = useState(false)
  const waterError = waterLeft && parseWater(form.water) === null

  useEffect(() => {
    if (profile === null || loaded) return
    if (profile) setForm(formFromProfile(profile))
    setLoaded(true)
  }, [profile, loaded])

  useEffect(() => {
    const t = profile?.targets
    setTargetTexts(t ? { kcal: String(t.kcal), protein: String(t.protein), carbs: String(t.carbs), fat: String(t.fat) } : null)
  }, [profile?.targets])

  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })

  const persist = async (next: Form) => {
    const fields = profileFields(next, profile?.waterMl)
    if (!fields) return
    await saveProfile({ id: 'me', ...fields, targets: profile?.targets ?? null, manualTargets: profile?.manualTargets ?? false })
  }

  const onRecalculate = async () => {
    setMessage(null)
    const fields = profileFields(form, profile?.waterMl)
    if (!fields) {
      setMessage('Complète ton profil pour calculer tes cibles.')
      return
    }
    const needsWeight = !weighIn
    const kg = parseDecimal(weightText)
    if (needsWeight && kg === null) {
      setMessage('Indique ton poids actuel.')
      return
    }
    if (profile?.manualTargets && !window.confirm('Tes cibles manuelles seront remplacées. Continuer ?')) return
    if (needsWeight && kg !== null) await addWeighIn(toLocalDateKey(new Date()), kg)
    await saveProfile({ id: 'me', ...fields, targets: profile?.targets ?? null, manualTargets: profile?.manualTargets ?? false })
    await recalculateTargets(new Date())
    setMessage('Cibles mises à jour.')
  }

  const onTargetBlur = async (key: keyof Targets) => {
    if (!profile?.targets || !targetTexts) return
    const v = parseDecimal(targetTexts[key], { allowZero: true })
    if (v === null || Math.round(v) === profile.targets[key]) return
    await setManualTargets({ ...profile.targets, [key]: Math.round(v) })
  }

  return (
    <main className="page">
      <BackLink to={ROUTES.settings} />
      <h1>Profil et cibles</h1>
      <ul className="list settings-list">
        <li>
          <a href={`#${ROUTES.weight}`}>
            Poids <span className="muted link-detail">{weighIn === null ? '…' : weighIn ? fmtWeighIn(weighIn.kg, weighIn.date) : 'Aucune pesée'}</span>
          </a>
        </li>
        <li>
          <a href={`#${ROUTES.measurements}`}>
            Mensurations <span className="muted link-detail">{lastMeasure === null ? '…' : lastMeasure ? fmtDay(lastMeasure) : 'Aucune mesure'}</span>
          </a>
        </li>
        <li>
          <a href={`#${ROUTES.photos}`}>
            Photos{' '}
            <span className="muted link-detail">
              {photoDates === null ? '…' : photoDates ? `${photoDates} ${photoDates > 1 ? 'dates' : 'date'}` : 'Aucune photo'}
            </span>
          </a>
        </li>
      </ul>
      <div className="card" onBlur={() => persist(form)}>
        <label htmlFor="p-sex">Sexe</label>
        <select id="p-sex" value={form.sex} onChange={set('sex')}>
          <option value="">Choisir…</option>
          <option value="male">Homme</option>
          <option value="female">Femme</option>
        </select>
        <label htmlFor="p-birth">Date de naissance</label>
        <input id="p-birth" type="date" value={form.birthDate} onChange={set('birthDate')} />
        <label htmlFor="p-height">Taille (cm)</label>
        <input id="p-height" inputMode="decimal" value={form.heightCm} onChange={set('heightCm')} />
        <label htmlFor="p-activity">Activité</label>
        <select id="p-activity" value={form.activity} onChange={set('activity')}>
          {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((a) => (
            <option key={a} value={a}>
              {ACTIVITY_LABELS[a]}
            </option>
          ))}
        </select>
        <label htmlFor="p-surplus">Surplus (kcal)</label>
        <input id="p-surplus" inputMode="decimal" value={form.surplusKcal} onChange={set('surplusKcal')} />
        <label htmlFor="p-protein">Protéines (g/kg)</label>
        <input id="p-protein" inputMode="decimal" value={form.proteinGPerKg} onChange={set('proteinGPerKg')} />
        <label htmlFor="p-fat">Lipides (%)</label>
        <input id="p-fat" inputMode="decimal" value={form.fatPct} onChange={set('fatPct')} />
        <label htmlFor="p-water">Eau par jour (L, facultatif)</label>
        <input
          id="p-water"
          inputMode="decimal"
          value={form.water}
          aria-invalid={waterError}
          aria-describedby={waterError ? 'p-water-error' : undefined}
          onChange={(e) => {
            setWaterLeft(false)
            set('water')(e)
          }}
          onBlur={() => setWaterLeft(true)}
        />
        {waterError && (
          <p id="p-water-error" className="field-error" role="alert">
            Eau par jour : de 0,5 à 10 L, ou laisse vide.
          </p>
        )}
        {weighIn === undefined && (
          <>
            <label htmlFor="p-weight">Poids actuel (kg)</label>
            <input id="p-weight" inputMode="decimal" value={weightText} onChange={(e) => setWeightText(e.target.value)} />
          </>
        )}
      </div>
      <button className="primary" style={{ width: '100%' }} disabled={!loaded || weighIn === null} onClick={onRecalculate}>
        Recalculer mes cibles
      </button>
      {message && (
        <p role="status" className="muted">
          {message}
        </p>
      )}
      {targetTexts && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Mes cibles par jour</h2>
          {profile?.manualTargets && <p className="muted">Cibles saisies à la main.</p>}
          {TARGET_FIELDS.map(({ key, label }) => (
            <div key={key}>
              <label htmlFor={`t-${key}`}>{label}</label>
              <input
                id={`t-${key}`}
                inputMode="numeric"
                value={targetTexts[key]}
                onChange={(e) => setTargetTexts({ ...targetTexts, [key]: e.target.value })}
                onBlur={() => onTargetBlur(key)}
              />
            </div>
          ))}
        </div>
      )}
    </main>
  )
}
