import { Check, Copy, FileDown, FileText, Import, Loader2, Pencil, Plus, Printer, ShieldCheck, Sparkles, SpellCheck, Trash2, TriangleAlert, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { TONE_BADGE } from '../data/tones'
import { useStore } from '../hooks/useStore'
import { useToast } from '../hooks/useToast'
import { copyText } from '../lib/clipboard'
import { cvContact, cvFilename, cvToText, downloadCvDocx } from '../services/cvExport'
import { applySpellFix, checkCvSpelling, shiftIssues, type SpellIssue } from '../services/spellcheck'
import type { Company, CvKeyword, JobOffer, TailoredCv } from '../types'
import { ATS_TARGET, computeAts, type AtsReport } from '../utils/ats'
import { formatDate } from '../utils/dates'
import { cn, normalizeText } from '../utils/text'
import { ConfirmDialog } from './ConfirmDialog'
import { CvDocument } from './CvDocument'
import { CvEditor } from './CvEditor'
import { EmptyState } from './EmptyState'

interface Props {
  job: JobOffer
  company: Company | undefined
  /** Prompt de génération (sans argument) ou d'amélioration (avec le CV actuel et son rapport). */
  onPrompt: (previous?: { cv: TailoredCv; report: AtsReport }) => void
  onImport: () => void
}

export function scoreToneClass(score: number): string {
  return TONE_BADGE[score >= ATS_TARGET ? 'emerald' : score >= 60 ? 'amber' : 'rose']
}

function AtsPanel({ report, onAddKeyword, onConfirm, confirmed }: {
  report: AtsReport
  onAddKeyword: (k: CvKeyword) => void
  onConfirm: (term: string) => void
  confirmed: (term: string) => boolean
}) {
  const [term, setTerm] = useState('')
  const [preferred, setPreferred] = useState(false)
  const found = report.keywords.filter((k) => k.found)
  const missing = report.keywords.filter((k) => !k.found).sort((a, b) => Number(b.importance === 'required') - Number(a.importance === 'required'))

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!term.trim()) return
    onAddKeyword({ term: term.trim(), variants: [], importance: preferred ? 'preferred' : 'required' })
    setTerm('')
  }

  return (
    <section className="card space-y-4 p-4" aria-label="Score ATS">
      <div className="flex flex-wrap items-center gap-4">
        <div className={cn('flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full text-center', report.score === null ? 'bg-muted text-muted-foreground' : scoreToneClass(report.score))}>
          <span className="text-xl font-bold tabular-nums leading-none">{report.score ?? '—'}</span>
          {report.score !== null && <span className="text-[10px] font-medium">/ 100</span>}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">
            {report.score === null ? 'Score indisponible' : report.score >= ATS_TARGET ? `Au-dessus du seuil de ${ATS_TARGET} %` : `Sous le seuil de ${ATS_TARGET} %`}
          </p>
          <p className="text-xs text-muted-foreground">
            Estimation calculée par l'application sur le texte du CV : il n'existe pas de score ATS universel, mais tous les logiciels de tri vérifient ces mêmes points.
          </p>
        </div>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {report.checks.map((c) => (
          <li key={c.id} className="rounded-lg bg-muted px-3 py-2 text-xs">
            <p className="flex items-center justify-between gap-2 font-medium text-foreground">
              {c.label}
              <span className={cn('tabular-nums', c.points >= c.max ? 'text-success' : 'text-muted-foreground')}>{Math.round(c.points)} / {c.max}</span>
            </p>
            <p className="mt-0.5 text-muted-foreground">{c.detail}</p>
          </li>
        ))}
      </ul>

      {missing.length > 0 && (
        <div>
          <h4 className="mb-1.5 text-sm font-semibold text-foreground">Mots-clés absents du CV ({missing.length})</h4>
          <p className="mb-2 text-xs text-muted-foreground">
            Ne les ajoutez que s'ils sont vrais. « Je maîtrise » enregistre la compétence dans votre profil : elle servira pour cette offre et toutes les suivantes.
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {missing.map((k) => (
              <li key={k.term} className={cn('inline-flex items-center gap-1 rounded-md py-0.5 pl-2 pr-1 text-xs', TONE_BADGE.rose)}>
                {k.term}
                {k.importance === 'required' && <span className="font-semibold" title="Exigé par l'offre">*</span>}
                {confirmed(k.term) ? (
                  <span className="ml-1 inline-flex items-center gap-0.5 rounded bg-white/60 px-1 text-[10px] font-medium text-foreground dark:bg-black/30"><Check className="h-3 w-3" aria-hidden /> au profil</span>
                ) : (
                  <button className="ml-1 rounded bg-white/60 px-1 text-[10px] font-medium text-foreground hover:bg-white dark:bg-black/30 dark:hover:bg-black/50" onClick={() => onConfirm(k.term)} title="Ajouter cette compétence à mon profil">
                    Je maîtrise
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-muted-foreground">* exigé par l'offre</p>
        </div>
      )}

      {found.length > 0 && (
        <div>
          <h4 className="mb-1.5 text-sm font-semibold text-foreground">Mots-clés présents ({found.length})</h4>
          <ul className="flex flex-wrap gap-1.5">
            {found.map((k) => (
              <li
                key={k.term}
                className={cn('rounded-md px-2 py-0.5 text-xs', k.inContext ? TONE_BADGE.emerald : TONE_BADGE.lime)}
                title={k.inContext ? `Employé en contexte (${k.count} fois)` : 'Présent seulement dans la liste de compétences : à illustrer dans une expérience ou un projet'}
              >
                {k.term}{k.inContext ? '' : ' (liste seule)'}
              </li>
            ))}
          </ul>
        </div>
      )}

      {report.overused.length > 0 && (
        <p className="flex items-start gap-2 text-xs text-warning-soft-foreground">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> Répétés plus de 6 fois, ce qui peut passer pour du bourrage : {report.overused.join(', ')}.
        </p>
      )}

      <form className="flex flex-wrap items-center gap-2 border-t border-border pt-3" onSubmit={add}>
        <label htmlFor="cv-keyword" className="text-xs text-muted-foreground">Un mot-clé de l'offre manque à l'analyse ?</label>
        <input id="cv-keyword" className="input h-8 min-h-8 w-48 py-1 text-xs" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Ex. : Kubernetes" />
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          <input type="checkbox" className="h-3.5 w-3.5 accent-[var(--primary)]" checked={preferred} onChange={(e) => setPreferred(e.target.checked)} /> simplement apprécié
        </label>
        <button type="submit" className="btn-secondary btn-sm" disabled={!term.trim()}><Plus className="h-3.5 w-3.5" aria-hidden /> Ajouter</button>
      </form>
    </section>
  )
}

function SpellPanel({ issues, onFix, onIgnore, onClose }: { issues: SpellIssue[]; onFix: (i: SpellIssue, r: string) => void; onIgnore: (i: SpellIssue) => void; onClose: () => void }) {
  return (
    <section className="card p-4" aria-label="Orthographe">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-foreground">{issues.length ? `Orthographe et grammaire : ${issues.length} point${issues.length > 1 ? 's' : ''} à vérifier` : 'Aucune faute détectée'}</h4>
        <button className="btn-ghost h-8 w-8 px-0" onClick={onClose} aria-label="Fermer la vérification"><X className="h-4 w-4" /></button>
      </div>
      <ul className="space-y-2">
        {issues.map((i) => (
          <li key={i.id} className="rounded-lg bg-muted px-3 py-2 text-xs">
            <p className="text-muted-foreground">
              {i.context.slice(Math.max(0, i.offset - 40), i.offset)}
              <mark className="rounded bg-danger-soft px-0.5 text-danger-soft-foreground">{i.original}</mark>
              {i.context.slice(i.offset + i.length, i.offset + i.length + 40)}
            </p>
            <p className="mt-1 text-foreground">{i.message}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {i.replacements.map((r) => <button key={r} className="btn-secondary btn-sm" onClick={() => onFix(i, r)}>Remplacer par « {r} »</button>)}
              <button className="btn-ghost btn-sm" onClick={() => onIgnore(i)}>Ignorer</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Onglet « CV » d'une offre : génération via Claude, score ATS, retouches, correction et exports. */
export function CvTab({ job, company, onPrompt, onImport }: Props) {
  const { data, updateJob, addProfileSkills } = useStore()
  const { notify } = useToast()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [spell, setSpell] = useState<SpellIssue[] | null>(null)
  const [checking, setChecking] = useState(false)
  const [busy, setBusy] = useState(false)
  const { profile } = data
  const cv = job.cv
  const contact = cvContact(profile)
  const report = useMemo(() => (cv ? computeAts(cv, job, profile) : null), [cv, job, profile])
  const knownSkills = useMemo(() => new Set([...profile.skills, ...profile.technologies].map(normalizeText)), [profile.skills, profile.technologies])

  const save = async (next: TailoredCv) => {
    try {
      await updateJob(job.id, { cv: next })
    } catch {
      /* déjà signalé par le store */
    }
  }

  if (!cv || !report) {
    const thin = !profile.cvText.trim() && !profile.experiences.trim() && !profile.projects.trim()
    return (
      <div className="space-y-4">
        {thin && (
          <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3 text-sm text-warning-soft-foreground">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>Votre profil ne contient ni CV, ni expériences, ni projets : Claude n'aura rien à adapter. <Link to="/profil" className="font-medium underline">Complétez votre profil</Link> ou extrayez-y le texte de votre CV en PDF.</p>
          </div>
        )}
        <EmptyState
          icon={FileText}
          title="Pas encore de CV adapté à cette offre"
          description={`Claude réécrit votre CV de base avec le vocabulaire de l'offre, sans rien inventer. Après l'import, l'application calcule le score ATS : l'objectif est d'atteindre ${ATS_TARGET} % au moins.`}
        >
          <button className="btn-primary" onClick={() => onPrompt()}><Sparkles className="h-4 w-4" aria-hidden /> Générer mon CV adapté</button>
          <button className="btn-secondary" onClick={onImport}><Import className="h-4 w-4" aria-hidden /> Importer le CV de Claude</button>
        </EmptyState>
      </div>
    )
  }

  if (editing) {
    return (
      <CvEditor
        initial={cv}
        onCancel={() => setEditing(false)}
        onSave={(next) => {
          void save(next).then(() => notify('CV enregistré.'))
          setEditing(false)
        }}
      />
    )
  }

  const confirmSkill = (term: string) => {
    void addProfileSkills([term])
      .then(() => notify(`« ${term} » ajouté à votre profil. Lancez « Améliorer avec Claude » pour l'intégrer au CV.`))
      .catch(() => undefined)
  }

  const runSpellcheck = async () => {
    setChecking(true)
    try {
      setSpell(await checkCvSpelling(cv, [profile.school, profile.education, profile.city, company?.name ?? '', ...profile.skills, ...profile.technologies]))
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Vérification impossible.', 'error')
    } finally {
      setChecking(false)
    }
  }

  const fix = (issue: SpellIssue, replacement: string) => {
    const next = applySpellFix(cv, issue, replacement)
    if (!next) {
      notify('Ce texte a changé depuis la vérification : relancez-la.', 'info')
      return
    }
    void save(next)
    setSpell((cur) => (cur ? shiftIssues(cur, issue, replacement) : cur))
  }

  const exportDocx = async () => {
    setBusy(true)
    try {
      await downloadCvDocx(cv, contact, cvFilename(contact, company?.name ?? '', 'docx'))
      notify('CV exporté au format Word.')
    } catch (e) {
      notify(`Export impossible : ${e instanceof Error ? e.message : 'erreur inconnue'}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const below = report.score !== null && report.score < ATS_TARGET
  const missingRequired = report.keywords.filter((k) => !k.found && k.importance === 'required')
  const unconfirmed = missingRequired.filter((k) => !knownSkills.has(normalizeText(k.term)))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-xs text-muted-foreground">Version {cv.revision} · générée le {formatDate(cv.generatedAt)}</p>
        <button className="btn-primary btn-sm" onClick={() => window.open(`#/cv/${job.id}?print=1`, '_blank', 'noopener')}><Printer className="h-3.5 w-3.5" aria-hidden /> PDF</button>
        <button className="btn-secondary btn-sm" disabled={busy} onClick={() => void exportDocx()}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileDown className="h-3.5 w-3.5" aria-hidden />} Word</button>
        <button className="btn-secondary btn-sm" onClick={() => void copyText(cvToText(cv, contact)).then((ok) => notify(ok ? 'CV copié en texte brut, prêt à coller dans un formulaire.' : 'Copie impossible.', ok ? 'success' : 'error'))}>
          <Copy className="h-3.5 w-3.5" aria-hidden /> Texte
        </button>
        <button className="btn-secondary btn-sm" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" aria-hidden /> Modifier</button>
        <button className="btn-secondary btn-sm" disabled={checking} onClick={() => void runSpellcheck()} title="Envoie le texte du CV, sans vos coordonnées, au service LanguageTool">
          {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <SpellCheck className="h-3.5 w-3.5" aria-hidden />} Orthographe
        </button>
        <button className="btn-ghost btn-sm text-danger hover:bg-danger-soft" onClick={() => setConfirmDelete(true)} aria-label="Supprimer ce CV"><Trash2 className="h-3.5 w-3.5" /></button>
      </div>

      {below && (
        <div className="flex flex-wrap items-start gap-3 rounded-lg border border-warning/30 bg-warning-soft p-3 text-sm text-warning-soft-foreground">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-medium">Score sous {ATS_TARGET} % : demandez une version améliorée à Claude.</p>
            <p className="mt-0.5 text-xs">
              Le prompt reprend ce CV, les mots-clés manquants et les points faibles ci-dessous.
              {unconfirmed.length > 0 && ` Confirmez d'abord ceux que vous maîtrisez (${unconfirmed.slice(0, 4).map((k) => k.term).join(', ')}${unconfirmed.length > 4 ? '…' : ''}) : Claude n'ajoutera pas une compétence absente de votre profil, et le score peut alors rester sous le seuil si l'offre exige ce que vous n'avez pas encore.`}
            </p>
          </div>
          <button className="btn-primary btn-sm" onClick={() => onPrompt({ cv, report })}><Sparkles className="h-3.5 w-3.5" aria-hidden /> Améliorer avec Claude</button>
        </div>
      )}

      <AtsPanel
        report={report}
        confirmed={(term) => knownSkills.has(normalizeText(term))}
        onConfirm={confirmSkill}
        onAddKeyword={(k) => {
          if (cv.keywords.some((x) => normalizeText(x.term) === normalizeText(k.term))) return notify('Ce mot-clé est déjà pris en compte.', 'info')
          void save({ ...cv, keywords: [...cv.keywords, k] })
        }}
      />

      {spell && <SpellPanel issues={spell} onFix={fix} onIgnore={(i) => setSpell((cur) => (cur ? cur.filter((x) => x.id !== i.id) : cur))} onClose={() => setSpell(null)} />}

      {(cv.toConfirm.length > 0 || cv.changes.length > 0) && (
        <div className="grid gap-3 md:grid-cols-2">
          {cv.toConfirm.length > 0 && (
            <div className="rounded-lg border border-warning/30 bg-warning-soft p-3 text-sm text-warning-soft-foreground">
              <h4 className="mb-1 font-semibold">À vérifier avant d'envoyer</h4>
              <ul className="list-disc space-y-0.5 pl-5 text-xs">{cv.toConfirm.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          )}
          {cv.changes.length > 0 && (
            <details className="rounded-lg border border-border p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-foreground">Ce que Claude a adapté ({cv.changes.length})</summary>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">{cv.changes.map((t) => <li key={t}>{t}</li>)}</ul>
            </details>
          )}
        </div>
      )}

      {JSON.stringify(cv).includes('[à compléter]') && (
        <p className="flex items-start gap-2 text-xs text-warning-soft-foreground">
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> Le CV contient encore « [à compléter] » : remplacez-le avec « Modifier » ou supprimez la ligne avant d'envoyer.
        </p>
      )}
      {(!profile.email || !profile.phone) && (
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> Vos coordonnées viennent de votre profil et ne sont jamais envoyées à Claude. <Link to="/profil" className="underline">Ajoutez votre e-mail et votre téléphone</Link>.
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-border bg-muted/50 p-3 sm:p-5">
        <div className="mx-auto max-w-[210mm] bg-white px-6 py-7 shadow-md sm:px-10">
          <CvDocument cv={cv} contact={contact} />
        </div>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Supprimer ce CV adapté ?"
          message="Le CV généré pour cette offre sera supprimé. Votre profil et votre CV de base ne changent pas."
          confirmLabel="Supprimer"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false)
            void updateJob(job.id, { cv: null }).then(() => notify('CV supprimé.')).catch(() => undefined)
          }}
        />
      )}
    </div>
  )
}
