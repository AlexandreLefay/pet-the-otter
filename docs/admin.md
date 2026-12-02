# Trame Firebase : panel admin et lignes protégées

À faire une seule fois, environ 10 minutes, gratuit. Fais les étapes dans l'ordre : les règles en dernier.

## Étape 1 — Activer les deux connexions

1. Ouvre https://console.firebase.google.com/project/pet-the-otter/authentication/providers
   (si la page propose « Commencer », clique dessus).
2. Clique **Adresse e-mail/Mot de passe** → active le **premier** interrupteur → **Enregistrer**.
3. **Ajouter un fournisseur** → **Anonyme** → active → **Enregistrer**.

Tu dois voir deux lignes « Activé ».

## Étape 2 — Créer ton compte admin

1. Ouvre https://console.firebase.google.com/project/pet-the-otter/authentication/users
2. **Ajouter un utilisateur**.
3. E-mail : `admin@pettheotter.com` (un identifiant, la boîte n'a pas besoin d'exister).
4. Mot de passe : le tien, long (une phrase), utilisé nulle part ailleurs.
5. Valide, puis copie l'**UID utilisateur** (colonne de droite, bouton copier).

## Étape 3 — Dire que ce compte est admin

1. Ouvre https://console.firebase.google.com/project/pet-the-otter/database/pet-the-otter-default-rtdb/data
2. Passe la souris sur la première ligne (l'adresse de la base) → **+**.
3. Clé : `admins`. Ne mets pas de valeur : clique le **+** à côté pour ajouter dedans.
4. Clé : colle l'**UID**. Valeur : `true` (sans guillemets) → **Ajouter**.

Tu dois voir `admins` → ton UID : `true`.

## Étape 4 — Publier les règles

1. Ouvre https://raw.githubusercontent.com/AlexandreLefay/pet-the-otter/main/database.rules.json
   → Ctrl+A, Ctrl+C.
2. Ouvre https://console.firebase.google.com/project/pet-the-otter/database/pet-the-otter-default-rtdb/rules
3. Clique dans le texte → Ctrl+A, Ctrl+V → **Publier**.

## Étape 5 — Vérifier

1. Recharge https://pettheotter.com (Ctrl+F5) avec ton pseudo, attends 30 secondes.
2. Ouvre https://pettheotter.com/?admin et tape ton mot de passe.
3. L'onglet Aperçu doit dire « Lignes du classement protégées : oui ».

## Étape 6 — Supprimer l'ancien code

Quand tout marche : page de l'étape 3, passe la souris sur `adminKey` → la croix → Supprimer.
Il ne reste alors que ton mot de passe.

## Si ça coince

| Message du panel | Cause |
| --- | --- |
| pas encore activé | étape 1, adresse e-mail/mot de passe |
| Mot de passe refusé | étape 2 : vérifie l'e-mail du compte et le mot de passe |
| ce compte n'est pas inscrit | étape 3 (UID mal copié, `true` entre guillemets) ou étape 4 |
| la connexion anonyme n'est pas activée | étape 1, Anonyme |
| les nouvelles règles ne sont pas publiées | étape 4 |

Après une mise à jour de `database.rules.json` (par exemple la cloche, qui garde les annonces dans `news`), refais seulement l'étape 4.

Mot de passe oublié : supprime l'utilisateur (étape 2), recrée-le, et remplace l'UID (étape 3).

## Comment c'est protégé

- Le mot de passe admin est vérifié par Firebase, jamais par le jeu. La base n'obéit qu'au compte
  inscrit dans `admins`, que personne ne peut modifier depuis le jeu. La connexion s'oublie à la
  fermeture de l'onglet.
- Chaque joueur est connecté anonymement, sans rien faire. Sa ligne a une clé secrète (`keys`, illisible)
  et n'accepte que les comptes qui l'ont présentée (`owners`). La clé voyage dans le code de sauvegarde :
  on garde sa ligne en changeant d'appareil, et c'est pour ça que ce code ne se donne pas.
- Une ligne d'avant est prise par le premier qui la réclame : en pratique son joueur, à sa prochaine visite.
- Un joueur qui avait laissé un vieil onglet ouvert doit recharger la page pour que son score remonte.
