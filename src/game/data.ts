import { FACTS } from './facts'
import { tr } from '../i18n'
// Contenu du jeu : améliorations, succès, textes. Tout ce qui est « réglable » vit ici.

export type Category = 'caresses' | 'accessoires' | 'decors' | 'famille'

export interface Upgrade {
  id: string
  category: Category
  name: string
  desc: string
  base: number
  /** + galets par caresse */
  click?: number
  /** + galets par seconde */
  auto?: number
  /** texte affiché au premier achat */
  firstBuy?: string
  /** quantité maximale (ex. : un seul bébé) */
  max?: number
  /** amélioration à posséder avant de pouvoir acheter celle-ci */
  requires?: string
  /** nombre de grandes marées à avoir traversées pour la débloquer */
  minMarees?: number
}

export const COST_GROWTH = 1.15

export const UPGRADES: Upgrade[] = [
  // — Caresses (clic + auto, la boucle de base)
  { id: 'patte', category: 'caresses', name: tr('Patte douce'), desc: tr('+1 galet par caresse'), base: 15, click: 1 },
  { id: 'plume', category: 'caresses', name: tr('Plume d’oie'), desc: tr('la chatouille toute seule · +0,5 /s'), base: 40, auto: 0.5 },
  { id: 'galet', category: 'caresses', name: tr('Galet plat'), desc: tr('elle jongle avec · +3 /s'), base: 220, auto: 3, firstBuy: tr('Un galet a été promu chef de service.') },
  { id: 'gant', category: 'caresses', name: tr('Gant en laine'), desc: tr('+8 galets par caresse'), base: 1100, click: 8 },
  { id: 'bain', category: 'caresses', name: tr('Bain tiède'), desc: tr('elle se détend · +15 /s'), base: 2600, auto: 15 },
  { id: 'brosse', category: 'caresses', name: tr('Brosse douce'), desc: tr('à poils de blaireau, il est d’accord · +25 /caresse'), base: 12000, click: 25 },
  { id: 'riviere', category: 'caresses', name: tr('La rivière'), desc: tr('tout le monde vient · +350 /s'), base: 90000, auto: 350 },
  { id: 'massage', category: 'caresses', name: tr('Massage du dos'), desc: tr('elle grogne de plaisir · +200 /caresse'), base: 150000, click: 200 },
  { id: 'chatouilles', category: 'caresses', name: tr('Chatouilles expertes'), desc: tr('technique secrète des anciennes · +1 000 /caresse'), base: 3e6, click: 1000, minMarees: 1 },
  { id: 'berceuse', category: 'caresses', name: tr('La berceuse'), desc: tr('des notes flottent au-dessus du bébé · +1 200 /s'), base: 400000, auto: 1200, firstBuy: tr('Tout le monde chante la berceuse. Faux, mais avec conviction.') },
  { id: 'concert', category: 'caresses', name: tr('Concert sous l’eau'), desc: tr('on n’entend rien, c’est magnifique · +45 000 /s'), base: 1.5e8, auto: 45000, minMarees: 2, firstBuy: tr('Premier concert sous l’eau. Le public a applaudi avec ses nageoires.') },

  // — Accessoires (portés par la loutre, visibles dans la scène)
  { id: 'noeud', category: 'accessoires', name: tr('Nœud papillon'), desc: tr('elle se sent importante · +2 /caresse'), base: 500, click: 2, firstBuy: tr('La loutre porte un nœud papillon. Elle exige qu’on la vouvoie.') },
  { id: 'lunettes', category: 'accessoires', name: tr('Lunettes de soleil'), desc: tr('il n’y a pas de soleil · +20 /s'), base: 5000, auto: 20 },
  { id: 'echarpe', category: 'accessoires', name: tr('Écharpe tricotée'), desc: tr('elle n’a pas froid, mais quand même · +60 /s'), base: 18000, auto: 60 },
  { id: 'couronne', category: 'accessoires', name: tr('Couronne d’algues'), desc: tr('elle se sent reine · +40 /caresse'), base: 45000, click: 40, firstBuy: tr('La loutre porte une couronne. Elle a nommé le rocher ministre.') },
  { id: 'collier', category: 'accessoires', name: tr('Collier de coquillages'), desc: tr('ça fait clic-clic quand elle bouge · +600 /s'), base: 250000, auto: 600 },
  { id: 'cape', category: 'accessoires', name: tr('Une cape'), desc: tr('elle flotte derrière elle, très dramatique · +3 500 /s'), base: 6e6, auto: 3500, minMarees: 1, firstBuy: tr('La loutre porte une cape. Elle refuse d’expliquer pourquoi.') },
  { id: 'monocle', category: 'accessoires', name: tr('Le monocle'), desc: tr('pour lire les petits caractères · +9 000 /caresse'), base: 9e7, click: 9000, minMarees: 2 },

  // — Décors (posés dans la scène)
  { id: 'rocher', category: 'decors', name: tr('Un rocher'), desc: tr('il ne fait rien · +1 /s'), base: 120, auto: 1, firstBuy: tr('Le rocher a été embauché. Il ne fait rien, mais il le fait bien.') },
  { id: 'nenuphar', category: 'decors', name: tr('Nénuphar'), desc: tr('pour la déco · +13 /s'), base: 3200, auto: 13 },
  { id: 'bateau', category: 'decors', name: tr('Bateau en papier'), desc: tr('il ne va nulle part · +35 /s'), base: 9000, auto: 35 },
  { id: 'parasol', category: 'decors', name: tr('Un parasol'), desc: tr('pour l’ombre qu’il n’y a pas · +120 /s'), base: 30000, auto: 120 },
  { id: 'cascade', category: 'decors', name: tr('Une cascade'), desc: tr('l’eau tombe du bord du plateau · +700 /s'), base: 220000, auto: 700, max: 1, firstBuy: tr('Une cascade tombe du bord du plateau. Personne n’a jamais vu le fond.') },
  { id: 'casino', category: 'decors', name: tr('L’onsen'), desc: tr('un bain chaud à ciel ouvert, au fond du plateau · +500 /s'), base: 120000, auto: 500, max: 1, firstBuy: tr('Une source chaude a jailli au fond du plateau. On y entre en enlevant ses chaussures, que personne n’a.') },
  { id: 'blackjack', category: 'decors', name: tr('Le tonneau brûlant'), desc: tr('à l’onsen, deux degrés de trop · +400 /s'), base: 150000, auto: 400, max: 1, requires: 'casino', firstBuy: tr('Un tonneau d’eau brûlante. Une loutre y est entrée en disant « juste une minute ». C’était mardi.') },
  { id: 'chohan', category: 'decors', name: tr('Les lanternes de pierre'), desc: tr('deux lanternes, et un canard en bois qui fait des tours · +700 /s'), base: 260000, auto: 700, max: 1, requires: 'casino', firstBuy: tr('Deux lanternes de pierre autour du bain. Elles n’éclairent rien. Le canard en bois, lui, fait des tours.') },
  { id: 'roulette', category: 'decors', name: tr('La cascade chaude'), desc: tr('un tuyau de bambou qui masse les épaules · +1 000 /s'), base: 380000, auto: 1000, max: 1, requires: 'casino', firstBuy: tr('Un filet d’eau chaude tombe d’un bambou. On se met dessous, et on oublie un peu le milliard.') },
  { id: 'arene', category: 'decors', name: tr('L’arène de sable'), desc: tr('on s’y entraîne contre des vagues de chapardeurs · +900 /s'), base: 450000, auto: 900, max: 1, firstBuy: tr('Une arène de sable au bord du plateau. Les loutres s’y entraînent. Contre qui, on ne sait pas encore.') },
  { id: 'avion', category: 'decors', name: tr('La loutre aviatrice'), desc: tr('un vieux biplan et sa banderole « I ♥ OTTER » · +1 500 /s'), base: 500000, auto: 1500, max: 1, firstBuy: tr('Une loutre aviatrice survole le plateau avec une banderole. Personne ne sait qui l’a payée.') },
  { id: 'phare', category: 'decors', name: tr('Un phare'), desc: tr('il éclaire la flaque toute la nuit · +3 200 /s'), base: 1200000, auto: 3200, max: 1, firstBuy: tr('On a construit un phare. Les bateaux en papier sont soulagés.') },
  { id: 'moulin', category: 'decors', name: tr('Un moulin à eau'), desc: tr('il moud des galets en plus petits galets · +9 000 /s'), base: 2e7, auto: 9000, minMarees: 1 },
  { id: 'arcenciel', category: 'decors', name: tr('Un arc-en-ciel'), desc: tr('en noir et blanc, par souci d’élégance · +150 000 /s'), base: 7e8, auto: 150000, max: 1, minMarees: 3, firstBuy: tr('Un arc-en-ciel au-dessus de la flaque. Il est gris. Tout le monde trouve ça très chic.') },

  // — Famille (le bébé, puis d'autres loutres)
  { id: 'bebe', category: 'famille', name: tr('Le bébé'), desc: tr('il dort sur son ventre · +4 /s'), base: 300, auto: 4, max: 1, firstBuy: tr('Un bébé est apparu sur son ventre. Elle fait comme si c’était prévu.') },
  { id: 'amie', category: 'famille', name: tr('Une autre loutre'), desc: tr('elles se caressent entre elles · +80 /s'), base: 14000, auto: 80, firstBuy: tr('Une deuxième loutre est arrivée. Elle a apporté son propre galet.') },
  // l'ingénieur, Octave Rivet : le compagnon du chapitre 1 (identifiant « cousin », gardé pour les sauvegardes)
  { id: 'cousin', category: 'famille', name: tr('Octave Rivet, ingénieur'), desc: tr('il a vu de la lumière dans l’atelier · rejoint l’équipe · +250 /s'), base: 60000, auto: 250, max: 1, minMarees: 1 },
  { id: 'jumeau', category: 'famille', name: tr('Un deuxième bébé'), desc: tr('il dort à côté du premier · +250 /s'), base: 80000, auto: 250, max: 1, requires: 'bebe', firstBuy: tr('Un deuxième bébé ! La mère a deux pattes, c’est pile ce qu’il faut.') },
  { id: 'grandmere', category: 'famille', name: tr('La grand-mère'), desc: tr('elle raconte des histoires · +900 /s'), base: 300000, auto: 900, max: 1 },
  { id: 'sucree', category: 'famille', name: tr('La loutre sucrée'), desc: tr('moitié mer, moitié rivière, 100 % beau gosse · +1 900 /s'), base: 700000, auto: 1900, max: 1, firstBuy: tr('La loutre sucrée est arrivée. Moitié loutre de mer, moitié loutre de rivière, entièrement beau gosse. Trois amies sont tombées à l’eau. Elles y étaient déjà.') },
  { id: 'sainte', category: 'famille', name: tr('La sainte loutre'), desc: tr('elle bénit la flaque · +3 800 /s'), base: 1.5e6, auto: 3800, max: 1, firstBuy: tr('La sainte loutre est arrivée, mitre en tête. Elle a béni le rocher. Il n’a rien dit.') },
  { id: 'drag', category: 'famille', name: tr('Reine Écume, loutre drag'), desc: tr('longs cheveux lisses, faux cils et soutien-gorge en coquillages · +7 500 /s'), base: 3.5e6, auto: 7500, max: 1, firstBuy: tr('Reine Écume est arrivée en défilant sur l’eau. Cheveux au vent, faux cils, coquillages. Le rocher a applaudi. Avec quoi, on ne sait pas.') },
  { id: 'voisins', category: 'famille', name: tr('Les voisins'), desc: tr('ils ont leur propre flaque, juste à côté · +20 000 /s'), base: 6e7, auto: 20000, minMarees: 2 },
  { id: 'colonie', category: 'famille', name: tr('Toute une colonie'), desc: tr('on ne compte plus · +90 000 /s'), base: 4e8, auto: 90000, minMarees: 3 },
]

export interface GameSnapshot {
  marees: number
  facts: string[]
  galets: number
  totalGalets: number
  caresses: number
  owned: Record<string, number>
  humeur: number
  /** le combat final est gagné */
  finished?: boolean
}

export interface Achievement {
  id: string
  name: string
  desc: string
  test: (s: GameSnapshot) => boolean
  toast?: string
}

const owns = (s: GameSnapshot, id: string) => (s.owned[id] || 0) > 0
const ownedTotal = (s: GameSnapshot) => Object.values(s.owned).reduce((a, b) => a + b, 0)

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'premier', name: tr('Premier contact'), desc: tr('une caresse'), test: s => s.caresses >= 1, toast: tr('Premier contact. Elle n’a pas mordu.') },
  { id: 'moite', name: tr('Main moite'), desc: tr('100 caresses'), test: s => s.caresses >= 100, toast: tr('100 caresses. Ta main est moite. La loutre aussi.') },
  { id: 'avocat', name: tr('Conseil juridique'), desc: tr('1 000 caresses'), test: s => s.caresses >= 1000, toast: tr('1 000 caresses. La loutre a contacté un avocat.') },
  { id: 'rocher', name: tr('Ami du rocher'), desc: tr('embaucher le rocher'), test: s => owns(s, 'rocher') },
  { id: 'anges', name: tr('Aux anges'), desc: tr('humeur au maximum'), test: s => s.humeur >= 100 },
  { id: 'riche', name: tr('Petit pécule'), desc: tr('1 000 galets gagnés'), test: s => s.totalGalets >= 1000 },
  { id: 'tres-riche', name: tr('Banque centrale'), desc: tr('100 000 galets gagnés'), test: s => s.totalGalets >= 100000, toast: tr('La Banque centrale des galets t’a envoyé une carte de vœux.') },
  { id: 'collection', name: tr('Collectionneur'), desc: tr('25 objets achetés'), test: s => ownedTotal(s) >= 25 },
  { id: 'castors', name: tr('Les castors sont au courant'), desc: tr('une autre loutre'), test: s => owns(s, 'amie'), toast: tr('Les castors sont au courant. Ils ne disent rien.') },
  { id: 'riviere', name: tr('Tout le monde vient'), desc: tr('acheter la rivière'), test: s => owns(s, 'riviere') },
  { id: 'maree', name: tr('Après le déluge'), desc: tr('une grande marée'), test: s => s.marees >= 1, toast: tr('Première grande marée. La loutre a gardé son calme, et une perle.') },
  { id: 'pleine', name: tr('Ça déborde'), desc: tr('remplir la flaque'), test: s => s.galets >= 9.9e6 },
  { id: 'milliard', name: tr('Le milliard'), desc: tr('1 000 000 000 galets'), test: s => s.galets >= 1e9, toast: tr('Un milliard de galets. La loutre est officiellement riche. Elle n’en revient pas.') },
  { id: 'naturaliste', name: tr('Naturaliste'), desc: tr('10 faits dans le carnet'), test: s => s.facts.length >= 10, toast: tr('Dix faits sur les loutres. La loutre est impressionnée : elle n’en savait que trois.') },
  { id: 'encyclo', name: tr('Encyclopédie vivante'), desc: tr('compléter le carnet'), test: s => s.facts.length >= FACTS.length },
  { id: 'marees5', name: tr('Vieux loup de mer'), desc: tr('cinq grandes marées'), test: s => s.marees >= 5 },
]

/** Phrases qui tombent au hasard, de temps en temps. */
/** Quand la loutre sucrée est là. */
export const DRAG_LINES = [
  tr('Reine Écume a refait son maquillage. Trois fois. Pour la même caresse.'),
  tr('Reine Écume a demandé un projecteur. On lui a donné le phare.'),
  tr('Reine Écume a jeté son boa à la grand-mère. La grand-mère l’a gardé.'),
  tr('Reine Écume a fait un grand écart sur l’eau. Elle a coulé avec beaucoup d’élégance.'),
  tr('« Coquillages vrais, perruque fausse, cœur immense. » — Reine Écume'),
]

export const SWEET_LINES = [
  tr('La loutre sucrée s’est recoiffée. Une amie a lâché son oursin.'),
  tr('La loutre sucrée a fait un clin d’œil au rocher. Le rocher y pense encore.'),
  tr('On a demandé à la loutre sucrée d’où venait ce charme. « Un peu de mer, un peu de rivière, beaucoup de donut. »'),
  tr('La loutre sucrée refuse la pluie. Elle a peur de fondre. Nous aussi.'),
  tr('La grand-mère a nettoyé ses lunettes trois fois. La loutre sucrée passait.'),
  tr('La loutre sucrée a croisé son reflet. Elle s’est excusée. Coup de foudre.'),
]

export const IDLE_LINES = [
  tr('La loutre a cligné des yeux. C’est sans doute un signe.'),
  tr('Un galet a été promu chef de service.'),
  tr('Une réunion a eu lieu dans la flaque. Rien n’a été décidé.'),
  tr('La loutre pense à quelque chose. Elle ne dira pas quoi.'),
  tr('Le galet sur son ventre est son préféré. Ne le dis à personne.'),
  tr('Il paraît que l’eau est mouillée. À vérifier.'),
]

export const MOODS = [
  { min: 80, label: tr('aux anges') },
  { min: 50, label: tr('contente') },
  { min: 20, label: tr('curieuse') },
  { min: 0, label: tr('méfiante') },
]

/** L'histoire du chapitre 1, en pages débloquées par la progression (l'identifiant est dans la sauvegarde). */
export interface Chapter {
  id: string
  title: string
  text: string
  test: (s: GameSnapshot) => boolean
}
/** Une partie du chapitre, et ses pages. */
export interface StoryPart { title: string; pages: Chapter[] }

// Le fil : deux sœurs, une tornade, un milliard de galets pour aller la rechercher là-haut. Ne jamais
// dire ici qui attend dans le ciel (chapitre 2).
export const STORY_PARTS: StoryPart[] = [
  { title: tr('La patte qui glisse'), pages: [
    { id: 'flaque', title: tr('L’orage'), test: s => s.caresses >= 1,
      text: tr('Deux sœurs dormaient patte dans la patte, pour ne pas se perdre. Un orage est venu, puis une tornade, et les pattes ont glissé. Au matin, il n’en restait qu’une, dans une flaque. Le ciel, lui, avait une étoile de plus.') },
    { id: 'galets', title: tr('Le devis'), test: s => s.totalGalets >= 60,
      text: tr('Pour aller là-haut, il faut une fusée. Une fusée coûte un milliard de galets. Elle en avait un. Comme chaque caresse en fait apparaître un autre, elle a décidé de se laisser faire.') },
    { id: 'ciel', title: tr('La patte tendue'), test: s => s.caresses >= 120,
      text: tr('La nuit, elle ne dort que d’une patte. L’autre reste tendue, au cas où sa sœur redescendrait.') },
    { id: 'vide', title: tr('Le galet'), test: s => s.totalGalets >= 180,
      text: tr('Elle serre un galet contre son ventre, là où sa sœur posait la tête. Le galet fait de son mieux.') },
    { id: 'bebe', title: tr('Le bébé'), test: s => owns(s, 'bebe'),
      text: tr('Un matin, il y avait un bébé sur son ventre. Elle ne lui a encore rien dit de sa tante. Elle le tient très fort, des deux pattes.') },
    { id: 'mot', title: tr('Le premier mot'), test: s => owns(s, 'bebe') && s.caresses >= 300,
      text: tr('Le bébé a dit son premier mot : « galet ». À ce rythme, il pourra bientôt aider à compter.') },
    { id: 'ministre', title: tr('Le rocher'), test: s => s.totalGalets >= 3000,
      text: tr('Le rocher a eu une promotion : gardien de l’atelier. Il ne bouge pas, et il ne répète rien. C’était le meilleur candidat.') },
  ] },
  { title: tr('Ceux qui arrivent'), pages: [
    { id: 'bande', title: tr('La bande'), test: s => owns(s, 'amie'),
      text: tr('D’autres loutres sont arrivées. Elles se tiennent la patte pour ne pas partir à la dérive. La loutre vérifie les nœuds, deux fois par nuit.') },
    { id: 'bateau', title: tr('Le bateau'), test: s => s.totalGalets >= 25000,
      text: tr('Un bateau en papier est passé. Le bébé a voulu monter dedans pour aller chercher sa tante. On lui a expliqué que c’était plus haut. Après un vote, il est resté.') },
    { id: 'jumeau', title: tr('Le jumeau'), test: s => owns(s, 'jumeau'),
      text: tr('Un deuxième bébé est arrivé. Ils dorment patte dans la patte, sans que personne leur ait appris. La loutre a regardé ailleurs un moment.') },
    { id: 'riviere', title: tr('La rivière'), test: s => owns(s, 'riviere'),
      text: tr('La flaque est devenue une rivière. La loutre a demandé si elle montait quelque part. « Pas celle-là », a dit une amie.') },
    { id: 'casino', title: tr('L’onsen'), test: s => owns(s, 'casino'),
      text: tr('Une source chaude a jailli au fond du plateau. On s’y trempe en silence, la serviette sur la tête. La loutre aussi. Elle regarde la vapeur monter, très haut. Elle se demande jusqu’où.') },
    { id: 'blackjack', title: tr('Le tonneau'), test: s => owns(s, 'blackjack'),
      text: tr('Dans le tonneau, une loutre compte jusqu’à 21 avant de sortir. Elle recommence. Plus que 999 999 979.') },
    { id: 'avion', title: tr('L’aviatrice'), test: s => owns(s, 'avion'),
      text: tr('Une loutre passe en avion, avec une banderole. On lui a demandé de monter plus haut. « J’ai essayé. L’étoile recule. »') },
    { id: 'cascade', title: tr('La cascade'), test: s => owns(s, 'cascade'),
      text: tr('L’eau a trouvé le bord du plateau et s’est jetée dans le vide. La loutre a regardé longtemps. En bas, il n’y a rien. C’est bien en haut qu’il faut aller.') },
    { id: 'grandmere', title: tr('La grand-mère'), test: s => owns(s, 'grandmere'),
      text: tr('La grand-mère est venue. Elle raconte la Grande Marée d’autrefois, personne ne la croit. Puis elle a compté ses petites-filles, il en manquait une. Elle a sorti ses aiguilles.') },
    { id: 'berceuse', title: tr('La berceuse'), test: s => s.totalGalets >= 2e6,
      text: tr('Le soir, toutes chantent la berceuse que sa sœur chantait. Elles chantent faux. Sa sœur aussi.') },
    { id: 'phare', title: tr('Le phare'), test: s => owns(s, 'phare'),
      text: tr('Un phare éclaire maintenant la flaque toute la nuit. Parfois, il pointe vers le haut, et s’arrête. On a demandé pourquoi. « Les mouettes », a dit la loutre.') },
    { id: 'arene', title: tr('L’arène'), test: s => owns(s, 'arene'),
      text: tr('On a tracé un cercle dans le sable. Pour aller chercher quelqu’un si haut, mieux vaut savoir se défendre. La loutre s’y entraîne, et ceux qui l’aident aussi. Des mouettes regardent, de loin. Elles prennent des notes.') },
  ] },
  { title: tr('Les grandes marées'), pages: [
    { id: 'rumeur', title: tr('La rumeur'), test: s => s.totalGalets >= 100000 || s.marees > 0,
      text: tr('La grand-mère avait raison : l’eau monte. Une grande marée se prépare. Elle emportera tout, sauf ce qu’on a appris, et celles qu’on n’a pas oubliées.') },
    { id: 'pleine', title: tr('La flaque est pleine'), test: s => s.galets >= 9.9e6,
      text: tr('La flaque est pleine à ras bord, et le compte n’y est pas. Il faudrait plus de place, ou beaucoup plus d’eau.') },
    { id: 'maree', title: tr('La grande marée'), test: s => s.marees >= 1,
      text: tr('La vague a tout pris : la famille, l’atelier, et le plan, déchiré en trois. Une seule loutre est restée, elle flottait déjà. Encore une fois. On l’appelle la survivante, elle préfère « madame ».') },
    { id: 'papier', title: tr('La recette'), test: s => s.marees >= 1,
      text: tr('La vague lui a rendu un morceau du plan. Elle le serre sous son bras. À ceux qui demandent, elle dit que c’est une recette.') },
    { id: 'retour', title: tr('Le retour'), test: s => s.marees >= 1 && owns(s, 'bebe'),
      text: tr('Le bébé est revenu à la nage. Il dit maintenant deux mots : « encore galet ». Les autres reviendront aussi, ils ont laissé leurs affaires.') },
    { id: 'cousin', title: tr('L’ingénieur'), test: s => owns(s, 'cousin'),
      text: tr('Une nuit, quelqu’un a frappé à l’atelier : Octave Rivet, ingénieur, attiré par la lumière. Il a relu le devis. « Il est faux. Hors taxes, et sans le hublot. » Puis il a sorti sa clé. « Quatre pour cent de chances. C’est beaucoup. »') },
    { id: 'cape', title: tr('La cape'), test: s => owns(s, 'cape'),
      text: tr('Depuis la marée, la loutre porte une cape. Elle dit que c’est pour le vent. Il n’y a pas de vent. Il y en avait, cette nuit-là.') },
    { id: 'moulin', title: tr('Le moulin'), test: s => owns(s, 'moulin'),
      text: tr('Le moulin tourne jour et nuit. Personne ne sait ce qu’il moud. La loutre, elle, mesure ses roues, quand elle croit qu’on ne la voit pas.') },
    { id: 'perles', title: tr('Les perles'), test: s => s.marees >= 2,
      text: tr('Deuxième marée, deuxième morceau du plan. Elle range ses perles dans un coquillage, et les compte le soir. La plus belle est déjà pour quelqu’un.') },
    { id: 'reflet', title: tr('Le reflet'), test: s => s.marees >= 2,
      text: tr('Le bébé a vu deux yeux dans la flaque. Il a fait coucou. Les deux yeux ont attendu un peu, puis se sont fermés.') },
    { id: 'sainte', title: tr('La sainte loutre'), test: s => owns(s, 'sainte'),
      text: tr('Une loutre est arrivée avec un très grand chapeau et une auréole. On lui a demandé si, là-haut, elle avait croisé quelqu’un avec une tache sur l’œil. Elle a béni la question.') },
    { id: 'voisins', title: tr('Les voisins'), test: s => owns(s, 'voisins'),
      text: tr('Une autre flaque s’est formée juste à côté. On a demandé aux voisins s’ils avaient vu passer une loutre dans une tornade. Ils ont dit : « Laquelle ? »') },
    { id: 'legende', title: tr('Le plan entier'), test: s => s.marees >= 3,
      text: tr('Trois marées, trois morceaux : le plan est entier. La loutre ne regarde plus le ciel une seconde de trop. Elle le regarde tout le temps.') },
    { id: 'arcenciel', title: tr('L’arc-en-ciel'), test: s => owns(s, 'arcenciel'),
      text: tr('Un arc-en-ciel gris s’est posé sur la flaque. La loutre a essayé de monter dessus. Il tient jusqu’à mi-hauteur.') },
  ] },
  { title: tr('Le milliard'), pages: [
    { id: 'goelands', title: tr('Le Grand Percepteur'), test: s => s.galets >= 1e9 || !!s.finished,
      text: tr('Un milliard de galets. Cela n’est pas passé inaperçu. Un héron très grand est arrivé, en costume, avec un tampon. Il vient tout saisir, pour que personne ne monte. « Ordre d’en haut », dit-il, sans nommer personne. L’équipe se met en ligne dans l’arène.') },
    { id: 'milliard', title: tr('Le départ'), test: s => !!s.finished,
      text: tr('Le Grand Percepteur est reparti sans sa veste. « Ils ne sont pas pour moi », a-t-il dit, en montrant le ciel. Le phare, le moulin, les parasols et les tonneaux de l’onsen sont devenus une fusée. Toute la famille s’est tenu la patte, et cette fois personne n’a lâché. Quelqu’un attend, plus haut.') },
  ] },
]
export const STORY: Chapter[] = STORY_PARTS.flatMap(p => p.pages)
/** Les pages qui portent le fil (les deux sœurs, la famille, le plan, le départ) : les seules accrochées à la frise. */
/** La famille venue aider : sur la frise, ses pages se serrent en un seul paquet, là où arrive la grand-mère. */
export const FAMILY = ['grandmere', 'sainte']
export const LORE = ['flaque', 'galets', 'grandmere', 'sainte', 'arene', 'maree', 'cousin', 'reflet', 'goelands', 'milliard']
