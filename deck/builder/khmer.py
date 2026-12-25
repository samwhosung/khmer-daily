"""Say Khmer, from the files to the app: the steps in order."""

import re
from collections import Counter, defaultdict

from .base import BRACE_RE, Errors, LEARNERS, OTHER_VOICE, OUT, OWN_VOICE, SLOW_RATE, VOICES, WEB, stop_on
from .words import content_words, khmer_of, load_homographs, load_lexicon, reply_parts, tokenize, tts_text
from .learner import present
from .cards import card_ids
from .cues import ADDRESS_WORDS, answer_links, check_cues, lead_of, own_line, talk_line, write_cues
from .notes import build_up, load_dialogues, load_items
from .around import check_topic_talks, load_emergency, load_families, load_groups, load_packs, load_topics
from .order import DLG_STARTER, check_after, level_cutoffs, load_starter, order_items, place_dialogues, practice_orders
from .recordings import REC_HITS, load_recordings, write_recorded
from .audio import audio_name, line_voice, make_sounds, sync_audio
from .patterns import load_patterns, pattern_jobs, patterns_export
from .prices import drill_jobs, price_drill
from .sounds import load_sounds, sound_texts, sound_words, sounds_export, write_sounds_report
from .questions import write_questions
from .ledger import RETIRED, SHIPPED, read_ids
from .export import write_web
from .report import report, report_woman, write_order

# Words his voice has no sound for (two seconds of silence come back), and a spelling that sounds the same.
SILENT_FOR_HIM = {"ត": "តរ"}


def build(args):
    E = Errors()
    recs = load_recordings(E, convert=not (args.check or args.no_sound))
    lex = load_lexicon(E)
    # The man's deck first: what's wrong for everyone is reported once, by him.
    decks = [compose(E if who == "man" else Errors(who), lex) for who in LEARNERS]
    if args.check:
        if recs:
            print(f"recorded: {len({k for k in REC_HITS})} of {len(recs)} recordings match a text and voice the deck plays")
        return
    make_sounds([j for d in decks for j in d["jobs"]], args.no_sound, "khmer")
    OUT.mkdir(exist_ok=True)
    files = set()
    for d in decks:
        files |= write_web(**d["web"], no_sound=args.no_sound)
    if not args.no_sound:
        stale = sync_audio(files)
        print(f"{len(files)} audio files ({stale} stale removed)")
    write_recorded(recs, WEB / "deck.json")
    write_questions()


def compose(E, lex):
    """One learner's deck, checked and in order: its rows, its audio jobs, its card ids."""
    who = E.who
    mine, theirs = VOICES[OWN_VOICE[who]], VOICES[OTHER_VOICE[who]]
    items = load_items(E, lex)
    dialogues = load_dialogues(E, lex, {i["id"]: i["file"] for i in items})
    prices = price_drill(E, lex)
    sounds = load_sounds(E, lex)
    alike = load_homographs(E, lex)
    by_km = defaultdict(list)
    for it in items:
        by_km[khmer_of(it["toks"]).rstrip("?!")].append(it)
    for km, its in by_km.items():
        if len(its) > 1:
            E.err(", ".join(f"{i['file']}:{i['id']}" for i in its), f"same Khmer on several cards: {km}")
    def en_core(en):
        e = re.sub(r"\(.*?\)", "", str(en).lower())
        e = re.sub(r"\b(oh|really|so|just|please|ok|okay|hey|babe|bong|oun)\b", "", e)
        return re.sub(r"[^a-z0-9]", "", e)
    loose = defaultdict(list)
    for it in items:
        if "S" in it["dir"]:
            loose[en_core(it["en"])].append(it)
    for k, its in loose.items():
        if k and len(its) > 1:
            E.warn(", ".join(f"{i['file']}:{i['id']}" for i in its),
                   "Say cards with near-identical English: " + " | ".join(f"{i['en']} [{i.get('cue') or i['ctx']}]" for i in its))
    for it in items:
        if it.get("after") in E.elsewhere:
            it["after"] = None
    by_id = {i["id"]: i for i in items}
    for it in items:
        if it.get("after") and it["after"] not in by_id:
            E.err(f"{it['file']}:{it['id']}", f"after: unknown id {it['after']}")
        for k in ("also", "same"):
            if isinstance(it.get(k), list):
                it[k] = present(E, it[k], by_id, "S")
        if isinstance(it.get("answers"), str) and not present(E, [it["answers"]], by_id, "L"):
            it["answers"] = None
    # Reply links: a reply that is word for word another phrase (its Khmer, ?! aside) is that
    # phrase; the app waits for it, and the same Khmer gets the same English.
    reply_links = {}
    for it in items:
        if not it.get("reply") or "|" not in str(it["reply"]):
            continue
        toks, en = reply_parts(it)
        same = [o for o in by_km.get(khmer_of(toks).rstrip("?!"), []) if o["id"] != it["id"]]
        if same:
            reply_links[it["id"]] = same[0]["id"]
            if en_core(same[0]["en"]) != en_core(en):
                E.warn(f"{it['file']}:{it['id']}", f"reply is the phrase {same[0]['id']} but its English differs: "
                       f"{en!r} vs {same[0]['en']!r} (same Khmer, same English)")
    # Turn links: one of his dialogue lines that is word for word a phrase. The your-turn card
    # waits for that phrase, and hides the line's meaning behind the hint (he has learned it);
    # a line no phrase teaches shows its meaning (say it in context).
    line_links = defaultdict(dict)
    for d in dialogues:
        for i, ln in enumerate(d["lines"]):
            same = by_km.get(khmer_of(ln["toks"]).rstrip("?!"), []) if ln.get("you") else []
            if same:
                line_links[d["id"]][i] = same[0]["id"]
    scenes, same_as = defaultdict(list), defaultdict(set)
    for it in items:
        where = f"{it['file']}:{it['id']}"
        for other in it.get("also") or []:
            if other not in by_id:
                E.err(where, f"also: unknown id {other}")
            elif other == it["id"]:
                E.err(where, "also: lists the note itself")
            elif "S" not in by_id[other]["dir"]:
                E.err(where, f"also: {other} isn't something the learner says (no S)")
        for other in it.get("same") or []:
            if other not in by_id:
                E.err(where, f"same: unknown id {other}")
            elif other == it["id"]:
                E.err(where, "same: lists the note itself")
            elif "S" not in by_id[other]["dir"]:
                E.err(where, f"same: {other} isn't something the learner says (no S)")
            else:  # an equally right answer works both ways
                same_as[it["id"]].add(other)
                same_as[other].add(it["id"])
        if it.get("scene"):
            sc = str(it["scene"]).strip()
            scenes[re.sub(r"[^a-z0-9 ]", "", sc.lower())].append(it)
            core = re.sub(r"[^a-z0-9 ]", "", str(it["en"]).lower()).strip()
            if len(core.split()) >= 2 and core in re.sub(r"[^a-z0-9 ]", "", sc.lower()):
                E.warn(where, f"the scene gives the English away: {sc!r}")
            shared = content_words(str(it["en"])) & content_words(sc)
            if shared:
                E.warn(where, f"scene shares {', '.join(sorted(shared))} with the English {it['en']!r}: "
                       "describe the moment, not the words")
    for _, its in scenes.items():
        if len(its) > 1:
            E.err(", ".join(f"{i['file']}:{i['id']}" for i in its),
                  f"two notes with the same scene, unanswerable: {its[0]['scene']!r} (use also: on one)")
    topics = load_topics(E, items, dialogues)
    check_topic_talks(E, items, dialogues)
    families = load_families(E, by_id)
    packs = load_packs(E, by_id, {d["id"] for d in dialogues}, topics)
    groups = load_groups(E, items + dialogues)
    emergency = load_emergency(E, by_id)
    cards = card_ids(items, dialogues)
    shipped, retired = read_ids(SHIPPED[who]), read_ids(RETIRED[who])
    why = {"listen": "its dir lost L", "say": "its dir lost S",
           "reply": "its reply was removed, marked reply_by: them, or its dir lost L",
           "scene": "its scene was removed or its dir lost S", "turn": "turn: false, or no line is the learner's any more"}
    for cid in sorted(cards & retired):
        E.err(cid, f"is a living card: take it out of {RETIRED[who].name}, or nobody would notice it going missing")
    for cid in sorted(shipped - cards - retired):
        nid, kind = cid.rsplit(":", 1)
        gone = "the note is gone" if nid not in by_id and nid not in {d["id"] for d in dialogues} else why.get(kind, "")
        E.err(cid, f"card was shipped and is gone ({gone}): learners' progress is keyed on it. "
                   f"Restore it, or list it in {RETIRED[who].name} with a reason")
    stop_on(E)

    taught = {w for it in items for w, _ in it["toks"]}
    patterns = load_patterns(E, lex, by_id, taught, by_km)
    stop_on(E)
    used = Counter(w for it in items + dialogues for w, _ in it["toks"])
    used.update(w for it in items if it.get("reply") for w, _ in reply_parts(it)[0])
    ordered = order_items(items, families, who)
    check_after(E, ordered)
    starter = load_starter({i["id"]: i for i in items}, who, E)
    n_starter = min(len(starter), DLG_STARTER)
    sequence = place_dialogues(ordered, dialogues, n_starter, lex, E)
    levels = level_cutoffs(sequence, {i["id"] for i in starter})
    practice = practice_orders(sequence, reply_links, line_links)
    answers = answer_links(items, reply_links, {it["id"]: p for p, it in enumerate(sequence)})
    leads = {it["id"]: lead_of(it, answers, by_id, lambda it: it["dir"] == "S" and not own_line(it)) for it in items}
    leads.update({d["id"]: ({"hear": talk_line(d["ctx"])} if talk_line(d["ctx"]) else {}) for d in dialogues})
    check_cues(E, items, answers, leads, by_id, address_words=ADDRESS_WORDS)
    stop_on(E)
    write_cues(OUT / ("cues.tsv" if who == "man" else "cues-woman.tsv"), items, leads, by_id)

    rows = []
    jobs = []
    for p, it in enumerate(sequence):
        if it.get("dlg"):
            rows.append(dialogue_row(it, p, jobs))
            continue
        text = tts_text(it["toks"])
        # Listen side: L cards use the speaker's voice; LS cards the other one's (a man hears
        # a woman, most people talking to him are; a woman hears a man), except the learner's own
        # lines ("you, ordering"). Say side: the learner's own voice, the model to copy. S-only
        # notes have no listen side.
        listen_voice = (VOICES[it["lv"]] if it.get("lv") else VOICES[it["spk"]] if it["dir"] == "L" else
                        theirs if it["dir"] == "LS" and not own_line(it) else mine)
        say_voice = mine
        a, s = audio_name(listen_voice, text, "+0%"), audio_name(listen_voice, text, SLOW_RATE)
        sa, ss = audio_name(say_voice, text, "+0%"), audio_name(say_voice, text, SLOW_RATE)
        jobs += [(a, listen_voice, text, "+0%"), (s, listen_voice, text, SLOW_RATE)]
        if "S" in it["dir"] and (sa, ss) != (a, s):
            jobs += [(sa, say_voice, text, "+0%"), (ss, say_voice, text, SLOW_RATE)]
        # Khmer inside the reply and the note plays on tap. The reply is the learner's answer (own
        # voice, like the say side), or with reply_by: them the other person's (a woman's, but a
        # woman's boyfriend's in a line that changed sides); it also gets a slow clip for the
        # reply card. Note snippets use the word voice, so single words reuse word audio.
        snips, reply_slow = {}, None
        reply_voice = mine if it.get("reply_by") != "them" else theirs if it.get("partner") else VOICES["f"]
        if it.get("reply"):
            t = tts_text(reply_parts(it)[0])
            snips[t] = audio_name(reply_voice, t, "+0%")
            reply_slow = audio_name(reply_voice, t, SLOW_RATE)
            jobs.append((reply_slow, reply_voice, t, SLOW_RATE))
        for m in BRACE_RE.finditer(str(it.get("note") or "")):
            t = tts_text(tokenize(m.group(1)))
            snips.setdefault(t, audio_name(VOICES["f"], t, "+0%"))
        jobs += [(name, reply_voice if it.get("reply") and i == 0 else VOICES["f"], t, "+0%")
                 for i, (t, name) in enumerate(snips.items())]
        steps = [(toks, audio_name(say_voice, tts_text(toks), "+0%")) for toks in build_up(it)]
        jobs += [(name, say_voice, tts_text(toks), "+0%") for toks, name in steps]
        rows.append({
            "it": it, "pos": p, "audio": a, "slow": s, "say_audio": sa, "say_slow": ss, "snips": snips,
            "reply_slow": reply_slow, "steps": steps, "same": sorted(same_as.get(it["id"], ())),
        })

    drill_jobs(prices, jobs)
    pattern_jobs(patterns, jobs, mine)
    # Khmer inside the sound guides plays on tap, like note snippets (the word voice). Every word
    # they use (and every word a card uses) gets word audio in both voices.
    sound_snips = {}
    for g in sounds:
        for text in sound_texts(g):
            for m in BRACE_RE.finditer(text):
                t = tts_text(tokenize(m.group(1)))
                sound_snips.setdefault(t, audio_name(VOICES["f"], t, "+0%"))
    jobs += [(name, VOICES["f"], t, "+0%") for t, name in sound_snips.items()]
    words = sorted(set(used) | sound_words(sounds))
    if who == "man":
        report(items, ordered, lex, used, E.warnings, rows, prices, practice)
        write_sounds_report(lex, sounds, words)
        print("levels: " + ", ".join(f"{l['level']} skips the first {l['pos']} of {len(sequence)}" for l in levels))
        write_order(rows, lex, practice)
    else:
        report_woman(E, items, dialogues, rows)

    word_audio = {w: audio_name(VOICES["f"], w, "+0%") for w in words}
    said_m = lambda w: SILENT_FOR_HIM.get(w, w)  # noqa: E731
    word_audio_m = {w: audio_name(VOICES["m"], said_m(w), "+0%") for w in words}
    jobs += [(name, VOICES["f"], w, "+0%") for w, name in word_audio.items()]
    jobs += [(name, VOICES["m"], said_m(w), "+0%") for w, name in word_audio_m.items()]
    return {"jobs": jobs, "web": dict(
        rows=rows, lex=lex, used=words, alike=alike, word_audio=word_audio, prices=prices, levels=levels, practice=practice,
        reply_links=reply_links, line_links=line_links, leads=leads, word_audio_m=word_audio_m, packs=packs,
        patterns=patterns_export(patterns, lex), groups=groups,
        sounds=sounds_export(sounds, lex, word_audio, word_audio_m, sound_snips), sound_order=[g["id"] for g in sounds],
        topics=topics, emergency=emergency, who=who)}


def dialogue_row(d, p, jobs):
    """One dialogue in the study order; adds its line (and note snippet) audio to `jobs`.
    Each line is spoken in its speaker's voice, at normal and slow speed."""
    lines = []
    for ln in d["lines"]:
        text, voice = tts_text(ln["toks"]), line_voice(d, ln)
        a, s = audio_name(voice, text, "+0%"), audio_name(voice, text, SLOW_RATE)
        jobs += [(a, voice, text, "+0%"), (s, voice, text, SLOW_RATE)]
        lines.append({**ln, "audio": a, "slow": s})
    snips = {}
    for m in BRACE_RE.finditer(d["note"]):
        t = tts_text(tokenize(m.group(1)))
        snips.setdefault(t, audio_name(VOICES["f"], t, "+0%"))
    jobs += [(name, VOICES["f"], t, "+0%") for t, name in snips.items()]
    return {"it": d, "pos": p, "dlg": True, "lines": lines, "snips": snips}
