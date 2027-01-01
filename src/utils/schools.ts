import { normalizeText } from './text'

/**
 * Une grande part des annonces d'alternance est publiée par des écoles : l'employeur réel est ailleurs, ou n'existe pas
 * encore, et l'offre impose souvent leur formation. On les signale d'après leur nom, sans jamais les écarter :
 * la liste est forcément incomplète, et certaines écoles recrutent réellement pour elles-mêmes.
 */
const SCHOOL_WORDS = /\b(ecoles?|cfa|campus|school|academy|centre de formation|organisme de formation|institut superieur|institut de formation)\b/

const SCHOOL_NAMES = [
  'studi', 'iscod', 'ifag', 'igensia', 'ipi', 'cesi', 'epitech', 'epita', 'esgi', 'ynov', 'supinfo', 'ipssi', 'hetic', 'efrei',
  'estiam', 'ecoris', 'isefac', 'ascencia', 'pigier', 'esicad', 'euridis', 'eduservices', 'skolae', 'aftec', 'aforp', 'afpa', 'greta',
  'openclassrooms', 'simplon', 'nextformation', 'mydigitalschool', 'walter learning', 'sup de vinci', 'galileo global education',
]

/** Noms trop courants pour être reconnus au milieu d'un autre : ils doivent former le nom entier. */
const EXACT_NAMES = ['iris', 'guardia']

export function looksLikeSchool(companyName: string): boolean {
  const name = normalizeText(companyName)
  if (!name) return false
  return SCHOOL_WORDS.test(name) || EXACT_NAMES.includes(name) || SCHOOL_NAMES.some((s) => ` ${name} `.includes(` ${s} `))
}
