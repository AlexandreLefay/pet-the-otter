import { useSyncExternalStore } from 'react'

/** Téléphone (droit ou couché), comme dans index.css. */
const query = window.matchMedia('(max-width: 820px), (max-height: 500px)')
const subscribe = (f: () => void) => {
  query.addEventListener('change', f)
  return () => query.removeEventListener('change', f)
}
export const useMobile = () => useSyncExternalStore(subscribe, () => query.matches)
