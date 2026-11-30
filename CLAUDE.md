# Pet the otter — contexte du projet

Jeu web incrémental (clicker) : on caresse une loutre qui flotte sur le dos dans une flaque ;
chaque caresse rapporte des **galets** (monnaie) qu'on dépense en améliorations. Ton absurde.
Desktop d'abord, mobile ensuite. Textes du jeu en français.

## Stack
Vite + React + TypeScript · three.js (scène 3D) · Zustand (état) · sauvegarde localStorage par navigateur
(clé `loutre-save-v2`, format versionné `v: 3`, relue par `sanitize()` ; toutes les 2 s, après chaque achat, et quand
l'onglet est caché ou fermé ; export / import par code `LOUTRE-…` dans le menu « sauvegarde »).
`npm run dev` · `npm run build` · `npm run build:single` (un seul HTML autonome dans dist/).

## Où est quoi
- `src/game/data.ts` — contenu : améliorations (4 catégories, `max` pour les achats uniques), succès, histoire (`STORY`, chapitres débloqués dans l'ordre), phrases absurdes, paliers d'humeur
- `src/game/prestige.ts` — grande marée (prestige) : perles (`pearlGain`, racine cubique des galets ÷ 100 k), bénédictions au choix parmi trois (cumulables), arbre des perles (4 branches × 5 étages), `bonuses()`, contenance de la flaque (`capacity` = 10 M × 4^marées) et objectif `GOAL` = 1 milliard (écran de fin). Équilibrage simulé : ~3 marées / ~3 h pour finir, impossible sans marée
- Animation de la grande marée (croquis validé par Alexandre) : la vague est posée sur le plateau, de sa largeur exacte, profil visible sur la tranche, crête au-dessus de l'avion ; elle traverse de droite à gauche, emporte achats et décor, et tout tombe dans le vide ; seule la mère reste (la « survivante », elle passe par-dessus). `tide()` lance la scène (`tiding`, minuteries de `src/game/tideTiming.ts`), `applyTide()` remet à zéro quand tout est tombé ; `src/scene/tide.ts` (plans de coupe aux bords, rideau d'eau, décor qui repousse ; `deform` anime l'eau, même formule en JS et dans le shader), `rig.wide()` montre tout le plateau, `src/components/TideStory.tsx` (récit, une version par marée) ; `cancelTide()` si on recommence ou importe ; sans animation si `prefers-reduced-motion`
- `src/game/facts.ts` — le carnet : 51 vrais faits sur les loutres (texte + une affirmation vraie et une fausse, tirées au hasard au quiz) ; débloqués au premier achat lié (`item`), au fil du jeu (« Le saviez-vous ? ») et par le quiz vrai/faux (bonne réponse ≈ 45 s de revenu). Vérifier l'exactitude avant d'en ajouter
- `src/game/presence.ts` — compteur « N loutres en ligne » (Firebase Realtime Database, projet `pet-the-otter`, offre gratuite Spark, 100 connexions max) ; configuré le 29/11 ; règles dans `database.rules.json`, mise en place dans `docs/joueurs-en-ligne.md`
- Classement en ligne : `src/game/firebase.ts` (connexion Firebase partagée avec la présence), `src/game/leaderboard.ts` (sans compte ni connexion — choix d'Alexandre : identifiant aléatoire par navigateur `loutre-id`, `/leaderboard/{id}` = pseudo, galets de toute la partie, marées, fini ; retrait d'un joueur avec le code secret `/adminKey` → `/banned/{id}`, y compris avec le menu de test (demande d'Alexandre)), `src/components/Leaderboard.tsx` (onglet Classement : pseudo `loutre-pseudo`, top 50), `useTop.ts` (une seule écoute partagée, rang en direct), `Ranking.tsx` (accueil `Welcome` qui demande un pseudo tant qu'il n'y en a pas — « plus tard » vaut pour la visite —, mini-classement `MiniBoard` en bas de la scène, pastille sur mobile) + `useLeaderboardSync.ts` (envoi toutes les 30 s) ; admin dans le menu debug (code admin, « retirer »). Réglages console à faire par Alexandre : `docs/classement.md`
- `src/game/sound.ts` — sons synthétisés (Web Audio) : caresse, achat, succès, chapitre ; bouton muet (`loutre-muted`) et curseur de volume (`loutre-volume`, `sound.setVolume`)
- `src/game/ambience.ts` — ambiance sonore discrète, synthétisée : clapotis, vent, couinements de loutre, mouette au loin, gouttes ; moteur du biplan (`ambience.engine`) ; uniquement en vol (démarrée et arrêtée par FlightHud) : en vue du dessus, seuls les sons du jeu (demande d'Alexandre) ; se tait avec le bouton muet
- `src/game/store.ts` — état + boucle : caresse, achat, revenu passif (tick 100 ms), humeur (−7/s, ≥80 → ×2), succès, notifications, sauvegarde 2 s
- `src/scene/` — la scène three.js, un module par sujet (plan détaillé en tête de `otterScene.ts`) :
  - `otterScene.ts` — assemblage et boucle ; API `sync(owned)`, `setVenue`, `spinRoulette`, `rollDice`, `setCards`, `rotate`, `dispose` (appelée par SceneView)
  - `kit.ts` (matériaux toon, contour encre qui « tremble », helper `add`, galets) · `camera.ts` (`CameraRig` : ortho iso, quarts de tour, cadrage d'un lieu) · `input.ts` (caresse au clic ou en glissant, 1 / 140 ms → `onPet(x, y)` ; clic sur un lieu ; rotation)
  - `plateau.ts`, `layout.ts` (emplacements réservés, `checkLayout()` en dev), `water.ts` (shader d'eau, berges, `ribbon`), `ripples.ts` (ondes masquées au stencil ; caresse = `ring`, un seul rond net centré, au plus un toutes les 650 ms), `ambience.ts` (décor gratuit)
  - `otter.ts` (`createOtters` : `makeOtter`, `makeHead`, `makePup`, `seatOtter`, `lookFor`) · `mother.ts` (la mère qui dérive, son bébé) · `band.ts` (les amies en petits groupes)
  - `props/` — achats visibles : `types.ts` (contrat `PropDef` = `cap` + `build` + `animate`, `SceneState`), `index.ts` (ordre, apparition, cycle de vie), `wearables.ts`, `decor.ts`, `family.ts`, `casino.ts` (+ cadrage, roulette, dés, cartes), `plane.ts`
  - `boats.ts` (trajet des bateaux : rivière → mare → cascade) · `textures.ts` (textures sur canevas via `painted()`)
  - pour ajouter un achat visible : une entrée `PropDef` dans le bon fichier de `props/`, et son nom dans `ORDER` (`props/index.ts`)
- Performances (passe du 30/11 : 4 459 → 663 appels de dessin, 33 → ~140 images/s sur la RTX 3070 d'Alexandre avec tous les achats) :
  - `src/scene/bake.ts` — `bake()` fusionne les pièces fixes d'un achat une fois construit (appelé par `props/index.ts`) : **toute pièce animée doit être rangée dans `userData`**, sinon elle est fondue dans le reste et ne bouge plus ; `batch()` dessine le décor en un lot (les objets restent des repères : appeler `decor.flush()` après les avoir déplacés)
  - `src/scene/quality.ts` — qualité adaptative : si l'image ralentit durablement, coupe le boil de la scène, puis baisse résolution et ombres ; sans carte graphique, commence au plus léger
  - les loutres se caressent via une capsule invisible (`userData.hit`), pas leur maillage ; les amies et voisins utilisent des formes allégées (`far`)
  - 3D indisponible → loutre dessinée, caressable (`.flat`, `SceneView.tsx`) ; polices non bloquantes (`index.html`, `boot.ts`)
- `src/components/Casino.tsx` (+ `Blackjack.tsx`, `useBets.tsx`, `casinoBus.ts` ; règles et types dans `src/game/casino.ts`, mises et gains dans `src/game/wallet.ts`) — le casino japonais : achat `casino`, puis `blackjack`, `roulette`, `chohan` (requires casino) ; clic sur le casino → zoom sur l'entrée (toit masqué), clic sur une table → zoom + panneau de jeu ; état `venue` dans le store, `setVenue` / `spinRoulette` / `rollDice` dans la scène
- Combats au tour par tour (refonte du 30/11, inspirée des JRPG : plein écran, vraie caméra) :
  - `src/game/battle.ts` — moteur `Battle` sans React : manches par vitesse ; garde (tant qu'elle tient, un coup hors faiblesse ne fait que 55 % : `ARMOR`), brisée elle sonne l'ennemi ; faiblesses découvertes en tapant ; intentions des ennemis annoncées (`intent`, `aimOf`) ; effets `buffs` (force, garde, faiblesse, cible = provocation) ; élan, coquillages, jauge `fever` (`HEAT`) pour les appels ; chefs : grand coup annoncé (le sonner l'annule), phases qu'on ne peut pas sauter (`shift`), renforts, double tour ; chiffres × `SCALE`. `src/game/battleData.ts` — équipe, techniques, appels, ennemis, vagues (le Grand Goéland toutes les 5), `FINALE` (le Grand Percepteur, trois phases)
  - `src/game/battleBus.ts` — lien panneau ↔ scène (`StageApi`) ; `src/game/battleSound.ts` — sons du combat
  - `src/scene/battle/` — la scène de combat, indépendante du plateau et construite au premier combat : `stage.ts` (combattants, souris, étiquettes, portraits dessinés avec les vrais modèles, boucle), `director.ts` (mise en scène : un générateur par coup, technique et appel ; pour une nouvelle technique, ajouter son `id` dans `MOVES` ou `SUMMON`), `field.ts` (arène, gradins, public, nuit), `heroes.ts` (loutres articulées, `POSES`), `foes.ts`, `summons.ts`, `weapons.ts`, `fx.ts`, `camera.ts`, `actor.ts` (contrat commun)
  - `src/components/Battle.tsx` (menu, équipe, ordre des tours, étiquettes ; cliquer un ennemi l'attaque ; clavier : flèches, Entrée, Échap), `BattleScreen.tsx` (bannière manga, flashs, rideau d'encre), `src/battle.css` ; classe `in-battle` sur `<html>` pendant le combat
  - Achat `arene` → clic dessus = vagues, quand on veut. Au milliard (`checkGoal`), une lettre (`BossCall.tsx`, état `bossCall`) propose le combat final contre le Grand Percepteur (`scene/battle/heron.ts`), jamais ouvert d'office ; « plus tard » laisse un bouton. Perdu : 8 % des galets. `justLeftBattle()` : le clic de sortie ne rouvre pas l'arène. Menu debug : combats, jauges d'appel, soins, ennemis presque K.-O. (`battleBus.cheat`) ; en dev `window.__battle`. Équilibrage par bots (`expert` ≈ 95 %, `normal` ≈ 55 %, attaquer bêtement 0 % contre le boss ; vagues perdues vers 14 / 11 / 4)
  - Le public est fait des loutres de la flaque (`otters.makeSpectator`), en lots d'instances
- Histoire de la flaque n° 1 (validée par Alexandre) : deux sœurs dormaient patte dans la patte, la loutre a lâché la sienne sans le vouloir, et sa sœur a dérivé jusqu'au ciel ; elle prépare une fusée en cachette. La sœur est la loutre démoniaque de la flaque n° 2 (espace) : **ne jamais le révéler ni annoncer la flaque 2 dans la n° 1**, seulement des indices
  - `src/scene/story/` — animations d'arrivée (`intro.ts`, ~17 s) et de fin (`outro.ts`, ~30 s + générique), dans leur propre scène jetée ensuite (`cinema.ts` : caméra `CineCam`, API `Stage` ; `sets.ts` : décors, fusée, ombre) ; scripts = générateurs (`src/scene/script.ts`, partagé avec le combat). `cam.narrow` = téléphone droit
  - `src/game/cineBus.ts` (textes par-dessus, `loutre-arrivee` = déjà vue, `calmMotion`), `cineSound.ts`, `src/components/Cinema.tsx` (bandes, titre, plan, générique), `src/cine.css` ; état `cine` / `endAfter` / `playCine` / `endCine` dans le store. Arrivée : tout nouveau joueur ; fin : après la victoire sur le Percepteur, puis l'écran de fin. Rien si `prefers-reduced-motion`. À revoir depuis l'onglet Histoire ou le menu debug
  - Indices : `src/scene/reflection.ts` (deux yeux dans la mare), `Plan.tsx` (un morceau du plan par marée), faisceau du phare qui cherche là-haut (`props/decor.ts`), tampon du Percepteur (`heron.ts`)
  - Prise en main en quatre gestes : `src/components/Guide.tsx` + `guideSteps.ts` (caresse, achat, humeur, marée ; `loutre-guide`)
- Vol en vue cockpit : clic sur le biplan → `venue: 'avion'` ; `src/scene/flight.ts` (caméra en perspective à la troisième personne, derrière et au-dessus du biplan, horizon droit, qui suit ses virages en douceur ; clic maintenu = le biplan suit la souris, ou flèches / ZQSD / WASD, Maj pour accélérer ; demi-tour automatique au bord du plateau), le biplan rejoint sa boucle en douceur à l'atterrissage (`props/plane.ts`) ; `src/components/FlightHud.tsx` (rappel des touches, « rendre les commandes », Échap, boutons tactiles) ; la scène passe en plein écran (`.game--flying`). Menu debug : « piloter le biplan »
- `src/components/HandCursor.tsx` — curseur patte de loutre à l'encre (souris seulement, sans boil pour rester précis) ; point de clic = griffe de l'index (24, 3), pivot de toutes les poses : ouverte au repos, index tendu sur ce qui se clique (`CLICKABLE`, ou un lieu 3D via `data-place-hover`), caresse (`data-otter-hover`), rond d'encre au clic, curseur de texte natif dans les champs. Tout nouvel élément cliquable doit être un `<button>` (petits boutons : classe `.btn-s`, icônes dans `Icons.tsx`)
- `src/components/` — Hud (logo, compteur, humeur, toast, gains flottants), Panels (onglets, boutique, succès), Boil (filtres SVG du trait vivant, icône galet)
- Disposition : la scène prend tout l'écran ; `rig.inset(droite, bas)` (mesuré sur `.probe`, SceneView) cadre la partie libre. Ordinateur : à droite, des boîtes flottantes sans bandeau (demande d'Alexandre : ni bannière, ni lignes de catalogue). Mobile (`useMobile`, ≤ 820 px ou ≤ 500 px de haut) : `Dock.tsx` (barre du bas, tiroir `sheet`, achats rapides `.quick`, « Plus ») ; au doigt, glisser hors d'une loutre tourne le plateau, un lieu s'ouvre en levant le doigt. `LOW_POWER` (quality.ts) : 12 amies affichées, ombres une image sur trois. Combat téléphone droit : `BattleCamera` passe derrière l'équipe (`upright`, `cover`), menu en bas
- `src/index.css` — design tokens + styles, layout mobile sous 820 px

## Direction artistique (à respecter)
Encre sur papier, noir et blanc. Papier `#FAF9F6`, fond scène `#FBFAF8`, encre `#1B1A18`, graphite `#6B6863`.
Accent unique : bleu galet `oklch(0.64 0.15 250)` (texte : `oklch(0.50 0.15 250)`, variables `--galet` / `--galet-text`) — réservé à la monnaie,
aux gains et à l'ombre du bouton principal, **jamais dans la scène 3D**.
Typo : Space Mono (titres, chiffres) + IBM Plex Mono (texte). Bordures 2 px, angles droits, ombres dures `3px 3px 0`.
Le filtre « boil » ne s'applique pas au texte, sauf aux gains flottants au clic (demande d'Alexandre). Maquette de référence : artifact Claude « Loutre Design System ».

## État actuel
Fait : scène 3D complète, boucle de jeu, 4 onglets (Boutique, Succès, Histoire, Marée — visible dès la première perle possible),
32 améliorations (`max` pour les uniques, `requires` pour le deuxième bébé, `minMarees` pour celles réservées aux marées), 14 succès, 35 chapitres d'histoire, prestige, écran de chargement (index.html + src/boot.ts), notifications absurdes, sons,
confirmation « recommencer » intégrée, mobile de base, curseur main dessinée (moufle avec le gant),
logo (`public/logo.svg`, composant `LogoMark` dans Boil.tsx, aussi utilisé en favicon).
Chaque achat est visible dans la scène : nœud papillon et lunettes sur la loutre, plume qui la chatouille,
galets qu'elle jongle, rochers, nénuphars, vapeur du bain, rivière, amies en petits groupes libres (24 affichées au plus) dont la première se
tiennent la patte, cousin à chapeau. Toutes les loutres se caressent. La mare grandit et la caméra recule avec
la famille (`growthFor` / `applyGrowth`, variable G). Boutique sur un seul écran, dans la colonne de droite (`--side`), avec un sélecteur ×1 / ×10 / ×100 / max en tête (`buyAmount`, mémorisé dans `loutre-buy-amount` ; prix d'un lot = `bulk()` dans store.ts ; les achats uniques restent à l'unité).
Déployé sur GitHub Pages à chaque push sur `main` : https://alexandrelefay.github.io/pet-the-otter/

## Prochaines étapes envisagées
1. Équilibrage : revu le 29/11 (rentabilité de chaque achat + simulation complète, ~3 marées / ~3 h) ; à ajuster après retours de jeu
2. Peaufiner le mobile
3. Pour tester : menu debug (« comme une première visite » met la partie de côté, `src/game/trial.ts` ; touche ², Ctrl+Maj+D, trois doigts maintenus 0,7 s sur téléphone, ou `?debug` dans l'adresse, aussi en ligne) — galets, perles, marées, un de chaque achat, écran de fin… ; en dev, `window.__loutre` donne aussi accès au store

## Workflow
Commits au format Conventional Commits (`feat:`, `fix:`, `style:`…), titre court à l'impératif, corps qui explique quoi et pourquoi.
Ne plus pousser sans accord (demande d’Alexandre du 30/11) : travailler en local, montrer sur localhost:5173, et pousser `main` seulement quand Alexandre le demande (un push redéploie GitHub Pages).
