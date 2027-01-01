import { describe, expect, test } from 'vitest'
import { emptyCompany, emptyCriteria, emptyProfile } from '../lib/factories'
import { buildFindCompanyJobsPrompt } from './findCompanyJobs'
import { buildFindContactsPrompt } from './findContacts'
import { criteriaToText, profileToText } from './format'
import { buildSearchCompaniesPrompt } from './searchCompanies'
import { buildSearchJobsPrompt } from './searchJobs'
import { buildSimilarCompaniesPrompt } from './similarCompanies'

const CV = `Camille EXEMPLE
camille.exemple@mail.test | 06 12 34 56 78 | 12 bis rue des Lilas, 31000 Toulouse
Technicien support, 404 tickets traités en 2026
Projet Labo : 3 VLAN, 10 machines, supervision Zabbix`

const text = (patch: Partial<ReturnType<typeof emptyProfile>>) => profileToText({ ...emptyProfile(), ...patch }, { includeLetter: true })

describe('coordonnées dans les prompts', () => {
  test('le texte du CV perd e-mail, téléphone et adresse, et garde le reste', () => {
    const out = text({ cvText: CV })
    expect(out).not.toMatch(/camille\.exemple@/)
    expect(out).not.toContain('06 12 34 56 78')
    expect(out).not.toContain('rue des Lilas')
    expect(out).not.toContain('31000')
    expect(out).toContain('404 tickets traités en 2026')
    expect(out).toContain('3 VLAN, 10 machines, supervision Zabbix')
  })

  test.each(['+33 6 12 34 56 78', '+33612345678', '0033 6 12 34 56 78', '06.12.34.56.78', '0612345678', '+33 (0)6 12 34 56 78', '06-12-34-56-78'])('téléphone écrit %s', (phone) => {
    const out = text({ cvText: `Tél. ${phone} fin` })
    expect(out).not.toMatch(/12.?34.?56/)
    expect(out).toContain('fin')
  })

  test('une adresse sur une seule ligne n’emporte pas la suite du CV', () => {
    const out = text({ cvText: '5 avenue Jean Jaurès 31770 Colomiers Alternant technicien IT chez Exemple' })
    expect(out).not.toContain('Jaurès')
    expect(out).toContain('Alternant technicien IT chez Exemple')
  })

  test('les autres textes libres et la lettre sont nettoyés aussi', () => {
    const leak = 'écrire à moi@mail.test'
    expect(text({ experiences: leak, projects: leak, extraInfo: leak, letterText: leak })).not.toContain('moi@mail.test')
  })

  test('les coordonnées saisies dans le profil sont retirées même sous un format inhabituel', () => {
    expect(text({ phone: '+32 470 12 34 56', cvText: 'Contact : +32 470 12 34 56' })).not.toContain('470')
  })

  test('les nombres et les expressions courantes ne sont pas pris pour des coordonnées', () => {
    const cv = 'Parc de 250 postes, 3 cours de Python, 2 places de marché, réseau 192.168.10.0/24, du 01/09/2024 au 31/08/2027'
    expect(text({ cvText: cv })).toContain(cv)
  })
})

describe('un seul rayon et plusieurs intitulés', () => {
  const profile = { ...emptyProfile(), city: 'Toulouse', mobilityRadiusKm: 30 }
  const criteria = { ...emptyCriteria(), jobTitle: 'Analyste SOC', otherTitles: ['Administrateur systèmes'], city: 'Colomiers', radiusKm: 40, maxAgeDays: 0 }
  const builders = [
    () => buildSearchJobsPrompt(profile, criteria),
    () => buildSearchCompaniesPrompt(profile, criteria),
    () => buildFindCompanyJobsPrompt(emptyCompany('X'), profile, criteria),
    () => buildSimilarCompaniesPrompt(emptyCompany('X'), profile, criteria),
    () => buildFindContactsPrompt(emptyCompany('X'), profile, criteria),
  ]
  test.each(builders)('le rayon des critères remplace celui du profil (prompt %#)', (build) => {
    expect(build()).toContain('40 km')
    expect(build()).not.toContain('30 km')
  })
  test('sans rayon dans les critères, celui du profil est gardé', () => {
    expect(buildSearchJobsPrompt(profile, { ...criteria, radiusKm: 0 })).toContain('30 km')
    expect(buildSearchJobsPrompt(profile, undefined)).toContain('30 km')
  })
  test('tous les intitulés sont dans les critères', () => {
    const out = criteriaToText(criteria)
    expect(out).toContain('Analyste SOC')
    expect(out).toContain('Administrateur systèmes')
  })
})

test('les séparateurs restés seuls après le retrait des coordonnées disparaissent', () => {
  const out = text({ cvText: 'Camille EXEMPLE\ncamille@mail.test | 06 12 34 56 78 | 12 rue des Lilas, 31000 Toulouse | Permis B\n• Python | Bash\n- Support N1' })
  expect(out).toContain('Camille EXEMPLE\nToulouse | Permis B\n• Python | Bash\n- Support N1')
})
