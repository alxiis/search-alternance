import type { Profile } from '../types'

/*
 * Un texte de CV extrait d'un PDF contient presque toujours l'e-mail, le téléphone et l'adresse.
 * Claude n'en a pas besoin : l'application les ajoute elle-même en tête du CV. On les retire donc des prompts.
 */
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g

const GAP = '[ \\u00a0\\u202f.-]{0,3}'
const PHONE = new RegExp(`(?<![\\d.])(?:(?:\\+|00)33${GAP}(?:\\(0\\)${GAP})?|0)[1-9](?:${GAP}\\d{2}){4}(?!\\d)`, 'g')

const NUMBER = '\\b\\d{1,4}(?:\\s?(?:bis|ter|quater))?\\s*,?\\s+'
const STREET = 'rue|avenue|av\\.?|boulevard|bd|all[ée]es?|chemin|impasse|quai'
/** Voie suivie d'un code postal : adresse certaine, y compris pour « place » ou « cours », ambigus sans lui. */
const FULL_ADDRESS = new RegExp(`${NUMBER}(?:${STREET}|place|cours|route|passage|square|résidence|lotissement|sentier)\\s[^\\n|•·;]{1,60}?[\\s,-]+\\d{5}(?!\\d)`, 'giu')
/** Voie sans code postal : on retire au plus cinq mots, pour ne pas emporter la suite de la ligne. */
const STREET_ONLY = new RegExp(`${NUMBER}(?:${STREET})(?:[ \\t]+[^\\s|•·;,]+){1,5}`, 'giu')

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Les coordonnées saisies dans le profil, quel que soit leur format (numéro étranger, espaces différents). */
function ownDetails({ email, phone }: Pick<Profile, 'email' | 'phone'>): RegExp[] {
  const patterns: RegExp[] = []
  if (email.trim()) patterns.push(new RegExp(escapeRegExp(email.trim()), 'gi'))
  const digits = phone.replace(/\D/g, '')
  if (digits.length >= 8) patterns.push(new RegExp(`\\+?${[...digits].join('[^\\d\\n]{0,3}')}`, 'g'))
  return patterns
}

/** Retire e-mails, numéros de téléphone et adresses postales d'un texte destiné à un prompt. */
export function removeContactDetails(text: string, own: Pick<Profile, 'email' | 'phone'>): string {
  const cleaned = [...ownDetails(own), EMAIL, PHONE, FULL_ADDRESS, STREET_ONLY].reduce((t, pattern) => t.replace(pattern, ''), text)
  if (cleaned === text) return text
  return cleaned
    .replace(/[ \t]*[|•·](?:[ \t]*[|•·])+[ \t]*/g, ' | ')
    .replace(/^[ \t|•·,;:-]+$/gm, '')
    .replace(/^[ \t]*\|[ \t]*|[ \t]*\|[ \t]*$/gm, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
}
