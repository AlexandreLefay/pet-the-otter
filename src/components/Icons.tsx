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
/** Le logo de Discord, en encre comme le reste. */
export const DiscordIcon = () => (
  <svg viewBox="0 0 24 24" width={15} height={15} fill="currentColor" fillRule="evenodd" aria-hidden>
    <path d="M20.3 4.4 A19.6 19.6 0 0 0 15.4 2.9 L14.8 4.2 A18 18 0 0 0 9.2 4.2 L8.6 2.9 A19.6 19.6 0 0 0 3.7 4.4 C0.6 9 -0.3 13.6 0.1 18.1 A19.8 19.8 0 0 0 6.1 21.1 L7.4 19 A12.8 12.8 0 0 1 5.4 18 L5.9 17.6 A14.1 14.1 0 0 0 18.1 17.6 L18.6 18 A12.8 12.8 0 0 1 16.6 19 L17.9 21.1 A19.7 19.7 0 0 0 23.9 18.1 C24.4 12.9 23 8.3 20.3 4.4 Z M8.3 16.2 C7.2 16.2 6.3 15.2 6.3 14 C6.3 12.8 7.2 11.8 8.3 11.8 C9.4 11.8 10.3 12.8 10.3 14 C10.3 15.2 9.4 16.2 8.3 16.2 Z M15.7 16.2 C14.6 16.2 13.7 15.2 13.7 14 C13.7 12.8 14.6 11.8 15.7 11.8 C16.8 11.8 17.7 12.8 17.7 14 C17.7 15.2 16.8 16.2 15.7 16.2 Z" />
  </svg>
)
export const CloseIcon = () => <Icon d="M4 4 L12 12 M12 4 L4 12" />
