import { FlaskConical } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { JobCard } from '../components/JobCard'
import { JobTable } from '../components/JobTable'
import { useTaskTarget, WeekStrip } from '../components/WeekStrip'
import { CLOSED_STATUSES, SENT_STATUSES } from '../data/constants'
import { useStore } from '../hooks/useStore'
import { useToast } from '../hooks/useToast'
import { useUi } from '../hooks/useUi'
import type { FollowUpTask, JobStatus } from '../types'
import { addDays, formatDate, formatShortDate, mondayOf, today } from '../utils/dates'
import { buildWeek, sortByUrgency, weekHeadline } from '../utils/week'

/** Offres suivies affichées sur l'accueil. */
const TRACKED = 6
const WEEKS = 8

function WeeklyChart({ counts }: { counts: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...counts.map((c) => c.value))
  return (
    <div>
      <div className="flex h-36 items-end gap-2" role="img" aria-label={`Candidatures envoyées par semaine sur ${WEEKS} semaines : ${counts.map((c) => c.value).join(', ')}`}>
        {counts.map((c) => (
          <div key={c.label} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs tabular-nums text-muted-foreground">{c.value || ''}</span>
            <div className="w-full rounded-t bg-primary" style={{ height: `${(c.value / max) * 100}%`, minHeight: c.value ? 4 : 2, opacity: c.value ? 1 : 0.2 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2">
        {counts.map((c) => <span key={c.label} className="flex-1 text-center text-xs leading-tight text-muted-foreground">{c.label}</span>)}
      </div>
    </div>
  )
}


function LaterItem({ task }: { task: FollowUpTask }) {
  const { companyName, title, open } = useTaskTarget()(task)
  return (
    <li>
      <button className="flex w-full items-baseline gap-4 rounded-md px-2 py-2.5 text-left hover:bg-muted" onClick={open}>
        <span className="w-16 shrink-0 text-sm text-muted-foreground">{formatShortDate(task.dueDate)}</span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="font-semibold text-foreground">{task.kind === 'interview' ? 'Entretien avec' : 'Relancer'} {companyName}</span>
          <span className="block text-muted-foreground">{title}</span>
        </span>
      </button>
    </li>
  )
}

export function DashboardPage() {
  const { data, loadDemo } = useStore()
  const { notify } = useToast()
  const { openJob } = useUi()
  const { jobs, companies, profile } = data
  const names = new Map(companies.map((c) => [c.id, c.name]))

  const week = useMemo(() => buildWeek(jobs, companies), [jobs, companies])
  const upcoming = [...week.days.flatMap((d) => d.tasks), ...week.later]
  const headline = weekHeadline(week.todo.length, upcoming.filter((t) => t.kind === 'interview').length)
  const active = useMemo(() => sortByUrgency(jobs.filter((j) => !CLOSED_STATUSES.includes(j.status))), [jobs])
  const tracked = active.slice(0, TRACKED)
  const toContact = companies.filter((c) => c.prospectStatus === 'to_contact').length

  const count = (pred: (s: JobStatus) => boolean) => jobs.filter((j) => pred(j.status)).length
  const totals: Array<[string, number]> = [
    ['Offres enregistrées', jobs.length],
    ['À candidater', count((s) => s === 'to_apply')],
    ['Candidatures envoyées', count((s) => SENT_STATUSES.includes(s))],
    ['En entretien', count((s) => s === 'interview' || s === 'second_interview')],
    ['Refus', count((s) => s === 'rejected')],
    ['Acceptées', count((s) => s === 'accepted')],
  ]

  const weekly = useMemo(() => {
    const start = mondayOf(addDays(today(), -7 * (WEEKS - 1)))
    return Array.from({ length: WEEKS }, (_, i) => {
      const from = addDays(start, i * 7)
      const to = addDays(from, 7)
      const value = jobs.filter((j) => j.application.appliedAt && j.application.appliedAt >= from && j.application.appliedAt < to).length
      return { label: formatDate(from).replace(/ \d{4}$/, ''), value }
    })
  }, [jobs])


  const profileReady = Boolean(profile.firstName || profile.skills.length)
  const started = jobs.length > 0 || week.todo.length + upcoming.length > 0

  return (
    <div className="space-y-8">
      <h1 className="max-w-4xl text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
        {started ? headline.join(' ') : 'Votre recherche d’alternance commence ici'}
      </h1>

      {started && <WeekStrip week={week} />}

      {(!profileReady || !jobs.length) && (
        <section className="card p-5">
          <h2 className="section-title">Pour démarrer</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-foreground">
            <li><Link className="font-medium text-accent-foreground underline" to="/profil">Renseignez votre profil</Link> et importez votre CV.</li>
            <li><Link className="font-medium text-accent-foreground underline" to="/criteres">Définissez vos critères</Link> de recherche.</li>
            <li><Link className="font-medium text-accent-foreground underline" to="/recherche">Générez un prompt</Link>, collez-le dans Claude, puis importez le JSON obtenu.</li>
          </ol>
          <button className="btn-secondary mt-4" onClick={() => void loadDemo().then(() => notify('Données de démonstration chargées.'))}>
            <FlaskConical className="h-4 w-4" aria-hidden /> Charger les données de démonstration
          </button>
        </section>
      )}

      {tracked.length > 0 && (
        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="section-title">Offres suivies</h2>
            <Link className="text-sm font-medium text-accent-foreground underline" to="/offres">{active.length > TRACKED ? `Voir les ${active.length} offres en cours` : 'Ouvrir la liste complète'}</Link>
          </div>
          <div className="card hidden md:block"><JobTable jobs={tracked} companies={companies} onSelect={openJob} /></div>
          <div className="grid gap-3 md:hidden">{tracked.map((j) => <JobCard key={j.id} job={j} companyName={names.get(j.companyId ?? '')} />)}</div>
        </section>
      )}

      {started && (
        <div className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-2">
          <section>
            <h2 className="section-title mb-3">Plus tard</h2>
            {week.later.length === 0 ? (
              <p className="text-sm text-muted-foreground">Rien de prévu après cette semaine. Une relance est programmée automatiquement quand une offre passe en « Postulé ».</p>
            ) : (
              <ul className="-mx-2 max-h-80 overflow-y-auto">{week.later.map((t) => <LaterItem key={`${t.jobId ?? t.companyId}-${t.kind}`} task={t} />)}</ul>
            )}
            <h2 className="section-title mb-2 mt-8">Trouver de nouvelles pistes</h2>
            <ul className="space-y-2 text-sm">
              <li><Link className="font-medium text-accent-foreground underline" to="/recherche">Préparer une recherche avec Claude</Link></li>
              <li><Link className="font-medium text-accent-foreground underline" to="/prospection">Prospecter des entreprises</Link></li>
              {toContact > 0 && <li><Link className="font-medium text-accent-foreground underline" to="/entreprises">{toContact} entreprise{toContact > 1 ? 's' : ''} à contacter</Link></li>}
            </ul>
          </section>
          <section>
            <h2 className="section-title mb-3">Bilan</h2>
            <dl className="mb-6 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
              {totals.map(([label, value]) => (
                <div key={label} className="contents"><dt className="text-muted-foreground">{label}</dt><dd className="text-right font-semibold tabular-nums text-foreground">{value}</dd></div>
              ))}
            </dl>
            <h3 className="mb-3 text-sm font-semibold text-foreground">Candidatures envoyées par semaine</h3>
            <WeeklyChart counts={weekly} />
          </section>
        </div>
      )}
    </div>
  )
}
