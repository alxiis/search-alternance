import { ExternalLink, FileText, FileUser, Import, Search, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ALL_STATUSES, CONTRACT_TYPES, STATUS_META, STUDY_LEVELS } from '../data/constants'
import { useStore } from '../hooks/useStore'
import { useToast } from '../hooks/useToast'
import { copyText } from '../lib/clipboard'
import type { JobAvailability, JobOffer, JobStatus, TailoredCv } from '../types'
import type { AtsReport } from '../utils/ats'
import { addDays, formatDate, today } from '../utils/dates'
import { cn } from '../utils/text'
import { offerSearchUrl } from '../utils/url'
import { ConfirmDialog } from './ConfirmDialog'
import { CvTab } from './CvTab'
import { EmptyState } from './EmptyState'
import { Modal } from './Modal'
import { AVAILABILITY_LABEL, AvailabilityBadge, ScoreBadge } from './ScoreBadge'
import { SelectField, TagInput, TextArea, TextField } from './fields'

interface Props {
  jobId: string
  onClose: () => void
  onAnalyze: () => void
  onLetter: () => void
  onVerify: () => void
  onCv: (previous?: { cv: TailoredCv; report: AtsReport }) => void
  onImport: () => void
}

type Tab = 'offer' | 'tracking' | 'analysis' | 'cv' | 'letters'
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'offer', label: 'Offre' },
  { id: 'tracking', label: 'Suivi' },
  { id: 'analysis', label: 'Analyse Claude' },
  { id: 'cv', label: 'CV adapté' },
  { id: 'letters', label: 'Lettres' },
]

function List({ title, items, tone }: { title: string; items: string[]; tone?: string }) {
  if (!items.length) return null
  return (
    <div>
      <h4 className="mb-1.5 text-sm font-semibold text-foreground">{title}</h4>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((i) => <li key={i} className={cn('rounded-md px-2 py-0.5 text-xs', tone ?? 'bg-muted text-foreground')}>{i}</li>)}
      </ul>
    </div>
  )
}

function Paragraph({ title, text }: { title: string; text: string }) {
  if (!text) return null
  return (
    <div>
      <h4 className="mb-1 text-sm font-semibold text-foreground">{title}</h4>
      <p className="whitespace-pre-line text-sm text-muted-foreground">{text}</p>
    </div>
  )
}

export function JobDetailsModal({ jobId, onClose, onAnalyze, onLetter, onVerify, onCv, onImport }: Props) {
  const { data, updateJob, setJobStatus, deleteJob } = useStore()
  const { notify } = useToast()
  const original = data.jobs.find((j) => j.id === jobId)
  const [draft, setDraft] = useState<JobOffer | null>(original ?? null)
  const [companyName, setCompanyName] = useState(() => data.companies.find((c) => c.id === original?.companyId)?.name ?? '')
  const [tab, setTab] = useState<Tab>('offer')
  const [confirm, setConfirm] = useState<'delete' | 'discard' | null>(null)

  const companyOf = (id: string | null | undefined) => data.companies.find((c) => c.id === id)?.name ?? ''

  // Un import (analyse, lettre, CV) ou l'onglet CV modifie l'offre pendant que la fiche est ouverte. On reprend les
  // nouvelles valeurs, sauf pour les champs que l'utilisateur est en train de modifier, puis on montre le résultat.
  const analyzedAt = original?.analysis?.analyzedAt
  const generatedAt = original?.coverLetters?.generatedAt
  const cvAt = original?.cv?.generatedAt
  const updatedAt = original?.updatedAt
  const stored = useRef(original)
  useEffect(() => {
    if (!original) return
    const previous = stored.current
    stored.current = original
    if (!previous) return setDraft(original)
    setDraft((cur) => {
      if (!cur) return original
      const next = { ...original } as Record<string, unknown>
      const before = previous as unknown as Record<string, unknown>
      const mine = cur as unknown as Record<string, unknown>
      for (const key of Object.keys(next)) {
        if (key !== 'updatedAt' && JSON.stringify(mine[key]) !== JSON.stringify(before[key])) next[key] = mine[key]
      }
      return next as unknown as JobOffer
    })
    if (original.companyId !== previous.companyId) setCompanyName(companyOf(original.companyId))
  }, [updatedAt])
  const seen = useRef({ analyzedAt, generatedAt, cvAt })
  useEffect(() => {
    if (analyzedAt && analyzedAt !== seen.current.analyzedAt) setTab('analysis')
    else if (cvAt && cvAt !== seen.current.cvAt) setTab('cv')
    else if (generatedAt && generatedAt !== seen.current.generatedAt) setTab('letters')
    seen.current = { analyzedAt, generatedAt, cvAt }
  }, [analyzedAt, generatedAt, cvAt])

  if (!original || !draft) return null

  const ownerCompany = data.companies.find((c) => c.id === original.companyId)
  const originalCompany = ownerCompany?.name ?? ''
  const companyContacts = ownerCompany?.contacts ?? []
  const dirty = JSON.stringify({ ...draft, updatedAt: '' }) !== JSON.stringify({ ...original, updatedAt: '' }) || companyName !== originalCompany
  const app = draft.application
  const set = <K extends keyof JobOffer>(key: K, value: JobOffer[K]) => setDraft({ ...draft, [key]: value })
  const setApp = (patch: Partial<JobOffer['application']>) => setDraft({ ...draft, application: { ...app, ...patch } })
  const setContact = (patch: Partial<JobOffer['application']['contact']>) => setApp({ contact: { ...app.contact, ...patch } })

  const save = async () => {
    try {
      const { status, id: _id, ...rest } = draft
      await updateJob(original.id, rest, companyName)
      if (status !== original.status) await setJobStatus(original.id, status)
      notify('Offre enregistrée.')
      onClose()
    } catch {
      /* déjà signalé */
    }
  }

  const requestClose = () => (dirty ? setConfirm('discard') : onClose())
  const copyLetter = async (text: string) => {
    const ok = await copyText(text)
    notify(ok ? 'Texte copié.' : 'Copie impossible.', ok ? 'success' : 'error')
  }

  const analysis = draft.analysis
  const letters = draft.coverLetters

  return (
    <>
      <Modal
        title={draft.title || 'Offre sans titre'}
        size="xl"
        onClose={requestClose}
        footer={
          <>
            <button className="btn-ghost mr-auto text-danger hover:bg-danger-soft" onClick={() => setConfirm('delete')}>
              <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
            </button>
            <button className="btn-secondary" onClick={requestClose}>Fermer</button>
            <button className="btn-primary" disabled={!dirty} onClick={() => void save()}>Enregistrer</button>
          </>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <ScoreBadge score={draft.compatibilityScore} estimated={!draft.analysis} />
          <AvailabilityBadge availability={draft.availability} verifiedAt={draft.verifiedAt} expiresAt={draft.expiresAt} showOpen />
          <span className="text-sm text-muted-foreground">{originalCompany || 'Entreprise inconnue'}</span>
          <div className="ml-auto flex flex-wrap gap-2">
            {draft.url ? (
              <a className="btn-secondary btn-sm" href={draft.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Voir l'offre
              </a>
            ) : (
              <a
                className="btn-secondary btn-sm"
                href={offerSearchUrl(draft, companyName)}
                target="_blank"
                rel="noopener noreferrer"
                title="Pas d'URL enregistrée : lancer une recherche web pour retrouver cette offre, puis collez son adresse dans l'onglet Offre"
              >
                <Search className="h-3.5 w-3.5" aria-hidden /> Chercher cette offre
              </a>
            )}
            <button className="btn-primary btn-sm" onClick={onAnalyze}><Sparkles className="h-3.5 w-3.5" aria-hidden /> Analyser avec Claude</button>
            <button className="btn-secondary btn-sm" onClick={() => (original.cv ? setTab('cv') : onCv())}><FileUser className="h-3.5 w-3.5" aria-hidden /> CV adapté</button>
            <button className="btn-secondary btn-sm" onClick={onLetter}><FileText className="h-3.5 w-3.5" aria-hidden /> Générer ma lettre</button>
            <button className="btn-secondary btn-sm" onClick={onVerify} title="Demander à Claude si l'annonce est toujours en ligne et fiable"><ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Vérifier l'annonce</button>
            <button className="btn-secondary btn-sm" onClick={onImport}><Import className="h-3.5 w-3.5" aria-hidden /> Importer résultat Claude</button>
          </div>
        </div>

        <div role="tablist" className="mb-5 flex gap-1 border-b border-border">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn('-mb-px border-b-2 px-3 py-2 text-sm font-medium', tab === t.id ? 'border-ring text-accent-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'offer' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Entreprise" value={companyName} onChange={setCompanyName} list="job-company-names" />
            <datalist id="job-company-names">{data.companies.map((c) => <option key={c.id} value={c.name} />)}</datalist>
            <TextField label="Poste" value={draft.title} onChange={(v) => set('title', v)} />
            <div className="sm:col-span-2"><TextField label="URL de l'offre" type="url" value={draft.url} onChange={(v) => set('url', v)} /></div>
            <TextField label="Localisation" value={draft.location} onChange={(v) => set('location', v)} />
            <SelectField label="Type de contrat" value={draft.contractType} onChange={(v) => set('contractType', v)} options={['', ...CONTRACT_TYPES]} />
            <TextField label="Début du contrat" value={draft.startDate} onChange={(v) => set('startDate', v)} placeholder="Ex. : septembre 2027" />
            <TextField label="Durée" value={draft.duration} onChange={(v) => set('duration', v)} placeholder="Ex. : 12 mois" />
            <TextField label="Rythme d'alternance" value={draft.rhythm} onChange={(v) => set('rhythm', v)} placeholder="Ex. : 3 semaines / 1 semaine" />
            <TextField label="Niveau d'études demandé" value={draft.studyLevel} onChange={(v) => set('studyLevel', v)} list="job-study-levels" />
            <datalist id="job-study-levels">{STUDY_LEVELS.map((l) => <option key={l} value={l} />)}</datalist>
            <TextField label="Date de publication" type="date" value={draft.publishedAt ?? ''} onChange={(v) => set('publishedAt', v || null)} />
            <TextField label="Date de découverte" type="date" value={draft.discoveredAt} onChange={(v) => set('discoveredAt', v || today())} />
            <TextField label="Date limite de l'annonce" type="date" value={draft.expiresAt ?? ''} onChange={(v) => set('expiresAt', v || null)} hint="Passée cette date, l'offre est marquée comme expirée." />
            <SelectField
              label="État de l'annonce"
              value={draft.availability}
              onChange={(v) => setDraft({ ...draft, availability: v as JobAvailability, verifiedAt: v ? today() : null })}
              options={(Object.keys(AVAILABILITY_LABEL) as JobAvailability[]).map((a) => ({ value: a, label: AVAILABILITY_LABEL[a] }))}
              hint={draft.verifiedAt ? `Vérifiée le ${formatDate(draft.verifiedAt)}.` : 'Mis à jour quand vous importez une vérification Claude.'}
            />
            <TextField label="Salaire" value={draft.salary} onChange={(v) => set('salary', v)} />
            <SelectField label="Statut" value={draft.status} onChange={(v) => set('status', v as JobStatus)} options={ALL_STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label }))} />
            <div className="sm:col-span-2"><TextArea label="Description de l'offre" rows={5} value={draft.description} onChange={(v) => set('description', v)} hint="Collez ici le texte de l'offre : il sera inclus dans le prompt d'analyse." /></div>
            <TagInput label="Compétences demandées" value={draft.skills} onChange={(v) => set('skills', v)} />
            <TagInput label="Exigences" value={draft.requirements} onChange={(v) => set('requirements', v)} />
            <div className="sm:col-span-2"><TextArea label="Notes" rows={3} value={draft.notes} onChange={(v) => set('notes', v)} /></div>
            {draft.matchReasons.length > 0 && (
              <div className="sm:col-span-2">
                <h4 className="mb-1 text-sm font-semibold text-foreground">Pourquoi cette offre (recherche Claude)</h4>
                <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">{draft.matchReasons.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            )}
          </div>
        )}

        {tab === 'tracking' && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Date de candidature" type="date" value={app.appliedAt ?? ''} onChange={(v) => setApp({ appliedAt: v || null })} />
              <TextField label="Dernier contact" type="date" value={app.lastContactAt ?? ''} onChange={(v) => setApp({ lastContactAt: v || null })} />
              <TextField label="Date de relance" type="date" value={app.followUpDate ?? ''} onChange={(v) => setApp({ followUpDate: v || null })} />
              <TextField label="Date d'entretien" type="date" value={app.interviewDate ?? ''} onChange={(v) => setApp({ interviewDate: v || null })} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Relance dans :</span>
              {[3, 7, 14].map((d) => (
                <button key={d} className="btn-secondary btn-sm" onClick={() => setApp({ followUpDate: addDays(today(), d) })}>{d} jours</button>
              ))}
              {app.followUpDate && <button className="btn-ghost btn-sm" onClick={() => setApp({ followUpDate: null })}>Effacer</button>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Prochaine action" value={app.nextAction} onChange={(v) => setApp({ nextAction: v })} />
              <TextField label="Réponse reçue" value={app.response} onChange={(v) => setApp({ response: v })} />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Contact RH</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Nom" value={app.contact.name} onChange={(v) => setContact({ name: v })} />
              <TextField label="Email" type="email" value={app.contact.email} onChange={(v) => setContact({ email: v })} />
              <TextField label="Téléphone" type="tel" value={app.contact.phone} onChange={(v) => setContact({ phone: v })} />
              <TextField label="LinkedIn du recruteur" type="url" value={app.contact.linkedin} onChange={(v) => setContact({ linkedin: v })} />
            </div>
            {companyContacts.length > 0 && (
              <div>
                <h4 className="mb-1.5 text-sm font-semibold text-foreground">Contacts déjà connus chez {originalCompany}</h4>
                <ul className="space-y-1.5">
                  {companyContacts.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                      <span className="min-w-0 text-foreground">{c.name}{c.role ? <span className="text-muted-foreground"> · {c.role}</span> : null}</span>
                      <button className="btn-secondary btn-sm" onClick={() => setContact({ name: c.name, email: c.email, phone: c.phone, linkedin: c.linkedin })}>Reprendre pour cette offre</button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === 'analysis' &&
          (analysis ? (
            <div className="space-y-5">
              <div className="flex items-center gap-4 rounded-xl bg-muted p-4">
                <ScoreBadge score={analysis.compatibilityScore} className="!px-4 !py-1.5 !text-lg" />
                <p className="text-xs text-muted-foreground">Score calculé par Claude lors de l'analyse du {formatDate(analysis.analyzedAt)}. L'application ne le recalcule pas.</p>
              </div>
              <Paragraph title="Explication du score" text={analysis.scoreExplanation} />
              <List title="Correspondances" items={analysis.matchingSkills} tone="bg-success-soft text-success-soft-foreground" />
              <List title="Compétences manquantes" items={analysis.missingSkills} tone="bg-danger-soft text-danger-soft-foreground" />
              <List title="Points forts" items={analysis.strengths} />
              <List title="Points faibles" items={analysis.weaknesses} />
              <List title="À mettre en avant" items={analysis.keyPoints} />
              <List title="Arguments de candidature" items={analysis.applicationArguments} />
              <Paragraph title="Activités de l'entreprise" text={analysis.companyInsights.activities} />
              <Paragraph title="Produits / services" text={analysis.companyInsights.products} />
              <Paragraph title="Projets récents" text={analysis.companyInsights.recentProjects} />
              <Paragraph title="Recommandation" text={analysis.recommendation} />
              {analysis.sources.length > 0 && (
                <div>
                  <h4 className="mb-1 text-sm font-semibold text-foreground">Sources</h4>
                  <ul className="space-y-0.5 text-xs">
                    {analysis.sources.map((s) => (
                      <li key={s} className="truncate">
                        {/^https?:\/\//.test(s) ? <a className="text-accent-foreground hover:underline" href={s} target="_blank" rel="noopener noreferrer">{s}</a> : s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <EmptyState icon={Sparkles} title="Pas encore d'analyse" description="Générez le prompt, faites-le analyser par Claude, puis importez son résultat JSON pour voir le score et les recommandations ici.">
              <button className="btn-primary" onClick={onAnalyze}>Analyser avec Claude</button>
              <button className="btn-secondary" onClick={onImport}>Importer résultat Claude</button>
            </EmptyState>
          ))}

        {tab === 'cv' && <CvTab job={original} company={ownerCompany} onPrompt={onCv} onImport={onImport} />}

        {tab === 'letters' &&
          (letters ? (
            <div className="space-y-5">
              {([['Lettre complète', letters.full], ['Version courte', letters.short], [`Email${letters.emailSubject ? ` — ${letters.emailSubject}` : ''}`, letters.email], ['Message LinkedIn', letters.linkedin]] as const).map(
                ([title, text]) =>
                  text && (
                    <div key={title}>
                      <div className="mb-1 flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
                        <button className="btn-secondary btn-sm" onClick={() => void copyLetter(text)}>Copier</button>
                      </div>
                      <p className="whitespace-pre-line rounded-lg bg-muted p-3 text-sm text-foreground">{text}</p>
                    </div>
                  ),
              )}
            </div>
          ) : (
            <EmptyState icon={FileText} title="Aucune lettre enregistrée" description="Générez le prompt de lettre, puis importez la réponse de Claude : elle sera conservée ici.">
              <button className="btn-primary" onClick={onLetter}>Générer ma lettre</button>
            </EmptyState>
          ))}
      </Modal>

      {confirm === 'delete' && (
        <ConfirmDialog
          title="Supprimer cette offre ?"
          message="L'offre et son suivi seront définitivement supprimés de ce navigateur."
          confirmLabel="Supprimer"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            void deleteJob(original.id).then(() => {
              notify('Offre supprimée.')
              onClose()
            })
          }}
        />
      )}
      {confirm === 'discard' && (
        <ConfirmDialog
          title="Abandonner les modifications ?"
          message="Vos changements non enregistrés seront perdus."
          confirmLabel="Abandonner"
          onCancel={() => setConfirm(null)}
          onConfirm={onClose}
        />
      )}
    </>
  )
}
