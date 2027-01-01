import type { Company, JobOffer, Profile, TailoredCv } from '../types'
import type { AtsReport } from '../utils/ats'
import { ATS_TARGET } from '../utils/ats'
import { buildPrompt } from './buildPrompt'
import { analysisToText, companyToText, jobToText, profileToText, todayText } from './format'
import { CV_SCHEMA, JSON_RULES } from './schemas'

/** Cible donnée à Claude : au-dessus du seuil affiché, pour garder une marge après vos retouches. */
const PROMPT_TARGET = ATS_TARGET + 5

const CV_RULES = `Règles de fond (non négociables) :
- N'invente RIEN : ni expérience, ni poste, ni diplôme, ni date, ni chiffre, ni compétence, ni outil. Chaque élément du CV doit pouvoir être justifié par mon profil, mon CV de base ou mes projets ci-dessus.
- Tu peux reformuler, réordonner, regrouper, raccourcir, et reprendre le vocabulaire exact de l'offre lorsqu'il désigne quelque chose que j'ai réellement fait (ex. « JS » dans mon profil et « JavaScript » dans l'offre : écris « JavaScript »).
- Tu peux mettre en avant un projet de formation ou personnel comme une expérience significative, en précisant son cadre.
- Une compétence de l'offre que mon profil ne permet pas d'affirmer ne va PAS dans le CV : liste-la dans "toConfirm" (« Docker : à confirmer, mentionné dans l'offre mais absent du profil »). Je confirmerai ou non.
- Pour un chiffre ou un résultat qui renforcerait une ligne mais que je n'ai pas donné, écris [à compléter] plutôt que de l'inventer.

Règles de forme, pour les logiciels de tri (ATS) :
- Rubriques standard uniquement (Profil, Compétences, Expériences professionnelles, Projets, Formation, Certifications, Langues, Centres d'intérêt) : l'application les met en page sur une colonne, sans tableau ni image.
- Le titre ("headline") reprend les termes de l'intitulé de l'offre, adaptés à ma situation (alternant, en formation…).
- Place les mots-clés indispensables de l'offre dans le résumé, les compétences ET dans les expériences ou projets où ils ont servi : un ATS et un recruteur accordent plus de poids à un mot-clé employé en contexte qu'à une simple liste.
- Pas de bourrage : un même mot-clé au plus 3 ou 4 fois.
- Puces commençant par un verbe d'action, au passé composé ou à l'infinitif, cohérentes entre elles.
- Une page : environ 350 à 650 mots au total. Expériences et projets du plus pertinent au moins pertinent pour cette offre.
- Dates au format MM/AAAA. Français correct, sans faute.`

const KEYWORD_RULES = `Mots-clés ("keywords") :
- Relève TOUS les mots-clés importants de l'offre : compétences techniques, outils, méthodes, diplôme ou niveau demandé, savoir-être explicitement cités, intitulé du poste. Inclus aussi ceux que je n'ai pas : l'application calcule elle-même le score et doit voir ce qui manque.
- "term" est l'écriture exacte de l'offre ; "variants" les autres écritures courantes (sigle, forme longue, anglais/français), sans synonyme approximatif.
- "importance" : "required" pour ce que l'offre exige (« maîtrise de », « obligatoire », « requis », ou répété), "preferred" pour le reste (« un plus », « idéalement »).`

export const TAILOR_CV_TEMPLATE = `Tu es un expert du recrutement en alternance et des logiciels de tri de candidatures (ATS). Rédige mon CV adapté à l'offre ci-dessous.

Date du jour : {{today}}

## Objectif
Un CV qui obtienne au moins ${PROMPT_TARGET} % de correspondance avec l'offre dans un ATS, tout en restant strictement fidèle à mon parcours. L'application calcule ce score elle-même après l'import : mots-clés de l'offre présents dans le CV (70 %), intitulé du poste repris dans le titre (10 %), rubriques standard (10 %), coordonnées (5 %), longueur (5 %).

## Mon profil et mon CV de base
{{profile}}

## L'offre
{{job}}

## L'entreprise
{{company}}

{{analysis?}}

{{revision?}}

${CV_RULES}

${KEYWORD_RULES}

## Format de sortie
Indique d'abord en quelques lignes les choix faits et les points à confirmer, puis termine par le JSON strict suivant. Ne mets ni mon nom ni mes coordonnées dans le JSON : l'application les ajoute.

\`\`\`json
{{schema}}
\`\`\`

{{jsonRules}}`

/** Prompt de première génération, ou d'amélioration si un CV et son rapport ATS sont fournis. */
export function buildTailorCvPrompt(
  profile: Profile,
  job: JobOffer,
  company: Company | undefined,
  previous?: { cv: TailoredCv; report: AtsReport },
): string {
  let revision = ''
  if (previous) {
    const { cv, report } = previous
    const missing = report.keywords.filter((k) => !k.found)
    const listOnly = report.keywords.filter((k) => k.found && !k.inContext)
    const weak = report.checks.filter((c) => c.points < c.max && c.id !== 'keywords').map((c) => `- ${c.label} : ${c.detail}`)
    const { changes: _c, toConfirm: _t, revision: _r, generatedAt: _g, ...content } = cv
    revision = [
      `## Version actuelle du CV à améliorer (score calculé : ${report.score ?? 'non calculable'} %)`,
      'Repars de cette version : garde ce qui fonctionne, corrige ce qui est signalé. Mon profil ci-dessus a pu être complété depuis : il fait foi.',
      '```json',
      JSON.stringify(content, null, 1),
      '```',
      missing.length
        ? `Mots-clés de l'offre absents du CV :\n${missing.map((k) => `- ${k.term} (${k.importance === 'required' ? 'indispensable' : 'apprécié'})`).join('\n')}\nIntègre ceux que mon profil justifie ; laisse les autres dans "toConfirm".`
        : '',
      listOnly.length ? `Présents seulement dans la liste de compétences : ${listOnly.map((k) => k.term).join(', ')}. Montre-les en contexte dans une expérience ou un projet où ils ont réellement servi.` : '',
      weak.length ? `Autres points à corriger :\n${weak.join('\n')}` : '',
      report.overused.length ? `Mots-clés trop répétés (bourrage) : ${report.overused.join(', ')}.` : '',
    ]
      .filter(Boolean)
      .join('\n\n')
  }
  const analysis = analysisToText(job)
  return buildPrompt(TAILOR_CV_TEMPLATE, {
    today: todayText(),
    profile: profileToText(profile),
    job: jobToText(job, company),
    company: companyToText(company),
    analysis: analysis ? `## Analyse de compatibilité déjà faite\n${analysis}` : '',
    revision,
    schema: CV_SCHEMA,
    jsonRules: JSON_RULES,
  })
}
