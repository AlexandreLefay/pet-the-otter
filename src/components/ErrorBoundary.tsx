import { Component, type ReactNode } from 'react'

/** Si l'interface plante, la partie est sauvegardée : on propose de recharger plutôt qu'une page blanche. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { down: boolean }> {
  override state = { down: false }
  static getDerivedStateFromError() { return { down: true } }
  override componentDidCatch(err: unknown) {
    document.getElementById('boot')?.remove()
    console.error('[jeu]', err)
  }
  override render() {
    if (!this.state.down) return this.props.children
    return (
      <div className="crash" role="alert">
        <b>La flaque a débordé.</b>
        <p>Quelque chose s’est cassé. Ta partie est sauvegardée, rien n’est perdu.</p>
        <button className="quiz__btn" onClick={() => location.reload()}>recharger le jeu</button>
      </div>
    )
  }
}
