import { ExternalLink, FileText, PanelRightOpen, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useJobActions } from '../hooks/useJobActions'
import { useUi } from '../hooks/useUi'
import type { Company, JobOffer } from '../types'
import { daysBetween, formatShortDate, today } from '../utils/dates'
import { cn } from '../utils/text'
import { offerSearchUrl } from '../utils/url'
import { nextStep } from '../utils/week'
import { CvButton } from './CvButton'
import { SchoolBadge } from './SchoolBadge'
import { AvailabilityBadge } from './ScoreBadge'

/** Phrase d'explication sous la prochaine étape. */
function stepDetail(job: JobOffer): string {
  const { appliedAt, nextAction } = job.application
  if (job.status === 'to_analyze') return 'L’analyse par Claude donne un score et les points à travailler.'
  if (job.status === 'to_apply') return 'Adaptez votre CV et votre lettre avant de candidater.'
  if (job.status === 'prepared') return 'Votre candidature est prête. Notez-la comme envoyée dès qu’elle est partie.'
  if (nextAction) return nextAction
  if (!appliedAt) return ''
  const days = daysBetween(appliedAt, today())
  return `Candidature envoyée le ${formatShortDate(appliedAt)}${days > 1 ? `, il y a ${days} jours` : ''}.`
}

const TONE = {
  late: 'bg-danger-soft text-danger-soft-foreground',
  today: 'bg-today text-today-foreground',
  planned: 'bg-accent text-accent-foreground',
  idle: 'bg-muted text-foreground',
  closed: 'bg-muted text-muted-foreground',
}

function NextStepBlock({ job }: { job: JobOffer }) {
  const { analyzeJob, tailorCv, writeFollowUp, writeLetter, openJob } = useUi()
  const { markFollowedUp, markSent, postpone } = useJobActions()
  const step = nextStep(job)
  const detail = stepDetail(job)
  const due = step.level === 'late' || step.level === 'today'

  return (
    <section className={cn('rounded-lg p-4', TONE[step.level])}>
      <h3 className="font-semibold">{step.label}</h3>
      {detail && <p className="mt-1 text-sm">{detail}</p>}
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {step.kind === 'followup' && <button className={due ? 'btn-primary' : 'btn-secondary'} onClick={() => writeFollowUp(job.id)}>Écrire la relance</button>}
        {step.kind === 'followup' && due && (
          <>
            <button className="btn-secondary" onClick={() => void markFollowedUp(job)}>Relance faite</button>
            <button className="btn-secondary" onClick={() => void postpone(job)}>Reporter de 3 jours</button>
          </>
        )}
        {step.kind === 'send' && <button className="btn-primary" onClick={() => void markSent(job)}>Candidature envoyée</button>}
        {step.kind === 'interview' && <button className="btn-primary" onClick={() => openJob(job.id)}>Ouvrir la fiche</button>}
        {job.status === 'to_analyze' && <button className="btn-primary" onClick={() => analyzeJob(job.id)}>Analyser avec Claude</button>}
        {job.status === 'to_apply' && (
          <>
            <button className="btn-primary" onClick={() => tailorCv(job.id)}>Adapter mon CV</button>
            <button className="btn-secondary" onClick={() => writeLetter(job.id)}>Écrire la lettre</button>
          </>
        )}
      </div>
    </section>
  )
}

function Skills({ title, items, mark }: { title: string; items: string[]; mark: string }) {
  if (!items.length) return null
  return (
    <div>
      <h4 className="text-sm text-muted-foreground">{title}</h4>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((s) => <li key={s} className={cn('rounded-md px-2 py-0.5 text-sm', mark)}>{s}</li>)}
      </ul>
    </div>
  )
}

/** Détail de l'offre sélectionnée, à droite de la liste. La fiche complète reste la seule façon de modifier l'offre. */
export function JobPanel({ job, company }: { job: JobOffer; company: Company | undefined }) {
  const { openJob, analyzeJob, writeLetter, verifyJob } = useUi()
  const { application: app, analysis } = job
  const facts = [
    ['Contrat', [job.contractType, job.duration].filter(Boolean).join(', ')],
    ['Début', job.startDate],
    ['Rythme', job.rhythm],
    ['Niveau', job.studyLevel],
    ['Salaire', job.salary],
    ['Publiée le', job.publishedAt ? formatShortDate(job.publishedAt) : ''],
    ['Repérée le', formatShortDate(job.discoveredAt)],
    ['Envoyée le', app.appliedAt ? formatShortDate(app.appliedAt) : ''],
    ['Dernier contact', app.lastContactAt ? formatShortDate(app.lastContactAt) : ''],
    ['Entretien le', app.interviewDate ? formatShortDate(app.interviewDate) : ''],
  ].filter(([, v]) => v)

  return (
    <aside className="card flex flex-col gap-5 p-5" aria-label="Offre sélectionnée">
      <header>
        <h2 className="font-display text-xl font-semibold leading-tight text-foreground">{job.title || 'Offre sans titre'}</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {company ? <Link className="font-medium text-accent-foreground hover:underline" to={`/entreprises/${company.id}`}>{company.name}</Link> : 'Entreprise inconnue'}
          {job.location ? `, ${job.location}` : ''}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
          <SchoolBadge name={company?.name} />
          <AvailabilityBadge availability={job.availability} verifiedAt={job.verifiedAt} expiresAt={job.expiresAt} showOpen />
        </div>
      </header>

      <NextStepBlock job={job} />

      <section className="space-y-3">
        <h3 className="font-semibold text-foreground">
          {job.compatibilityScore === null ? 'Compatibilité non analysée' : `Compatibilité : ${job.compatibilityScore} sur 100${analysis ? '' : ' (estimation)'}`}
        </h3>
        {analysis ? (
          <>
            <Skills title="Vous avez" items={analysis.matchingSkills} mark="bg-success-soft text-success-soft-foreground" />
            <Skills title="À renforcer" items={analysis.missingSkills} mark="bg-warning-soft text-warning-soft-foreground" />
          </>
        ) : (
          <Skills title="Compétences demandées" items={job.skills} mark="bg-muted text-foreground" />
        )}
      </section>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      {job.notes && <p className="whitespace-pre-line rounded-lg bg-muted p-3 text-sm text-foreground">{job.notes}</p>}

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <button className="btn-secondary btn-sm" onClick={() => openJob(job.id)}><PanelRightOpen className="h-3.5 w-3.5" aria-hidden /> Fiche complète</button>
        {job.url ? (
          <a className="btn-secondary btn-sm" href={job.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-3.5 w-3.5" aria-hidden /> Voir l'annonce</a>
        ) : (
          <a className="btn-secondary btn-sm" href={offerSearchUrl(job, company?.name ?? '')} target="_blank" rel="noopener noreferrer" title="Pas d'adresse enregistrée : lancer une recherche web pour retrouver cette offre"><Search className="h-3.5 w-3.5" aria-hidden /> Chercher l'annonce</a>
        )}
        <button className="btn-secondary btn-sm" onClick={() => analyzeJob(job.id)}><Sparkles className="h-3.5 w-3.5" aria-hidden /> Analyser</button>
        <CvButton job={job} />
        <button className="btn-secondary btn-sm" onClick={() => writeLetter(job.id)}><FileText className="h-3.5 w-3.5" aria-hidden /> Lettre</button>
        <button className="btn-secondary btn-sm" onClick={() => verifyJob(job.id)} title="Demander à Claude si l'annonce est toujours en ligne et fiable"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Vérifier</button>
      </div>
    </aside>
  )
}
