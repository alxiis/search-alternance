import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { CvEducation, CvExperience, CvProject, TailoredCv } from '../types'
import { TextArea, TextField } from './fields'

/** Une ligne de texte par élément : c'est la saisie la plus simple pour des puces. */
const fromLines = (text: string) => text.split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean)
const fromList = (text: string) => text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean)

/**
 * Liste saisie en texte libre. Le texte brut est gardé pendant la frappe : sinon une ligne vide ou une virgule finale
 * disparaîtrait aussitôt tapée, et l'on ne pourrait pas ajouter d'élément.
 */
function ListArea({ label, value, onChange, rows = 3, comma = false }: { label: string; value: string[]; onChange: (v: string[]) => void; rows?: number; comma?: boolean }) {
  const [text, setText] = useState(() => value.join(comma ? ', ' : '\n'))
  const update = (t: string) => {
    setText(t)
    onChange(comma ? fromList(t) : fromLines(t))
  }
  return comma ? <TextField label={label} value={text} onChange={update} /> : <TextArea label={label} rows={rows} value={text} onChange={update} />
}

function Block({ title, onRemove, children }: { title: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <button className="btn-ghost h-8 w-8 px-0 text-danger hover:bg-danger-soft" onClick={onRemove} aria-label={`Retirer ${title}`}><Trash2 className="h-3.5 w-3.5" /></button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  )
}

function Group({ title, onAdd, children }: { title: string; onAdd: () => void; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <div className="flex items-center justify-between">
        <legend className="text-sm font-semibold text-foreground">{title}</legend>
        <button className="btn-secondary btn-sm" onClick={onAdd}><Plus className="h-3.5 w-3.5" aria-hidden /> Ajouter</button>
      </div>
      {children}
    </fieldset>
  )
}

/** Édition manuelle du CV adapté : chaque rubrique se retouche librement avant export. */
export function CvEditor({ initial, onSave, onCancel }: { initial: TailoredCv; onSave: (cv: TailoredCv) => void; onCancel: () => void }) {
  const [cv, setCv] = useState(initial)
  // Les listes se saisissent en texte libre : on garde le texte brut pendant la frappe pour ne pas perdre une ligne vide.
  const [skillsText, setSkillsText] = useState(() => initial.skills.map((g) => `${g.label} : ${g.items.join(', ')}`).join('\n'))
  const set = <K extends keyof TailoredCv>(key: K, value: TailoredCv[K]) => setCv((c) => ({ ...c, [key]: value }))
  const patchAt = <K extends 'experiences' | 'projects' | 'education'>(key: K, index: number, patch: Partial<TailoredCv[K][number]>) =>
    setCv((c) => ({ ...c, [key]: (c[key] as Array<TailoredCv[K][number]>).map((item, i) => (i === index ? { ...item, ...patch } : item)) }))
  const removeAt = (key: 'experiences' | 'projects' | 'education', index: number) =>
    setCv((c) => ({ ...c, [key]: (c[key] as unknown[]).filter((_, i) => i !== index) }))

  const save = () => {
    const skills = skillsText
      .split('\n')
      .map((line) => {
        const [label, ...rest] = line.split(':')
        return rest.length ? { label: (label ?? '').trim() || 'Compétences', items: fromList(rest.join(':')) } : { label: 'Compétences', items: fromList(line) }
      })
      .filter((g) => g.items.length > 0)
    onSave({ ...cv, skills })
  }

  return (
    <div className="space-y-5">
      <TextField label="Titre (sous votre nom)" value={cv.headline} onChange={(v) => set('headline', v)} hint="Reprenez les termes de l'intitulé de l'offre : les ATS les recherchent en priorité." />
      <TextArea label="Profil (résumé)" rows={3} value={cv.summary} onChange={(v) => set('summary', v)} />
      <TextArea label="Compétences" rows={4} value={skillsText} onChange={setSkillsText} hint="Une rubrique par ligne : « Langages : JavaScript, Python »." />

      <Group title="Expériences professionnelles" onAdd={() => set('experiences', [...cv.experiences, { title: '', organization: '', location: '', start: '', end: '', bullets: [] } satisfies CvExperience])}>
        {cv.experiences.map((e, i) => (
          <Block key={i} title={e.title || `Expérience ${i + 1}`} onRemove={() => removeAt('experiences', i)}>
            <TextField label="Poste" value={e.title} onChange={(v) => patchAt('experiences', i, { title: v })} />
            <TextField label="Structure" value={e.organization} onChange={(v) => patchAt('experiences', i, { organization: v })} />
            <TextField label="Lieu" value={e.location} onChange={(v) => patchAt('experiences', i, { location: v })} />
            <div className="grid grid-cols-2 gap-2">
              <TextField label="Début" value={e.start} onChange={(v) => patchAt('experiences', i, { start: v })} placeholder="MM/AAAA" />
              <TextField label="Fin" value={e.end} onChange={(v) => patchAt('experiences', i, { end: v })} placeholder="MM/AAAA" />
            </div>
            <div className="sm:col-span-2"><ListArea label="Missions (une par ligne)" rows={4} value={e.bullets} onChange={(v) => patchAt('experiences', i, { bullets: v })} /></div>
          </Block>
        ))}
      </Group>

      <Group title="Projets" onAdd={() => set('projects', [...cv.projects, { name: '', context: '', bullets: [], technologies: [], link: '' } satisfies CvProject])}>
        {cv.projects.map((p, i) => (
          <Block key={i} title={p.name || `Projet ${i + 1}`} onRemove={() => removeAt('projects', i)}>
            <TextField label="Nom" value={p.name} onChange={(v) => patchAt('projects', i, { name: v })} />
            <TextField label="Cadre et période" value={p.context} onChange={(v) => patchAt('projects', i, { context: v })} />
            <div className="sm:col-span-2"><ListArea label="Réalisations (une par ligne)" value={p.bullets} onChange={(v) => patchAt('projects', i, { bullets: v })} /></div>
            <ListArea label="Technologies" comma value={p.technologies} onChange={(v) => patchAt('projects', i, { technologies: v })} />
            <TextField label="Lien" type="url" value={p.link} onChange={(v) => patchAt('projects', i, { link: v.trim() })} />
          </Block>
        ))}
      </Group>

      <Group title="Formation" onAdd={() => set('education', [...cv.education, { degree: '', school: '', location: '', start: '', end: '', details: [] } satisfies CvEducation])}>
        {cv.education.map((e, i) => (
          <Block key={i} title={e.degree || `Formation ${i + 1}`} onRemove={() => removeAt('education', i)}>
            <TextField label="Diplôme" value={e.degree} onChange={(v) => patchAt('education', i, { degree: v })} />
            <TextField label="Établissement" value={e.school} onChange={(v) => patchAt('education', i, { school: v })} />
            <TextField label="Lieu" value={e.location} onChange={(v) => patchAt('education', i, { location: v })} />
            <div className="grid grid-cols-2 gap-2">
              <TextField label="Début" value={e.start} onChange={(v) => patchAt('education', i, { start: v })} />
              <TextField label="Fin" value={e.end} onChange={(v) => patchAt('education', i, { end: v })} />
            </div>
            <div className="sm:col-span-2"><ListArea label="Détails (un par ligne)" rows={2} value={e.details} onChange={(v) => patchAt('education', i, { details: v })} /></div>
          </Block>
        ))}
      </Group>

      <div className="grid gap-4 sm:grid-cols-3">
        <ListArea label="Certifications (une par ligne)" value={cv.certifications} onChange={(v) => set('certifications', v)} />
        <ListArea label="Langues (une par ligne)" value={cv.languages} onChange={(v) => set('languages', v)} />
        <ListArea label="Centres d'intérêt (un par ligne)" value={cv.interests} onChange={(v) => set('interests', v)} />
      </div>

      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <button className="btn-secondary" onClick={onCancel}>Annuler</button>
        <button className="btn-primary" onClick={save}>Enregistrer le CV</button>
      </div>
    </div>
  )
}
