# Face de bouc

Jeu web court (5 à 10 minutes) réalisé pour le cours **ISOC531 – Sociétés numériques**.

> **Problématique** : L'opacité de l'algorithme de Facebook conduit-elle à enfermer ses utilisateurs dans leurs opinions sans jamais avoir à en répondre ?

Le jeu s'ouvre sur un fondu au noir et la problématique. Le joueur incarne ensuite Camille, un personnage neutre qui se promène sur une place, téléphone dans la poche. En cliquant sur Camille, il sort son fil « Face de bouc » (parodie fictive de Facebook), alimenté par un algorithme invisible : le joueur ne peut que **liker, partager ou passer**, et le fil n'avance que lorsqu'il agit. Chaque « J'aime » ou partage d'un post thématique nourrit l'une des quatre jauges d'influence. Plus une jauge monte, plus l'algorithme pousse de posts de ce thème, et plus ils sont extrêmes, puis **délirants** (absurdes ou hardcore) : c'est la boucle d'enfermement. Des PNJ experts peuvent faire baisser les jauges… de moins en moins efficacement. Quand une jauge atteint **50**, le personnage échappe au joueur et des fissures gagnent toute la page. Puis l'image recule en tournant : l'écran d'ordinateur était en fait celui d'un téléphone, tenu en portrait par une main. Depuis le début, le jeu se passait sur un téléphone. L'écran s'éteint d'un coup, on zoome dans le téléphone qui tremble de plus en plus, puis les statistiques réelles apparaissent (Facebook Files, DSA), et pour finir : « Et toi… ».

Inspiration : *We Become What We Behold* (Nicky Case). Direction artistique : papier découpé cartoon (inspiration de style uniquement, aucun élément repris d'un jeu existant).

## Commandes

| Touche | Action |
| --- | --- |
| Flèches, ZQSD (AZERTY) ou WASD (QWERTY) | Se déplacer |
| E ou Espace | Parler à un expert proche |
| Clic sur Camille, ou T | Sortir / ranger le téléphone |
| 1 / 2 / 3, ou clic (téléphone sorti) | J'aime / Partager / Passer |
| Échap ou P | Pause |
| M | Couper / remettre le son |
| Maj + F | **Mode démonstration** : +8 sur la jauge dominante (pour montrer la fin pendant l'oral) |

Le jeu se joue au clavier, sur ordinateur. Le tactile n'est pas géré (voir « Points à valider »).

## Installation et lancement

Prérequis : [Node.js](https://nodejs.org/) 20 ou plus récent (22 recommandé).

```bash
npm install          # installe Phaser, TypeScript et Vite
npm run dev          # lance le jeu en local : http://localhost:5173
npm run build        # vérifie les types puis construit le site dans dist/
npm run preview      # sert dist/ en local pour tester la version construite
npm run build:unique # construit tout le jeu dans un seul fichier : dist-unique/index.html
npm run equilibrage  # simule 1 500 parties pour vérifier la durée de jeu
```

## Mise en ligne

**GitHub Pages** : le dépôt contient `.github/workflows/deploy.yml`. Dans *Settings > Pages*, choisir *Source : GitHub Actions*, puis pousser sur `main` : le site est construit et publié automatiquement. Les chemins sont relatifs (`base: './'`), le jeu fonctionne donc dans un sous-dossier.

**itch.io** : `npm run build`, compresser le **contenu** de `dist/` en `.zip`, créer un projet de type *HTML*, téléverser le zip, cocher *This file will be played in the browser*, taille d'intégration conseillée 1280 × 800 avec bouton plein écran.

**Fichier unique** : `npm run build:unique` produit un `index.html` autonome (polices et code inclus), pratique pour une clé USB ou un hébergement sans configuration.

## Structure du projet

```
face-de-bouc/
├─ index.html                 Structure de la page : écran de jeu, téléphone, écran titre, épilogue
├─ vite.config.ts             Configuration Vite (build classique ou fichier unique)
├─ outils/
│  └─ simulation-equilibrage.mjs   Simulation de la durée de jeu selon la façon de jouer
├─ .github/workflows/deploy.yml    Déploiement GitHub Pages
└─ src/
   ├─ main.ts                 Point d'entrée : crée Phaser et l'interface, relie tout, clavier
   ├─ style.css               Styles de l'interface HTML (jauges, téléphone, écrans)
   ├─ data/                   ← TOUT LE CONTENU EST ICI, séparé du code
   │  ├─ posts.json           Posts du fil (thème, intensité, auteur, texte, visuel) + posts du joueur à la fin
   │  ├─ experts.json         PNJ experts, leurs répliques par niveau, répliques sèches du joueur
   │  ├─ themes.json          Les 4 jauges : nom, couleur, violence de la fin
   │  ├─ reglages.json        Équilibrage : gains, formules, délais, seuils
   │  └─ epilogue.json        Écrans de l'épilogue, sources, problématique
   ├─ jeu/
   │  ├─ donnees.ts           Types TypeScript et accès typé aux JSON
   │  ├─ Partie.ts            État global (jauges, algorithme, stats, son) et événements
   │  ├─ Jauges.ts            Modèle des 4 jauges (0 à 50, seuil de fin)
   │  ├─ Algorithme.ts        Choix du prochain post : la boucle d'enfermement
   │  ├─ Statistiques.ts      Historique de la partie (pour le bilan de l'épilogue)
   │  └─ outils.ts            Hasard, couleurs, petit émetteur d'événements
   ├─ scenes/
   │  └─ SceneMonde.ts        Scène Phaser : place, collisions, experts, perte de contrôle
   ├─ entites/
   │  ├─ Personnage.ts        Base : sprite papier, ombres, marche, retournement « feuille »
   │  ├─ Joueur.ts            Camille : apparence selon les jauges, anneau au sol
   │  ├─ PNJ.ts               Passants : errance, pauses, évitement, bousculade
   │  ├─ ExpertPNJ.ts         Experts : pastille, recharge, formule de baisse
   │  └─ Bulle.ts             Bulles de dialogue, étiquettes, textes flottants
   ├─ art/
   │  ├─ Papier.ts            Dessin procédural (Canvas 2D) : personnages, décor, sol, grain
   │  └─ Textures.ts          Enregistrement des dessins comme textures Phaser
   ├─ ui/
   │  ├─ Hud.ts               Affichage des 4 jauges
   │  ├─ Telephone.ts         Téléphone : sortir/ranger, fil, actions, notifications, panique finale
   │  ├─ Main.ts              Main en papier découpé qui tient le téléphone (jeu et fin)
   │  ├─ icones.ts            Icônes des 4 catégories (jauges et posts)
   │  └─ Epilogue.ts          Écrans de fin (bilan, statistiques sourcées, « Et toi… », rejouer)
   ├─ fin/
   │  ├─ SequenceFin.ts       La fin : perte de contrôle, recul en téléphone portrait, extinction, zoom, épilogue
   │  └─ Fissures.ts          Fissures en SVG qui gagnent toute la page pendant la perte de contrôle
   └─ audio/
      ├─ Son.ts               Sons synthétisés (Web Audio), ambiance, distorsion de fin
      └─ Musique.ts           Musique pop procédurale qui accélère à l'approche de 50 points
```

Aucun fichier image ni audio : tous les visuels sont dessinés par le code (`src/art/Papier.ts`, `src/ui/Main.ts`) et tous les sons sont synthétisés (`src/audio/Son.ts`).

## Modifier le contenu

- **Ajouter un post** : une entrée dans `src/data/posts.json` avec `theme` (`politique`, `religion`, `sciences`, `complotisme` ou `neutre`), `intensite` (`modere`, `oriente`, `extreme`, `delirant`), `auteur`, `texte`, et éventuellement un `visuel` (`{ "type": "affiche", "texte": "…" }` ou `{ "type": "dessin", "sujet": "chat" }`). Garder au moins un post par couple thème/intensité. Les posts `delirant` sont absurdes ou hardcore et ont leur propre style dans le téléphone (carte jaune, texte en gras, chiffres viraux énormes).
- **Répliques des experts** : `src/data/experts.json`, trois niveaux selon la jauge (`faible` < 35 % du seuil, `moyenne` < 70 %, `forte` au-delà).
- **Épilogue** : `src/data/epilogue.json`. Texte volontairement court : un chiffre, une phrase, la source. Chaque écran a ses `sources` (libellé + lien). La `problematique` y est aussi : elle s'affiche au lancement. La phrase du dernier écran est dans `finale` (`debut` + `suite`), avec d'autres formulations prêtes dans `autres`. Les faits sont vérifiés en **décembre 2026** : les procédures DSA contre Meta sont en cours, **à revérifier juste avant l'oral**.

Règle de contenu : posts, comptes et personnages fictifs, en français ; aucune personne réelle ni aucun groupe religieux ou politique réel visé (pays, partis, mouvements et marques sont inventés : Varnésie, Ostrélie, Parti Boréal, Veilleurs de l'Aube, Cercle d'Orme, Kervalan…).

## Mécaniques et équilibrage

Toutes les valeurs sont dans `src/data/reglages.json`.

- **Seuil de fin** : `seuilFin` = 50. Les jauges vont de 0 à 50 et la fin se déclenche dès que l'une d'elles est pleine. Les autres seuils sont exprimés en part de ce seuil.
- **Seuls les clics comptent** : une jauge ne monte que quand le joueur aime ou partage un post de son thème. Rien ne monte tout seul (le gain au temps de lecture, `tempsParSeconde`, est à 0 ; une valeur positive le réactive).
- **Le téléphone** est rangé par défaut. Rangé, le fil est figé ; seules des notifications s'accumulent (pastille rouge au-dessus de Camille). Sorti, rien ne défile tout seul : le post suivant n'arrive que si le joueur aime, partage ou passe.
- **Thème du post suivant**, enfermement progressif : poids d'un thème = `10 + 0,2 × jauge^1,6` ; poids des posts neutres = `60 × (1 − 0,6 × jaugeMax/50)`. Règle de diversité : un thème déjà présent dans les 2 derniers posts voit son poids multiplié par 0,7 pour chacun. Résultat mesuré quand une seule jauge monte : le thème représente environ 10 % du fil à 0 point, 28 % à 20 points, 49 % à 40 points et 59 % à 50 points ; les posts neutres passent de 62 % à 19 %.
- **Intensité** (r = jauge/50) : modéré `(1 − r)²`, orienté `2r(1 − r) + 0,1`, extrême `r²`, délirant `4 × max(0, r − 0,45)²`.
- **Gains** : J'aime (+2,5 / +4 / +6 / +8 selon l'intensité), Partager (+4,5 / +7 / +10 / +13). Les posts neutres ne rapportent rien.
- **Experts** : `baisse = 8 × (1 − jauge/50)²`, recharge de 14 s par expert. Au-delà de 60 % du seuil, Camille répond sèchement.
- **Apparence de Camille** : 4 stades (25 %, 50 % et 75 % du seuil pour la jauge la plus haute). Le monde se désature (jusqu'à −78 %). À partir du stade 2, les passants l'évitent.
- **Musique** (`src/audio/Musique.ts`) : boucle pop joyeuse en do majeur, composée en direct. Avec la jauge la plus haute, le tempo passe de 100 à 160 battements par minute et des instruments s'ajoutent (basse, grosse caisse, claquements, charleston, mélodie, arpèges rapides). Pendant la perte de contrôle, elle s'emballe et se distord.
- **Fin** : la jauge qui atteint 50 fixe la « violence » de la séquence (`themes.json`, de 0,7 à 1).

Durées simulées (`npm run equilibrage`, médianes) : tout aimer ≈ 2,3 min ; jeu mixte (35 % J'aime, 10 % partages) ≈ 5 min ; jeu mixte en rangeant parfois le téléphone ≈ 7 min ; un joueur qui va voir un expert toutes les 35 s peut tenir beaucoup plus longtemps. Avec l'introduction, la fin et l'épilogue, une session dure environ 7 à 10 minutes.

## Choix faits et points à valider

- **Stack** : Phaser 3.90 + TypeScript + Vite, comme prévu. Phaser 4 est sorti, mais Phaser 3 reste le plus documenté ; aucun besoin de migrer pour ce projet.
- **Expert « Religion »** : non défini dans le cahier des charges → *Anne Ferrand, historienne des religions* (accessoire : livre ancien et lunettes), pour un regard savant et neutre plutôt que confessionnel.
- **Expert « Politique et géopolitique »** : *Malik Oudin, politologue* (accessoire : globe et cravate).
- **Médecin** : *Dr Inès Martel* (stéthoscope, blouse). **Journaliste fact-checkeur** : *Hugo Belval* (loupe, carte de presse).
- **Jauge « Sciences »** : elle mesure la *défiance envers la science* (le médecin la fait baisser) ; un sous-titre l'indique sous chaque jauge.
- **Désaturation du monde** : implémentée (filtre CSS sur le canvas). Le téléphone, lui, reste en couleurs.
- **Mobile tactile** : non géré pour l'instant (déplacement au clavier). Piste : un joystick virtuel et un bouton « Parler », la mise en page passant le téléphone sous le monde.
- **Bilan de partie** : ajouté en premier écran de l'épilogue (composition du fil au fil du temps et révélation de la règle cachée `10 + jauge^1,5`), pour faire le lien entre le jeu et l'opacité.
- **Pause** et **mode démonstration** (Maj + F) ajoutés pour l'oral.
- **Téléphone** (retour du groupe) : étroit, rangé par défaut, sorti en cliquant sur Camille ; plus aucun défilement automatique, le joueur reste maître du fil.
- **Fil** (retour du groupe) : quatrième niveau « délirant », absurde ou hardcore, de plus en plus présent vers la fin.
- **Seuil de fin** (retour du groupe) : 50 au lieu de 100.
- **Icônes de catégorie** (retour du groupe) : globe (politique), livre (religion), croix (sciences), loupe (complotisme), sur les jauges et sur chaque post à thème. Les posts neutres n'en ont pas : ce sont les seuls qui ne rapportent aucun point.
- **Camille plus visible** (retour du groupe) : 30 % plus grande, contour épais de sa couleur, halo qui pulse sous ses pieds, repère « toi » au début et après 12 s d'immobilité. Autres pistes possibles : un projecteur qui assombrit le reste de la place, des passants légèrement délavés, ou une caméra qui la suit en zoomant.
- **Main** (retour du groupe) : le téléphone est tenu par une main en papier découpé, dont la manche prend la couleur du sweat de Camille. La même main tient le téléphone de la fin.
- **Introduction** (retour du groupe) : l'écran d'accueil est opaque, le jeu reste caché ; fondu au noir, problématique (clic ou touche pour passer), fondu au noir, puis le jeu se découvre. « Rejouer » repasse par cette introduction.
- **Fin** (retour du groupe) : la chambre a été remplacée par le téléphone tenu en main ; statistiques raccourcies ; dernier écran « Et toi… quand as-tu vu, pour la dernière fois, un post qui te contredisait ? ».
- **Révélation finale** (retour du groupe) : la fin montre que le jeu se passait depuis le début sur un téléphone. Dans l'ordre :
  1. *Fissures* (pendant la perte de contrôle, ≈ 10 s) : elles partent des quatre bords de la fenêtre et finissent par couvrir toute la page, carte, jauges et téléphone compris. Elles sont dessinées en SVG au-dessus de l'image du jeu et reculent avec elle.
  2. *Recul* (≈ 5 s) : l'image recule en tournant, dépasse un peu, puis se pose dans l'écran d'un téléphone tenu **en portrait** par la main de Camille. Sur un écran large, l'image pivote d'un quart de tour pour remplir l'écran portrait ; sur un écran déjà vertical, elle reste droite (bandes noires).
  3. *Extinction* : après moins d'une seconde, l'écran devient noir d'un coup (déclic, puis silence).
  4. *Zoom* (≈ 2 s) : on fonce dans l'écran noir ; le téléphone tremble de plus en plus (secousses de 1 à 20 px et jusqu'à 2,5°), sur un grondement qui enfle.
  5. *Statistiques* : à la fin du zoom, le téléphone a disparu et les statistiques arrivent en fondu rapide.
- **Feed** (retour du groupe) : plus aucun point gagné sans interaction ; enfermement beaucoup plus progressif ; règle de diversité ; 30 posts neutres au lieu de 16.
- **Musique** (retour du groupe) : la nappe sonore a été remplacée par une musique joyeuse qui accélère et s'étoffe à l'approche de 50 points. Elle démarre après la problématique et se met en pause avec le jeu.
- **Bouton « Passer »** : il fait venir le post suivant sans rapporter de point, et l'algorithme n'en tire aucune conclusion (passer ne fait rien baisser).

## Accessibilité et limites

- Contrastes élevés, boutons du téléphone utilisables à la souris ou au clavier (1, 2, 3), navigation de l'épilogue au clavier (← →, Entrée, Espace).
- Les animations décoratives de l'interface sont réduites si le système le demande (`prefers-reduced-motion`) ; la séquence de fin, elle, fait partie du propos et reste jouée.
- Le son ne démarre qu'après le clic sur « Commencer » (règle des navigateurs).

## Crédits

Projet de groupe ISOC531. Code, illustrations procédurales et sons synthétisés : ce dépôt. Police : Fredoka (SIL Open Font License), via `@fontsource/fredoka`. Moteur : Phaser 3 (licence MIT).
# ISOC532-FaceDeBouc
