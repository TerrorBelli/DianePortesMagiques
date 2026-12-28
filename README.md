# Diane et les Portes Magiques

Jeu de calcul en 3D (multiplications, additions, soustractions) jouable sur tablette.

## Mettre le jeu en ligne avec GitHub Pages

1. Crée un dépôt et envoie-y tout le contenu de ce dossier, en gardant le dossier `icons/`.
2. Dans le dépôt, va dans **Settings > Pages**.
3. Choisis **Deploy from a branch**, la branche `main`, le dossier `/ (root)`, puis enregistre.
4. Après une ou deux minutes, le jeu est disponible à l'adresse `https://<ton-compte>.github.io/<nom-du-depot>/`.

## Installer le jeu comme une application

- **Chrome (Android, ordinateur)** : ouvre l'adresse du jeu, puis menu ⋮ > **Installer l'application** (ou l'icône d'installation dans la barre d'adresse). Le jeu s'ouvre ensuite en plein écran avec son icône.
- **iPad / iPhone (Safari)** : bouton Partager > **Sur l'écran d'accueil**.

## Fichiers

- `index.html` : le jeu
- `manifest.webmanifest` : nom, icônes et mode plein écran de l'application
- `sw.js` : permet de jouer hors connexion ; la page se met à jour dès qu'il y a du réseau
- `icons/` : icône du jeu (SVG et PNG)

## Sauvegarde

La progression est enregistrée dans le navigateur de l'appareil. Pour la transférer d'un appareil à l'autre, utilise le **code de sauvegarde** (Paramètres du jeu) : note-le sur l'ancien appareil et charge-le sur le nouveau.
