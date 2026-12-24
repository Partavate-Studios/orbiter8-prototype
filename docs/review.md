# Review log (from 2026-11-07)

For Koda, from sessions working through `docs/handoff.md` on their own. Sections 1–8 are the first
review (2026-11-07); later sections were added as work went on.

Answered, fixed and superseded items are marked where they were asked, with the date and where it
happened. What still waits on Koda is collected at the end, under "For Koda to decide".

The first review, from a session working through `docs/handoff.md` on its own. What was found, what was
changed and why, and every call made in your place. Screenshots are in `docs/review/`, taken with
the harness on a fresh local chain at 1440 × 900 and 390 × 844 (two pilots, Ada and Bob, through
the real UI: register, trade, holds, jump, scan, claim, name, session, armory, siege, black hole).

## 1. A first-time player's eyes

Played from the title screen as someone who knows nothing, once at desktop size and once at phone
size, in one long session each. Each finding names the principle behind it (Nielsen's heuristics
for the general ones, and the usual lessons from strategy and trading games for the rest), and
says whether it was fixed or left for you.

### Fixed (clearly bugs, or clearly within the game's own style)

- **F1. A two-letter call sign or ship name fails with "execution reverted (unknown custom error)".**
  The client accepted names of 1–24 characters; the contracts want 3–24 for call signs and ship
  names (`Pilots.MIN_NAME`). *Error prevention; plain-language errors.* Fixed: the forms and the
  rename dialog ask for at least 3 characters before sending. Planet, moon, station and star names
  stay 1–24, as the contracts allow. `docs/review/desktop-12-registration-unknown-custom-error.png`.
- **F2. Every contract revert reads "execution reverted (unknown custom error)".** ethers only
  decodes a custom error when the call goes through the contract's own `staticCall`; a sent move
  fails in the wallet's gas estimate, where the ABI isn't at hand. The tray showed that line for
  every refused move. *Help users recognize and recover from errors.* Fixed: `sdk/contracts.js`
  decodes the revert against the game's ABIs and gives it plain words ("That name is taken", "Not
  enough credits: 4,200 needed", "Your ship has to be at that port"…), with the raw error name as
  the fallback.
- **F3. Colonists aboard are invisible.** After recruiting 100 colonists the HUD said "4 Empty" and
  the ship's card listed no cargo at all; a new player would think the 1,000 credits were gone for
  nothing. *Visibility of system status.* Fixed: colonists show as a cargo line in the HUD and on
  the ship's card. `docs/review/desktop-09-colonists-aboard-invisible.png`.
- **F4. A star you discovered is labelled "Mine", with "Owner: The Federation" underneath.** The
  card's "Mine" came from the discoverer; the owner is a different rule (holding the planets). On
  the same card, both at once contradict each other. *Consistency.* Fixed: "Mine" on a star means
  you own it; the "Discovered by" line already says who found it.
  `docs/review/desktop-03-star-card-mine-federation.png`.
- **F5. The siege feed and the galaxy map show addresses ("0x3c44…") where the pilot has a call
  sign.** The siege menu and the cards show names. *Consistency; recognition over recall.* Fixed:
  the client keeps a call-sign cache for every address it meets (feed, discoverers, attackers), and
  the feed and the map use it. `docs/review/phone-09-siege-feed-address.png`.
- **F6. The siege of an unsettled planet says "The planet is holding" over two empty bars and "No
  weapons left".** A claimed, unbuilt planet has no hull (60 per tech level), so it's worn down by
  the first recorded round, but until then the menu reads as if it were resisting. *Match between
  the system and the real world.* Fixed: bars with nothing to show are left out, a planet that never
  had defenses says "No defenses", and a defenceless planet says it falls at the next recorded round.
  `docs/review/desktop-08-siege-menu-attacker.png`.
- **F7. Phone: the leaderboard's Ports and Credits columns overlap.** At 390 px "0" sits on top of
  "298,979¢". Fixed: the columns move left and the credits shrink on narrow menus.
  `docs/review/phone-06-leaderboard-overlap.png`.
- **F8. Phone: the empty loadout's line runs off both sides of the menu.** Fixed: it wraps to two
  lines. `docs/review/phone-05-loadout-overflow.png`.
- **F9. Phone: the title's "Story" button is cut off at the right edge.** The three secondary
  buttons don't wrap. Fixed: they wrap and stay centered. `docs/review/phone-01-title-story-cut.png`.
- **F10. Phone: the first-steps card covers the leaderboard and chat buttons.** On a portrait phone
  it sat over the HUD's bottom-left column. Fixed: on portrait phones it sits under the profile card,
  over the map, where nothing else is. `docs/review/phone-03-first-steps-over-hud.png`.
- **F11. The galaxy map tells touch players to "hover".** There is no hover on a phone; tapping a
  star draws its line, but nothing says so. Fixed: on a device without hover the hint says "Tap a
  star for its path; tap your star for every jump you can make".
  `docs/review/phone-08-galaxy-map.png`.
- **F12. The card crashes the HUD if its sprite is gone.** Selecting a key that isn't in the system
  (it happened to the harness; a stale selection could do it) throws in `card-scaling` every frame
  and the whole HUD disappears. Fixed: a missing sprite draws nothing.

### For Koda (taste, or his art)

*All answered by Koda on 2026-11-07: see "Koda's decisions" after section 6.*

- **F13. On arrival the ship's card and menu are open, so the first-steps card is hidden until the
  player closes the card.** A brand-new pilot lands on a card that says "Jump To Neighbor Star / Ship
  Loadout / Start Session / Rename Ship" with no hint of what to do first; the first-steps list only
  appears once they find the × on the card. *Onboarding: the first screen should set a goal.* Options:
  show the first steps beside the card for a new pilot; or don't select the ship on a pilot's very
  first arrival. Left for you: it's your opening screen. `docs/review/desktop-01-arrival-sol.png`,
  `docs/review/desktop-02-first-steps-after-closing-card.png`.
- **F14. The settings menu ends with "Back to title screen, licensing information, how to play, about
  developers."** It's a to-do note from Demo 3 that reads as a sentence to the player, and on a
  phone it overflows the menu. It's yours, so it stays; it could become a "Back to title" button.
  `docs/review/phone-07-settings-footer.png`.
- **F15. Credits are "298979¢" in the HUD and "298,979¢" everywhere else.** The HUD is your art;
  only the number format differs. A one-line change if you want it.
- **F16. The HUD cargo slots show at most two goods and "+N more".** With eight goods a trader soon
  carries four or five; the card shows the same two. Fine for now; a scrollable cargo list is a
  design call.
- **F17. The galaxy map's chosen-star card is a plain panel** (you've noted it). The hover lines,
  the range ring and the tooltip work well with a mouse; on touch, a tapped star keeps its line.
  A mockup in your card style is in `docs/mockups/` if you want to take it up (see section 3).
- **F18. "Discovered by: Ada [0x709…c8]"** on cards: the bracketed address fragment is Demo 3's
  convention. Kept. On the galaxy map the same person reads "you" or a name now (F5).
- **F19. The claim dialog promises "Then bring colonists and supplies to found a Citadel", but
  nothing in the Colony menu says where colonists come from.** The Build page lists what's missing
  in pink ("Needs 100 people"), which is good; the Tech Tree explains Earth. I added one line to the
  People page ("Recruit colonists at Earth's hiring hall") since it's wording, not art. Say if you'd
  rather not.
- **F20. Sol's planets' menus for a new pilot show only "Recruit Colonists / Visit Space Station /
  Visit Moon".** There's no "Attack" or "Claim" on them (right, D49), but nothing tells a new player
  that Sol's planets can't be claimed. The card's "Owner: The Federation" is the only clue. Fine, I
  think; noting it.
- **F21. The jump tips** ("Not all stars offer the same gravity assist. Just because you can jump from
  one star to another does not mean you will be able to jump back the same way.") describe Demo 3's
  one-way neighbor graph; on the hex grid every jump within range works both ways. The tip is yours;
  it's now untrue, so I'd drop it or reword it. Left for you (see section 2, L3).

## 2. Leftovers of the old game

Hunted with grep for `> 0` and truthiness on ids, the old three goods and field names, avatar
and Orbiter8 wording, and dead paths. Found and fixed (one commit, "Leftovers, consistency…"):

- **L1. The title's network panel listed "Game" and "Avatars": both were the Pilots address**, as
  Demo 3's two contracts. It lists the ten modules now, Galaxy to Planet NFTs, with "Add to
  wallet" still on Credits. The chain store's `galaxyAddress` and `avatarAddress` went with it.
- **L2. Minerva's profile panel read `gameState.systemCount`**, a field that no longer exists (it
  showed nothing), and said "total avatars". It reads the star count and says "pilots".
- **L3. Two star counts.** The title's "N star systems" counted the cells the client happened to
  have loaded (so it changed as you panned the map), while the network panel counted discovery
  events. One count now: discoveries plus Sol, read incrementally (section 6).
- **L4. Owner checks did arithmetic on addresses** (`parseInt(owner) === 0`, `owner > 0`), Demo
  3's habit from the old review. An owner is an address or none; they test for presence.
- **L5. Dead paths:** `GameState.createAvatar` and `launchShip` (the wizard registers through the
  onboarding store) and `buildStation` by name (Demo 3's one building; `Player.build` is the line).
- **L6. The credits token's wallet symbol was Demo 3's "OBTR8"**; the contract's is O8C.
- **L7. `sdk/chain/rpc.js` ended with a comment about the AvatarControls contract.** Gone.
- **L8. Two-letter names** (F1 above) were a leftover of the old contracts' looser rules.

Found and left (not bugs, or Koda's):
- **L9. The jump tips** (`jump-animation.svg.vue`): "Not all stars offer the same gravity assist. Just
  because you can jump from one star to another does not mean you will be able to jump back the
  same way" was true of Demo 3's one-way neighbor graph; on the hex grid every jump within range
  works both ways. And "you can rename new stars you visit first" is now "until the star has an
  owner, for 50,000 credits". Koda's text: listed for him (F21). *(Answered 2026-11-07: the tips
  were replaced.)*
- **L10. The HUD and the ship's card show at most two goods and "+N more"** (F16): Demo 3's
  three-goods layout carried over on purpose (B45). A design call. *(Answered 2026-11-07: every
  good on every screen; see F16.)*
- **L11. `tradeEvents` in the events shape** is filled but no screen reads it (Demo 3's HUD did).
  Harmless; left.
- **L12. The "avatar" name lives on in code** (`avatar`, `haveAvatar`, `avatarNames`, the avatar
  icon): internal names only, not player-facing. Renaming them would touch forty files for no
  visible gain; left.

## 3. Consistency across menus

Compared each new menu (Colony, Armory, Loadout, Siege, Feed, the galaxy map, the tech tree,
the black-hole entry) with Koda's (trade, shipyard, planets, ships, settings, leaderboard, the
cards and the in-game dialog). What matched already: the menu container and close button, the
`menu-button` for actions, the trade slider for amounts (`amount-dial`), the title in
`#ffffff88` at 1.5em, the purples. The mismatches, and what was done:

- **C1. The tech tree was a plain rounded panel** (`#12052af5`, 12px corners) over the game, unlike
  the in-game dialog, which draws the card's frame (striped purple edge, wide corners, a title
  pill). *Fixed:* it uses the dialog's frame. `docs/review/desktop-13-tech-tree-card-frame.png`.
- **C2. The galaxy map's chosen-star card was the same plain panel.** *Fixed:* the dialog's frame,
  with the star's name in the title pill. The map itself stays as it is (F17).
- **C3. Ordering parts from the Autofactory went through two number dialogs** ("Which part? 1
  Drone (500¢), 2 Repair bot…", then "How many"), unlike every other purchase in the game, which
  is a list and a dial. *Fixed:* an Order page in the Colony menu, in the armory's row style, with
  the part's credits and build time on the row, a dial, what each takes from storage, and the
  total or what's missing in pink. `docs/review/desktop-14-factory-order-list.png`.
- **C4. Part counts read "How many Railgun".** *Fixed:* plurals ("How many railguns").
- **C5. Rows and tabs in the new menus were 18–22 units tall** where Koda's slots are 60 and his
  buttons 32. *Fixed:* 24–30 (section 5).
- **C6. The siege menu's "Record the Rounds" had no explanation** of what recording is. *Fixed:* a
  line under the buttons.
- **C7. The tech tree said "Parts are fitted to planets and ships with battle, in the next
  milestone"** and "(with battle)" on the Armory: milestone notes shown to players. *Fixed.*
- **C8. Type sizes:** the new menus use 0.75–0.85em for body text where the trade menu uses
  0.7em and the cards 0.4–0.5em (scaled up); within a step of each other. Left.
- **C9. Pink** is used in the new menus only for what needs the player (missing requirements,
  damage, a siege, a failed order), never on a button. Checked; nothing to change.
- **C10. Wording:** "holds" everywhere on screen (B46), "credits" with the cent sign as in the HUD,
  "Minerva" for filings. The Colony menu says "people" for a planet's population and
  "colonists" for the ones aboard, which matches the contracts; left.

## 4. Player-facing wording

Shortened, keeping Minerva's register (direct, a little formal, second person, no jargon):

- **W1. The session dialog** (55 words → 38): "Approve once. For the next 4 hours your moves go
  through a key kept in this browser, with no popups. It carries a little gas money; what is left
  comes back when you end the session." The tray's "no wallet popups for a while" says "for 4 hours".
- **W2. The attack dialog** (47 → 36): "A siege is public, fought in rounds every 30 minutes while
  your ship stays here. Wear the planet down, then file a claim: it completes a day later unless
  the defenses come back."
- **W3. The claim dialog** stays (it's already short: 24 words). The star-naming dialog stays
  (one sentence and the fee).
- **W4. The siege menu** for an undefended planet (F6), and the Colony menu's People page (F19).
- **W5. Refused moves** (F2): each contract error in one short sentence.
- **W6. The galaxy map's hint** on touch (F11).

Left for Koda: the settings menu's footer (F14), the jump tips (F21), and the wizard's
"Greetings Pilot" text, which is Minerva's own and reads well.

## 5. Touch and phones

Checked at 390 × 844 with touch emulation (the harness's new `TOUCH=1`), Apple's 44 pt and
Material's 48 dp as the yardstick (in the HUD's units, about 30–34 at phone scale):

- **T1. The trade slider couldn't be dragged with a finger:** it listened to mouse events only.
  *Fixed:* pointer events, with the pointer captured so a drag that leaves the bar keeps going.
  `docs/review/phone-10-trade-slider-touch-drag.png`. The slider's arrows were 16 × 16; each has a
  30 × 30 tap area now. This touches Koda's trade menu, but only how it listens, not how it looks.
- **T2. The new menus' rows** (armory parts, storage goods, the order list, finished parts' Install
  and To ship, the feed) were 18–22 tall. *Fixed:* 24–30, with the gaps to match.
  `docs/review/phone-11-armory-rows.png`.
- **T3. The Colony and trade menus' page tabs** were 22 tall. *Fixed:* 28.
- **T4. Stars on the galaxy map** had a 12 px tap radius. *Fixed:* 18 px on touch screens. The hover
  tooltip is mouse-only now (it sat under the finger).
- **T5. Portrait layouts:** the bottom card, the HUD's corner buttons (53 px) and the menus'
  close chevron are fine. The leaderboard (F7), loadout (F8), title (F9) and first-steps card
  (F10) were fixed under section 1. The Colony menu's five pages fit at 390 wide; the Order page's
  rows show the part, credits and time, with the goods under the dial, so nothing overflows.
- **T6. The tech tree** scrolls inside its card on a phone (it did before too).
- **T7. Not checked:** a real phone's keyboard over the dialogs, and pinch-zoom on the galaxy map
  (it has wheel zoom only; the system map pinches). Listed for Koda. *(Pinch-zoom: answered and built
  2026-11-07. The phone keyboard is still unchecked.)*

## 6. Code review of `sdk/client.js` and `stores/player.js`

Read both end to end, then the contracts they call. Fixed (one commit, "Client: the session key
is saved before it's sent…"):

- **R1. The session key was saved only after its transaction was mined.** A reload (or a closed
  tab) between the wallet's approval and the receipt lost the key, and with it the gas money the
  contract had just sent it (0.2 of the network's coin). *Fixed:* the key is saved, marked pending,
  before the transaction is sent; forgotten (and the previous key restored) if the wallet declines
  or the chain refuses; and picked up by `resumeSession` once the chain shows it. A pending key
  older than 10 minutes with no session behind it is treated as dead.
- **R2. A dead key's gas money was never swept back.** When a session expired, was ended from
  another browser, or was replaced by a new one, the browser kept the key and the menu simply
  offered "Start Session" again: the old key's leftover gas was stranded. *Fixed:* `resumeSession`
  forgets a key whose session is over and sweeps its balance home; `startSession` sweeps the key
  it replaces; `endSession` sweeps even when the key itself can't end the session.
- **R3. A move signed by a key the chain no longer honours failed outright** ("BadSession"). *Fixed:*
  it's sent again from the wallet, the session is dropped and the key swept.
- **R4. `endSession` from the key failed when the session was already over on chain** (the key
  reverts with BadSession), leaving the key stored. *Fixed:* it falls back to the wallet.
- **R5. Reloads could overlap and drop a move's reload.** `refresh()` ran as often as the block
  watcher and the moves asked; `refreshSystem` ignored a request while a load was in flight, so a
  move that landed during the watcher's reload could come back to a stale screen until the next
  block or the 2-minute reload. *Fixed:* one reload at a time, with one more queued when a request
  arrives during one; a caller gets the reload that includes its change.
- **R6. Every reload read every registration since block 0** (`pilotList`), and the title's star
  count read every discovery since block 0: two log scans per block that changed the game, growing
  with the galaxy. *Fixed:* both are read incrementally from the last block seen.
- **R7. A claim with a name reported "Couldn't claim" if the name failed after the claim went
  through.** *Fixed:* the claim stands; a failed name is logged, and the card offers Rename.
- **R8. The unregistered branch of `loadPilot` left `deeds` and `session` from a previous pilot**
  (a wallet that switched accounts). *Fixed.*

Verified on the local chain through the real UI and the dev wallet: a session resumes after a
reload of the same browser; a move goes through the key; ending the session leaves the key with
only dust (21,000 gas' worth); a session ended from the wallet behind the page's back leaves the
page's next move going through the wallet, the key forgotten and swept; the same after a reload.

Found and left (for Koda, or for the testnet milestone):
- **R9. Public RPCs cap `eth_getLogs` ranges** (Infura 10,000 blocks, some nodes 2,000; dRPC and
  Alchemy vary). The client reads trades, broadcasts and registrations over the last 20,000
  blocks and the siege feed over 50,000 on every reload. On the local chain that's nothing; on a
  public network a provider may refuse the call, and the siege feed and docking would silently
  come back empty. Belongs with milestone 6 (the first testnet run will show it); the fix is to
  page the range or to keep a cursor, as R6 does for registrations. *(Answered and fixed 2026-11-07: see
  "Koda's decisions" below.)*
- **R10. Ships at a star are found by reading every pilot's record** (`shipsAt`, B49) on every
  reload, and the leaderboard reads every pilot's balance. Fine at demo scale; an index by star in
  the contracts, or an indexer, when pilots number in the hundreds.
- **R11. `dockedAt` draws a ship docked wherever its pilot last traded at this star,** even after
  the pilot left and came back (B50 says "while it stays at that star", but the client can't tell).
  Cosmetic. *(Fixed 2026-11-16, f3085dc: a trade docks a ship only if it came after the pilot's
  latest arrival, `sdk/src/game/docking.js` tradesSinceArrival.)*
- **R12. `declinedScans` is never cleared** after a declined wallet prompt, so a scan the pilot
  declined to record isn't offered again until the next reload of the page; it's still recorded
  with their next move. The comment says "until something changes"; it's "until the page reloads".
  Harmless; noted.
- **R13. `player.js` is thin and sound:** a mirror of the client's state with tracked actions. The
  one thing to watch is `besiegedCells`, which replays the whole feed on every sync; fine at the
  feed's size.

## Koda's decisions (2026-11-07), and what was done

Koda answered the list below in one sitting. Each answer, and the change it led to:

- **F13, the first arrival:** "Show first steps beside the open card." On landscape screens the
  first-steps card sits at the bottom right, clear of the open card and the HUD's buttons, whether
  or not something is selected; on a portrait phone it still shows only with nothing selected,
  where the card would cover it.
  - *Later the same day, Koda:* "I don't like this popup in the corner… bury it under an icon with a
    question mark and have it pop up in the middle of the screen… slide up like all of the other
    menus do." The corner card is gone. A "?" button in the HUD's left column, above the siege
    feed, opens a First Steps menu in the usual menu container: five steps ticked off in yellow as
    they're done, how many are left, and "How Planets Grow" (the tech tree). The button carries a
    badge with the steps left, like chat's count, until all five are done.
- **F14, the settings footer:** "Replace it with a Back to Title button." Done, a menu button.
- **F15, thousands separators:** "Yes, separators everywhere." The HUD, the trade menu's balance
  boxes and tabs, the port's prices and the shipyard's first-hold price.
- **F16 / L10, the cargo lists:** "Generally, we want to show every good on any screen. On the trade
  screen you have to flip tabs between buy/sell which I find cumbersome. Come up with your best
  layouts. This will be harder on the phone, so a tab might make sense there, but there's no excuse
  for it on a desktop display." Done:
  - the HUD's profile card lists every good aboard (and the colonists), two by two, and grows a row
    at a time; on a portrait phone it keeps to three rows (the sixth slot reads "+N more") so it
    stays above the card;
  - the ship's card lists every good (nine rows at most, closer past six);
  - the trade menu on a wide screen shows Buy and Sell side by side, every dial at once, with no
    tabs; the Port of Trade panel lists every good the port trades (one line each past four, with
    the card's arrows: ↓ sells, ↑ buys); the cargo tabs show every good traded here or aboard, in
    two columns past five. On a phone the Buy and Sell pages stay, with the page's goods.
- **F17, the galaxy map:** "Bring it in line now." Its buttons are the card's pill (the dialog's,
  shared from `App.vue`), its title the menus' dim 1.5em; the hex view, lines and stars are as they were.
- **F21 / L9, the jump tips:** "We may want one way jumps later, but for now we don't, so remove
  those tips. Feel free to add 3–6 new tips, and to use cheeky language like the one that says brb."
  The two went; six new ones: Minerva's books, black holes in pairs ("Probably. It has always been
  fine so far."), the thirty-second scan, nobody has lost an Orbiter 8, colonists a hundred to a hold
  ("They say it is cosy"), the weapon counters, and Sol's planets.
- **T7, pinch-zoom on the galaxy map:** "Yes." Two fingers zoom about the point between them, as
  on the system view; the wheel zooms about the cursor now too. The pointer is captured only once
  a drag or pinch is under way, so a tap still picks a star.
- **R9, the event reads:** "This seems like a bug and we should fix it. Chunk the reads." Done:
  `sdk/event-log.js` reads every event range in 2,000-block chunks (under every provider cap seen),
  and keeps a rolling window per feed (trades, broadcasts, registrations, the siege feed) so each
  reload reads only the blocks since the last. Networks can carry a `startBlock` (the deployment's)
  so the first read never walks the chain from genesis; set it for every public network with
  milestone 6. For the record: the contracts' view calls (regions, systems, ports) have no range
  limit; only event reads go through `eth_getLogs`.
- **T1, the trade slider's pointer events:** "Fine, keep it."

## 7. The wallet connect flow (Koda, 2026-11-07: "super awkward")

Read `sdk/chain/wallet.js`, the chain store, the onboarding store and the wizard against the
intended flow (connect once, register, then one approval for a session key). Tried four paths in
headless Chrome: the dev wallet; a plain injected wallet (the harness's) with `?wallet=browser`;
a wallet whose popup is never answered; and no wallet at all. Fixed:

- **W1. Nothing to do when the wallet's popup went unanswered.** A closed or hidden MetaMask
  popup (or a locked wallet) left "Waiting for MetaMask" on screen for good: the request never
  errors, and clicking Connect again only reopened the same screen. After 15 seconds the wizard
  now says the wallet hasn't answered and offers "Ask MetaMask again"; a request still open in the
  wallet comes back as "already has a request open: click its icon", as before.
- **W2. The real flow couldn't be tried locally:** under `npm run local` the dev wallet is always
  preferred, so the connect wizard is bypassed. `?wallet=browser` leaves the dev wallet out, so an
  extension pointed at the local chain (chain id 31337) goes through the real steps. Documented in
  `readme.md` and `CLAUDE.md`.
- **W3. A wallet that announces late** (an extension still loading) was reported as "No wallet was
  found… reload". Discovery now asks three times over about three seconds before giving up.
- **W4. The wallet's `disconnect` event reloaded the page.** MetaMask fires it when it loses its own
  connection to the chain, so a flaky RPC could reload the game in a loop, mid-move. It's logged
  now; the block watcher already reports lost contact and recovers. Account and network changes
  still reload (every store starts over on the new one). Listeners are set once per provider, not
  once per attempt.
- **W5. Adding a network didn't switch to it** in wallets that add without switching, leaving the
  player on the network step with no message. After adding, the switch is asked for again.
- **W6. The call-sign step said "Confirm the registration in your wallet"** for a moment, though
  that step never touches the wallet (the name is checked free and held until the ship is named).
  It says "Checking with Minerva that the call sign is free…".
- **W7. A wallet answering a declined request with an empty account list** (some do, instead of an
  error) now reads as "declined" rather than failing on an undefined account.

Left as is: the returning-player auto-connect (no popup when the wallet already trusts the site);
the funds step's six-second balance poll; the one-wallet / remembered-wallet shortcut on Begin.
Not tried here: a real MetaMask (none in headless Chrome); `?wallet=browser` is for that.

### Checked against a simulated wallet (2026-11-07, after the wallet pass)

The real connect flow was driven through `?wallet=browser` with the harness's injected wallet
patched to behave as a real one does: a fresh wallet that approves; one that declines (4001); one
whose popup never answers; one with a request already open (-32002); and one on Ethereum mainnet.
Each gave the right screen: connected and on to the call sign within a second; "You closed Test
Wallet's request, so nothing was connected" with Try again; after 15 s "hasn't answered" with
"Ask again", which connects once the wallet answers; "already has a request open"; and the
network step with the local chain offered. Two gaps found and fixed:

- **A retry's outcome could be overwritten by the first, hung attempt.** Attempts were told apart
  by the wallet object, which is the same for a retry; a first popup answered late would have set
  the error state (or cleared the retry's timer) over the retry. Each attempt has its own token now.
- **A wallet that switches network without saying so left the player on the network step** with
  no message, since the page reloads only on the wallet's `chainChanged`. After a switch the wallet
  agreed to, the chain is read back: if it changed, the page reloads itself; if the wallet stayed
  put, it says so and asks the player to switch in the wallet. Verified with a wallet that never
  emits the event.

Not exercised: a real MetaMask (none in headless Chrome). `?wallet=browser` is there for you to try.

## 8. The story page (Koda, 2026-11-07: "it kind of sucks")

*Retired 2026-11-19: the intro replaced the title's Story button, and the Story scene with its eight
panels is archived in `components/archive/` (section 13, N9), perhaps for Minerva's library later. The
calls below are kept as the record.*

Koda's brief: the Story page was too thin, its opening orbiting planets looked terrible (one gradient
for every planet), its Back button was confusing and the close "×" easy to miss. Tell the story in
summary, as before, with the game's own assets, inspired by how comics and graphic novels tell a
story; eight panels or so (four to twelve). Done, and seen at 1440 × 900 and 390 × 844
(`docs/review/story-*.png`):

- **Eight panels, one per page, each framed like a comic panel** with the narration in caption
  boxes on the frame's corners (lead on the top left, close on the bottom right, sentences arriving
  one at a time): Sol in 2140; the first colony on Mars; thriving across the system (Jupiter's
  moons, the ice of the asteroids); the Great Regrettion and the corporations (a crowded port, every
  trade code falling); Minerva (her owl, the ledger's entries stamped one after another); the
  Orbiters of the 2090s slinging planet to planet to the dashed edge of the system; the jump (a
  charging orbit around the sun, then the flash and the streak to a neighboring star); and the land
  rush (the galaxy map, routes in your yellow, claim flags going up, a pirate band in the dark),
  closing on "Liberta Galactica!". The words are `docs/backstory.md` shortened to captions; the
  story text itself didn't change.
- **The game's art throughout:** the sun is the star sprite; the planets are drawn by a new
  `story-planet` component with the planet sprite's disc, lighting and per-class surfaces (the
  surfaces now live in `components/assets/planet-surfaces.js`, shared with the tech tree's pictures,
  which had already invented Oceanic, Desert and Swamp surfaces in the sprite's style); Sol's nine
  planets use the classes, sizes and rings SystemGen gives them; the station, the moons, the ships
  (with engine trails) and Minerva's owl are the sprites' art. Invented, small and on-brand: the
  colony domes and the descending pod on Mars, the ledger stamps, the trade ticker, the claim flag
  (from the tech-tree art), the heliopause flare.
- **Navigation:** "◀ Title" top left goes back to the title; "◀ Back" and "Next ▶" turn the pages
  (the last says "Done ▶" and returns to the title); page dots jump to a panel; "3 / 8" top right;
  a tap on the panel reads on; a sideways swipe turns the page on touch; ← → Space and Escape work.
  The "×" is gone, replaced by the Title button.
- **Phones:** the frame turns tall (9:16), the captions span its width, and the four wide
  compositions (Minerva, the Orbiters, the jump, the land rush) are shown whole as a square in the
  middle instead of cropped to a column. The other scenes are cropped to their middle, where the
  subject is.

Koda's second pass (same day): the frame's white border was too intense and its square corners off
style; the captions covered the art; the type was small. Now: a thin lavender border, rounded
corners (as the panels and cards have), captions that hang over the frame's top-left and bottom-right
edges so they cover little of the scene, and larger type.

Calls made in your place:
- **Nine panels would have given the pirates their own page**; eight keeps your target, so they
  share the last panel's closing caption and the dark corner of its map. Easy to split if you'd
  rather.
- **The story doesn't mention the Federation** (the trust holding Sol's worlds): it's a game rule
  more than a story beat, and the caption was already long.
- **The ticker's codes fall (▼) in lavender, not pink:** pink is reserved for what needs you.
- **Routes on the last panel are your yellow** (yellow is "where you can go" on the galaxy map).

## 9. The expansion (2026-11-16, `expansion-plan.md`)

Calls made building it, for Koda's review:

- **X1. Only the Federation's port fees go to the treasury** (decision 28 names the fee). The Federation's
  other income still burns: parts bought at a Sol armory (twice their cost) and repairs at a Sol yard.
  Sending those to the treasury too is a one-line change each in `Armory.sol` if wanted.
- **X2. The treasury starts as the deployer** (`Market.initialize`'s admin); `setTreasury` is admin-only
  and refuses the zero address.
- **X3. Every Sol station sells parts at the Federation's price** (twice their cost), as the I.S.S. did.
- **X4. The HUD redesign's analysis** moved to `docs/hud-redesign.md`, its mockups and screenshots to
  `docs/mockups/hud/`, when `client-rnd/hud/` was removed.
- **X5. Seen, not fixed:** at phone size the zoom rail's "−" looks clipped beside the minimap.
  *(Superseded 2026-11-21: the top right was rebuilt as one panel, the zoom folding out under the
  star's name (`ui-plan.md` section 15, step 2). Not rechecked at phone size.)*
- **X7. Planets keeps its name** after Claims was split out (the plan says "Settlements"). Renaming it
  touches the deploy script, the SDK, the ABIs and every client; it's cheaper to rename once asteroids
  make it settle more than planets. Planets keeps an `ownerOf` passthrough so Battle, Armory and Factory
  didn't change.
- **X8. The star-name fee** is now Claims' own number (`starNameFee`, 50,000, what a Station cost), so
  tuning buildings no longer changes it.
- **X9. Testnet** (done 2026-11-17: redeployed): body ids and Claims change the contracts' interface; the Paseo deployment needs a
  fresh deploy (throwaway key, as before) before the client plays the testnet again.
- **X10. Drone bays in the shipyard:** a two-way toggle (Cargo Holds / Drone Bays) above the existing
  stepper, drawn like the stepper's buttons; the menu's art is otherwise unchanged. It's a new control in
  one of your menus, so look at it (`docs/mockups/` has no mockup for it; screenshots in the commit's
  play-test). The loadout's summary line adds "drones N of M". *(Superseded 2026-11-21/22: the Yards
  were rebuilt in HTML to the screen standard, e7be724 and 4dfdf9b; `ui-plan.md` section 15.)*
- **X11. Bay prices count both kinds:** each bay, cargo or drone, costs a little more than the last
  counting every bay the ship has (the 250 cap counts both too).
- **X12. Ships start with no drone bays** (and 5 cargo bays, as before). The 4 built-in drones (decision
  26) will take no bays.
- **X13. The built-in drones' repairs** (decision 26), in `Repairs`: 10 hit points a repairing drone an
  hour (`setDroneRate`), so four restore five armor plates (250) in about 6 h, against the yard's 3 h
  and 3,000 credits. Order: armor, systems (a weapon 30, a drone 10, a bot 20), bays (2 each), range
  (40 a level). A ship whose damage is all restored is no longer "retreated" (D52 said only a yard
  cleared it). New ships start with all four mining. Work during a siege is counted when it ends,
  before the siege's losses.
- **X14. The loadout's drone row** ("4 × Built-in drone", − / + to move one between repairing and
  mining) uses the Unload button's look. New control in an existing menu: for Koda's eye. *(Superseded
  2026-11-22: the Loadout became "Your ship", rebuilt to the screen standard, 3ad11b0.)*
- **X15. The mining drone** is Factory part 9 ("Mining drone", 800 credits, 5 min, 5 metals and 3
  electronics; at Sol 1,600 as every part is doubled there), fitted to ships only until bodies get drone
  pools (Phase 3); a planet's store offers "To ship" for it, not "Install". It may be fitted or unloaded
  mid-siege, since it never fights.
- **X16. Belt generation** (`BeltGen.sol`): a belt at a star when its hash says 1 in 4; it lies just
  outside a planet picked from the hash (Sol's outside Mars). Sections: 1 in 6 empty; compositions
  carbonaceous 50%, silicate 30%, metallic 20% (gameplay odds; real belts are mostly carbonaceous);
  size 1–8. **Sol's belt is hand-placed:** Ceres (C 8), Vesta (S 6), empty, Pallas (S 6), Hygiea (C 5),
  Psyche (M 5), empty, Juno (S 3). Two empty sections so new pilots can mine near home. Yields:
  carbonaceous water ice and organics; silicate silicon and metals; metallic metals and rare elements.
- **X17. The asteroid line** reuses the planets' step numbers: Platform 1, Mine 2, Port 4, Armory 6 (no
  Station, Yards or Autofactory), so the Market's port and the Armory's checks work as they are. Costs
  (keys step + 8, tunable): Platform 3,000 credits, 10 min, 20 people, 20 equipment, 20 metals; Mine
  15,000, 30 min, 60 equipment, 30 electronics; Port 60,000, 2 h, 80 equipment, 80 electronics; Armory
  200,000, 6 h, 120 rare elements, 80 electronics. An asteroid holds 100 people a unit of size. Its port
  class is 10 + composition: carbonaceous sells water and organics and buys He-3, equipment and
  electronics; silicate sells metals and silicon and buys water, organics and electronics; metallic
  sells metals and rare elements and buys water, He-3 and equipment. Asteroids don't produce from
  people; their mining drones will (next step).
- **X18. Drone pools** (rate superseded by X19) (`Drones.sol`, decision 24): asteroids only for now; a pool holds 10 drones a unit
  of size; mining drones are landed from the ship (and boarded back) like colonists; the owner sets how
  many defend, from anywhere, not during a siege. Once the Mine stands, each mining drone makes 0.25 of a
  unit an hour of each good the asteroid yields (both tunable: `setRates`). A size-8 asteroid with 80
  drones makes 20 an hour of each, what a full planet makes. Planets keep their fitted defenses and
  people-driven production; giving them pools too (decision 11's "bigger scale") is for later.
- **X19. Ports supplied by production** (decision 23): a player's port (planet or asteroid) sells only
  what its body's storage holds, priced by how full that is against the port capacity, and **the buyer
  pays the owner** (price and fee), where before the price was burned and the port restocked for free.
  Its buying side is unchanged (goods sold to it are consumed, the seller paid by the Federation as
  before): putting them into the owner's storage would let an owner sell to their own port forever.
  **The top rate:** Sol's ports restock as before (capacity 300 over 2 hours: 150 an hour a good), and
  the drone rate was raised to 1.875 units an hour (from X18's 0.25) so that the largest asteroid full
  of drones (80) makes exactly that. Capacity grows with pilots and drones don't: past 300 the Federation
  restocks faster than any station; for Phase 5. Planets' people still make 20 an hour at most, now far
  below a well-droned asteroid; for Phase 5. The economy simulator only plays Sol's ports, so it can't
  measure this yet. `portsAt` now lists asteroid ports too.
- **X20. Ships mining empty sections** (in `Drones`): a slot of six, at the bodies' rate (1.875 units an
  hour a drone: the ship's mining drones plus its built-in drones set to mining; the rate is fixed when it
  starts). A new ship's four built-in drones fill its five bays in 40 minutes. What an empty section
  yields: its "dust", a composition from the section's hash (Sol's: silicate between Vesta and Pallas,
  carbonaceous between Psyche and Juno), split half and half between the composition's two goods. Any
  change to the ship stops it, through Pilots (every ship-changing function, including a siege's damage
  and reassigning the built-in drones); renaming the ship and chat don't. `stopMining` ends it too.
  Mining is allowed in Sol's belt (only claims are the Federation's).
- **X21. Asteroid sieges** (approved by Koda, 2026-11-17) (decisions 6, 29): an asteroid's defenses are at most six weapon mounts and
  one shield level, fitted from its store like a planet's; no armor, repair bots, platforms, BFG or
  fitted drones (its drones are its pool's defense drones, which fight and can be lost; mining ones never
  are). Its hull is its step × the planets' 60. A captured asteroid falls one step of its own line
  (Armory → Port → Mine → Platform), never into a Yards. Landing more drones during a siege is allowed
  (they join as miners: the split is frozen).
- **X22. The belt's screens** (Phase 4), for Koda's eye: the far band tinted by section; the close rock
  field (small irregular rocks, two layers, normal and high graphics only); Fable's asteroid and station
  art (`assets/art/asteroid-*.svg`, reference `docs/mockups/belt-levels.svg`); the asteroid card (Owner,
  Kind, Size, Yields, Built, Drones) and empty space's (Dust, Yields, Slots); the new Asteroid Works menu
  (in the loadout's row style, not a restyle of an existing screen). Mine Here takes the first free slot;
  the slots aren't picked one by one. *(The card and Asteroid Works were since rebuilt, 2026-11-21/22,
  `ui-plan.md` section 15; the band, the rock field and the art are still for Koda's eye.)*
- **X23. Reads go straight to the network, not through the wallet** (2026-11-17, from Koda's first
  testnet session). Claims sat on "waiting for the network" though they had landed in seconds, and second
  tries failed with "Someone claimed it first" on planets already his. Cause: after a claim the client
  re-reads the pilot's planets, and that read walked deed transfers from block 0, 2,000 blocks at a time:
  about 8,000 reads on the testnet (half an hour), inside the reload every move waits for. Locally the
  chain starts at 0, so it never showed. Fixes: event reads start at the network's deployment block;
  reads and receipt waits go to the network's own RPC (`rpc[0]`) instead of through the wallet (which
  relays them to whatever RPC the player set, with no time limit), and the wallet only signs and sends;
  RPC requests give up after 30 s; a landed move reports done after at most 15 s of reloading; and a
  claim refused because the planet is already yours counts as done (and the name is given). The
  Polkadot App's host may want reads through it later (D43, smoldot).
- **X24. The selection's selectors and menu** (2026-11-17, Koda asked; designed on Fable, built on Opus;
  shots in `docs/mockups/selection-strips/`, before and after, wide and phone). Under the planet strip, a
  second one ("nearby"): the selected planet, its **Port** and its moons as big chips with a picture and
  a name; for the belt, its places (asteroids by their art, an asteroid's port after it, empty dust).
  The planet strip gains the belt (a dotted ring) at its orbit; pressing it picks the belt place last
  chosen, else the first (Ceres at Sol), and the nearby strip lists the rest. A planet (or asteroid) with
  a port gets **Trade at Port** in its menu, which selects the port and opens trading. The menu loses its
  small planet/station/moon icons and its moons page (the chips replace them), and its key numbers (the
  keys still work; the tooltip names them); each action shows its picture instead (port, yards, armory,
  claim, colony, siege, colonists, holds, drones). Untouched: the card, the empty slots that hold each
  button's place, the tab. To check when playing: phones (the strips take ~95 px above the card), and
  whether the port chip should say the port's three-letter code instead of "Port".
  *(Superseded 2026-11-21: the nearby strip was deleted and the card rebuilt with a spine of tabs (the
  planet, its station, its moons) and one action row; `ui-plan.md` section 15, step 1.)*
  **Revised the same day (Koda):** the nearby strip is icons only (names in tooltips); "Trade at Port" on
  planets is gone; instead the menu's top holds big wordless icons, a port and a moon (with a count),
  or the planet to go back to, and the planet's actions follow below. The moon icon lists the moons in
  the menu (one moon: straight to it).
- **X25. The selection beside an open menu** (2026-11-17, Koda: the station and everything round it
  "disappear" when the shipyard opens). They were drawn but under the menu: the camera centers the
  selection, and menus open in the middle. Now, while a menu is open on a wide screen with at least
  180 px free right of it, the camera eases the selection into the middle of that space, and back when
  it closes (`stores/ui.js` selectionShiftPx, measured from the sheet). Phones are unchanged (their
  sheet spans the screen).
- **X26. The menu's action buttons, restyled** (2026-11-17, Koda: the bright purple pills didn't sit with
  the new menu, and their icons were squeezed onto the edge). Now pills in the menu's plum and lavender
  (dark gradient, lavender outline, lavender on hover), each with its picture in a round well like the
  big icons above; actions without art get a line glyph (jump, session, rename, market, black hole, name
  star; `libs/body-art.js` ACTION_GLYPH). The ✕ moved up beside the big icons, so five slots fit.
  Shots: `docs/mockups/selection-strips/buttons-*.png`. This is a restyle of the card menu's buttons
  (Koda asked for it directly). *(Superseded 2026-11-21 by the card's one action row.)*
- **X27. A port's or moon's card is dealt out beside its planet's** (2026-11-17, Koda's idea). The port
  and moon buttons left the menu for the card's bottom edge (round wells, a count on the moons). Pressing
  one deals that card out from behind the planet's, which stays, dimmed; pressing the button again or
  the planet's card puts it back. A moon's card adds ‹ › on the edge to step through the planet's moons
  (up to eight, too many for one button each). An asteroid with a port works the same way.
  Impact, and how it's handled:
  - **The selection is still one thing** (the front card): the camera, the menu's actions, keys 1–9,
    the trade/shipyard/armory menus and the system strip all act on it as before. Clicking a port or
    moon on the map deals its card the same way, so the two routes agree.
  - **Each card keeps its own colors** (`hud/themed-card.vue` supplies each card's theme).
  - **The menu** comes out from behind the front card; its big icons are gone (the edge has them), the
    moons list is gone (the ‹ › steps and the nearby strip cover it), and the ✕ is back at its foot.
  - **Phones:** the dealt card covers its planet's but for a sliver; the edge buttons ride the front
    card. Tapping the front card still holds it up full size.
  - **The nearby strip** now partly repeats the edge buttons; worth deciding whether it stays.
    *(Decided 2026-11-21: it went, `ui-plan.md` sections 9 and 14.)*
  - Motion: the card slides out in 0.25 s (none with reduced motion).
  Shots: `docs/mockups/selection-strips/dealt-*.png`.
  *(Superseded 2026-11-21: the port and moons are tabs on the card's spine now, the one face showing
  the chosen one; `ui-plan.md` section 15, step 1.)*
- **X28. A Ports menu, and port signs on the planet strip** (2026-11-17, Koda). A fourth button beside
  Planets, Ships and Jump (under More on a phone) opens every port in the system, in orbit order: where
  it is and whose, its trade code, what your cargo would fetch there, each good it buys and sells at its
  next-unit price, and buttons straight to Trade, Yards and Armory (they select the port, so its card is
  dealt out). On the planet strip, a **green** dot above a planet whose port buys something you carry,
  and a gray dot below one with shipyards or an armory; the belt shows its asteroids' ports' signs.
  **To decide:** Koda asked for green, but the color guide makes "good for you" yellow, and the trade
  panel and this menu's code letters mark "buys what you carry" in yellow. Either the dot turns yellow,
  or green becomes the "sell here" color everywhere. In Sol every port has yards and an armory, so every
  planet there has the gray dot. Shots: `docs/mockups/ports/`. *(The Ports menu became the list's
  stations, 2026-11-21. The green dot is still green and still to decide; `ui-plan.md` section 11 raises
  it too.)*
- **X29. The selection card, readable** (2026-11-17, Koda: "hard to read… the data isn't as useful as
  it could be… make it clear when a planet has infrastructure"). The frame, corner brackets, title pill
  and picture are kept; the info panel is redone: the kind in the card's own color with a tag at the
  right (a planet's orbit, a star's class, a ship's number), then label and value rows about twice the
  old size. Planet: owner (You in yellow, the Federation in lavender), world (class, size, rings), its
  port's trade code, moons, people, and what's being built. Port: owner, trade code, yards/armory, and
  every good it trades with ↑ buys / ↓ sells and its next-unit price. Your ship: captain, holds used,
  where it is, cargo by code. Star, moon, asteroid and empty belt space get their facts the same way.
  Dropped as low value: the orbital ring line (now the header tag) and the "Mine" word (the yellow badge
  says it). **Infrastructure** is drawn on the picture: the built buildings' icons arced under the
  planet or asteroid (Citadel, Colony, Station, Port, Yards, Armory, Autofactory; an asteroid's Platform,
  Mine, Port, Armory), the one being built dashed. Sol's ports, yards and armories count, though their
  planets' level is 0 in the contracts. Shots: `docs/mockups/card/`.
- **X30. Sol's asteroid stations have a yard** (2026-11-18, Koda: Sol is fully built, a yard included). The
  yard is the Federation's addition, outside the asteroid line: players' asteroids still have none
  (decision 22). So Ceres, Vesta, Pallas, Hygiea, Psyche and Juno each have a port (by composition), a
  yard (cargo and drone bays, range, repairs) and an armory (parts at twice their cost, burned), like
  the nine planet stations. Which bodies are Federation stations is one pure library,
  `contracts/src/planets/Sol.sol` (mirrored by `isSolStation` in `sdk/src/market.js`). On chain their
  level stays 0 (as Sol's planets'); they have no drone pool, since their ports restock themselves at
  the top rate (decision 23), which is what a full pool would give. Their card shows "Port" and "Built:
  Fully built" in place of an owner's "Built" step and drone counts, and the line's icons with the yard.
- **X31. Their names are "Ceres Station", "Vesta Station"…**, not invented names like the planets'
  stations (I.S.S., Tiangong…). Easy to change in `portNames` (`sdk/src/market.js`) if you'd like names.
- **X32. Reads reshaped for the testnet's per-read budget** (2026-11-18, `polkadot-direction.md`). It's a
  compute budget (about 39,000 units a read), not memory. Interface changes, all for smaller reads:
  `Market.portsAt` replaced by `portIds` + `portViews`; `Planets.belt` replaced by `views(ids)` (the SDK
  derives the sections); `Galaxy.statesOf` + `cellsOf` beside `region`; `Claims.ownersOf`;
  `Planets.suppliesOf(id, goods, mix)` replaces `supplyOf`. Planets now stores the universe's seed (read
  from Galaxy once, at initialize). Two dev tools: `dev/harness/read-costs.mjs` (cost model) and
  `dev/harness/build-out.mjs` (a fully built system, test chain only: it makes buildings free).
- **X33. Play-tested Sol's belt** (2026-11-18, one session at desktop, one at phone size, local chain):
  bought water at Ceres Station, sold it at Psyche Station (silicate/metallic prices as expected), a drone
  bay at Ceres' yard, a mining drone at Psyche's armory (800¢, the Federation's price), mined Sol's
  carbonaceous dust for an hour (5 units, holds full), sold it at Tiangong, jumped to Alpha Centauri and
  back (the region read through `statesOf`/`cellsOf`; Sol reloads with 15 stations). The Ports menu lists
  all 15 in orbit order; the galaxy map counts 15. Shots in `docs/mockups/sol-belt/`. Seen, not changed:
  - **The armory's quantity dial goes to 20 for every part** (`armory-menu.svg.vue`, `:max="20"`), so with
    one drone bay it offers 20 mining drones; the contract refuses what doesn't fit. Older than this work;
    worth capping by the part's room (drone bays, holds, mounts). *(Fixed 2026-11-21/22: the Armory
    caps by the part's room, `sdk/src/parts.js` partRoom, and by a player armory's stock, c5f5b10.)*
  - A Federation asteroid's menu says "Nothing to do here." beside the card (its port is the button on
    the card's edge), as a Federation planet's does.
- **X34. Polkadot Hub TestNet redeployed** (2026-11-18, throwaway spike key, EVM bytecode as before):
  `forge script script/Deploy.s.sol`, 60 transactions, all successful, 17.96 PAS. The old deployment's
  pilots and planets are gone with it (a fresh galaxy). The two probe contracts used to find the read
  budget (`MemProbe`, `CostProbe`) are also on the testnet, unrelated to the game; they cost about 48 PAS,
  mostly storage deposits for 200 probe slots. The GitHub Pages build plays the new addresses once pushed.
- **X35. Testnet costs measured, and a 30% gas margin** (2026-11-18, `cost-estimates.md`). The cost bot's
  pilots got their credits from the deployer (it granted itself the Credits contract's game role on
  the throwaway testnet deployment, as the handoff does locally), to afford bays, parts and a claim. Two
  moves sent right after another move into Planets ran out of gas on the testnet's own estimate (a
  delivery and a Citadel); the same moves estimated higher moments later. So every signer the SDK sends
  through now asks for 30% more than the node's estimate (`sdk/src/chain/gas.js`; `WalletSigner` fills
  the gas limit itself instead of leaving it to the wallet). A player pays for gas used, not the limit.
  Worth knowing for the App's signer later: it may estimate the same way.
- **X6. Wording:** the loadout's empty-weapons line says "Every Sol station's armory sells them." (was "The
  I.S.S. armory").
- **X36. Stations show what they have** (2026-11-18, Koda picked system E in `docs/mockups/stages/`, "please
  integrate"). The station keeps the original hexagon; the port's docking collars sit at three alternate
  faces, which are now the only docking pads (`sdk/src/game/docking.js` PADS 0°, 120°, 240°; three ships
  at most, as before), and the yards, armory and autofactory take the other three. Planets show the
  Citadel's gun on the limb and the Colony's lights on the night side; asteroids show the Platform's
  footing and the Mine's derrick and drones, and their station now sits at the rock's middle, a third
  of it across. Sol's Federation worlds and asteroids draw fully built. The parts are standalone art in
  `assets/art/` (station-*, planet-citadel, planet-colony, asteroid-platform, asteroid-mine; the
  asteroid-station icon redrawn to match), from `docs/mockups/stages/gen-stations.py`. Calls: the
  **Station** stage (a planet's level 3, before its Port) draws the bare hexagon on the station's orbit
  as a `shell` object: drawn, not selectable, and not a station to anything else (stations still mean
  ports, as 45 places in the client assume); the selection card drew a station as a dot since Demo 3
  (1/30 of its size), now about a planet's size; the title scene's station stays bare, with its own six
  visitor pads.
- **X37. A whole belt section is a click target** (2026-11-18, Koda: "clicking the little asteroid is
  very difficult"). A click (not a drag) anywhere in a section's slice of the band selects its asteroid,
  or its empty dust; done in the map's own click handling (`map.vue` beltSectionAt), so dragging over
  the belt still pans. Stations, ships and planets keep their own clicks.
- **X38. Deeds draw themselves** (2026-11-18, D107). `Deeds.tokenURI` builds the card each time it's asked:
  the body's class colors, the Citadel's gun and Colony's lights, the station and its parts by level
  (the same design as the game, X36), the asteroid's footing, derrick and drones; name, kind, what's
  built and the owner's call sign; an unnamed body is called as the game calls it. The drawing is its
  own contract, `DeedArt` (11 KB; Deeds is 15 KB), set with `Deeds.setSources` in a step of its own
  after `wire` (inside `wire`, the tests' fixture ran out of stack). Names and call signs go through
  `SafeText` (quotes, brackets, ampersands and control characters become spaces) in deeds and, since
  the same gap was there, in ships' metadata. Samples: `docs/mockups/deeds/`. On Polkadot Hub TestNet
  since the same day, without a redeploy: Deeds' proxy upgraded (implementation
  `0x25Bad24e57cA321f9D07dda5ba7ccfF6a0a099d9`), DeedArt at `0x59Ce7965D7338D4c4201D03DeF97057E31b59129`,
  sources set; the cost bot's Ferrous planet draws itself (`tokenURI(393216)`), pilots and claims kept. `polkavm/deploy-polkavm.mjs`
  (unused, already behind the newer modules) doesn't wire deeds.
- **X39. Contracts upgraded in place on the testnet** (2026-11-18, spike key, no redeploy, pilots kept):
  Credits for the cheat button (implementation `0x1e30C6D4645cb2f63689483DEB6d57b192b114C2`), Claims for
  the discoverer's free claims (`0x8Ce494050a66b1a669C1aa263E1E0069B5A7eA40`; its tuning reads 2,000 /
  50,000 / 0), as Deeds before (X38). The full redeploy before the next push brings everything fresh.
- **X40. Joining is two moves, with a corporation, a debt and a hold of goods** (2026-11-19, Koda: the ID
  card scanner registers the name; accepting the job names the ship, the second move, and you wake in
  it). `Pilots.register(callsign)` makes a non-citizen with no ship (ship moves refuse with `NoShip`);
  `Pilots.acceptJob(corporation, shipName)` mints the ship at Sol, joins the corporation and loads the
  starter kit; `switchCorporation` changes it for a fee (5,000, burned). Guesses, all admin-settable
  (`setCorporations`, `setStarterKit`, set by the deploy's `wireJoining`): the names **Corp X, Corp Y,
  Corp Z**; the kit **3 Helium-3 and 2 Electronics** (about 800 credits; Earth buys Helium-3, Ceres and
  others Electronics), **no cash**, a **debt of 45** (the −45 from Earth). *(Answered 2026-11-22, D111: the debt is the loan of the starter cargo, owed to the corporation and
  repaid from 50% of each sale's margin, with a notice when it's paid in full; not the Earth balance.
  To build: `demo4-plan.md`, "The starting loan".)* Credits keeps the debt beside
  the balance (`debtOf`; what the game pays clears it first); the game shows balance minus debt (−45¢
  at the start). `Claims.lawAt(id)`: the star owner's corporation, else the body owner's, else 0
  (Minerva's rules); nothing uses it yet. Until the intro exists, the wizard's ship step has a small
  "You'll fly for" choice of the three; its wording still says "Take Off" and the launch pad (the intro
  replaces it, in the Fable session). *(The intro replaced the wizard 2026-11-19, section 13.)* Pilots is 22.9 KB (the defaults moved out of its initializer to
  fit). The trade and explore bots now start with a full hold and no cash: they'll need to sell first.
  Played locally: register, choose Corp X, name the ship, wake at Sol with −45¢ and the hold full.
- **X41. Testnet redeployed** (2026-11-19, Koda: "do the deed work… star density is good for now… then
  deploy"): a fresh deployment on Polkadot Hub TestNet with everything since 11-17 (joining in two moves,
  corporations and the starter kit, deeds drawn on chain, free discovery claims, the cheat). Before it,
  the deed collection was renamed **"Orbiter 8 Deeds" (O8D)**, since deeds cover asteroids too (names are
  fixed at deployment). Spike key, 64 transactions, all successful, about 18.7 PAS; first transaction in
  block 15,977,178. Addresses in `sdk/src/chain/networks.js`; the commit is tagged
  `testnet-2026-11-19` (local tag, for Koda to push), so the planned storage-layout check can compare
  later upgrades against exactly what's live. Checked on chain: a fresh pilot registered, accepted the
  job with Corp Z (debt 45, hold full) and its ship's picture came back from `tokenURI`; the explore bot
  jumped and scanned with drand proofs. Earlier testnet pilots and deeds are gone (a new galaxy).
  Not done: a play-through of the intro in the browser on the testnet. *(Still not done 2026-11-22.)*

## 10. The Polkadot App spikes (2026-11-18, milestone 7 steps 4–6)

Results in `polkadot-direction.md` (steps 4, 5, 6). Calls made on my own:

- **P1. The spikes live outside the game.** Contracts in `contracts/spikes/` (own Foundry project, forge-std
  from `contracts/lib`), the App-signer prototype in `orbiter-client/dev/spikes/app-signer/` (own
  `package.json`, `npm install --ignore-scripts`). Nothing in `contracts/src`, `sdk/` or the client changed.
- **P2. Throwaway keys outside the repo:** the product-account stand-in's mnemonic and the session key are in
  `~/.config/orbiter8/app-signer-spike.json` and `app-signer-session.json` (mode 600), next to the
  spike key. The stand-in was funded from the spike key by a local XCM transfer through the XCM precompile
  (40 PAS, because a stale balance read funded it twice).
- **P3. Personhood: where to use it is yours to decide.** *(Answered 2026-11-18: D102, one pilot per
  person, keyed by alias; then D109, not enforced until closer to release. The product id: D101,
  `orbiter8game`.)* Proposed in step 5: one pilot per person at
  registration, once-per-person give-aways (the free claim, starter credits), Lite to play, Full for
  anything of real value. Whatever is chosen should key on the per-context alias, not the account.
  Open: our product id (it fixes the context), and whether Lite is enough at launch.
- **P4. Ships as Scarcity NFTs is a design change for later, not done.** *(Answered 2026-11-18: D105,
  ships become Scarcity NFTs, with the pilot as an on-chain record; our ERC-721 until mainnet has it.)* The game keeps its ERC-721-style
  ships; the spike shows the App's NFT system is reachable from Solidity. Whether ships become Scarcity
  tokens (and how the purse-key model maps onto pilots) waits for seeing one in the Pocket, and for
  mainnet to have the pallet.
- **P5. Session keys stay (D41), as the fallback; recommended in step 4.** *(Answered 2026-11-18: D103,
  both; D104, players without PAS sign each move.)* AutoSigning returns
  `NotAvailable` on both phone wallets today, so dropping session keys now would mean a phone approval
  per move.
- **P6. The collection on the testnet is called "Orbiter 8 Ships (spike)"**: it's the testnet's
  collection 0 and visible to anyone browsing Scarcity there. Throwaway, like every testnet address.
- **P7. Open for Koda after the spikes** (*answered 2026-11-18: D101 the name, D106 builds publish to
  this repo's own Pages site and Demo 3's stays; the phone session still to do*) (2026-11-18; details in `polkadot-direction.md`, "After the
  spike"): the product name (`orbiter8` is in dotNS's restricted 6–8 band: a verified person on the
  testnet, not sold publicly on mainnet; 9+ characters are open to anyone); whether to replace the
  Demo 3 build at `partavate-studios.github.io/orbiter8-demo3-client` with a testnet build; a phone
  session to see the Pocket, the signing prompt, and his personhood status in the App.

## 11. Minerva's face (2026-11-19, `docs/archive/briefs/minerva-face.md`)

Built from the brief, with Koda's answers before starting: eyes are just a glow in the gap, the face stays
plain white like the emblem, the lab opens from both a title-screen button and `#/minerva-lab`, and six
more states and six more one-offs were added (listed in the brief). Every state and one-off is pictured in
[`mockups/minerva-face.png`](mockups/minerva-face.png). Calls made on my own:

- **M1. The eyes sit behind the parts.** Each eye is a soft white glow (two radial gradients, no filters)
  drawn under the eight parts, so it shows only through the gaps and leaks a little along them. A blink
  squeezes it flat, a glance moves it across the gap, wide eyes make it bigger and brighter. Also saved as
  art: `assets/art/minerva-eye.svg` and `minerva-face.svg` (the owl at rest with her eyes).
- **M2. Part 7 stays one piece.** Talking and Annoyed stretch or squash it about its middle (tufts and beak
  move together) rather than splitting the art into tufts and beak. Splitting it would allow more, but it
  changes your art.
- **M3. One-offs overlap by layer, and restart rather than queue.** Body moves (Boom, No, Nod, Glitch,
  Assemble, Disassemble, "ha"), the eye flash, and blinks are three layers that play together. A new one-off
  on a busy layer fades the old one out in 0.16 s and starts at once, so typing fast keeps her eyes lit
  without stutter. Disassemble holds: she stays apart, and no body move plays until Assemble.
- **M4. A Slow blink one-off** came with Waiting on you (it blinks that way); it's in the lab with the others.
- **M5. The emblem now reads its paths from `components/minerva/minerva-parts.js`**, shared with the
  face. Its drawing is unchanged (same paths, same order).
- **M6. In the lab, the text box puts her in Listening while it has focus** (a checkbox turns that off),
  and she returns to her earlier state when it loses focus. On phones the faces stick to the top while the
  console scrolls under them.
- **M7. Reduced motion:** drift and waves at about a third, no glances that turn the head, Boom and Glitch
  don't play, Assemble and Disassemble only fade. The lab can force it on or off.
- **M8. At 48 px the drift is under a pixel,** so a HUD-sized face reads by its eyes (blinks, glances,
  flashes) more than its parts. If the HUD wants more life, scale the motion up with size (not done).
- **M9. A commit mix-up:** a parallel session's commit (`7d7d12f`, "Joining in two moves") swept up the
  face's first draft with its own work, because both sessions share one working tree. I left that commit
  as it is (not mine to rewrite) and committed the rest on top. Nothing was lost.

Measured: three faces animating in the lab hold 60 fps with the CPU slowed four times. The face isn't used
in the game yet; per the brief, it goes to her console, the intro's terminals and the HUD later.
*(Since used: in the intro, her console, notices and waking (2026-11-19/20, section 13), and on
Minerva's plate at the top of the HUD (2026-11-22, `ui-plan.md` section 15), where M8 now matters.)*

## 12. The intro mockup (2026-11-19, `docs/archive/briefs/intro-mockup.md`)

A mockup only, for Koda's approval: [`mockups/intro/`](mockups/intro/README.md), 17 screens at desktop and
phone size, as SVG, with overview sheets. No game code changed. Second pass the same day, from Koda's
notes: lights off until the name is filed; the curfew is for violence and thin security; Minerva's face
(the widget, drawn from its own poses) at the center of the UI; the balcony terminal on the railing; a
noir silhouette look with muted colors; the balcony door left, the door out right. The calls made on my
own are I1–I8 in that README.

*Koda approved it, and it was built (section 13); the room was then redrawn as the zoomable diorama
(section 14), which removed the phone's pan-and-strip room. What's left of the README's "Open, for
you" list is under "For Koda to decide".*

## 13. The intro, built (2026-11-19)

Koda: "this will fully replace the current signup process … end to end", keep the old graphics somewhere
to reference, remove the title's Story and its animation (perhaps reused for history in Minerva later: a
to-do). Built from the approved mockup into `orbiter-client/src/components/intro/` (with `libs/intro.js`
for where it starts and its words, and `libs/intro-art.js` for the still art). Played end to end on the
local chain at desktop and phone size, landing in the game with the name, ship, corporation and the −45¢
debt. Calls made on my own:

- **N1. Connecting stays on the title.** The wallet, network and gas steps keep their panel (now two dots,
  Wallet and Network); the moment a new pilot is connected and funded, the intro takes over. The title's
  button reads Begin (no name yet) or Continue (name on file, or a ship).
- **N2. The corporation lives in the browser until the job.** The chain records it only with
  `acceptJob`, so the first boot's choice is kept per network and account in local storage and survives a
  reload; a new browser asks again at the terminal.
- **N3. Resuming:** a reload goes to the title as always (App.vue); Begin or Continue lands where the
  chain says: the dark room, the scanner waiting on a name already sent, the lit room, or the escort
  waiting on a ship already sent.
- **N4. Skip intro jumps to the next thing that needs you:** the name prompt in the dark; the job's page
  once the lights are on (or the first boot, if no corporation yet). Nothing skips a move on its way.
- **N5. Hovering a thing focuses it,** so the hand, the focus ring and the label always agree; the
  gamepad's spatial navigation reaches the room's things because they're real buttons.
- **N6. The face is the widget everywhere** (scanner, terminal, console, notices, balcony terminal,
  waking), in states that fit: listening while you type, waiting on the wallet, thinking while it's mined,
  annoyed with a glitch when it fails, skeptical at the vape and the balance.
- **N7. Failures keep what you typed:** a declined or failed move says why in pink with Try again.
- **N8. Waking is part of the intro,** then "Understood" enters the game. The game starts the ship at
  Sol as before (the contract places it); a camera move to Earth, or starting docked at the I.S.S., would
  make "in orbit over Earth" literal: for Koda.
- **N9. Archived, not deleted:** the wizard's call-sign and ship steps (`wizard-register`, `pilot-card`,
  `launch-pad`) and the Story scene with its eight panels are in `components/archive/` with a README;
  nothing imports them, so they're out of the build. The to-do for Minerva's library (reusing the panels)
  is in `demo4-plan.md`.
- **N10. `backstory.md`**: its Story-scene section pointed at `components/title/`; the paths now point at
  `components/archive/` (fixed 2026-11-19, 60cc4e9; only the paths changed, not the story).
- **N11. `dev/harness/capture.sh`** now plays the intro for its new-player shots (same steps as my manual
  run); not run itself, since it resets the chain on the default port.

- **N12. A corporate sponsor before the unit opens** (Koda, 2026-11-20: Minerva tells you that you'll
  have to choose a corporate sponsor at the terminal before you get full access to the unit). In the
  dark, before the scan, Minerva now speaks first (`SAY.opening`, held until you scan): the unit, the
  scan, your name, then the sponsor at the terminal, and the curfew. Once the lights are on, the
  **balcony and the door are locked** until you've chosen (their labels say "locked", the phone's strip
  dims them, and using one gets Minerva's "No corporate sponsor"). **The TV isn't locked**: its ads are
  the clues for choosing, and ads that run without a sponsor fit the world. The lights-on line and the
  first boot's line now point at the sponsor. All copy is draft. On a phone the long opening covers the
  top of the scanner (the "Scan your ID card" button stays clear).

## 14. The intro as a zoomable diorama (2026-11-20, `mockups/intro-zoom/`)

Koda approved the isometric diorama ("build this from end to end") after two rounds of mockups
(`mockups/intro-alternatives/`, then `mockups/intro-zoom/`), with these rules: no menus in the world (you
click the thing itself, the vape included; menus only in Minerva's console); you, outlined in yellow, and
the camera able to pull back as far as the block; using a thing is a zoom, not a change of scene; things
simple far away and full up close; through the glass door the view fills the screen; a window shows the
city too; a busier city; no road under the balcony; and Minerva's buttons in the style of the card
drawer's (the buttons that slide out from behind the selection card).

What changed in `orbiter-client/`:
- `libs/intro-world.js` (new): the world in isometric, in one plane (WS px at 60 px per world unit): the
  seeded city, Block 7's tower, the unit cut open (the floors above as a ghost), the room's live SVG,
  hotspot outlines, where you stand for each view. `libs/intro-vista.js` (new): the view straight on.
  `libs/raster.js` (new): an SVG drawn once into a canvas.
- `components/intro/intro-screen.vue`, rewritten around one camera (a CSS translate and scale of the
  plane). Views: the block (the opening, falling into the dark unit), the dark, the room, and zooms into
  the scanner, TV, terminal, door, vape, glass and window. Scroll, pinch, + and −, or the gamepad's
  triggers pull back to the block; Esc, B or a click elsewhere steps back. The flow (both transactions,
  the corporation, the console, notices, resuming on reload, Skip intro) is the same code as before.
- `intro-balcony.vue`, rewritten: the view fills the screen; you at the rail from behind; the vape in
  your hand and the rail's terminal are clicked, no button row; the glass's frame takes you back in.
  The same view with a window frame is what the window shows.
- `intro-tv.vue` is gone: the TV is zoomed into in the room (click it again for the next channel).
- The phone's strip of four room buttons and the dark's "Scan your ID card" button are gone (they were
  menus in the world); the room fits a phone's width, and every hotspot is at least 44 px on screen.
- Minerva's buttons: `.o8-pill` and `.o8-well` in `App.vue` (the card drawer's look, from
  `hud/selection-panel.vue`), used by her console (tabs with pictures, Subscribe, Accept, Sign, Try again,
  the letters and the job board as plum rows), the ID scanner, her notices, the door's card and waking.
  On a phone the console's tabs stack picture over name.
- `libs/intro-art.js` keeps only the corporations' ads and logos; the flat room's art is retired.
- `gamepad-overlay.vue` forwards its commands to the intro on `/intro` (triggers and B).

**Performance** (the trick, as promised): the city and the tower's outside never change, so they're drawn
once, at load, into three bitmaps (far 2560×2048 at 4.5 px a unit, middle and near 2048² at 14 and 48;
1536–2048 on phones; `intro-world.test.js` keeps them inside phone canvas limits). The camera only slides
and scales them; the room is the only live SVG, sharpened when the camera stops (`will-change` only while
moving). The city's SVG builds in about 25 ms; drawing it takes a moment at load, during the opening's
hold on the block. Measured in the harness (software rendering, so pessimistic) while pulling from the
room to the block and back and zooming the TV: median 16.7 ms a frame, p95 50 ms; with the CPU slowed 4×,
median 33 ms, p95 50 ms, about the star map's own numbers (25–50 fps at 4×, `mockups/color-direction.md`).

Checked by playing it in one session at 1440×900 and at 390×844 (dark, name, lights, TV and channels, the
first boot, Account and Mail, the door, the vape, the balcony and its vape, the window, pulling back to the
block and in, the job, the ship's name, the escort, waking), and a reload landing in the lit room. `npm
test`, `npm run lint` and a scratch build pass.

Calls I made:
- **Z1. The tower is a slender slab** so the unit's outside wall can hold the glass door and the window.
- **Z2. The floors above are a ghost** (in true isometric a ceiling would hide the whole back wall).
- **Z3. The view through the glass is a straight-on picture**, not more isometric city (isometric has no
  vista); the panes show the same picture, small, on the wall's slant.
- **Z4. The TV stays on the room's slant when zoomed; the console squares up**, as in the mockup.
- **Z5. The city's colors:** the game's purples and blues with cyan, violet and amber signs; no pink, no
  yellow. Its text uses the system font (an SVG drawn as an image can't use web fonts).
- **Z6. The opening starts on the block** (the city lit, your unit dark), holds while the bitmaps draw, then
  falls into the dark unit (2.6 s); reduced motion cuts it.
- **Z7. You walk to what you use** (a glide to a spot in front of it); you sit on the mattress for the vape.
- **Z8. The window is clickable:** the same view in a window frame; a click anywhere steps back.
- **Z9. The hand is gone:** the focused thing gets its outline and its name; you are the figure.
- **Z10. The balcony keeps one way back** you can touch (the glass's frame at the left edge), as well as
  Esc and B; the bottom line says how, in words, not buttons.

## 15. Music: the apartment's radio, and a track for a new star (2026-11-20, `archive/briefs/music.md`)

What I built:
- **The radio** (`libs/08audio.js`): a channel of its own beside the game's music (`radio`, reactive;
  `startRadio`, `tuneRadio`, `setRadioVolume`, `muffleRadio`, `stopRadio`), with the three tracks in
  `RADIO_TRACKS` under the titles in the brief.
- **Music in Minerva's console** (`intro-console.vue`): a fifth tab, Music, with a note in its well. One big
  pill per track (title and composer, the playing one marked, its picture animated bars, "Playing"), Off,
  and the volume: a slider (mouse, touch, arrow keys; a visible focus ring) between − and + buttons, since
  the gamepad reaches buttons only. Keys 1–5 pick the tabs; the phone's tab bar has five tiles.
- **Reflections in the Wind** (`08audio.js` `music['discovery']`, `playgame.vue`): when a jump ends at a
  star with a pending scan for it (a first visit), it plays instead of the map's music.

Calls:
- **M1. Off when you enter** (Koda, mid-build: "music should be off when entering the apartment"). The
  brief's suggestion (the first track on with the lights, like a radio left on) was built, then changed:
  the radio is off on every entry, and the console's Music page turns it on. Nothing plays in the dark.
  The title's music already stops when the intro starts.
- **M2. Remembered:** the radio's volume, in local storage (`o8.radio`). Not the track, since it's off on
  entry anyway.
- **M3. The tracks play in turn**, one after another and round again, like a station.
- **M4. Where it's heard:** the apartment, with the power on. On the balcony it's quieter (45%, behind
  the glass); through the window, as loud as in the room. It fades out over 1.5 s as the escort arrives
  (the white of processing), and stops whenever the intro is left; the star map's music takes over.
- **M5. Settings' music level doesn't touch it:** not its volume, and not whether it plays. The Music page
  says so in a line under the slider ("The radio has its own volume: the music level in Settings doesn't
  change it").
- **M6. The new-star track plays out** (2:49, not looped), then the map's music comes back
  (`08audio.js` `THEN`), unless a jump starts first (then the jump's, as now). Each first visit plays it
  from the start; a reload mid-scan plays it again (the brief allows it).
- **M7. "A pending scan at the ship's star"** is `player.scan.cell` equal to the ship's cell. The scan is
  often scheduled after the jump's animation ends (when the jump is mined), so the track can also start a
  moment after the map's music has begun. On a local chain (`SCAN_DELAY=4`) the scan can be scheduled and
  recorded before the animation ends; a scan seen during the jump for the star you land at counts too, so
  a fast network still gets the track. (Found in play-testing: the first run, on the 4 s local default,
  never caught a pending scan.)
- **M8. Minerva's line** on the Music page (draft, in her voice): "The building's radio. It came with
  the unit, like the damp. Pick something, or give me some quiet."

Koda's other notes from the same message, done here too:
- **The windows are translucent:** the glass door and the window are frosted panes (the city's light
  coming through), no picture of the city in them. Clicking them still pushes through to the view.
- **The wheel selects:** scrolling in while over a thing, once the camera is all the way in, uses it as a
  click would (the TV, the terminal, the glass…); scrolling out of a zoomed thing steps back. A short
  rest after a scroll-in reaches the room keeps one long scroll from opening something by accident.
- **Welcome back:** entering the apartment with the lights already on (a reload) plays Minerva's "welcome
  back" line (`VOICE_LINES.welcomeBack`).

Checked in one long session on a local chain with the testnet's 30 s scan delay (`SCAN_DELAY=30`), with
`HTMLMediaElement.play` hooked (the harness runs muted): the radio off on entry and in the dark; tuning,
the slider's arrow keys, − and +, Off, a track again; Settings' music off leaving the radio playing at
its own level; quieter on the balcony; the TV opened by scrolling in over it and closed by scrolling out;
a reload with "welcome back" and the radio off again; the job, waking, the map's music; a jump to a new
star playing Reflections in the Wind while its scan was pending and on after it landed; back to Sol, the
map's; a second new star, Reflections again; the track's end handing back to the map's (sought to its
last seconds). The Music page at 390×844. `npm test`, `npm run lint` and a scratch build pass.

## 16. The intro, Koda's play-through notes (2026-11-20)

Koda's notes after playing it, built:
- **Back in from the balcony:** the frame at the left edge went unnoticed; he looked for a symbol at the
  bottom, left of center. Now an "Inside" pill (the card drawer's) sits there, over the rail; the frame
  still works. Wheeling out on the balcony or at the window also takes you back in.
- **On this side of the rail:** you stood beyond it; the rail is now drawn behind you.
- **The vaping arm:** redrawn in both views as an outlined limb (yellow under black, like your body) in two
  parts that turn at the shoulder and the elbow, so the hand swings up to your mouth and back; the vape is
  in the hand, its light brighter on the hit, and the exhale comes after it. On the bed the hand rests on
  your knee; on the balcony your elbow is on the rail and the vape up in that hand (from behind, the hit
  goes behind your head).
- **The TV from the bed:** the TV is a thing you can click from the bed; you stay sitting, and stepping
  back from it returns you to the bed.
- **Poking Minerva:** her face in the console, in her notices and on waking reacts to a click (a flash, a
  shake of the head, a glitch); six in quick succession and she bursts apart and puts herself back
  together (`pokeable` on `minerva-face.vue`).
- **Her vape lines fall with your score:** above 12, the count as before; 12–9 "You should consider not";
  8–5 "You're not helping yourself by helping yourself"; 4–2 "I've stopped doing the arithmetic. I'd like
  you to stop too" (mine); at 1, every time, "This isn't funny anymore", and the title stops saying −1.
- **Body storage:** signing now goes white, then into a new isometric scene, then black, then waking
  (`intro-freeze.vue`, `libs/intro-pod.js`): a cryo pod on a round plinth in the middle of a cold room,
  wires to it from server racks, LN₂ tanks and a medical cart, cables hanging into it from above, a
  cabinet, a body-storage map, and a vitals screen counting down to −196 °C with your name and a slowing
  heartbeat. You lie under the lid's window from the chest up, yellow-outlined; the glass is mid-dark blue
  and frosts from its edges to white while the vents puff and a cold fog settles. About ten seconds; a
  click hurries it.

Calls:
- **F1:** waking (Minerva's first message over Earth) stays after the pod, coming out of the black; "into
  the game" read as into waking, since waking carries the job and the debt.
- **F2:** no words in the pod scene beyond its screens (no Minerva line): the readouts say it.
- **F3:** on a narrow screen the balcony's terminal sits on the rail to your left (on the right it covered
  your vape hand).
- **F4:** the 4–2 vape line is mine; Koda's lines are the other two and the last.

Checked at 1440×900 and 390×844: the bed, the TV from the bed and back, the arm's two poses, the balcony
(Inside, wheel out), six pokes bursting her and her coming back, the vape lines down to 1, and the whole
sign → white → pod → black → waking. `npm test` and `npm run lint` pass.

## 17. Your corporation's database, in Minerva's console (2026-11-20, `archive/briefs/corp-database.md`)

Built as the brief has it: a sixth console tab between Jobs and Music, named as your corporation names it
(Records, The Archive, the wiki), with four pages: the Orbiter 8 (each corporation's opening line, the
shared text, the spec block, the ship drawn fitted out from `sdk/ship-art.js`), How it works (a small
star → jump → star diagram, the drive, the scan and the pilot with pictures, each corporation's closing
line), their own ship (the hull from `SHIP_DESIGNS` in the corporation's color on a grid, redaction bars
over it, a stamp, "Concept · not flown", the spec line with drawn bars read as "classified", redacted
lines), and History (the same for all, with pictures). The words are data in `libs/corp-database.js`,
keyed X, Y, Z; switching sponsor switches the name, the voice and the ship page.

Calls:
- **D1:** the tab sits between Jobs and Music, and its label is the corporation's name for it; on a phone
  the six tabs stay in one row and a long name wraps under its picture.
- **D2:** the ship page's button reads "The Meridian" (the ship's name) rather than "Our ship".
- **D3:** Minerva's line on the tab is mine: "Your sponsor's files. Theirs, so they read like theirs. The
  history is the same in all of them; I checked."
- **D4:** a closing aside on each ship page (mine): "The Orbiter 8 is still the standard every pilot
  flies. This one is a promise." — the brief's point that their ship is a promise, not for sale.
- **D5:** the Orbiter 8 is shown fitted with shields 1, armor 2, three railguns, two missile racks, four
  point defense, 250 bays, drones and repair bots: what it can carry, not what you start with. Its NFT
  colors (yellow railguns among them) are the game's own art, kept as is.
- **D6:** pictures: the drive `engine-range.svg`, the scan `deep-scanner.svg`, the pilot Minerva's face
  (her eye alone is only a glow at this size), the colonies `colony.svg`, the expansion `good-water.svg`,
  the Regrettion `exchange.svg`, Minerva `minerva-face.svg`, the Orbiters `fleet.svg`, 2140 the Orbiter
  8's hull; each in a round well like the tabs'. The Orbiter 6 has none.
- **D7:** no engines lit on the hero drawing (the flame gradient lives in the game's map defs); a soft
  glow under it instead.

Checked at 1440×900 for Corps X and Z and at 390×844 for Corp Y: every page, scrolled to its end.
`npm test`, `npm run lint` and a scratch build pass.

## 18. A mining indicator on the HUD (Koda, 2026-11-21)

*The chip was replaced on 2026-11-22 by Minerva's plate, the activity window Koda asked for instead
("looks like an afterthought"; `ui-plan.md` section 10, note 1, and section 15). Mining shows there
as one of the things under way, with the same numbers (`libs/activities.js`); M2's count carried over,
M1's short phone text went with the chip. The two findings at the end still stand.*

Koda: "some kind of on-screen indicator that shows how many drones you have out mining and a progress
bar for how long it should take." While your ship mines an empty belt section, a yellow chip under the
pilot plate (beside the session and scan chips) reads "Mining · 4 drones · 2/5 · full in 23m" with a bar
that fills as the holds do, then "holds full". Pressing it selects the section, whose card has Stop
mining. The numbers are the contract's (`sdk/game/mining.js`, tested): whole units as `Drones.sol`
counts them, up to the bays free when mining started; nothing new is read from the chain.

Calls:
- **M1:** on a phone it's shorter ("4 mining · 2/5 · 23m"), so it stays clear of the star's name.
- **M2:** the drone count is the drones that are mining: the count the contract fixed in the mining
  rate when mining started (Koda: "only count mining drones that mine"), not the ship's setup now.

Found in the contracts: **reassigning the built-in drones doesn't stop mining.** `Repairs.assignDrones`
doesn't end a mining run, so a pilot can start mining with 4 drones, then set them all to repair: the
run keeps mining at 4 drones' rate while they repair too. A fix for the next contract release: assigning
drones ends mining (as other moves do), or mining reads the split when it's stopped.

Found while testing: **a new pilot can't mine until they sell.** The starter cargo fills all 5 holds,
so Start mining fails with "Nothing to mine with, or no room in the holds." Fine if selling first is the
intended first step; otherwise the card could say "Sell cargo to make room" instead of failing.

Checked in one session (account 9: the intro, selling the starter cargo, mining, waiting) at 1440×900
and 390×844. `npm test`, `npm run lint` and a scratch build pass.

## 19. Minerva's face, reworked by Fable (2026-11-24, `archive/briefs/minerva-face-rework.md`)

Koda: "It's good, but I think it could be better." Her face and lab went to Fable as a standalone kit
(packed from f9c2326; the brief is archived), and came back reworked. Fable's report, with the choices
it made, is [`archive/briefs/minerva-face-rework-changes.md`](archive/briefs/minerva-face-rework-changes.md).
In short:

- part 7 is cut into five pieces (tufts, brow ridges, beak), with an unchanged outline at rest (M2);
- new owl eyes: a hard-edged iris with a see-through pupil, and lids;
- she's drawn closer under 80 px, so the HUD plate reads (M8);
- each state the plate uses has its own outline, light or rhythm;
- state changes are sprung rather than tweened;
- 13 new one-offs, among them `noted`, `wince` and `paid` (for D111's paid-in-full notice);
- an optional `setVoice()` for real audio.

The interface and every state and one-off name the game uses are unchanged, and `PARTS` is untouched, so
the emblem draws as before.

Merged as Fable sent it: the face, poses, parts, tests and lab, and the art (`minerva-eye.svg`,
`minerva-face.svg`, new `minerva-frame-pieces.svg`). `mockups/minerva-face.png` is Fable's new sheet.
Calls made in the merge:

- **R1. The crop needs her small frames to clip** (under 80 px she reaches past her box on purpose).
  - **The HUD plate:** the clip is on her button, not the whole plate, because the activities' tips
    hang below the plate and would be cut off. The button now fills the plate's height (49 px, 41
    compact) so the cut falls at the plate's edge.
  - **Her panel's title:** uses the new `clip` prop.
  - **The apartment's terminal and scanner screens, and the balcony's screen:** clip at the screen's
    edge.
  - The notice (84 px) and everything larger aren't cropped.
- **R2. The lab keeps its "← Title" link**, which the kit had removed, and gains Fable's voice slider.
- **R3. The new one-offs aren't wired to anything yet** (`noted`/`wince` on a trade's profit or loss,
  `paid` with D111). They're in the lab.
- **R4. The kit's comparison views weren't kept** (Before / after, All at once). The old face is
  f9c2326 in git if a side-by-side is wanted again.

Checked in one session on the local chain (spare ports): the intro (scanner, lights on, console, waking),
then the star map's plate and her panel, at 1440×900 and 390×844, with no console errors. `npm test`
(338), `npm run lint` and a scratch build pass. Fable's notes say it never watched her move, only
stills and filmstrips; how the motion *feels* is Koda's to judge in the lab.

## 20. Her reactions in the console (Koda, 2026-11-24: "a fun place to showcase some of these")

Her console in the intro now uses the new expressions. The choices are mine. The tables are at the top of
`intro-console.vue`, and each letter's reaction is its `face` in `libs/intro.js`.

| What happens | How she reacts |
|---|---|
| Opening a tab | Account: a side-eye at the balance. Health: a slow blink. Database: a ruffle, settling in to read. Corporation: a one-eyed blink. Jobs: the tufts prick up (Listening's entrance), and again when you open the pilot opening. |
| Opening a letter | Final notice: slow blink. Housing fee: side-eye. Harlan & Voss rejection: wince. "Not reviewed": deadpan "ha". NutriLoan: shakes her head. Incident report: a start. OxyPlus: "ha". |
| The database's pages | Orbiter 8: `noted`. How it works: tufts up. Your corporation's classified ship: a side-eye, and she stays Skeptical while it's open. History: a slow blink. |
| The radio | Two new states: **Grooving** (her head bobs, the tufts catch the off-beat; a beat every 650 ms, near Funkytunz's 92 bpm) and **Swaying** (half-lidded, a slow sway). Murmurings: a ruffle, then Grooving. Funkytunz: a tuft flick, then Grooving. Carrier of Life: a slow blink, then Swaying. Off: a nod. The volume turned all the way up: a wince. |
| Pointing at things | A job that requires citizenship: side-eye. "Accept the job": tufts up. "Not yet": slow blink. The health meter: a twitch. At most one every 2.5 s, and never twice in a row for the same thing. |
| The job going through | Registered: `noted` (a failure is still a glitch). A ship name that's too long: she shakes her head. |

Her words don't change, only her face. Before, the radio made her Talking. The two music states are in the
lab with the others. The bob isn't synced to the music, so it only sits near each track's tempo, which I
measured from the files.

Checked by playing the console with every reaction logged as it played, then looking at the Music and
classified pages.

**The pad by the door scans on every click** (Koda, the same day), whether or not the click does anything:
for 2.8 s she's Scanning (teal eyes, the line of light), then her eyes flash as she reads the card.
`scanPad()` in `intro-screen.vue`.

## 21. The title on the observation deck, second pass (Fable, 2026-12-11, `mockups/title-deck/`)

Koda's brief (`mockups/title-deck/README.md`): the first try (Opus, 2026-12-10) was "almost good, but the
UI components aren't woven in as nicely as before"; bring back how the title lab did it; the walking
crew member "looks ridiculous". Reworked `#/title-deck` (`title/title-deck.vue`, dev builds only). A
mockup: nothing approved, and the game's title is unchanged. Checked by screenshots at 1440 × 900 and
390 × 844 with a quick pass through the panels, the power key and the main button (Koda cut the long
play-test short: "it's a mockup"); `npm run lint` and a scratch build pass. Stills in the folder.

My calls, for Koda:

- **K1. Minerva's console stands in the foreground, across the lit strip in the floor**, not at the
  window: the deck's viewer stands back from the glass, so a console at the sill would be a giant beside
  the crew. The strip plays the part the window's bottom edge played in the lab: the pill left, the
  console in the middle, the gems right, in one line.
- **K2. The strip's lamps are left out where the parts sit** (`observation-deck.py --frame`), so the
  pill and the gems read as set into it. Only the two outer lamps remain on a 16:10 screen; it may be
  too bare.
- **K3. The console projects every display, not only the pilot's:** Settings, Network and the connect
  panel switch on on the glass the same way (television, beams, lit window edge, light on the floor),
  one at a time. They are the title's own panels, unchanged but for a smaller type size (14 px) and a
  lit edge. Closing one goes back to the pilot's display if it was on. The first try raised them from
  the floor as sheets.
- **K4. The display starts off**, as in the lab ("people will see the power button"); the key has a slow
  ring of light until it is first pressed. A returning pilot is therefore two presses from the game
  (power, Launch), where today's title is one. Opening it by itself once the pilot is read is the
  alternative.
- **K5. The logo is big on the glass at rest and steps up, small, to the top of the glass when the
  pilot's display comes on** (it fades under a taller panel). The lab's logo was always small; the brief
  liked the glowing one.
- **K6. The display hangs high in the glass so the crew stand under it,** looking up. The card's bottom
  edge still touches the tallest head.
- **K7. The display shows real numbers only:** call sign, ship's name and number, credits, holds, and
  the galaxy's two counts (pilots, star systems) in place of the lab's made-up "Last seen" and
  "Standing". The ship's picture is still the plain Orbiter 8.
- **K8. The main button's words:** "Launch / Take command of (ship)" with a ship, "Continue your story"
  with a name only, otherwise the title's own word (Begin, Connect, Loading…). It does exactly what the
  title's button does. The lab's "Flown before? Connect your wallet" line is left out: without a wallet
  the button already says Connect.
- **K9. Minerva's lines on the console are stand-ins** (mine, from the lab's and the first try's).
- **K10. No walker. Two of the crew by the glass shift their weight** (1.3°, over 13 s and 17 s, feet
  planted) and the tablet's glow breathes; nothing else moves on the deck but the screens. Not judged in
  motion by me beyond stills: say if even this is too much.
- **K11. Phone:** as the lab's: pill and gems on the window's top edge, the console at the bottom. The
  pilot's display got a narrow layout the lab didn't have: the card small, beside the pilot's panel.
  "Credits" is tight in its tile there.
- **K12. The parts scale with the deck** (the lab's were fixed pixels), between 0.6 and 1.5.
- **K13. No splash:** the lab's logo splash wasn't in the brief; today's title has none.
- **K14. The pill's dot for a wrong network is pink** (needs you), where today's title uses a pale pink.
- **Not committed with it:** the bundled fonts (`src/assets/fonts/`, `index.html`, `main.js`). The brief
  calls them "not part of this piece", so they are left uncommitted for Koda. The lab runs with or
  without them.

## 22. Five from the later list (Koda, 2026-12-21)

Koda picked five items from the queue: HUD menus that switch on like the title's display, a button to
change his ship ("we'll make them real later, but for now I just want to see it"), the leaderboard on
the title, the card drawing the real ship, and the crowded galaxy. Design work went to Fable (the menus,
the title's leaderboard, the card's portrait); the ship switch and the crowded galaxy were plumbing.
Checked on a local chain with the crowd bots, at 1440 × 900 and 390 × 844; `npm run lint`, `npm test`
(357) and a scratch build pass.

- **L1. Menus switch on like the title's display** (`hud/menu-sheet.vue`): a dot, a white line, then the
  picture, with the tube's flash (0.55 s); off is the reverse (0.42 s); a plain fade with reduced
  motion. The frame is the title's lit glass, and **solid**, where the hologram was see-through, and its
  slow flicker is gone (the title's display is steady). Minerva's beams and the line to the selection
  stay. Changing menus overlaps the old one going off with the new one coming on (waiting for off
  first upsets the camera's placing of the window). For his eye: solid or see-through.
- **L2. Your ship's hull, a look only** (Settings, "Your ship (a preview)": Orbiter 8, Meridian,
  Heirloom, Longshot; `stores/config.js` `SHIP_LOOKS`, kept in a cookie). It changes my own ship in the
  3D map, the jump and black-hole passages, the galaxy map's ship and its cards; other pilots still see
  an Orbiter 8, and nothing is on chain. The other hulls wear no fittings. At Efficient (the SVG map) it
  shows nothing; the row says so. Docked, a flat hull rolls belly-in and reads thin from above.
- **L3. Ranks on the title:** a third gem, in Ranks' gold, before Settings and Network; it opens the
  game's Ranks panel on the display. It reads the board without a wallet (`sdk/leaderboard.js`
  `loadLeaderboard`, over the network's public RPC), so it works before connecting; where the client
  knows several networks (the dev client) pills at its foot choose the galaxy. Rows open nothing on the
  title. On phones the gem labels are a size smaller so all three fit. It adds a gem to an approved
  screen without a mockup, on the design note in `mockups/shine/README.md`.
- **L4. Cards draw the real ship** (`three/ship-portrait.js`): at Normal and Luxurious the ship's
  picture on the selection card and the title's pilot card is a still of its 3D body (fittings, damage,
  and for me the chosen hull), three-quarter view, lit warm from the upper left with a lavender rim, on
  a clear ground. One shared renderer draws a still when the fittings or hull change, cached. It no
  longer turns with the ship's heading as the SVG sprite did. Efficient keeps the SVG sprite. The type
  line still says "Starship · Orbiter 8" whatever the hull.
- **L5. A crowded galaxy** (`sdk/crowd.js`): up to 200 pilots a system still reads every pilot, as
  before. Past that it reads only those the recent events place there (arrivals, then pilots active
  with no arrival in the window, most recent first; always me, the star's keeper and anyone besieging
  here), at most 60, and the list counts the rest ("3 + 340 other ships", "The most recently active
  shown"). A pilot quiet since before the event window (20,000 blocks) is missed in a crowded galaxy:
  the same as earlier demos. The call-sign list (the intro's "taken" hint) now comes from the
  `Registered` and `CallsignChanged` events, not a call per pilot. The 200 and 60 are guesses.
- **Running several local games at once** collided on forge's shared deploy record
  (`contracts/broadcast/Deploy.s.sol/31337/run-latest.json` and its recovery file in `contracts/cache/`),
  and then every `npm run local` refused to deploy. I moved the stale files aside. If it happens again:
  move `run-latest.json` and `cache/Deploy.s.sol/31337/run-latest.json.recovery.json` out of the way.
  Parallel sessions should share one local game, or `dev/local.js` could deploy with `--start-fresh`.

## 23. A UI inventory (Koda, 2026-12-22, `mockups/ui-inventory/`)

Koda asked for one page with every button, window and widget, plus a second section of the styles
abandoned since the last release, to judge whether there is a design language. There is no `dev`
branch; I took "the last release" as the tag `testnet-2026-11-19`, run from a throwaway worktree.
The pictures are taken from the running games by `orbiter-client/dev/harness/specimens.mjs` (plans in
`plans/`), and `build.py` writes the page. What it shows, briefly: two Settings panels that disagree
(controls and labels), three button families, the lit frame written three times (`glass.css`, the
title deck, the menu sheet), two window grounds (lit glass and the title's flat purple with scan
lines), no type or radius scale, and far more colors, radii, sizes and shadows than the release
(260 colors against 117), most of them not palette tokens. No changes made; these wait on Koda.

## 24. One design language, first round (Koda, 2026-12-22: "work with Fable to implement it")

Plan in `mockups/ui-inventory/plan.md` (from Fable's review of the inventory; Fable checked it before
building and reviewed the pictures after). Before and after, by role: the top of `mockups/ui-inventory/index.html`.
- **D1. One main action, the lit purple pill** (kit.css `.k-main` = glass.css `.g-main`, the title's
  Launch) on every menu: Make Trade, the yards' and armory's Fit, Send, Land, Order, siege and asteroid
  mains. **This reverses Koda's call of 2026-11-21** (the main took the menu's color with dark words
  because "the brand purple clashed with the menus' background"); the menus' inside is a quiet gray now
  and the purple sits well on every menu color pictured. Revert = kit.css `.k-main` alone.
- **D2. A menu's color is for headings, its icon, the current tab and the lit row, never buttons**
  (ui-guide section 11, color-guide). `.k-quiet` and the chat's input are lavender outlines. In Ranks
  the current tab is lit white, not gold, so gold rings mean only "you" there. Row hover is neutral.
- **D3. The title's Settings is the game's panel** (same tabs, same words: Normal, not Moderate;
  Off/Low/Medium/Full), with "Your ship (a preview)" now on the title too, and Close kept in reach.
- **D4. The title's panels sit on the menus' inside** (`--o8-inside`, palette.js `MENU_INSIDE`) instead
  of the flat `#280b4b`; on the title deck its buttons take the kit's two looks. The flat title, the
  intro and the labs keep theirs. The menu sheet keeps its own frame copy for now.
- **D5. The HUD's round buttons are the title's glass gem** in each button's color (rim-button.vue).
  Open or current ones light at the core.
- **D6. Tokens** in App.vue: radius and type-size scales, the glass edge and ink. Used where they
  matched exactly; the type scale isn't applied yet (12.5 → 12 would be visible).
- **Not in this round, Koda's to decide:** one card (the title's shine card is the pilot's ship; the
  selection card is everything's, and is the art he keeps) and whether a card returns to the hand on
  the HUD; bigger action words, as the release had; whether Settings and More's gray tints should be
  a touch more lavender (Fable); `.o8-pill`, Minerva's buttons, left as they are.

## 25. The intro in 3D (Koda, 2026-12-23: "sounds good, you can begin")

Koda's direction and four rounds of answers are in `mockups/intro-3d/README.md`; the split and the seam in
`mockups/intro-3d/build-plan.md`. Fable built the scene (`three/intro/`, viewer `/dev/intro-scene.html`) and
Minerva's screens (`intro-console`, `-scanner`, `-tv`, `-naming`, `-notice`, `minerva-screens.css`, viewer
`/dev/intro-screens.html`); Claude wrote the story (`intro-screen.vue`) and the plain version
(`intro-plain.vue`), joined them, and played both through as new pilots on the local chain (desktop in
software WebGL; phone at 390×844). The old SVG intro (intro-world, -vista, -pod, -balcony, -freeze, -wake) is gone.
- **I1. The room's layout changed from the mockup** (Fable): the door faces Minerva's terminal, so from the
  hallway the open door frames her screen; the light switch is between the TV and the desk; the hallway is
  a dead end with a NO EXIT sign.
- **I2. Words drafted with no approval step**, as Koda asked: the three "we need pilots" adverts, the
  welcome letters, the film list ("Need for Speed 142" and others), the boards and signs (LOANS, NOODLE,
  NUTRI PASTE…), and Minerva's new lines in `libs/intro.js` (`SAY`). The first words of `opening` and
  `lightsOn` are unchanged, so the recordings still match.
- **I3. The sponsor choice is a "Sponsor" tab** in the console, with Choose above each sponsor's fine print;
  the plate under Minerva opens it too. Before a choice, a pink "24-hour grace" pill.
- **I4. Skip intro goes to the next thing that needs you, then carries on** (hall → the reader; dark or no
  sponsor → the console's Sponsor tab, then straight to the job; with a sponsor → the job; the car → leaving;
  the freeze → naming). It never skips a transaction or the 4.5 s registration. Key: S.
- **I5. Minerva speaks inside her console** when it's open; the corner notice is for the room only.
- **I6. Parallax follows the pointer literally** (pointer right, scene right); `parallax: -1` flips it.
- **Rough, for a later pass:** the hand reads a little like a mannequin; the city is plain lit boxes; the
  lit room's door side is dim; the freeze can't be hurried by a click; the neon's red-pink sits near the
  game's attention pink (it's light in the world, not UI); on a 900-px-high screen the Sponsor columns
  need a scroll for the fine print. Real-GPU smoothness hasn't been checked (only software WebGL, 2–4 fps).
- **Fixed on the way:** the map never read `arrivalStage`, so the HUD's fade-in after waking didn't apply
  (from the arrival commit, 1fe551e).

- **The hand is drawn in ink** (Koda, 2026-12-23: first "I like the outline", then "oh, I like ink"): a near-black
  silhouette with a light lavender edge, like the title's crew. `?hand=outline` or `?hand=solid` still draws the others.

## 26. The title deck: a taller window, the pilot panel a hologram (Koda, 2026-12-23, built by Fable)

Koda: the window could be taller and the strip lower; the panel "just hangs" over the window; he liked it
as a hologram above the console in front of you; later, the light fan scaled with the panel as it switched on.

- **T1. The window is taller, the bottom strip lower** (`docs/mockups/observation-deck.py`: the sill down 50,
  the strip down 60; the frame SVG regenerated from it).
- **T2. The panel hangs from the console**, not the window: anchored above the console, straddling the sill,
  so it reads as nearer than the glass. A fan of light runs from the console's top edge to its lower edge.
- **T3. The fan is drawn in screen space**, not inside the panel, so the switch-on/off scale doesn't squash
  it: its base stays on the console, its top follows the panel's drawn edge every frame (dot, line, picture).
  It lost its faint stripes in the move (a plain gradient and a bright lip).
- **T4. Past about 1.95:1 the deck stops growing** and fades to dark at the sides (logo and buttons were cut off).
- **Koda, 2026-12-23: "the holograph effect on the title screen is now excellent."** Keep it as it is: the panel
  hung from the console over the sill, the fan drawn in screen space and following the panel's edge.
- **For Koda:** the panel covers the crew and the docked ship while it's up (a bigger gap or a smaller
  panel shows more); dark margins or cropping on ultrawide; the fan's strength; during the "line" phase the
  fan reaches up to the picture's mid-height (it could stay below the panel's final edge); the panel's
  scale cap (1.5); the side consoles didn't move.

## 27. The selection's menus: right is do, left is about it (Koda, 2026-12-23, while away)

Koda: things about the thing on the left, actions on the right, mirrored so it balances; the port is the most
important thing, so top right; Recruit is seldom used, so left; the ship gets Enter at a black hole and a
"go to" that opens the list. "Evaluate all of the popup menus... tweak anything you feel confident to tweak."

- **R1. Two columns** (`hud/ring-menu.vue`). Left: rename, owner/pilot, loadout, market page, recruit,
  name the star. Right: everything else. Left rows are mirrored (icon outside, words right-aligned, key on
  the left). Where a side has no room near the screen's edge, everything goes in one column on the other.
- **R2. The port leads the right column**, lit as the main row ("I.S.S. · port · 2 docked"), on planets and
  asteroids; it's no longer a chip under the ring. **The lit rim goes to the port, not the planet's own main
  action** (Colony, Claim...), which follows it unlit: one lit row per menu, as the style guide asks. If the
  planet's action should stay lit too, that's a one-line change.
- **R3. Your ship:** Jump, then Enter (only at a black hole: the star's own "traverse"), then Go to (opens
  the list of everything here). Loadout and Rename on the left. Enter and Go to have no number key.
- **R4. The station is an outline icon** wherever the menu pictures it (the bar's crumbs), as the ship is.
- **Checked:** planets with 1, 2, 4 and 6 moons (the row stays clear of the columns; it drops below the
  columns when it can't fit between them), a station, a moon, an asteroid, a belt section, the star, your
  ship. **Not seen:** Enter at a real black hole, and the one-column fallback at the screen's edge.
- **Also today:** the top-right strip is Title (power key), Settings, Help, Sieges, Ranks, Chat (Settings'
  "Back to title" moved there); the menus' light from Minerva's plate is the title's hologram fan (Fable),
  with the thin dashed tie line to the selection kept (Fable's call, easy to drop).

## 28. The black hole in 3D (Koda, 2026-12-23: "I bet we could do a cool one using ThreeJS", built by Fable)

- **B1. In the 3D system view only** (`three/bodies/black-hole.js`): a black shadow, a thin lavender-white
  photon ring, a purple (#af6fff) accretion disc brighter on the side turning toward you, its far half bent
  up over the top and a thin second image under the bottom. One sheet, one shader. At small sizes the ring
  stays at least a pixel and the disc is lifted. Phones and the Efficient setting keep the SVG portal.
- **For Koda:** it's the classic tilted view drawn facing you, though the map looks straight down (where a
  disc would be a plain ring); the disc spans about 3 radii (`OUTER` shrinks it), not yet seen in a real
  black-hole system's inner orbits (checked by flagging a star as a black hole in the page only); the galaxy
  map, the ring menu's art and the Enter animation still use the SVG portal, so the look changes between views.
- **Also:** the stage now makes a new star body when the "look" changes (star to hole, hole to star, another
  class), following 940f273.

## 29. The galaxy map: one button by the star, and wheeling in is a change of map (Koda, 2026-12-23)

- **B1. The chosen star's one move sits beside its hex**, in the ring menu's action row look: Jump (with
  the name and steps), Enter at the far side of the black hole you're at, a dim "Jump · out of range"
  past your range, and "Explore" on your own star (back in; first "System", renamed by Koda). It's up while the pointer is on the star or
  the button, lingering 0.45 s so the pointer can cross; on touch it stays while the star is chosen.
  A failed move shows "didn't go through" on it in pink.
- **B2. The card keeps the star's details but loses its buttons** (Jump, Enter, Cancel); a tap on empty
  space lets the star go. The footer's "Back to …" and "My ship" pills are gone: the plate's ship (and
  Space) now bring your star to the middle and choose it, so its "System" button is right there.
- **B3. Names and port badges hide below 60 px a cell**; the hint line under the title went.
- **B4. Wheeling in past the map's closest zoom** drops you into the system nearly all the way out
  (82% of the switch-over zoom, with a 0.32 s settle), your ship selected and its menu folded. Only the
  "System" button flies in to the system's zoom, also with your ship selected (the gamepad's B too).
  The ring menu stays down through the zoom out to the map and the zoom back in.
- **For Koda:** the old card's out-of-range line ("upgrade the engines at a shipyard") is kept in the card.

## 30. The jump stays on the map (Koda, 2026-12-23, built by Fable: 534320c)

- **B1. One map all the way through.** When the move is sent, the galaxy map is masked down to a window
  (480×360 top left at 1400×900; a band across the top on phones) with "From → To"; the camera frames the
  line, the Orbiter 8 spirals out of its orbit onto it, eases to about half way and creeps until the new
  system loads, then finishes. On arrival the window opens out over the new star, the map dives into it
  (1.3 s) and the system view carries the zoom down to your ship (5 s). The HUD returns at 60% of that.
- **B2. Direction.** The ship, the streaks and the systems' slide all turn to the heading on the map
  (`ui.jumpHeading`, `jumpAxis` in libs/jump-slide.js). Black holes from the map get the same window.
- **For Koda:** the window is top left, and the big ship can pass under it; the line's zoom is capped at
  1.8× the framing zoom; the new system no longer slides in (the map lands it); the speed handoff between
  the dive and the system zoom is close, not exact (`JUMP_LAND_MS`, `JUMP_LAND_ZOOM_MS`). On phones the
  transaction toast overlaps the window band.
- **Unverified:** real-time smoothness (seen as stills ~500 ms apart), a stalled jump, jumps from
  Minerva's terminal, reduced motion, and the 3D ship's path.

## 31. Heirloom was see-through, and a ship viewer (Koda, 2026-12-23)

- Heirloom's body faces pointed inward (its loft listed stations nose first); turned right side out.
- `#/ship-viewer` (dev only, under the title): any hull, turned by hand, with modes for finding holes.

## 32. A lived-in local world, saved and played again at will (Koda, 2026-12-23)

Koda: "I want to start building the local copy of a fleshed out world… lots of players spread around, maybe 30… or
100… a backup copy so if I go in and mess around and change the world, we can copy our expanded world back into
place at any time." Built in `orbiter-client/dev/worlds/` (its README has the commands): `npm run world -- grow lived`,
`WORLD=lived npm run local`, `npm run world -- save <name>`, `npm run world -- list`.

- **W1. A world is anvil's whole state** (`anvil_dumpState`), with the deployment, the contracts' identity and the
  pilot list, in `dev/worlds/<name>/` (gitignored). Each `WORLD=` start loads the saved copy, so what you did since is
  gone unless you `save` it. Saving over a name needs `--force`, and keeps the one replaced as `<name>.previous`.
- **W2. The call traces are dropped.** Anvil keeps a trace of every transaction with the called contracts' whole
  bytecode in each frame, about 250 KB a move: 98% of a dump (12 pilots' 1,000 moves made a 78 MB save). The game
  reads none of it, so dumps are streamed and stripped (receipts and logs stay; the client's event reads were
  checked after a load). The grower also stops and restarts its chain from its own stripped dump every 1,500 moves,
  or anvil's memory and the final dump would grow by gigabytes. The 100-pilot world saves in 18 MB.
- **W3. The world grows in the past.** A scan names a drand round about 4 s after the chain's time, and a round
  can't be proven before it's published, so the chain's clock must never run ahead of the real one (a world saved
  ahead would stall every scan until the clock caught up). The grower starts the chain 36 hours back
  (`anvil --timestamp`) and warps it forward 60 times faster than real time, never closer than 5 minutes to now;
  scans then name rounds already out and resolve at once. Buildings, growth, mining, restocks and sieges follow the
  warp. At the end the chain steps to now and is saved.
- **W4. A saved world catches up to now when started.** Anvil resumes at the saved time; the client times things
  by the real clock, so `WORLD=` steps the chain to now: what was under way since the save is finished (a world
  started a week later has had a week of growth and sieges). The other way, keeping its time, would show every
  timer wrong.
- **W5. Accounts:** anvil now makes 130 (its default mnemonic keeps 0–29 the same). You keep 0–4; the simulated
  pilots are 10–109. Your pilots are not in the world: you arrive as a new pilot. `?account=13` etc. shows the world
  as one of them. (`cost-bot.mjs` defaults to accounts 21 and 22: on a saved world those are simulated pilots.)
- **W6. Marked as simulated by name:** the contracts have no field for it, so call signs end in `.sim`
  (`Vesper.sim`), and `pilots.json` lists them with their roles. Ships are named plainly (Long Haul, Salt Line…).
  A badge in the client from that list would need client work: not done.
- **W7. Their savings are minted.** Growing, the admin takes the Credits contract's game role, gives each pilot
  savings by role (explorers 260–400k, builders 0.5–1.6M, miners 0.4–0.9M, traders 20–80k, raiders 0.5–0.8M) and
  gives the role back. It stands in for weeks of trading; the tuning, prices and timers are the game's own. So
  pilots on the leaderboard look rich.
- **W8. Roles, out of 100:** 22 explorers (outward along a bearing each, buying range, claiming 1 in 8 stars they
  find, naming some), 32 builders (a home 2–11 jumps out, built up the line from goods and colonists bought at Sol;
  some carry a railgun and fly home when besieged), 10 miners (asteroids, mining drones), 24 traders (Sol's ports,
  a third roaming to pilots' ports) and 12 raiders (Earth's weapons, sieges, claims, repairs). Five talk a lot.
- **W9. Alongside you:** `WORLD=lived PILOTS=30 npm run local` starts 30 of them at a person's pace (15 s a move),
  picking up their planets and sieges from the chain. Checked with 10 for a few minutes: about 70 moves a minute at
  `PACE_MS=4000`, none refused.
- **W10. Contracts changed:** `WORLD=` builds the contracts, compares each one's runtime bytecode hash (metadata
  stripped, so comments don't count) with the world's, and warns loudly, naming them, then starts anyway.

**The first world, `lived`** (100 pilots, 36 game hours at 60×, 48 minutes, about 50,000 moves): 9,881 stars
charted, 260 bodies claimed, 350 buildings started (87 Citadels, 78 Colonies, 55 Stations, 50 Ports, 10 Yards, 36
asteroid platforms and 34 mines, none at Armory yet), 24 sieges and 12 planets seized, 1,013 chat messages,
38,500 trades. Its busiest system is star 12, "Miras Folly II" (8 bodies), and Sol always has dozens of ships. 1,413
moves were refused: 1,333 were builders buying goods they couldn't pay for (fixed in `pilots.mjs` after the run:
they now buy what their credits allow); the rest are ordinary races (first-claim windows, a siege already laid).

**For Koda:**
- Chat may be too busy: 1,013 messages in a world, so the chat badge reads over a thousand. Turn the talkers
  down in `pilots.mjs` (`chat()`), or say how much you'd like.
- A world 36 game hours old has no Armories or Autofactories yet; `--hours 72` (about 1.5 hours to grow) would
  get further.
- This machine's DNS refused every name while this was built (its resolver, 192.168.8.230, answered REFUSED); the
  pilots reach drand through DNS over HTTPS instead. If it's still so, the game's own scans can't reach drand either.

## 33. Each corporation's ship in its colors (Koda, 2026-12-23)

- **B1.** First from the corporations' identity hues (libs/intro.js CORP_LOOKS); then, Koda: sage and teal
  too alike, one orange. Now Meridian (X) slate blue, navy panels, trim lit blue (and a lit strip down
  each side of its spine); Heirloom (Y) deep green, green-black panels, ivory trim; Longshot (Z) burnt
  orange, graphite panels, cream trim. Z's intro hue (teal, copper accent) is unchanged: say if the
  console and ads should turn orange too. In `LIVERIES`, three/ships/parts.js. The Orbiter 8 keeps its
  lavender; the engines' glow stays the game's lavender for every ship.
- **B2. An aesthetic pass** (Koda: "almost good... adjust for esthetic quality"). Heirloom's teal is brighter
  (`0x2f9c98`) and also paints the armor hump along its back, so from above it reads green and teal, not
  green with dark-teal wings; its panels and window glow went teal-black to tie the two together.
  Longshot's collector (the bowl inside its crescent) is graphite instead of glowing glass: it rendered a
  muddy brown that read as more orange, and now the ship is orange (capsule, ribs, engines), white (rim,
  spine) and graphite. Meridian's hull is a touch bluer (`0x8ea3d6`), further from the Orbiter 8's lavender.
- **For Koda:** a first pass to react to in the ship viewer (`#/ship-viewer`); engine glow per corp is an
  option if you want them further apart.

- **B3. Longshot's windows.** Koda: one great windshield on a ship that size looked wrong. Its glass band is
  now 10 rows of small panes over the capsule's front, following its curve into the taper, about one in
  six dark (a fixed scatter), the rest with a pale light (moonbeam.js `portholes`).

- **B4. Heirloom's ivory lines and visor: undone** (Koda didn't like them: the slits stood off the hull,
  the edge trims looked poor). Next: its "wings" as weapons platforms, a light chocolate brown as the
  complement, a new skin by Fable.

- **B5. Heirloom: weapons platforms and a three-color skin** (Fable, boba.js; `third` in `LIVERIES.Y`).
  The model did change for the new intent: the "wings" no longer hang 13 degrees, they are level gun decks
  (a gun wants a level deck and a clear sky), each with a dark neck between it and the core, a brown armor
  plate carrying three twin-gun turrets, and a dark magazine slung under it. From above the shape is the
  outline's own (level, a platform's tip sits about 1% further out than when it hung; nothing else moved).
  The skin: green core, teal platforms and spine, and a light chocolate brown (`0x8f6446`) for the lines:
  the collar, a belt behind the platforms and one across the stern, the stern plates, the deck plates, a
  ram on the nose tip. The windshield is gone: three rows of brown-rimmed portholes over the nose, set
  into the skin. The ivory edge strip went with the hang. **For Koda:** the porthole and turret sizes and
  the belts' places are first guesses.

## 34. Playing the lived world: slowdowns, ships at the sun, the clamp, Minerva's voice (Koda, 2026-12-23)

Koda played the lived world with 30 pilots along. Calls made while fixing what he found:

- **Background reloads at most every 8 s** (`sdk/src/client.js` MIN_TIME_BETWEEN_RELOADS_MS). The chain
  answered at once; the page was busy instead, reloading everything every 2 s because some pilot always
  moved. The player's own moves still reload at once. Another pilot's trade or siege at your star now shows
  up to 8 s late. Long tasks over 40 s went from 3.0 s to 1.0 s.
- **Where a ship sits:** the planet of its pilot's latest trade or siege move at that star since arriving,
  else a planet they own there, else the star. Claims and builds aren't read as events (that would be more
  reads every reload); owning the planet covers builders. The player's own ship still comes in at the star.
- **Ships already drawn keep their place** among a busy star's 20 unless another pilot is 600 blocks more
  recent. That's about 10 minutes at the local chain's 1 s blocks, longer on the testnet.
- **Places round an orbit come from each ship's id**, pushed apart only when too close. A ship never
  glides backwards: it slows down, or goes on round at 6° a second.
- **"One of your planets is under siege"** counts only the player's own planets (it counted the whole
  galaxy's sieges). The galaxy map still marks every siege.
- **The title's docking clamp** is fitted to each hull where it holds it. Laying ships flat wouldn't have
  helped: Longshot would rest on its wing tips, 1.6 short of the clamp.
- **Heirloom's turrets** are off until hulls show armaments (`createBobaHull({ guns: true })` keeps them).
- **Minerva's lines queue** rather than cut each other off (a 350 ms gap; a line waiting over 10 s is
  dropped). A chat broadcast in the intro is a soft ping, not "incoming transmission"; on the title it's silent.

## For Koda to decide (updated 2026-11-24)

Everything above that isn't listed here is answered, fixed or superseded, and marked where it was
asked. Answered since the last list: P3–P5 and the product id (D101–D105, D109), N10 (fixed
2026-11-19), and the HUD profile card's three rows on a phone (that card went with the HUD redesign,
2026-11-16).

**The Polkadot App** (details in `polkadot-direction.md`, "Still open")
- The phone session (P7): the game in the phone App and on `dot.li`, the signing prompt, the Pocket,
  your personhood status. Then the migration plan (milestone 7's last step).
- If the App can't draw a Scarcity NFT from our contract's `tokenURI`, D105 and D107 conflict.
- The local tag `testnet-2026-11-19` (X41), to push, and when to redeploy: the testnet doesn't have the
  new ship art yet (`ui-plan.md` section 15).

**Contracts and the economy**
- X1: the Federation's other income (parts at a Sol armory, repairs at a Sol yard) still burns; send it
  to the treasury too?
- X40: the joining guesses, all admin-settable: the names Corp X, Y and Z, the starter kit (3 Helium-3,
  2 Electronics), no cash, the 5,000 fee to switch corporation. (The debt is answered: D111, the
  cargo's loan, repaid from half the trading margin; to build.)
- Section 18: a new pilot can't mine until they sell (the starter cargo fills every hold). Intended as
  the first step, or should the card say "Sell cargo to make room"?
- Section 18's fix for reassigning the built-in drones mid-mining (see the to-dos): end mining, or
  have mining read the split when it stops?
- R10: an index by star in the contracts (or an indexer) once pilots number in the hundreds.
- X7: Planets keeps its name after Claims was split out (the plan says "Settlements").

**The UI and the map**
- X28: the port sign's dot is green, as you asked, but the color guide makes "good for you" yellow.
  Turn it yellow, or make green the "sell here" color everywhere? (`ui-plan.md` section 11 too.)
- **Shine** (`docs/mockups/shine/`, 2026-12-06): a mockup of the HUD and the trade menu relit in the
  style of a phone game you showed (lit double borders, jewels, sparkle), keeping our soft corners,
  purples and layout. Port and Shipyard sit two on a row. Not built: approve, change or drop it.
  Start with `compare.png`.
- **The desktop, third layout** (mock, 2026-12-08: `docs/mockups/shine/desk3.png`, `desk3-trade.png`; README
  in that folder). Built on `desktop.png` after Koda's notes: top row the world (map left, slim strip of
  bodies right, "55 objects" as a drawer pull under it), bottom row you (plate and tools left; Minerva,
  actions, card right). My calls: the hexagons hang off the map's bottom corner; the zoom rail lost its
  ship and rings stops; menus open against the right edge (Koda's idea) with the card and the world
  sliding left beside them, and a close button on the menu's head.
- **The HUD as a window** (mock, 2026-12-07: `docs/mockups/shine/hud2.png`, live in `hud2.html`; table in
  that folder's README). What the title lab suggests for the game: clear glass with a lit frame,
  Minerva's console bottom center (not her bar on the card), three tools either side of her on the window's bottom
  edge (Objects, Sieges, Ranks; Chat, Help, Settings), you top left with your ships hanging from the
  plate, a compact strip of bodies top right (no title: the map says Sol), the map bottom left, the
  actions and card bottom right, and ports showing their line. Second pass after Koda's notes (empty
  top left, strip too big, objects button to the bottom); the rest were my calls. Desktop only (Koda: phone later, simple). Would replace the style guide's S5–S7.
- **A new title screen, as a dev lab page: approved as a mockup** (Koda, 2026-12-06: "I'm happy with the
  title screen"; to be built in the same pass as the rest of the UI work, not before) (`#/title-lab`; stills and the story so far in
  `docs/mockups/shine/README.md`). From Koda's notes over several versions: a black screen where the
  logo wipes in, then a quick fade to the real title scene, unchanged (a sunrise intro was tried and
  removed); the logo small in a corner; Minerva's console at the bottom; the pilot's display switching on like an old television on
  the glass. Not wired to the game. **Changed on today's title too:** Earth is now the star map's planet
  art (Koda: "the planet should be right from game art"), which fixes its land spilling past the disc;
  its halo rings are gone. To consider, not built: the connect screen's ping-pong dot in this scheme.
  For later (Koda): a leaderboard reachable from this main menu.
- **The title on the observation deck, second pass** (section 21; `#/title-deck`, stills in
  `docs/mockups/title-deck/`): is it woven in now? Then calls K1–K14, these first: the console in the
  foreground on the floor's strip (K1, K2), every panel projected on the glass (K3), the display starting
  off (K4), the logo stepping up (K5), and whether the crew's slow shift of weight is still too much (K10).
  Koda likes the overlay enough to think of it as the game's HUD (pane, console, displays that switch
  on): to design next, with him.
- **The particle trail covers a planet's whole family** (Koda, 2026-12-06; noted in the style guide's
  section 11, not built): the planet, its moons and its stations each leave dots, whichever part is
  selected, and a dot starts smaller than its body.
- **The style guide** (`docs/style-guide.md`, 2026-12-06): the lit glass look as a design language:
  eleven principles, the corners, the frame, controls and their states, the card as a collectible,
  icons, motion, Minerva, and what's cheap to draw. Its section 15 lists the eight things it would
  change in `ui-guide.md` (S1–S8), to accept or strike one by one; section 17 its open questions.
  The desktop rebuilt from it: `docs/mockups/shine/desktop.png` (live: `desktop.html`).
- X22: the belt's look (the far band, the close rock field, Fable's asteroid and station art).
- X31: Sol's asteroid stations are "Ceres Station", "Vesta Station"…; invented names like the planets'
  stations instead?

**The intro** (sections 12–14 and 16)
- From the intro mockup's "Open, for you" (`mockups/intro/README.md`): the noir look (how dark, the rim
  light, the muted billboards), the size of Minerva's face in the console, the corporations' colors
  and logos, and whether 2c's dashed rings show only on a first visit.
- N8: waking literally over Earth (a camera move to Earth, or starting docked at the I.S.S.).
- The diorama's calls Z1–Z10; whether `.o8-pill` (the card drawer's look, Minerva's screens only)
  should spread further now that the game's menus use `hud/kit.css`; the city's motion (signs
  flickering, traffic drifting), left still for now.
- Body storage (section 16): F1–F4, and the scene itself; the 4–2 vape line is mine (F4).

**Minerva, her voice and her music**
- Her face, reworked by Fable (section 19): the 13 "Choices for Koda to review" in
  `archive/briefs/minerva-face-rework-changes.md`, the first six most of all: part 7 split (M2's
  answer), the crop at icon sizes, the new eyes, the cyan for Scanning, pink in her eyes, and Peer on
  the plate. Judge the motion in the lab (dev build, the title's "Minerva lab"); Fable saw only stills.
- Music (section 15): M2–M8 (M1 was yours), and her draft line on the Music page.
- The corporation database (section 17): D1–D7, and the brief's own list
  (`archive/briefs/corp-database.md`, "For Koda to review": names, hulls, focuses, the reconciliation,
  "Exploded: █").
- The voice lines still to record, and their draft wording (`voice-lines.md`).

## Open to-dos found while working (no decision needed)

- **Fittings for the corporations' ships** (Koda, 2026-12-23; later, not tonight). Meridian, Heirloom and
  Longshot show nothing fitted: they need their own shields, armor, weapons and the rest designed, as the
  Orbiter 8 has (three/ship-fittings.js). Heirloom's turrets are kept for it (`createBobaHull({ guns: true })`).
  Until then, `bodies/ship.js` shows nothing fitted on another corporation's hull.
- **The title mustn't keep a weak computer out of the game** (Koda, 2026-12-23; a note for later, nothing
  done yet). The title opens straight into 3D (the observation deck), and we don't know how demanding that is
  on low-end machines. If there's a low graphics mode, the way into the game must work in it: a weak or
  WebGL-less machine has to get past the title (to the flat title, say) and play in that mode. To settle:
  measure the deck on a slow machine, and decide what falls back, and when (no WebGL, a slow first second,
  the Efficient setting).
- **Reassigning the built-in drones doesn't stop mining** (section 18): `Repairs.assignDrones` leaves
  a mining run going at the old rate. For the next contract release.
- **Play the intro through in the browser on the testnet** (X41).
- **A real phone's keyboard over the dialogs** (T7) hasn't been checked.
- **The zoom at phone size** in the rebuilt top right (X5's clipped "−" was the old rail).
- **The body-storage (freezing) scene glitches on some browsers** (Koda, 2026-11-24; not yet
  reproduced). *(2026-12-23: that SVG scene is gone, replaced by the 3D freeze in `three/intro/freeze.js`; check whether the new one shows the same trouble on those browsers.)* It looked badly broken on Koda's phone, and on a friend's Linux machine in Brave. It
  looks right in Chrome and Firefox on Koda's PC and in the Polkadot App. We don't have screenshots,
  the phone's browser, or exactly what "glitched" looked like (flicker, black or white blocks, parts
  missing, stutter); get those first. Suspects in `intro/intro-freeze.vue`, most likely first:
  1. The whole SVG scales for 11 s (`.room`'s `push` animation), so every frame repaints all of it.
     Weak GPUs, and Linux browsers with GPU acceleration off (common with Brave), may tear or flicker.
  2. The frost crystals are a `<pattern>` tiled in very small units (0.34 × 0.3) under the glass's
     isometric matrix. Patterns under skews and fractional scales are where Chromium-based browsers
     differ most.
  3. Each smoke puff runs its own CSS transform on an SVG `<circle>` (`transform-box: fill-box`, over
     a gradient fill). Many layers come and go at once.
  4. The glass layers' opacity fades stack on top of each other.

  Ways to narrow it down: try it with `prefers-reduced-motion` on, which turns off the push and slows
  the puffs; if that fixes it, suspect 1 or 3. Look at `brave://gpu`. To test a fix for 1, scale a
  wrapper `<div>` instead of the SVG, or draw the room once into an image.
- **Limits for a crowded galaxy:** the system and the call-sign list are done (section 22). **Still open:
  the leaderboard** reads every pilot (`sdk/leaderboard.js` `readLeaderboard`, a call per pilot), in the
  HUD and now on the title too. The fix noted before stands: publish it from the newsroom's static feed
  (`newsroom/`), or cap the in-client read.
- **R12:** a scan the pilot declined to record isn't offered again until the page reloads (harmless).
- The UI plan's own open items are in `ui-plan.md` section 15; the Polkadot ones in
  `polkadot-direction.md`, "Still open".
- **The title is the observation deck, its view in 3D** (2026-12-21, at Koda's word). Calls made
  building it, for his eye: the camera looks down on the port from about 30°, the sun to the left and
  Earth low on the right; the ships round the sun are drawn nearly three times life size so they read; the
  corporations' ships lie flat at their pads (only the Orbiter 8 rolls belly in); a soft fill light from
  the window's side keeps the port from being a silhouette; a Polygon passes the window every 46 s.
  The flat title is kept at `#/title-flat` in dev builds. The harness's `click:Continue` presses the
  console's key and then the display's button.
- **The other ships in 3D** (Koda, 2026-12-21). All three are built in code from their outlines
  (`orbiter-client/src/three/ships/`; look at them on `/dev/stamps/fleet.html?ship=polygon`, `boba`,
  `moonbeam` with the dev server up; stills are `docs/mockups/ship-3d/fleet-*.png`). Koda liked the
  Polygon. They are in the title's view (with simple plumes) but not in the game: no fittings or docking. What the outlines
  don't show is invented: the Polygon in facets, the Boba rounded and armored with hanging mantles, the
  Moonbeam's crescent as a dished collector with ribs.
- **The three ships belong to the corporations and need names** (Koda, 2026-12-21). The old design
  names (polygon, boba, moonbeam) were sponsors' names and mean nothing now: polygon is X's ship, boba
  Y's, moonbeam Z's. `libs/corp-database.js` has draft names (Meridian, Heirloom, Longshot): "we can use those
  ship names for now" (Koda, 2026-12-21). The design keys in `sdk/src/ship-designs.js` are unchanged.
