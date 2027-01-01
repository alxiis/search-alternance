import { ArrowDown, ArrowUp } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import type { Company, JobOffer } from '../types'
import type { SortDir, SortKey } from '../utils/jobFilters'
import { cn } from '../utils/text'
import { SchoolBadge } from './SchoolBadge'
import { AvailabilityBadge } from './ScoreBadge'
import { StatusSelect } from './StatusSelect'
import { StepLabel } from './StepLabel'

interface Props {
  jobs: JobOffer[]
  companies: Company[]
  onSelect: (id: string) => void
  selectedId?: string | null
  /** Sans tri, les en-têtes sont de simples libellés. */
  sort?: { key: SortKey; dir: SortDir; onSort: (key: SortKey) => void }
}

const COLUMNS: Array<{ key: SortKey; label: string; width: string }> = [
  { key: 'title', label: 'Poste', width: 'w-[32%]' },
  { key: 'status', label: 'Étape', width: 'w-[27%]' },
  { key: 'next', label: 'Échéance', width: 'w-[24%]' },
  { key: 'score', label: 'Compatibilité', width: 'w-[17%]' },
]

function ScoreBar({ job }: { job: JobOffer }) {
  const score = job.compatibilityScore
  if (score === null) return <span className="text-sm text-muted-foreground">Non analysée</span>
  return (
    <span className="flex items-center gap-2.5 text-sm tabular-nums text-foreground" title={job.analysis ? 'Score de l’analyse Claude' : 'Estimation rapide donnée lors d’une recherche. Lancez l’analyse pour un score détaillé.'}>
      <span className="h-1.5 w-10 shrink-0 overflow-hidden rounded-full bg-border" aria-hidden>
        <span className={cn('block h-full rounded-full', score >= 80 ? 'bg-success' : 'bg-muted-foreground')} style={{ width: `${score}%` }} />
      </span>
      {job.analysis ? '' : '≈ '}{score}
    </span>
  )
}

/** Liste des offres. Flèches haut et bas : offre précédente ou suivante. */
export function JobTable({ jobs, companies, onSelect, selectedId = null, sort }: Props) {
  const names = new Map(companies.map((c) => [c.id, c.name]))

  const onKeyDown = (e: KeyboardEvent<HTMLTableSectionElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-row]')]
    const index = buttons.indexOf(e.target as HTMLButtonElement)
    const next = buttons[index + (e.key === 'ArrowDown' ? 1 : -1)]
    if (index < 0 || !next) return
    e.preventDefault()
    next.focus()
    // Sans offre sélectionnée, choisir ouvre une fenêtre : les flèches déplacent alors seulement le focus.
    if (selectedId !== null && next.dataset.row) onSelect(next.dataset.row)
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] table-fixed text-left">
        <thead className="text-sm text-muted-foreground">
          <tr className="border-b border-border">
            {COLUMNS.map((c) => (
              <th key={c.key} scope="col" className={cn('px-3 py-2.5 first:pl-4 font-medium', c.width)} aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                {sort ? (
                  <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => sort.onSort(c.key)}>
                    {c.label}
                    {sort.key === c.key && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />)}
                  </button>
                ) : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border" onKeyDown={onKeyDown}>
          {jobs.map((j) => {
            const company = names.get(j.companyId ?? '')
            const selected = j.id === selectedId
            return (
              <tr key={j.id} className={cn('transition-colors', selected ? 'bg-accent' : 'hover:bg-muted/60')}>
                <th scope="row" className="px-3 py-3 first:pl-4 align-top font-normal">
                  <button data-row={j.id} aria-current={selected || undefined} className="block text-left font-semibold leading-snug text-foreground hover:underline" onClick={() => onSelect(j.id)}>
                    {j.title || 'Offre sans titre'}
                  </button>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{[company ?? 'Entreprise inconnue', j.location].filter(Boolean).join(', ')}</span>
                  <span className="mt-1 flex flex-wrap gap-1 empty:hidden">
                    <SchoolBadge name={company} />
                    <AvailabilityBadge availability={j.availability} verifiedAt={j.verifiedAt} expiresAt={j.expiresAt} />
                  </span>
                </th>
                <td className="px-3 py-3 first:pl-4 align-middle"><StatusSelect job={j} className="max-w-full" /></td>
                <td className="px-3 py-3 first:pl-4 align-middle"><StepLabel job={j} /></td>
                <td className="px-3 py-3 first:pl-4 align-middle"><ScoreBar job={j} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
