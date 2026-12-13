import type { Profile, TailoredCv } from '../types'
import { downloadBlob } from '../utils/csv'
import { normalizeText } from '../utils/text'

/**
 * Mise en forme d'un CV adapté. Le CV ne contient pas les coordonnées : elles sont ajoutées ici, depuis le profil,
 * au moment de l'affichage ou de l'export.
 */
export interface CvContact {
  fullName: string
  /** Ligne de coordonnées : e-mail · téléphone · ville · liens. */
  items: string[]
}

export function cvContact(p: Profile): CvContact {
  const strip = (url: string) => url.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')
  return {
    fullName: `${p.firstName} ${p.lastName}`.trim(),
    items: [p.email.trim(), p.phone.trim(), p.city.trim(), strip(p.linkedin), strip(p.github), strip(p.portfolio)].filter(Boolean),
  }
}

/** Intitulés de rubriques standard : ceux que les ATS reconnaissent le mieux en français. */
export const CV_HEADINGS = {
  summary: 'Profil',
  skills: 'Compétences',
  experiences: 'Expériences professionnelles',
  projects: 'Projets',
  education: 'Formation',
  certifications: 'Certifications',
  languages: 'Langues',
  interests: "Centres d'intérêt",
} as const

export const period = (start: string, end: string): string => [start, end].filter(Boolean).join(' – ')

/** Version texte brut : pour les formulaires de candidature qui demandent de coller son CV. */
export function cvToText(cv: TailoredCv, contact: CvContact): string {
  const out: string[] = []
  if (contact.fullName) out.push(contact.fullName.toUpperCase())
  if (cv.headline) out.push(cv.headline)
  if (contact.items.length) out.push(contact.items.join(' | '))
  const section = (title: string, body: string[]) => {
    if (body.length) out.push('', title.toUpperCase(), ...body)
  }
  section(CV_HEADINGS.summary, cv.summary ? [cv.summary] : [])
  section(CV_HEADINGS.skills, cv.skills.map((g) => `${g.label} : ${g.items.join(', ')}`))
  section(
    CV_HEADINGS.experiences,
    cv.experiences.flatMap((e) => [
      [e.title, e.organization, e.location].filter(Boolean).join(' — ') + (period(e.start, e.end) ? ` (${period(e.start, e.end)})` : ''),
      ...e.bullets.map((b) => `- ${b}`),
    ]),
  )
  section(
    CV_HEADINGS.projects,
    cv.projects.flatMap((p) => [
      [p.name, p.context].filter(Boolean).join(' — '),
      ...p.bullets.map((b) => `- ${b}`),
      ...(p.technologies.length ? [`  Technologies : ${p.technologies.join(', ')}`] : []),
      ...(p.link ? [`  ${p.link}`] : []),
    ]),
  )
  section(
    CV_HEADINGS.education,
    cv.education.flatMap((e) => [
      [e.degree, e.school, e.location].filter(Boolean).join(' — ') + (period(e.start, e.end) ? ` (${period(e.start, e.end)})` : ''),
      ...e.details.map((d) => `- ${d}`),
    ]),
  )
  section(CV_HEADINGS.certifications, cv.certifications.map((c) => `- ${c}`))
  section(CV_HEADINGS.languages, cv.languages.map((l) => `- ${l}`))
  section(CV_HEADINGS.interests, cv.interests.length ? [cv.interests.join(', ')] : [])
  return out.join('\n')
}

/** Nom de fichier lisible par un recruteur : CV-Prenom-Nom-Entreprise. */
export function cvFilename(contact: CvContact, companyName: string, ext: string): string {
  const slug = (s: string) => normalizeText(s).split(' ').filter(Boolean).map((w) => w[0]?.toUpperCase() + w.slice(1)).join('-')
  return `${['CV', slug(contact.fullName), slug(companyName)].filter(Boolean).join('-')}.${ext}`
}

/**
 * Export Word (.docx), format que la plupart des ATS lisent le mieux : une colonne, vrais titres, puces natives.
 * La bibliothèque n'est chargée qu'au premier export.
 */
export async function downloadCvDocx(cv: TailoredCv, contact: CvContact, filename: string): Promise<void> {
  const { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx')
  const FONT = 'Calibri'
  const children: InstanceType<typeof Paragraph>[] = []

  const heading = (text: string) =>
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 60 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '999999', space: 2 } },
        children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 22, font: FONT, color: '1F2937' })],
      }),
    )
  const line = (runs: Array<{ text: string; bold?: boolean; italics?: boolean }>, after = 40) =>
    children.push(new Paragraph({ spacing: { after }, children: runs.map((r) => new TextRun({ ...r, size: 20, font: FONT })) }))
  const bullet = (text: string) =>
    children.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 20 }, children: [new TextRun({ text, size: 20, font: FONT })] }))
  const entry = (main: string, sub: string, when: string) =>
    line([{ text: main, bold: true }, ...(sub ? [{ text: ` — ${sub}` }] : []), ...(when ? [{ text: `  (${when})`, italics: true }] : [])])

  if (contact.fullName) {
    children.push(new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 20 }, children: [new TextRun({ text: contact.fullName, bold: true, size: 32, font: FONT })] }))
  }
  if (cv.headline) children.push(new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: cv.headline, size: 24, font: FONT, color: '374151' })] }))
  if (contact.items.length) line([{ text: contact.items.join(' | ') }], 120)

  if (cv.summary) {
    heading(CV_HEADINGS.summary)
    line([{ text: cv.summary }])
  }
  if (cv.skills.length) {
    heading(CV_HEADINGS.skills)
    for (const g of cv.skills) line([{ text: `${g.label} : `, bold: true }, { text: g.items.join(', ') }])
  }
  if (cv.experiences.length) {
    heading(CV_HEADINGS.experiences)
    for (const e of cv.experiences) {
      entry(e.title, [e.organization, e.location].filter(Boolean).join(', '), period(e.start, e.end))
      e.bullets.forEach(bullet)
    }
  }
  if (cv.projects.length) {
    heading(CV_HEADINGS.projects)
    for (const p of cv.projects) {
      entry(p.name, p.context, '')
      p.bullets.forEach(bullet)
      if (p.technologies.length) line([{ text: 'Technologies : ', bold: true }, { text: p.technologies.join(', ') }])
      if (p.link) line([{ text: p.link }])
    }
  }
  if (cv.education.length) {
    heading(CV_HEADINGS.education)
    for (const e of cv.education) {
      entry(e.degree, [e.school, e.location].filter(Boolean).join(', '), period(e.start, e.end))
      e.details.forEach(bullet)
    }
  }
  if (cv.certifications.length) {
    heading(CV_HEADINGS.certifications)
    cv.certifications.forEach(bullet)
  }
  if (cv.languages.length) {
    heading(CV_HEADINGS.languages)
    cv.languages.forEach(bullet)
  }
  if (cv.interests.length) {
    heading(CV_HEADINGS.interests)
    line([{ text: cv.interests.join(', ') }])
  }

  const doc = new Document({
    creator: contact.fullName || 'Suivi Alternance',
    title: [contact.fullName, cv.headline].filter(Boolean).join(' — ') || 'CV',
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 820, right: 820 } } }, children }],
  })
  downloadBlob(await Packer.toBlob(doc), filename)
}
