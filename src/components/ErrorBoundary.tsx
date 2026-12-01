import { Component, type ReactNode } from 'react'
import { tr } from '../i18n'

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
        <b>{tr('La flaque a débordé.')}</b>
        <p>{tr('Quelque chose s’est cassé. Ta partie est sauvegardée, rien n’est perdu.')}</p>
        <button className="quiz__btn" onClick={() => location.reload()}>{tr('recharger le jeu')}</button>
      </div>
    )
  }
}
