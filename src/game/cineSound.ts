import { battleSound } from './battleSound'
import { sound } from './sound'
import { stormSound, type Weather } from './stormSound'

// ——— Les sons des animations d'histoire. Avant le premier geste du joueur, le navigateur bloque
// l'audio : on ne programme rien (tout sortirait d'un coup au premier clic).

const ready = () => (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? false
const on = (f: () => void) => () => { if (ready()) f() }

export const cineSound = {
  sea: on(() => battleSound.wind()),
  slip: on(() => battleSound.hop()),
  thunder: on(() => { battleSound.boom(); battleSound.rumble() }),
  /** la mer de nuit de l'arrivée, dosée à chaque image (elle s'éteint seule quand on cesse) */
  weather: (w: Weather) => { if (ready()) stormSound.keep(w) },
  /** un vrai tonnerre : claquement si `near` est grand, puis un roulement */
  storm: (near: number) => { if (ready()) stormSound.thunder(near) },
  gale: on(() => { battleSound.wind(); battleSound.rumble() }),
  rise: on(() => battleSound.choir()),
  star: on(() => battleSound.note(4)),
  slam: on(() => battleSound.slam()),
  step: on(() => battleSound.tick(0)),
  paper: on(() => battleSound.dash()),
  lift: (i: number) => { if (ready()) battleSound.note(i) },
  clunk: (i: number) => { if (ready()) battleSound.tick(i) },
  hum: on(() => battleSound.choir()),
  launch: on(() => { battleSound.rumble(); battleSound.boom(); sound.tide() }),
  growl: on(() => battleSound.roar()),
}
