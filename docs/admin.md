# Panel admin : mise en place (gratuit, une seule fois)

Le panel s'ouvre avec https://pettheotter.com/?admin (ou le bouton du menu de test). Il demande un
mot de passe, vérifié par Firebase : il n'est écrit nulle part dans le jeu, et Firebase bloque les
essais répétés. Tant que les étapes ci-dessous ne sont pas faites, le panel répond « pas encore activé ».

Console : https://console.firebase.google.com/project/pet-the-otter

1. **Authentication → Commencer → Adresse e-mail/Mot de passe → Activer** (laisse « lien e-mail »
   désactivé) → Enregistrer.
2. **Authentication → Users → Ajouter un utilisateur** :
   - e-mail : `admin@pettheotter.com` (un simple identifiant, la boîte n'a pas besoin d'exister) ;
   - mot de passe : le tien, long (une phrase), et utilisé nulle part ailleurs.
   Copie ensuite l'**UID** de cet utilisateur (colonne de droite).
3. **Realtime Database → Données** → `+` à la racine : clé `admins`, puis à l'intérieur
   clé = l'UID copié, valeur = `true` (booléen, sans guillemets).
4. **Realtime Database → Règles** → remplace tout par `database.rules.json` → **Publier**.

Ouvre ensuite `?admin` et tape ton mot de passe.

## Ce que le panel sait faire

- **Aperçu** : joueurs en ligne, classés, actifs, parties finies, lignes à vérifier.
- **Classement** : chercher, trier, effacer une ligne (elle revient si le joueur rejoue), retirer un
  joueur (il ne revient plus).
- **Retirés** : la liste, et réintégrer.
- **Annonce** : un message à tous les joueurs, une fois chacun.
- **Mot de passe** : le changer. Oublié ? Supprime l'utilisateur dans Authentication, recrée-le,
  et remplace l'UID dans `admins`.

## Sécurité

- C'est la base qui décide : elle n'obéit qu'au compte inscrit dans `/admins`, que personne ne peut
  modifier depuis le jeu. Créer un autre compte, ou ouvrir le panel en trichant, ne donne aucun droit.
- La connexion s'oublie à la fermeture de l'onglet.
- L'ancien code (`adminKey`, menu de test) marche encore. Une fois le panel en place, supprime la
  clé `adminKey` dans Données : il ne restera que le mot de passe.
- Reste à faire plus tard : les lignes du classement ne sont pas liées à un compte, donc quelqu'un
  qui lit le code peut modifier la ligne d'un autre. La solution est la connexion anonyme de Firebase.
