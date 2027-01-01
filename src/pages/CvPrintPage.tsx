import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CvDocument } from '../components/CvDocument'
import { useStore } from '../hooks/useStore'
import { cvContact, cvFilename } from '../services/cvExport'

/**
 * Page d'impression du CV, hors de la mise en page de l'application : « Enregistrer au format PDF » dans la fenêtre
 * d'impression du navigateur produit un PDF dont le texte reste lisible par les ATS.
 */
export function CvPrintPage() {
  const { jobId } = useParams()
  const [params] = useSearchParams()
  const { data } = useStore()
  const job = data.jobs.find((j) => j.id === jobId)
  const company = data.companies.find((c) => c.id === job?.companyId)
  const contact = cvContact(data.profile)
  const auto = params.get('print') === '1'

  // Le nom du fichier PDF proposé par le navigateur reprend le titre de la page.
  useEffect(() => {
    const previous = document.title
    document.title = cvFilename(contact, company?.name ?? '', 'pdf').replace(/\.pdf$/, '')
    return () => {
      document.title = previous
    }
  }, [contact, company?.name])

  useEffect(() => {
    if (auto && job?.cv) {
      const timer = setTimeout(() => window.print(), 300)
      return () => clearTimeout(timer)
    }
  }, [auto, job?.cv])

  if (!job?.cv) {
    return (
      <div className="p-8 text-sm text-muted-foreground">
        Aucun CV adapté pour cette offre. <Link to="/offres" className="text-accent-foreground underline">Retour aux offres</Link>
      </div>
    )
  }

  return (
    <div className="cv-print-page min-h-screen bg-muted py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center gap-2 px-4 print:hidden">
        <Link to="/offres" className="btn-ghost"><ArrowLeft className="h-4 w-4" aria-hidden /> Retour</Link>
        <p className="text-sm text-muted-foreground">Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF », format A4, marges par défaut, sans en-têtes ni pieds de page.</p>
        <button className="btn-primary ml-auto" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden /> Imprimer / PDF</button>
      </div>
      <div className="mx-auto max-w-[210mm] bg-white px-[14mm] py-[12mm] shadow-lg print:max-w-none print:p-0 print:shadow-none">
        <CvDocument cv={job.cv} contact={contact} />
      </div>
    </div>
  )
}
