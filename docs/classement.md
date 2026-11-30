# Classement en ligne : mise en place (gratuit)

Le classement utilise la même base Firebase que le compteur « loutres en ligne »
(projet `pet-the-otter`, offre gratuite Spark). Pas de compte ni de connexion : chaque
navigateur tire un identifiant au hasard, gardé dans son localStorage, et y range sa ligne.

Il reste deux réglages à faire une fois dans la console Firebase. Tant qu'ils ne sont pas
faits, l'onglet Classement affiche « Le classement n'est pas disponible pour le moment » et le
reste du jeu marche.

## 1. Publier les nouvelles règles

Console Firebase → projet `pet-the-otter` → **Realtime Database** → onglet **Règles** →
remplace tout par le contenu de `database.rules.json` (à la racine du dépôt) → **Publier**.
Elles gardent le compteur de présence et ajoutent :

- `leaderboard/{id}` : lisible par tous ; chaque ligne est vérifiée (pseudo de 2 à 16
  caractères, nombres raisonnables) ; on ne peut supprimer que la ligne d'un joueur banni ;
- `banned/{id}` : les joueurs retirés, qui ne peuvent plus revenir. On ne peut y inscrire
  quelqu'un qu'avec le code admin ;
- `adminKey` : le code admin. Personne ne peut le lire ni le modifier depuis le jeu.

Le temps de jeu (`play`, en secondes) est arrivé le 30/11 : pour l'afficher, il faut republier
ces règles une fois. Tant que ce n'est pas fait, le jeu envoie la ligne sans lui, et le classement
marche comme avant.

## 2. Choisir le code admin

Realtime Database → onglet **Données** → `+` à côté de la racine :
clé `adminKey`, valeur : un code de ton choix (texte, par exemple une phrase un peu longue).

Ensuite : ouvre le jeu avec `?debug`, section « classement · admin », tape ce code une fois
(il reste mémorisé dans ton navigateur) et clique « retirer » à côté d'un joueur.

Plus confortable et plus sûr : le panel admin, avec un vrai mot de passe (voir `admin.md`).

## Bon à savoir

- Le menu de test est public, mais sans le code la base refuse de retirer qui que ce soit.
- Sans connexion, les lignes ne sont pas « verrouillées » : quelqu'un de très motivé, qui
  lit le code du jeu, pourrait modifier la ligne d'un autre. Pour un petit jeu entre amis,
  c'est un compromis raisonnable ; si ça arrive, on retire le fautif.
- Les parties où l'on a utilisé le menu de test apparaissent aussi au classement : si
  quelqu'un en abuse, on le retire.
- Le score est le nombre de galets gagnés sur toute la partie (marées comprises). Il est
  envoyé toutes les 30 secondes, seulement si le joueur a choisi un pseudo.
