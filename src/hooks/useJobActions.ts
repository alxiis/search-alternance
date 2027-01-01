import type { JobOffer } from '../types'
import { addDays, formatShortDate, today } from '../utils/dates'
import { followUpDone } from '../utils/tasks'
import { useStore } from './useStore'
import { useToast } from './useToast'

const POSTPONE_DAYS = 3

/** Gestes rapides du suivi, communs à l'accueil et à la page Offres. Un échec d'enregistrement est déjà signalé par le store. */
export function useJobActions() {
  const { data, updateJob, setJobStatus } = useStore()
  const { notify } = useToast()

  return {
    async markFollowedUp(job: JobOffer) {
      const patch = followUpDone(job, data.settings.followUpDays)
      try {
        await updateJob(job.id, patch)
        notify(`Relance notée, la prochaine est prévue le ${formatShortDate(patch.application?.followUpDate)}`)
      } catch { /* déjà signalé */ }
    },
    async postpone(job: JobOffer) {
      const followUpDate = addDays(today(), POSTPONE_DAYS)
      try {
        await updateJob(job.id, { application: { ...job.application, followUpDate } })
        notify(`Relance reportée au ${formatShortDate(followUpDate)}`)
      } catch { /* déjà signalé */ }
    },
    async markSent(job: JobOffer) {
      try {
        await setJobStatus(job.id, 'applied')
        notify('Candidature marquée comme envoyée. Une relance est programmée.')
      } catch { /* déjà signalé */ }
    },
  }
}
