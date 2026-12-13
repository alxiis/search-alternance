import { FileUser } from 'lucide-react'
import { useStore } from '../hooks/useStore'
import { useUi } from '../hooks/useUi'
import type { JobOffer } from '../types'
import { ATS_TARGET, computeAts } from '../utils/ats'
import { cn } from '../utils/text'

/** Accès au CV adapté depuis les listes : génère le prompt s'il n'existe pas, sinon ouvre la fiche avec son score. */
export function CvButton({ job }: { job: JobOffer }) {
  const { data } = useStore()
  const { tailorCv, openJob } = useUi()
  if (!job.cv) {
    return (
      <button className="btn-secondary btn-sm whitespace-nowrap" onClick={() => tailorCv(job.id)} title="Générer le prompt du CV adapté à cette offre">
        <FileUser className="h-3.5 w-3.5" aria-hidden /> CV
      </button>
    )
  }
  const score = computeAts(job.cv, job, data.profile).score
  const ok = score !== null && score >= ATS_TARGET
  return (
    <button
      className={cn('btn-secondary btn-sm whitespace-nowrap', !ok && 'text-warning-soft-foreground')}
      onClick={() => openJob(job.id)}
      title={score === null ? 'CV adapté (score indisponible)' : `CV adapté : score ATS estimé ${score} %${ok ? '' : `, sous le seuil de ${ATS_TARGET} %`}`}
    >
      <FileUser className="h-3.5 w-3.5" aria-hidden /> CV {score ?? '—'} %
    </button>
  )
}
