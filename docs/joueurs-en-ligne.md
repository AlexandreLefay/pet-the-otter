# Les joueurs en ligne

Le compteur « N loutres en ligne » utilise Firebase Realtime Database (projet `pet-the-otter`,
`europe-west1`, offre gratuite Spark). Chaque onglet s'inscrit dans `/presence` sous un identifiant au
hasard, effacé automatiquement à la fermeture. Aucune donnée personnelle.

La configuration est dans `src/game/firebase.ts`. Elle n'est pas secrète (elle est faite pour être dans une
page publique) : ce sont les règles de la base qui protègent les données.

## Limites de l'offre gratuite

- **100 connexions en même temps**, 10 Go téléchargés par mois. Au-delà de 100, le jeu marche, mais les
  nouveaux venus n'ont ni compteur, ni classement, ni suggestions. Le panel admin prévient à 80.
- Pour aller plus loin, l'offre Blaze (à l'usage) monte à 200 000 connexions par base, sans rien recoder.
  Mettre une alerte de budget avant de l'activer.
