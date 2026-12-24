# 0018 — A backup code beside the passkey, and accounts that anyone can make

date: 2026-12-23
status: accepted

Passkeys alone don't fit the people a Facebook post brings. Facebook's own browser and many older phones can't make one, a lost phone meant a lost account, and nothing could be deleted.

- **Every account gets a backup code**: 16 random digits, made by the server. It works without a passkey, or beside one. Digits, because everyone can type, write and read them out, in any keyboard and in Khmer numerals.
- **The server keeps only its hash, and nobody can look a code up.** The app says so in plain words. The phone keeps its own copy, so Settings can show it again.
- **No new column.** A code is a row in `credentials` whose id is the hash and whose public key is empty, so an older server (`--rollback`) gets along with it.
- **Guessing doesn't work.** There are 5 × 10^15 codes. One address may be wrong 60 times in 10 minutes; at that pace, with 10,000 accounts, finding any one takes over 100,000 years from one address and over 1,000 from a hundred. Only wrong codes count, because a whole mobile network in Cambodia can share one address.
- **A new code ends the old one**, and signs out the phones that came in with it. That is the answer to "I lost my phone" and "someone saw my code".
- **To another phone it's copied, sent to oneself or typed.** No link and no QR code that signs in: people forward links, and with it their account, or get one to somebody else's.
- **Nothing mixes by itself.** A phone that holds another account's answers asks whose they are. A new name always makes a new account.
- **Signing out asks** whether the progress stays on the phone. **Deleting** removes the account at once, and from the backups within 30 days, so every backup has an age limit.
- **The disk is the limit**, not a number of people: no new accounts below 500 MB free, no more answers below 200 MB. `MAX_USERS` (10,000) is a safety net.
- **On screen it's "back up"**, never "sync"; "passkey" only in the small print.

## Not done

- No email, SMS, password or Google/Facebook login: cost, an outside service, or something to leak.
- No codes people choose themselves: they would be guessable.
- No way back through the operator, who can't tell who is asking.
- No accounts made silently for everyone, no profiles for several people on one phone, no merging of two accounts, no download or import of one's data.
