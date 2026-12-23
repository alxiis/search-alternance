import { normalizeText, termKey } from '../utils/text'

/** Intitulés voisins à proposer : une même alternance paraît sous des noms très différents selon l'employeur. */
const FAMILIES: Array<{ match: RegExp; titles: string[] }> = [
  {
    match: /cyber|securite|\bsoc\b|pentest|\biam\b/,
    titles: [
      'Administrateur systèmes et réseaux', 'Technicien systèmes et réseaux', 'Administrateur systèmes et sécurité',
      'Ingénieur cybersécurité', 'Analyste SOC', 'Consultant cybersécurité', 'Administrateur cloud',
    ],
  },
  {
    match: /reseau|systeme|infrastructure|support|cloud|devops|informatique/,
    titles: [
      'Administrateur systèmes et réseaux', 'Technicien systèmes et réseaux', 'Technicien support informatique',
      'Administrateur infrastructure', 'Administrateur cloud', 'Ingénieur DevOps',
    ],
  },
  {
    match: /developp|\bweb\b|logiciel|full ?stack|front ?end|back ?end/,
    titles: ['Développeur web', 'Développeur full-stack', 'Développeur front-end', 'Développeur back-end', "Concepteur développeur d'applications"],
  },
]

const MAX_SUGGESTIONS = 6

/** Intitulés voisins de `title`, sans ceux déjà retenus. */
export function suggestTitles(title: string, others: string[]): string[] {
  const family = FAMILIES.find((f) => f.match.test(normalizeText(title)))
  const known = new Set([title, ...others].map(termKey))
  return (family?.titles ?? []).filter((t) => !known.has(termKey(t))).slice(0, MAX_SUGGESTIONS)
}
