# 0012 — Study order: look-alikes apart, additions spread out

date: 2026-12-22
status: accepted

The December audit looked at which cards learners fail most. Two things in the build's order made them worse, and adding 553 phrases at once would have made both of them bigger.

- **Look-alikes came close together.** Most of the worst cards belong to about 40 small families that differ in one small word ("I'm going" / "I'm on my way" / "I have to go") or share their English ("Really?" has three). Learned in the same week, they blur.
- **Additions came last.** The build spreads a theme file evenly over its band by position in the file. Phrases added at the end of a file all landed at the end of the band, around day 85, however useful they are.

## Decided

- `deck/khmer/families.yaml` lists the families with the reason. Outside the hand-picked starter, the build keeps members at least 90 phrases apart (about 10 study days at 15 new cards a day) as long as the band has anything else to offer.
- Phrases added later carry `since: <year-month>`. Each batch is spread over its band on its own count, next to the older ones.
- Bedroom phrases moved up one band, so they arrive in the first months instead of the fourth. Newcomers can leave them out with the 18+ switch (0013).
- Card ids never change, so nobody's progress is touched. Someone who has already passed a position simply gets the new phrases before it first.

## Not done

- No spacing inside the starter (the first 165 phrases): its order is a hand-made story, and moving things there helps nobody who is past it.
- No automatic detection of look-alikes by spelling: it flags hundreds of harmless pairs. The list stays hand-made, fed by what people fail (`/admin`, hardest cards).
