import { battleSound } from './battleSound'
import { sound } from './sound'
import { stormSound, type Weather } from './stormSound'

// ——— Les sons des animations d'histoire. Avant le premier geste du joueur, le navigateur bloque
// l'audio : on ne programme rien (tout sortirait d'un coup au premier clic).

const ready = () => (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? false
const on = (f: () => void) => () => { if (ready()) f() }

export const cineSound = {
  sea: on(() => battleSound.wind()),
  /** une patte qui glisse dans l'eau */
  slip: on(() => stormSound.splash(0.35)),
  /** une vague qui s'écrase tout près */
  wave: on(() => stormSound.splash(1)),
  /** une rafale */
  gust: on(() => stormSound.gust()),
  thunder: on(() => { battleSound.boom(); battleSound.rumble() }),
  /** la mer de nuit de l'arrivée, dosée à chaque image (elle s'éteint seule quand on cesse) */
  weather: (w: Weather) => { if (ready()) stormSound.keep(w) },
  /** un vrai tonnerre : claquement si `near` est grand, puis un roulement */
  storm: (near: number) => { if (ready()) stormSound.thunder(near) },
  gale: on(() => { battleSound.wind(); battleSound.rumble() }),
  rise: on(() => battleSound.choir()),
  star: on(() => battleSound.note(4)),
  /** une case qui claque : un choc sourd, discret */
  slam: on(() => stormSound.thud()),
  step: on(() => battleSound.tick(0)),
  /** les bulles et les cases qui apparaissent : en silence (Alexandre, 03/12 : les bruitages de papier sonnaient faux) */
  paper: () => {},
  lift: (i: number) => { if (ready()) battleSound.note(i) },
  clunk: (i: number) => { if (ready()) battleSound.tick(i) },
  hum: on(() => battleSound.choir()),
  launch: on(() => { battleSound.rumble(); battleSound.boom(); sound.tide() }),
  growl: on(() => battleSound.roar()),
}
