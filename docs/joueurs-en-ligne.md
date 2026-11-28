# Joueurs en ligne : mise en place (gratuit)

Le compteur « N loutres en ligne » utilise **Firebase Realtime Database**, offre gratuite
« Spark » : pas de carte bancaire, jusqu'à **100 joueurs connectés en même temps**, ce qui est
largement suffisant pour commencer. Il fonctionne tel quel avec GitHub Pages (et plus tard
avec un nom de domaine à toi).

Tant que la configuration n'est pas remplie, le compteur est désactivé : rien ne s'affiche et
aucune requête n'est faite.

## 1. Créer le projet Firebase (5 minutes)

1. Va sur https://console.firebase.google.com et connecte-toi avec un compte Google.
2. « Créer un projet », nom : `pet-the-otter`. Google Analytics : **désactivé** (inutile ici).
3. Dans le menu de gauche : **Créer → Realtime Database → Créer une base de données**.
   - Emplacement : `europe-west1` (Belgique).
   - Mode : **verrouillé** (on colle nos règles juste après).
4. Onglet **Règles** de la base : remplace tout par le contenu de `database.rules.json`
   (à la racine du dépôt), puis **Publier**. Ces règles n'autorisent que le compteur de
   présence, rien d'autre.
5. Roue dentée → **Paramètres du projet → Vos applications → icône `</>`** (Web).
   Nom : `pet-the-otter`, sans Firebase Hosting. Firebase affiche un bloc `firebaseConfig`.

## 2. Me transmettre la configuration

Copie-moi les 5 valeurs du bloc `firebaseConfig` : `apiKey`, `authDomain`, `databaseURL`,
`projectId`, `appId`. Ces valeurs ne sont pas secrètes (elles sont faites pour être dans une
page web publique) : ce sont les règles de l'étape 4 qui protègent la base.

Je les mets dans `src/game/presence.ts` (`PRESENCE_CONFIG`), je pousse, et le compteur
apparaît sous le logo.

## 3. Bon à savoir

- **Coût** : 0 €. L'offre Spark est bloquée à 100 connexions simultanées et 1 Go de données ;
  au-delà, les nouveaux joueurs ne sont simplement pas comptés (le jeu marche quand même).
  Rien n'est facturé sans passer volontairement à l'offre payante.
- **Vie privée** : chaque onglet n'envoie qu'une date d'arrivée sous un identifiant aléatoire,
  effacée automatiquement à la fermeture. Aucune donnée personnelle.
- **Nom de domaine** : GitHub Pages accepte un domaine personnalisé gratuitement
  (Settings → Pages → Custom domain) ; seul le domaine lui-même est payant, en général
  10 à 15 € par an. Le compteur continuera de fonctionner sans rien changer.
