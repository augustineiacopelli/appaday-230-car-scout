# Car Scout (AppADay 230)

A car shopping agency with one client. Tell it your budget, must-haves and deal-breakers. Each morning a small script in your own Google account searches dealer listings, spots new cars and price drops, has Claude score the fit honestly, and emails a brief. The app is your dashboard: today's cars, a pipeline with follow-ups, and dealer messages that you send yourself.

**Live:** https://augustineiacopelli.github.io/appaday-230-car-scout/

**Status:** tested against sample data only. Listing coverage, field quality and real Claude cost have not been checked with a live key yet.

## Try it first

*See a demo* shows invented cars and dealers. *Paste a listing* and the pipeline work without any setup.

## Set up the morning search (about 10 minutes, once)

Each person runs their own copy in their own Google account. The app's guided setup walks through it.

1. Get a free key at [auto.dev](https://www.auto.dev). No card. A Claude Console key (`appaday-230-car-scout`, with a spend limit) is optional: without one, cars are matched by your rules.
2. Make your Car Scout sheet. With no template link yet: open [sheets.new](https://sheets.new), Extensions, Apps Script, paste `Code.gs` over everything, save, reload the sheet.
3. In the sheet: Car Scout, 1. Set up. Approve access (Advanced, then Go to the app: Google has not verified it because it is your own copy), open the menu item again and paste your keys. Each is checked before it is saved.
4. Extensions, Apps Script, Deploy, New deployment, Web app, Execute as **Me**, access **Anyone**.
5. In the sheet: Car Scout, 2. Open my app. The link connects the app with nothing to type.

Keys go only into that dialog or Script Properties. Never put them in chat or in this repository. Do not share the sheet or the connect link.

**Making the one-tap template (owner, once):** create a sheet, paste `Code.gs` into its script editor, share it so anyone with the link can view, and put its address ending in `/copy` into `TEMPLATE_URL`. Never enter keys in the template.

**Updating:** replace the code, then Deploy, Manage deployments, pencil, New version. The URL stays the same. The app says when the script is out of date.

**Access:** the script asks for full Drive access because Apps Script's DriveApp requires it. It keeps two files in a folder named Car Scout: `worker.json` (written only by the script) and `shopper.json` (written only by the app).

## Alert emails (optional, off by default)

New, not yet tried with real alerts. Label your saved-search emails `Car Alerts`, add `Alerts.gs`, add the Gmail service, and replace `appsscript.json` with `appsscript-alerts.json` so Google grants read-only Gmail access and nothing wider. Run `setup` again, deploy a new version and turn the option on in Settings.

## Limits and costs

Auto.dev free plan: 1,000 searches a month, 20 listings each. Car Scout uses at most 25 a day and stops at 950 a month, reading up to 100 listings per saved search. Claude scores up to 15 cars a day with a $5 monthly cap (both editable); the app's figure is an estimate from token counts.

## What it does not know

The listing data has no description, feature list or dealer contact, so check those on the listing. A car missing from the results is not treated as sold. Recalls are for the model year, not your VIN. Dealer listings only; paste private-party cars.

Auto.dev's terms allow keeping their data while your account is active. If you close it, delete the Car Scout folder in Drive.

## Files and tests

`index.html` is the whole app. `Code.gs` and `Alerts.gs` are the script (the app can copy them for you). `node test.js` checks the core rules.

Part of [AppADay](https://augustineiacopelli.github.io/appaday/). Listings powered by [Auto.dev](https://auto.dev).
