<p align="center"><img src="public/logo.svg" width="120" alt="Le logo : une loutre blanche qui sort de l’eau" /></p>

<h1 align="center">Pet the otter</h1>

<p align="center">
  Une loutre. Une flaque. Un milliard de galets.<br />
  <b><a href="https://pettheotter.com">▸ Jouer : pettheotter.com</a></b>
</p>

<p align="center">
  <a href="https://github.com/AlexandreLefay/pet-the-otter/actions/workflows/deploy.yml"><img src="https://github.com/AlexandreLefay/pet-the-otter/actions/workflows/deploy.yml/badge.svg" alt="État du déploiement" /></a>
</p>

[![La flaque, ses loutres, la boutique](public/captures/flaque.jpg)](https://pettheotter.com)

Un jeu incrémental absurde, dessiné à l'encre sur papier. On caresse une loutre qui flotte sur le dos ;
chaque caresse rapporte des galets ; les galets achètent un rocher (il ne fait rien, mais il le fait bien),
une famille, un casino, un biplan, et de quoi comprendre ce que cette loutre prépare en cachette.

Gratuit, sans compte, sans publicité, dans le navigateur, sur ordinateur et sur téléphone, en français et en anglais.

*An absurd, ink-drawn incremental game: pet an otter, earn pebbles, buy a rock that does nothing but does it well. Playable in English.*

## Ce qu'on y fait

### Se battre, à coups de manga

Des combats au tour par tour en plein écran : faiblesses à découvrir, garde à briser, élan à garder pour le
bon moment, et des appels démesurés.

![Un combat dans l’arène](public/captures/combat.jpg)

| | |
| --- | --- |
| ![La bannière d’un appel](public/captures/appel.jpg) | ![Un appel frappe tous les ennemis](public/captures/vague.jpg) |

### Perdre des galets avec élégance, ou prendre l'air

| | |
| --- | --- |
| ![La roulette du casino](public/captures/casino.jpg) | ![Aux commandes du biplan](public/captures/biplan.jpg) |

Un casino japonais (blackjack, roulette, chō-han), un biplan qu'on pilote vraiment, un carnet de vrais faits
sur les loutres, un classement en ligne, et des grandes marées qui emportent tout pour mieux recommencer.

### Dans la poche aussi

![Le jeu sur téléphone : la flaque, la boutique, un combat](public/captures/mobile.jpg)

## Où en est l'histoire

- **Chapitre 1, « La flaque »** : terminé, jouable du début à la fin (environ trois heures).
- **Chapitre 2** : en cours de création.

Une idée, un bug ? L'onglet **Suggestions** du jeu est fait pour ça.

## Développer

Il faut Node 22.12 ou plus récent.

```bash
npm install
npm run dev            # http://localhost:5173
npm run check          # lint, types et tests
npm run build          # dans dist/
npm run build:single   # un seul fichier HTML autonome
```

| Outil | Pour quoi |
| --- | --- |
| [React](https://react.dev) + [TypeScript](https://www.typescriptlang.org) | l'interface |
| [three.js](https://threejs.org) | la scène, les combats et les animations |
| [Zustand](https://zustand.docs.pmnd.rs) | l'état du jeu |
| [Firebase](https://firebase.google.com) | classement, joueurs en ligne, suggestions |
| [Vite](https://vite.dev), [oxlint](https://oxc.rs) | construction et vérification |

Aucun fichier de son ni de modèle 3D : tout est synthétisé et modelé dans le code.

### Où est quoi

| Dossier | Contenu |
| --- | --- |
| `src/game/` | les règles, sans affichage : économie, marées, combats, textes, sauvegarde, classement, sons |
| `src/scene/` | la 3D : le plateau, les loutres, les achats (`props/`), les combats (`battle/`), l'histoire (`story/`) |
| `src/components/` | l'interface React |
| `tests/` | les tests (contenu, économie, sauvegarde, combats, classement, règles de la base) |
| `docs/` | la mise en place de Firebase : [trame](docs/admin.md), [classement](docs/classement.md), [joueurs en ligne](docs/joueurs-en-ligne.md) |

Le plan détaillé, les choix et la direction artistique sont dans [CLAUDE.md](CLAUDE.md) (attention, il raconte l'histoire).

Chaque push sur `main` passe le lint et les tests, puis met le jeu en ligne sur [pettheotter.com](https://pettheotter.com).
