# Classement en ligne : mise en place (gratuit)

Le classement utilise la même base Firebase que le compteur « loutres en ligne »
(projet `pet-the-otter`, offre gratuite Spark). Le code est prêt ; il reste quatre réglages à
faire une fois dans la console Firebase. Tant qu'ils ne sont pas faits, l'onglet Classement
affiche « Le classement n'est pas disponible pour le moment » et le reste du jeu marche.

## 1. Activer la connexion (2 minutes)

Console Firebase → projet `pet-the-otter` → **Authentication** → **Commencer** →
onglet **Méthode de connexion** :

- **Anonyme** → Activer → Enregistrer. Chaque navigateur reçoit un identifiant aléatoire ; il
  ne peut modifier que sa propre ligne du classement. Aucune donnée personnelle.
- **Google** → Activer → choisir l'adresse d'assistance (la tienne) → Enregistrer. Ne sert qu'à
  toi, pour administrer le classement.

## 2. Autoriser le site

Authentication → **Paramètres** → **Domaines autorisés** → **Ajouter un domaine** :
`alexandrelefay.github.io` (`localhost` y est déjà, pour tester en local).

## 3. Publier les nouvelles règles

Realtime Database → onglet **Règles** → remplace tout par le contenu de
`database.rules.json` (à la racine du dépôt) → **Publier**. Elles gardent le compteur de
présence et ajoutent :

- `leaderboard/{uid}` : lisible par tous ; chacun n'écrit que sa ligne, avec des valeurs
  vérifiées (pseudo de 2 à 16 caractères, nombres raisonnables) ;
- `banned/{uid}` : les joueurs retirés, qui ne peuvent plus revenir ;
- `admins/{uid}` : les administrateurs, qui peuvent retirer des joueurs. Personne ne peut
  s'y inscrire depuis le jeu : seulement toi, dans la console.

## 4. Devenir administrateur

1. Ouvre le jeu avec `?debug` (ex. https://alexandrelefay.github.io/pet-the-otter/?debug).
2. Section « classement · admin » → **connexion admin (Google)** → choisis ton compte.
3. Le menu affiche un identifiant (clic dessus pour le copier).
4. Console → Realtime Database → onglet **Données** → `+` à côté de la racine :
   clé `admins`, puis dedans une clé = ton identifiant, valeur `true` (type booléen).
5. Rouvre le menu debug : la liste des joueurs apparaît, avec « retirer » pour chacun.

## Bon à savoir

- Le menu de test est public, mais sans compte administrateur la base refuse toute
  suppression : il n'y a rien à cacher.
- Un navigateur qui a utilisé le menu de test (galets offerts, etc.) n'envoie plus ses
  scores : le classement reste honnête. « Tout effacer » repart d'une partie propre.
- Le score est le nombre de galets gagnés sur toute la partie (marées comprises). Il est
  envoyé toutes les 30 secondes, seulement si le joueur a choisi un pseudo.
