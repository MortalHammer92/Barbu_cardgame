<p align="center">
  <img src="assets/logo.png" width="128" alt="Barbu logo">
</p>

<h1 align="center">Barbu — the French card game, free against a smart AI</h1>

<p align="center">
  <b>Play Barbu (Le Barbu, Tafferan) online or on your computer: the four-player trick-taking game where the fewest points win.</b><br>
  Windows · macOS · Linux · Android · plays in the browser too · online with friends — Français · English · Español · Deutsch · Italiano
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
  <a href="#playing-online">Play with friends</a> ·
  <a href="#rules">Rules</a> ·
  <a href="#play-online-with-friends">Play online with friends</a> ·
  <a href="#how-the-ai-thinks">The AI</a> ·
  <a href="README.fr.md">Lire en français</a>
</p>

<p align="center">
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Setup-Windows.exe"><img src="https://img.shields.io/badge/Download-Windows-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Download for Windows"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-AppleSilicon.dmg"><img src="https://img.shields.io/badge/Download-macOS%20(Apple%20Silicon)-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS Apple Silicon"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-macOS-Intel.dmg"><img src="https://img.shields.io/badge/Download-macOS%20(Intel)-555555?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS Intel"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Linux.tar.gz"><img src="https://img.shields.io/badge/Download-Linux-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Download for Linux"></a>
  <a href="https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Android.apk"><img src="https://img.shields.io/badge/Download-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Download for Android"></a>
</p>

<p align="center"><img src="docs/screenshot-en.png" width="860" alt="Barbu card game screenshot: a hand of the General contract against three AI players, with the score sheet and the coach suggesting a card"></p>

**Barbu** (also called *Le Barbu* or *Tafferan*) is a classic French **trick-taking card game for four players**,
a cousin of Hearts, King and Rosbiratschka. Each hand has its own contract — no tricks, no hearts,
no queens, no king of hearts (the *barbu*, the bearded king), everything at once, or a domino —
and every player must announce each contract once.

This free, open-source app lets you **play Barbu against three computer players that actually think**,
or **online with family and friends** (each on their own device, with a table code):
in your browser with nothing to install, as a desktop game for **Windows, macOS and Linux**, or on **Android**.
No ads, no account.

## Features

- **The full game**: 24 hands, 6 contracts per player, scores counted at the end of each hand
  when the tricks are turned over. A hand stops as soon as its contract is settled
  (the barbu has fallen, all the queens or all the hearts are taken).
- **Or only the contracts you like**: only dominoes, only tricks, any mix, for 1 to 4 rounds.
- **Online with friends**: create a table, give its code (or the link), up to 3 friends join from their
  own phone or computer; the AI takes the empty seats. The devices connect directly to each other
  (WebRTC): no game server, and each device only ever receives its own cards.
- **On your phone**: a layout for phones held upright or sideways; install the online version from the
  browser ("Add to Home screen", it then also plays offline) or the Android app.
- **A smart AI**: the three opponents simulate thousands of possible deals before each card
  (see [below](#how-the-ai-thinks)). They slip under, dump their dangerous cards,
  break grand slams and choose the contract that suits their hand.
- **Arrange your cards your way**: 1 min 30 at the start of each hand (adjustable) to drag
  your cards into any order, a quick-sort button (♦ ♣ ♥ ♠ by default), and you can keep
  rearranging during the hand. Drop a card on the table to play it.
- **Feels like a real table**: before each hand, the player who leads first shuffles (riffle, overhand, riffle),
  the next one cuts and the third deals one card at a time onto a pile in front of each player, who then picks
  it up (you click when it is your turn); the cards glide onto the cloth and are swept to the winner's pile; the tricks are turned over and counted at the end of each hand; sound effects (made in code, no audio files) can be switched off.
- **147 opponent names**, three drawn at random each game (🎲 to draw another), or type the names you want:
  play against "Grandma" and "Uncle Tom". The AI mixes close choices so its plan is not obvious.
- **Rules page** in the app, plus a **tutorial** with small exercises, and a **coach** that shows the best card and explains why.
- **Live ranking** and a **score sheet**: a chart of the totals over the game, a grid of the contracts
  each player has already announced (like the paper sheet), and every hand played.
- **Game history**: every finished game is kept, with its full score sheet, your wins and your average.
- **Make it yours**: 15 table cloths, 60 card backs, 13 card faces — 3 drawn ones and 10 illustrated decks with painted portraits (Renaissance, Art deco, Neon, Woodblock print…), each with its matching table —
  and **your own photo** on the back of the cards (the white border is kept).
- **5 languages**, detected automatically: French, English, Spanish, German, Italian.
- **Saved automatically**: close the app in the middle of a hand, it resumes where you left it.
- **Keyboard and screen readers**: ← → to choose a card, Enter to play it, Escape closes any window.
- **Easy to read**: display size 100 to 150 % for bigger cards and texts, and a layout that adapts
  to any window, from a phone to a large screen.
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
| **Android** 6+ | [`Barbu-Android.apk`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Android.apk) | Open it on the phone and allow the install (the app does not come from the Play Store). |
| **Linux** (x86_64) | [`Barbu-Linux.tar.gz`](https://github.com/MortalHammer92/Barbu_cardgame/releases/latest/download/Barbu-Linux.tar.gz) | Extract, then run `./Barbu/installer.sh` (no sudo). Barbu appears in your applications menu and on the Desktop. |

**First launch warnings.** The game is free and not signed with a paid certificate, so the system warns you the first time:

- **Windows** — *"Windows protected your PC"*: click **More info** → **Run anyway**.
- **macOS** — *"Barbu cannot be opened"*: open **System Settings** → **Privacy & Security**, scroll down and click **Open Anyway** (only once).

**Uninstall** — Windows: *Settings → Apps → Barbu → Uninstall* (you choose whether to keep your saved game and settings).
macOS: drag the app to the Bin. Linux: `~/.local/share/Barbu-app/installer.sh --uninstall`.

## Playing online

**How to play**

1. One player opens **Play online → Create a table** and chooses the kind of game. A 5-letter code appears
   (for example `K7MPX`), with a link to send.
2. The others open **Play online → Join** and type the code, or simply open the link.
3. Everybody appears at the table; empty seats will be played by the AI. The host clicks **Start the game**.

It works between the online version, the desktop app and the Android app, on phones and computers alike.
Each player sees the table from their own seat, with their name at the bottom.

**How it works**

There is no game server: GitHub Pages only serves files. The browsers talk to each other directly.

```
  Guest 1 ─┐
  Guest 2 ─┼──── direct WebRTC link ────►  Host's browser
  Guest 3 ─┘                               the real game, the rules, the AI

  PeerJS (a free service) only helps the guests find the host from the table code.
```

- **The host's browser runs the real game**, with the same rules and the same AI as a solo game
  ([`online.js`](web/js/online.js)). The computer players are played there too.
- After every move, the host sends each guest **the game seen from their seat**
  ([`seats.js`](web/js/seats.js)): the other players' cards are replaced by hidden cards, so only
  their number is known. A player's cards never leave the host, so nobody can cheat by looking into the page.
- **A guest's click is a request**: "play the 7♥". The host checks that it is that player's turn and that
  the card is allowed, plays it, and everybody's screen shows the same animation.
- **Connections** ([`net.js`](web/js/net.js)): WebRTC data channels, set up by [PeerJS](https://peerjs.com/).
  The table code is the host's name on PeerJS; once the browsers are connected, PeerJS is no longer used.
- **If a guest leaves**, the AI takes their seat and the game goes on. If the host leaves, the table closes.
- **Limits**: the host must keep the game open until the end; a very locked-down network
  (some company networks) can block direct connections.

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

## Play online with friends

Barbu can be played by 2, 3 or 4 people, each on their own device: computers and phones mix freely,
in the browser, the desktop app (Windows, macOS, Linux) or the Android app. The AI takes the empty seats.

1. One player chooses **Play online → Create a table** and picks the kind of game (full game, or one contract only).
2. They get a **5-letter code** (for example `K7MXQ`) and a link to send.
3. The others choose **Play online → Join** and type the code, or simply open the link.
4. The host can put **computer players** on free seats (*Add an AI*), or free them again for a friend.
5. When everybody is at the table, the host starts the game: seats still free are played by the AI.
   Each player sees themself at the bottom of the table.

If a player leaves, the AI takes their seat and the game goes on. An internet connection is needed for online games only.

**How it works.** GitHub Pages only serves files, so there is no game server. The browsers talk to each other
directly ([WebRTC](https://webrtc.org/)); the free [PeerJS](https://peerjs.com/) service only introduces them
with the table code. The host's device keeps the real game and runs the computer players; after every move it
sends each player the game seen from their seat ([`seats.js`](web/js/seats.js)), with the other hands hidden.
A guest's clicks are sent to the host, who checks them before playing them. No card a player should not see ever
reaches their device, so the game cannot be cheated by looking into the page.

## How the AI thinks

The computer players work in two layers ([`web/js/ai.js`](web/js/ai.js)):

1. **Instinct** — quick rules of thumb, like an experienced player: play your highest card that
   stays under the winning one (the 8 under the 10, keeping the 2 for later), give your queen
   away under a higher card, take a trick that costs nothing with a high card to get rid of it,
   dump the most dangerous card when you cannot follow, lead low cards from short suits, never
   lead a king that would catch a queen, open the domino towards your own cards.
   It also **watches for slams**: when one player has taken every queen, heart or trick so far,
   that player keeps going for it and the others try to stop them — take a share themselves,
   or throw their penalty cards on someone else's trick rather than the runner's. They even
   sacrifice themselves: taking the last queen costs 20 points, but saves the others from -80.
   Like a real player, they do it as the last chance, not on the first queens, and leave it to
   a player who still has to play the trick.
   Their **way of playing adapts to the game**: far behind near the end, they take risks (going
   for voids to throw bad cards, dumping high cards sooner, less predictable moves); in the lead,
   they play safe. They sacrifice early when the player going for a slam is their rival for the
   win. A void is only sought when there is still a bad card to throw.
2. **Look-ahead (Monte Carlo)** — the AI cannot see your cards, so it imagines many deals that
   match everything it knows: the cards already played, the suits a player has run out of,
   the domino passes. For each card it could play, it plays the rest of the hand out in every
   imagined deal and compares the results with its instinct. It only changes its mind when the
   difference is bigger than the luck of the simulation. A move that a player who knows the Barbu
   would call nonsense, in any contract (leading a sure winner, going over the winning card when
   it could slip under, keeping a queen it could throw away...), must win clearly more — at least
   15 points — or it is left aside. And one house rule is never broken: out of the suit, a
   penalty card goes (a heart in "hearts", a queen, the barbu), except to a player going for a
   slam (or, for a queen, to a player who already has two, when another card can go).

The result it aims for is not just "few points for me": it is *my points minus the others'*,
with more weight on whoever leads the game. That is what makes it sacrifice a few points to hurt
the leader, or take one trick to break a grand slam.

The contract is chosen the same way: each contract still available is played out against many
random deals of the other cards (the same deals for every contract, so they are compared fairly)
and compared with what an average hand would get.

`node scripts/ai_benchmark.js` measures it: the full AI scores clearly below players using
the instinct alone in every contract.

`node scripts/ai_audit.js` checks that it plays *sensibly*: about a hundred table situations (leads,
following suit, discards, slams, domino), each with the move an experienced player would make
or never make, played with the hidden cards dealt differently each time. Add `--verbose` to see
every situation. A few are marked as debated: moves a player might find odd, which the
look-ahead justifies (dumping a lone ace on a cheap trick rather than on a full one later).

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

Pushing a tag `vX.Y.Z` makes GitHub Actions build the Windows installer, the two Mac disk images,
the Linux archive and the Android app ([Capacitor](https://capacitorjs.com/)), and publish them together on the Releases page.

## Project

```
web/                 the game (HTML, CSS, JavaScript — no framework, no build step)
  js/cards.js        cards, deck, shuffling
  js/rules.js        legal cards, trick winner, scores of every contract
  js/game.js         the game state, its phases and game modes (save-friendly: plain JSON)
  js/ai.js           the computer players
  js/seats.js        online: the game seen from one seat, other hands hidden
  js/net.js          online: browser-to-browser connections (PeerJS / WebRTC)
  js/lobby.js        online: create or join a table with a code
  js/app.js          the conductor: turns, timers, home screen, saving
  js/online.js       online: the host's and the guests' side of a table
  js/dealing.js      shuffle, cut and deal before each hand
  js/ui.js           drawing the table: seats, hand, trick, domino, panel
  js/dialogs.js      windows: score sheet, history, rules, contract, end of hand
  js/hand-input.js   the hand: click, drag and drop, keyboard
  js/new-game.js     names and kind of game; js/names.js the opponents' names
  js/settings.js     settings window; js/photo.js the photo editor
  js/tutorial.js     lessons and the coach's explanations; js/tutorial-screen.js their window
  js/storage.js      saving (browser storage, or a file in the desktop app)
  js/i18n.js         the 5 languages; js/sound.js sound effects (Web Audio)
  js/decks.js        the 10 illustrated decks (SVG + portraits in img/faces/)
  sw.js              offline play and install on phones (service worker)
  img/backs/         the 60 card backs
main.py              the desktop window (pywebview)
barbu/               desktop side: save file, Windows install and uninstall, their texts
installer/           the Windows installer window and the Linux installer.sh
tests/               rules, game, AI, online views, translations (node --test); desktop side and
                     a real browser playing (pytest + Playwright), including an online table
scripts/             build, Android setup, AI benchmark and audit, logo
```

Tests: `node --test "tests/*.test.js"` and `python -m pytest -q`
(the browser tests need `pip install playwright && python -m playwright install chromium`).
Linters: `npm run lint` (ESLint) and `ruff check .` — both run on every push, with the tests on Windows, macOS and Linux.

## FAQ

**Is Barbu free?**
Yes. The game is free and open source (MIT licence), with no ads, no account and no in-app purchases.

**Can I play Barbu online without installing anything?**
Yes: [play Barbu in your browser](https://mortalhammer92.github.io/Barbu_cardgame/). It is the same game as the desktop version.

**How many players?**
Barbu is a four-player game. Play alone against three computer players, or online with 1 to 3 friends:
the AI fills the empty seats.

**How do I play online with friends?**
*Play online* → *Create a table*: you get a 5-letter code (and a link). Your friends choose *Join* and type it.
When everybody is there, start the game. It works between phones, computers and the desktop app.

**Is there a phone version?**
Yes: the online version adapts to phones, held upright or sideways, and can be installed from the browser menu
(*Add to Home screen*). Android users can also install `Barbu-Android.apk` from the Releases page.

**What is the "barbu"?**
*Barbu* means "bearded" in French: it is the nickname of the king of hearts, the only king drawn with a beard.
In the *No Barbu* contract, whoever takes it scores 50 points.

**Which rules does this version use?**
A popular home version: 6 contracts, 24 hands, no doubling. The full rules are in the app (*Rules* button) and [above](#rules).

**Which languages?**
French, English, Spanish, German and Italian, chosen automatically from your system.

## License

[MIT](LICENSE). Card back illustrations made for this project.
