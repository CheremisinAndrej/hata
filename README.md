# Hata: a bot that hunts for a flat to buy in Portugal

English · [Русский](README.ru.md)

Three times a day Hata collects flats for sale from property portals and from the portals' own alert
e-mails, removes duplicates, drops what does not fit and sends only the **new** flats and **price drops**
to Telegram. For every flat it works out the drive to the place that matters to you: a school, an office,
the city centre.

The bot is free and runs on GitHub Actions, so you need no server and no computer left switched on. The
examples below are for Greater Lisbon; [another city](#another-portuguese-city) is set up the same way.

> The bot's messages and the swipe app are in Russian for now. Translations are welcome.

**Contents**

1. [What the bot does](#what-the-bot-does)
2. [What you need](#what-you-need)
3. [Setup in 8 steps](#setup-in-8-steps)
4. [Using the bot](#using-the-bot)
5. [Add-ons](#add-ons): instant buttons and the swipe app, portal e-mails, traffic, Idealista API, Claude, Street View
6. [All search settings](#all-search-settings)
7. [Another Portuguese city](#another-portuguese-city)
8. [Troubleshooting](#troubleshooting)
9. [For developers](#for-developers)

## What the bot does

- **A digest in Telegram.** One post per flat: photos, price, area, €/m², garage, floor and lift,
  condition, minutes of driving, price history, a "good deal" note and a route link. Under each post:
  👍 (keep), 🌟 (super like) and 👎 (never show again).
- **Searching as a couple.** There can be two recipients. When both like a flat, the bot tells both: 💞.
- **The swipe app** (optional): a Telegram Mini App with flats as cards, favourites, a 0–100 rating,
  notes and viewing dates, a map, Street View, side-by-side comparison and an Excel export.
- **Extra data for favourites:** purchase taxes and the mortgage payment, real sale prices in the area,
  what is nearby, flood zones, low-flying aircraft.
- **Polite to websites.** Public pages and official APIs only, no logging in. When a site answers with a
  block or a CAPTCHA, the bot skips it and works around nothing.

## What you need

- A [GitHub](https://github.com/signup) account (free).
- Telegram on your phone or computer.
- About 30 minutes for the required setup. No programming: everything happens in the browser.

The required part is free. So are the add-ons, except the summaries written by Claude.

## Setup in 8 steps

### Step 1. Copy the project

1. Sign in to GitHub and open this project's page.
2. Press **Fork** at the top right, then **Create fork**.

**You should see:** the page `github.com/<your-name>/hata`. Everything below happens there.

> Your copy is public: anyone can see the code, but your settings and keys live in "secrets" that nobody
> can read. The run logs are public too: they hold counters and the portals' search-page addresses (with
> the budget and area names), but not your destination or tokens. A public copy has unlimited GitHub
> Actions minutes.
>
> Switch on one protection right away: **Settings** → **Actions** → **General** → **Approval for running
> fork pull request workflows from contributors** → **Require approval for all external contributors** →
> **Save**. Then a stranger's pull request runs nothing in your copy without your consent.

### Step 2. Create a Telegram bot

1. In Telegram open [@BotFather](https://t.me/BotFather) and send `/newbot`.
2. Enter a name (anything, e.g. "Flats") and a username ending in `bot` (e.g. `flats_lisboa_bot`).
3. BotFather replies with a **token**: a string like `1234567890:AAE...`. Copy it and show it to no one.
4. Open your bot from the link in the same message and press **Start**. If two people will receive the
   digest, the second person opens the bot and presses **Start** too.

**You should have:** the token, and an empty chat with the bot.

### Step 3. Find your chat id

The chat id is the number of your chat with the bot. It tells the bot whom to write to.

1. Open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser, with your token in place of
   `<TOKEN>` (keep the word `bot` before it).
2. Find `"chat":{"id":123456789` in the text. The number after `"id":` is your chat id.

**If the page shows `{"ok":true,"result":[]}`:** send the bot any message and reload the page.

With two recipients the page shows two different numbers. Write both with a comma: `123456789,987654321`.

### Step 4. Describe what you are looking for

The search settings are one piece of text in JSON format. Take the example and change the values.

1. In your copy open [`hata.config.example.json`](hata.config.example.json), press **Copy raw file** (the
   two squares above the text on the right) and paste the text into any editor, such as Notepad.
2. Change the values to the right of the colons. Leave the quotes, commas and brackets as they are.

```json
{
  "destination": {
    "name": "School",
    "to": "школы",
    "emoji": "🏫",
    "lat": 38.7253,
    "lon": -9.15,
    "address": "Praça do Marquês de Pombal, Lisboa, Portugal"
  },
  "criteria": {
    "minBedrooms": 3,
    "minBathrooms": 2,
    "minAreaM2": 90,
    "requireGarage": true,
    "maxPrice": 400000,
    "maxPriceNegotiable": 420000,
    "preferredCommuteMin": 20,
    "hardCommuteMin": 35
  },
  "areas": ["Lisboa", "Amadora", "Oeiras", "Odivelas"],
  "searches": {
    "imovirtual": ["lisboa/lisboa", "lisboa/amadora", "lisboa/oeiras", "lisboa/odivelas"]
  },
  "imtJovem": false,
  "contact": "https://github.com/<your-name>/hata"
}
```

What each field means:

| Field | What to enter |
|---|---|
| `destination.name` | The label of your point on the map: "School", "Office" |
| `destination.to` | The word that ends the bot's Russian phrase "14 мин до …" ("14 min to …"): `школы` (school), `работы` (work), `центра` (centre) |
| `destination.lat`, `lon` | The point's coordinates. In Google Maps right-click the place (long-press on a phone) and pick the top line with two numbers: the first is `lat`, the second `lon`. Use a dot for decimals |
| `criteria.minBedrooms` | Fewest bedrooms: `3` means T3 and bigger |
| `criteria.minBathrooms`, `minAreaM2` | Fewest bathrooms, and the area in m² |
| `criteria.requireGarage` | `true` when a garage is a must, otherwise `false` |
| `criteria.maxPrice` | Your budget in euros, no spaces |
| `criteria.maxPriceNegotiable` | Up to this price a flat is still shown, marked "needs negotiation" |
| `criteria.preferredCommuteMin` | The drive you would like, in minutes |
| `criteria.hardCommuteMin` | The limit: flats further away are dropped |
| `areas` | Where to look: names of municipalities and parishes in Portuguese. A municipality's name covers all of it |
| `searches.imovirtual` | The same places as Imovirtual addresses: `district/municipality` in lower case. See [Another city](#another-portuguese-city) for how to find them |
| `imtJovem` | `true` if you are 35 or younger and this is your first home: taxes are worked out with the exemption |
| `contact` | The address of your copy of the project. The bot gives it to websites so that a site owner can reach you |

You may leave the example's other fields alone or delete them: the example's values are used. The full list
is in [All search settings](#all-search-settings).

**Check the text:** paste it into [jsonlint.com](https://jsonlint.com) and press Validate. A green message
means the brackets and commas are in place.

### Step 5. Add three secrets

Secrets are GitHub's protected storage: once saved, nobody can read the value, not even you.

1. In your copy open **Settings** → **Secrets and variables** on the left → **Actions**.
2. Press **New repository secret**, enter the name and the value, press **Add secret**. Do it three times:

| Name | Secret |
|---|---|
| `TELEGRAM_BOT_TOKEN` | the token from step 2 |
| `TELEGRAM_CHAT_ID` | the chat id from step 3 |
| `HATA_CONFIG` | the whole settings text from step 4 |

**You should see:** three rows under **Repository secrets**. Type the names exactly, in capitals.

### Step 6. Switch the runs on

1. Open the **Actions** tab of your copy.
2. Press the green button **I understand my workflows, go ahead and enable them**.
3. On the left pick **daily-digest**, **telegram-buttons** and **planes** in turn. If a yellow bar "This
   scheduled workflow is disabled" appears at the top, press **Enable workflow** in it.

GitHub keeps the schedule off in a copy of a project until you switch it on.

### Step 7. Test the link to Telegram

1. **Actions** → **daily-digest** on the left → **Run workflow** on the right.
2. In the arguments field replace `--force` with `--test-telegram` and press the green **Run workflow**.
3. Reload the page after a minute: the run should show a green tick.

**You should see:** a test message from the bot.

**If the run shows a red cross:** open the run → **run** → the **Run monitor** step and read the last
lines. Common causes are listed under [Troubleshooting](#troubleshooting).

### Step 8. The first search

Press **Run workflow** again, this time with `--force`.

The first pass reads the page of every matching listing with a 6–10 second pause, so it takes 20–40
minutes. At the end the bot sends everything that fits right now, which can be several dozen posts. Later
runs take a few minutes and send only what is new.

> Would you rather not receive everything already on the market? Run with `--seed` instead of `--force`:
> the bot marks the current listings as already shown and from then on sends only new ones.

Done. From here the bot works on its own.

## Using the bot

**Schedule.** Three digests a day: morning (after 07:00 Lisbon time), afternoon (after 13:00) and evening
(after 19:00). The morning one always arrives, even with nothing new: it reports on the sources. The other
two arrive only when there is news. GitHub starts jobs late, sometimes by an hour or two; that is normal.

**What is in a digest.** Flats come in groups: 🆕 new, 📉 price drop, ❓ check manually (the garage,
bathrooms or price could not be read). The last line lists sources that did not answer.

**Buttons under a post.** 👍 adds the flat to favourites. 🌟 is a super like: a separate "must see" list.
👎 removes the flat for good and deletes its post for every recipient.

**Commands.** `/fav` favourites, `/super` super likes, `/export` the Excel table, `/app` the swipe app,
`/help` a reminder. The same actions are on the buttons at the bottom of the chat.

> Without add-on A (Cloudflare) the buttons act at the next run on GitHub, every few hours, and there is no
> swipe app. With it the buttons answer within a second.

**Send now:** Actions → daily-digest → Run workflow → `--force`.

**Stop the bot:** Actions → daily-digest → the **⋯** button on the right → **Disable workflow**.

**Change the criteria:** Settings → Secrets and variables → Actions → the pencil next to `HATA_CONFIG` →
paste the whole new text.

### The swipe app

The menu button «🏠 Свайпы» to the left of the message field (or `/app`) opens every flat sent so far as
cards, Tinder-style. Tap a photo's left or right side to browse photos. Drag the card right to like it
(same as 👍), up to super like it (🌟), left to reject it (same as 👎: the post disappears from the chat
for both of you). ↩ brings the last card back. Matching flats come first, then "check manually", shortest
drive first.

There are three tabs:

- **🏠 Новые** (new): flats you have not judged yet.
- **⭐ Избранное** (favourites): a second round over what either of you liked, best rated first, showing
  who liked what. Right keeps the flat, up marks it "must see", left removes it from your own favourites
  only. The ◀ ▶ arrows browse without deciding. Filters: 💞 liked by both, ✅ meets every criterion.
  Each card has a shared status, a note, a viewing date (with an "add to Google Calendar" link), a
  "sent to the agent" mark and a one-tap share of the listing link.
- **🏆 Рейтинг** (rating): the list by score, a map of the favourites, a comparison of 2–4 flats and the
  Excel export.

The page and its API live in the same Cloudflare Worker; only the recipients in `TELEGRAM_CHAT_ID` get
in (Telegram's signature is checked).

### Rating and the table

Every flat gets a score out of 100 (`src/score.ts`): price 25 (full marks 60k under budget, zero at the
"needs negotiation" ceiling), drive 25 (10 minutes or less is full, the hard limit is zero), area 15 (the
minimum earns 3, 40 m² more earns all), €/m² against the local median 15 (20% cheaper is full, 20% dearer
is zero), condition 10, comforts 10 (3+ bathrooms, lift, balcony or terrace, storage room, air
conditioning, pool or gated complex, en-suite; found in the listing text). Unknown values get a middle
score. The breakdown is shown on the card.

`/export` sends an Excel file with all favourites: each person's verdict, the score and its breakdown,
area, address, price and its history, €/m² and the gap to the local median, bedrooms, bathrooms, garage,
floor, lift, condition, year built, energy class, comforts, drive, days on the market, things to check,
links to the listing, the route and other portals, taxes and the mortgage payment, plus status, viewing
date and notes.

### Data for favourites

- 💞 When both of you like a flat, the bot tells both. Once per run you get news about favourites: cheaper,
  not seen on the sites for 3 days (taken down), on sale again.
- 💶 Purchase costs (`src/costs.ts`): IMT by the 2026 tables, with the IMT Jovem exemption when
  `"imtJovem": true`, stamp duty on the price and on the loan, registry fees, the monthly mortgage payment
  and the condominium fee when the listing states it. An estimate: non-resident rates and bank fees are
  not included.
- 📊 INE sale prices (indicator 0012234, median €/m² over 12 months, Greater Lisbon, refreshed weekly,
  CC-BY): how far the asking price is above or below real sales in the area.
- 📍 What is nearby (OpenStreetMap, Overpass API): station, supermarket, pharmacy, park, playground, as the
  crow flies; favourites with an exact address only, up to 20 flats per run.
- 🌊 Flooding (APA maps under Directive 2007/60/EC): inside a flood extent, or within 500 m of an area of
  significant risk. Maps exist only for risk areas, so "not on the maps" is no guarantee.
- ✈️ Low aircraft (OpenSky Network, open API): the `planes` workflow samples the sky over Greater Lisbon
  for an hour a day and keeps aircraft below 1,200 m for 14 days. For a flat with an exact address: how
  many tracks per hour passed lower than 1 km within 1 km of it, and the lowest one. Shown after 3 hours
  of observation.
- 🚶 "Погулять" (walk around), on the map and on the card, shows Street View around the flat. With the key
  from [Street View inside the app](#f-street-view-inside-the-app) it opens inside the swipe app.

## Add-ons

Each add-on is switched on by its own secrets (step 5). Any order; all are optional.

| | What it adds | Cost |
|---|---|---|
| [A](#a-instant-buttons-and-the-swipe-app-cloudflare) | Buttons answer at once; the swipe app appears | free |
| [B](#b-portal-e-mails-idealista-supercasa-and-others) | Flats from Idealista, Supercasa and other portals that cannot be read directly | free |
| [C](#c-driving-times-with-traffic-google) | Driving times with the morning rush | free within Google's allowance |
| [D](#d-idealistas-official-api) | Searching Idealista through its official API | free, needs an application |
| [E](#e-a-plus-and-a-minus-from-claude) | A "plus and minus" line for each flat | paid, cents a day |
| [F](#f-street-view-inside-the-app) | Street View inside the swipe app | free |

### A. Instant buttons and the swipe app (Cloudflare)

A small program on Cloudflare Workers answers button presses at once and serves the swipe app. The free
plan is enough.

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) (the Free plan, no card needed).
2. **Account ID.** Open **Workers & Pages** in the dashboard: copy the value from the **Account ID** box on
   the right.
3. **API token.** The profile icon at the top right → **My Profile** → **API Tokens** → **Create Token** →
   press **Use template** on the **Edit Cloudflare Workers** row → under **Account Resources** choose your
   account, under **Zone Resources** choose **All zones** → **Continue to summary** → **Create Token**.
   Copy the token: it is shown once.
4. Add the GitHub secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`.
5. Actions → **bot-worker** → **Run workflow**.

**You should see:** a green tick on the run, a «🏠 Свайпы» button to the left of the message field in the
bot's chat, and buttons under posts answering at once. Cards appear in the swipe app after the next digest
(or right away: daily-digest → Run workflow → `--catalogue`).

### B. Portal e-mails (Idealista, Supercasa and others)

Many portals are protected against automated reading, and the bot leaves them alone. But they send
e-mails about new listings for a saved search. The bot reads those e-mails from a separate folder of your
mailbox (read-only) and adds the flats to the same digest.

1. **A Gmail app password.** Turn on 2-Step Verification in your Google account, open
   [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), create a password named
   "hata" and copy its 16 letters (without spaces). This is a separate password that only lets a program
   read mail; the bot never learns your main password.
2. **Saved searches.** On each portal (Idealista, Supercasa, Casa Sapo, OLX, RE/MAX, ERA, Century 21, Zome,
   KW) set up a search with your filters, save it and turn on e-mail alerts: "instant" or "daily".
3. **A Gmail folder.** Settings → **Filters and Blocked Addresses** → **Create a new filter**. In "From"
   paste:
   `idealista.pt OR idealista.com OR supercasa.pt OR imovirtual.com OR casa.sapo.pt OR remax.pt OR era.pt OR century21.pt OR trovit.pt OR zome.pt OR kwportugal.pt OR custojusto.pt`
   → **Create filter** → tick "Skip the Inbox" and "Apply the label" → **New label** `hata`.
4. Add the GitHub secrets `IMAP_USER` (your Gmail address) and `IMAP_PASSWORD` (the 16 letters from item 1).

The bot reads the last day's e-mails. Alerts usually lack bathrooms and garage, so such flats land in
"check manually" more often. Another mail provider: add the secret `IMAP_HOST` and, if the folder has a
different name, `IMAP_FOLDER`.

### C. Driving times with traffic (Google)

Without a key the time is the free-flow drive multiplied by `morningTrafficFactor` (1.5). With a key Google
works out the drive with traffic at 08:15 on a weekday.

1. Open [console.cloud.google.com](https://console.cloud.google.com) and create a project (any name).
   Google will ask you to attach a billing account with a card.
2. **APIs & Services** → **Library** → find **Routes API** → **Enable**.
3. **APIs & Services** → **Credentials** → **Create credentials** → **API key**. Click the new key →
   **API restrictions** → **Restrict key** → tick only **Routes API** → **Save**.
4. **Cap the usage:** **APIs & Services** → **Routes API** → **Quotas & System Limits** → set the
   requests-per-day limit to `150`. The bot makes at most 50 requests per run, three runs a day.
5. Add the GitHub secret `GOOGLE_MAPS_API_KEY`.

Google gives 5,000 such requests a month free; 150 a day stays inside that. After you add the key the bot
recomputes the drive for every flat, 50 per run; until a flat's time is known, it waits and is not sent.

### D. Idealista's official API

1. Fill in the form at [developers.idealista.com/access-request](https://developers.idealista.com/access-request).
2. Idealista replies by e-mail with two values, an **Apikey** and a **Secret**. The reply takes days or
   weeks, and sometimes never comes.
3. Add the GitHub secrets `IDEALISTA_API_KEY` and `IDEALISTA_API_SECRET`.

The bot runs one search a day around your point and stays inside the monthly allowance. Until you have a
key, Idealista flats arrive through e-mails (add-on B).

### E. A plus and a minus from Claude

With an [Anthropic API](https://console.anthropic.com) key (the secret `ANTHROPIC_API_KEY`) Claude writes
a short "plus and minus" line for each new flat from the listing text. This costs money: cents a day.
Without a key a simple rule builds the line from the facts, and everything else works the same.

### F. Street View inside the app

Without a key "🚶 Погулять" opens Google Maps. With a key Street View opens inside the swipe app, with a
"← К карточке" (back to the card) button. It needs add-on A and a Google Cloud project (as in C).

1. **APIs & Services** → **Library** → **Maps Embed API** → **Enable**. This API is free.
2. **Credentials** → **Create credentials** → **API key** → click the key:
   - **Application restrictions** → **Websites** → add your bot's address with a star at the end:
     `https://hata-bot.<your-subdomain>.workers.dev/*`. The address is shown in the Cloudflare dashboard:
     Workers & Pages → hata-bot.
   - **API restrictions** → **Restrict key** → only **Maps Embed API**.
3. Add the GitHub secret `MAPS_EMBED_KEY` and run Actions → **bot-worker** → Run workflow.

This must be a separate key: the app's page can see it. Never put the Routes key here.

## All search settings

The settings live in the `HATA_CONFIG` secret (on your own computer, in the file `hata.config.json`).
Fields you leave out are taken from [`hata.config.example.json`](hata.config.example.json).

| Field | Meaning |
|---|---|
| `destination.name`, `to`, `emoji` | The point's label on the map, the word after "N мин до …", the map icon |
| `destination.lat`, `lon` | The point's coordinates. Set both to `null` and the bot finds the point from `address` |
| `destination.address` | The point's address (used for geocoding and for the Idealista API) |
| `criteria.minBedrooms` | 3 means T3 and bigger |
| `criteria.minBathrooms`, `minAreaM2`, `requireGarage` | Bathrooms, area, whether a garage is a must |
| `criteria.maxPrice`, `maxPriceNegotiable` | The budget, and the "needs negotiation" ceiling |
| `criteria.preferredCommuteMin`, `hardCommuteMin` | The drive you want, and the limit beyond which a flat is dropped |
| `areas` | Municipalities, parishes and localities you accept (case and accents do not matter) |
| `searches.imovirtual` | Imovirtual search pages: `district/municipality` |
| `searches.casasapo`, `trovit` | Other portals' search pages. They are not queried from GitHub and matter only when you run the bot on your own computer |
| `morningTrafficFactor` | How much slower the morning is than free flow (used without a Google key) |
| `imtJovem` | Work out taxes with the IMT Jovem exemption |
| `contact` | A link to you for the websites, usually the address of your copy |

Fine tuning through extra secrets (all optional): `MAX_MANUAL_ITEMS` (how many "check manually" flats per
digest), `GOOGLE_MAX_CALLS` (Google requests per run, 50 by default), `MORTGAGE_SHARE`, `MORTGAGE_RATE`,
`MORTGAGE_YEARS` (mortgage: 0.8 of the price, 0.032 a year, 30 years), `IDEALISTA_RADIUS_M`,
`IDEALISTA_MONTHLY_QUOTA`. For a secret to reach the bot, its name must be listed in the `env` block of
`.github/workflows/daily.yml`.

## Another Portuguese city

Change three things in the settings:

1. **`destination`**: your point.
2. **`areas`**: your city's municipalities and parishes, e.g. `["Porto", "Matosinhos", "Maia", "Vila Nova de Gaia"]`.
3. **`searches.imovirtual`**: open [imovirtual.com](https://www.imovirtual.com), search for flats for sale in
   the municipality you want and look at the page address:
   `https://www.imovirtual.com/pt/resultados/comprar/apartamento/porto/matosinhos`. You need the part after
   `apartamento/`: `porto/matosinhos`. One entry per municipality.

Two things are set up for Greater Lisbon only and need a code change elsewhere:

- ✈️ **Aircraft** (`BBOX` in `src/planes.ts`). In another region switch the job off: Actions → planes → ⋯ →
  Disable workflow.
- 📊 **INE sale prices** (municipality codes in `src/ine.ts`): the line is simply not shown.

The schedule follows Lisbon time, which is the same across mainland Portugal.

## Troubleshooting

Open the log first: Actions → daily-digest → the latest run → **run** → the **Run monitor** step.

| What you see | What to do |
|---|---|
| Nothing arrived in the morning and there are no runs in the list | The schedule is off: step 6. GitHub also switches the schedule off after 60 days without changes in your copy: open Actions and enable it again |
| `settings: add the HATA_CONFIG repository secret` | The `HATA_CONFIG` secret is missing: step 5 |
| `settings: criteria.maxPrice: …` or `Unexpected token` | A mistake in the settings text: check it on jsonlint.com and compare it with the example |
| `Telegram API error 401` | A wrong bot token in `TELEGRAM_BOT_TOKEN` |
| `Telegram API error 400: chat not found` | You did not press Start in the bot, or `TELEGRAM_CHAT_ID` is wrong |
| The digest says «Источники с ошибками: X (blocked: HTTP 429/403)» | The site limited access. The bot skips it until the next run and bypasses nothing |
| Flats show «🚗 ?» instead of a time | The routing service did not answer, or Google's daily cap is used up: times are filled in over the next runs |
| The driving time looks wrong | Without a Google key, tune `morningTrafficFactor`; add-on C is more accurate |
| Buttons under posts keep "spinning" | That is how the mode without Cloudflare works. Install add-on A |
| The swipe app is empty | The catalogue is refreshed after a digest: daily-digest → Run workflow → `--catalogue` |
| `__NEXT_DATA__ not found` or "0 listings" for a source | The site changed its layout: the code needs a fix, please open an issue |
| I want to start from scratch | Actions → Caches (bottom left) → delete the `hata-state-*` entries |

## For developers

### Run it on your own computer

```bash
# Node 22.13 or newer (the built-in node:sqlite is used)
git clone https://github.com/<you>/hata.git && cd hata
npm ci
cp .env.example .env                           # TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
cp hata.config.example.json hata.config.json   # your search settings
npm test                                       # tests on saved pages, no network
npm run dry-run                                # print the digest, send nothing
npm start                                      # send the digest
```

| What | Command |
|---|---|
| A test message to Telegram | `npm run test-telegram` |
| Send today's digest again | `npm start -- --force` |
| One source only | `npm run dry-run -- --only=imovirtual` |
| At most N listing pages per site | `npm run dry-run -- --max-detail=20` |
| Mark the current listings as already shown | `npm run seed` |
| Check which sources answer | `npm run probe` |
| Verbose logs | add `--verbose`; logs go to `logs/` |

From a home address Casa Sapo and Trovit answer too. A launchd schedule for a Mac:
`./scripts/launchd/install.sh` (07:45, 13:45 and 19:45); stop it with `./scripts/launchd/uninstall.sh`.

### How it works

```
adapters (Imovirtual, Idealista API, e-mail alerts; Casa Sapo and Trovit from home)
   │  polite HTTP: own User-Agent, robots.txt, 6–10 s between requests per site, cache
   ▼
SQLite (data/hata.sqlite) ─► cross-portal dedupe ─► criteria filter ─► drive time (OSRM or Google Routes)
   ▼
digest: facts from code + a plus/minus line ─► Telegram
   ▼
catalogue ─► Cloudflare Worker (KV) ─► buttons, swipe app, Excel export
```

- **Facts** (price, m², €/m², garage, floor and lift, condition, minutes of driving) are collected by
  code, so a language model cannot invent them. The plus and minus line is written by Claude from the
  extracted fields and the listing text only, or by a simple rule without a key.
- **New** means this flat, counting its duplicates on other portals, has not been sent to you before.
  **Price drop** means the price is below the one you were told.
- **Duplicates:** the same address (or coordinates within about 150 m) with area and price within 3%.
- **Schedule.** The workflow fires every hour because GitHub starts scheduled runs late or skips them: the
  first run in a slot (07–13, 13–19, 19–24 Lisbon time) does the digest, the others exit in seconds. A
  failed digest is retried once per slot.
- **State.** One SQLite file, kept in the Actions cache between runs.
- **Workflows.** `daily-digest` search and send · `telegram-buttons` sync button presses every 3 hours ·
  `bot-worker` deploy to Cloudflare · `planes` aircraft once a day · `ci` types and tests on every push ·
  `dry-run` and `probe-sources` by hand.
- **Code map.** `src/adapters/` one file per source · `src/filter.ts` criteria · `src/dedupe.ts`
  duplicates · `src/geo.ts` geocoding and routing · `src/score.ts` rating · `src/costs.ts` taxes ·
  `src/telegram.ts` posts · `worker/` the Cloudflare Worker and the swipe app · `tests/` Playwright Test
  as a unit runner, no browser.

### Sources

Probed on 2026-10-06 with plain requests from GitHub Actions servers.

| Source | Reachable | How | Notes |
|---|---|---|---|
| **Imovirtual** | ✅ stable | `__NEXT_DATA__` JSON in the HTML + the listing page | The main source. C21, Zome, ERA, RE/MAX and others post here too |
| CustoJusto | ⛔ robots.txt | — | The site answers, but robots.txt disallows its search pages: the adapter is written and tested, and switched off |
| **Idealista** (official API) | 🔑 with a key | Search API v3.5 | Add-on D |
| **Casa Sapo** | ✅ from home / ❌ from GitHub | HTML cards + the listing page | Blocks datacentre addresses (429) |
| Supercasa | ⚠️ blocked | — | Cloudflare, 429. Use its e-mail alerts |
| OLX | ⚠️ blocked | — | Answered twice, then 403. Its flats mostly lead to Imovirtual (same group) |
| **Trovit** | ✅ from home / ❌ from GitHub | cards + JSON-LD | An aggregator; links are shown, not opened |
| RE/MAX, Century 21, ERA, Zome | 🟡 JS only | — | No listings in the HTML. Their flats are on Imovirtual |
| Idealista (website) | ❌ blocked | — | DataDome / Cloudflare: the site is never touched, only the official API and e-mail alerts |
| Bank portals (Millennium, CGD) | ❌ blocked | — | 429 / 403 |

Repeat the probe: Actions → **probe-sources** → Run workflow, or `npm run probe` locally.

### Rules the code follows

Public pages only, no login. A clear User-Agent with a link to your repository, robots.txt checked, at most
one request every 6–10 seconds per site, a cache. On 403/429 or a CAPTCHA the source is skipped: no
proxies, no CAPTCHA solving, no fingerprint spoofing, no stealth plugins.

### Contributing

Issues and pull requests are welcome: a new source, a translation of the bot's texts, another region.
Before a pull request run `npx tsc -p .` and `npx playwright test`. New sources must follow the rules above.

## License and disclaimer

[MIT](LICENSE). This project is not affiliated with any property portal. Follow each site's terms and your
local law. Tax and mortgage figures are estimates, not advice.
