# Run your own copy

You don't need any of this to use the app, or to help with it. This page is for someone who wants the app on
their own server: for a school, for another audience, or to change it into something else.

It's small on purpose. One server program, one database file, a web server in front. No outside service, no keys.

## What it takes

| | |
|---|---|
| A server | Ubuntu 24.04 or Debian 12 (both tried from empty), 1 CPU, 512 MB of memory, 10 GB of disk, and you can log in as root with an ssh key. |
| A domain | One you own, or a name under it. Choose it once: everyone's passkeys are tied to it. |
| Your computer | macOS or Linux (on Windows: WSL) with Node 24, Python 3.10 or newer, rsync, ssh and sqlite3. Everything is built here, because a server this small can't. |
| Money | The smallest server at most hosts, about $4 to $6 a month, plus the domain. Ask your host for daily backups of the whole server: often a dollar or two more, and worth it. |

The server may do other things too. The scripts only add to it: their own folder, two services, a web page
in Caddy, two firewall rules.

## Set it up

**1. Point the domain at the server.** Say Khmer gets the domain itself, Say English the same with `en.` in
front. With the domain `khmer.example.com` and the server `203.0.113.10`:

```
khmer.example.com       A   203.0.113.10
en.khmer.example.com    A   203.0.113.10
www.khmer.example.com   A   203.0.113.10     (optional: leads people to the first one)
```

**2. Log in once by hand**, so that ssh knows the server: `ssh root@203.0.113.10`. If your host gives you another
user, let root in with the same key: `sudo cp ~/.ssh/authorized_keys /root/.ssh/`.

**3. Name your server.** Copy `app/deploy/server.env.example` to `app/deploy/server.env` and fill in `DEPLOY_HOST`
and `DOMAIN`. Git ignores that file. All scripts read it, and none works without it.

**4. Get the tools**, once: `npm ci`, then `npx playwright install chromium`, the browser that prints the books (on
Linux `npx playwright install --with-deps chromium`, which also gets the libraries and fonts it needs).

**5. Three commands:**

```sh
npm run deck -- --sounds            # makes the phrases, drawings, sounds, books and tables
app/deploy/deploy.sh --provision    # prepares the server, a few minutes
app/deploy/deploy.sh                # builds the app, uploads it all, starts it, checks that it answers
```

Nothing else has to be installed: the first sets up its Python packages in `deck/.venv`.

The first takes a long while the first time: it makes more than 50,000 small sound files with Microsoft's read-aloud
voices, over the internet. You can stop it and start it again, and later it only makes what changed.
What you may do with those sounds is between you and Microsoft; our license doesn't cover them.

The second can be run again at any time. It puts Node, Caddy and sqlite3 on the server, adds a swap file, makes
the user `khmer`, a daily backup and the HTTPS addresses.

**6. Open your domain.** Then get into the admin page:

```sh
app/deploy/admin-link.sh
```

It prints a private link. Open it once in a browser, and `/admin` works there for a year.

### Only one of the two apps

Set `COURSES=khmer` or `COURSES=english` in `server.env`, before `--provision` or with another run of it. The other
address isn't needed then, and the app doesn't link to it. Say English alone still lives at `en.` in front of your domain.

### Your own name

Please give your copy its own name and icon; the license covers the code, the phrases and the drawings, not those.
"Based on Say Khmer" is fine. Do it before `--provision`. Six places, and the last one first: `npm start` also
gets its sounds from the site that stands there.

1. **The names.** They're always written the same way, so one command changes them everywhere in the app, its
   tests and the books and web pages. Plain letters and spaces only:
   ```sh
   git grep -lE 'Say Khmer|Say English' -- app deck/art deck/publish | xargs perl -pi -e 's/Say Khmer/My Khmer/g; s/Say English/My English/g'
   ```
   Then put us back into the line `CREDIT` in `deck/publish/export.py` ("based on phrases from saykhmer.com"): the license asks for
   it. Write the address and not our name, or the next run of the command changes that too.
   The first pages (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/`) are about our site and our repository. If yours
   is public, write your own: `git grep -nE 'saykhmer|samwhosung'` shows every address of ours.
2. **The icons** in `app/public/`: `favicon.svg`, `pwa-192.png`, `pwa-512.png`, `maskable-512.png` (keep the edges
   free), `apple-touch-icon.png` (180 x 180), and the same with `-en` for Say English.
3. **The picture under a shared link:** `node deck/art/og.mjs` draws it again with the new name and icon
   (first `npm ci` and `npx playwright install chromium`).
4. **About and Privacy**, in `app/src/web/lib/i18n/about.ts`, English and Khmer. They say who runs the app, where
   the server is and what it keeps. That's a promise to the people who use it, so read every line and make it true for you.
   Also say there where the phrases and drawings come from; the license asks for that.
5. **"Goes to Sam, who makes the app"** and the like:
   `git grep -nw Sam -- app/src/web/lib/i18n`.
6. **The addresses** in the `package.json` at the top, with `https://` and without a / at the end. `homepage`: your
   site; the books and tables print it. `repository`: where your version is, if you share it; the app, the web pages and
   the books link there, and nowhere without that line.

What the server answers to is only in `server.env`. On the server everything is called `khmer-daily` (the service, the folders,
the database): our apps' first name. Nobody sees it, so leave it.

## Updates, and going back

```sh
git pull
npm run deck -- --sounds
app/deploy/deploy.sh                  # the app and the content
app/deploy/deploy.sh --content-only   # only phrases, drawings and sounds; nothing restarts
```

Changed something yourself, the names for instance? Commit it before you pull, and git joins the two. After that, run the
command that changes the names once more, for the texts that came in new.

A full deploy first saves the database. It puts the new app together beside the running one and swaps the two while the
server is stopped, about a second in which phones carry on as if offline. Then it checks from outside that
the new version is the one that answers. People who have the app open see "New version available".

If something is wrong:

```sh
app/deploy/deploy.sh --rollback       # the app from before the last deploy; again = forward
```

Content isn't rolled back: phrases never lose their id, so an older app reads newer content. The database isn't
either: changes to it only ever add, so an older app can use it.

**If you write phrases of your own**, note that people's progress hangs on the ids of the cards. A list of every id that
went live protects it: a build fails if one is gone, and a deploy stops when new ones aren't on the list yet
(it names the command that adds them) or the list isn't committed. A deploy also looks at what is live and stops if one
of those cards is missing here: that is an old copy of the folder, and `git pull` puts it right.

### A copy to try things on

A second, separate app on the same server, with its own people and data. Search engines are told to stay out.
Put `STAGING_DOMAIN` into `server.env`, make DNS records for it (with `en.` too), then:

```sh
app/deploy/deploy.sh --provision --staging     # once
app/deploy/deploy.sh --staging                 # every command above works with --staging
```

## Backups

Everything people did is in one file, `/opt/khmer-daily/data/khmer-daily.sqlite`. Only recordings that people made lie
beside it, in `data/recordings/` (`app/deploy/recordings.sh` fetches those).

- **On the server:** a checked copy every night and one before every deploy, in `/opt/khmer-daily/backups/`, for 14 days.
  That helps against mistakes, not against losing the server. The nightly job deletes everything older in that
  folder, whatever it is called, so keep nothing of your own there. When less than about 1 GB is free, it also deletes
  the oldest nightly copies, down to the newest three.
- **The whole server:** your host's daily backups. They contain the copies above.
- **On your computer, whenever you like:** `app/deploy/backup.sh` puts one into `app/backups/`. Copies older than three
  weeks are deleted there whenever you run it or `deploy.sh`. If you do neither for that long, delete them yourself.

The privacy page promises that a deleted account is out of every backup within 30 days. So don't keep copies anywhere for
longer than that.

**Putting one back.** Copy it to the server, for example
`scp app/backups/khmer-daily-<time>.sqlite.gz root@203.0.113.10:/root/back.sqlite.gz`, log in, then:

```sh
gunzip /root/back.sqlite.gz
systemctl stop khmer-daily
mkdir /root/broken && mv /opt/khmer-daily/data/khmer-daily.sqlite* /root/broken/
install -m 600 -o khmer -g khmer /root/back.sqlite /opt/khmer-daily/data/khmer-daily.sqlite
systemctl start khmer-daily
```

Delete `/root/back.sqlite` and `/root/broken` once all is well. What people see:

- Every phone notices that the server is behind and sends its answers again. Never change the numbers in the
  `seq` column of `events`: they are how phones notice.
- An account made since that backup is gone. Its phone still has the answers and says that it's signed out; a new account
  takes them along. A backup code made since then opens nothing any more, and the app asks for a new one.
- Accounts deleted since that backup are back. Delete them again.

## The admin page, and what people send you

`/admin` shows what needs you, how many people come and stay, the messages and flagged phrases, the hardest cards, what
broke on people's phones, and the state of the server. Anyone else who opens it reads that it isn't for them.
`app/deploy/admin-link.sh --rotate` makes a new link and signs every browser out of it.

You can also make accounts admins: put their ids into `ADMIN_USER_IDS` in `/etc/khmer-daily.env` on the server, separated by
commas, then `systemctl restart khmer-daily`. The ids: `sqlite3 /opt/khmer-daily/data/khmer-daily.sqlite 'SELECT id, name FROM users'`.

The same messages in a terminal, next to the phrase each is about:

```sh
app/deploy/flags.sh                  # what people flagged; --clear <id>… when it's fixed, --restore <id>… after a mistake
app/deploy/checks.sh                 # what Khmer speakers say about the phrases; --done after the deploy that puts them right
```

What people wrote may be read by you, but don't paste it into a public issue or commit.

## When something needs you

`https://<your domain>/api/health` answers `ok`, or an error (503) and one word:

- `backup`: the newest nightly copy is older than two days. Also until the first night. `systemctl start khmer-daily-backup`
  makes one now. (The staging copy has none and doesn't miss it: `NIGHTLY_BACKUP=off` in its `/etc/khmer-daily-staging.env`.)
- `disk`: less than 1 GB free. An answer takes about 300 bytes in the database and 100 in every copy, so the smallest
  server has room for about two million. Before it's full it stops taking new accounts, then new answers, which wait on the
  phones: move to a bigger disk.
- `database`: it can't be written.

Let any uptime service ask that address every few minutes and mail you. If it can also watch the HTTPS certificate, turn
that on: Caddy renews it by itself, and nobody else would tell you if that stopped.

With less than 500 MB free the server takes no new accounts, with less than 200 MB no more answers; phones keep them
and send them later. **Free space first, then restart or deploy:** a server that is started on a full disk may not be able
to open its database.

```sh
journalctl -u khmer-daily -n 50      # what the app says, also what's wrong with its settings
journalctl -u caddy -n 50            # certificates and addresses. A www. without a DNS record is mentioned now and then: harmless
systemctl restart khmer-daily        # after a change in /etc/khmer-daily.env
```

**Once a month**, a quarter of an hour:

1. Open `/admin`. Is anything red at the top? How much disk is left?
2. Read what people wrote.
3. On the server: `apt update && apt upgrade`, and restart it if it asks for that. The app comes back by itself.
4. Take a copy home: `app/deploy/backup.sh`.
5. `git pull` and deploy, if there is something new.
6. Twice a year, a newer Node 24: on the server `rm /opt/node`, then from your computer `app/deploy/deploy.sh --provision`,
   then `systemctl restart khmer-daily`.

## A new address

Do it early: what somebody learned without an account stays behind at the old address, and passkeys only work where they
were made. Whoever has an account signs in at the new address with their backup code, so let them make one first.

1. Point the new domain at the server, like in step 1 above. The old one stays as it is.
2. In `server.env`: the new address in `DOMAIN`, the old one in `MOVED_FROM`. In the `package.json` at the top: the new
   one in `homepage`, with `https://`. Then `npm run deck -- --sounds`: the books, tables and web pages print it.
3. On the server, in `/etc/khmer-daily.env`: the new address in `RP_ID`, and in `ORIGIN` with `https://`. If the app gets a
   new name too, also `RP_NAME`, which new passkeys carry. Then `systemctl restart khmer-daily`.
4. At once `app/deploy/deploy.sh --provision`, then `app/deploy/deploy.sh`.

From then on every old link leads to the same page at the new address. A phone that has the app on its Home Screen goes there
too, and needs the new one added.

## Passkeys that don't work

- They only work at the address they were made for. `RP_ID` in `/etc/khmer-daily.env` is your domain, and `ORIGIN` the same with
  `https://` in front. After a change ("A new address") everyone needs a new passkey. Backup codes go on working.
- "This passkey isn't registered here": it was removed on the server, or the database is older than the passkey. Delete it
  from the phone's password manager and sign in with the backup code.
- "Too many requests": an address may ask 120 times a minute, enter 60 wrong codes in 10 minutes and make 250 accounts an hour.

## What is where on the server

```
/opt/khmer-daily/app/          the app: server/index.mjs (one file) and web/; app.prev/ is the one before
/opt/khmer-daily/content/      phrases, drawings, audio/
/opt/khmer-daily/data/         the database, people's recordings
/opt/khmer-daily/backups/      copies of the database
/etc/khmer-daily.env           the server's settings; written once, then yours
/etc/systemd/system/           khmer-daily.service, khmer-daily-backup.timer
/etc/caddy/sites.d/            khmer-daily.caddy: HTTPS and the big files
/opt/node/                     Node 24
```

The staging copy has the same with `-staging` in the names. Caddy serves sounds and scripts from disk and passes the rest
to the app on port 8787, which listens only on the server itself. Both start again by themselves after a crash. The app may use 220 MB
of memory and stays around 100.

## Without these scripts

If you'd rather use containers or another web server, the app doesn't mind. `npm run build && npm run build:server` in `app/` makes
`dist/web/` and `dist/server/index.mjs`, which needs only Node 24:
`node --experimental-sqlite index.mjs`. Its settings are environment variables: `RP_ID`, `ORIGIN`,
`NODE_ENV=production`, `HOST`, `PORT`, `DATA_DIR`, `CONTENT_DIR` and `WEB_DIR` (`app/src/server/config.ts` has them all).
Put HTTPS in front, pass the `Host` header on, and set `X-Forwarded-For` to the visitor's address: the server limits
requests per address. Stop the app before you replace its files. The other scripts here won't fit such a setup, so
you look after backups yourself.

## Another language

You'd like the same for Lao, Thai or Vietnamese? That's a real project, not a setting. Most of the work is writing phrases
with people who speak the language. We keep this repository to Khmer and English. Take a copy and go.

**What you get as it is:** the scheduler and everything around studying, offline use and sync, accounts, the games, the admin page,
checking and recording by native speakers, the kit for drawing, the server and these scripts.

**What is about Khmer**, and where:

- **The words.** `deck/builder/words.py` lets only Khmer letters through and joins words without spaces. The spelling in English
  letters comes from the word list, so you need rules for yours first (the style guide has ours).
- **Prices and numbers:** `deck/builder/prices.py` and `app/src/web/lib/amounts.ts` count in riel and in Khmer.
- **Sounds and voices:** `deck/khmer/sounds.yaml` explains Khmer sounds, `deck/builder/base.py` names the two computer voices.
- **Men and women:** the app asks which yes is yours, baat or jaa, and the build makes two decks from one text
  (`deck/builder/learner.py`). Leave it out if your language doesn't need it.
- **The search** knows Khmer spelling: `app/src/web/lib/khmerText.ts`, `soundAlike.ts`.
- **The names `km` and `en`** stand for the two languages all over the app. Keep them at first and read `km` as "the
  language being taught"; renaming them is the last thing to do.
- **Everything people read:** `app/src/web/lib/i18n/`, the emergency numbers, the topics, the font.

**Start with empty lists of card ids** (the `ids/` folder of the course), or the build stops at the first of our cards that yours
doesn't have. From your first release on, those lists are what protects the progress of your learners.

The drawings fit any language, because there isn't a word in them. They are CC BY-SA: say where they're from, and share changed ones under
the same license. Your app needs a name and an icon of its own (above).
