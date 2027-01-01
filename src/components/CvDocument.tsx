import type { ReactNode } from 'react'
import { CV_HEADINGS, period, type CvContact } from '../services/cvExport'
import type { TailoredCv } from '../types'

/**
 * Mise en page du CV, pensée pour les ATS : une seule colonne, vrais titres, texte sélectionnable, ni tableau,
 * ni icône, ni image. Les couleurs sont fixes (noir sur blanc) pour rester identiques en thème sombre et à l'impression.
 */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4 break-inside-avoid-page">
      <h2 className="mb-1.5 border-b border-[#9ca3af] pb-0.5 text-[12.5px] font-bold uppercase tracking-wide text-[#111827]">{title}</h2>
      {children}
    </section>
  )
}

function Entry({ main, sub, when, children }: { main: string; sub: string; when: string; children?: ReactNode }) {
  return (
    <div className="mb-2 break-inside-avoid">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span><strong className="font-semibold">{main}</strong>{sub ? ` — ${sub}` : ''}</span>
        {when && <span className="text-[11px] text-[#4b5563]">{when}</span>}
      </p>
      {children}
    </div>
  )
}

const Bullets = ({ items }: { items: string[] }) =>
  items.length ? <ul className="mt-0.5 list-disc space-y-0.5 pl-5">{items.map((b, i) => <li key={i}>{b}</li>)}</ul> : null

export function CvDocument({ cv, contact }: { cv: TailoredCv; contact: CvContact }) {
  return (
    <article className="cv-sheet bg-white font-[Calibri,Carlito,Arial,sans-serif] text-[12px] leading-snug text-[#111827]" lang="fr">
      <header>
        <h1 className="text-[22px] font-bold leading-tight">{contact.fullName || 'Prénom Nom'}</h1>
        {cv.headline && <p className="mt-0.5 text-[14px] text-[#374151]">{cv.headline}</p>}
        {contact.items.length > 0 && <p className="mt-1 text-[11.5px] text-[#374151]">{contact.items.join(' | ')}</p>}
      </header>

      {cv.summary && <Section title={CV_HEADINGS.summary}><p>{cv.summary}</p></Section>}

      {cv.skills.length > 0 && (
        <Section title={CV_HEADINGS.skills}>
          {cv.skills.map((g, i) => <p key={i} className="mb-0.5"><strong className="font-semibold">{g.label} :</strong> {g.items.join(', ')}</p>)}
        </Section>
      )}

      {cv.experiences.length > 0 && (
        <Section title={CV_HEADINGS.experiences}>
          {cv.experiences.map((e, i) => (
            <Entry key={i} main={e.title} sub={[e.organization, e.location].filter(Boolean).join(', ')} when={period(e.start, e.end)}>
              <Bullets items={e.bullets} />
            </Entry>
          ))}
        </Section>
      )}

      {cv.projects.length > 0 && (
        <Section title={CV_HEADINGS.projects}>
          {cv.projects.map((p, i) => (
            <Entry key={i} main={p.name} sub={p.context} when="">
              <Bullets items={p.bullets} />
              {p.technologies.length > 0 && <p className="mt-0.5"><strong className="font-semibold">Technologies :</strong> {p.technologies.join(', ')}</p>}
              {p.link && <p className="mt-0.5 text-[11px] text-[#374151]">{p.link}</p>}
            </Entry>
          ))}
        </Section>
      )}

      {cv.education.length > 0 && (
        <Section title={CV_HEADINGS.education}>
          {cv.education.map((e, i) => (
            <Entry key={i} main={e.degree} sub={[e.school, e.location].filter(Boolean).join(', ')} when={period(e.start, e.end)}>
              <Bullets items={e.details} />
            </Entry>
          ))}
        </Section>
      )}

      {cv.certifications.length > 0 && <Section title={CV_HEADINGS.certifications}><Bullets items={cv.certifications} /></Section>}
      {cv.languages.length > 0 && <Section title={CV_HEADINGS.languages}><Bullets items={cv.languages} /></Section>}
      {cv.interests.length > 0 && <Section title={CV_HEADINGS.interests}><p>{cv.interests.join(', ')}</p></Section>}
    </article>
  )
}
