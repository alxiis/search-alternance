import { ArrowDown, ArrowUp, Briefcase, ChevronLeft, ChevronRight, FlaskConical, Import, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EmptyState } from '../components/EmptyState'
import { JobCard } from '../components/JobCard'
import { JobPanel } from '../components/JobPanel'
import { JobTable } from '../components/JobTable'
import { SearchFilters } from '../components/SearchFilters'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useStore } from '../hooks/useStore'
import { useToast } from '../hooks/useToast'
import { useUi } from '../hooks/useUi'
import { filterJobs, hasActiveFilters, inFocus, NO_FILTERS, sortJobs, type JobFilters, type JobFocus, type SortDir, type SortKey } from '../utils/jobFilters'
import { cn } from '../utils/text'

const PAGE_SIZE = 15

const FOCUSES: Array<{ id: JobFocus; label: string; count: string }> = [
  { id: '', label: 'Toutes les offres', count: 'text-foreground' },
  { id: 'todo', label: 'À traiter aujourd’hui', count: 'text-warning-soft-foreground' },
  { id: 'interview', label: 'En entretien', count: 'text-accent-foreground' },
  { id: 'analyze', label: 'À analyser', count: 'text-muted-foreground' },
]

const SORTS: Array<{ key: SortKey; label: string; dir: SortDir }> = [
  { key: 'next', label: 'Prochaine échéance', dir: 'asc' },
  { key: 'score', label: 'Compatibilité', dir: 'desc' },
  { key: 'discoveredAt', label: 'Date de découverte', dir: 'desc' },
  { key: 'publishedAt', label: 'Date de publication', dir: 'desc' },
  { key: 'lastActionAt', label: 'Dernière action', dir: 'desc' },
  { key: 'status', label: 'Étape', dir: 'asc' },
  { key: 'title', label: 'Poste', dir: 'asc' },
  { key: 'company', label: 'Entreprise', dir: 'asc' },
  { key: 'location', label: 'Lieu', dir: 'asc' },
]

export function JobsPage() {
  const { data, loadDemo } = useStore()
  const { notify } = useToast()
  const { openAddJob, openImport, openJob } = useUi()
  const [filters, setFilters] = useState<JobFilters>(NO_FILTERS)
  const [sortKey, setSortKey] = useState<SortKey>('next')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [page, setPage] = useState(0)
  const [chosenId, setChosenId] = useState<string | null>(null)
  // Le détail n'a sa place à côté de la liste que sur un écran large ; sinon, choisir une offre ouvre sa fiche.
  const wide = useMediaQuery('(min-width: 1280px)')

  const visible = useMemo(
    () => sortJobs(filterJobs(data.jobs, data.companies, filters), data.companies, sortKey, sortDir),
    [data.jobs, data.companies, filters, sortKey, sortDir],
  )
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const current = Math.min(page, pageCount - 1)
  const pageJobs = visible.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
  const names = new Map(data.companies.map((c) => [c.id, c.name]))
  const selected = pageJobs.find((j) => j.id === chosenId) ?? pageJobs[0]

  const applyFilters = (f: JobFilters) => { setFilters(f); setPage(0) }
  const sortBy = (key: SortKey) => {
    if (key === sortKey) return setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    setSortKey(key)
    setSortDir(SORTS.find((s) => s.key === key)?.dir ?? 'asc')
  }

  if (!data.jobs.length) {
    return (
      <div className="card">
        <EmptyState icon={Briefcase} title="Aucune offre pour l'instant" description="Collez l'URL d'une offre, importez le résultat d'une recherche Claude, ou chargez des données de démonstration pour tester.">
          <button className="btn-primary" onClick={() => openAddJob()}><Plus className="h-4 w-4" aria-hidden /> Ajouter une offre</button>
          <button className="btn-secondary" onClick={() => openImport()}><Import className="h-4 w-4" aria-hidden /> Importer résultat Claude</button>
          <button className="btn-secondary" onClick={() => void loadDemo().then(() => notify('Données de démonstration chargées.'))}><FlaskConical className="h-4 w-4" aria-hidden /> Données de démo</button>
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Raccourcis" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {FOCUSES.map((f) => {
          const on = filters.focus === f.id
          return (
            <button
              key={f.id || 'all'}
              aria-pressed={on}
              onClick={() => applyFilters({ ...filters, focus: f.id })}
              className={cn('flex min-h-14 items-center gap-3 rounded-lg border px-4 py-2 text-left transition-colors', on ? 'border-primary bg-accent' : 'border-border bg-card hover:border-input')}
            >
              <span className={cn('font-display text-2xl font-semibold tabular-nums', f.count)}>{data.jobs.filter((j) => inFocus(j, f.id)).length}</span>
              <span className="text-sm leading-tight text-foreground">{f.label}</span>
            </button>
          )
        })}
      </div>

      <SearchFilters filters={filters} companies={data.companies} onChange={applyFilters} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">{visible.length} offre{visible.length > 1 ? 's' : ''}{hasActiveFilters(filters) ? ` sur ${data.jobs.length}` : ''}</p>
        <div className="flex items-center gap-2">
          <label className="text-sm text-muted-foreground" htmlFor="jobs-sort">Trier par</label>
          <select id="jobs-sort" className="input w-auto" value={sortKey} onChange={(e) => sortBy(e.target.value as SortKey)}>
            {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <button className="icon-btn" onClick={() => sortBy(sortKey)} aria-label={sortDir === 'asc' ? 'Ordre croissant, inverser' : 'Ordre décroissant, inverser'}>
            {sortDir === 'asc' ? <ArrowUp className="h-4 w-4" aria-hidden /> : <ArrowDown className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card"><EmptyState icon={Briefcase} title="Aucun résultat" description="Aucune offre ne correspond à ces filtres.">
          <button className="btn-secondary" onClick={() => applyFilters(NO_FILTERS)}>Réinitialiser les filtres</button>
        </EmptyState></div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <div className="card hidden md:block">
              <JobTable jobs={pageJobs} companies={data.companies} selectedId={wide ? selected?.id : null} onSelect={wide ? setChosenId : openJob} sort={{ key: sortKey, dir: sortDir, onSort: sortBy }} />
            </div>
            <div className="grid gap-3 md:hidden">
              {pageJobs.map((j) => <JobCard key={j.id} job={j} companyName={names.get(j.companyId ?? '')} />)}
            </div>
            {pageCount > 1 && (
              <div className="mt-4 flex items-center justify-center gap-3">
                <button className="btn-secondary btn-sm" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Page précédente"><ChevronLeft className="h-4 w-4" /></button>
                <span className="text-sm text-muted-foreground">Page {current + 1} / {pageCount}</span>
                <button className="btn-secondary btn-sm" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)} aria-label="Page suivante"><ChevronRight className="h-4 w-4" /></button>
              </div>
            )}
          </div>
          {wide && selected && (
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
              <JobPanel key={selected.id} job={selected} company={data.companies.find((c) => c.id === selected.companyId)} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
