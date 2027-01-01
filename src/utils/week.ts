import { CLOSED_STATUSES } from '../data/constants'
import type { Company, FollowUpTask, JobOffer } from '../types'
import { addDays, formatShortDate, parseIsoDate, today, toIsoDate } from './dates'
import { buildTasks } from './tasks'

/** Nombre de jours affichés après aujourd'hui. */
const NEXT_DAYS = 6

export interface WeekDay {
  date: string
  /** Week-end ou jour férié : inutile d'y prévoir une relance. */
  off: boolean
  holiday: string | null
  tasks: FollowUpTask[]
}

export interface Week {
  /** À faire aujourd'hui, retards compris. */
  todo: FollowUpTask[]
  days: WeekDay[]
  later: FollowUpTask[]
}

const FIXED_HOLIDAYS: Record<string, string> = {
  '01-01': 'Jour de l’An',
  '05-01': 'Fête du Travail',
  '05-08': '8 mai',
  '07-14': 'Fête nationale',
  '08-15': 'Assomption',
  '11-01': 'Toussaint',
  '11-11': '11 novembre',
  '12-25': 'Noël',
}

/** Dimanche de Pâques (algorithme de Meeus, calendrier grégorien). */
function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return toIsoDate(new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1))
}

/** Nom du jour férié (France métropolitaine, hors Alsace-Moselle), ou null. */
export function holidayName(iso: string): string | null {
  const fixed = FIXED_HOLIDAYS[iso.slice(5)]
  if (fixed) return fixed
  const easter = easterSunday(Number(iso.slice(0, 4)))
  if (iso === addDays(easter, 1)) return 'Lundi de Pâques'
  if (iso === addDays(easter, 39)) return 'Ascension'
  if (iso === addDays(easter, 50)) return 'Lundi de Pentecôte'
  return null
}

const isWeekend = (iso: string) => [0, 6].includes(parseIsoDate(iso).getDay())

/** Offre qui attend une action aujourd'hui : relance due, entretien du jour ou candidature prête à partir. */
export function isTodo(job: JobOffer, now = today()): boolean {
  if (CLOSED_STATUSES.includes(job.status)) return false
  const { followUpDate, interviewDate } = job.application
  return job.status === 'prepared' || (followUpDate !== null && followUpDate <= now) || interviewDate === now
}

const rank = (t: FollowUpTask) => (t.overdue ? 0 : t.kind === 'interview' ? 1 : t.kind === 'send' ? 3 : 2)

export function buildWeek(jobs: JobOffer[], companies: Company[] = [], now = today()): Week {
  const ready = new Set(jobs.filter((j) => j.status === 'prepared').map((j) => j.id))
  const dated = buildTasks(jobs, companies, now)
  const todo: FollowUpTask[] = [
    // Une candidature prête mais pas encore envoyée n'a rien à relancer : elle n'apparaît que comme « à envoyer ».
    ...dated.filter((t) => t.dueDate <= now && !(t.kind === 'followup' && t.jobId && ready.has(t.jobId))),
    ...[...ready].map((jobId): FollowUpTask => ({ jobId, kind: 'send', dueDate: now, label: 'Candidature à envoyer', overdue: false })),
  ]
  const days = Array.from({ length: NEXT_DAYS }, (_, i): WeekDay => {
    const date = addDays(now, i + 1)
    const holiday = holidayName(date)
    return { date, holiday, off: holiday !== null || isWeekend(date), tasks: dated.filter((t) => t.dueDate === date) }
  })
  return {
    todo: todo.sort((a, b) => rank(a) - rank(b) || a.dueDate.localeCompare(b.dueDate)),
    days,
    later: dated.filter((t) => t.dueDate > addDays(now, NEXT_DAYS)),
  }
}

const WORDS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix']
const inWords = (n: number) => WORDS[n] ?? String(n)
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Titre de l'accueil, en une ou deux lignes. */
export function weekHeadline(todo: number, interviews: number): string[] {
  const first = todo === 0 ? 'Rien à faire aujourd’hui' : todo === 1 ? 'Une action aujourd’hui' : `${capitalize(inWords(todo))} actions aujourd’hui`
  if (!interviews) return [first]
  return [`${first},`, interviews === 1 ? 'un entretien à venir' : `${inWords(interviews)} entretiens à venir`]
}

/** Ce qui attend une offre, du plus pressant au moins pressant. */
export type StepLevel = 'late' | 'today' | 'planned' | 'idle' | 'closed'

export interface NextStep {
  kind: 'interview' | 'followup' | 'send' | 'none'
  level: StepLevel
  label: string
  date: string | null
}

export function nextStep(job: JobOffer, now = today()): NextStep {
  const { followUpDate, interviewDate } = job.application
  if (CLOSED_STATUSES.includes(job.status)) return { kind: 'none', level: 'closed', label: 'Terminée', date: null }
  if (interviewDate === now) return { kind: 'interview', level: 'today', label: 'Entretien aujourd’hui', date: now }
  if (job.status === 'prepared') return { kind: 'send', level: 'today', label: 'À envoyer', date: now }
  if (followUpDate && followUpDate < now) return { kind: 'followup', level: 'late', label: `Relance en retard, ${formatShortDate(followUpDate)}`, date: followUpDate }
  if (followUpDate === now) return { kind: 'followup', level: 'today', label: 'Relance aujourd’hui', date: now }
  if (interviewDate && interviewDate > now && (!followUpDate || interviewDate <= followUpDate)) return { kind: 'interview', level: 'planned', label: `Entretien, ${formatShortDate(interviewDate)}`, date: interviewDate }
  if (followUpDate) return { kind: 'followup', level: 'planned', label: `Relance, ${formatShortDate(followUpDate)}`, date: followUpDate }
  if (interviewDate) return { kind: 'interview', level: 'idle', label: `Entretien passé, ${formatShortDate(interviewDate)}`, date: null }
  if (job.status === 'to_analyze') return { kind: 'none', level: 'idle', label: 'À analyser', date: null }
  if (job.status === 'to_apply') return { kind: 'none', level: 'idle', label: 'À candidater', date: null }
  return { kind: 'none', level: 'idle', label: 'Aucune relance prévue', date: null }
}

const LEVELS: StepLevel[] = ['late', 'today', 'planned', 'idle', 'closed']

/** Clé de tri : urgence, puis date, puis score décroissant. */
export function urgencyKey(job: JobOffer, now = today()): string {
  const { level, date } = nextStep(job, now)
  return `${LEVELS.indexOf(level)}|${date ?? '9999'}|${String(100 - (job.compatibilityScore ?? 0)).padStart(3, '0')}`
}

export function sortByUrgency(jobs: JobOffer[], now = today()): JobOffer[] {
  return [...jobs].sort((a, b) => urgencyKey(a, now).localeCompare(urgencyKey(b, now)))
}
