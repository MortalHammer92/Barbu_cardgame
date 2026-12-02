<p align="center">
  <img src="assets/logo.png" width="128" alt="Logo du Barbu">
</p>

<h1 align="center">Barbu — le jeu de cartes, gratuit contre une IA qui réfléchit</h1>

<p align="center">
  <b>Jouez au Barbu en ligne ou sur votre ordinateur : le jeu de plis à quatre où le moins de points gagne.</b><br>
  Windows · macOS · Linux · Android · jouable aussi dans le navigateur · en ligne entre amis — Français · English · Español · Deutsch · Italiano
</p>

<p align="center">
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/actions/workflows/tests.yml"><img src="https://github.com/MortalHammer92/Barbu_cardgame/actions/workflows/tests.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest"><img src="https://img.shields.io/github/v/release/MortalHammer92/Barbu_cardgame" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/MortalHammer92/Barbu_cardgame" alt="Licence"></a>
</p>

<p align="center">
  <a href="https://mortalhammer92.github.io/Barbu_cardgame/"><img src="https://img.shields.io/badge/%E2%96%B6%20Jouer%20au%20Barbu%20en%20ligne-gratuit%2C%20dans%20le%20navigateur-1f7a4a?style=for-the-badge" alt="Jouer au Barbu en ligne gratuitement dans le navigateur"></a>
</p>

<p align="center">
  <a href="https://mortalhammer92.github.io/Barbu_cardgame/"><b>Jouer en ligne</b></a> ·
  <a href="../../releases/latest">Télécharger</a> ·
  <a href="#jouer-en-ligne">Jouer entre amis</a> ·
  <a href="#règles">Règles</a> ·
  <a href="#jouer-en-ligne-entre-amis">Jouer en ligne</a> ·
  <a href="#comment-réfléchit-lia">L'IA</a> ·
  <a href="README.md">Read in English</a>
</p>

<p align="center">
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Setup-Windows.exe"><img src="https://img.shields.io/badge/T%C3%A9l%C3%A9charger-Windows-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Télécharger pour Windows"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-AppleSilicon.dmg"><img src="https://img.shields.io/badge/T%C3%A9l%C3%A9charger-macOS%20(Apple%20Silicon)-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Télécharger pour macOS Apple Silicon"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-Intel.dmg"><img src="https://img.shields.io/badge/T%C3%A9l%C3%A9charger-macOS%20(Intel)-555555?style=for-the-badge&logo=apple&logoColor=white" alt="Télécharger pour macOS Intel"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Linux.tar.gz"><img src="https://img.shields.io/badge/T%C3%A9l%C3%A9charger-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Télécharger pour Linux"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Android.apk"><img src="https://img.shields.io/badge/T%C3%A9l%C3%A9charger-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Télécharger pour Android"></a>
</p>

<p align="center"><img src="docs/screenshot.png" width="860" alt="Capture du jeu de cartes Barbu : une manche de Général contre trois adversaires IA, avec la feuille de marque et le coach qui conseille une carte"></p>

Le **Barbu** (aussi appelé *Le Barbu* ou *Tafferan*) est un grand classique français des **jeux de plis à quatre joueurs**,
cousin de la Dame de pique (Hearts), du King et du Rosbiratschka. Chaque manche a son contrat :
pas de plis, pas de cœurs, pas de dames, pas de barbu (le roi de cœur), le Général ou le Domino.
Chaque joueur doit annoncer chacun des contrats une fois.

Cette application gratuite et open source permet de **jouer au Barbu contre trois adversaires qui réfléchissent vraiment**,
ou **en ligne en famille et entre amis** (chacun sur son appareil, avec un code de table) :
dans le navigateur sans rien installer, en jeu de bureau pour **Windows, macOS et Linux**, ou sur **Android**.
Sans pub, sans compte.

## Fonctionnalités

- **Le jeu complet** : 24 manches, 6 contrats par joueur, points comptés à la fin de la manche
  quand les plis sont retournés. La manche s'arrête dès que le contrat est réglé
  (barbu tombé, toutes les dames ou tous les cœurs ramassés).
- **Ou seulement les contrats de votre choix** : que des dominos, que des plis, n'importe quel mélange, sur 1 à 4 tours.
- **En ligne entre amis** : créez une table, donnez son code (ou le lien), jusqu'à 3 amis la rejoignent depuis
  leur téléphone ou leur ordinateur ; l'IA prend les places libres. Les appareils se connectent directement
  (WebRTC) : pas de serveur de jeu, et chaque appareil ne reçoit que ses propres cartes.
- **Sur téléphone** : une mise en page pour le téléphone tenu droit ou en largeur ; installez la version en ligne depuis
  le navigateur (« Ajouter à l'écran d'accueil », elle marche alors aussi sans connexion) ou l'appli Android.
- **Une IA solide** : avant chaque carte, les adversaires simulent des milliers de donnes possibles
  (voir [plus bas](#comment-réfléchit-lia)). Ils passent sous la carte, se défaussent des cartes
  dangereuses, cassent les grands chelems et choisissent le contrat qui va avec leur jeu.
- **Rangez vos cartes à votre façon** : 1 min 30 au début de chaque manche (réglable) pour glisser
  vos cartes dans l'ordre que vous voulez, un bouton de tri rapide (♦ ♣ ♥ ♠ par défaut), et vous
  pouvez continuer à les déplacer pendant la manche. Lâchez une carte sur le tapis pour la jouer.
- **Comme à une vraie table** : avant chaque manche, celui qui entame mélange (à l'américaine, à la main, puis
  encore à l'américaine), le suivant coupe et le troisième distribue une carte à la fois sur un tas devant chaque
  joueur, qui le ramasse ensuite (vous cliquez quand c'est votre tour) ; les cartes glissent sur le tapis et rejoignent la pile du gagnant ; les plis sont retournés et comptés à la fin de chaque manche ; des sons (créés dans le code, sans fichier audio) qu'on peut couper.
- **147 prénoms d'adversaires**, trois tirés au sort à chaque partie (🎲 pour en tirer un autre), ou tapez ceux que vous voulez :
  jouez contre « Mamie » et « Tonton ». L'IA varie ses choix pour ne pas dévoiler son plan.
- **Page des règles** dans l'appli, et un **didacticiel** avec petits exercices, et un **coach** qui montre la meilleure carte et explique pourquoi.
- **Classement en direct** et **feuille de marque** : graphique de l'évolution des scores,
  grille des contrats déjà annoncés par chacun (comme sur la feuille papier), détail de toutes les manches jouées.
- **Historique des parties** : chaque partie terminée est gardée, avec sa feuille de marque, vos victoires et votre moyenne.
- **Personnalisable** : 15 tapis, 60 dos de cartes, 13 faces de cartes, dont 10 jeux illustrés avec des figures peintes (Renaissance, Art déco, Néon, Estampe…), chacun avec son tapis assorti,
  et **votre propre photo** au dos des cartes (le bord blanc est conservé).
- **5 langues**, détectées automatiquement : français, anglais, espagnol, allemand, italien.
- **Sauvegarde automatique** : fermez l'appli en pleine manche, elle reprend où vous en étiez.
- **Clavier et lecteurs d'écran** : ← → pour choisir une carte, Entrée pour la jouer, Échap ferme les fenêtres.
- **Lisible par tous** : taille d'affichage de 100 à 150 % pour des cartes et des textes plus grands, et une mise
  en page qui s'adapte à toutes les fenêtres, du téléphone au grand écran.
- **Sans pub, sans compte.**

## Les cartes

13 faces au choix : 3 styles dessinés épurés et 10 jeux illustrés avec des figures peintes,
chacun accompagné de son tapis assorti.

<p align="center"><img src="docs/card-faces-fr.jpg" width="860" alt="Les 13 styles de cartes du Barbu : classique, quatre couleurs, grands index et 10 jeux illustrés comme Renaissance, Art déco, Néon et Estampe"></p>

Et 60 dos de cartes, des gravures anciennes aux motifs modernes, ou votre propre photo.

<p align="center"><img src="docs/card-backs.jpg" width="860" alt="Les 60 dos de cartes disponibles dans le Barbu"></p>

## Installer

**Cliquez sur le fichier de votre ordinateur** : il se télécharge directement, tout est inclus. Toutes les versions : [dernière version](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest).
Pas envie d'installer ? [Jouez en ligne](https://mortalhammer92.github.io/Barbu_cardgame/), le même jeu dans le navigateur.

| Système | Fichier | Comment l'installer |
|---|---|---|
| **Windows** 10/11 (64 bits) | [`Barbu-Setup-Windows.exe`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Setup-Windows.exe) | Double-clic → **Installer**. Une icône *Barbu* apparaît sur le Bureau et dans le menu Démarrer. Pas besoin d'être administrateur. |
| **macOS** (Apple Silicon) | [`Barbu-macOS-AppleSilicon.dmg`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-AppleSilicon.dmg) | Ouvrez-le, glissez **Barbu** dans *Applications*. |
| **macOS** (Intel) | [`Barbu-macOS-Intel.dmg`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-Intel.dmg) | Comme ci-dessus. |
| **Android** 6+ | [`Barbu-Android.apk`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Android.apk) | Ouvrez-le sur le téléphone et autorisez l'installation (l'appli ne vient pas du Play Store). |
| **Linux** (x86_64) | [`Barbu-Linux.tar.gz`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Linux.tar.gz) | Décompressez, puis lancez `./Barbu/installer.sh` (sans sudo). Barbu apparaît dans le menu des applications et sur le Bureau. |

**Avertissements au premier lancement.** Le jeu est gratuit et n'est pas signé avec un certificat payant, le système prévient donc la première fois :

- **Windows** : *« Windows a protégé votre ordinateur »* : cliquez sur **Informations complémentaires** → **Exécuter quand même**.
- **macOS** : *« Impossible d'ouvrir Barbu »* : ouvrez **Réglages Système** → **Confidentialité et sécurité**, descendez et cliquez sur **Ouvrir quand même** (une seule fois).

**Désinstaller** : Windows : *Paramètres → Applications → Barbu → Désinstaller* (vous choisissez de garder ou non votre partie et vos réglages).
macOS : glissez l'appli dans la Corbeille. Linux : `~/.local/share/Barbu-app/installer.sh --uninstall`.

## Jouer en ligne

**Comment jouer**

1. Un joueur ouvre **Jouer en ligne → Créer une table** et choisit le type de partie. Un code de 5 lettres
   apparaît (par exemple `K7MPX`), avec un lien à envoyer.
2. Les autres ouvrent **Jouer en ligne → Rejoindre** et tapent le code, ou ouvrent simplement le lien.
3. Tout le monde apparaît à la table ; les places libres seront jouées par l'IA. L'hôte clique sur **Commencer la partie**.

Ça marche entre la version en ligne, l'appli de bureau et l'appli Android, sur téléphone comme sur ordinateur.
Chacun voit la table depuis sa place, avec son nom en bas.

**Comment ça marche**

Il n'y a pas de serveur de jeu : GitHub Pages ne fait qu'héberger des fichiers. Les navigateurs se parlent directement.

```
  Invité 1 ─┐
  Invité 2 ─┼──── lien WebRTC direct ────►  Navigateur de l'hôte
  Invité 3 ─┘                               la vraie partie, les règles, l'IA

  PeerJS (un service gratuit) aide seulement les invités à trouver l'hôte grâce au code de la table.
```

- **Le navigateur de l'hôte fait tourner la vraie partie**, avec les mêmes règles et la même IA qu'en solo
  ([`online.js`](web/js/online.js)). Les adversaires ordinateur sont joués chez lui aussi.
- Après chaque coup, l'hôte envoie à chaque invité **la partie vue depuis sa place**
  ([`seats.js`](web/js/seats.js)) : les cartes des autres sont remplacées par des cartes cachées, seul leur
  nombre est connu. Les cartes d'un joueur ne quittent jamais l'hôte : impossible de tricher en fouillant la page.
- **Le clic d'un invité est une demande** : « jouer le 7♥ ». L'hôte vérifie que c'est bien son tour et que la
  carte est autorisée, la joue, et tous les écrans montrent la même animation.
- **Les connexions** ([`net.js`](web/js/net.js)) : des canaux de données WebRTC, établis par [PeerJS](https://peerjs.com/).
  Le code de la table est le nom de l'hôte sur PeerJS ; une fois les navigateurs reliés, PeerJS ne sert plus.
- **Si un invité part**, l'IA prend sa place et la partie continue. Si l'hôte part, la table se ferme.
- **Limites** : l'hôte doit garder la partie ouverte jusqu'au bout ; un réseau très verrouillé
  (certains réseaux d'entreprise) peut bloquer les connexions directes.

## Règles

Quatre joueurs, 52 cartes, 13 chacun, on joue dans le sens des aiguilles d'une montre.
**Les points sont mauvais : celui qui en a le moins gagne.**

- Au début de chaque manche, l'**annonceur** regarde son jeu et choisit un contrat qu'il n'a pas
  encore joué. 4 joueurs × 6 contrats = **24 manches**.
- Le joueur à gauche de l'annonceur entame, l'annonceur joue en dernier.
- On **fournit** la couleur demandée si on peut, sinon on joue ce qu'on veut. **Pas d'atout** :
  la plus forte carte de la couleur demandée remporte le pli, et son gagnant relance.
- Au *Barbu*, au *Général* et en *Pas de cœurs*, on n'**entame jamais à cœur au premier pli** (sauf si on n'a que des cœurs).

| Contrat | Points | Tout ramasser |
|---|---|---|
| Pas de plis | 10 par pli | les 13 plis : **−130** |
| Pas de cœurs | 5 par cœur | les 13 cœurs : **−65** |
| Pas de dames | 20 par dame | les 4 dames : **−80** |
| Pas de barbu | 50 pour le roi de cœur | — |
| Général | tout cumulé, chaque partie comptée séparément | grand chelem : **−225** |
| Domino | 1er **−100**, 2e **−50**, 3e **0**, 4e **+50** | — |

**Domino** : pas de plis. L'annonceur choisit une valeur de départ (« domino au 7 »). Chaque couleur
s'ouvre avec cette valeur, puis se construit carte par carte vers le haut et vers le bas.
Poser un as fait rejouer. Celui qui ne peut rien poser passe (avec le bouton *Passer*, jamais automatiquement).

## Jouer en ligne entre amis

Le Barbu se joue à 2, 3 ou 4, chacun sur son appareil : ordinateurs et téléphones se mélangent sans problème,
dans le navigateur, l'appli de bureau (Windows, macOS, Linux) ou l'appli Android. L'IA prend les places libres.

1. Un joueur choisit **Jouer en ligne → Créer une table** et le type de partie (complète, ou un seul contrat).
2. Il obtient un **code de 5 lettres** (par exemple `K7MXQ`) et un lien à envoyer.
3. Les autres choisissent **Jouer en ligne → Rejoindre** et tapent le code, ou ouvrent simplement le lien.
4. L'hôte peut placer des **joueurs IA** sur les places libres (*Ajouter une IA*), ou les libérer pour un ami.
5. Quand tout le monde est à table, l'hôte lance la partie : les places encore libres sont jouées par l'IA.
   Chacun se voit en bas de la table.

Si un joueur s'en va, l'IA prend sa place et la partie continue. Une connexion internet n'est nécessaire que pour jouer en ligne.

**Comment ça marche.** GitHub Pages ne fait qu'héberger des fichiers : il n'y a pas de serveur de jeu. Les navigateurs
se parlent directement ([WebRTC](https://webrtc.org/)) ; le service gratuit [PeerJS](https://peerjs.com/) ne fait que
les présenter grâce au code de la table. L'appareil de l'hôte garde la vraie partie et fait jouer l'IA ; après chaque
coup, il envoie à chacun la partie vue de sa place ([`seats.js`](web/js/seats.js)), les autres mains cachées.
Les clics d'un invité partent chez l'hôte, qui les vérifie avant de les jouer. Aucune carte qu'un joueur ne doit pas
voir n'arrive sur son appareil : impossible de tricher en fouillant la page.

## Comment réfléchit l'IA

Les adversaires fonctionnent en deux étages ([`web/js/ai.js`](web/js/ai.js)) :

1. **L'instinct** : des réflexes de joueur expérimenté. Jouer la plus forte carte qui reste sous
   celle qui gagne (le 8 sous le 10, en gardant le 2 pour plus tard), glisser sa dame sous une carte
   plus forte, prendre avec une grosse carte un pli qui ne coûte rien pour s'en débarrasser, se
   défausser de la carte la plus dangereuse quand on n'a plus la couleur, entamer petit dans une
   couleur courte, ne jamais entamer un roi qui ramasserait une dame, ouvrir le domino vers ses
   propres cartes.
   Elle **surveille aussi les chelems** : quand un joueur a pris toutes les dames, tous les cœurs ou
   tous les plis jusque-là, il continue sur sa lancée et les autres tentent de l'arrêter : en prendre
   une part eux-mêmes, ou jeter leurs cartes à points sur le pli d'un autre plutôt que sur le sien.
   Ils savent même se sacrifier : prendre la dernière dame coûte 20 points, mais évite -80 à un autre.
   Comme un vrai joueur, ils le font en dernier recours, pas dès les premières dames, et laissent
   faire un joueur qui doit encore jouer dans le pli.
   Leur **façon de jouer s'adapte à la partie** : loin derrière en fin de partie, ils prennent des
   risques (se couper pour se défausser, lâcher leurs grosses cartes plus tôt, coups moins
   prévisibles) ; en tête, ils jouent la sécurité. Ils se sacrifient plus tôt quand celui qui vise
   le chelem est leur rival pour la victoire. Ils ne cherchent à se couper que s'il leur reste une
   mauvaise carte à jeter.
2. **L'anticipation (Monte Carlo)** : l'IA ne voit pas vos cartes, alors elle imagine de nombreuses
   donnes compatibles avec tout ce qu'elle sait : les cartes déjà jouées, les couleurs qu'un joueur
   n'a plus, les passes au domino. Pour chaque carte possible, elle joue la fin de la manche dans
   chacune de ces donnes et compare avec son instinct. Elle ne change d'avis que si l'écart dépasse
   la part de chance de la simulation. Un coup qu'un joueur qui connaît le Barbu trouverait absurde,
   dans n'importe quel contrat (entamer une carte maîtresse, passer au-dessus de la carte qui gagne
   alors qu'elle pouvait passer dessous, garder une dame qu'elle pouvait jeter...), doit rapporter
   nettement plus, au moins 15 points, sinon il est écarté. Et une règle de la maison n'est jamais
   enfreinte : quand on n'a plus la couleur, une carte à points part (un cœur aux Cœurs, une dame,
   le barbu), sauf vers un joueur qui vise le chelem (ou, pour une dame, vers un joueur qui en a
   déjà deux, quand une autre carte peut partir).

Son objectif n'est pas seulement « peu de points pour moi », mais *mes points moins ceux des autres*,
avec plus de poids sur celui qui mène la partie. C'est ce qui la pousse à sacrifier quelques points
pour gêner le premier, ou à prendre un pli pour casser un grand chelem.

Le contrat se choisit de la même façon : chaque contrat encore disponible est joué contre de
nombreuses donnes au hasard (les mêmes pour tous les contrats, pour les comparer équitablement),
puis comparé à ce qu'obtiendrait une main moyenne.

`node scripts/ai_benchmark.js` le mesure : l'IA complète marque nettement moins de points que des
joueurs qui ne suivent que leur instinct, dans tous les contrats.

`node scripts/ai_audit.js` vérifie qu'elle joue *avec bon sens* : une centaine de situations de jeu (entames,
fournir, défausses, chelems, domino), chacune avec le coup qu'un joueur expérimenté jouerait ou ne
jouerait jamais, rejouées avec les cartes cachées distribuées autrement à chaque fois. Ajoutez
`--verbose` pour voir chaque situation. Quelques-unes sont marquées « debated » : des coups qui
peuvent surprendre mais que le calcul justifie (lâcher un As seul sur un pli bon marché plutôt
que sur un pli chargé plus tard).

## Fabriquer l'appli soi-même

```bat
git clone https://github.com/MortalHammer92/Barbu_cardgame.git
cd Barbu_cardgame
scripts\build_windows.bat
```

Le script crée un `.venv`, installe [pywebview](https://pywebview.flowheater.net/) et
[PyInstaller](https://pyinstaller.org/), lance les tests et fabrique l'installeur `dist\Barbu-Setup-Windows.exe`.
Sur macOS ou Linux : `pip install -r requirements-dev.txt` puis `python scripts/build.py`.
Pour essayer sans fabriquer : `python main.py` (après `pip install pywebview`),
ou ouvrez simplement `web/index.html` dans un navigateur.

Envoyer une étiquette `vX.Y.Z` sur GitHub fait fabriquer par GitHub Actions l'installeur Windows,
les deux images disque Mac, l'archive Linux et l'appli Android ([Capacitor](https://capacitorjs.com/)), publiés ensemble dans les Releases.

## Le projet

```
web/                 le jeu (HTML, CSS, JavaScript, sans framework ni compilation)
  js/cards.js        cartes, paquet, mélange
  js/rules.js        cartes autorisées, gagnant du pli, points de chaque contrat
  js/game.js         l'état de la partie, ses étapes et ses modes (simple JSON, facile à sauvegarder)
  js/ai.js           les adversaires
  js/seats.js        en ligne : la partie vue d'une place, les autres mains cachées
  js/net.js          en ligne : connexions directes entre navigateurs (PeerJS / WebRTC)
  js/lobby.js        en ligne : créer ou rejoindre une table avec un code
  js/app.js          le chef d'orchestre : tours, minuteur, écran d'accueil, sauvegarde
  js/online.js       en ligne : le côté de l'hôte et celui des invités
  js/dealing.js      mélange, coupe et donne avant chaque manche
  js/ui.js           dessin de la table : places, main, pli, domino, panneau
  js/dialogs.js      les fenêtres : marque, historique, règles, contrat, fin de manche
  js/hand-input.js   la main : clic, glisser-déposer, clavier
  js/new-game.js     prénoms et type de partie ; js/names.js les prénoms des adversaires
  js/settings.js     les paramètres ; js/photo.js l'éditeur de photo
  js/tutorial.js     leçons et explications du coach ; js/tutorial-screen.js leur fenêtre
  js/storage.js      sauvegarde (navigateur, ou fichier dans l'appli de bureau)
  js/i18n.js         les 5 langues ; js/sound.js les sons (Web Audio)
  js/decks.js        les 10 jeux illustrés (SVG + portraits dans img/faces/)
  sw.js              jeu hors connexion et installation sur téléphone (service worker)
  img/backs/         les 60 dos de cartes
main.py              la fenêtre de bureau (pywebview)
barbu/               côté bureau : sauvegarde, installation et désinstallation Windows, leurs textes
installer/           la fenêtre d'installation Windows et installer.sh pour Linux
tests/               règles, partie, IA, vues en ligne, traductions (node --test) ; côté bureau et
                     un vrai navigateur qui joue (pytest + Playwright), y compris une table en ligne
scripts/             fabrication, préparation Android, banc d'essai et audit de l'IA, logo
```

Tests : `node --test "tests/*.test.js"` et `python -m pytest -q`
(les tests dans le navigateur demandent `pip install playwright && python -m playwright install chromium`).
Linters : `npm run lint` (ESLint) et `ruff check .`, lancés à chaque envoi, avec les tests sous Windows, macOS et Linux.

## Questions fréquentes

**Le Barbu est-il gratuit ?**
Oui. Le jeu est gratuit et open source (licence MIT), sans pub, sans compte et sans achat intégré.

**Peut-on jouer au Barbu en ligne sans rien installer ?**
Oui : [jouez au Barbu dans le navigateur](https://mortalhammer92.github.io/Barbu_cardgame/). C'est le même jeu que la version de bureau.

**Combien de joueurs ?**
Le Barbu se joue à quatre. Jouez seul contre trois adversaires ordinateur, ou en ligne avec 1 à 3 amis :
l'IA prend les places libres.

**Comment jouer en ligne avec des amis ?**
*Jouer en ligne* → *Créer une table* : vous obtenez un code de 5 lettres (et un lien). Vos amis choisissent
*Rejoindre* et tapent le code. Quand tout le monde est là, lancez la partie. Ça marche entre téléphones,
ordinateurs et l'appli de bureau.

**Y a-t-il une version téléphone ?**
Oui : la version en ligne s'adapte au téléphone, tenu droit ou en largeur, et s'installe depuis le menu du navigateur
(*Ajouter à l'écran d'accueil*). Sur Android, vous pouvez aussi installer `Barbu-Android.apk` depuis les Releases.

**C'est quoi, le « barbu » ?**
C'est le surnom du roi de cœur, le seul roi dessiné avec une barbe. Dans le contrat *Pas de barbu*,
celui qui le ramasse prend 50 points.

**Quelles règles ?**
Une version familiale répandue : 6 contrats, 24 manches, sans contres. Les règles complètes sont dans l'appli
(bouton *Règles*) et [plus haut](#règles).

**Quelles langues ?**
Français, anglais, espagnol, allemand et italien, choisis automatiquement selon votre système.

## Licence

[MIT](LICENSE). Illustrations des dos de cartes créées pour ce projet.
