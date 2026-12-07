import { tr } from '../i18n'

// ——— Les nouveautés du jeu, montrées sous la cloche (components/Bell.tsx) avec les messages de
// l'administrateur (/news dans la base). La plus récente en tête. **Sans spoil** : ni le
// Percepteur, ni la sœur, ni la fusée, ni la fin. `t` = midi du jour de la mise à jour.

export interface NewsItem { id: string; text: string; t: number }

const day = (d: string) => Date.parse(`${d}T12:00:00`)

export const NEWS: NewsItem[] = [
  { id: 'drag', t: day('2026-12-07'), text: tr('Une nouvelle loutre dans la famille : Reine Écume, loutre drag. Longs cheveux lisses, faux cils et soutien-gorge en coquillages.') },
  { id: 'boutique', t: day('2026-12-04'), text: tr('La boutique tient en une seule liste, du moins cher au plus cher, avec une image pour chaque achat : chaque nouvel achat dévoile le suivant.') },
  { id: 'arrivee', t: day('2026-12-03'), text: tr('L’animation d’arrivée a gagné une côte et son phare au loin, une houle plus forte dans l’orage, et des sons de mer, de pluie et d’orage plus vrais. À revoir dans l’onglet Histoire.') },
  { id: 'onsen', t: day('2026-12-03'), text: tr('Le casino a fermé : à sa place, un onsen à ciel ouvert, avec de la vapeur et des loutres en serviette. Tes achats y sont toujours.') },
  { id: 'atelier', t: day('2026-12-03'), text: tr('Au bord de la flaque, une vieille cabane sur pilotis : l’atelier de la loutre. Et la flaque s’agrandit plus en douceur quand la famille grandit.') },
  { id: 'cloche', t: day('2026-12-02'), text: tr('Nouveau : cette cloche. Les nouveautés du jeu et les messages de l’équipe y restent, pour les relire quand tu veux.') },
  { id: 'anglais', t: day('2026-12-01'), text: tr('Le jeu existe aussi en anglais : le bouton de langue est en bas, à côté de la sauvegarde.') },
  { id: 'idees', t: day('2026-12-01'), text: tr('Une boîte à idées dans l’onglet Suggestions : on lit tout.') },
  { id: 'copie', t: day('2026-11-30'), text: tr('La loutre te propose de temps en temps de garder une copie de ta partie. Un code à coller ailleurs, et rien n’est perdu.') },
  { id: 'logo', t: day('2026-11-30'), text: tr('Un nouveau logo, et une icône pour mettre le jeu sur l’écran d’accueil du téléphone.') },
  { id: 'arene', t: day('2026-11-30'), text: tr('Les combats de l’arène sont refaits : plein écran, au tour par tour, avec des faiblesses à découvrir.') },
  { id: 'classement', t: day('2026-11-29'), text: tr('Un classement en ligne : choisis un pseudo et compare tes galets à ceux des autres loutres.') },
  { id: 'biplan', t: day('2026-11-29'), text: tr('Clique sur le biplan pour le piloter au-dessus de la flaque.') },
]
