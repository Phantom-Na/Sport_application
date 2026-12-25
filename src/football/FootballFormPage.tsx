import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ROUTES } from '../app/router'
import { db } from '../db/db'
import type { Football, RunFeeling } from '../db/types'
import { NBSP } from '../lib/text'
import { Choice, GroupLabel, OutingPage, OutingShell, UnitField, useStart, useTyping, type FormKind, type FormProps } from '../running/OutingShell'
import { footballGains, footballProblem } from './football'
import { addFootball, deleteFootball, getFootballGoal, listFootball, updateFootball, type FootballInput } from './footballRepo'

const FOOTBALL: FormKind<Football, FootballInput> = {
  theme: 'foot-theme',
  routes: { home: ROUTES.football, done: ROUTES.footballDone },
  home: 'Football',
  unknown: 'Séance introuvable.',
  find: (id) => db.football.get(id),
  add: addFootball,
  update: updateFootball,
  remove: deleteFootball,
}

/** Un nombre entier tapé ; `undefined` : case vide, `null` : illisible. */
const whole = (text: string) => (text.trim() === '' ? undefined : /^\d+$/.test(text.trim()) ? Number(text) : null)

/** Noter un match ou un entraînement après coup, ou en corriger un. */
export const FootballFormPage = ({ params }: { params: URLSearchParams }) => (
  <OutingPage kind={FOOTBALL} params={params} form={(props) => <FootballForm {...props} />} />
)

function FootballForm({ old, back, day }: FormProps<Football>) {
  const [isMatch, setMatch] = useState(old ? !!old.match : true)
  const [played, setPlayed] = useState(old ? String(old.minutes) : '')
  const [us, setUs] = useState(old?.match ? String(old.match.us) : '')
  const [them, setThem] = useState(old?.match ? String(old.match.them) : '')
  const [goals, setGoals] = useState(old?.match?.goals ? String(old.match.goals) : '')
  const [assists, setAssists] = useState(old?.match?.assists ? String(old.match.assists) : '')
  const [feeling, setFeeling] = useState<RunFeeling | undefined>(old?.feeling)
  const { typing, focus } = useTyping()
  const saved = useLiveQuery(() => Promise.all([listFootball(), getFootballGoal()]))

  const minutes = whole(played)
  const score = [whole(us), whole(them)]
  const mine = [whole(goals), whole(assists)]
  const start = useStart({ old, day }, (minutes ?? 0) * 60)
  const { date, time } = start

  const match = isMatch && typeof score[0] === 'number' && typeof score[1] === 'number' ? { us: score[0], them: score[1], goals: mine[0] ?? 0, assists: mine[1] ?? 0 } : undefined
  const input: FootballInput | null =
    minutes && date && time && (match || !isMatch) ? { date, time, minutes, ...(match ? { match } : {}), ...(feeling ? { feeling } : {}) } : null
  const unreadable =
    minutes === null ? `Écris le temps de jeu en minutes, par exemple${NBSP}90.`
    : !isMatch ? null
    : [...score, ...mine].includes(null) ? 'Écris les scores, les buts et les passes en chiffres.'
    : score.includes(undefined) && [...score, ...mine].some((n) => n !== undefined) ? `Écris les deux scores, même${NBSP}0.`
    : null
  const problem = unreadable ?? (input && footballProblem(input, new Date()))
  const ready = problem ? null : input

  /** Ce que la séance rapporte, avec toutes les autres. À la même minute qu'une autre, elle passe après. */
  const gain = () => {
    if (!ready || !saved) return undefined
    const [list, weeklyGoal] = saved
    const id = old?.id ?? 'z'
    return footballGains([...list.filter((f) => f.id !== id), { ...ready, id, weeklyGoal: old?.weeklyGoal ?? weeklyGoal }]).get(id)!
  }
  const gained = gain()

  return (
    <OutingShell
      kind={FOOTBALL}
      old={old}
      back={back}
      title={`${old ? 'Modifier' : 'Noter'} ${isMatch ? `${old ? 'le' : 'un'} match` : old ? 'l’entraînement' : 'un entraînement'}`}
      start={start}
      feeling={feeling}
      onFeeling={setFeeling}
      input={ready}
      remove={old?.match ? { label: 'Supprimer ce match', confirm: 'Supprimer le match' } : { label: 'Supprimer cet entraînement', confirm: 'Supprimer l’entraînement' }}
    >
      <Choice name="C’était" options={[[true, 'Match'], [false, 'Entraînement']]} value={isMatch} onPick={setMatch} />
      <GroupLabel>Temps de jeu</GroupLabel>
      <UnitField
        name="Temps de jeu en minutes"
        unit="min"
        value={played}
        onChange={(text) => {
          setPlayed(text)
          start.typed()
        }}
        focus={focus}
      />
      {isMatch && (
        <>
          <GroupLabel>Score</GroupLabel>
          <div className="pair">
            <UnitField name="Buts de ton équipe" unit="nous" value={us} onChange={setUs} focus={focus} />
            <UnitField name="Buts de l’équipe en face" unit="eux" value={them} onChange={setThem} focus={focus} />
          </div>
          <GroupLabel>Tes buts et passes décisives</GroupLabel>
          <div className="pair">
            <UnitField name="Tes buts" unit={(mine[0] ?? 0) > 1 ? 'buts' : 'but'} placeholder="0" value={goals} onChange={setGoals} focus={focus} />
            <UnitField name="Tes passes décisives" unit={(mine[1] ?? 0) > 1 ? 'passes' : 'passe'} placeholder="0" value={assists} onChange={setAssists} focus={focus} />
          </div>
        </>
      )}
      <p className="pace" role="status" aria-label="Expérience gagnée">
        <span>Gagné</span>
        <strong>{gained ? `+${gained.xp}${NBSP}XP` : '—'}</strong>
      </p>
      {gained && !gained.counted && <p className="muted small">Une séance est déjà comptée ce jour-là.</p>}
      {problem && !typing && <p className="field-error" role="alert">{problem}</p>}
    </OutingShell>
  )
}
