# Changelog

## 1.1.6

- Fixed: on a phone held upright, the end-of-hand counting showed only two players out of four;
  the four boxes now sit two by two, each player on their side. On a low screen (phone held
  sideways) the boxes are narrower and stay above the hand.
- Queens slam defence, after two slams let through in one game: the opponents keep their only
  card able to catch the last queen (the ace of spades when the queen of spades is missing),
  and no longer throw a third queen to a player who has two when another card can go.
  The audit has 102 situations; 1.1.5 failed both new ones 19 times out of 20, now never.
- A game journal for studying the computer players (desktop app only, off unless switched on
  on the computer): every hand as dealt, every card in order, the points, in a text file.
- A new test proves the opponents never look at the others' cards: in every contract, dealing
  the hidden cards differently does not change their choice.

## 1.1.5

An audit of the opponents on 100 table situations (`node scripts/ai_audit.js`): every contract,
leads, following suit, discards, slams and domino, each with the move an experienced player
would make. Mistakes found in 1.1.4: 19 out of 1000 games of the situations; now: none.

- The rule of the house: out of the suit, a penalty card always goes (a heart in "hearts", a
  queen in "queens", the barbu; the barbu or a queen in the general), whatever the look-ahead
  thinks. Only exception: it never goes to a player going for a slam.

- No more king or ace on a small card when a smaller one would leave the trick to the next
  players (the king of clubs on the 4, in "no tricks" as in the general).
- Never wins a trick with its own penalty card when it can keep it (the barbu over a small
  heart while holding the ace of hearts).
- Against a slam, never throws a penalty card to the player going for it.
- When the look-ahead finds several moves equal, the experienced player's habit wins (throw
  the heart, keep the small exit card) instead of a random pick among them.

## 1.1.4

The opponents play like experienced players, in every contract:

- They give their queen or their high hearts away under a higher card, take the tricks that cost
  nothing with their high cards, lead from short suits to throw their bad cards later, and never
  lead a king or an ace that would catch a queen or the barbu.
- A move that a player who knows the Barbu would call nonsense (leading a sure winner, going over
  the winning card while it could slip under, keeping a queen it could throw away, opening the
  domino only for the others...) is only played when it is clearly worth it.
- Their way of playing adapts to the game: far behind near the end, they take risks (voids to
  throw bad cards, high cards dumped sooner, less predictable moves); in the lead, they play
  safe and steady.
- Their discards depend on the hand: emptying a short suit is only worth it when they still hold
  a bad card to throw later.
- Slams: they only worry once a player has taken three queens (or most of the tricks or hearts),
  never slip a penalty card under that player's card, and sacrifice themselves (taking the last
  queen rather than let a player get all four) as the last chance — a player still to play may
  do it instead — or earlier when the player going for it is their rival for the win.

## 1.1.3

- The opponents' cards face them: upside down opposite, a quarter turn on the sides.
- Fixed: leaving the table during the dealing scene left the deck, the cards or the sorting
  panel on screen at the next game; the deck no longer spins the long way round between players.
- Fixed: the cards looked stretched and blurred while being shuffled; the shuffle now moves them flat.
- The AI no longer makes moves that look senseless when tricks cost points (leading a king, or
  going over the winning card while it could slip under), unless it is clearly worth it.
- The AI chooses its contract more steadily: every contract is tried on the same 160 imagined deals.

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
