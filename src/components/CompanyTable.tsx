import { ExternalLink, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SENT_STATUSES } from '../data/constants'
import type { Company, JobOffer } from '../types'
import { formatDate } from '../utils/dates'
import { cn } from '../utils/text'
import { ProspectStatusSelect } from './ProspectStatusSelect'

function ExtLink({ url, label }: { url: string; label: string }) {
  if (!url) return <span className="text-muted-foreground">—</span>
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent-foreground hover:underline">
      {label} <ExternalLink className="h-3 w-3" aria-hidden />
    </a>
  )
}

interface Selection {
  ids: ReadonlySet<string>
  onToggle: (id: string) => void
  onToggleAll: () => void
}

/** Case à cocher, avec une zone de clic plus large que la case elle-même. */
function Tick({ label, checked, partial = false, onChange }: { label: string; checked: boolean; partial?: boolean; onChange: () => void }) {
  return (
    <label className="grid h-8 w-8 cursor-pointer place-items-center">
      <input type="checkbox" className="h-4 w-4 cursor-pointer rounded border-input accent-[var(--primary)]" aria-label={label} checked={checked} ref={(el) => { if (el) el.indeterminate = partial }} onChange={onChange} />
    </label>
  )
}

/** Liste des entreprises. Les lignes cochées sont celles du prompt pour Claude. */
export function CompanyTable({ companies, jobs, selection }: { companies: Company[]; jobs: JobOffer[]; selection: Selection }) {
  const ticked = companies.filter((c) => selection.ids.has(c.id)).length
  const tick = (c: Company) => <Tick label={`Inclure ${c.name} dans le prompt`} checked={selection.ids.has(c.id)} onChange={() => selection.onToggle(c.id)} />
  const counts = (c: Company) => {
    const own = jobs.filter((j) => j.companyId === c.id)
    return { offers: own.length, sent: own.filter((j) => SENT_STATUSES.includes(j.status)).length }
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[1100px] text-sm">
          <thead className="border-b border-border text-sm text-muted-foreground">
            <tr>
              <th scope="col" className="w-10 pl-2">
                <Tick label="Cocher toutes les entreprises affichées" checked={ticked === companies.length} partial={ticked > 0 && ticked < companies.length} onChange={selection.onToggleAll} />
              </th>
              {['Entreprise', 'Prospection', 'Secteur', 'Lieu', 'Site', 'Recrutement', 'Contacts', 'Offres', 'Candidatures', 'Dernière recherche', 'Notes'].map((h) => (
                <th key={h} scope="col" className="px-3 py-2.5 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {companies.map((c) => {
              const { offers, sent } = counts(c)
              return (
                <tr key={c.id} className={cn('transition-colors', selection.ids.has(c.id) ? 'bg-accent' : 'hover:bg-muted/50')}>
                  <td className="pl-2">{tick(c)}</td>
                  <td className="px-3 py-2.5"><Link to={`/entreprises/${c.id}`} className="font-medium text-accent-foreground hover:underline">{c.name}</Link></td>
                  <td className="px-3 py-2.5"><ProspectStatusSelect company={c} /></td>
                  <td className="px-3 py-2.5 text-muted-foreground">{c.sector || '—'}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">{c.location || '—'}</td>
                  <td className="px-3 py-2.5"><ExtLink url={c.website} label="Site" /></td>
                  <td className="px-3 py-2.5"><ExtLink url={c.careersUrl} label="Carrières" /></td>
                  <td className="px-3 py-2.5 tabular-nums">{c.contacts.length}</td>
                  <td className="px-3 py-2.5 tabular-nums">{offers}</td>
                  <td className="px-3 py-2.5 tabular-nums">{sent}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">{formatDate(c.lastSearchAt)}</td>
                  <td className="max-w-[220px] truncate px-3 py-2.5 text-muted-foreground" title={c.notes}>{c.notes || '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {companies.map((c) => {
          const { offers, sent } = counts(c)
          return (
            <li key={c.id} className={cn('flex gap-2 py-4 pl-2 pr-4', selection.ids.has(c.id) && 'bg-accent')}>
              {/* La case est alignée sur le nom de l'entreprise. */}
              <div className="-mt-1 shrink-0">{tick(c)}</div>
              <div className="min-w-0 flex-1">
                <Link to={`/entreprises/${c.id}`} className="font-semibold text-accent-foreground hover:underline">{c.name}</Link>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                  {c.sector && <span>{c.sector}</span>}
                  {c.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden />{c.location}</span>}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <ProspectStatusSelect company={c} />
                  <span className="text-muted-foreground">{offers} offre{offers > 1 ? 's' : ''} · {sent} candidature{sent > 1 ? 's' : ''} · {c.contacts.length} contact{c.contacts.length > 1 ? 's' : ''}</span>
                  {c.website && <ExtLink url={c.website} label="Site" />}
                  {c.careersUrl && <ExtLink url={c.careersUrl} label="Carrières" />}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
