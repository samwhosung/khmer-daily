/**
 * "Say this to someone today" (the end of a session): phrases that start a chat or give a
 * compliment, and are fine to say to anyone, wherever he lives and whatever he does here.
 * He may see the pick late in the evening, so nothing that only fits the morning. Picked by hand
 * from the deck; endPicks.ts takes one he knows well. English Daily's have en- ids; they fit a
 * guest as well as a foreign friend; nothing that would make a woman traveling alone uneasy ("Where are
 * you staying?"). An id that leaves the deck is simply skipped.
 */
export const SAY_TODAY: readonly string[] = [
  // Hello, how are you, where are you off to
  'hello-elders', 'eaten-yet', 'how-are-you', 'hows-it-going', 'where-going', 'where-you-been', 'where-go-today-q',
  'tonight-plans-q', 'free-today-q', 'good-day-q', 'work-tiring-q', 'off-work-yet-q', 'having-fun-q', 'hows-family-q',
  // Getting to know someone
  'hometown-q', 'where-live', 'live-near-q', 'like-to-do-q', 'what-do-every-day-q', 'how-many-siblings-q', 'worked-here-long-q', 'which-team-q',
  // At a stall or a table
  'selling-well-q', 'what-selling-q', 'busy-today', 'whats-good', 'so-delicious', 'who-cooked', 'teach-me-cook', 'good-and-cheap', 'cooking-what-q',
  // Compliments
  'nice-shirt', 'shop-looks-good-on-you', 'where-bought-q', 'so-clever', 'sing-beautifully', 'lovely-house', 'khmer-people-kind',
  // Small talk about here and today
  'so-hot', 'so-many-mosquitoes', 'happy-today', 'learning-khmer', 'teach-me-khmer',
  // English Daily: saying hello
  'en-how-are-you', 'en-nice-to-meet-you', 'en-whats-your-name', 'en-nice-see-again', 'en-remember-you',
  // Getting to know someone
  'en-where-from', 'en-first-time-here', 'en-how-long-staying', 'en-live-here', 'en-what-do-you-do', 'en-speak-khmer', 'en-learn-khmer',
  // Cambodia
  'en-welcome-to-cambodia', 'en-like-cambodia', 'en-like-khmer-food', 'en-tried-amok', 'en-been-angkor', 'en-visit-kampot', 'en-hot-today', 'en-from-cambodia',
  // Being kind
  'en-need-help', 'en-are-you-ok', 'en-enjoy-trip', 'en-have-a-nice-day', 'en-take-care', 'en-see-you-tomorrow',
  // About him
  'en-learning-english', 'en-english-not-good', 'en-take-photo',
]

/**
 * More of them for whoever picked the topic (deck/khmer/topics.yaml): right there, and odd or too close for anyone else. Each has a few of
 * the topic's first phrases, for the first week. Many have two or three topics, so nothing that only one kind of person can say ("I'm your
 * guide today": a driver who also shows people around isn't). A topic with the same name in both apps has both's; English Daily's
 * `travel` has none, since its phrases are for the airport and abroad.
 */
export const SAY_TODAY_TOPICS: Readonly<Record<string, readonly string[]>> = {
  partner: [
    'miss-you', 'love-you', 'so-beautiful', 'so-cute', 'smile-is-beautiful', 'your-cooking-is-the-best', 'sleep-well', 'ride-carefully', 'take-care', 'what-cook-tonight-q',
    // A woman's: in his deck these are lines he hears.
    'she-misses-you', 'she-loves-you', 'handsome',
    'en-i-love-you', 'en-i-miss-you', 'en-happy-with-you', 'en-partner-how-was-your-day', 'en-partner-whats-for-dinner', 'en-call-me-tonight', 'en-come-home-early',
  ],
  village: ['uncle-eaten-yet', 'grandma-how-are-you', 'your-food-tastiest-auntie', 'anything-i-can-help-q', 'what-ceremony-q', 'what-do-you-grow-q', 'rice-good-this-year-q', 'meal-let-me-help', 'ill-wash-dishes'],
  roots: ['roots-my-parents-are-khmer', 'roots-as-good-as-my-moms', 'roots-ill-call-again-sunday', 'roots-miss-your-cooking-grandma', 'roots-speak-like-a-little-kid'],
  school: [
    'i-teach-english', 'which-school-teach-q', 'what-grade-teach-q', 'class-homework-done-q', 'doing-very-well-in-school', 'class-try-again', 'class-its-ok-if-its-wrong',
    'en-study-what-are-you-studying', 'en-study-what-year-are-you-in', 'en-study-when-is-the-test', 'en-study-finish-your-homework', 'en-study-borrow-a-pen', 'en-study-whats-the-homework',
  ],
  work: ['work-is-he-here-yet-q', 'work-what-time-is-the-meeting-q', 'work-dont-work-too-hard', 'work-not-gone-home-yet-q', 'work-great-job', 'work-thank-you-everyone', 'did-you-bring-lunch-today-q', 'going-for-food-buy-you-anything-q'],
  business: ['please-come-again-customers', 'what-did-customers-order-q', 'how-much-did-we-sell-today-q', 'better-now-than-before', 'work-go-eat-ill-watch-the-shop', 'lets-close-the-shop'],
  renting: ['open-the-gate-please', 'bring-two-jugs-of-water', 'does-it-flood-here-q', 'when-power-back-q', 'dogs-barked-all-night', 'karaoke-next-door'],
  travel: ['can-i-walk-there-q', 'anywhere-fun-around-here-q', 'is-the-road-good-q', 'want-to-see-the-photo-q', 'traveling-around-the-provinces'],
  kids: ['how-old-is-your-child-q', 'what-playing-q', 'what-grade-q', 'so-big-now', 'lets-play', 'want-ice-cream-q'],
  night: ['cheers', 'sing-a-song', 'play-pool-q', 'whos-paying-q', 'just-a-little'],
  massage: ['so-comfy', 'softer', 'just-right', 'en-massage-would-you-like', 'en-massage-how-long', 'en-massage-any-pain', 'en-massage-pressure', 'en-massage-relax', 'en-massage-tell-me', 'en-massage-what-kind'],
  // English Daily: what a guest, a customer or a colleague likes to hear
  drive: ['en-need-tuktuk', 'en-ride-where-to', 'en-get-in', 'en-ride-were-here', 'en-ride-where-stop', 'en-ride-need-a-ride-tomorrow', 'en-ride-dont-forget-phone', 'en-ill-wait-here', 'en-want-a-tour'],
  hotel: ['en-hotel-welcome', 'en-hotel-reservation', 'en-hotel-nights', 'en-hotel-here-key', 'en-hotel-one-bed-or-two', 'en-hotel-this-way', 'en-hotel-help-with-bags', 'en-hotel-how-was-your-stay'],
  tours: ['en-tour-watch-step', 'en-tour-everyone-here', 'en-tour-one-hour-here', 'en-tour-take-your-picture', 'en-tour-boat-ride', 'en-tour-thanks-for-coming'],
  food: ['en-food-how-many', 'en-food-menu', 'en-food-here-or-to-go', 'en-food-enjoy', 'en-food-everything-ok', 'en-food-drink', 'en-food-spicy', 'en-food-sit-anywhere', 'en-food-what-like'],
  shop: ['en-shop-help', 'en-shop-what-size', 'en-shop-how-many', 'en-shop-what-looking-for', 'en-shop-take-a-look', 'en-shop-try-on', 'en-shop-how-about', 'en-shop-is-it-for-you'],
  repair: ['en-may-i-take-a-look', 'en-house-its-fixed', 'en-house-fix-when-did-it-start', 'en-house-fix-found-the-problem', 'en-house-fix-tomorrow-morning-ok', 'en-repair-ready-in-an-hour'],
  beauty: ['en-hair-how-would-you-like-it', 'en-hair-this-much', 'en-hair-same-as-last-time', 'en-hair-wash-first', 'en-hair-is-the-length-ok', 'en-nails-what-color'],
  bar: ['en-bar-what-get', 'en-bar-bottle-can-draft', 'en-bar-glass-ice', 'en-bar-coming-right-up', 'en-bar-another', 'en-bar-good-shot', 'en-how-about-some-water'],
  house: ['en-house-what-cook-tonight', 'en-house-what-time-dinner', 'en-house-package', 'en-nanny-shoes-on', 'en-house-wash-your-hands', 'en-house-time-for-bath'],
  office: ['en-office-send-file', 'en-office-what-time-meeting', 'en-office-just-sent-it', 'en-office-when-need-it', 'en-office-working-on-it', 'en-office-its-done'],
  job: ['en-job-working-hours', 'en-job-still-open', 'en-job-leave-my-cv', 'en-job-thank-you-for-your-time', 'en-job-are-you-hiring', 'en-job-looking-for-a-job'],
}
