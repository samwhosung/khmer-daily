"""One source, two learners (decisions/0016): [his|hers], woman: and only:."""

import re

from .base import BRACE_RE, LEARNERS, OWN_VOICE, YOU

ALT_RE = re.compile(r"\[([^\[\]|]*)\|([^\[\]|]*)\]")
SHE_RE = re.compile(r"\b(she|she's|she'd|she'll|her|hers|herself|girlfriend|girlfriends|gf|wife|wives|girl|girls|lady|ladies|babe|handsome|man|guy|guys|dude|sir|mister)\b", re.I)


def pick(v, who):
    """`[his|hers]` in any text, resolved for one learner."""
    if isinstance(v, str):
        return ALT_RE.sub(lambda m: m[1 + LEARNERS.index(who)], v)
    if isinstance(v, list):
        return [pick(x, who) for x in v]
    if isinstance(v, dict):
        return {pick(k, who): pick(x, who) for k, x in v.items()}
    return v


def has_alt(v):
    if isinstance(v, str):
        return bool(ALT_RE.search(v))
    return any(has_alt(x) for x in (v.values() if isinstance(v, dict) else v if isinstance(v, list) else ()))


FLIP = {"L": "S", "S": "L", "LS": "LS"}
SAY_KEYS = {"scene", "also", "same", "chunks", "cue", "answers"}  # only on something the learner says


def flip_ctx(ctx):
    """The listen line of a couple's phrase that changes sides: "❤️ to her, texting" ↔ "❤️ him, texting". Where it only
    says who speaks, that is written out: "❤️ to her" ↔ "❤️ he says it to you"."""
    m = re.match(r"^([^\w\"'(“]*)she says it to you$", str(ctx))
    if m:
        return f"{m[1]}to him"
    m = re.match(r"^([^\w\"'(“]*)(you, )?(to )?her\b(.*)$", str(ctx), re.S)
    if m and m[3] and not m[4]:
        return f"{m[1]}he says it to you"
    return f"{m[1]}{'' if m[3] else 'to '}him{m[4]}" if m else None


def for_learner(E, where, it, who):
    """One source note or conversation as this learner gets it (None: not in this deck).

    `only: man|woman` leaves it out of the other deck. `woman:` says what else is different for her:
    `same` (read, and it fits as it is), `skip`, `flip` (the couple's roles: his line becomes one she
    hears, and the other way round) or a mapping of fields, with `flip: true` in it if it flips too."""
    it = dict(it)
    only, w = it.pop("only", None), it.pop("woman", None)
    if only not in (None, *LEARNERS):
        E.err(where, f"only: must be man or woman, got {only!r}")
    if only not in (None, who) or (who == "woman" and w == "skip"):
        return None
    if only and w is not None:
        E.err(where, f"only: {only} and woman: don't go together")
    if isinstance(it.get("spk"), str) and "|" in it["spk"]:
        it["spk"] = it["spk"].split("|")[LEARNERS.index(who)].strip()
    for ln in it.get("lines") or []:
        if isinstance(ln, dict) and isinstance(ln.get("spk"), str) and "|" in ln["spk"]:
            ln["spk"] = ln["spk"].split("|")[LEARNERS.index(who)].strip()
    if who == "man":
        if w is not None and w not in ("same", "skip", "flip") and not isinstance(w, dict):
            E.err(where, f"woman: must be same, skip, flip or a mapping of fields, got {w!r}")
        return pick(it, who)
    # Hers from here on.
    own = dict(w) if isinstance(w, dict) else {}
    flips = w == "flip" or own.pop("flip", False) is True
    unseen = w is None and not has_alt(it) and SHE_RE.search(" ".join(gendered_text(it)))
    if unseen:
        E.err(where, f"says \"{unseen[0]}\", so say what a woman gets: [his|hers] in the text, woman: flip / skip / {{field: value}}, "
                     "or woman: same if it fits her as it is (khmer/STYLE.md \"For women\")")
    out = pick(it, who)
    if flips:
        if out.get("lines"):
            E.err(where, "woman: flip is for phrases; give a conversation its lines for her")
        d = FLIP.get(str(out.get("dir")))
        # The words stay with the person who says them: his line keeps his voice, now that she hears it.
        out["dir"], out["spk"] = d, out.get("spk") or ("f" if out.get("dir") == "L" else "m")
        if out.get("reply"):  # his answer is now what he says to her, and hers is what she answers
            by = out.pop("reply_by", None)
            if by == "you" or (by is None and d == "S"):
                out["reply_by"] = "them"
        if "ctx" not in own:
            own["ctx"] = flip_ctx(it["ctx"]) or pick(it["ctx"], who)
        out["partner"] = True
    out.update(pick(own, who))
    if "S" not in str(out.get("dir", "S")):  # these are for something the learner says
        for k in SAY_KEYS - set(own):
            out.pop(k, None)
    elif out.get("dir") == "S" and "km" not in own:
        out.update({k: her_yes(out[k]) for k in ("km", "chunks") if isinstance(out.get(k), str)})
    if isinstance(out.get("reply"), str) and out.get("reply_by") != "them" and "reply" not in own:
        out["reply"] = her_yes(out["reply"])
    for ln in out.get("lines") or []:
        if isinstance(ln, dict) and str(ln.get("who") or "").strip() == YOU:
            ln["spk"] = OWN_VOICE[who]
            if isinstance(ln.get("km"), str):
                ln["km"] = her_yes(ln["km"])
    return {k: v for k, v in out.items() if v is not None}  # `scene: null` in woman: drops the scene


def her_yes(km):
    """A man answers បាទ, a woman ចាស."""
    return re.sub(r"(?<![ក-៿])បាទ(?![ក-៿])", "ចាស", km)


def gendered_text(it):
    """The English a learner reads on a note or conversation, for "she", "her", "girlfriend"…"""
    out = [it.get(k) for k in ("en", "ctx", "scene", "cue", "title")]
    out.append(BRACE_RE.sub(" ", str(it.get("note") or "")))
    if "|" in str(it.get("reply") or ""):
        out.append(str(it["reply"]).split("|", 1)[1])
    for ln in it.get("lines") or []:
        if isinstance(ln, dict):
            out += [ln.get("who"), ln.get("en"), ln.get("cue")]
    return [str(x) for x in out if x]


def present(E, ids, by_id, kind=None):
    """A list of note ids without the ones this learner's deck leaves out. `kind` ("S", "L"): a woman's
    deck also drops the ones that changed sides (the man's deck, checked first, reports real mistakes)."""
    return [n for n in ids if n not in E.elsewhere
            and not (E.who == "woman" and kind and n in by_id and kind not in by_id[n]["dir"])]
