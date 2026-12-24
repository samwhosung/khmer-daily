// The search exam: what people type at the moment they need a phrase, and what has to be among the first
// three. Taken from the diaries of the people who tried the app, from every theme, and from the most useful
// phrases of each topic. One line per search: what they type | any of these is right.
//
//   note-id   the phrase            @pack-id   the set, as the row on top      #name   the theme or heading, likewise
//   #amount   the price card        -          nothing: the course hasn't got it, and nothing is guessed
//
// Phrases that go into the course later can be just as right: add them to the line.

export const KHMER_DAILY = `
# At a counter, in the street: one word
bathroom | where-toilet-q
toilet | where-toilet-q
restroom | where-toilet-q
wc | where-toilet-q can-i-use-bathroom
pharmacy | pharmacy @clinic-pharmacy
doctor | doctor-hospital want-to-see-doctor
hospital | doctor-hospital take-me-to-hospital
airport | airport to-the-airport how-much-to-the-airport-q
bus | bus bus-station one-ticket-to-siem-reap @on-the-bus
beach | beach
river | river
market | @market-run #market
bank | bank
menu | see-menu
bill | bill-please can-i-see-the-bill-q
check | bill-please
landlord | landlord
breakfast | come-have-breakfast going-to-eat
water | water-please
coffee | iced-coffee-milk black-coffee lets-go-get-coffee ordering-coffee-want-one-too-q
beer | one-more-beer got-cold-beer
rice | rice-meal fried-rice
spicy | spicy-q not-spicy can-eat-spicy
vegetarian | veg-food-q no-meat-please dont-eat-meat
vegan | veg-food-q no-meat-please dont-eat-meat
allergy | cant-eat-peanuts-allergic allergic-to-this-medicine
allergic | cant-eat-peanuts-allergic allergic-to-this-medicine
peanuts | cant-eat-peanuts-allergic are-there-peanuts-in-this-q
wifi | wifi-password-q
password | wifi-password-q
laundry | wash-my-clothes wash-one-kilo-how-much-q are-my-clothes-ready-q hang-out-laundry
atm | bank where-can-i-get-cash-q get-cash
change | no-change change-money small-notes-q
receipt | work-do-you-have-a-receipt-q keep-the-receipt-for-me
expensive | too-expensive that-expensive
cheaper | bit-cheaper which-cheaper-q
discount | bit-cheaper
police | call-the-police police-station-where-q
ambulance | call-an-ambulance
help | help can-you-help-me
passport | lost-my-passport your-passport-please
headache | headache headache-medicine-q
diarrhea | diarrhoea
fever | fever
medicine | take-medicine do-you-have-this-medicine-q can-i-take-this-medicine-q
condom | have-a-condom-q do-you-have-condoms-q wear-a-condom
pregnant | pregnant they-say-pregnant how-many-months-pregnant-q
key | wheres-the-key-q i-lost-my-key
rent | heres-this-months-rent rent-is-due
electricity | power-cut electricity-how-much-q
haircut | haircut-how-much-q @haircut
massage | massage-q-door @massage
helmet | helmet-on do-you-have-a-helmet-q
gas | gas-pump-how-much-q ten-thousand-riel-of-gas one-bottle-of-gas fill-the-tank
parking | where-park-q moto-parking-how-much-q cant-park-here
slower | drive-slower speak-slowly
left | turn-left
straight | go-straight
tomorrow | time-tomorrow
yesterday | time-yesterday
goodbye | bye-bye
sorry | sorry
please | please-go-ahead water-please bill-please
yes | yes-male yes-female
no | no-nope
hungry | meal-im-hungry
full | meal-im-full
tired | tired-q tired-today tired-lets-rest
drunk | drunk-already think-im-drunk
married | married-already married-yet
wedding | wedding @weddings-new-year
funeral | whose-funeral-q funeral @a-funeral
birthday | happy-birthday today-is-my-birthday
teacher | im-a-teacher call-teacher-woman class-hello-teacher
homework | class-homework-done-q dlg-school-homework homework-first-then-play class-bring-me-your-homework
mosquito | so-many-mosquitoes mosquito-repellent-lotion-q light-a-mosquito-coil
dog | dog-bit-me fierce-dog please-call-your-dog
snake | snake snake-in-the-house snake-bit-me
diaper | change-the-babys-diaper
delicious | so-delicious
beautiful | so-beautiful place-so-beautiful
handsome | handsome
cheers | cheers
grandma | addr-yeay say-hello-to-grandma @day-with-grandma
uncle | addr-pou
# Half sentences and questions, no apostrophes
where is the bathroom | where-toilet-q
wheres the toilet | where-toilet-q
i want to eat | meal-im-hungry going-to-eat
im hungry | meal-im-hungry
how much | how-much
how much is it | how-much how-much-this
how much is this | how-much-this
whats this | whats-that whats-this-called
what is this called | whats-this-called
can i have the bill | bill-please can-i-see-the-bill-q
the check please | bill-please
to the airport | airport to-the-airport how-much-to-the-airport-q
i want to go to the airport | airport to-the-airport how-much-to-the-airport-q
go to the airport | airport to-the-airport how-much-to-the-airport-q
to the riverside | river to-the-riverside
bus ticket | one-ticket-to-siem-reap where-buy-bus-ticket-q
what time does the bus leave | last-bus-leaves-what-time-q bus-to-pp-time
where is the bus station | bus-station where-do-i-get-on-the-bus-q
stop here | stop-here
turn right | turn-right
slow down | drive-slower ride-carefully
too fast | drive-slower speak-slowly
no ice | no-ice
no sugar | no-sugar less-sugar doctor-told-me-no-sugar
not spicy | spicy-q not-spicy
no meat | no-meat-please
i dont eat meat | dont-eat-meat
does this have peanuts | are-there-peanuts-in-this-q
another beer | one-more-beer another-can-q
one more beer | one-more-beer
i dont understand | dont-understand
speak slowly | speak-slowly
do you speak english | anyone-speak-english-q speak-english-q
say that again | one-more-time
i dont speak khmer | not-really-little they-say-you-dont-speak-khmer
im learning khmer | learning-khmer
whats your name | whats-your-name
my name is | my-name-is my-name-is-sarah
how old are you | how-old
where are you from | from-where
im from england | im-from-england
i live in phnom penh | live-in-kampot where-live
i have a boyfriend | no-gf-yet boyfriend-mom-intro have-gf
i have a girlfriend | this-is-my-gf have-gf no-gf-yet
im married | married-already
i have two kids | i-have-two-kids
no thank you | no-thanks
not interested | no-thanks
im just looking | just-looking
can i try it on | try-on
do you have a bigger size | bigger-one what-size
can i pay by card | can-scan
can i pay with aba | can-scan can-i-have-your-aba-number-q
keep the change | keep-the-change
wrong change | you-gave-wrong-change
i lost my phone | lost-my-phone
someone stole my wallet | wallet-got-stolen
call the police | call-the-police
i need a doctor | want-to-see-doctor call-a-doctor
i feel sick | im-sick
my stomach hurts | stomachache
im allergic to peanuts | cant-eat-peanuts-allergic
it hurts here | hurts-here
i threw up | throwing-up throw-up-everything-i-eat feel-like-vomiting
blood pressure | check-your-blood-pressure-first i-have-high-blood-pressure
flat tire | flat-tyre
my moto broke down | moto-broken moto-broke-down-on-the-way
rent a motorbike | moto-rent-per-day-q
where can i park | where-park-q
wifi password | wifi-password-q
the wifi doesnt work | wifi-not-working
the ac is broken | aircon-broken
no hot water | no-hot-water water-cut
the toilet is blocked | toilet-blocked
power is out | power-cut
do you have a room | room-free-q
how much for one night | room-per-night-q
check out | when-to-leave-the-room-q leaving-today-or-staying-longer-q
good morning | good-morning
good night | good-night
see you tomorrow | see-you-tomorrow
happy new year | happy-new-year
happy birthday | happy-birthday
i love you | love-you
i miss you | miss-you
youre beautiful | so-beautiful
im sorry | sorry im-sorry-babe
what are you doing | whatcha-doing
where are you | where-are-you
where are you going | where-going
im on my way | on-my-way
im going home | ride-going-home
wait a minute | wait-a-sec
im busy | im-busy
be careful | careful-shout ride-carefully
leave me alone | want-to-be-alone-for-a-bit go-away dont-follow-me dont-touch-me
dont touch me | dont-touch-me
have you eaten | eaten-yet
im full | meal-im-full
im not hungry | meal-im-full cant-get-any-food-down
more rice | more-rice
its delicious | so-delicious
harder | harder
a bit softer | softer
turn over | turn-over
how much for an hour | price-per-hour-q
just a trim | just-take-a-little-off
too short | clothes-too-short
open your books | class-open-your-books
be quiet | class-stop-talking quiet-down
raise your hand | class-raise-your-hand
well done | so-clever work-great-job class-clap-for-him
when do i get paid | what-day-do-we-get-paid-q
day off | can-i-have-tomorrow-off-q day-off-tomorrow
im sick today | sick-cant-come-to-work im-sick work-hes-sick-today
what time is the meeting | work-what-time-is-the-meeting-q
how much is the rent | rent-q how-much-a-month-q heres-this-months-rent
when can i move in | when-can-i-move-in-q
the roof is leaking | the-roof-is-leaking
my child has a fever | my-child-has-a-high-fever
time for bed | kids-its-bedtime lets-go-to-bed
where do i sleep | where-do-i-sleep
can i help | anything-i-can-help-q offer-let-me-help want-me-to-help-q
thank you for everything | thank-you-for-letting-me-stay thanks thank-you-all-for-coming thanks-for-looking-after-me
can i take a photo | photos-allowed-here-q
is it far | place-far-q
no time | im-busy in-a-hurry want-to-but-no-time hurry-another-day-ok
# Slips and other spellings
bathrom | where-toilet-q
tolet | where-toilet-q
expencive | too-expensive that-expensive
tommorow | time-tomorrow
recipt | work-do-you-have-a-receipt-q keep-the-receipt-for-me
delicous | so-delicious
vegeterian | veg-food-q no-meat-please dont-eat-meat
thankyou | thanks
howmuch | how-much
colour | other-colours what-color-do-you-want-q
petrol | gas-pump-how-much-q ten-thousand-riel-of-gas do-you-sell-gas-q one-bottle-of-gas fill-the-tank
tuktuk | tuk-tuk-q
# Khmer the way he heard it
orkun | thanks
akun | thanks
som toh | sorry
sus dey | hello
sok sabay | how-are-you hello
chum reap suor | hello-elders
ot te | no-nope
ot mean | dont-have-it no-money
tlai na | too-expensive that-expensive
pon man | how-much
bontub tuk | where-toilet-q can-i-use-bathroom
chnganh | so-delicious
knyom sralanh oun | love-you
srolanh bong | she-loves-you love-you
nov na | where-are-you where-are-you-on-the-phone-q bro-where-are-you where-toilet-q where-are-you-oun
tov na | where-going where-to-driver
nham bay | eaten-yet meal-come-eat lets-go-eat-friends
men ey te | no-worries no-worries-min
kit loy | bill-please
baek kong | flat-tyre
chup | stop-here
bot chveng | turn-left
# A price, and Khmer script
5000 | price-5000 #amount
$5 | n5
ប៉ុន្មាន | how-much
អរគុណ | thanks
បន្ទប់ទឹកនៅណា | where-toilet-q
សុំគិតលុយ | bill-please
# Situations, headings and sets
at the pharmacy | @clinic-pharmacy #pharmacy
clinic | @clinic-pharmacy doctor-hospital
temple | @temples pagoda
temples | @temples pagoda
date night | @date-night
moving in | @moving-in when-can-i-move-in-q
khmer new year | khmer-new-year @khmer-new-year
colors | other-colours #colors
funny | so-funny
karaoke | #karaoke
fruit | #fruit
haggling | dlg-mango-haggle bit-cheaper
# From every theme and topic
where can i buy medicine | help-buy-medicine pharmacy
im here for a volunteer job | im-a-volunteer
im a volunteer | im-a-volunteer
im a teacher | im-a-teacher
i work for an ngo | work-for-an-ngo
im new here | work-im-new-here i-just-got-here
im from canada | im-from-england im-from-america
i just got here | i-just-got-here
how long have you been here | been-here-long how-many-months-here-q
do you have kids | have-kids-q
mothers brother | roots-moms-older-or-younger-sister-q addr-pou
older brother | fam-older-brother
how are you grandma | grandma-how-are-you
hello grandma | say-hello-to-grandma greet-grandma-first grandma-how-are-you
my parents are khmer | roots-my-parents-are-khmer
i miss home | i-miss-home
can i help you cook | host-come-help-me-cook meal-let-me-help
take a shower | going-to-shower host-go-take-a-shower where-do-i-shower-q
rice field | going-to-the-rice-field-q farmer-back-from-the-rice-field-q @rice-field-day
shoes off | shoes-off do-i-take-my-shoes-off-q
where do i put my shoes | do-i-take-my-shoes-off-q shoes-off where-do-i-put-this-q class-shoes-on-the-shelf
nap time | class-nap-time
your turn | your-turn now-you-try-doing-it class-now-switch
try again | class-try-again
repeat after me | class-say-it-after-me
no class tomorrow | is-there-school-tomorrow-q class-no-class-today
baby | baby can-i-hold-the-baby-q the-baby-is-asleep
can i hold the baby | baby can-i-hold-the-baby-q
do you need to pee | do-you-need-to-pee-q
dont cry | kid-dont-cry
jealous | jealous dont-be-jealous
dont be mad | dont-be-mad
hug me | she-hug-me come-hug
when are we getting married | when-are-we-marrying
this is my girlfriend | this-is-my-gf
foot massage | foot-massage
thats too hard | too-hard-q
one more round | one-more-beer
im done drinking | done-drinking
hungover | drank-too-much
im from here | im-from-america from-where
deposit | how-much-deposit-q deposit-is-one-month
trash | where-throw-out-the-trash-q the-trash-truck-is-here
is there a guesthouse near here | guesthouse-around-here-q
can i walk there | can-i-walk-there-q
im lost | got-lost
life jacket | life-jacket-q
sunscreen | sunscreen
umbrella | take-an-umbrella
its raining | its-raining
so hot | so-hot
how do you say it in khmer | how-say-in-khmer
what does it mean | what-does-it-mean
im just kidding | just-kidding
joke | just-kidding joking-or-serious-q
only joking | just-kidding
tap is leaking | its-leaking-here
faucet | its-leaking-here
screwdriver | have-one-like-this-q
im from germany | im-from-america
or kun | thanks
let me call you back | call-you-back
no water since this morning | water-cut
visa extension | extend-visa visa-about-to-run-out
extension | extend-visa
barang | barang
long time no see | long-time-no-see
cheap | bit-cheaper which-cheaper-q cheap-cheap
too big | too-big
half a kilo | half-kilo
eggs | egg
chicken | chicken
fried rice | fried-rice
noodles | fried-noodles noodle-soup noodle-soup-please
toothache | toothache
dentist | numb-it-first toothache id-like-my-teeth-cleaned
glasses | i-forgot-my-glasses
period | on-my-period
insurance | i-have-insurance
sim card | sim-card
top up | top-up-how-much-q
wrong number | wrong-number nobody-here-by-that-name
call me back | please-tell-him-to-call-me-back call-me-te
send me the location | send-location
package | your-package-is-here
sorry im late | sorry-im-late
what time is it | what-time-now
what day | what-day-are-you-free-q
next week | next-week
are you free tomorrow | free-today-q
lets go | lets-go
hurry up | hurry-up
really | really oh-really
swear words | that-a-bad-word-q teach-me-a-swear-word
i dont know | dont-know
i forgot | forgot-word
congratulations | congratulations congrats-on-new-house
my condolences | sorry-for-your-loss
christmas | christmas-in-your-country-q
stomach ache | stomachache
# Not in the course
weed | -
heartburn | i-get-heartburn-after-i-eat
cholesterol | i-have-high-cholesterol
chainsaw | -
i have arthritis | my-joints-hurt
arthritis | my-joints-hurt
prostate | i-have-a-prostate-problem i-get-up-to-pee-many-times-at-night
# Written before anybody looked at what they find
charger | charging-cable can-i-charge-q does-anyone-have-a-charger-q
where can i charge my phone | can-i-charge-q
i need to pee | need-to-pee
nausea | feel-like-vomiting
takeaway | take-away take-away-or-here
fork | fork-please
credit card | can-scan
hot | so-hot
cow | let-the-cows-go-first cows-in-the-middle-of-the-road
can you lower the price | bit-cheaper
im thirsty | thirsty
towel | towel-please
one night | room-per-night-q stay-one-more-night
wait for me | wait-for-me wait-for-me-friends driver-wait-here
how far is it | place-far-q
i have a fever | fever
do you smoke | smoke-q
can i smoke here | smoke-q
haircut price | haircut-how-much-q
marry me | want-to-marry-you
nice to meet you | nice-to-meet-you
what happened | whats-going-on-q what-happened
write it down | write-it-for-me class-write-it-down
sign here | sign-here
back pain | back-hurts
`

export const ENGLISH_DAILY = `
# In Khmer: a word
ទៅណា | en-ride-where-to en-where-you-going
ចង់ទៅណា | en-ride-where-to
ចាំ | en-wait-a-moment en-ill-wait-here en-wait-for-me
ចាំបន្តិច | en-wait-a-moment
ប៉ុន្មាន | en-how-much
ថ្លៃប៉ុន្មាន | en-how-much
ថ្លៃ | en-how-much en-too-expensive
ថ្លៃពេក | en-too-expensive
អរគុណ | en-thank-you
សួស្តី | en-hello
សុំទោស | en-sorry
បាទ | en-yes
ចាស | en-yes
អត់ទេ | en-no
លាហើយ | en-goodbye
ជួយ | en-help en-can-you-help-me
ជួយផង | en-help
បន្ទប់ទឹក | en-where-restroom
បង្គន់ | en-where-toilet
បន្ទប់ទឹកនៅណា | en-where-restroom
គិតលុយ | en-food-check en-food-bill
វិក្កយបត្រ | en-get-a-receipt en-want-your-receipt
អាប់លុយ | en-have-change en-dlg-paying-change en-your-change en-no-change
លុយអាប់ | en-have-change en-your-change en-no-change
ស្កេន | en-cash-or-qr en-scan-here
ហឹរ | en-food-spicy en-food-little-spicy
ហឹរទេ | en-food-spicy
អាឡែស៊ី | en-food-allergic-peanuts en-food-any-allergies
បាយព្រឹក | en-hotel-what-time-breakfast en-hotel-breakfast
អាហារពេលព្រឹក | en-hotel-what-time-breakfast en-hotel-breakfast
វ៉ាយហ្វាយ | en-hotel-wifi-password en-phone-is-there-wifi en-hotel-wifi-not-working
លេខសម្ងាត់ | en-hotel-password-card en-hotel-wifi-password en-it-forgot-password
លេខទូរស័ព្ទ | en-phone-number
ទូរស័ព្ទ | en-looking-for-my-phone en-phone-number en-phone-my-phone-died en-phone-can-you-talk @phone-call
ភ្លៀង | en-ride-raining
ក្តៅ | en-hot-today en-fast-hot-today-huh
ហត់ | en-are-you-tired en-partner-not-mad-just-tired en-you-look-tired en-im-so-tired
ឃ្លាន | en-im-hungry
ឈឺក្បាល | en-have-a-headache
ឈឺពោះ | en-class-her-stomach-hurts en-my-stomach-hurts
ក្តៅខ្លួន | en-have-a-fever
ផ្តាសាយ | en-have-a-cold
គ្រូពេទ្យ | en-do-you-need-a-doctor en-need-a-doctor
ពេទ្យ | en-need-a-doctor en-ride-take-me-to-hospital en-do-you-need-a-doctor
ឡានពេទ្យ | en-call-an-ambulance
ប៉ូលិស | en-call-the-police
ព្រលានយន្តហោះ | en-how-much-airport en-dlg-airport-fare
លិខិតឆ្លងដែន | en-hotel-passport en-job-keep-my-passport @lost-passport en-i-lost-my-passport
ម៉ាស៊ីនត្រជាក់ | en-house-ac-not-cold en-house-here-to-fix-ac en-hotel-ac-broken en-hotel-turn-on-ac
ខូច | en-its-broken en-its-not-working
ម៉ាស្សា | @massage-start-to-end #ម៉ាស្សា en-massage-only-massage
កាត់សក់ | en-hair-how-much-haircut @haircut
ប្រាក់ខែ | en-job-payday en-job-salary-is-250 en-job-ask-about-salary
សម្ភាស | en-job-here-for-interview @job-interview
ឈប់ | en-please-stop en-stop-here
ឆ្វេង | en-turn-left-here
ស្តាំ | en-turn-right
ត្រង់ទៅ | en-go-straight
ឆ្ងាយ | en-is-it-far
ជិតនេះ | en-near-here
ស្អែក | en-tomorrow
ម្សិលមិញ | en-yesterday
ថ្ងៃនេះ | en-today
ស្រលាញ់ | en-i-love-you
នឹក | en-i-miss-you
ខឹង | en-still-mad-at-me en-partner-not-mad-just-tired en-dont-be-angry
បៀរ | en-bar-beer
កាហ្វេ | en-food-get-coffee
កាហ្វេទឹកដោះគោទឹកកក | en-dlg-iced-coffee en-food-iced-coffee
សាយ | en-shop-what-size en-shop-what-sizes
អស់ស្តុក | en-food-out-of-fish en-shop-sold-out
ទំហំ | en-shop-what-size en-shop-what-sizes en-shop-bigger
បញ្ចុះតម្លៃ | en-get-a-discount
ដឹកជញ្ជូន | en-online-include-delivery en-house-package en-ride-your-food-is-here en-shop-do-you-deliver en-online-how-much-is-delivery en-online-how-long-delivery-take
ថ្លៃដឹក | en-online-include-delivery en-shop-do-you-deliver en-online-how-much-is-delivery
កិច្ចការផ្ទះ | en-study-finish-your-homework en-study-whats-the-homework
ប្រឡង | en-study-when-is-the-test en-study-whats-on-the-test
ប្រជុំ | en-office-what-time-meeting
របាយការណ៍ | en-office-report-ready
អ៊ីមែល | en-office-send-file #អ៊ីមែល en-office-email-address
ដំបូល | en-roof-leaks
ទឹកលេច | en-roof-leaks en-house-fix-ac-dripping
សំរាម | en-house-trash
លាងចាន | en-house-dishes
មូស | en-tour-mosquito-spray en-hate-mosquitoes
# Several words, a sentence in her head
ខ្ញុំអត់យល់ទេ | en-dont-understand
ខ្ញុំមិនយល់ | en-dont-understand
និយាយម្តងទៀត | en-say-again
និយាយយឺតៗ | en-speak-slowly
អ្នកមកពីណា | en-where-from
មកពីប្រទេសណា | en-where-from
អ្នកឈ្មោះអ្វី | en-whats-your-name
ឈ្មោះអី | en-whats-your-name
អាយុប៉ុន្មាន | en-how-old
ធ្វើការអី | en-what-do-you-do
រៀបការហើយនៅ | en-are-you-married en-partner-asking-if-were-married
មានកូនហើយនៅ | en-have-children
ម៉ោងប៉ុន្មាន | en-what-time-is-it
ម៉ោងប៉ុន្មានហើយ | en-what-time-is-it
ស្នាក់នៅណា | en-where-staying
ស្នាក់ប៉ុន្មានយប់ | en-hotel-nights
មានបន្ទប់ទំនេរទេ | en-hotel-room-tonight
កក់បន្ទប់ | en-hotel-reservation en-hotel-room-tonight #កក់បន្ទប់ en-hotel-book-room-25th
កក់បន្ទប់តាមទូរស័ព្ទ | en-hotel-reservation en-hotel-room-tonight #កក់បន្ទប់ en-hotel-book-room-25th
ភ្ញៀវត្អូញត្អែរ | en-job-angry-customer en-speak-to-the-manager en-hotel-called-twice
ភ្ញៀវអត់ពេញចិត្ត | @unhappy-customer
ភ្ញៀវមិនពេញចិត្ត | @unhappy-customer
ហៅមកវិញ | en-phone-call-back
តេមកវិញ | en-phone-call-back en-phone-did-you-call-me
តេទៅវិញ | en-phone-call-back
សំឡេងរំខាន | en-hotel-quiet en-hotel-too-noisy en-sorry-about-noise
ចាំនៅខាងក្រៅ | en-ill-wait-here en-phone-outside
ខ្ញុំចាំនៅនេះ | en-ill-wait-here
មកយកម៉ោងប៉ុន្មាន | en-trip-where-pick-you-up en-trip-what-time-pick-you-up
ទៅទទួលនៅណា | en-trip-where-pick-you-up
ត្រូវការតុកតុកទេ | en-need-tuktuk
ដល់ហើយ | en-ride-were-here
ឈប់ត្រង់នេះ | en-stop-here
ឡានខូច | en-ride-another-tuk-tuk
បែកកង់ | en-car-flat-tire
ប៉ុន្មាននាក់ | en-food-how-many
ចង់ញ៉ាំអី | en-food-what-like
ញ៉ាំនៅនេះឬខ្ចប់ | en-food-here-or-to-go
ខ្ចប់ទៅផ្ទះ | en-food-here-or-to-go
អញ្ជើញអង្គុយ | en-sit-down en-have-a-seat-call-your-name en-food-sit-anywhere en-class-sit-down
មើលសិន | en-shop-just-looking
អាចលអាវនេះបានទេ | en-shop-can-i-try-this-on en-shop-try-on
មានពណ៌ផ្សេងទេ | en-shop-colors
ចុះថ្លៃបានទេ | en-get-a-discount en-can-you-do-8 en-shop-discount en-make-it-cheaper
ផ្ញើអាសយដ្ឋាន | en-online-send-your-address
លុយអត់ទាន់ចូល | en-online-money-not-in-yet
ខ្លាំងពេកទេ | en-massage-pressure en-massage-not-too-hard
ត្រឡប់ខ្លួន | en-massage-turn-over
យើងធ្វើតែម៉ាស្សា | en-massage-only-massage
ដោះស្បែកជើង | en-massage-shoes
សុំឈប់ស្អែក | en-office-tomorrow-off
ខ្ញុំឈឺ | en-im-sick-cant-come-in en-have-a-headache en-my-stomach-hurts en-my-back-hurts
សុំចូលបានទេ | en-study-can-i-come-in
កុំប៉ះខ្ញុំ | en-please-dont-touch-me
កុំរំខានខ្ញុំ | en-leave-me-alone
ជូនដំណើរល្អ | en-enjoy-trip en-tour-safe-trip-home
រីករាយថ្ងៃកំណើត | en-happy-birthday
ខ្ញុំកំពុងមក | en-phone-on-my-way
អ្នកនៅណា | en-phone-where-are-you
ខ្ញុំស្រឡាញ់អ្នក | en-i-love-you
ខ្ញុំនឹកបង | en-i-miss-you
ខ្ញុំរៀនអង់គ្លេស | en-learning-english
ខ្ញុំរកការងារ | en-job-looking-for-a-job
តើអ្នកសុខសប្បាយទេ | en-how-are-you
សុខសប្បាយទេ | en-how-are-you
យល់ហើយ | en-i-understand en-fast-got-it
អត់អីទេ | en-no-problem en-are-you-ok en-thats-ok en-youre-welcome en-im-good-no-thanks
បាត់ទូរស័ព្ទ | en-lost-my-phone en-looking-for-my-phone
គេលួច | en-stole-my-bag en-wallet-stolen-send-me-money
ប្រាសាទ | #ប្រាសាទ @temple-day en-kh-angkor-on-our-flag
សំបុត្រនៅណា | en-tour-where-buy-tickets
ថតរូបឲ្យ | en-tour-take-your-picture
# Another spelling
អោយចាំបន្តិច | en-wait-a-moment en-give-me-a-minute
អត់អីទេអរគុណ | en-im-good-no-thanks
សូមចាំបន្ដិច | en-wait-a-moment
ញុំាអី | en-food-what-like en-dlg-house-ice-cream-breakfast
បន្ទប់ ទឹក | en-where-restroom
ខ្ញុំ អត់ យល់ | en-dont-understand
# In English
hello | en-hello
thank you | en-thank-you
thanks | en-thank-you
how are you | en-how-are-you
restroom | en-where-restroom
toilet | en-where-toilet
bathroom | en-where-restroom en-where-toilet
where is the toilet | en-where-toilet
wait | en-wait-a-moment en-wait-for-me en-ill-wait-here
ill wait here | en-ill-wait-here
how much | en-how-much
how much is delivery | en-online-include-delivery en-shop-do-you-deliver en-online-how-much-is-delivery
delivery | en-online-include-delivery en-house-package en-shop-do-you-deliver en-online-how-much-is-delivery en-online-how-long-delivery-take
where do you want to go | en-ride-where-to
where to | en-ride-where-to
tuk tuk | en-need-tuktuk en-tuk-tuk-driver
airport | en-how-much-airport
stop here | en-stop-here
turn left | en-turn-left-here
i dont understand | en-dont-understand
say it again | en-say-again
speak slowly | en-speak-slowly
whats your name | en-whats-your-name
where are you from | en-where-from
check in | en-hotel-check-in-please en-hotel-are-you-checking-in en-hotel-reservation @hotel-check-in en-hotel-welcome en-dlg-check-in
check out | en-hotel-check-out @fast-check-out
id like to book a room | en-hotel-room-tonight en-hotel-reservation en-hotel-book-room-25th
book a room | en-hotel-room-tonight en-hotel-reservation en-hotel-book-room-25th
reservation | en-hotel-reservation
passport | en-hotel-passport en-job-keep-my-passport @lost-passport en-i-lost-my-passport
breakfast | en-hotel-what-time-breakfast en-hotel-breakfast
wifi password | en-hotel-wifi-password
laundry | en-hotel-laundry en-laundry-do-you-do en-hotel-laundry-price
towel | en-hotel-towel en-hotel-need-more-towels en-hotel-fresh-towels
ac not working | en-house-ac-not-cold en-its-not-working en-hotel-ac-broken
for here or to go | en-food-here-or-to-go
menu | en-food-menu
the bill | en-food-bill
check | en-food-check en-let-me-check
receipt | en-get-a-receipt en-want-your-receipt
spicy | en-food-spicy en-food-little-spicy
allergy | en-food-allergic-peanuts en-food-any-allergies
coffee | en-food-get-coffee
beer | en-bar-beer
cheers | en-bar-cheers
sold out | en-food-out-of-fish en-shop-sold-out
out of stock | en-food-out-of-fish en-shop-sold-out en-were-out-of-rice
size | en-shop-what-size en-shop-what-sizes en-shop-bigger
discount | en-get-a-discount
too expensive | en-too-expensive
just looking | en-shop-just-looking
can i try it on | en-shop-can-i-try-this-on en-shop-try-on
cash or card | en-cash-or-qr
change | en-have-change en-your-change en-no-change
address | en-online-send-your-address en-whats-your-address
interview | en-job-here-for-interview @job-interview
salary | en-job-salary-is-250 en-job-ask-about-salary en-job-payday
im looking for a job | en-job-looking-for-a-job
day off | en-office-tomorrow-off en-job-two-days-off en-job-how-many-days-off en-you-should-take-a-day-off
im late | en-sorry-im-late
sorry im late | en-sorry-im-late
meeting | en-office-what-time-meeting
email | en-office-send-file en-office-email-address
homework | en-study-finish-your-homework en-study-whats-the-homework
repeat after me | en-study-repeat-after-me
can i go to the bathroom | en-study-go-to-the-restroom
doctor | en-need-a-doctor en-do-you-need-a-doctor
headache | en-have-a-headache
fever | en-have-a-fever
i feel sick | en-dont-feel-well en-im-sick-cant-come-in
help | en-help en-can-you-help-me en-need-help
call the police | en-call-the-police
ambulance | en-call-an-ambulance
i lost my phone | en-looking-for-my-phone en-lost-my-phone
i love you | en-i-love-you
i miss you | en-i-miss-you
good morning | en-good-morning
good night | en-good-night
see you tomorrow | en-see-you-tomorrow
happy birthday | en-happy-birthday
harder | en-massage-harder
softer | en-massage-softer
massage | @massage-start-to-end en-massage-foot en-massage-what-kind en-massage-only-massage
haircut | en-hair-how-much-haircut @haircut
manicure | en-nails-manicure-or-pedicure
flat tire | en-car-flat-tire
its broken | en-its-broken
temple | en-tour-how-old-temple @temple-day #ប្រាសាទ
im on my way | en-phone-on-my-way
call me back | en-phone-call-back
where are you | en-phone-where-are-you
bon appetit | en-food-enjoy
youre welcome | en-youre-welcome
excuse me | en-excuse-me
recieve | en-havent-received-it
ម៉ោង៥ | en-trip-pick-you-up-at-five en-how-about-five-oclock
tommorow | en-tomorrow
breakfest | en-hotel-what-time-breakfast en-hotel-breakfast
# Not there
សំណាញ់ | -
cryptocurrency | -
helicopter | -
# Written before anybody looked at what they find
រាំ | en-want-to-dance en-kh-come-dance-with-us
ទឹកកក | en-food-with-ice en-bar-glass-ice en-food-no-ice
ទឹក | en-have-some-water
ហូបអី | en-food-what-like en-what-want-eat en-partner-whats-for-dinner
ត្រី | en-food-fish
ចង់បានអី | en-shop-what-looking-for en-hotel-need-anything
បង់លុយនៅណា | en-food-where-pay
ប្តី | en-hes-my-husband
ឈឺធ្មេញ | en-i-have-a-toothache
កុំបារម្ភ | en-dont-worry
ជិតដល់ហើយ | en-ride-almost-there
ម៉េចដែរ | en-how-are-you
`

// What people need this minute: here the right phrase has to be the first one (or its set a row on top).
// The first lines of each are what the last testers typed; written the same way as above.

export const FIRST_KHMER = `
or kun | thanks
he can't breathe | hes-not-breathing
he cant breathe | hes-not-breathing
can't breathe | cant-breathe hes-not-breathing
not breathing | hes-not-breathing
won't wake up | cant-wake-him-up
he wont wake up | cant-wake-him-up
unconscious | she-fainted cant-wake-him-up
bleeding | bleeding
seizure | call-an-ambulance
one beer | one-beer-please one-more-beer got-cold-beer
two beers | one-beer-please one-more-beer got-cold-beer
a beer | one-beer-please one-more-beer got-cold-beer
a beer please | one-beer-please one-more-beer got-cold-beer
one coffee | iced-coffee-milk black-coffee
two coffees please | iced-coffee-milk black-coffee
toilet | where-toilet-q
scooter | moto-rent-per-day-q
motorbike | moto-rent-per-day-q
i can't drink any more | done-drinking cant-drink
can't drink any more | done-drinking cant-drink
no more beer | done-drinking
enough beer | done-drinking
nut allergy | cant-eat-peanuts-allergic my-child-cant-eat-peanuts
allergic to nuts | cant-eat-peanuts-allergic my-child-cant-eat-peanuts
one more then home | one-more-then-home dlg-drink-one-more
meeting tomorrow | meeting-tomorrow-morning-please-come
work early | get-up-early-tomorrow
i'm driving | riding-cant-talk
i need privacy | want-to-be-alone-for-a-bit
peanut | peanuts cant-eat-peanuts-allergic
i am sixty three | im-forty
klah klok | play-klah-klok-q
sopheap | hes-so-polite
27 years old | im-forty
donor | -
consonant | -
# Everyday ones
i need help | can-you-help-me help
call an ambulance | call-an-ambulance
my friend fainted | she-fainted
snake bite | snake-bit-me
dog bite | dog-bit-me
i was robbed | wallet-got-stolen someone-snatched-my-bag
stop following me | dont-follow-me that-person-keeps-following-me
two waters | water-please
one ticket | one-ticket-to-siem-reap
i dont want it | shop-dont-want-it dont-want-to
i cant eat spicy food | not-spicy no-chili
i dont drink | cant-drink
i dont have money | no-money
i dont have change | no-change
my stomach hurts | stomachache
my phone is dead | phone-died
my bag is gone | someone-snatched-my-bag
bus to siem reap | one-ticket-to-siem-reap
angkor wat | @temples
barber | @haircut
plumber | @something-broken
first date | @date-night
small talk | @meeting-people
electrician | @something-broken
`

export const FIRST_ENGLISH = `
ភ្ញៀវខឹង | @unhappy-customer
ត្អូញត្អែរ | @unhappy-customer
complain | @unhappy-customer
angry guest | @unhappy-customer
sex | en-massage-only-massage en-massage-not-allowed
happy ending | en-massage-only-massage en-massage-not-allowed
angry customer | @unhappy-customer
ចាំនៅមុខប្រាសាទ | en-ill-wait-here en-ride-ill-wait-outside
pik up | en-partner-pick-me-up en-online-pick-it-up
អត់មានបន្ទប់ទំនេរ | en-hotel-full
អត់មានបន្ទប់ | en-hotel-full
no rooms available | en-hotel-full
no rooms | en-hotel-full
សុំទោសចំពោះបញ្ហា | en-so-sorry-about-that
sorry for the trouble | en-so-sorry-about-that
sorry for the inconvenience | en-so-sorry-about-that
weakness | en-job-strengths-and-weaknesses
# A customer's message, with a greeting, a town or a figure in it
how much is this? | en-how-much
hi how much is this | en-how-much
hello how much is this one | en-how-much
hi do you ship to kampot | en-online-send-to-siem-reap
hi sis, how much for delivery to takeo? | en-online-how-much-is-delivery
how much for delivery to battambang? | en-online-how-much-is-delivery
do you ship to phnompenh | en-online-send-to-siem-reap
do you deliver to svay rieng? | en-online-send-to-siem-reap en-shop-do-you-deliver
do you ship to phnom penh? | en-online-send-to-siem-reap en-shop-do-you-deliver
do you ship to kampot? | en-online-send-to-siem-reap en-shop-do-you-deliver
can you send to phnom penh | en-online-send-to-siem-reap
deliver phnom penh | en-shop-do-you-deliver en-online-send-to-siem-reap
do you deliver to siem reap? | en-online-send-to-siem-reap
do you deliver to phnom penh? | en-shop-do-you-deliver en-online-send-to-siem-reap
ផ្ញើទៅកំពតបានទេ | en-online-send-to-siem-reap
ថ្លៃដឹកភ្នំពេញ | en-online-how-much-is-delivery
size 38 | en-shop-what-size en-shop-what-sizes
សាយ៣៨ | en-shop-what-size en-shop-what-sizes
ok i take 2 | en-shop-take-it
how much for 2 | en-how-much-for-two
pm me | en-phone-message-me-facebook en-shop-message-me-telegram
ច្រឡំពាក្យមួយ | en-dlg-fw-goodbye-hello
gpa | -
ម៉ោង 5 | en-how-about-five-oclock en-trip-pick-you-up-at-five
១៥ដុល្លារ | en-hotel-price-night
ABA | en-cash-or-qr en-pay-with-aba en-ride-did-it-go-through
# Everyday ones
អាឡែស៊ី | @food-allergy
job interview | @job-interview
សម្ភាសន៍ | @job-interview
បាត់ប៉ាស្ព័រ | @lost-passport
check out | en-hotel-what-time-check-out @fast-check-out
one coffee | en-food-get-coffee en-food-iced-coffee
wach out | en-watch-out
thank you | en-thank-you
how much | en-how-much
wait here | en-wait-here en-ill-wait-here
`
