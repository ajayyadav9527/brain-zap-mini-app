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

Brain Zap includes an optional Monetag rewarded-interstitial flow for 20 home-screen coins or three extra Screw Drop toolbox spaces. It loads only after a Telegram player taps **Watch ad**, sends a unique `ymid` and placement `requestVar`, and awards only when Monetag returns `reward_event_type: valued`. Monetag's promise can also resolve after an early close, so a plain resolved promise does not grant a reward. The app enforces a 60-second cooldown. Ads do not load in a normal web browser.

Brain Zap uses its own Monetag TMA main SDK zone (`12430617`) registered for `@BrainZapAjayBot`; it does not reuse another game's zone. These are local practice rewards, not cash or paid inventory. Monetag's default rewarded-event confirmation is used, but a Brain Zap-owned server postback is not configured, so this client-side reward flow is not tamper-proof. Telegram Stars purchases remain disabled until a Brain Zap payment backend is configured.

Adsterra is not integrated because the logged-in publisher dashboard provides website ad units and Smartlinks, but no Telegram Mini App SDK. No forced formats or Smartlinks are embedded in gameplay.

## Reference

Inspired by the multi-puzzle hub described in [the supplied video](https://youtu.be/-q2GJmwNjbQ). Brain Zap uses original names, layout, colors, levels, and code; the video’s download and earnings claims are not used as product claims.
