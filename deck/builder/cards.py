"""Which cards a phrase or conversation has (decisions/0009)."""


def reply_card(it):
    """A note said to him with his natural answer gets a reply card (not when the reply is theirs)."""
    return bool(it.get("reply")) and it.get("reply_by") != "them" and "L" in str(it.get("dir"))


def scene_card(it):
    return bool(it.get("scene")) and "S" in str(it.get("dir"))


def turn_card(d):
    """A dialogue with a line of his gets a your-turn card, unless it opts out (`turn: false`)."""
    return d.get("turn", True) is not False and any(ln.get("you") for ln in d["lines"])


def card_ids(items, dialogues):
    ids = {f"{it['id']}:{kind}" for it in items for kind, d in (("listen", "L"), ("say", "S")) if d in it["dir"]}
    ids |= {f"{it['id']}:reply" for it in items if reply_card(it)}
    ids |= {f"{it['id']}:scene" for it in items if scene_card(it)}
    ids |= {f"{d['id']}:listen" for d in dialogues}
    return ids | {f"{d['id']}:turn" for d in dialogues if turn_card(d)}
