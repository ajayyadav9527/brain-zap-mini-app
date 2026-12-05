# Brain Zap — Telegram Mini App

Brain Zap is a new, original puzzle clubhouse based on the video’s core idea: several short, language-light puzzles inside one home screen. It currently includes four playable modes:

- **Screw Drop:** remove a plank’s screws, match three in the toolbox, and avoid filling the tray.
- **Tap Away:** clear directional blocks only when their path to the edge is open.
- **Color Sort:** pour matching top balls into empty or matching tubes.
- **Fruit Merge:** drop fruit into a lane and combine equal fruit.

The hub also has local level progression, daily gifts, daily missions, a free coin wheel, cosmetic skins, and score challenges shared through Telegram. Telegram first/last name and the profile photo are read from the Mini App WebApp object when available; play works in a normal browser too.

## Build and verify

```sh
npm test
npm run build
```

The app has no runtime package dependencies. GitHub Pages serves the project root and the Sites static deployment uses `dist/`.

## Telegram setup

Publish the static URL, then register it as the bot’s Main Mini App/Menu Button in BotFather. This repository does not contain a bot token or change BotFather settings. Score challenges use Telegram’s share picker and do not send until the player chooses a recipient.

## Monetization status

Paid coin packs and rewarded-video rewards are intentionally inactive. Configure a Brain Zap publisher placement and a Telegram Stars backend before turning either on. The game never awards coins for a skipped or unverified ad, and its shop only spends coins earned in play.

## Reference

Inspired by the multi-puzzle hub described in [the supplied video](https://youtu.be/-q2GJmwNjbQ). Brain Zap uses original names, layout, colors, levels, and code; the video’s download and earnings claims are not used as product claims.
