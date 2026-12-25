# 0022 — Anybody who speaks Khmer can check phrases, and what they confirm is kept in the repository

date: 2026-12-23
status: accepted

AI wrote the phrases of both apps, and only somebody who speaks Khmer can say which are right. Until now they needed a link made by hand, and what they had confirmed was only in the server's database.

- **`/help`: ten phrases, no account, no name.** The first tap makes a link of the kind recorders get, marked `open`. It can check and nothing else. A phrase's page has "Ask a Khmer friend", which opens `/help` with exactly that phrase.
- **Tapping is enough** (changed on 2026-12-24). At first "I'd say it differently" opened a text field, and our questions were in English and went only to helpers we know. But who helps is an aunt at a market stall or a tuk-tuk driver: a cheap phone, little or no English, one minute, out of kindness. Nobody should have to type or say anything. So there are two screens. "Which one do people say?" gives the situation in Khmer and two to four whole sentences, ours among them without a sign. "Do people say it like this?" has Right, Not quite and Not sure. After Not quite there are other ways to say it, "I'd say it another way" (often nothing is wrong with ours) and five reasons: one tap is enough. The field is still there, last and small.
- **Other ways are written beforehand** (`or` in `deck/questions.yaml`, `deck/ways.yaml`), by AI like the phrases. They are only there to be chosen: none is better than ours until people pick it. Choosing between sentences also says more than Right does, which is easily tapped out of politeness.
- **Two kinds of helpers.** One Right from somebody we know settles a phrase; from strangers it takes three, and nobody against it. "Not quite" doesn't count as checked: the next helper we know is asked and sees what was said. /admin can trust an open helper or switch one off, which drops their answers.
- **Everybody on `/help` gets the same first 60 open phrases,** in another order. Else a hundred helpers would give a hundred lone answers. About every second one is a question with other ways to choose from: those need no knowledge of us, so strangers get them too, and three who agree settle them. Of ten at most three are about emergencies, illness, death or crime, and never the first: they came to help for a minute.
- **`deck/checked.tsv` is the ledger:** the phrase's id, a hash of its exact words, who (never a name they didn't put there themselves), the month. `deploy/checks.sh --done` writes it, after the deploy, and takes off the list what has been dealt with. Change a word and the phrase counts as unchecked, without anybody having to remember.
- **When two disagree:** the four rules in `deck/khmer/STYLE.md`, "Asking Khmer speakers".
- **What learners see is a number:** "Emergency 12 of 47", on About, and nothing while it is zero. `/help` only says how many are checked so far.
- **Few words** (2026-12-25): everything on `/help` stands there twice, in Khmer and small in English, so it was too much to read. The start screen has the button and two short texts, a situation is best one sentence, and nothing says "saved" while all is well.
- **Who asked hears the answer from the friend.** After the phrase a friend asked about, "Tell your friend" shares what was tapped. The server doesn't know who asked, and doesn't have to.
- **The limits are for order; this is no fortress:** 300 new links a day per address (whole mobile networks share one) and 3,000 in all, 1,000 answers per link, none from strangers once there are 100,000 answers. What a stranger writes is shown to another helper only if it is a short Khmer text without a web address or a long number, and never to other strangers. Comments go to the maintainer only.

## Rejected

- **A checked mark on each phrase.** With a few hundred of several thousand done, it would tell learners that the rest is wrong. One person's tap is not a guarantee either.
- **"Checked by native speakers."** We know that somebody spoke Khmer well enough to answer, and that is what we say.
- **Saying which sentence is ours,** or always putting it first. People would confirm it to be kind.
- **Letting people speak their correction.** They shouldn't have to say anything either, and somebody would have to listen to it and type it.
- **Points and rankings.** They reward fast taps on Right.
- **Recording for strangers.** A voice stays in the app for years. That needs a conversation first.
