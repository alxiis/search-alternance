import { TONE_BADGE } from '../data/tones'
import { cn } from '../utils/text'
import { looksLikeSchool } from '../utils/schools'

export const SCHOOL_WARNING = "Cette annonce semble publiée par une école ou un centre de formation. Vérifiez quelle entreprise recrute, et si l'offre impose leur formation à la place de la vôtre."

/** Signale une offre dont l'employeur affiché ressemble à une école. */
export function SchoolBadge({ name, className }: { name: string | undefined; className?: string }) {
  if (!name || !looksLikeSchool(name)) return null
  return (
    <span className={cn('inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', TONE_BADGE.amber, className)} title={SCHOOL_WARNING}>
      École possible
    </span>
  )
}
