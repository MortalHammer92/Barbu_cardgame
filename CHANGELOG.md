# Changelog

## 1.1.3

- The opponents' cards face them: upside down opposite, a quarter turn on the sides.
- Fixed: leaving the table during the dealing scene left the deck, the cards or the sorting
  panel on screen at the next game; the deck no longer spins the long way round between players.
- Fixed: the cards looked stretched and blurred while being shuffled; the shuffle now moves them flat.

## 1.1.2

- A more realistic dealing scene, seen from above like a real table:
  - the deck turns towards the player who holds it;
  - shuffle: a riffle (two halves bent apart, the cards falling alternately from each), an overhand
    shuffle (small packets slid into the other hand), then a riffle again;
  - cut: the top part is put down beside, the bottom part goes on it;
  - deal: one card at a time, face down, onto a pile in front of each player, from the dealer's left,
    while the deck gets thinner; then everybody picks up their cards.
- Code: a maximum line length checked by ESLint.

## 1.1.1

- Phones held upright: a portrait layout (and the domino stands upright, every card visible);
  the Android app turns with the phone.
- Every window you may close has a cross in its corner.
- Windows fit small screens (buttons one under the other, equal margins).

## 1.1.0

**Play together**
- Online games: create a table and share its 5-letter code (or link); up to 3 friends join from
  their phone or computer, the AI takes the empty seats. Browsers connect directly (WebRTC, PeerJS);
  each one only ever receives its own cards. The host can add computer players to the table.
- Android: a layout for phones held sideways, an installable web app that also plays offline,
  and an APK built with the other versions.

**New in the game**
- New game window: your name (asked the first time), the opponents' names drawn from 147 or typed.
- Games with only some contracts (only dominoes, only tricks…), for 1 to 4 rounds.
- Game history, with the score sheet of every finished game.
- Before each hand: the first player shuffles, the next one cuts, the third deals.
- Contracts announced shown as a grid, like the paper score sheet.
- Display size from 100 to 150 %, a top bar that adapts to narrow windows, a new home screen.
- Keyboard play (← → Enter), Escape closes windows, cards named for screen readers.

**AI**
- Watches for slams: stops a player who is taking all the queens, hearts or tricks.

**Under the hood**
- Saved games from another version are refused instead of freezing the table.
- Fixed: an animation of a game just left could move the new game forward.
- The deal uses the system's secure random source; a test checks it stays fair.
- Code split into smaller modules; ESLint and Ruff; a real browser plays a hand (and an online
  table) in the tests, on every push.

## 1.0.0

First version: the family rules of Barbu against three AI players, tutorial, coach, rules page,
5 languages, 15 table cloths, 13 card faces, 60 card backs and your own photo, desktop apps for
Windows, macOS and Linux, and the online version on GitHub Pages.
