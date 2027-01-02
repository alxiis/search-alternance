import { AlertTriangle, Check, Copy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useCopyPrompt } from '../hooks/useCopyPrompt'
import { useStore } from '../hooks/useStore'
import { buildCompanyCvsPrompts, MAX_PROMPT_CHARS, SUGGESTED_BATCH } from '../prompts/companyCvs'
import type { Company, SearchCriteria } from '../types'
import { SelectField } from './fields'
import { Modal } from './Modal'

const BATCHES = [
  ...[5, SUGGESTED_BATCH, 20].map((n) => ({ value: String(n), label: `${n} au plus` })),
  { value: '0', label: 'Le plus possible' },
]

const size = (text: string): string => `${text.length.toLocaleString('fr-FR')} caractères`

/** Répartit les entreprises en plusieurs prompts complets, à copier un par un. */
export function CompanyPromptParts({ companies, criteria, onClose }: { companies: Company[]; criteria: SearchCriteria | undefined; onClose: () => void }) {
  const { data } = useStore()
  const copyPrompt = useCopyPrompt()
  const [batch, setBatch] = useState(String(SUGGESTED_BATCH))
  /** Textes déjà copiés : si une entreprise change entre-temps, son prompt redevient à copier. */
  const [copied, setCopied] = useState<ReadonlySet<string>>(new Set())
  const whole = useMemo(() => buildCompanyCvsPrompts(companies, data.jobs, criteria, { maxChars: Infinity })[0]?.text ?? '', [companies, data.jobs, criteria])
  const parts = useMemo(() => buildCompanyCvsPrompts(companies, data.jobs, criteria, { maxCompanies: Number(batch) || Infinity }), [companies, data.jobs, criteria, batch])

  /** Premier prompt qui reste à copier : le seul bouton mis en avant. */
  const next = parts.findIndex((p) => !copied.has(p.text))

  const copyPart = async (index: number, text: string) => {
    if (await copyPrompt(text, `Prompt ${index + 1} sur ${parts.length}`)) setCopied((done) => new Set(done).add(text))
  }

  return (
    <Modal
      title="Copier en plusieurs prompts"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={() => void copyPrompt(whole).then((ok) => ok && onClose())}>Tout copier en un seul prompt</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Fermer</button>
        </>
      }
    >
      {whole.length > MAX_PROMPT_CHARS && (
        <p className="mb-4 flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning-soft-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>Ce prompt est trop long pour un seul message ({companies.length} entreprise{companies.length > 1 ? 's' : ''}, {size(whole)}). Au-delà de {MAX_PROMPT_CHARS.toLocaleString('fr-FR')}, il risque d'être coupé.</span>
        </p>
      )}
      <p className="mb-4 text-sm text-muted-foreground">
        Chaque prompt ci-dessous est complet : il reprend les consignes et des entreprises entières, sans rien perdre. Collez chacun dans une nouvelle conversation Claude, avec votre CV original.
      </p>
      <div className="sm:w-60">
        <SelectField label="Entreprises par prompt" value={batch} onChange={setBatch} options={BATCHES} />
      </div>
      <ol className="mt-4 divide-y divide-border">
        {parts.map((part, i) => {
          const done = copied.has(part.text)
          return (
            <li key={part.companies[0]?.id ?? i} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-[14rem] flex-1">
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">Prompt {i + 1}</span>, {part.companies.length} entreprise{part.companies.length > 1 ? 's' : ''}, {size(part.text)}
                </p>
                <p className="line-clamp-2 text-sm text-foreground">{part.companies.map((c) => c.name).join(', ')}</p>
                {part.text.length > MAX_PROMPT_CHARS && (
                  <p className="text-sm text-warning-soft-foreground">Cette entreprise dépasse à elle seule la taille conseillée. Vérifiez que Claude a bien lu jusqu'à « Fin des données ».</p>
                )}
              </div>
              <button type="button" className={i === next ? 'btn-primary' : 'btn-secondary'} aria-label={`${done ? 'Copié, copier à nouveau' : 'Copier'} le prompt ${i + 1} sur ${parts.length}`} onClick={() => void copyPart(i, part.text)}>
                {done ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />} {done ? 'Copié' : 'Copier'}
              </button>
            </li>
          )
        })}
      </ol>
    </Modal>
  )
}
