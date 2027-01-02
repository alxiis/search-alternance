import { Copy } from 'lucide-react'
import { useState } from 'react'
import { useCopyPrompt } from '../hooks/useCopyPrompt'
import { useStore } from '../hooks/useStore'
import { buildCompanyCvsPrompts, MAX_PROMPT_CHARS, SUGGESTED_BATCH } from '../prompts/companyCvs'
import type { Company } from '../types'
import { CompanyPromptParts } from './CompanyPromptParts'

interface Props {
  /** Entreprises incluses dans le prompt. */
  companies: Company[]
  /** D'où vient leur nombre : toute la liste, les lignes affichées ou les lignes cochées. */
  note: string
  handledCount: number
  excludeHandled: boolean
  onExcludeHandled: (exclude: boolean) => void
  /** Absent si aucune ligne n'est cochée. */
  onClear?: () => void
}

const LINK = 'font-medium text-accent-foreground underline underline-offset-2 hover:no-underline'

/** En tête de la liste des entreprises : ce que contient le prompt, et le bouton qui le copie en un clic. */
export function CompanyPromptBar({ companies, note, handledCount, excludeHandled, onExcludeHandled, onClear }: Props) {
  const { data } = useStore()
  const copyPrompt = useCopyPrompt()
  const [splitting, setSplitting] = useState(false)
  const criteria = data.criteria.find((c) => c.id === data.settings.activeCriteriaId) ?? data.criteria[0]
  const count = companies.length

  const copy = () => {
    const text = buildCompanyCvsPrompts(companies, data.jobs, criteria, { maxChars: Infinity })[0]?.text ?? ''
    if (text.length > MAX_PROMPT_CHARS) setSplitting(true)
    else void copyPrompt(text)
  }

  return (
    <>
      {/* Sur grand écran, la barre reste sous l'en-tête : le compteur et le bouton suivent pendant qu'on coche une longue liste. */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-t-xl border-b border-border bg-card px-4 py-3 md:sticky md:top-16 md:z-10">
        <div className="flex-1 max-xl:basis-full">
          <p className="font-semibold text-foreground" data-prompt-count aria-live="polite">
            {count ? <span className="font-display text-2xl tabular-nums">{count}</span> : 'Aucune'} entreprise{count > 1 ? 's' : ''} dans le prompt
          </p>
          <p className="text-sm text-muted-foreground">
            {note}{onClear && <> <button type="button" className={LINK} onClick={onClear}>Tout décocher</button></>}
          </p>
          {count > SUGGESTED_BATCH && (
            <p className="text-sm text-muted-foreground">
              Soit {count} CV à la suite. <button type="button" className={LINK} onClick={() => setSplitting(true)}>Découper en plusieurs prompts</button>
            </p>
          )}
        </div>
        <label className="flex min-h-8 items-center gap-2 text-sm text-muted-foreground" title="Contactée, sans suite, ou candidature prête ou envoyée, et aucune offre qui attend encore">
          <input type="checkbox" className="h-4 w-4 rounded border-input accent-[var(--primary)]" checked={excludeHandled} onChange={(e) => onExcludeHandled(e.target.checked)} />
          Exclure les déjà traitées ({handledCount})
        </label>
        <button type="button" className="btn-primary max-sm:w-full" disabled={!count} onClick={copy}>
          <Copy className="h-4 w-4" aria-hidden /> Copier le prompt pour Claude
        </button>
      </div>
      {splitting && <CompanyPromptParts companies={companies} criteria={criteria} onClose={() => setSplitting(false)} />}
    </>
  )
}
