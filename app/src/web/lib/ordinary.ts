// Everyday English words that somebody looks up and the course may not have. The search takes a word it
// doesn't know for Khmer written by ear, or for a slip of the thumb; one of these is neither, so it says
// that there's nothing instead of guessing ("weed" isn't "we'd"). A word the course does have is found as
// always, so nothing here has to change when phrases are added. Left out: what is far more likely an everyday
// Khmer word as learners write it ("hay" is haey, "barn" is baan).
const WORDS = `
abdomen abortion abscess accordion accountant acid acne acupuncture adapter addict adultery aircraft airline alcoholic algae allergen alligator almond aluminum ambassador
amputate anaconda anchor anemia anesthesia anorexia antacid antenna antibiotic antidote antique apology appendix apricot apron aquarium architect archive armchair armpit
army arrest artery arthritis artichoke ashtray asparagus athlete attic attorney auction audition avalanche avocado axe bacon bacteria badge badger bagel bait bakery
baking balcony bald ballet ballroom bankrupt baptism barley barrel baseball basement basil basketball bathtub beads beans beaver bedbug bedsheet beehive bees beetle
beetroot bench bending beverage bible bikini binoculars biology birdcage bishop bitcoin blackberry bleach bleed blender blister blizzard blockchain blonde blouse
blueberry boiler bolt bonfire bookshelf bookstore boots boredom bowling boxer braces brain bravery bribe brick bricklayer briefcase broccoli bronchitis bronze broth
brunch brunette buffet bulb bulldog bullet bungalow burger burial butter cabbage cabin cabinet cactus caffeine cage calculator calendar calories camel campfire camping
canal cancer cannabis canoe canyon cardiologist cargo carnival carpenter carpet carrot cartoon cashew castle cataract catfish catholic cauliflower celery cello cemetery
ceramic cereal chainsaw chalk champagne champion chapel cheetah chef chemistry chemotherapy cherry chewing chickenpox chimney chimpanzee chin chisel chlorine chocolate
cholera cholesterol christian church cider cigar cigarette cinnamon circumcision circus citizen clarinet classical claw climate closet clothing cloud clown
cobbler cobweb cocaine cockroaches cocktail coffin collar colleague cologne comb comedy comet communism compass compost concert concussion condo confession conspiracy
constipation convict cookbook cookies cooler copper coral corkscrew corruption cosmetics couch coughing counselor counterfeit coupon courage court courthouse
courtyard crabs cradle crane crayon creek cremation cricket criminal crocodile crossroads crowbar crown cruise crutches crypto cryptocurrency crystal cucumber curtain
cushion custody customs cyclist cymbal cyst dandruff dashboard daycare decaf decoration deer defrost dehydration democracy dentures deportation deported depression
dermatologist desert destination developer diamond diary dictator diesel dietitian dinosaur diploma diplomat directory disabilities disability disabled disco
discrimination disease dishwasher disinfectant dislocated dispute diver divorce dizziness dolphin donkey donut doorbell dormitory doughnut downtown drainage dresser
driveway drone drought drugs drum dryer dumpling dungeon dustpan dysentery eagle eardrum earphones earplugs earring earthquake earthworm eclipse economy eczema eel
eggplant elbow elephant elevator embroidery emerald employee employer enemy engineer engineering epidemic epilepsy eraser erection escalator evacuate evidence evolution
excursion exhibition exorcism expedition explosion exterminator eyebrow eyelash eyelashes eyelid fabric facial factory falcon famine farmland fashion fatigue fax feather
feminist fertilizer fiction fiddle fig fingernail firefighter fireplace firewood fireworks fishhook fishmonger flag flamingo flannel flask flea flipflops flippers florist
flour flowerpot flute foam folklore footprint foreman forgery fossil foundation fountain fox fractured frame freckles freedom freezer freight frisbee frog frostbite
frying fungus funnel furnace gallbladder gallery gambling gangster gastritis gauze gelatin gemstone geography geology germ giant giraffe glacier glitter globe glove
glucose glue gluten goalkeeper goat goldfish golf gonorrhea goose gorilla graduate graduation graffiti grammar granite grape grasshopper graveyard gravity gravy grease
greenhouse grenade grocery groin guilt gun guns gymnastics gynecologist hacker hail hairbrush hairdryer halloween hallucination hallway ham hamburger hamster handbag
handcuffs handicap handicapped handkerchief handrail handshake hanger harbor harmonica harness hashish hatchet hawk headband headlight headphones headset heartache
heartattack heartbeat heartburn hedge hedgehog heel helicopter hemorrhoid hepatitis herb hernia heroin herpes hiccup highway hiking hinduism hippo hippopotamus
hitchhike hitchhiking hiv hoarse hockey holster honeymoon hornet horoscope horseback horses hospice hostage hotdog hourglass housing humidity hummus humor hurdle
hurricane hypnosis iceberg icing identity igloo illegal immigrant implant impotence impotent incident indigestion infertile inflammation influenza injustice inmate
inspector instruction instructor insulation integrity internship intestine introvert invention investigation investment irrigation ivory jackal jackpot jaguar jail
janitor jaundice javelin jazz jeep jelly jellyfish jetlag jewel jeweler jewelry jewish jockey joint journal journalist judge judo juggler jury justice kangaroo karate
kayak kayaking keyboard keychain kidney kilometer kindergarten kingdom kneecap knitting knives knuckle koala kosher laboratory laborer lactose ladybug lagoon lake lamb
landfill landscape landslide lantern laser laundromat lavender lawnmower lawsuit lawyer laxative leather lecture leech leeches legend leggings lemonade lentils leopard
leprosy lettuce leukemia lever liberty librarian library lice lifejacket lifting lightbulb lighthouse lily limousine lingerie lion lipstick liquor literature liver lobby
lobster locker lollipop loneliness lullaby lunchbox lung luxury machete mackerel magazine maggot magic magician magnet magnifying mailbox mailman malaria malnutrition
mammal mandarin mansion manure marathon marble margarine marijuana marinade marinated marker marmalade mascara masturbate masturbation matches math mathematics mayonnaise
meadow measles meatball medal meditate meditation menopause mermaid meteor microscope midwife migraines military miner mineral minister ministry mirror miscarriage
missionary mitten molars monastery monument morgue morphine mortgage mosque motel motorboat mountains mousetrap mouthwash movies mucus mudslide muffin mugger mule
multivitamin murder museum mushroom musician muslim mustard narcotics nature navel navy nerve nest nets neurologist newspaper nicotine nightclub nightgown nightmares
nipple nitrogen nostril notary novel numbness nursery nut nutrition oatmeal obesity olive omelet oncologist onion opera operation opium optometrist orchard
orchestra orchid orphan orphanage orthodontist osteoporosis ostrich otter oven overdose overweight owl oxygen oyster pacemaker pacifier paddle padlock painkillers
paintbrush painter pajamas palace pancake pancreas panda panic panther pantry parachute parade paradise paralyzed paramedic parasite parasol parliament parole parrot
parsley partridge pasture pathology patio patriot pavement peach peaches peacock peanut pear pearl pebble pedal pedestrian peeling pelican pelvis penguin peninsula penis
peppermint perfume pesticides petals petition petroleum pharmacist philosophy phlegm phobia photographer physics physiotherapist physiotherapy pianist piano pickle
pickpockets picnic pigeon pigs piles pillowcase pilot pimple pinkeye pipes pirate pistachio pistol pitchfork pizza plague planet plank plantation plastics platform plaza
pliers plow plum pneumonia podcast poem poet poetry polio politician pollution pomegranate ponytail popcorn popsicle porcelain porch porcupine porn pornography postcard
poster postman potatoes pottery poultry prawn preacher president priest primary prince princess prison prisoner problems profit projector promotion prostate prostitute
prostitution protein protest protestant psychiatrist psychologist psychology puberty publisher pudding puddle pulley pulse pumpkin puppet puppies puzzle pyramid python
quail quarantine quarry quartz quilt quinoa rabbi rabbits raccoon racism racist radiation radiator radio radish raft rainforest raisin rake ramadan ramen ramp ranch rape
raspberry rattan razors realtor rebel recipes recliner recorder redhead referee referral reflux refrigerator refugee rehab reincarnation renovation reptile reputation
reservoir resort respiratory resume retirement revenge revolution rheumatism rhinoceros rhubarb rib ribbon ribs rifle ringworm riot robin robot rocket rodent roller
rollercoaster romance roosters rosary rosemary roulette ruby rucksack rug rugby rust sacred safari sailboat sailing sailor saint salami salesman saliva salmon saltwater
sanctuary sandal sandbox sandpaper sandstorm sandwiches sanitizer sapphire sardine satellite sauna sausages savings sawdust scabies scaffolding scale scalp scalpel scar
scarecrow scenery schizophrenia scholar scholarship sciatica science scientist scoreboard scorpion scrapbook screwdriver scuba sculptor sculpture seahorse seal seashell
seasickness seaweed secretary sedan sedative seesaw seizure seminar senate senior sepsis sermon serpent sewage sewer sewing shark shaver shaving sheep shepherd sheriff
shield shingles shipwreck shipyard shoelace shooting shoplifter shoplifting shotgun shuttle sidewalk silk silver sinus sinuses sinusitis siren skateboard skeleton
skeptical ski skiing skull skunk skyscraper slave slavery sleepover sleepwalking sleeve slipper sloth slum smoker smoothies smuggling snail sneeze snorkel snorkeling
snowman socialism sofa software solar soldering soldier soloist soybean spaceship spaghetti spanner spark sparrow spatula spices spiders spiral spirit splinter
sponge spoons sportswear squash squirrel stadium stains stake stamps stapler staples starfish statistics statue steam steel stent stepbrother stepfather stepmother
stepsister steroids stethoscope steward stewardess stocking stool storage stork stormy strawberries strawberry stream streetlight stretcher stripper stroller studio
stutter submarine subtitles suburb subway suicidal suicide suitcases sunburned sunflower sunlight superglue supplement surf surfboard surfing surgeon surgery surrogate
surveyor swamp swan sweater swimsuit swimwear sword symptom synagogue syphilis syringe tablecloth tadpole tailbone talent tambourine tampons tanker tapeworm tapioca
tattoos taxes taxidermist teakettle teapot teenager telescope tendon tendonitis tennis termite terrace terrorism terrorist testicle tetanus textile theater theatre
therapist therapy thermometer thermos thermostat throne thyroid tide tights tile tinnitus toaster tobacco toenail toiletries tollbooth tomato tomatoes
tombstone tongs tonsil tonsillitis toolbox toothbrush toothpaste toothpick tornado tortoise tourism tournament towels tower towing tractor tragedy trailer transfusion
transgender transmission transplant trashcan treadmill treasure tribe tricycle trolley trombone trophy trumpet trunk tsunami tuberculosis tumor tumour tuna tunnel turban
turkey turmeric turnip turtle tuxedo twins twitter typhoid ulcer umpire underpants undershirt undertaker unemployment uniform union universe university upholstery urinal
urination urologist uterus vacuum vagina valley vampire vanilla varicose vase vasectomy veal veil vein venereal vengeance ventilator veranda verdict vertigo veteran
veterinary viagra victim victory vikings villa vinegar vineyard violence violin virgin virtual viruses vitamin vodka volcano voltage vulture waffle wallpaper walnut
walrus wardrobe warehouse warrior wart washcloth washer wasps waterfalls waterproof wax waxing weakness weave weaving wedge weed weekday weighing weightlifting welder
welding welfare werewolf wetsuit whale wharf wheat wheelbarrow wheelchair wheels whip whirlpool whisk whistle wig wilderness willow windmill windshield windsurfing winery
wings wiring wisdom witch withdrawal wizard wolf wolves womb wooden woodpecker wool worm worship wounds wrench wrestler wrestling wrinkle xylophone yacht yarn yeast
yogurt yolk zebra zipper zodiac zoo zucchini
agenda alphabet audit beneficiary blackboard classroom consonant diem donor evaluation fund grant monitoring
notebook proposal quiz ruler spelling spreadsheet stakeholder strategy supervisor syllable textbook vowel whiteboard worksheet
`

/** Endings no Khmer word written by ear has. */
const ENDS = /[a-z]{3}(?:tion|sion|ness|ment|itis|ology|ectomy|phobia|able|ible|ious|ical|ency|ance|ship|hood|less|ware|proof)$/

let list: Set<string> | undefined

/** Whether it's an English word written right, so not something to guess at. */
export function isOrdinary(w: string): boolean {
  list ??= new Set(WORDS.split(/\s+/))
  return list.has(w) || (w.length > 4 && w.endsWith('s') && list.has(w.slice(0, -1))) || ENDS.test(w)
}
