import { TriangleAlert } from 'lucide-react'
import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  /** Un changement de valeur (la page affichée) efface l'erreur. */
  resetKey: string
}

interface State {
  error: Error | null
  resetKey: string
}

/** Une donnée inattendue ne doit pas vider l'écran : on montre l'erreur et le chemin vers la sauvegarde. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey }

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="card mx-auto my-10 max-w-xl space-y-3 p-6">
        <h2 className="flex items-center gap-2 font-semibold text-foreground">
          <TriangleAlert className="h-5 w-5 text-danger" aria-hidden /> Cette page n'a pas pu s'afficher
        </h2>
        <p className="text-sm text-muted-foreground">
          Vos données sont toujours dans ce navigateur. Rechargez la page ; si l'erreur revient, exportez une sauvegarde depuis la page Données avant toute autre action.
        </p>
        <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">Détail : {this.state.error.message}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => window.location.reload()}>Recharger</button>
          <a className="btn-secondary" href="#/donnees">Aller à la page Données</a>
        </div>
      </div>
    )
  }
}
