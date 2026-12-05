# Brain Zap system sheet

## Product

- **What it does:** A Telegram-first puzzle clubhouse with four playable modes: Screw Drop, Tap Away, Color Sort, and Fruit Merge.
- **Who uses it, how often:** Casual mobile players in short daily sessions; gameplay must stay legible and touchable at 320 px wide.
- **Stack / where markup lands:** Static HTML, CSS, and ES modules. GitHub Pages and a public OpenAI Site mirror. Telegram WebApp identity is optional; local play works without Telegram.
- **Moment of care:** When a Screw Drop toolbox gets crowded, the game explains why each remaining screw is blocked and offers one free undo before suggesting a clearly optional video reward.

## Route map

| route | job | layout family | shell | traffic |
|---|---|---|---|---|
| `/` | Start or resume a puzzle and reach the four modes | offset clubhouse board | yes | highest |
| `/?view=map` | Choose the next unlocked level | vertical path with level clusters | yes | high |
| `/?view=missions` | See daily goals and claim earned coins | task ledger with progress rows | yes | medium |
| `/?view=duel` | Make or accept a score challenge link | two-player score face-off | yes | medium |
| `/?view=shop` | Spend earned coins on board and fruit cosmetics | compact shelf | yes | low |
| `/?view=settings` | Sound, reduced motion, and account details | plain settings list | yes | low |
| `/?game=screw` | Remove exposed screws and keep the tray clear | wood board plus screw tray | no | high |
| `/?game=tap` | Clear directional blocks whose exit path is open | compact block field | no | high |
| `/?game=sort` | Sort each tube into one color | four-tube puzzle table | no | high |
| `/?game=fruit` | Drop and merge matching fruit | five-lane merge board | no | high |

**The shell:** Header holds the game mark, Telegram avatar or initials, level, and coin balance. A four-item bottom bar selects Play, Map, Missions, and Shop; Duel is reachable from the home play surface. On game screens the header reduces to level, moves, and exit, and the bottom bar hides. `aria-current="page"` marks the active destination.

**Build order:** home shell → each puzzle screen → map and level progression → missions/daily gift → duel links → cosmetics/settings.

## Component inventory

| component | named variants | budget | where used |
|---|---|---:|---|
| button | primary, secondary, icon | 3 | all screens |
| navigation item | current, idle | 2 | bottom bar |
| game tile | featured, compact | 2 | home |
| puzzle cell | empty, available, blocked, selected, completed | 5 | games |
| status message | info, success, error | 3 | games/forms |
| progress meter | level, mission | 2 | map/missions |
| modal | reward confirmation, pause | 2 | game flow |

## State matrix

| component | default | hover | focus-visible | active | disabled | loading | empty | error | selected |
|---|---|---|---|---|---|---|---|---|---|
| button | ✓ | pointer only | ✓ | ✓ | ✓ with reason | n/a | n/a | nearby message | n/a |
| navigation | ✓ | pointer only | ✓ | ✓ | n/a | n/a | n/a | n/a | current route |
| puzzle cell | ✓ | pointer only | ✓ | ✓ | blocked path explains why | n/a | level intro | board recovery action | ✓ |
| mission row | ✓ | pointer only | ✓ claim | ✓ | unearned reason | claim in place | first-run explanation | retry claim | claimed |
| reward modal | n/a | n/a | ✓ | confirm/cancel | confirm while busy | in-place | n/a | keep free play | chosen action |

**Contrast consequences:** disabled controls use a line-through or lock glyph and a visible reason, never opacity alone. Loading preserves button size and label while adding a spinner. Error text uses ink on a pale coral panel at 4.5:1 or better.

**Reachable states:** `?debug=empty`, `?debug=error`, and `?debug=loading` are test fixtures only; production controls do not expose debug toggles.

| screen | empty copy | action |
|---|---|---|
| missions | “Your board is clear. Finish any puzzle to start today’s goals.” | Play a puzzle |
| duel | “No challenge yet. Set a score and invite someone to beat it.” | Create a challenge |
| shop | “No cosmetics are unlocked yet. Earn coins by solving puzzles.” | Play a level |

## Density

- No data tables; level and mission lists use clear rows rather than cards.
- Long mode names wrap; Telegram names truncate to 18 characters with the full name available as title text.
- Game boards stay within the viewport; controls remain reachable above the safe-area inset.

## Gate checklist

- [x] All screens and modes have a one-line job.
- [x] Shell behavior is specified for play and puzzle screens.
- [x] Control variants are named and budgeted.
- [x] Focus, disabled, loading, empty, error, and selected states are specified.
- [x] Build order follows home traffic first.
- [x] No standout screen gets a separate visual system.
