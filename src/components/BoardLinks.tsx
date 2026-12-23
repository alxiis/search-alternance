import { ExternalLink } from 'lucide-react'
import type { JobBoardLink } from '../utils/jobBoards'

export function BoardLinks({ boards }: { boards: JobBoardLink[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {boards.map((b) => (
        <li key={b.name}>
          <a className="btn-secondary btn-sm" href={b.url} target="_blank" rel="noopener noreferrer" title={b.hint}>
            {b.name} <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  )
}
