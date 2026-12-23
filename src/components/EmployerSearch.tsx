import { Radar } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Place } from '../types'
import { employerLinks } from '../utils/jobBoards'
import { BoardLinks } from './BoardLinks'
import { ChoiceChips } from './ChoiceChips'

/** Repère les entreprises qui utilisent une technologie, d'après leurs offres tous contrats confondus. */
export function EmployerSearch({ terms, where, radiusKm, place }: { terms: string[]; where: string; radiusKm: number; place: Place | null }) {
  const [chosen, setChosen] = useState('')
  const term = terms.includes(chosen) ? chosen : (terms[0] ?? '')
  return (
    <section className="card flex flex-col p-5">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-accent p-2 text-accent-foreground"><Radar className="h-5 w-5" aria-hidden /></div>
        <div>
          <h2 className="font-semibold text-foreground">Repérer des employeurs</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Offres <strong className="font-medium text-foreground">tous contrats confondus</strong>, surtout des CDI. Une entreprise qui recrute sur une technologie l'utilise sans doute : proposez-lui une candidature spontanée en alternance.
          </p>
        </div>
      </div>
      {term ? (
        <>
          <ChoiceChips label="Technologie à chercher" options={terms} value={term} onChange={setChosen} />
          <BoardLinks boards={employerLinks({ what: term, where, radiusKm, place })} />
          <p className="hint">
            Une entreprise vous intéresse ? Ajoutez-la dans <Link to="/entreprises" className="font-medium text-accent-foreground hover:underline">Entreprises</Link>, puis cherchez un interlocuteur depuis sa fiche.
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Ajoutez des technologies ou des mots-clés dans vos <Link to="/criteres" className="font-medium text-accent-foreground hover:underline">critères de recherche</Link> (Zabbix, Ansible, Microsoft 365…).
        </p>
      )}
    </section>
  )
}
