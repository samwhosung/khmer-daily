"""English text: words and their meanings, "Build it up" pieces, numbers."""

import unittest

from builder.english.text import build_up, key_of, match, mix_up, number_gloss, number_words, pieces, read_gloss, words_of

LEX = {key_of(w) for w in (
    "can I", "can I get", "can", "I", "get", "a", "coffee", "coffees", "the", "check", "I'm", "fine", "how much", "how", "much", "is it", "is", "it",
    "take off", "take", "off", "your", "shoes", "no", "thanks", "at", "p.m.", "p.m. show", "show", "you", "and you", "and", "Wi-Fi", "what's", "to", "go",
    "for", "or", "here", "don't", "smoke", "in", "room", "please", "you're", "ready", "call me", "when", "wants to", "would you like")}


def cut(text, own=()):
    ws = words_of(text)
    chips, missing = match(ws, LEX, own)
    return [c.key for c in chips], missing


class Words(unittest.TestCase):
    def test_words_without_their_punctuation(self):
        self.assertEqual([w.text for w in words_of("Hi! What's the Wi-Fi (password)?")], ["Hi", "What's", "the", "Wi-Fi", "password"])
        self.assertEqual([w.key for w in words_of("At 10 p.m., it’s $2.50 …")], ["at", "10", "pm", "it's", "$2.50"])

    def test_a_pause_after_a_word(self):
        self.assertEqual([w.pause for w in words_of("No, thanks. OK")], [True, True, False])

    def test_places_in_the_text(self):
        text = "“Yes,” she said"
        self.assertEqual([text[w.start:w.end] for w in words_of(text)], ["Yes", "she", "said"])

    def test_keys_ignore_case_and_punctuation(self):
        self.assertEqual(key_of("Can I get…"), "can i get")
        self.assertEqual(key_of("I’m"), key_of("i'm"))


class Match(unittest.TestCase):
    def test_longest_entry_first(self):
        self.assertEqual(cut("Can I get a coffee?"), (["can i get", "a", "coffee"], []))

    def test_an_entry_never_crosses_a_pause(self):
        self.assertEqual(cut("Can I, get")[0], ["can i", "get"])
        self.assertEqual(cut("And, you?")[0], ["and", "you"])

    def test_a_contraction_is_its_own_word(self):
        self.assertEqual(cut("I'm fine. You're ready"), (["i'm", "fine", "you're", "ready"], []))

    def test_missing_words_are_named_as_written(self):
        self.assertEqual(cut("Can I get Pizza?"), (["can i get"], ["Pizza"]))

    def test_numbers_need_no_entry(self):
        self.assertEqual(cut("$5 or 2,000 at 7:30"), (["$5", "or", "2,000", "at", "7:30"], []))
        self.assertEqual([number_gloss(k) for k in ("$5", "7:30", "12", "coffee")], ["5 ដុល្លារ", "ម៉ោង 7:30", "12", None])

    def test_a_meaning_of_its_own_takes_a_longer_entry_apart(self):
        self.assertEqual(cut("Can I get a coffee?", {"get"})[0], ["can i", "get", "a", "coffee"])

    def test_a_meaning_of_its_own_joins_words_the_lexicon_has_apart(self):
        self.assertEqual(cut("The check, please", {"the check"})[0], ["the check", "please"])

    def test_every_word_is_in_exactly_one_chip(self):
        ws = words_of("Please don't smoke in the room, thanks")
        chips, missing = match(ws, LEX)
        self.assertEqual((sum(c.n for c in chips), missing), (len(ws), []))

    def test_reading_a_gloss_line(self):
        self.assertEqual(read_gloss("no = អត់ | Get in = ឡើង"), [("no", "no", "អត់"), ("Get in", "get in", "ឡើង")])
        for bad in ("no", "no =", "= អត់", "no = អត់ |"):
            with self.assertRaises(ValueError):
                read_gloss(bad)


class Pieces(unittest.TestCase):
    def parts(self, text, lex=LEX):
        return pieces(text, match(words_of(text), lex)[0])

    def test_cuts_where_a_piece_sounds_right(self):
        for text, want in {
            "Please don't smoke in the room": None,
            "How much to the airport?": ["How much", "to the airport?"],
            "Please take off your shoes": ["Please take off", "your shoes"],
            "Can I see your passport, please?": ["Can I see", "your passport,", "please?"],
            "Call me when you're ready": ["Call me", "when you're ready"],
            "I'll be there in five minutes": ["I'll be there", "in five minutes"],
            "I'll give you a discount": ["I'll give you", "a discount"],
            "My mom wants to meet you": ["My mom", "wants to meet you"],
            "Please show me on the map": ["Please show me", "on the map"],
            "Would you like some tea?": ["Would you like", "some tea?"],
        }.items():
            with self.subTest(text):
                got = self.parts(text)
                self.assertGreaterEqual(len(got), 2)
                if want:
                    self.assertEqual(got, want)

    def test_a_verb_of_two_words_stays_together(self):
        for text in ("Please turn on the light", "Can you put on your helmet?", "Please fill in this form"):
            self.assertFalse([p for p in self.parts(text) if p.startswith(("on ", "in "))], text)

    def test_nothing_is_lost(self):
        for text in ("Do you have a room for tonight?", "Sorry, we don't have that", "It's late, go to sleep"):
            self.assertEqual(" ".join(self.parts(text)), text)

    def test_never_inside_an_entry_or_after_a_small_word(self):
        for text in ("Please take off your shoes", "Is there a pharmacy near the hotel?", "Can you take a photo of us?"):
            for p in self.parts(text)[:-1]:
                self.assertNotIn(words_of(p)[-1].key, {"a", "the", "your", "of", "near"})

    def test_builds_up_from_the_end(self):
        self.assertEqual(build_up(["Can I see", "your passport,", "please?"]), ["please?", "your passport, please?"])


class Numbers(unittest.TestCase):
    def test_in_words(self):
        self.assertEqual([number_words(n) for n in (0, 13, 40, 45, 115, 12500, 100000)],
                         ["zero", "thirteen", "forty", "forty-five", "one hundred fifteen", "twelve thousand five hundred", "one hundred thousand"])

    def test_what_sounds_alike(self):
        self.assertEqual([mix_up(n) for n in (13, 15, 50, 90, 20, 45, 7)], [30, 50, 15, 19, None, None, None])
