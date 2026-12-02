// Petites icônes au trait pour les boutons d'options (même épaisseur d'encre que les bordures).
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 16 16" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
)
export const SaveIcon = () => <Icon d="M8 2 V9.5 M4.8 6.6 L8 9.8 L11.2 6.6 M2 10.5 V14 H14 V10.5" />
export const SoundIcon = ({ muted }: { muted: boolean }) =>
  <Icon d={'M2 6 H4.6 L8 3 V13 L4.6 10 H2 Z ' + (muted ? 'M11 6.2 L14.4 9.8 M14.4 6.2 L11 9.8' : 'M10.6 6 C11.6 7.2 11.6 8.8 10.6 10 M12.8 4.2 C14.8 6.4 14.8 9.6 12.8 11.8')} />
export const RestartIcon = () => <Icon d="M3 3 V6.4 H6.4 M3.2 6.2 C4.4 3.6 7 2.4 9.4 2.8 C12.4 3.4 14 6 13.6 8.8 C13.2 11.8 10.4 13.8 7.6 13.4 C5.4 13 3.8 11.6 3.2 9.8" />
export const BellIcon = () => <Icon d="M8 2 C5.6 2 4.4 3.8 4.4 6 V9 L3 11.4 H13 L11.6 9 V6 C11.6 3.8 10.4 2 8 2 Z M6.6 13.2 C7 14.2 9 14.2 9.4 13.2" />
export const CloseIcon = () => <Icon d="M4 4 L12 12 M12 4 L4 12" />
