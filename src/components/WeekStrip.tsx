import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useJobActions } from '../hooks/useJobActions'
import { useStore } from '../hooks/useStore'
import { useUi } from '../hooks/useUi'
import type { FollowUpTask, JobOffer } from '../types'
import { daysBetween, formatShortDate, parseIsoDate, today } from '../utils/dates'
import { cn } from '../utils/text'
import type { Week, WeekDay } from '../utils/week'

/** Nombre d'actions affichées avant « Afficher les autres ». */
const SHOWN = 4

const weekday = (iso: string, style: 'long' | 'short') => parseIsoDate(iso).toLocaleDateString('fr-FR', { weekday: style })
const taskKey = (t: FollowUpTask) => `${t.jobId ?? t.companyId}-${t.kind}`

function reason(task: FollowUpTask, job: JobOffer | undefined): string {
  const parts: string[] = []
  if (task.overdue) parts.push(`prévue le ${formatShortDate(task.dueDate)}`)
  const applied = job?.application.appliedAt
  if (task.kind === 'followup' && applied) {
    const days = daysBetween(applied, today())
    if (days > 0) parts.push(`candidature envoyée il y a ${days} jour${days > 1 ? 's' : ''}`)
  }
  const text = parts.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Offre ou entreprise visée par une tâche. */
export function useTaskTarget() {
  const { data } = useStore()
  const { openJob } = useUi()
  const navigate = useNavigate()
  return (task: FollowUpTask) => {
    const job = data.jobs.find((j) => j.id === task.jobId)
    const company = data.companies.find((c) => c.id === (task.companyId ?? job?.companyId))
    const companyName = company?.name ?? 'Entreprise inconnue'
    return {
      job,
      companyName,
      title: job ? job.title || 'Offre sans titre' : 'Candidature spontanée',
      open: () => { if (job) openJob(job.id); else if (company) navigate(`/entreprises/${company.id}`) },
    }
  }
}

const TODAY_VERB: Record<FollowUpTask['kind'], string> = { followup: 'Relancer', prospect: 'Relancer', interview: 'Entretien avec', send: 'Envoyer à' }

function TodayTask({ task }: { task: FollowUpTask }) {
  const { job, companyName, title, open } = useTaskTarget()(task)
  const { writeFollowUp } = useUi()
  const { markFollowedUp, markSent } = useJobActions()
  const why = reason(task, job)
  return (
    <li className="border-t border-today-line py-3.5">
      <button className="text-left font-semibold leading-snug hover:underline" onClick={open}>{TODAY_VERB[task.kind]} {companyName}</button>
      <p className="text-sm">{title}</p>
      {why && <p className={cn('mt-0.5 text-sm', task.overdue && 'font-medium text-today-late')}>{why}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {task.kind === 'followup' && job && (
          <>
            <button className="btn-primary" onClick={() => writeFollowUp(job.id)}>Écrire la relance</button>
            <button className="btn-secondary" onClick={() => void markFollowedUp(job)}>Relance faite</button>
          </>
        )}
        {task.kind === 'send' && job && (
          <>
            <button className="btn-primary" onClick={() => void markSent(job)}>Candidature envoyée</button>
            <button className="btn-secondary" onClick={open}>Ouvrir la fiche</button>
          </>
        )}
        {task.kind === 'interview' && <button className="btn-primary" onClick={open}>Ouvrir la fiche</button>}
        {task.kind === 'prospect' && <button className="btn-primary" onClick={open}>Ouvrir l'entreprise</button>}
      </div>
    </li>
  )
}

const DAY_VERB: Record<FollowUpTask['kind'], string> = { followup: 'Relance', prospect: 'Relance', interview: 'Entretien', send: 'Envoi' }

function DayTask({ task }: { task: FollowUpTask }) {
  const { companyName, title, open } = useTaskTarget()(task)
  const interview = task.kind === 'interview'
  return (
    <li>
      <button onClick={open} className={cn('w-full rounded-md p-2.5 text-left text-sm transition-colors', interview ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-accent text-foreground hover:bg-accent/70')}>
        <span className="block font-medium">{DAY_VERB[task.kind]}</span>
        <span className="block break-words font-semibold leading-snug">{companyName}</span>
        <span className="mt-0.5 block break-words leading-snug">{title}</span>
      </button>
    </li>
  )
}

function Day({ day }: { day: WeekDay }) {
  const busy = day.tasks.length > 0
  return (
    <li className={cn('flex gap-4 p-4 max-xl:border-t max-xl:border-border xl:flex-col xl:gap-3 xl:border-l xl:border-border xl:p-3', day.off && !busy ? 'bg-muted' : 'bg-card', busy ? 'xl:min-w-0 xl:flex-[2]' : 'max-xl:py-2.5 xl:flex-1')}>
      <p className="w-24 shrink-0 text-sm text-muted-foreground xl:w-auto">
        <span className="capitalize">{weekday(day.date, 'short')}</span>
        <span className="ml-1.5 font-display text-lg font-semibold text-foreground xl:ml-0 xl:block xl:text-2xl">{parseIsoDate(day.date).getDate()}</span>
      </p>
      <div className="min-w-0 flex-1">
        {day.holiday && <p className="text-sm text-muted-foreground max-xl:mt-1">{day.holiday}</p>}
        {busy && <ul className="space-y-2">{day.tasks.map((t) => <DayTask key={taskKey(t)} task={t} />)}</ul>}
      </div>
    </li>
  )
}

/** Aujourd'hui en grand, puis les six jours suivants : en colonnes sur grand écran, en lignes sinon. */
export function WeekStrip({ week }: { week: Week }) {
  const [all, setAll] = useState(false)
  const now = today()
  const shown = all ? week.todo : week.todo.slice(0, SHOWN)
  const hidden = week.todo.length - shown.length

  return (
    <div className="overflow-hidden rounded-xl border border-border xl:flex">
      <section data-today className="bg-today p-5 text-today-foreground xl:w-[340px] xl:shrink-0" aria-labelledby="today-title">
        <h2 id="today-title" className="flex items-baseline gap-3">
          <span className="font-display text-5xl font-semibold leading-none">{parseIsoDate(now).getDate()}</span>
          <span className="leading-tight"><span className="block font-semibold">Aujourd'hui</span><span className="text-sm">{weekday(now, 'long')}</span></span>
        </h2>
        {week.todo.length === 0 ? (
          <p className="mt-4 border-t border-today-line pt-3.5 text-sm">Aucune relance ni candidature en attente. C'est le bon moment pour <Link className="font-semibold underline" to="/recherche">chercher de nouvelles offres</Link>.</p>
        ) : (
          <ul className="mt-4">{shown.map((t) => <TodayTask key={taskKey(t)} task={t} />)}</ul>
        )}
        {hidden > 0 && <button className="btn-secondary mt-1 w-full" onClick={() => setAll(true)}>Afficher {hidden > 1 ? `les ${hidden} autres` : 'la dernière'}</button>}
      </section>
      <ol className="min-w-0 flex-1 xl:flex" aria-label="Les six prochains jours">
        {week.days.map((d) => <Day key={d.date} day={d} />)}
      </ol>
    </div>
  )
}
