# Helping out

The biggest gap here isn't code. It's people who speak Khmer.

## Without GitHub

- **You speak Khmer?** Open [saykhmer.com/help](https://saykhmer.com/help): ten short phrases, "Right" or how you'd say it. One minute, no account, no name.
- **You're learning, and a phrase seems wrong?** Tap the flag on it, in the app.
- **A phrase is missing?** Search for it in the app and tap "I need this phrase".
- **You'd lend your voice, or help regularly?** In the app: Settings, ["Questions or feedback"](https://saykhmer.com/settings#feedback). Say how to reach you (email or Telegram); I'll send you a link of your own. If you change your mind later, I take your voice out of the app again. Recordings never come in through GitHub, because nothing can be taken back from there.

## Change a phrase

The phrases are text files, one per theme: [Say Khmer](deck/khmer/phrases/), [Say English](deck/english/phrases/).

**One that exists:** open its file on GitHub, click the pencil, change the line, send it.

- Say who speaks the language and read it. "Me" is a fine answer, and nobody needs a name.
- Up to about 30 phrases of one theme at a time.
- Never change or reuse an `id`, and never touch the `ids/` folders: people's progress hangs on them.

**A new one** needs up to three files. Use the form ["A phrase is wrong or missing"](https://github.com/samwhosung/say-khmer/issues/new/choose), or get a copy of the repository and follow [Change a phrase](deck/README.md).

## What gets in

Something people here really say. Short, polite to the people who live here, and not a second way to say what we have.

## Who decides about the Khmer

- A Khmer speaker's word beats what the AI wrote. Several beat one.
- If both ways are fine, ours stays. If learners will hear both, the other one becomes a phrase of its own.
- If two people disagree, we ask a third. Then everyday Phnom Penh talk wins over schoolbook Khmer. "Correct in a book" isn't a reason. "My mother says it like this" is.
- What's rude, dangerous or means something else goes first, and we ask afterwards.

The first corrections from somebody new wait until a second Khmer speaker has read them. I can't read Khmer script myself, so I can't tell a good correction from a confident wrong one.

## Code

You need [Node](https://nodejs.org) 24 or newer and [Python](https://www.python.org/downloads/) 3.10 or newer (on Windows: WSL).

```sh
npm install
npm start                                # both apps, with an address for each
npm run check                            # phrases, types and tests: the same as on GitHub

npx playwright install chromium webkit   # once, before the first browser tests
npm run e2e                              # the browser tests
```

`npm install` mentions a few moderate warnings: they are in a build tool, and nothing of it reaches a phone.

- **A small fix:** send it.
- **Anything people will notice:** open an idea first, and wait for the label `ready`.
- **An open issue:** write in it that you're on it. After two quiet weeks it's free again.

Where to change what: [app/README.md](app/README.md). Why it's like that: [decisions/](decisions/).

## AI tools

We use them too. Say which one, run and read what you send, answer in your own words. Khmer that no Khmer speaker has read is closed, however good it looks. That's stricter than how this began: we have enough unchecked Khmer. What we lack is people who can check it.

## What I say no to

So that nobody works for nothing:

- ads, tracking, paid services
- signing in with Facebook or Google
- leaderboards and streak pressure
- for now, a course for reading and writing
- other languages in this repository, but [here is how to start your own](docs/self-hosting.md#another-language)

## What to expect

I look after this alone, in my free time. I read everything. Corrections and bugs come first; if you hear nothing about one for a week, write again. Ideas may stay open without an answer. A no is about the idea, not about you.

A question? Open a blank issue. And [be kind](CODE_OF_CONDUCT.md).

## License

What you contribute is shared under the license of the place it goes to: [MIT](LICENSE) for code, [CC BY-SA 4.0](deck/khmer/LICENSE) for phrases and drawings. You keep your rights, and there's nothing to sign. Only send what you wrote yourself or are allowed to share. Please don't copy from textbooks, paid courses, other apps, Anki decks, songs or films. Looking a word up in a dictionary is fine; copying its entries isn't. If AI wrote it, say so: that's allowed, but someone who speaks the language must have read it.
