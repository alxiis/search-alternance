import { Plus } from 'lucide-react'
import { CONTRACT_TYPES, REMOTE_LABELS, STUDY_LEVELS } from '../data/constants'
import { suggestTitles } from '../data/titleFamilies'
import { useAutosave } from '../hooks/useAutosave'
import { useDraft } from '../hooks/useDraft'
import { useStore } from '../hooks/useStore'
import type { RemoteMode, SearchCriteria } from '../types'
import { SaveIndicator } from './SaveIndicator'
import { NumberField, SelectField, TagInput, TextField } from './fields'

/** À remonter avec `key={criteria.id}` pour changer de recherche. */
export function SearchCriteriaForm({ criteria }: { criteria: SearchCriteria }) {
  const { updateCriteria } = useStore()
  const [c, set] = useDraft(criteria)
  const saveState = useAutosave(c, updateCriteria, criteria)
  const suggestions = suggestTitles(c.jobTitle, c.otherTitles)

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><SaveIndicator state={saveState} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><TextField label="Nom de cette recherche" value={c.name} onChange={(v) => set('name', v)} placeholder="Ex. : Alternance développeur web Toulouse" /></div>
        <TextField label="Métier recherché" value={c.jobTitle} onChange={(v) => set('jobTitle', v)} placeholder="Ex. : Développeur web" />
        <SelectField label="Type de contrat" value={c.contractType} onChange={(v) => set('contractType', v)} options={CONTRACT_TYPES} />
        <div className="sm:col-span-2">
          <TagInput label="Autres intitulés à chercher" value={c.otherTitles} onChange={(v) => set('otherTitles', v)} hint="La même alternance paraît sous des noms différents : chacun sera cherché, par Claude et sur les sites d'emploi." />
          {suggestions.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Suggestions :</span>
              {suggestions.map((t) => (
                <button key={t} type="button" className="btn-secondary btn-sm" onClick={() => set('otherTitles', [...c.otherTitles, t])}>
                  <Plus className="h-3 w-3" aria-hidden /> {t}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="sm:col-span-2"><TagInput label="Mots-clés" value={c.keywords} onChange={(v) => set('keywords', v)} hint="Spécialités, technologies, sujets (SOC, IAM, supervision…). Entrée ou virgule pour ajouter." /></div>
        <div className="sm:col-span-2"><TagInput label="Secteurs visés" value={c.sectors} onChange={(v) => set('sectors', v)} placeholder="Ex. : Aéronautique, e-commerce, santé" /></div>
        <TextField label="Ville" value={c.city} onChange={(v) => set('city', v)} />
        <NumberField label="Rayon (km)" value={c.radiusKm} onChange={(v) => set('radiusKm', v)} hint="Remplace le rayon de mobilité de votre profil dans les recherches. 0 = celui du profil." />
        <TagInput label="Régions" value={c.regions} onChange={(v) => set('regions', v)} placeholder="Ex. : Occitanie" />
        <SelectField
          label="Télétravail"
          value={c.remote}
          onChange={(v) => set('remote', v as RemoteMode)}
          options={(Object.keys(REMOTE_LABELS) as RemoteMode[]).map((k) => ({ value: k, label: REMOTE_LABELS[k] }))}
        />
        <SelectField label="Niveau d'étude" value={c.studyLevel} onChange={(v) => set('studyLevel', v)} options={['', ...STUDY_LEVELS]} />
        <TextField label="Date de disponibilité" type="date" value={c.availabilityDate} onChange={(v) => set('availabilityDate', v)} />
        <TextField label="Rythme d'alternance" value={c.rhythm} onChange={(v) => set('rhythm', v)} placeholder="Ex. : 3 semaines entreprise / 1 semaine école" hint="Celui imposé par votre école : les offres incompatibles seront écartées." />
        <TextField label="Durée du contrat" value={c.contractDuration} onChange={(v) => set('contractDuration', v)} placeholder="Ex. : 12 mois, 24 mois" />
        <TagInput label="Technologies obligatoires" value={c.requiredTech} onChange={(v) => set('requiredTech', v)} />
        <TagInput label="Technologies appréciées" value={c.preferredTech} onChange={(v) => set('preferredTech', v)} />
        <TagInput label="À écarter" value={c.excludedKeywords} onChange={(v) => set('excludedKeywords', v)} placeholder="Ex. : commercial, porte-à-porte" hint="Mots-clés, types de postes ou entreprises à exclure des résultats." />
        <NumberField label="Ancienneté maximale des offres (jours)" value={c.maxAgeDays} onChange={(v) => set('maxAgeDays', v)} hint="Les offres plus anciennes sont souvent déjà pourvues. 0 = sans limite." />
      </div>
    </div>
  )
}
