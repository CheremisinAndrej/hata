# Hata: a flat-hunting monitor for Portugal (Greater Lisbon)

English · [Русский](README.ru.md)

A free, self-hosted bot for people buying a flat. Three times a day it collects listings from property
portals and from the portals' own alert e-mails, removes cross-portal duplicates, drops what does not fit,
works out the drive to the place you care about (a school, an office) and sends the **new** flats and
**price drops** to Telegram. It runs on GitHub Actions, so you need no server.

> The bot's messages and the swipe app are in Russian for now. Translations are welcome.

## What you get

- **Digest in Telegram**: one post per flat with photos, facts (price, m², €/m², garage, floor, lift,
  condition, minutes of driving), price history, a "good deal" note and a route link. 👍 keeps a flat,
  👎 hides it for everyone.
- **Swipe app** (a Telegram Mini App, optional): flats as cards, favourites for two people with a 💞
  match, a 0–100 rating, notes and viewing dates, a map, Street View, side-by-side comparison and an
  Excel export.
- **Extra data for favourites**: purchase taxes and mortgage payment (IMT, stamp duty, IMT Jovem),
  median sale prices from INE, what is nearby (OpenStreetMap), flood maps (APA) and low-flying aircraft
  (OpenSky).
- **Polite by design**: public pages and official APIs only, no login, robots.txt respected, one
  request every 6–10 seconds per site, and a source that answers 403/429 or a CAPTCHA is skipped, never
  worked around.

## Quick start

You need a GitHub account and a Telegram account. Everything below is free.

1. **Copy the repository.** Press **Fork** (or **Use this template**). A public repository has unlimited
   Actions minutes, but its run logs are public: they hold counters only, not your criteria or
   addresses. A private repository fits into the free 2,000 minutes a month.
2. **Create a bot.** In Telegram, message [@BotFather](https://t.me/BotFather): `/newbot`, choose a
   name, copy the token. Open your new bot and press **Start**.
3. **Find your chat id.** Open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and look
   for `"chat":{"id":123456789`. For two recipients, both press Start; list the ids separated by commas.
4. **Add the secrets.** In your repository: Settings → Secrets and variables → Actions → New repository
   secret:
   - `TELEGRAM_BOT_TOKEN`: the token from step 2;
   - `TELEGRAM_CHAT_ID`: the id from step 3;
   - `HATA_CONFIG`: your search. Copy [`hata.config.example.json`](hata.config.example.json), change
     the values and paste the whole JSON (see [Configure](#configure)).
5. **Enable the schedule.** Open the Actions tab and press "I understand my workflows, go ahead and
   enable them". Scheduled workflows stay off in a fork until you do.
6. **Try it.** Actions → **daily-digest** → Run workflow with `--test-telegram`: the bot sends a test
   message. Then run it with `--force`. The first pass reads every listing page and takes 20–40 minutes;
   later runs take a few minutes.

Optional extras, each switched on by its own secrets:

| What it adds | Secrets | Notes |
|---|---|---|
| Instant 👍/👎 buttons and the swipe app | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Free Cloudflare Workers plan. Create a token from the **Edit Cloudflare Workers** template, then run Actions → **bot-worker** |
| Flats from portals that cannot be read directly (Idealista, Supercasa, OLX…) | `IMAP_USER`, `IMAP_PASSWORD` | Save a search with e-mail alerts on each portal and filter the alerts into a mailbox folder called `hata`. Gmail needs an app password |
| Rush-hour driving times | `GOOGLE_MAPS_API_KEY` | Google Routes API; the free tier covers it at 50 routes per run. Without it: OSRM × `morningTrafficFactor` |
| Idealista's official API | `IDEALISTA_API_KEY`, `IDEALISTA_API_SECRET` | Request access at developers.idealista.com |
| A one-line plus and minus per flat written by Claude | `ANTHROPIC_API_KEY` | Paid. Without it a simple rule-based line is used |
| Street View inside the swipe app | `MAPS_EMBED_KEY` | Google Maps Embed API key restricted to your worker's address |

The [Russian README](README.ru.md) describes each of these step by step.

## Configure

All search settings live in one JSON. [`hata.config.example.json`](hata.config.example.json) lists every
field. On GitHub its content goes into the `HATA_CONFIG` secret; on your own machine into
`hata.config.json` (git-ignored). You may give only the fields that differ from the example.

| Field | Meaning |
|---|---|
| `destination` | Where you commute to: `name` (label on the map), `to` (the word after "N мин до …" in the bot's Russian text, e.g. `школы`, `работы`), `emoji`, and `lat`/`lon` (right-click in Google Maps to copy them) or an `address` to geocode |
| `criteria.minBedrooms` | 3 means T3 and bigger |
| `criteria.minBathrooms`, `minAreaM2`, `requireGarage` | Bathrooms, area, whether a garage is a must |
| `criteria.maxPrice`, `maxPriceNegotiable` | Your budget, and the ceiling up to which a flat is shown as "needs negotiation" |
| `criteria.preferredCommuteMin`, `hardCommuteMin` | The drive you want, and the limit beyond which a flat is dropped |
| `areas` | Municipalities, parishes and localities you accept (case- and accent-insensitive) |
| `searches` | Search pages on each portal, in the portal's own area slugs |
| `morningTrafficFactor` | How much slower the morning is than free flow (used without a Google key) |
| `imtJovem` | Apply the IMT Jovem exemption in the purchase costs |
| `contact` | A link to you for the User-Agent, usually your repository URL |

**Another Portuguese city:** change `destination`, `areas` and `searches`. The aircraft sampler
(`BBOX` in `src/planes.ts`) and the INE sale prices (`src/ine.ts`) are set up for Greater Lisbon and need
a code change elsewhere.

## Run it locally

```bash
# Node 22.13 or newer (the built-in node:sqlite is used)
git clone https://github.com/<you>/hata.git && cd hata
npm ci
cp .env.example .env                           # TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
cp hata.config.example.json hata.config.json   # your search
npm test                                       # unit tests on saved fixtures, no network
npm run dry-run                                # print the digest, send nothing
npm start                                      # send today's digest
```

More commands: `npm run test-telegram`, `npm run seed` (mark everything as seen without sending),
`npm run probe` (check which sources answer), `--only=imovirtual`, `--max-detail=20`, `--verbose`.
A launchd schedule for a Mac is in `scripts/launchd/`.

## How it works

```
adapters (Imovirtual, Casa Sapo, Trovit, Idealista API, e-mail alerts)
   │  polite HTTP: own User-Agent, robots.txt, 6–10 s between requests per site, cache
   ▼
SQLite (data/hata.sqlite) ─► cross-portal dedupe ─► criteria filter ─► drive time (OSRM or Google Routes)
   ▼
digest: facts from code + a plus/minus line ─► Telegram
   ▼
catalogue ─► Cloudflare Worker (KV) ─► buttons, swipe app, Excel export
```

- **Schedule.** Three digests a day, from 07:00, 13:00 and 19:00 Lisbon time. GitHub starts scheduled
  runs late or skips them, so the workflow fires every hour: the first run in a slot does the digest, the
  others exit in seconds. The morning digest always reports; the other two only when there is news.
- **State.** One SQLite file, kept in the Actions cache between runs.
- **Sources.** Imovirtual is the main one. From GitHub's datacentre addresses Casa Sapo and Trovit answer
  401/429, so they are only queried when you run the monitor at home. Portals behind bot protection are
  never scraped; their listings arrive through their own alert e-mails instead. The
  [Russian README](README.ru.md#источники)
  has the full table of what was probed.
- **Code map.** `src/adapters/` one file per source · `src/filter.ts` criteria · `src/dedupe.ts`
  duplicates · `src/geo.ts` geocoding and routing · `src/score.ts` rating · `src/costs.ts` taxes ·
  `src/telegram.ts` posts · `worker/` the Cloudflare Worker and the swipe app · `tests/` Playwright Test
  as a unit runner.

## Troubleshooting

| Symptom | What to do |
|---|---|
| Nothing arrives | Actions → daily-digest → the latest run → logs. In a fork, check that workflows are enabled |
| "Источники с ошибками: X (blocked: HTTP 429/403)" in the digest | The site limited access. It is skipped until the next run; nothing is worked around |
| `Telegram API error 400: chat not found` | Press Start in your bot, then read the chat id again |
| `settings: criteria.maxPrice: …` in the log | `HATA_CONFIG` is not valid: compare it with the example file |
| No driving time | `router.project-osrm.org` and `nominatim.openstreetmap.org` must be reachable, or add a Google key |
| Start from scratch | Delete `data/hata.sqlite` (on GitHub: Actions → Caches → delete `hata-state-*`) |

## Contributing

Issues and pull requests are welcome: a new source adapter, a translation, another region. Before a pull
request run `npx tsc -p .` and `npx playwright test`. New sources must follow the rules above: public
pages or official APIs, no login, robots.txt, rate limits, and "blocked" means skipped.

## License and disclaimer

[MIT](LICENSE). This project is not affiliated with any property portal. Follow each site's terms and
your local law. Tax and mortgage figures are estimates, not advice.
