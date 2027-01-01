import type { PromptResult } from '../types'
import { Modal } from './Modal'
import { PromptPanel } from './PromptPanel'

interface Props {
  result: PromptResult
  onClose: () => void
  onImport: () => void
}

export function PromptModal({ result, onClose, onImport }: Props) {
  const steps = result.steps ?? [
    'Copiez le prompt puis ouvrez Claude.',
    'Collez-le dans une conversation où la recherche web est activée, et laissez Claude faire ses recherches.',
    result.noImport ? 'Copiez le texte obtenu : il est prêt à être envoyé.' : 'Copiez toute sa réponse (ou seulement le bloc JSON final) et revenez cliquer sur « Importer le résultat ».',
  ]
  return (
    <Modal title={result.title} onClose={onClose}>
      <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        {steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      <PromptPanel text={result.text} onImport={result.noImport ? undefined : onImport} />
    </Modal>
  )
}
