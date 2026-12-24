import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AddJobModal } from '../components/AddJobModal'
import { ContactMessageModal } from '../components/ContactsSection'
import { ImportJsonModal } from '../components/ImportJsonModal'
import { JobDetailsModal } from '../components/JobDetailsModal'
import { LetterModal } from '../components/LetterModal'
import { PromptModal } from '../components/PromptModal'
import { buildAnalyzeJobPrompt } from '../prompts/analyzeJob'
import { buildFindCompanyJobsPrompt } from '../prompts/findCompanyJobs'
import { buildFindContactsPrompt } from '../prompts/findContacts'
import { buildVerifyJobPrompt } from '../prompts/verifyJob'
import { buildTailorCvPrompt } from '../prompts/tailorCv'
import type { AtsReport } from '../utils/ats'
import type { PromptResult, TailoredCv } from '../types'
import { useStore } from './useStore'

interface UiApi {
  openJob: (id: string) => void
  openAddJob: (url?: string) => void
  openImport: (targetJobId?: string, targetCompanyId?: string) => void
  showPrompt: (result: PromptResult) => void
  analyzeJob: (jobId: string) => void
  verifyJob: (jobId: string) => void
  /** Prompt de CV adapté à une offre ; avec `previous`, prompt d'amélioration de ce CV. */
  tailorCv: (jobId: string, previous?: { cv: TailoredCv; report: AtsReport }) => void
  writeLetter: (jobId: string) => void
  /** Prompt de message de relance pour une offre ; sans entreprise connue, ouvre la fiche. */
  writeFollowUp: (jobId: string) => void
  searchCompanyJobs: (companyId: string) => void
  /** Prompt de recherche d'interlocuteurs dans une entreprise. */
  findContacts: (companyId: string) => void
}

const UiContext = createContext<UiApi | null>(null)

export function UiProvider({ children }: { children: ReactNode }) {
  const { data, markCompanySearched } = useStore()
  const [jobId, setJobId] = useState<string | null>(null)
  const [addJob, setAddJob] = useState<{ url: string } | null>(null)
  const [importTarget, setImportTarget] = useState<{ jobId?: string; companyId?: string } | null>(null)
  const [prompt, setPrompt] = useState<PromptResult | null>(null)
  const [letterJobId, setLetterJobId] = useState<string | null>(null)
  const [followUpJobId, setFollowUpJobId] = useState<string | null>(null)
  const [pendingAnalyze, setPendingAnalyze] = useState<string | null>(null)

  const api = useMemo<UiApi>(() => {
    const activeCriteria = () => data.criteria.find((c) => c.id === data.settings.activeCriteriaId) ?? data.criteria[0]
    return {
      openJob: setJobId,
      openAddJob: (url = '') => setAddJob({ url }),
      openImport: (targetJobId, targetCompanyId) => setImportTarget({ jobId: targetJobId, companyId: targetCompanyId }),
      showPrompt: setPrompt,
      analyzeJob(id) {
        const job = data.jobs.find((j) => j.id === id)
        if (!job) return
        const company = data.companies.find((c) => c.id === job.companyId)
        setPrompt({
          kind: 'analyzeJob',
          title: `Analyser avec Claude — ${job.title || company?.name || 'offre'}`,
          text: buildAnalyzeJobPrompt(data.profile, job, company),
          jobId: id,
        })
      },
      verifyJob(id) {
        const job = data.jobs.find((j) => j.id === id)
        if (!job) return
        const company = data.companies.find((c) => c.id === job.companyId)
        setPrompt({
          kind: 'verifyJob',
          title: `Vérifier — ${job.title || company?.name || job.url || 'offre'}`,
          text: buildVerifyJobPrompt(job, company),
          jobId: id,
        })
      },
      tailorCv(id, previous) {
        const job = data.jobs.find((j) => j.id === id)
        if (!job) return
        const company = data.companies.find((c) => c.id === job.companyId)
        setPrompt({
          kind: 'tailorCv',
          title: `${previous ? 'Améliorer le CV' : 'CV adapté'} — ${job.title || company?.name || 'offre'}`,
          text: buildTailorCvPrompt(data.profile, job, company, previous),
          jobId: id,
        })
      },
      writeLetter: setLetterJobId,
      writeFollowUp(id) {
        const job = data.jobs.find((j) => j.id === id)
        if (data.companies.some((c) => c.id === job?.companyId)) setFollowUpJobId(id)
        else setJobId(id)
      },
      searchCompanyJobs(companyId) {
        const company = data.companies.find((c) => c.id === companyId)
        if (!company) return
        setPrompt({
          kind: 'findCompanyJobs',
          title: `Nouvelles offres — ${company.name}`,
          text: buildFindCompanyJobsPrompt(company, data.profile, activeCriteria(), { known: { companies: data.companies, jobs: data.jobs } }),
          companyId,
        })
        void markCompanySearched(companyId).catch(() => undefined)
      },
      findContacts(companyId) {
        const company = data.companies.find((c) => c.id === companyId)
        if (!company) return
        setPrompt({
          kind: 'findContacts',
          title: `Interlocuteurs — ${company.name}`,
          text: buildFindContactsPrompt(company, data.profile, activeCriteria()),
          companyId,
        })
      },
    }
  }, [data, markCompanySearched])

  // Une offre tout juste créée n'apparaît dans `data` qu'au rendu suivant : on attend qu'elle y soit.
  useEffect(() => {
    if (pendingAnalyze && data.jobs.some((j) => j.id === pendingAnalyze)) {
      api.analyzeJob(pendingAnalyze)
      setPendingAnalyze(null)
    }
  }, [pendingAnalyze, data.jobs, api])

  const followUpJob = data.jobs.find((j) => j.id === followUpJobId)
  const followUpCompany = data.companies.find((c) => c.id === followUpJob?.companyId)

  return (
    <UiContext.Provider value={api}>
      {children}
      {jobId && (
        <JobDetailsModal
          jobId={jobId}
          onClose={() => setJobId(null)}
          onAnalyze={() => api.analyzeJob(jobId)}
          onLetter={() => setLetterJobId(jobId)}
          onVerify={() => api.verifyJob(jobId)}
          onCv={(previous) => api.tailorCv(jobId, previous)}
          onImport={() => setImportTarget({ jobId })}
        />
      )}
      {addJob && (
        <AddJobModal
          initialUrl={addJob.url}
          onClose={() => setAddJob(null)}
          onOpenExisting={(id) => {
            setAddJob(null)
            setJobId(id)
          }}
          onCreated={(id, analyze) => {
            setAddJob(null)
            if (analyze) setPendingAnalyze(id)
          }}
        />
      )}
      {letterJobId && <LetterModal jobId={letterJobId} onClose={() => setLetterJobId(null)} onImport={() => setImportTarget({ jobId: letterJobId })} />}
      {followUpJob && followUpCompany && (
        <ContactMessageModal
          company={followUpCompany}
          contact={followUpCompany.contacts.find((c) => c.name === followUpJob.application.contact.name)}
          initialKind="followup"
          initialJobId={followUpJob.id}
          onClose={() => setFollowUpJobId(null)}
        />
      )}
      {prompt && <PromptModal result={prompt} onClose={() => setPrompt(null)} onImport={() => setImportTarget({ jobId: prompt.jobId, companyId: prompt.companyId })} />}
      {importTarget && <ImportJsonModal targetJobId={importTarget.jobId} targetCompanyId={importTarget.companyId} onClose={() => setImportTarget(null)} />}
    </UiContext.Provider>
  )
}

export function useUi(): UiApi {
  const ctx = useContext(UiContext)
  if (!ctx) throw new Error('useUi doit être utilisé dans <UiProvider>')
  return ctx
}
