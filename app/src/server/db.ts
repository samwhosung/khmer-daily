import { DatabaseSync } from 'node:sqlite'

export type Db = DatabaseSync

/** File name inside DATA_DIR. */
export const DB_FILE = 'khmer-daily.sqlite'

/** Append-only: each entry upgrades the schema by one `PRAGMA user_version`. */
const MIGRATIONS = [
  `
  CREATE TABLE users (
    id          TEXT PRIMARY KEY,          -- base64url of the WebAuthn user handle
    name        TEXT NOT NULL,
    created_at  INTEGER NOT NULL
  );

  CREATE TABLE credentials (
    id            TEXT PRIMARY KEY,        -- base64url WebAuthn credential id
    user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    public_key    BLOB NOT NULL,
    counter       INTEGER NOT NULL,
    transports    TEXT NOT NULL,           -- JSON array
    label         TEXT NOT NULL,
    created_at    INTEGER NOT NULL,
    last_used_at  INTEGER
  );
  CREATE INDEX credentials_user ON credentials(user_id);

  CREATE TABLE sessions (
    token_hash     TEXT PRIMARY KEY,       -- sha256 hex of the cookie token
    user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- Removing a passkey (e.g. a lost phone) signs out the sessions it created.
    credential_id  TEXT NOT NULL REFERENCES credentials(id) ON DELETE CASCADE,
    created_at     INTEGER NOT NULL,
    expires_at     INTEGER NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  CREATE TABLE challenges (
    challenge   TEXT PRIMARY KEY,
    kind        TEXT NOT NULL CHECK (kind IN ('register', 'login')),
    user_id     TEXT,                      -- register: the new or existing user's id
    name        TEXT,                      -- register: set when the ceremony creates a user
    invited     INTEGER NOT NULL DEFAULT 0, -- unused (invite codes are gone); kept for existing databases
    expires_at  INTEGER NOT NULL
  );

  CREATE TABLE events (
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    seq          INTEGER NOT NULL,
    id           TEXT NOT NULL,
    card_id      TEXT NOT NULL,
    kind         TEXT NOT NULL,
    rating       INTEGER,
    at           INTEGER NOT NULL,
    duration_ms  INTEGER,
    device_id    TEXT NOT NULL,
    received_at  INTEGER NOT NULL,
    PRIMARY KEY (user_id, seq),
    UNIQUE (user_id, id)
  ) WITHOUT ROWID;

  CREATE TABLE settings (
    user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    json        TEXT NOT NULL,
    updated_at  INTEGER NOT NULL
  );

  CREATE TABLE check_links (
    token          TEXT PRIMARY KEY,
    user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reviewer_name  TEXT NOT NULL,
    created_at     INTEGER NOT NULL
  );
  CREATE INDEX check_links_user ON check_links(user_id);

  CREATE TABLE feedback (
    user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- the learner
    id             TEXT NOT NULL,          -- client-supplied for idempotent retries, else uuid
    note_id        TEXT NOT NULL,
    kind           TEXT NOT NULL,
    text           TEXT,
    suggestion     TEXT,
    source         TEXT NOT NULL CHECK (source IN ('learner', 'native')),
    reviewer_name  TEXT,
    created_at     INTEGER NOT NULL,
    PRIMARY KEY (user_id, id)
  );
  CREATE INDEX feedback_created ON feedback(user_id, created_at);
  `,
  // 2: per-learner feedback and check links → one shared list of flags, account optional.
  `
  DROP TABLE check_links;
  DROP TABLE feedback;
  CREATE TABLE flags (
    id            TEXT PRIMARY KEY,        -- client uuid (idempotent retries)
    note_id       TEXT NOT NULL,
    kind          TEXT NOT NULL CHECK (kind IN ('wrong', 'unnatural', 'comment')),
    text          TEXT,
    suggestion    TEXT,
    deck_version  TEXT,
    device_id     TEXT,
    user_id       TEXT REFERENCES users(id) ON DELETE SET NULL,  -- when flagged while syncing
    created_at    INTEGER NOT NULL
  );
  CREATE INDEX flags_created ON flags(created_at);
  `,
  // 3: anonymous usage stats (routes/stats.ts). Only totals: reports themselves are never stored.
  `
  CREATE TABLE usage_days (
    day     TEXT NOT NULL,                 -- the learner's study day, YYYY-MM-DD
    metric  TEXT NOT NULL,                 -- devices, reviews, new, minutes, … level:1, app:abc1234
    value   INTEGER NOT NULL,
    PRIMARY KEY (day, metric)
  ) WITHOUT ROWID;

  CREATE TABLE card_months (
    month    TEXT NOT NULL,                -- YYYY-MM
    card_id  TEXT NOT NULL,
    answers  INTEGER NOT NULL,
    fails    INTEGER NOT NULL,
    PRIMARY KEY (month, card_id)
  ) WITHOUT ROWID;

  -- /admin counts active accounts by when they studied.
  CREATE INDEX events_at ON events(at);
  `,
  // 4: settings per app. Khmer Daily keeps the settings table (so a rolled-back server still reads it);
  // the other apps (English Daily) get a row here, chosen by the request's origin (routes/sync.ts).
  `
  CREATE TABLE course_settings (
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course      TEXT NOT NULL,
    json        TEXT NOT NULL,
    updated_at  INTEGER NOT NULL,
    PRIMARY KEY (user_id, course)
  ) WITHOUT ROWID;
  `,
  // 5: which card a flag was raised on (a reply, a scene…: decisions/0009). Null for older apps.
  `
  ALTER TABLE flags ADD COLUMN card_kind TEXT;
  `,
  // 6: record mode (routes/record.ts): native speakers record the app's Khmer from a private link.
  // The audio lives in DATA_DIR/recordings/. A re-record replaces the row and moves the old file aside;
  // rows and files are deleted only when somebody takes their voice back.
  `
  CREATE TABLE recorders (
    id          TEXT PRIMARY KEY,          -- 12 hex
    token       TEXT NOT NULL UNIQUE,      -- secret, in the private link /record/<token>
    name        TEXT NOT NULL,
    voice       TEXT NOT NULL CHECK (voice IN ('f', 'm')),
    created_at  INTEGER NOT NULL,
    revoked_at  INTEGER                    -- no new uploads; existing clips still count
  );

  CREATE TABLE recordings (
    recorder_id  TEXT NOT NULL REFERENCES recorders(id),
    key          TEXT NOT NULL,            -- normKey(km): NFC, whitespace removed
    km           TEXT NOT NULL,
    mime         TEXT,                     -- null when skipped
    file         TEXT,                     -- relative to DATA_DIR/recordings/; null when skipped
    bytes        INTEGER,
    ms           INTEGER,
    status       TEXT NOT NULL CHECK (status IN ('ok', 'rejected', 'skipped')),
    reason       TEXT,
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL,
    PRIMARY KEY (recorder_id, key)
  ) WITHOUT ROWID;
  CREATE INDEX recordings_updated ON recordings(updated_at);
  `,

  // 7: a recorder's link asks for the bedroom and swearing phrases only if that was ticked when it
  // was made. Links made before this didn't ask, so they're off.
  `
  ALTER TABLE recorders ADD COLUMN adult INTEGER NOT NULL DEFAULT 0;
  `,

  // 8: seeing how the app does with strangers in it (ARCHITECTURE.md "Anonymous usage stats", "Admin").
  // Only totals again. A flag that's dealt with is kept a while (Undo), so an older server shows it as open.
  `
  -- Firsts (routes/marks.ts), under the week people started. Only counts.
  CREATE TABLE firsts (
    week    TEXT NOT NULL,                 -- its Monday, YYYY-MM-DD
    course  TEXT NOT NULL,
    mark    TEXT NOT NULL,                 -- opened, answer, week:6-10 (with a pace)
    value   INTEGER NOT NULL,
    PRIMARY KEY (week, course, mark)
  ) WITHOUT ROWID;

  -- What went wrong on phones and here (routes/problems.ts): the same problem is one row with a count.
  CREATE TABLE problems (
    day      TEXT NOT NULL,                -- UTC, when it arrived
    course   TEXT NOT NULL,
    app      TEXT NOT NULL,                -- build
    kind     TEXT NOT NULL,
    message  TEXT NOT NULL,
    phone    TEXT NOT NULL,
    count    INTEGER NOT NULL,
    PRIMARY KEY (day, course, app, kind, message, phone)
  ) WITHOUT ROWID;

  -- Which accounts studied on which day, so /admin needn't read every answer to count them.
  CREATE TABLE account_days (
    day      TEXT NOT NULL,                -- UTC
    user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (day, user_id)
  ) WITHOUT ROWID;
  CREATE INDEX account_days_user ON account_days(user_id);
  INSERT INTO account_days
    SELECT DISTINCT strftime('%Y-%m-%d', at / 1000, 'unixepoch'), user_id FROM events
    WHERE at BETWEEN (unixepoch() - 60 * 86400) * 1000 AND (unixepoch() + 86400) * 1000;

  ALTER TABLE flags ADD COLUMN cleared_at INTEGER;   -- dealt with; deleted 90 days later (housekeeping.ts)
  ALTER TABLE flags ADD COLUMN phone TEXT;           -- "iPhone, Safari 18, …", as shown to who sent it
  CREATE INDEX flags_open ON flags(created_at) WHERE cleared_at IS NULL;

  CREATE TABLE health (id INTEGER PRIMARY KEY CHECK (id = 1), at INTEGER NOT NULL);  -- /api/health writes here
  `,

  // 9: checking phrases (routes/checks.ts): what the people with a recorder's link say about the deck's
  // texts. One row per person and text; the last answer counts. A phrase whose text changes is a new one.
  `
  CREATE TABLE checks (
    id           INTEGER PRIMARY KEY,
    recorder_id  TEXT NOT NULL REFERENCES recorders(id),
    note_id      TEXT NOT NULL,            -- en-… is English Daily; q-… a question about a text of its own
    hash         TEXT NOT NULL,            -- of km, en and ask (textHash in shared/checks.ts)
    km           TEXT NOT NULL,            -- exactly what was on screen
    en           TEXT NOT NULL,
    ask          TEXT,                     -- our question about it
    verdict      TEXT NOT NULL CHECK (verdict IN ('ok', 'change', 'unsure')),
    theirs       TEXT,                     -- how they'd say it
    comment      TEXT,
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL,
    done_at      INTEGER,                  -- dealt with
    UNIQUE (recorder_id, note_id, hash)
  );
  `,

  // 10: checking without knowing anybody (/help, routes/help.ts), a flag keeps what was on the screen, and the yes
  // of somebody who lends their voice.
  `
  -- A link that /help made by itself: it can only check phrases. An older server takes it for a recorder's.
  ALTER TABLE recorders ADD COLUMN open INTEGER NOT NULL DEFAULT 0;
  -- The name they typed for the thank-you list, and only for that.
  ALTER TABLE recorders ADD COLUMN thanks TEXT;
  -- When a recorder agreed, and to which text of the page (CONSENT_VERSION in components/record/strings.ts, a date).
  ALTER TABLE recorders ADD COLUMN consent TEXT;
  ALTER TABLE recorders ADD COLUMN consent_at INTEGER;
  -- The words that were on the screen when a phrase was flagged.
  ALTER TABLE flags ADD COLUMN shown TEXT;
  -- What was tapped when a phrase isn't right, or that the other ways are fine too (WHYS in shared/checks.ts).
  ALTER TABLE checks ADD COLUMN why TEXT;
  `,
]

/** Opens (creating if needed) and migrates the database. Use ':memory:' in tests. */
export function openDb(file: string): Db {
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    -- Deleted accounts are overwritten, not just unlinked: the file (and its backups) forgets them.
    PRAGMA secure_delete = ON;
  `)
  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number }
  for (let v = user_version; v < MIGRATIONS.length; v++) {
    tx(db, () => {
      db.exec(MIGRATIONS[v])
      db.exec(`PRAGMA user_version = ${v + 1}`)
    })
  }
  return db
}

export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** Add to one of the per-day counters. */
export function countDay(db: Db, day: string, metric: string, by = 1): void {
  db.prepare(
    `INSERT INTO usage_days (day, metric, value) VALUES (?, ?, ?)
     ON CONFLICT (day, metric) DO UPDATE SET value = value + excluded.value`,
  ).run(day, metric, by)
}

export function tx<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // On a full disk SQLite has rolled back by itself; what counts is why.
    }
    throw err
  }
}
