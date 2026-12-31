# Diane et les Portes Magiques

Jeu de calcul en 3D (multiplications, additions, soustractions) jouable sur tablette.

## Mettre le jeu en ligne avec GitHub Pages

1. Crée un dépôt et envoie-y tout le contenu de ce dossier, en gardant les dossiers `icons/`, `js/` et `models/`.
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
- `js/GLTFLoader.js` : chargeur des modèles 3D (Three.js r128)
- `js/world.js` : moteur de décor des îles (relief, pelouse et arbres animés par le vent, eau, ciel, nuages, objets et animations propres à chaque île). Il baisse tout seul la résolution si l'appareil a du mal.
- `models/` : les 8 personnages en 3D, plus une fée allégée (`fairy_npc`) pour les fées du décor (fichiers `.glb`), et les mêmes encodés en `.js` pour que le jeu marche aussi en ouvrant `index.html` par double-clic
- `models/props/` : les éléments de décor modélisés (sphinx, squelettes, tombes, maison hantée, lampadaires, borne à incendie, grande roue, kiosque, bancs, tour, rover, fusées, soucoupe, astéroïdes, torii, lanternes, stèles, pagode, colonnes, lampadaires dorés et château des nuages)
- `sources/blender/` : scripts Python (Blender 5.3) qui génèrent les personnages (`unicorn.py`, `chars.py`, `animals.py`) et les décors (`p_halloween.py`, `p_desert.py`, `p_city.py`, `p_space.py`, `p_japan.py`, `p_clouds.py`, avec `hs.py` comme boîte à outils)

Les personnages se chargent au démarrage ; si un modèle ne peut pas être chargé, le jeu utilise l'ancien personnage dessiné par le code. Les mèches dont le nom commence par `hair` (crinières, cheveux, oreilles du lapin, queues, nageoires) bougent avec les déplacements.

## Sauvegarde

La progression est enregistrée dans le navigateur de l'appareil. Pour la transférer d'un appareil à l'autre, utilise le **code de sauvegarde** (Paramètres du jeu) : note-le sur l'ancien appareil et charge-le sur le nouveau.


## Code de triche

Dans **Paramètres > Entrer un code**, tape `EASY EASY` puis **Charger** : tous les personnages sont débloqués.
