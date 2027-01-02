export type JobStatus =
  | 'to_analyze'
  | 'to_apply'
  | 'prepared'
  | 'applied'
  | 'followup'
  | 'interview'
  | 'second_interview'
  | 'rejected'
  | 'accepted'
  | 'archived'

export interface Profile {
  firstName: string
  lastName: string
  /** Coordonnées affichées en tête des CV générés. Elles restent dans le navigateur : aucun prompt ne les contient. */
  email: string
  phone: string
  education: string
  studyLevel: string
  city: string
  mobilityRadiusKm: number
  /** École ou établissement : sert à retrouver d'anciens élèves dans une entreprise. */
  school: string
  mainSearch: string
  contractType: string
  availability: string
  skills: string[]
  technologies: string[]
  experienceYears: number
  experienceMonths: number
  experiences: string
  projects: string
  qualities: string[]
  interests: string[]
  linkedin: string
  github: string
  portfolio: string
  extraInfo: string
  /** Texte du CV (optionnel) : inclus dans les prompts si renseigné. */
  cvText: string
  /** Texte de la lettre de motivation de base (optionnel). */
  letterText: string
  updatedAt: string
}

export type RemoteMode = 'any' | 'onsite' | 'hybrid' | 'remote'

export interface SearchCriteria {
  id: string
  name: string
  jobTitle: string
  /** Autres intitulés sous lesquels la même alternance peut paraître. */
  otherTitles: string[]
  keywords: string[]
  city: string
  radiusKm: number
  regions: string[]
  remote: RemoteMode
  contractType: string
  studyLevel: string
  availabilityDate: string
  requiredTech: string[]
  preferredTech: string[]
  /** Rythme d'alternance souhaité ou imposé par l'école (ex. « 3 semaines entreprise / 1 semaine école »). */
  rhythm: string
  /** Durée du contrat visée (ex. « 12 mois », « 24 mois »). */
  contractDuration: string
  /** Secteurs d'activité visés. */
  sectors: string[]
  /** Mots-clés, types de postes ou entreprises à écarter des résultats. */
  excludedKeywords: string[]
  /** Ancienneté maximale des offres, en jours (0 = sans limite). */
  maxAgeDays: number
  updatedAt: string
}

export interface UsefulUrl {
  label: string
  url: string
}

export type ContactChannel = 'email' | 'linkedin' | 'phone' | 'meeting' | 'other'

/** Un échange avec un contact (date au format YYYY-MM-DD). */
export interface ContactEvent {
  id: string
  date: string
  channel: ContactChannel
  note: string
}

/** Interlocuteur dans une entreprise : recruteur, responsable d'équipe, ancien élève, dirigeant… */
export interface Contact {
  id: string
  name: string
  role: string
  email: string
  phone: string
  linkedin: string
  /** D'où vient ce contact (LinkedIn, registre des entreprises, salon, recherche Claude…). */
  source: string
  notes: string
  history: ContactEvent[]
  createdAt: string
}

/**
 * Avancement d'une candidature spontanée auprès d'une entreprise.
 * 'none' : l'entreprise n'est suivie que pour ses offres.
 */
export type ProspectStatus = 'none' | 'to_contact' | 'contacted' | 'followup' | 'in_discussion' | 'closed'

export interface Company {
  id: string
  name: string
  sector: string
  location: string
  website: string
  careersUrl: string
  description: string
  compatibilityReasons: string[]
  sources: string[]
  usefulUrls: UsefulUrl[]
  notes: string
  /** Numéro SIREN (9 chiffres), si l'entreprise vient du registre officiel. */
  siren: string
  /** Effectif, en clair (« 20 à 49 salariés »). */
  size: string
  contacts: Contact[]
  prospectStatus: ProspectStatus
  /** Date du premier contact spontané (YYYY-MM-DD). */
  contactedAt: string | null
  /** Date de relance de la candidature spontanée (YYYY-MM-DD). */
  followUpDate: string | null
  lastSearchAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ContactInfo {
  name: string
  email: string
  phone: string
  linkedin: string
}

/** Suivi de candidature attaché à une offre. Dates au format YYYY-MM-DD. */
export interface Application {
  appliedAt: string | null
  followUpDate: string | null
  interviewDate: string | null
  lastContactAt: string | null
  nextAction: string
  response: string
  contact: ContactInfo
}

export interface CompanyInsights {
  activities: string
  products: string
  recentProjects: string
  careersUrl: string
}

export interface ClaudeAnalysis {
  compatibilityScore: number | null
  scoreExplanation: string
  matchingSkills: string[]
  missingSkills: string[]
  strengths: string[]
  weaknesses: string[]
  keyPoints: string[]
  applicationArguments: string[]
  companyInsights: CompanyInsights
  recommendation: string
  sources: string[]
  analyzedAt: string
}

export interface CoverLetters {
  full: string
  short: string
  emailSubject: string
  email: string
  linkedin: string
  generatedAt: string
}

/** État de l'annonce d'après la dernière vérification. '' = jamais vérifiée. */
export type JobAvailability = '' | 'open' | 'expired' | 'doubtful'

/** Mot-clé de l'offre qu'un logiciel de tri de candidatures (ATS) recherche dans le CV. */
export interface CvKeyword {
  term: string
  /** Autres écritures acceptées (sigle, forme longue, anglais/français). */
  variants: string[]
  importance: 'required' | 'preferred'
}

export interface CvExperience {
  title: string
  organization: string
  location: string
  start: string
  end: string
  bullets: string[]
}

export interface CvProject {
  name: string
  context: string
  bullets: string[]
  technologies: string[]
  link: string
}

export interface CvEducation {
  degree: string
  school: string
  location: string
  start: string
  end: string
  details: string[]
}

export interface CvSkillGroup {
  label: string
  items: string[]
}

/** CV adapté à une offre. Les coordonnées n'y figurent pas : elles viennent du profil au moment de l'affichage. */
export interface TailoredCv {
  /** Titre placé sous le nom, aligné sur l'intitulé de l'offre. */
  headline: string
  summary: string
  skills: CvSkillGroup[]
  experiences: CvExperience[]
  projects: CvProject[]
  education: CvEducation[]
  certifications: string[]
  languages: string[]
  interests: string[]
  /** Mots-clés relevés dans l'offre : servent au calcul du score ATS. */
  keywords: CvKeyword[]
  /** Ce que Claude a modifié par rapport au CV de base, et pourquoi. */
  changes: string[]
  /** Points que Claude n'a pas pu confirmer avec le profil : à vérifier avant d'envoyer le CV. */
  toConfirm: string[]
  /** Numéro de version : 1 à la première génération, puis +1 à chaque amélioration importée. */
  revision: number
  generatedAt: string
}

export interface JobOffer {
  id: string
  companyId: string | null
  title: string
  url: string
  location: string
  contractType: string
  description: string
  requirements: string[]
  skills: string[]
  salary: string
  publishedAt: string | null
  source: string
  /** Date de début du contrat, telle qu'annoncée (texte libre : « septembre 2027 », « dès que possible »…). */
  startDate: string
  /** Durée du contrat (ex. « 12 mois »). */
  duration: string
  /** Rythme d'alternance annoncé. */
  rhythm: string
  /** Niveau d'études préparé ou demandé (ex. « Bac+3 »). */
  studyLevel: string
  /** Raisons pour lesquelles l'offre a été retenue lors d'une recherche Claude. */
  matchReasons: string[]
  /** Date limite annoncée par l'annonce (YYYY-MM-DD) : passée, l'offre est considérée comme expirée. */
  expiresAt: string | null
  /** Date (YYYY-MM-DD) à laquelle Claude a confirmé l'état de l'annonce. */
  verifiedAt: string | null
  availability: JobAvailability
  discoveredAt: string
  status: JobStatus
  notes: string
  /**
   * 0-100, fourni par Claude. Si `analysis` est null, c'est une estimation rapide issue d'une recherche ;
   * sinon c'est le score de l'analyse détaillée. null = aucun score.
   */
  compatibilityScore: number | null
  analysis: ClaudeAnalysis | null
  coverLetters: CoverLetters | null
  /** CV adapté à cette offre, importé depuis Claude puis éventuellement retouché. */
  cv: TailoredCv | null
  application: Application
  lastActionAt: string
  createdAt: string
  updatedAt: string
}

export type PromptKind =
  | 'searchCompanies'
  | 'searchJobs'
  | 'findCompanyJobs'
  | 'verifyJob'
  | 'similarCompanies'
  | 'analyzeJob'
  | 'coverLetter'
  | 'tailorCv'
  | 'findContacts'
  | 'contactMessage'
  | 'companyCvs'

export interface PromptResult {
  kind: PromptKind
  title: string
  text: string
  /** Offre visée : sert de cible à l'import du résultat. */
  jobId?: string
  /** Entreprise visée : le résultat importé lui est rattaché même si Claude l'orthographie autrement. */
  companyId?: string
  /** Vrai si la réponse est un texte à copier (message, e-mail) et non un JSON à importer. */
  noImport?: boolean
  /** Marche à suivre affichée au-dessus du prompt, si elle diffère de l'habituelle. */
  steps?: string[]
}

export interface FollowUpTask {
  /** Offre concernée ; absent pour la relance d'une candidature spontanée. */
  jobId?: string
  /** Entreprise concernée par une relance de candidature spontanée. */
  companyId?: string
  /** 'send' : candidature prête, sans date, à envoyer. */
  kind: 'followup' | 'interview' | 'prospect' | 'send'
  dueDate: string
  label: string
  overdue: boolean
}

/** Commune localisée avec l'API Géo, mémorisée pour pré-remplir les sites qui exigent un code ou des coordonnées. */
export interface Place {
  /** Ville saisie (normalisée) : si elle change, la commune est à localiser à nouveau. */
  query: string
  code: string
  name: string
  department: string
  postalCode: string
  lat: number
  lon: number
}

export interface AppSettings {
  claudeUrl: string
  activeCriteriaId: string | null
  followUpDays: number
  place: Place | null
}

export interface StoredFile {
  id: 'cv' | 'letter'
  name: string
  mimeType: string
  size: number
  blob: Blob
  addedAt: string
}

export interface AppData {
  profile: Profile
  criteria: SearchCriteria[]
  companies: Company[]
  jobs: JobOffer[]
  settings: AppSettings
  files: StoredFile[]
}

/** Format du fichier de sauvegarde JSON (fichiers encodés en base64). */
export interface BackupFile {
  format: 'suivi-alternance-backup'
  version: 1
  exportedAt: string
  profile: Profile
  criteria: SearchCriteria[]
  companies: Company[]
  jobs: JobOffer[]
  settings: AppSettings
  files: Array<Omit<StoredFile, 'blob'> & { dataBase64: string }>
}
