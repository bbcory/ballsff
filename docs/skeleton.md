# The players' skeleton

Decided Dec 23, 2026 for the animation overhaul (branch `claude/animations-overhaul`).

## Decision
**Keep the 25 joints exactly as they are (names, order, places) and add joints underneath them.** Nothing that exists moves,
so every body already made keeps working, and with the new joints at rest a player looks exactly as before.

| | Keep and add (chosen) | Replace with a new skeleton |
|---|---|---|
| New player bodies | Keep working as they are | Every body tied to its skeleton again |
| Recorded moves | Keep working | All converted again, twice (both sports) |
| Gear, hair, faces, tattoos | Untouched | Fitted again |
| Hands that grip a ball | Yes, with finger joints | Yes |
| Better shoulders | Yes, with a helper joint | Yes |
| Risk to the game | Low, can go in one part at a time | High, everything changes on one day |

Nothing on the list of what we want needs an old joint moved.

## What gets added

| Joints | Under | How many | When |
|---|---|---|---|
| Fingers: `th1 th2` (thumb), `ix1 ix2`, `md1 md2`, `rg1 rg2`, `pk1 pk2`, each with `p` / `n` | thumb under `hand`, the rest under `fing` | 20 | Now |
| `jaw`, `eyep`, `eyen` | `head` | 3 | Names kept for the players session, who own faces |
| `dltp`, `dltn` (the shoulder's own turn, like `twist` in the forearm) | `clav` | 2 | Only if a raised arm still pinches after the moves are fixed |
| `hemp`, `hemn` (shorts swinging) | `thigh` | 2 | Later. Moved by a small spring, never recorded |

- The order of the first 25 is a promise: new joints always go after them (25, 26, …).
- `fing` still turns the four fingers together, as it does now. The new ones bend on top of that.
- **No body file changes for fingers.** Both bodies use the same MakeHuman hand in the same pose, so which corner belongs to
  which finger is worked out once when the body loads. A body with no fingers to find just keeps the 25.

## Cost on a phone
- Memory for the graphics chip: 64 bytes a joint for each player and frame. Ten players with 45 joints is 29 KB a frame
  instead of 16 KB.
- Download: nothing. Fingers aren't recorded; a hand shape (relaxed, open, on the ball, fist, pointing) is a few numbers in
  the code and hands ease from one to the next.
- Work for the phone's main chip: 20 more small sums a player. Football has 22 men, so there only the ones near the camera
  should get fingers.
- These are worked out, not measured on an iPhone.

## Rules for everyone
- Moving, renaming or reordering one of the 25 breaks the bodies: agree it between the players and animation sessions first.
- Recorded files hold the 25 only.
