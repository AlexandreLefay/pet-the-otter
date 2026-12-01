# Le classement en ligne

Il vit dans la base Firebase du projet `pet-the-otter` (la même que le compteur de joueurs). La mise en
place se fait une fois, en suivant [la trame](admin.md).

## Comment ça marche

- Pas de compte à créer : le navigateur tire un identifiant (`loutre-id`) et se connecte anonymement.
- Une ligne par joueur, `/leaderboard/{id}` : pseudo, galets gagnés sur toute la partie, grandes marées,
  partie finie, temps de jeu. Elle part toutes les 20 secondes si elle a changé et qu'un pseudo est choisi.
- Chaque ligne a une clé secrète (`/keys`) et des comptes inscrits (`/owners`) : personne d'autre ne peut
  l'écrire. La clé voyage dans le code de sauvegarde, pour garder sa ligne sur un autre appareil.
- Les règles (`database.rules.json`) refusent les valeurs impossibles. Elles sont testées par
  `tests/rules.test.mjs` ; après chaque changement, il faut les **republier** dans la console (étape 4).

## Modérer

Dans le panel admin (https://pettheotter.com/?admin) : effacer une ligne (elle revient si le joueur
rejoue), retirer un joueur (il ne revient plus, et son onglet Classement le lui dit), réintégrer.

Les parties jouées avec le menu de test apparaissent aussi : c'est voulu, on retire en cas d'abus.
L'ancien code (`adminKey`, section « classement · admin » du menu de test) marche tant que cette clé
existe dans la base.
