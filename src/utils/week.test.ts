import { describe, expect, test } from 'vitest'
import { emptyCompany, emptyJob } from '../lib/factories'
import type { Application, Company, JobOffer, JobStatus } from '../types'
import { followUpDone } from './tasks'
import { buildWeek, holidayName, isTodo, nextStep, sortByUrgency, weekHeadline } from './week'

const NOW = '2026-12-24' // un jeudi
const job = (title: string, status: JobStatus, application: Partial<Application> = {}): JobOffer => {
  const base = emptyJob()
  return { ...base, id: title, title, status, application: { ...base.application, ...application } }
}
const company = (name: string, patch: Partial<Company>): Company => ({ ...emptyCompany(name), id: name, ...patch })

describe('semaine de l’accueil', () => {
  test('aujourd’hui réunit les retards, les relances du jour, les entretiens du jour et les candidatures prêtes', () => {
    const { todo } = buildWeek([
      job('prête', 'prepared'),
      job('du jour', 'applied', { followUpDate: NOW }),
      job('en retard', 'applied', { followUpDate: '2026-12-20' }),
      job('entretien', 'interview', { interviewDate: NOW }),
      job('demain', 'applied', { followUpDate: '2026-12-25' }),
    ], [], NOW)
    expect(todo.map((t) => [t.jobId, t.kind, t.overdue])).toEqual([
      ['en retard', 'followup', true],
      ['entretien', 'interview', false],
      ['du jour', 'followup', false],
      ['prête', 'send', false],
    ])
  })

  test('une offre refusée ou acceptée ne demande plus rien', () => {
    const { todo, days, later } = buildWeek([
      job('refusée', 'rejected', { followUpDate: NOW, interviewDate: '2026-12-26' }),
      job('acceptée', 'accepted', { followUpDate: '2026-12-26' }),
    ], [], NOW)
    expect([todo.length, days.flatMap((d) => d.tasks).length, later.length]).toEqual([0, 0, 0])
  })

  test('une offre prête dont la relance est due n’apparaît qu’une fois', () => {
    const { todo } = buildWeek([job('prête', 'prepared', { followUpDate: NOW })], [], NOW)
    expect(todo).toHaveLength(1)
    expect(todo[0]?.kind).toBe('send')
  })

  test('les six jours suivants reçoivent leurs échéances, le reste va dans « plus tard »', () => {
    const { days, later } = buildWeek(
      [job('A', 'interview', { interviewDate: '2026-12-28' }), job('B', 'applied', { followUpDate: '2026-12-31' })],
      [company('C', { prospectStatus: 'contacted', followUpDate: '2026-12-30' })],
      NOW,
    )
    expect(days.map((d) => d.date)).toEqual(['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30'])
    expect(days[3]?.tasks.map((t) => t.jobId)).toEqual(['A'])
    expect(days[5]?.tasks.map((t) => t.companyId)).toEqual(['C'])
    expect(later.map((t) => t.jobId)).toEqual(['B'])
    expect(days.map((d) => d.off)).toEqual([true, true, true, false, false, false])
  })
})

test('les jours fériés sont reconnus, Pâques compris', () => {
  expect(holidayName('2026-12-25')).toBe('Noël')
  expect(holidayName('2027-03-29')).toBe('Lundi de Pâques')
  expect(holidayName('2027-05-06')).toBe('Ascension')
  expect(holidayName('2027-05-17')).toBe('Lundi de Pentecôte')
  expect(holidayName('2026-12-24')).toBeNull()
})

test('le titre dit ce qu’il y a à faire, au bon nombre', () => {
  expect(weekHeadline(3, 2)).toEqual(['Trois actions aujourd’hui,', 'deux entretiens à venir'])
  expect(weekHeadline(1, 1)).toEqual(['Une action aujourd’hui,', 'un entretien à venir'])
  expect(weekHeadline(0, 1)).toEqual(['Rien à faire aujourd’hui,', 'un entretien à venir'])
  expect(weekHeadline(12, 0)).toEqual(['12 actions aujourd’hui'])
  expect(weekHeadline(0, 0)).toEqual(['Rien à faire aujourd’hui'])
})

test('« à traiter » suit la même règle que l’accueil', () => {
  expect(isTodo(job('a', 'prepared'), NOW)).toBe(true)
  expect(isTodo(job('b', 'applied', { followUpDate: '2026-12-20' }), NOW)).toBe(true)
  expect(isTodo(job('c', 'interview', { interviewDate: NOW }), NOW)).toBe(true)
  expect(isTodo(job('d', 'applied', { followUpDate: '2026-12-25' }), NOW)).toBe(false)
  expect(isTodo(job('e', 'archived', { followUpDate: '2026-12-20' }), NOW)).toBe(false)
})

test('une relance faite est datée et la suivante programmée, sans perdre le reste du suivi', () => {
  const done = followUpDone(job('a', 'followup', { followUpDate: '2026-12-20', nextAction: 'Appeler', appliedAt: '2026-12-10' }), 7, NOW)
  expect(done.status).toBe('applied')
  expect(done.application).toMatchObject({ lastContactAt: NOW, followUpDate: '2026-12-31', nextAction: 'Appeler', appliedAt: '2026-12-10' })
  expect(followUpDone(job('b', 'interview'), 7, NOW).status).toBe('interview')
})

describe('prochaine étape d’une offre', () => {
  const step = (status: JobStatus, app: Partial<Application> = {}) => {
    const { level, label } = nextStep(job('x', status, app), NOW)
    return [level, label]
  }

  test('le plus pressant l’emporte', () => {
    expect(step('applied', { followUpDate: '2026-12-23' })).toEqual(['late', 'Relance en retard, 23 déc.'])
    expect(step('interview', { interviewDate: NOW, followUpDate: '2026-12-30' })).toEqual(['today', 'Entretien aujourd’hui'])
    expect(step('applied', { followUpDate: NOW })).toEqual(['today', 'Relance aujourd’hui'])
    expect(step('prepared')).toEqual(['today', 'À envoyer'])
    expect(step('interview', { interviewDate: '2026-12-28', followUpDate: '2026-12-31' })).toEqual(['planned', 'Entretien, 28 déc.'])
    expect(step('applied', { followUpDate: '2026-12-31' })).toEqual(['planned', 'Relance, 31 déc.'])
  })

  test('sans échéance ou terminée, rien ne presse', () => {
    expect(step('to_analyze')).toEqual(['idle', 'À analyser'])
    expect(step('to_apply')).toEqual(['idle', 'À candidater'])
    expect(step('applied')).toEqual(['idle', 'Aucune relance prévue'])
    expect(step('interview', { interviewDate: '2026-12-20' })).toEqual(['idle', 'Entretien passé, 20 déc.'])
    expect(step('rejected', { followUpDate: NOW })).toEqual(['closed', 'Terminée'])
  })

  test('le tri met les retards en tête et les offres terminées à la fin', () => {
    const list = [
      job('fin', 'rejected'),
      job('sans date', 'to_apply'),
      job('28', 'interview', { interviewDate: '2026-12-28' }),
      job('26', 'applied', { followUpDate: '2026-12-26' }),
      job('retard', 'applied', { followUpDate: '2026-12-20' }),
    ]
    expect(sortByUrgency(list, NOW).map((j) => j.title)).toEqual(['retard', '26', '28', 'sans date', 'fin'])
  })
})
