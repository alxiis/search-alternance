import { FileSearch, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { CONTRACT_TYPES, STUDY_LEVELS } from '../data/constants'
import { useAutosave } from '../hooks/useAutosave'
import { useStore } from '../hooks/useStore'
import { useToast } from '../hooks/useToast'
import { extractPdfText } from '../services/pdfText'
import type { Profile } from '../types'
import { SaveIndicator } from './SaveIndicator'
import { NumberField, SelectField, TagInput, TextArea, TextField } from './fields'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 font-semibold text-foreground">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

export function ProfileForm() {
  const { data, saveProfile } = useStore()
  const { notify } = useToast()
  const [p, setP] = useState<Profile>(data.profile)
  const [extracting, setExtracting] = useState(false)
  const cvFile = data.files.find((f) => f.id === 'cv')

  const extractCv = async () => {
    if (!cvFile) return
    if (p.cvText.trim() && !window.confirm('Remplacer le texte actuel du CV par celui extrait du PDF ?')) return
    setExtracting(true)
    try {
      const text = await extractPdfText(cvFile.blob)
      if (!text) {
        notify("Aucun texte trouvé dans ce PDF : c'est sans doute une image (CV scanné ou exporté en image). Collez le texte à la main.", 'error')
        return
      }
      set('cvText', text)
      notify('Texte du CV extrait. Relisez-le : la mise en page en colonnes peut mélanger certaines lignes.')
    } catch (e) {
      notify(`Lecture du PDF impossible : ${e instanceof Error ? e.message : 'erreur inconnue'}`, 'error')
    } finally {
      setExtracting(false)
    }
  }
  const saveState = useAutosave(p, saveProfile)
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setP((cur) => ({ ...cur, [key]: value }))
  const full = 'sm:col-span-2'

  return (
    <div className="space-y-6">
      <div className="flex justify-end"><SaveIndicator state={saveState} /></div>

      <Section title="Identité et recherche">
        <TextField label="Prénom" value={p.firstName} onChange={(v) => set('firstName', v)} />
        <TextField label="Nom" value={p.lastName} onChange={(v) => set('lastName', v)} />
        <TextField label="Formation" value={p.education} onChange={(v) => set('education', v)} placeholder="Ex. : Bachelor Développement web" />
        <TextField label="École / établissement" value={p.school} onChange={(v) => set('school', v)} hint="Sert à retrouver d'anciens élèves dans les entreprises visées." />
        <SelectField label="Niveau d'études" value={p.studyLevel} onChange={(v) => set('studyLevel', v)} options={['', ...STUDY_LEVELS]} />
        <TextField label="E-mail" type="email" value={p.email} onChange={(v) => set('email', v)} hint="Affiché en tête de vos CV adaptés. Jamais inclus dans les prompts." />
        <TextField label="Téléphone" type="tel" value={p.phone} onChange={(v) => set('phone', v)} hint="Idem : reste dans ce navigateur." />
        <TextField label="Ville" value={p.city} onChange={(v) => set('city', v)} />
        <NumberField label="Rayon de mobilité (km)" value={p.mobilityRadiusKm} onChange={(v) => set('mobilityRadiusKm', v)} />
        <div className={full}><TextField label="Recherche principale" value={p.mainSearch} onChange={(v) => set('mainSearch', v)} placeholder="Ex. : Alternance développeur web full-stack, rythme 3 jours / 2 jours" /></div>
        <SelectField label="Type de contrat" value={p.contractType} onChange={(v) => set('contractType', v)} options={CONTRACT_TYPES} />
        <TextField label="Disponibilité" value={p.availability} onChange={(v) => set('availability', v)} placeholder="Ex. : septembre 2026" />
      </Section>

      <Section title="Compétences et expérience">
        <div className={full}><TagInput label="Compétences" value={p.skills} onChange={(v) => set('skills', v)} placeholder="Ex. : Gestion de projet" /></div>
        <div className={full}><TagInput label="Technologies" value={p.technologies} onChange={(v) => set('technologies', v)} placeholder="Ex. : React, Python" /></div>
        <NumberField label="Expérience — années" value={p.experienceYears} onChange={(v) => set('experienceYears', v)} />
        <NumberField label="Expérience — mois" value={p.experienceMonths} onChange={(v) => set('experienceMonths', v)} />
        <div className={full}><TextArea label="Expériences" rows={5} value={p.experiences} onChange={(v) => set('experiences', v)} hint="Poste, structure, période, missions et résultats. Un bloc par expérience." /></div>
        <div className={full}><TextArea label="Projets" rows={5} value={p.projects} onChange={(v) => set('projects', v)} hint="Projets scolaires ou personnels, technologies utilisées, liens." /></div>
        <TagInput label="Qualités" value={p.qualities} onChange={(v) => set('qualities', v)} />
        <TagInput label="Centres d'intérêt" value={p.interests} onChange={(v) => set('interests', v)} />
      </Section>

      <Section title="Liens">
        <TextField label="LinkedIn" type="url" value={p.linkedin} onChange={(v) => set('linkedin', v)} />
        <TextField label="GitHub" type="url" value={p.github} onChange={(v) => set('github', v)} />
        <div className={full}><TextField label="Portfolio" type="url" value={p.portfolio} onChange={(v) => set('portfolio', v)} /></div>
      </Section>

      <Section title="Textes complémentaires">
        <div className={full}><TextArea label="Informations complémentaires" rows={3} value={p.extraInfo} onChange={(v) => set('extraInfo', v)} /></div>
        <div className={full}>
          <TextArea label="Texte de mon CV de base" rows={8} value={p.cvText} onChange={(v) => set('cvText', v)} hint="Point de départ des CV adaptés à chaque offre. Extrayez-le de votre PDF ou collez-le ; ajoutez ici tout ce qui n'y figure pas encore (nouveau projet, nouvelle compétence)." />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary btn-sm" disabled={!cvFile || extracting} onClick={() => void extractCv()}>
              {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FileSearch className="h-3.5 w-3.5" aria-hidden />} Extraire le texte de mon CV (PDF)
            </button>
            <span className="text-xs text-muted-foreground">{cvFile ? `Lu dans ce navigateur, rien n'est envoyé (${cvFile.name}).` : 'Importez d’abord votre CV en PDF ci-dessus.'}</span>
          </div>
        </div>
        <div className={full}>
          <TextArea label="Texte de ma lettre de motivation de base (facultatif)" rows={6} value={p.letterText} onChange={(v) => set('letterText', v)} hint="Sert de référence de style pour les lettres générées." />
        </div>
      </Section>
    </div>
  )
}
