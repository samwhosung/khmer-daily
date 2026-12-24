# 0003 — Big changes go through staging; deploys snapshot and can roll back; shipped ids are a ledger

date: 2026-10-25, last changed 2026-12-23
status: accepted

People use the app every day. What is live has to stay stable, and nobody may lose progress. Before this there was one environment, no way back from a bad deploy, and nothing to stop a content edit from dropping a card id. Progress is keyed on card ids, and for learners without an account it lives only on their phone.

Decided:
- **Staging** is a second copy on the same server, with its own app, content, database, users and passkeys, and less memory than production, so it can't starve it. Big features land there first and get tried on a phone. Setting it up only adds files; production's are never touched.
- **Every full deploy** saves the database (the newest 3, none older than 14 days) and keeps the running app as `app.prev`. `deploy/deploy.sh --rollback` swaps back and restarts. Content isn't rolled back; it's protected by the ledger below.
- **Files never change under a running server** (added 2026-12-23). The server keeps the page in memory but reads `sw.js` from disk, and the script used to upload over the running app and restart afterwards. For 1.7 s, measured on staging, a phone looking for an update got the new service worker with the old page, and kept that pair: it stayed on the old version, or (Safari's engine) opened as a white screen, with its answers still inside. Now the new app is put together as `app.next` and swapped in while the server is stopped. If a phone is ever caught anyway: deploy again after any commit (the page changes with it) and open the app twice. Never delete a white app: its unsent answers would go with it.
- **Server migrations stay append-only and additive**, so a rolled-back server still runs on a newer database. New event kinds are safe because old clients ignore kinds they don't know.
- **Shipped-id ledger:** `deck/khmer/ids/shipped.txt` holds every card id that went live. The build fails if one disappears, unless it's listed in `deck/khmer/ids/retired.txt` with a reason. A build only checks the ledger. New ids go in with `npm run deck -- --release` right before a release, and `deploy.sh` takes nothing to production that isn't listed. It also fetches the decks that are live and stops if one of their cards is missing here (added 2026-12-24): an old copy of the folder brings its own old ledger, so the ledger alone would let it through. The decks come from the server's disk and not from the site, so a broken app can still be repaired.
- **Off-server backups** are the host's daily images of the whole server, which hold our own checked snapshots, so a restore never depends on a half-written database file. `deploy/backup.sh` makes a copy by hand. (This was decision 0004: one mechanism beats two, and a daily job on someone's own computer depends on that computer being on.)
- **Which server** stands in `deploy/server.env`, which git ignores (added 2026-12-23). No script has a host or a domain built in, so nobody deploys to a server they didn't name.

Considered and not done:
- A second server for staging: money, and too much for one small app.
- Versioned release folders with symlinks: `app.prev` gives the same one-step way back.
- Docker, besides or in place of the scripts: a second way to keep working, and it had neither backups nor a way back.
