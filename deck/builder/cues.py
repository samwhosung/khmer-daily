"""The line above a card's front (decisions/0010): who is speaking, or who one is speaking to."""

import re
from collections import defaultdict

from .words import content_words
from .cards import reply_card

# Card cues (decisions/0010). ctx says who says it to him, where. One that names nobody (only
# this after its emoji) tells him nothing, so it's shown nowhere. English Daily is for talking with
# foreigners: a line that says only that ("with a foreigner", "tell them", "chatting") names nobody either.
BLANK_CTX = {"anyone", "you",
             "ជាមួយជនបរទេស", "ជាមួយមិត្តបរទេស", "ប្រាប់ជនបរទេស", "ប្រាប់គេ", "កំពុងជជែកគ្នា"}
# A single word has no situation, so its ctx says what kind of word it is: a hint above a sound. Beside
# what the word means it says nothing, so not on a Say front either.
KIND_OF_WORD = {
    "address word", "ages, prices", "at the table", "big money", "body part", "breakfast", "clinic", "colors", "cooking",
    "dates", "days", "drinks", "family word", "flavors", "food word", "food, drinks, weather", "fruit", "getting around",
    "home, markets", "how long", "number", "on the table", "pharmacy", "phone numbers", "phone shop", "places", "prices",
    "prices, kilos, time", "shop", "shopping", "street food", "street snack", "street stall", "telling the time", "time of day",
}
KIND_OF_WORD |= {"រាប់លេខ", "ពាក្យក្នុងម៉ឺនុយ"}  # English Daily's own two: counting, a word on the menu
# A couple's line that only says who speaks reads like a slip of the pen where the phrase is shown whole.
ONLY_WHO = {"her", "him"}
# Written out it's fine for a phrase by itself. Over the phrase that answers it, it would seem to be about that one.
SAYS_IT = {"she says it to you", "he says it to you"}
LATE_QUESTION = 100  # a question taught this much later than its answer isn't shown on the Say front
CUE_MAX_WORDS = 6
# Words that decide who he's talking to: a Say card with one needs a line that says who.
ADDRESS_WORDS = {"បង", "អូន", "ក្មួយ"}


def ctx_body(ctx):
    """A ctx/cue without its leading emoji."""
    return re.sub(r"^[^\w\"'(“]+", "", str(ctx)).strip()


def cue_problems(cue, english):
    """What's wrong with a cue line (decisions/0010): emoji first, a few words, no arrows; in
    Khmer Daily plain English (he can't read script), in English Daily Khmer."""
    out = []
    if re.match(r"[\w\"'(“]", cue.strip()):
        out.append(f"start with an emoji, like ctx: {cue!r}")
    if "→" in cue or "↔" in cue:
        out.append(f"say who in words (\"To her\"), no arrows: {cue!r}")
    if english:
        if re.search(r"[ក-៿{}]", cue):
            out.append(f"plain English, no Khmer or braces: {cue!r}")
        if len(ctx_body(cue).split()) > CUE_MAX_WORDS:
            out.append(f"at most {CUE_MAX_WORDS} words: {cue!r}")
    return out


def names_nobody(ctx):
    return ctx_body(ctx).lower() in BLANK_CTX


def beside_the_meaning(ctx):
    """Whether it still says something beside what the phrase means."""
    return not names_nobody(ctx) and ctx_body(ctx) not in KIND_OF_WORD


def own_line(it):
    """A line he says himself: "you, ordering", in English Daily "ប្រាប់ភ្ញៀវ" (tell the customer) or
    "សួរផ្លូវ" (ask the way; "សួរថា…" is somebody asking him). So nobody else's voice or part. "You and
    her" is anyone's, and a phrase he only ever hears is never his."""
    return "S" in it["dir"] and bool(re.match(r"you\b(?! and\b| or\b)|ប្រាប់|សួរ(?!ថា)", ctx_body(it["ctx"]), re.I))


def hear_line(it):
    """The line on a listen front: who says it to him. None for a line of his own: right above the
    sound, "you, bargaining" gives the meaning away and reads like an order to say it."""
    return None if names_nobody(it["ctx"]) or own_line(it) else str(it["ctx"])


def talk_line(ctx):
    """The line on a conversation: its ctx as it is. "You're at work, it's the nanny" sets the scene and is no line of his."""
    return None if names_nobody(ctx) else str(ctx)


def answer_links(items, reply_links, pos):
    """{answer note id: question note id}: the question a Say card answers, shown on its front
    (decisions/0010). Derived from reply links (a question whose reply is this phrase); when
    several questions have it, its after: wins if it's one of them, else the earliest. A
    question he meets long after the answer (LATE_QUESTION) would only confuse, so it isn't
    used, nor one he may never meet (another topic's, or a bedroom one on a phrase that isn't).
    An item's own `answers:` overrides all of it (false: none)."""
    by_id = {i["id"]: i for i in items}
    askers = defaultdict(list)
    for q in items:
        if reply_card(q) and reply_links.get(q["id"]):
            askers[reply_links[q["id"]]].append(q)
    out = {}
    for a in items:
        if "S" not in a["dir"] or a.get("answers") is False:
            continue
        if a.get("answers"):
            if a["answers"] in by_id:  # an unknown id is check_cues' error, not a crash here
                out[a["id"]] = a["answers"]
            continue
        qs = [q for q in askers.get(a["id"], []) if pos[q["id"]] - pos[a["id"]] <= LATE_QUESTION
              and q.get("topic") in (None, a.get("topic")) and (a.get("adult") or not q.get("adult"))]
        if qs:
            out[a["id"]] = a["after"] if a.get("after") in {q["id"] for q in qs} else min(qs, key=lambda q: pos[q["id"]])["id"]
    return out


def say_line(it, answers, by_id, own_ctx):
    """The line on a Say front: an authored cue; else, for an answer, who asked; else the ctx
    when it is written for him saying it (own_ctx: S-only notes, English Daily). Most Say
    cards have none: their English is the whole question."""
    if "S" not in it["dir"]:
        return None
    if it.get("cue"):
        return str(it["cue"]).strip()
    asked = hear_line(by_id[answers[it["id"]]]) if answers.get(it["id"]) else None
    return asked or (str(it["ctx"]) if own_ctx(it) and beside_the_meaning(it["ctx"]) else None)


def lead_of(it, answers, by_id, own_ctx):
    """deck.json `lead`: the line each front shows. Always present on new builds ({} = no line on
    any front), so the app can tell a new deck from an old one (which only has ctx). `bare`: its ctx
    says nothing beside what the phrase means, so it isn't shown where the whole phrase is."""
    lead = {}
    if "L" in it["dir"] and hear_line(it):
        lead["hear"] = hear_line(it)
    say = say_line(it, answers, by_id, own_ctx)
    if say:
        lead["say"] = say
    if answers.get(it["id"]):
        lead["answers"] = answers[it["id"]]
    if not beside_the_meaning(it["ctx"]):
        lead["bare"] = True
    return lead


def check_cues(E, items, answers, leads, by_id, address_words=None, english=True, prompt=lambda it: it["en"]):
    """The card-cue rules (decisions/0010), shared by both courses' builds."""
    for it in items:
        where = f"{it['file']}:{it['id']}"
        a = it.get("answers")
        if a:
            if a not in by_id:
                E.err(where, f"answers: unknown id {a}")
            elif a == it["id"]:
                E.err(where, "answers: the note itself")
            elif "L" not in by_id[a]["dir"]:
                E.err(where, f"answers: {a} isn't said to the learner (no L)")
        if english and re.search(r"[→↔]", str(it["ctx"])):
            E.err(where, f"ctx: say who in words, no arrows (it's a line on the card now, decisions/0010): {it['ctx']!r}")
        if english and ctx_body(it["ctx"]) in ONLY_WHO:
            E.err(where, f"ctx: say where or when (\"❤️ her, on the phone\"), or at least write it out (\"❤️ she says it to you\"): {it['ctx']!r}")
        if a := answers.get(it["id"]):
            asks = by_id[a]
            if english and ctx_body(asks["ctx"]) in SAYS_IT:
                E.err(f"{asks['file']}:{a}", f"ctx: {it['id']} answers this one and shows its line, so say where or when "
                                             f"(\"❤️ her, on the phone\"): {asks['ctx']!r}")
        say = leads[it["id"]].get("say")
        if say and not it.get("cue") and not re.search(r"[→↔]", say):
            for problem in cue_problems(say, english):
                E.err(where, f"the Say front shows this line (ctx, or who asked): {problem} (write a cue:)")
        vocab = ctx_body(it["ctx"]) in ("family word", "address word")  # the word is the answer, not a way of addressing
        if address_words and "S" in it["dir"] and len(it["toks"]) > 1 and not vocab and not say and not answers.get(it["id"]):
            words = sorted({w for w, _ in it["toks"]} & address_words)
            if words:
                E.err(where, f"the Say front doesn't say who the learner is talking to, and the Khmer depends on it "
                             f"({' '.join(words)}): add a cue: like \"❤️ to her\"")
        hear = leads[it["id"]].get("hear")
        if hear and english:
            shared = content_words(str(it["en"])) & content_words(hear)
            if shared:
                E.warn(where, f"the listen line shares {', '.join(sorted(shared))} with the meaning {it['en']!r}: "
                              f"{hear!r} (say who and where, not what)")
    fronts = defaultdict(list)
    for it in items:
        if "S" in it["dir"]:
            lead = leads[it["id"]]
            fronts[(re.sub(r"[\s?!.,។]", "", str(prompt(it)).lower()).strip(), lead.get("say"), lead.get("answers"))].append(it)
    for _, its in fronts.items():
        if len(its) > 1:
            E.err(", ".join(f"{i['file']}:{i['id']}" for i in its),
                  f"two Say cards with the same front, unanswerable: {prompt(its[0])!r} (add a cue:)")


def write_cues(path, items, leads, by_id):
    """out/cues.tsv: what each front shows, for review."""
    path.parent.mkdir(exist_ok=True)
    rows = ["id\tdir\ten\tctx\tsay line\tanswers\tquestion\thear line"]
    for it in items:
        lead = leads[it["id"]]
        q = by_id.get(lead.get("answers") or "")
        rows.append("\t".join(str(x or "") for x in (it["id"], it["dir"], it["en"], it["ctx"], lead.get("say"),
                                                    lead.get("answers"), q and q["en"], lead.get("hear"))))
    path.write_text("\n".join(rows) + "\n")
