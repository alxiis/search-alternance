import { Briefcase, Building2, Database, CalendarDays, KanbanSquare, Lock, Search, SlidersHorizontal, Target, UserRound, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '../utils/text'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

interface NavGroup {
  title: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  { title: 'Vue d’ensemble', items: [{ to: '/', label: 'Accueil', icon: CalendarDays }] },
  {
    title: 'Candidatures',
    items: [
      { to: '/offres', label: 'Offres', icon: Briefcase },
      { to: '/kanban', label: 'Kanban', icon: KanbanSquare },
      { to: '/entreprises', label: 'Entreprises', icon: Building2 },
    ],
  },
  {
    title: 'Recherche',
    items: [
      { to: '/recherche', label: 'Recherche Claude', icon: Search },
      { to: '/prospection', label: 'Prospection', icon: Target },
      { to: '/criteres', label: 'Critères de recherche', icon: SlidersHorizontal },
    ],
  },
  {
    title: 'Mon espace',
    items: [
      { to: '/profil', label: 'Profil', icon: UserRound },
      { to: '/donnees', label: 'Données', icon: Database },
    ],
  },
]

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items)

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex h-full flex-col overflow-y-auto bg-nav px-3.5 py-6 text-nav-foreground" aria-label="Navigation principale">
      <p className="mb-6 px-3 font-display text-xl font-semibold tracking-tight text-white">Suivi Alternance</p>

      <div className="space-y-5">
        {NAV_GROUPS.map((group) => (
          <ul key={group.title} className="space-y-0.5" aria-label={group.title}>
            {group.items.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors duration-150 focus-visible:outline-sun',
                      isActive ? 'bg-sun font-semibold text-sun-foreground' : 'font-medium hover:bg-nav-hover hover:text-white',
                    )
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        ))}
      </div>

      <p className="mt-auto flex items-start gap-2 px-3 pt-6 text-sm leading-snug">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        Données gardées dans ce navigateur uniquement.
      </p>
    </nav>
  )
}
