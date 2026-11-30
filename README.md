<p align="center">
  <img src="assets/logo.png" width="128" alt="Barbu logo">
</p>

<h1 align="center">Barbu — the French card game, free against a smart AI</h1>

<p align="center">
  <b>Play Barbu (Le Barbu, Tafferan) online or on your computer: the four-player trick-taking game where the fewest points win.</b><br>
  Windows · macOS · Linux · plays in the browser too — Français · English · Español · Deutsch · Italiano
</p>

<p align="center">
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/actions/workflows/tests.yml"><img src="https://github.com/MortalHammer92/Barbu_cardgame/actions/workflows/tests.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest"><img src="https://img.shields.io/github/v/release/MortalHammer92/Barbu_cardgame" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/MortalHammer92/Barbu_cardgame" alt="License"></a>
</p>

<p align="center">
  <a href="https://mortalhammer92.github.io/Barbu_cardgame/"><img src="https://img.shields.io/badge/%E2%96%B6%20Play%20Barbu%20online-free%2C%20in%20your%20browser-1f7a4a?style=for-the-badge" alt="Play Barbu online for free in your browser"></a>
</p>

<p align="center">
  <a href="https://mortalhammer92.github.io/Barbu_cardgame/"><b>Play online</b></a> ·
  <a href="../../releases/latest">Download</a> ·
  <a href="#rules">Rules</a> ·
  <a href="#how-the-ai-thinks">The AI</a> ·
  <a href="README.fr.md">Lire en français</a>
</p>

<p align="center">
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Setup-Windows.exe"><img src="https://img.shields.io/badge/Download-Windows-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Download for Windows"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-AppleSilicon.dmg"><img src="https://img.shields.io/badge/Download-macOS%20(Apple%20Silicon)-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS Apple Silicon"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-Intel.dmg"><img src="https://img.shields.io/badge/Download-macOS%20(Intel)-555555?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS Intel"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Linux.tar.gz"><img src="https://img.shields.io/badge/Download-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Download for Linux"></a>
</p>

<p align="center"><img src="docs/screenshot-en.png" width="860" alt="Barbu card game screenshot: a hand of the General contract against three AI players, with the score sheet and the coach suggesting a card"></p>

**Barbu** (also called *Le Barbu* or *Tafferan*) is a classic French **trick-taking card game for four players**,
a cousin of Hearts, King and Rosbiratschka. Each hand has its own contract — no tricks, no hearts,
no queens, no king of hearts (the *barbu*, the bearded king), everything at once, or a domino —
and every player must announce each contract once.

This free, open-source app lets you **play Barbu alone against three computer players that actually think**:
in your browser with nothing to install, or as a desktop game for **Windows, macOS and Linux**.
No ads, no account, no internet needed.

## Features

- **The full game**: 24 hands, 6 contracts per player, scores counted at the end of each hand
  when the tricks are turned over. A hand stops as soon as its contract is settled
  (the barbu has fallen, all the queens or all the hearts are taken).
- **A smart AI**: the three opponents simulate thousands of possible deals before each card
  (see [below](#how-the-ai-thinks)). They slip under, dump their dangerous cards,
  break grand slams and choose the contract that suits their hand.
- **Arrange your cards your way**: 1 min 30 at the start of each hand (adjustable) to drag
  your cards into any order, a quick-sort button (♦ ♣ ♥ ♠ by default), and you can keep
  rearranging during the hand. Drop a card on the table to play it.
- **Feels like a real table**: the cards are dealt, glide onto the cloth and are swept to the winner's pile; the tricks are turned over and counted at the end of each hand; sound effects (made in code, no audio files) can be switched off.
- **40 different opponents**, three drawn at random each game, who mix close choices so their plan is not obvious.
- **Rules page** in the app, plus a **tutorial** with small exercises, and a **coach** that shows the best card and explains why.
- **Live ranking** and a **score sheet**: a chart of the totals over the game, the contracts
  each player has already announced, and every hand played.
- **Make it yours**: 15 table cloths, 60 card backs, 13 card faces — 3 drawn ones and 10 illustrated decks with painted portraits (Renaissance, Art deco, Neon, Woodblock print…), each with its matching table —
  and **your own photo** on the back of the cards (the white border is kept).
- **5 languages**, detected automatically: French, English, Spanish, German, Italian.
- **Saved automatically**: close the app in the middle of a hand, it resumes where you left it.
- **No ads, no account, no internet needed.**

## Card designs

13 card faces to choose from: 3 clean drawn styles and 10 illustrated decks with painted court cards,
each one paired with its own table cloth.

<p align="center"><img src="docs/card-faces-en.jpg" width="860" alt="The 13 card face styles of Barbu: classic, four colours, large index and 10 illustrated decks such as Renaissance, Art deco, Neon and Woodblock print"></p>

And 60 card backs, from vintage engravings to modern minimal patterns — or your own photo.

<p align="center"><img src="docs/card-backs.jpg" width="860" alt="The 60 card backs available in Barbu"></p>

## Install

**Click the file for your computer** — it downloads directly, everything is included. All versions: [latest release](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest).
Prefer not to install anything? [Play online](https://mortalhammer92.github.io/Barbu_cardgame/) — the same game in your browser.

| System | File | How to install |
|---|---|---|
| **Windows** 10/11 (64-bit) | [`Barbu-Setup-Windows.exe`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Setup-Windows.exe) | Double-click → **Install**. A *Barbu* icon appears on the Desktop and in the Start menu. No admin rights needed. |
| **macOS** (Apple Silicon) | [`Barbu-macOS-AppleSilicon.dmg`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-AppleSilicon.dmg) | Open it, drag **Barbu** into *Applications*. |
| **macOS** (Intel) | [`Barbu-macOS-Intel.dmg`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-Intel.dmg) | Same as above. |
| **Linux** (x86_64) | [`Barbu-Linux.tar.gz`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Linux.tar.gz) | Extract, then run `./Barbu/installer.sh` (no sudo). Barbu appears in your applications menu and on the Desktop. |

**First launch warnings.** The game is free and not signed with a paid certificate, so the system warns you the first time:

- **Windows** — *"Windows protected your PC"*: click **More info** → **Run anyway**.
- **macOS** — *"Barbu cannot be opened"*: open **System Settings** → **Privacy & Security**, scroll down and click **Open Anyway** (only once).

**Uninstall** — Windows: *Settings → Apps → Barbu → Uninstall* (you choose whether to keep your saved game and settings).
macOS: drag the app to the Bin. Linux: `~/.local/share/Barbu-app/installer.sh --uninstall`.

## Rules

Four players, 52 cards, 13 each, play goes clockwise. **Points are bad: the fewest points wins.**

- At the start of each hand, the **announcer** looks at their cards and chooses a contract
  they have not played yet. 4 players × 6 contracts = **24 hands**.
- The player on the announcer's left leads; the announcer plays last.
- **Follow suit** if you can, otherwise play any card. **No trumps**: the highest card of the
  suit led wins the trick, and the winner leads the next one.
- In *No Barbu*, *General* and *No hearts*, the **first trick may never be led with a heart** (unless you hold only hearts).

| Contract | Points | Taking everything |
|---|---|---|
| No tricks | 10 per trick | all 13 tricks: **−130** |
| No hearts | 5 per heart | all 13 hearts: **−65** |
| No queens | 20 per queen | all 4 queens: **−80** |
| No Barbu | 50 for the king of hearts | — |
| General | all of the above, each part counted on its own | grand slam: **−225** |
| Domino | 1st **−100**, 2nd **−50**, 3rd **0**, 4th **+50** | — |

**Domino**: no tricks. The announcer chooses a starting rank ("domino from 7"). Each suit opens
with that rank, then grows one card at a time upwards and downwards. Placing an ace lets you
play again. A player who cannot place a card passes (with the *Pass* button, never automatically).

## How the AI thinks

The computer players work in two layers ([`web/js/ai.js`](web/js/ai.js)):

1. **Instinct** — quick rules of thumb, like a good club player: play your highest card that
   stays under the winning one (the 8 under the 10, keeping the 2 for later), dump the most
   dangerous card when you cannot follow, lead low cards, open the domino towards your own cards.
2. **Look-ahead (Monte Carlo)** — the AI cannot see your cards, so it imagines many deals that
   match everything it knows: the cards already played, the suits a player has run out of,
   the domino passes. For each card it could play, it plays the rest of the hand out in every
   imagined deal and compares the results with its instinct. It only changes its mind when the
   difference is bigger than the luck of the simulation.

The result it aims for is not just "few points for me": it is *my points minus the others'*,
with more weight on whoever leads the game. That is what makes it sacrifice a few points to hurt
the leader, or take one trick to break a grand slam.

The contract is chosen the same way: each contract still available is played out against many
random deals of the other cards and compared with what an average hand would get.

`node scripts/ai_benchmark.js` measures it: the full AI scores clearly below players using
the instinct alone in every contract.

## Build it yourself

```bat
git clone https://github.com/MortalHammer92/Barbu_cardgame.git
cd Barbu_cardgame
scripts\build_windows.bat
```

It creates a `.venv`, installs [pywebview](https://pywebview.flowheater.net/) and
[PyInstaller](https://pyinstaller.org/), runs the tests and builds the installer `dist\Barbu-Setup-Windows.exe`.
On macOS or Linux: `pip install -r requirements-dev.txt` then `python scripts/build.py`.
To try the game without building: `python main.py` (after `pip install pywebview`),
or simply open `web/index.html` in a browser.

Pushing a tag `vX.Y.Z` makes GitHub Actions build the Windows installer, the two Mac disk images and
the Linux archive, and publish them together on the Releases page.

## Project

```
web/                 the game (HTML, CSS, JavaScript — no framework, no build step)
  js/cards.js        cards, deck, shuffling
  js/rules.js        legal cards, trick winner, scores of every contract
  js/game.js         the game state and its phases (save-friendly: plain JSON)
  js/ai.js           the computer players
  js/tutorial.js     lessons, exercises and the coach's explanations
  js/i18n.js         the 5 languages
  js/sound.js       sound effects (Web Audio)
  js/decks.js       the 10 illustrated decks (SVG + portraits in img/faces/)
  js/ui.js           drawing the table, the dialogs and the score sheet
  js/app.js          the conductor: turns, timers, drag and drop, settings, saving
  img/backs/         the 60 card backs
main.py              the desktop window (pywebview)
barbu/               desktop side: save file, Windows install and uninstall, their texts
installer/           the Windows installer window and the Linux installer.sh
tests/               rules, game, AI and translations (node --test), save file (pytest)
scripts/             build, AI benchmark, logo
```

Tests: `node --test "tests/*.test.js"` and `python -m pytest -q`.

## FAQ

**Is Barbu free?**
Yes. The game is free and open source (MIT licence), with no ads, no account and no in-app purchases.

**Can I play Barbu online without installing anything?**
Yes: [play Barbu in your browser](https://mortalhammer92.github.io/Barbu_cardgame/). It is the same game as the desktop version.

**How many players?**
Barbu is a four-player game. Here you play against three computer players, each with its own name and a smart AI.

**What is the "barbu"?**
*Barbu* means "bearded" in French: it is the nickname of the king of hearts, the only king drawn with a beard.
In the *No Barbu* contract, whoever takes it scores 50 points.

**Which rules does this version use?**
A popular home version: 6 contracts, 24 hands, no doubling. The full rules are in the app (*Rules* button) and [above](#rules).

**Which languages?**
French, English, Spanish, German and Italian, chosen automatically from your system.

## License

[MIT](LICENSE). Card back illustrations made for this project.
