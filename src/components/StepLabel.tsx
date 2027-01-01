import type { JobOffer } from '../types'
import { cn } from '../utils/text'
import { nextStep, type StepLevel } from '../utils/week'

/** La forme change avec l'urgence, pas seulement la couleur : losange (retard), carré (aujourd'hui), rond (plus tard). */
const LOOK: Record<StepLevel, { text: string; mark: string }> = {
  late: { text: 'font-semibold text-danger', mark: 'rotate-45 bg-danger' },
  today: { text: 'font-semibold text-warning-soft-foreground', mark: 'bg-warning' },
  planned: { text: 'text-accent-foreground', mark: 'rounded-full bg-primary' },
  idle: { text: 'text-muted-foreground', mark: 'rounded-full border-[1.5px] border-muted-foreground' },
  closed: { text: 'text-muted-foreground', mark: 'rounded-full bg-input' },
}

export function StepLabel({ job, className }: { job: JobOffer; className?: string }) {
  const { level, label } = nextStep(job)
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm', LOOK[level].text, className)}>
      <span className={cn('h-2 w-2 shrink-0', LOOK[level].mark)} aria-hidden />
      {label}
    </span>
  )
}
