# Brain Zap commit sheet

## 1. Signature

The home board shows a real Screw Drop puzzle spilling into the mode list, so players can resume with one tap instead of reading a marketing screen.

## 2. Color

Full palette: mint-paper background `oklch(0.96 0.018 158)` (mean lightness target 0.92 across the screen), ink `oklch(0.24 0.035 255)`, coral `oklch(0.66 0.18 29)`, cobalt `oklch(0.52 0.16 255)`, and yolk `oklch(0.84 0.15 96)`. The palette comes from painted puzzle pieces and wood tools; it avoids both neon arcade dark and generic lavender gradients. The app is played on bright phones in daylight, so the field stays light and the board supplies the contrast.

## 3. Type

Display: Lilita One, a rounded slab-like game voice. Text: Nunito Sans, open and calm for rules and touch labels. The contrast is playful display against humanist text; Inter is rejected because the game needs a distinct physical character.

## 4. Grid break

The home’s featured puzzle board overhangs the left edge of the mode list and overlaps its first row by 18 px; the remaining modes form a short, varied list rather than an equal-card grid.

## 5. Motion budget

No scroll choreography. Puzzle pieces settle with a 150 ms transform/opacity transition; screen changes use a 160 ms opacity transition; pressed controls scale to 0.97 over 120 ms. `prefers-reduced-motion` removes movement and keeps state changes immediate.

## 6. Reflex check

- **a)** A casual puzzle app reflex is pastel rounded cards, oversized coins, and a symmetrical game grid.
- **b)** The reflex trying to escape that is a black neon arcade dashboard with mono labels and glows.
- **c)** Brain Zap uses a light mint paper field, dark ink rules, tactile screw/fruit shapes, one playable board as the home feature, and a short irregular mode list.

## 7. House tells broken

1. Near-black default is replaced with a daylit mint paper field.
2. Mono service labels are replaced with the same rounded display and readable text families used in the game.
3. Centered status-bar header is replaced with an avatar/level cluster that gives the play board the top edge.
