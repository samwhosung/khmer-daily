# 0021 — The computer voices, and what we'd do if they went away

date: 2026-12-24
status: accepted

Every sound that nobody has recorded comes from Microsoft's read-aloud voices (Sreymom and Piseth for Khmer, Ava and Andrew for English), fetched with the free `edge-tts` tool while the decks are built. The finished files lie on our server; the apps never call Microsoft.

**What's uncertain.** That way in is the one Microsoft Edge uses for "Read aloud". We found no text that says its sounds may be used elsewhere, or that they may not, and it can stop working any day. For a free app without ads we accept that.

- **We have no license to pass on for these sounds, so they aren't in the repository** and not in the files for everybody (0023). A developer's copy fetches a sound from the public site when it's first played, and whoever runs a server of their own makes them with one command (`npm run deck -- --sounds`).
- The apps stay free of ads, payments and donations while these voices are in them.
- The apps say that the voices are a computer's.
- Every clip ever made is kept in `deck/audio/` on the computer that releases, and the ones in use also on the server. If the way in closes, everything live goes on working; only new and changed phrases would have no sound.

**The way out, if it's ever needed.** Microsoft's Azure Speech service has the same Khmer voices, with an account, a key and a free amount each month that was enough for both courses when we looked (2026-12-23). `synth_all` in `deck/builder/audio.py` is the one place to change. Read the service's terms about publishing the sounds before doing it.

**Better than any computer:** people. Record mode (/admin → Recorders) replaces a computer voice as soon as a recording exists.

Not done: a paid voice service.
