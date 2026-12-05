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

## Rewarded ads

Brain Zap includes an optional Monetag rewarded-interstitial flow for 20 home-screen coins or three extra Screw Drop toolbox spaces. It loads only after a Telegram player taps **Watch ad** and awards only when Monetag returns `reward_event_type: valued`; skips, closed ads, and SDK failures award nothing. The app enforces a 60-second cooldown. Ads do not load in a normal web browser.

Brain Zap has its own Monetag TMA main SDK zone (`12430617`) registered for `@BrainZapAjayBot`. The SDK loads only after a Telegram player taps **Watch ad**, then uses Monetag's generated `show_12430617()` rewarded-interstitial API. A resolved rewarded-interstitial promise completes the local practice reward; rejected/failed requests award nothing. The app enforces a 60-second cooldown. These are local practice rewards, not cash or paid inventory. Postbacks are not configured, so this client-side reward flow is not tamper-proof. Telegram Stars purchases remain disabled until a Brain Zap payment backend is configured.

Adsterra is not integrated: its current publisher UI offers website ad units/Smartlinks and no Telegram Mini App SDK. No forced ads or Smartlinks are embedded in gameplay.

## Reference

Inspired by the multi-puzzle hub described in [the supplied video](https://youtu.be/-q2GJmwNjbQ). Brain Zap uses original names, layout, colors, levels, and code; the video’s download and earnings claims are not used as product claims.
