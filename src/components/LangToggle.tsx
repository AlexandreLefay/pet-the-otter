import { lang, setLang } from '../i18n'

/** Passe du français à l'anglais, ou l'inverse (la page se recharge, la partie est sauvegardée). */
export function LangToggle() {
  const next = lang === 'fr' ? 'en' : 'fr'
  return (
    <button className="btn-s lang" lang={next} onClick={() => setLang(next)} title={next === 'en' ? 'Play in English' : 'Jouer en français'}>
      <svg viewBox="0 0 16 16" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden><circle cx={8} cy={8} r={6.2} /><path d="M1.8 8 H14.2 M8 1.8 C4.6 5.2 4.6 10.8 8 14.2 C11.4 10.8 11.4 5.2 8 1.8" /></svg>
      {next === 'en' ? 'English' : 'Français'}
    </button>
  )
}
