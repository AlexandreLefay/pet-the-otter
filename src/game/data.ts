import { FACTS } from './facts'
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
  { id: 'patte', category: 'caresses', name: 'Patte douce', desc: '+1 galet par caresse', base: 15, click: 1 },
  { id: 'plume', category: 'caresses', name: "Plume d'oie", desc: 'la chatouille toute seule · +0,5 /s', base: 40, auto: 0.5 },
  { id: 'galet', category: 'caresses', name: 'Galet plat', desc: 'elle jongle avec · +3 /s', base: 220, auto: 3, firstBuy: 'Un galet a été promu chef de service.' },
  { id: 'gant', category: 'caresses', name: 'Gant en laine', desc: '+8 galets par caresse', base: 1100, click: 8 },
  { id: 'bain', category: 'caresses', name: 'Bain tiède', desc: 'elle se détend · +15 /s', base: 2600, auto: 15 },
  { id: 'brosse', category: 'caresses', name: 'Brosse douce', desc: 'à poils de blaireau, il est d’accord · +25 /caresse', base: 12000, click: 25 },
  { id: 'riviere', category: 'caresses', name: 'La rivière', desc: 'tout le monde vient · +350 /s', base: 90000, auto: 350 },
  { id: 'massage', category: 'caresses', name: 'Massage du dos', desc: 'elle grogne de plaisir · +200 /caresse', base: 150000, click: 200 },
  { id: 'chatouilles', category: 'caresses', name: 'Chatouilles expertes', desc: 'technique secrète des anciennes · +1 000 /caresse', base: 3e6, click: 1000, minMarees: 1 },
  { id: 'berceuse', category: 'caresses', name: 'La berceuse', desc: 'des notes flottent au-dessus du bébé · +1 200 /s', base: 400000, auto: 1200, firstBuy: 'Tout le monde chante la berceuse. Faux, mais avec conviction.' },
  { id: 'concert', category: 'caresses', name: 'Concert sous l’eau', desc: 'on n’entend rien, c’est magnifique · +45 000 /s', base: 1.5e8, auto: 45000, minMarees: 2, firstBuy: 'Premier concert sous l’eau. Le public a applaudi avec ses nageoires.' },

  // — Accessoires (portés par la loutre, visibles dans la scène)
  { id: 'noeud', category: 'accessoires', name: 'Nœud papillon', desc: 'elle se sent importante · +2 /caresse', base: 500, click: 2, firstBuy: 'La loutre porte un nœud papillon. Elle exige qu’on la vouvoie.' },
  { id: 'lunettes', category: 'accessoires', name: 'Lunettes de soleil', desc: 'il n’y a pas de soleil · +20 /s', base: 5000, auto: 20 },
  { id: 'echarpe', category: 'accessoires', name: 'Écharpe tricotée', desc: 'elle n’a pas froid, mais quand même · +60 /s', base: 18000, auto: 60 },
  { id: 'couronne', category: 'accessoires', name: 'Couronne d’algues', desc: 'elle se sent reine · +40 /caresse', base: 45000, click: 40, firstBuy: 'La loutre porte une couronne. Elle a nommé le rocher ministre.' },
  { id: 'collier', category: 'accessoires', name: 'Collier de coquillages', desc: 'ça fait clic-clic quand elle bouge · +600 /s', base: 250000, auto: 600 },
  { id: 'cape', category: 'accessoires', name: 'Une cape', desc: 'elle flotte derrière elle, très dramatique · +3 500 /s', base: 6e6, auto: 3500, minMarees: 1, firstBuy: 'La loutre porte une cape. Elle refuse d’expliquer pourquoi.' },
  { id: 'monocle', category: 'accessoires', name: 'Le monocle', desc: 'pour lire les petits caractères · +9 000 /caresse', base: 9e7, click: 9000, minMarees: 2 },

  // — Décors (posés dans la scène)
  { id: 'rocher', category: 'decors', name: 'Un rocher', desc: 'il ne fait rien · +1 /s', base: 120, auto: 1, firstBuy: 'Le rocher a été embauché. Il ne fait rien, mais il le fait bien.' },
  { id: 'nenuphar', category: 'decors', name: 'Nénuphar', desc: 'pour la déco · +13 /s', base: 3200, auto: 13 },
  { id: 'bateau', category: 'decors', name: 'Bateau en papier', desc: 'il ne va nulle part · +35 /s', base: 9000, auto: 35 },
  { id: 'parasol', category: 'decors', name: 'Un parasol', desc: 'pour l’ombre qu’il n’y a pas · +120 /s', base: 30000, auto: 120 },
  { id: 'cascade', category: 'decors', name: 'Une cascade', desc: 'l’eau tombe du bord du plateau · +700 /s', base: 220000, auto: 700, max: 1, firstBuy: 'Une cascade tombe du bord du plateau. Personne n’a jamais vu le fond.' },
  { id: 'casino', category: 'decors', name: 'Le casino', desc: 'un temple du jeu, façon japonaise · +500 /s', base: 120000, auto: 500, max: 1, firstBuy: 'Un casino s’est installé au fond du plateau. On y entre en enlevant ses chaussures, que personne n’a.' },
  { id: 'blackjack', category: 'decors', name: 'Table de blackjack', desc: 'dans le casino, un croupier loutre · +400 /s', base: 150000, auto: 400, max: 1, requires: 'casino', firstBuy: 'Une table de blackjack sur le plateau. Le croupier est une loutre. Elle ne triche pas, elle n’a pas de manches.' },
  { id: 'chohan', category: 'decors', name: 'Le chō-han', desc: 'le jeu de dés japonais : pair ou impair ? · +700 /s', base: 260000, auto: 700, max: 1, requires: 'casino', firstBuy: 'Le croupier secoue le gobelet. « Chō ou han ? » La loutre réfléchit très fort.' },
  { id: 'roulette', category: 'decors', name: 'La roulette', desc: 'dans le casino, la bille tourne · +1 000 /s', base: 380000, auto: 1000, max: 1, requires: 'casino', firstBuy: 'Une roulette au casino. La bille tourne, la loutre aussi, un peu.' },
  { id: 'arene', category: 'decors', name: 'L’arène de sable', desc: 'on s’y entraîne contre des vagues de chapardeurs · +900 /s', base: 450000, auto: 900, max: 1, firstBuy: 'Une arène de sable au bord du plateau. Les loutres s’y entraînent. Contre qui, on ne sait pas encore.' },
  { id: 'avion', category: 'decors', name: 'La loutre aviatrice', desc: 'un vieux biplan et sa banderole « I ♥ OTTER » · +1 500 /s', base: 500000, auto: 1500, max: 1, firstBuy: 'Une loutre aviatrice survole le plateau avec une banderole. Personne ne sait qui l’a payée.' },
  { id: 'phare', category: 'decors', name: 'Un phare', desc: 'il éclaire la flaque toute la nuit · +3 200 /s', base: 1200000, auto: 3200, max: 1, firstBuy: 'On a construit un phare. Les bateaux en papier sont soulagés.' },
  { id: 'moulin', category: 'decors', name: 'Un moulin à eau', desc: 'il moud des galets en plus petits galets · +9 000 /s', base: 2e7, auto: 9000, minMarees: 1 },
  { id: 'arcenciel', category: 'decors', name: 'Un arc-en-ciel', desc: 'en noir et blanc, par souci d’élégance · +150 000 /s', base: 7e8, auto: 150000, max: 1, minMarees: 3, firstBuy: 'Un arc-en-ciel au-dessus de la flaque. Il est gris. Tout le monde trouve ça très chic.' },

  // — Famille (le bébé, puis d'autres loutres)
  { id: 'bebe', category: 'famille', name: 'Le bébé', desc: 'il dort sur son ventre · +4 /s', base: 300, auto: 4, max: 1, firstBuy: 'Un bébé est apparu sur son ventre. Elle fait comme si c’était prévu.' },
  { id: 'amie', category: 'famille', name: 'Une autre loutre', desc: 'elles se caressent entre elles · +80 /s', base: 14000, auto: 80, firstBuy: 'Une deuxième loutre est arrivée. Elle a apporté son propre galet.' },
  { id: 'cousin', category: 'famille', name: 'Le cousin', desc: 'personne ne l’a invité · rejoint l’équipe · +250 /s', base: 60000, auto: 250, max: 1 },
  { id: 'jumeau', category: 'famille', name: 'Un deuxième bébé', desc: 'il dort à côté du premier · +250 /s', base: 80000, auto: 250, max: 1, requires: 'bebe', firstBuy: 'Un deuxième bébé ! La mère a deux pattes, c’est pile ce qu’il faut.' },
  { id: 'grandmere', category: 'famille', name: 'La grand-mère', desc: 'elle raconte des histoires · rejoint l’équipe · +900 /s', base: 300000, auto: 900, max: 1 },
  { id: 'sainte', category: 'famille', name: 'La sainte loutre', desc: 'elle bénit la flaque · rejoint l’équipe · +3 800 /s', base: 1.5e6, auto: 3800, max: 1, firstBuy: 'La sainte loutre est arrivée, mitre en tête. Elle a béni le rocher. Il n’a rien dit.' },
  { id: 'voisins', category: 'famille', name: 'Les voisins', desc: 'ils ont leur propre flaque, juste à côté · +20 000 /s', base: 6e7, auto: 20000, minMarees: 2 },
  { id: 'colonie', category: 'famille', name: 'Toute une colonie', desc: 'on ne compte plus · +90 000 /s', base: 4e8, auto: 90000, minMarees: 3 },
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
  { id: 'premier', name: 'Premier contact', desc: 'une caresse', test: s => s.caresses >= 1, toast: 'Premier contact. Elle n’a pas mordu.' },
  { id: 'moite', name: 'Main moite', desc: '100 caresses', test: s => s.caresses >= 100, toast: '100 caresses. Votre main est moite. La loutre aussi.' },
  { id: 'avocat', name: 'Conseil juridique', desc: '1 000 caresses', test: s => s.caresses >= 1000, toast: '1 000 caresses. La loutre a contacté un avocat.' },
  { id: 'rocher', name: 'Ami du rocher', desc: 'embaucher le rocher', test: s => owns(s, 'rocher') },
  { id: 'anges', name: 'Aux anges', desc: 'humeur au maximum', test: s => s.humeur >= 100 },
  { id: 'riche', name: 'Petit pécule', desc: '1 000 galets gagnés', test: s => s.totalGalets >= 1000 },
  { id: 'tres-riche', name: 'Banque centrale', desc: '100 000 galets gagnés', test: s => s.totalGalets >= 100000, toast: 'La Banque centrale des galets vous a envoyé une carte de vœux.' },
  { id: 'collection', name: 'Collectionneur', desc: '25 objets achetés', test: s => ownedTotal(s) >= 25 },
  { id: 'castors', name: 'Les castors sont au courant', desc: 'une autre loutre', test: s => owns(s, 'amie'), toast: 'Les castors sont au courant. Ils ne disent rien.' },
  { id: 'riviere', name: 'Tout le monde vient', desc: 'acheter la rivière', test: s => owns(s, 'riviere') },
  { id: 'maree', name: 'Après le déluge', desc: 'une grande marée', test: s => s.marees >= 1, toast: 'Première grande marée. La loutre a gardé son calme, et une perle.' },
  { id: 'pleine', name: 'Ça déborde', desc: 'remplir la flaque', test: s => s.galets >= 9.9e6 },
  { id: 'milliard', name: 'Le milliard', desc: '1 000 000 000 galets', test: s => s.galets >= 1e9, toast: 'Un milliard de galets. La loutre est officiellement riche. Elle n’en revient pas.' },
  { id: 'naturaliste', name: 'Naturaliste', desc: '10 faits dans le carnet', test: s => s.facts.length >= 10, toast: 'Dix faits sur les loutres. La loutre est impressionnée : elle n’en savait que trois.' },
  { id: 'encyclo', name: 'Encyclopédie vivante', desc: 'compléter le carnet', test: s => s.facts.length >= FACTS.length },
  { id: 'marees5', name: 'Vieux loup de mer', desc: 'cinq grandes marées', test: s => s.marees >= 5 },
]

/** Phrases qui tombent au hasard, de temps en temps. */
export const IDLE_LINES = [
  'La loutre a cligné des yeux. C’est sans doute un signe.',
  'Un galet a été promu chef de service.',
  'Une réunion a eu lieu dans la flaque. Rien n’a été décidé.',
  'La loutre pense à quelque chose. Elle ne dira pas quoi.',
  'Le galet sur son ventre est son préféré. Ne le dites pas aux autres.',
  'Il paraît que l’eau est mouillée. À vérifier.',
]

export const MOODS = [
  { min: 80, label: 'aux anges' },
  { min: 50, label: 'contente' },
  { min: 20, label: 'curieuse' },
  { min: 0, label: 'méfiante' },
]

/** L'histoire, en chapitres débloqués par la progression. */
export interface Chapter {
  id: string
  title: string
  text: string
  test: (s: GameSnapshot) => boolean
}

export const STORY: Chapter[] = [
  { id: 'flaque', title: 'La flaque', test: s => s.caresses >= 1,
    text: 'Il était une fois une loutre qui flottait sur le dos, dans une flaque. Elle n’avait rien demandé à personne.' },
  { id: 'galets', title: 'Les galets', test: s => s.totalGalets >= 60,
    text: 'Chaque caresse fait apparaître un galet. Personne ne sait pourquoi. La loutre a décidé de ne pas poser de questions.' },
  { id: 'ciel', title: 'Le ciel', test: s => s.caresses >= 120,
    text: 'La nuit, elle ne dort que d’une patte. L’autre reste tendue, au cas où quelqu’un voudrait la tenir.' },
  { id: 'vide', title: 'Quelque chose manque', test: s => s.totalGalets >= 180,
    text: 'Elle regarde souvent son ventre, comme s’il y manquait quelque chose. Le galet fait de son mieux.' },
  { id: 'bebe', title: 'Le bébé', test: s => owns(s, 'bebe'),
    text: 'Un matin, il y avait un bébé sur son ventre. Il dort. Elle le tient fort, pour qu’il ne dérive pas.' },
  { id: 'mot', title: 'Le premier mot', test: s => owns(s, 'bebe') && s.caresses >= 300,
    text: 'Le bébé a dit son premier mot : « galet ». Sa mère est très fière, et un peu inquiète.' },
  { id: 'ministre', title: 'Le rocher', test: s => s.totalGalets >= 3000,
    text: 'Le rocher a eu une promotion. Il ne sait pas pourquoi, mais il a dit merci. Enfin, on suppose.' },
  { id: 'bande', title: 'La bande', test: s => owns(s, 'amie'),
    text: 'D’autres loutres sont arrivées. Elles se tiennent la patte pour ne pas partir à la dérive. Le rocher, lui, reste où il est.' },
  { id: 'bateau', title: 'Le bateau', test: s => s.totalGalets >= 25000,
    text: 'Un bateau en papier est passé. Le bébé a voulu monter dedans. Après un vote, il a été décidé que non.' },
  { id: 'cousin', title: 'Le cousin', test: s => owns(s, 'cousin'),
    text: 'Le cousin est arrivé sans prévenir, avec un chapeau. La loutre lui a parlé de sa sœur, là-haut. Il a enlevé le chapeau, puis l’a remis. « On part quand ? »' },
  { id: 'jumeau', title: 'Le jumeau', test: s => owns(s, 'jumeau'),
    text: 'Un deuxième bébé est arrivé. Il ressemble au premier, en plus petit. Ou en plus grand. Personne n’arrive à se décider.' },
  { id: 'riviere', title: 'La rivière', test: s => owns(s, 'riviere'),
    text: 'La flaque est devenue une rivière. Le bébé ne s’en est pas rendu compte : il dormait.' },
  { id: 'casino', title: 'Le casino', test: s => owns(s, 'casino'),
    text: 'Un temple s’est posé au fond du plateau, avec des lanternes et un toit qui remonte aux coins. On l’appelle le casino. On y joue des galets en silence, par respect.' },
  { id: 'blackjack', title: 'La table', test: s => owns(s, 'blackjack'),
    text: 'On a installé une table de jeu au bord de la flaque. La loutre a appris à compter jusqu’à 21. Elle s’arrête souvent à 20, par prudence.' },
  { id: 'avion', title: 'L’aviatrice', test: s => owns(s, 'avion'),
    text: 'Une loutre est passée en avion avec une banderole « I ♥ OTTER ». Elle a fait trois tours, puis encore trois. Elle ne sait pas atterrir.' },
  { id: 'cascade', title: 'La cascade', test: s => owns(s, 'cascade'),
    text: 'L’eau a trouvé le bord du plateau et s’est jetée dans le vide. La loutre a regardé longtemps. Elle n’a pas suivi.' },
  { id: 'grandmere', title: 'La grand-mère', test: s => owns(s, 'grandmere'),
    text: 'La grand-mère est venue. Elle raconte la Grande Marée d’autrefois, quand la flaque avait tout emporté. Personne ne la croit. Puis elle a compté ses petites-filles, il en manquait une. Elle a sorti ses aiguilles.' },
  { id: 'berceuse', title: 'La berceuse', test: s => s.totalGalets >= 2e6,
    text: 'Le soir, toutes les loutres chantent la berceuse. Elles chantent faux. Les bébés dorment quand même.' },
  { id: 'phare', title: 'Le phare', test: s => owns(s, 'phare'),
    text: 'Un phare éclaire maintenant la flaque toute la nuit. Parfois, il pointe vers le haut, et s’arrête. On a demandé pourquoi. « Les mouettes », a dit la loutre.' },
  { id: 'arene', title: 'L’arène', test: s => owns(s, 'arene'),
    text: 'On a tracé un cercle dans le sable. Pour aller chercher quelqu’un si haut, mieux vaut savoir se défendre. Ceux qui ont rejoint l’équipe s’y entraînent. Des mouettes regardent, de loin. Elles prennent des notes.' },
  { id: 'rumeur', title: 'La rumeur', test: s => s.totalGalets >= 100000 || s.marees > 0,
    text: 'La grand-mère avait raison : l’eau monte. Une grande marée se prépare. Elle emportera tout, sauf ce qu’on a appris.' },
  { id: 'pleine', title: 'La flaque est pleine', test: s => s.galets >= 9.9e6,
    text: 'La flaque est pleine. Les galets en trop roulent dans l’herbe. Il faudrait plus de place, ou beaucoup plus d’eau.' },
  { id: 'maree', title: 'La grande marée', test: s => s.marees >= 1,
    text: 'La vague est passée, de droite à gauche, et elle a tout pris. Une seule loutre est restée : elle flottait déjà. On l’appelle la survivante, elle préfère « madame ». Les autres ont dérivé quelque part ; ils reviendront, ils ont laissé leurs affaires. Elle a gardé une perle dans sa poche.' },
  { id: 'papier', title: 'Le papier', test: s => s.marees >= 1,
    text: 'La vague a tout pris, sauf un morceau de papier, qu’elle serrait sous son bras. Elle dit que c’est une recette.' },
  { id: 'retour', title: 'Le retour', test: s => s.marees >= 1 && owns(s, 'bebe'),
    text: 'Le bébé est revenu. Il a grandi pendant la marée. Il dit maintenant deux mots : « encore galet ».' },
  { id: 'cape', title: 'La cape', test: s => owns(s, 'cape'),
    text: 'Depuis la marée, la loutre porte une cape. Elle dit que c’est pour le vent. Il n’y a pas de vent.' },
  { id: 'moulin', title: 'Le moulin', test: s => owns(s, 'moulin'),
    text: 'Le moulin tourne jour et nuit. Personne ne sait ce qu’il moud. Les galets sont un peu plus ronds, peut-être.' },
  { id: 'perles', title: 'Le collier de perles', test: s => s.marees >= 2,
    text: 'Deuxième marée. La loutre range ses perles dans un coquillage. Elle les compte le soir, et se trompe à chaque fois.' },
  { id: 'reflet', title: 'Le reflet', test: s => s.marees >= 2,
    text: 'Le bébé a vu deux yeux dans la flaque. Il a fait coucou. Les deux yeux ont attendu un peu, puis se sont fermés.' },
  { id: 'sainte', title: 'La sainte loutre', test: s => owns(s, 'sainte'),
    text: 'Une loutre est arrivée avec un très grand chapeau et une auréole. Elle bénit les galets un par un. On n’a pas osé lui dire qu’il y en avait des millions. La loutre lui a demandé si, là-haut, elle avait croisé quelqu’un avec une tache sur l’œil. La sainte a béni la question.' },
  { id: 'voisins', title: 'Les voisins', test: s => owns(s, 'voisins'),
    text: 'Une autre flaque s’est formée juste à côté. Les voisins font la même chose, en moins bien. On les salue poliment.' },
  { id: 'legende', title: 'La légende', test: s => s.marees >= 3,
    text: 'On raconte qu’elle a vu trois marées. Les castors l’appellent « madame ». Elle n’a toujours rien demandé à personne.' },
  { id: 'arcenciel', title: 'L’arc-en-ciel', test: s => owns(s, 'arcenciel'),
    text: 'Un arc-en-ciel gris s’est posé sur la flaque. Le bébé a essayé de l’attraper. Il a presque réussi.' },
  { id: 'goelands', title: 'Le Grand Percepteur', test: s => s.galets >= 1e9 || !!s.finished,
    text: 'Un milliard de galets. Cela n’est pas passé inaperçu. Un héron très grand est arrivé, en costume, avec un tampon. Il dit que la flaque n’a jamais rien déclaré. Les loutres se mettent en ligne dans l’arène.' },
  { id: 'milliard', title: 'Le milliard', test: s => !!s.finished,
    text: 'Le Grand Percepteur est reparti sans sa veste, et le dossier a été classé. La loutre a déplié son papier. Le phare, le moulin, les parasols et le toit du casino ont compris tout de suite. Toute la famille s’est tenu la patte, très fort. Fin de la flaque. Quelqu’un attend, plus haut.' },
]
