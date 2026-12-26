/* Grammar Tree — the word lists the sentence → tree guesser (guess.js) uses.
 * Plain lists of common English words, written for this app. Each value is one string of
 * space-separated lowercase words. Pairs use ':' and alternatives use ','.
 *   irregular        base:past:participle for irregular verbs (alternatives joined by ',')
 *   verbs            regular verbs, base form only
 *   nouns, plurals   common nouns (singular) and irregular plurals as singular:plural
 *   massNouns        nouns usually used without a determiner
 *   adjectives, adverbs, degree   describing words; degree words modify an adjective or adverb
 *   timeNouns        nouns that make a bare time phrase with last / next / this / every
 *   intransitive ... giveTo       verb classes: what kind of complement a verb usually takes
 *   selectsPP        verb:preposition(s) where the preposition phrase is a complement
 *   particles        phrasal verb:particle(s)
 * A word may be in several lists (watch is a noun and a verb); the guesser decides from context.
 */
(function (GT) {
  'use strict';
  GT.LEXICON = {
    irregular: `
arise:arose:arisen awake:awoke:awoken be:was,were:been bear:bore:borne,born beat:beat:beaten
become:became:become begin:began:begun bend:bent:bent bet:bet:bet bid:bid:bid bind:bound:bound bite:bit:bitten
bleed:bled:bled blow:blew:blown break:broke:broken breed:bred:bred bring:brought:brought
broadcast:broadcast:broadcast build:built:built burn:burnt,burned:burnt,burned burst:burst:burst
buy:bought:bought cast:cast:cast catch:caught:caught choose:chose:chosen cling:clung:clung come:came:come
cost:cost:cost creep:crept:crept cut:cut:cut deal:dealt:dealt dig:dug:dug do:did:done draw:drew:drawn
dream:dreamt,dreamed:dreamt,dreamed drink:drank:drunk drive:drove:driven eat:ate:eaten fall:fell:fallen
feed:fed:fed feel:felt:felt fight:fought:fought find:found:found flee:fled:fled fling:flung:flung fly:flew:flown
forbid:forbade:forbidden forecast:forecast:forecast foresee:foresaw:foreseen forget:forgot:forgotten
forgive:forgave:forgiven freeze:froze:frozen get:got:got,gotten give:gave:given go:went:gone grind:ground:ground
grow:grew:grown hang:hung:hung have:had:had hear:heard:heard hide:hid:hidden hit:hit:hit hold:held:held
hurt:hurt:hurt keep:kept:kept kneel:knelt:knelt knit:knit,knitted:knit,knitted know:knew:known lay:laid:laid
lead:led:led lean:leant,leaned:leant,leaned leap:leapt,leaped:leapt,leaped learn:learnt,learned:learnt,learned
leave:left:left lend:lent:lent let:let:let lie:lay:lain light:lit:lit lose:lost:lost make:made:made
mean:meant:meant meet:met:met mislead:misled:misled mistake:mistook:mistaken
misunderstand:misunderstood:misunderstood mow:mowed:mown,mowed overcome:overcame:overcome
overhear:overheard:overheard oversleep:overslept:overslept overtake:overtook:overtaken pay:paid:paid put:put:put
quit:quit:quit read:read:read rebuild:rebuilt:rebuilt redo:redid:redone repay:repaid:repaid
rewrite:rewrote:rewritten rid:rid:rid ride:rode:ridden ring:rang:rung rise:rose:risen run:ran:run saw:sawed:sawn
say:said:said see:saw:seen seek:sought:sought sell:sold:sold send:sent:sent set:set:set sew:sewed:sewn
shake:shook:shaken shave:shaved:shaven,shaved shed:shed:shed shine:shone:shone shoot:shot:shot show:showed:shown
shrink:shrank:shrunk shut:shut:shut sing:sang:sung sink:sank:sunk sit:sat:sat sleep:slept:slept slide:slid:slid
sling:slung:slung slit:slit:slit smell:smelt,smelled:smelt,smelled sow:sowed:sown speak:spoke:spoken
speed:sped:sped spell:spelt,spelled:spelt,spelled spend:spent:spent spill:spilt,spilled:spilt,spilled
spin:spun:spun spit:spat:spat split:split:split spoil:spoilt,spoiled:spoilt,spoiled spread:spread:spread
spring:sprang:sprung stand:stood:stood steal:stole:stolen stick:stuck:stuck sting:stung:stung stink:stank:stunk
stride:strode:stridden strike:struck:struck string:strung:strung strive:strove:striven swear:swore:sworn
sweep:swept:swept swell:swelled:swollen swim:swam:swum swing:swung:swung take:took:taken teach:taught:taught
tear:tore:torn tell:told:told think:thought:thought throw:threw:thrown thrust:thrust:thrust tread:trod:trodden
undergo:underwent:undergone understand:understood:understood undertake:undertook:undertaken undo:undid:undone
upset:upset:upset wake:woke:woken wear:wore:worn weave:wove:woven weep:wept:wept wet:wet:wet win:won:won
wind:wound:wound withdraw:withdrew:withdrawn withstand:withstood:withstood wring:wrung:wrung write:wrote:written
`,
    verbs: `
abandon absorb accept access accompany accomplish account accuse ache achieve acknowledge acquire act adapt add
address adjust administer admire admit adopt adore advance advertise advise affect afford agree aim alarm alert
allow alter amaze amount amuse analyse analyze anchor angle annoy announce answer anticipate apologise apologize
appeal appear applaud apply appoint appreciate approach approve argue arm arrange arrest arrive ask assemble
assess assign assist associate assume assure astonish attach attack attain attempt attend attract audition
authorise authorize avoid await award back bake balance ban bandage bang bank bar bark base bathe battle beam
beckon beg behave believe belong bless blink block bloom blot blush board boast boil bolt bomb book boost border
bore borrow bother bounce bow box brake branch brand brave breathe brew bribe bridge brighten brush bubble
budget buckle bulge bully bump bundle burden bury buzz calculate call calm camp campaign cancel capture care
carry carve cash cause cease celebrate challenge change channel chant chap charge charm chart chase chat cheat
check cheer chew chill chip choke chop circle cite claim clap clarify clash classify clean clear click climb
clip clock close clothe cloud coach coast coil coincide collapse collect colour color comb combine comfort
command commence comment commit communicate commute compare compel compensate compete compile complain complete
compose comprehend compress compromise compute conceal concede conceive concentrate concern conclude condemn
conduct confess confide confine confirm conflict conform confront confuse congratulate connect conquer consent
conserve consider consist console conspire construct consult consume contact contain contemplate contend contest
continue contract contradict contrast contribute control converse convert convey convince cook cool cooperate
copy cope correct correspond cough counsel count counter couple cover crack cradle craft cram crash crawl create
credit crinkle cripple criticise criticize croak crop cross crouch crowd crown cruise crumble crush cry cuddle
cultivate cup cure curl curse curve cushion cycle damage damp dance dare darken dart dash date daydream dazzle
deceive decide declare decline decorate decrease dedicate deduce deem deepen defeat defend defer define deflate
delay delegate delete deliberate delight deliver demand demolish demonstrate denounce dent deny depart depend
deposit depress deprive derive descend describe desert deserve design desire despise destroy detach detail
detain detect deter determine detest develop devise devote devour diagnose dial dictate die differ digest dim
dine dip direct dirty disable disagree disappear disappoint disapprove discard discharge discipline disclose
disconnect discount discourage discover discriminate discuss disguise dislike dismiss disobey dispatch disperse
display dispose dispute disrupt dissolve distinguish distract distribute district distrust disturb dive diverge
divide divorce dock document dodge dominate donate double doubt drag drain drape dread dress drift drill drip
drop drown drug drum dry duck dump duplicate dust earn ease echo edit educate effect elaborate elbow elect
elevate eliminate embarrass embed embrace emerge emit emphasise emphasize employ empty enable enact encircle
enclose encounter encourage end endanger endorse endure energise energize enforce engage engineer enhance enjoy
enlarge enlist enquire enrich enrol enroll ensure entail enter entertain entitle envy equal equip erase erect
erupt escape escort establish estimate evacuate evade evaluate evaporate evolve exaggerate examine exceed excel
except exchange excite exclaim exclude excuse execute exercise exert exhaust exhibit exist exit expand expect
expel experience experiment explain explode explore export expose express extend extract face fade fail faint
fake fan fancy farm fasten father fax fear feature fence fetch fiddle file fill film filter finance fine finish
fire fish fit fix flag flame flap flare flash flatten flatter flavour flavor flick flinch flip float flock flood
floor flourish flow flower fluctuate flush flutter foam focus foil fold follow fool force forge forgo form
fortify forward foster found fracture frame free freshen fret frighten frolic frown fry fuel fulfil fulfill
fumble fume function fund furnish fuss gain gallop gamble gape garden gargle gasp gather gaze gear generate
gesture giggle glance glare gleam glide glimpse glisten glitter gloat glow glue gnaw gobble govern grab grace
grade graduate graft grant grasp grate gratify graze grease greet grieve grill grin grip groan groom grope group
growl grumble grunt guarantee guard guess guide gulp gum gush hail halt hammer hamper hand handle happen harass
harbour harbor harden harm harness harvest hasten hatch hate haul haunt head heal heap heat heave heed help herd
hesitate hike hinder hint hire hiss hitch hoard hobble hoist holler honk honour honor hook hoop hop hope horrify
host hover howl hug hum humble humiliate hunch hunger hunt hurl hurry hush hustle identify idle ignite ignore
illuminate illustrate imagine imitate immerse impact impair impart impede implement implore imply import impose
impress imprison improve improvise incline include incorporate increase incur indicate induce indulge infect
infer inflate inflict influence inform inhabit inhale inherit inhibit initiate inject injure innovate inquire
inscribe insert insist inspect inspire install instruct insulate insult insure integrate intend intensify
interact intercept interest interfere interpret interrupt intervene interview introduce intrude invade invent
invest investigate invite invoke involve iron irritate isolate issue itch itemise jab jail jam jar jeer jerk
jest jiggle jingle jog join joke jolt jot journey joy judge juggle jumble jump justify kick kid kill kindle kiss
kit knead knock knot label labour labor lace lack ladle lag lament land languish lap lapse lash last latch laugh
launch launder lavish leak lease leash lecture leer legislate lengthen lessen level liberate license lick lift
lighten like limit limp line linger link lisp list listen litter live load loaf loan loathe lobby locate lock
lodge loft log loiter long look loom loop loosen loot lop lounge love lower lug lumber lurch lure lurk magnify
mail maim maintain major manage mangle manipulate manufacture map mar march mark market marry marvel mash mask
mass massage master match mate matter mature measure meddle mediate meditate mellow melt memorise memorize
menace mend mention merge merit mesh mess migrate milk mill mime mimic mince mind mine mingle minimise minimize
minister mirror misbehave miss mist mix moan mob mock model moderate modify moisten mold mould molest monitor
moor mop mope motion motivate mount mourn move muddle muffle mug multiply mumble munch murder murmur muse muster
mutter muzzle mystify nag nail name nap narrate narrow navigate near need needle neglect negotiate nest nestle
net neutralise nibble nick nip nod nominate normalise note notice notify nourish nudge number nurse nurture obey
object oblige obscure observe obsess obstruct obtain occupy occur offend offer officiate oil omit ooze open
operate oppose oppress opt orbit order organise organize orient originate ornament oust outline outlive outweigh
overflow overlap overlook overrule owe own pace pack paddle page pain paint pair paper parade parch pardon pare
park part participate pass paste pat patch patrol pause pave paw pawn peck pedal peek peel peep peer pelt pen
penetrate perceive perch perform perish permit persecute persevere persist persuade pester pet petition phone
photograph phrase pick picnic picture piece pierce pile pilot pin pinch pioneer pipe pirate pit pitch pity pivot
place plague plan plane plant plaster plate play plead please pledge plod plot plough plow pluck plug plumb
plunge ply poach pocket point poise poison poke police polish poll pollute ponder pool pop populate pore pose
position possess post pounce pound pour pout powder power practise practice praise prance pray preach precede
predict prefer prepare prescribe present preserve preside press pressure presume pretend prevail prevent preview
prey price prick prime print prize probe proceed process proclaim procure prod produce profess profile profit
program programme progress prohibit project prolong promise promote prompt pronounce prop propel prophesy
propose prosecute prosper protect protest protrude prove provide provoke prowl prune pry publish puff pull pulse
pump punch punctuate puncture punish purchase purge purify purr pursue push puzzle quack quadruple quake qualify
quarrel quarter queue question quiver quiz quote race radiate rage raid rain raise rake rally ramble range rank
ransack rant rap rate rattle rave reach react realise realize reap rear reason reassure rebel rebound rebuke
recall recede receive recite reckon reclaim recline recognise recognize recoil recollect recommend reconcile
reconsider record recount recover recruit rectify recur recycle redden redeem reduce reek reel refer refine
reflect reform refrain refresh refrigerate refund refuse refute regain regard register regret regulate rehearse
reign reimburse reinforce reject rejoice rejoin relate relax relay release relent relieve relinquish relish
relocate rely remain remark remedy remember remind remove renew renounce renovate rent reorder repair repeal
repeat repel replace replay replenish reply report repose represent repress reproach reproduce reprove repulse
request require rescue research resemble resent reserve reside resign resist resolve resort resound respect
respond rest restore restrain restrict result resume retain retaliate retard retire retort retract retreat
retrieve return reunite reveal revel revenge revere reverse review revise revive revoke revolt revolve reward
rhyme rinse rip ripen ripple risk rival roam roar roast rob rock roll romp roof room root rope rot rotate
roughen round rouse route row rub ruffle ruin rule rumble rummage rush rust rustle sack sacrifice sadden saddle
safeguard sag sail salute salvage sample sanction sand satisfy saturate save savour savor scald scale scalp scan
scar scare scarf scatter scavenge scent schedule scheme scoff scold scoop scoot scorch score scorn scour scout
scowl scramble scrap scrape scratch scrawl scream screech screen screw scribble scrub scrutinise sculpt scuttle
seal search season seat seclude secure sedate seduce seem seep seethe seize select sense separate serve service
settle sever shade shadow shame shampoo shape share sharpen shatter shear shelter shelve shield shift shimmer
ship shiver shock shop shorten shout shove shovel shower shred shriek shrug shudder shuffle shun shunt shush
sicken side sigh sight sign signal signify silence simmer simplify simulate sip size sizzle skate sketch skid
skim skin skip skirmish skirt skulk slacken slam slander slant slap slash slate slaughter slay sledge sleek
slice slick slight slim slip slither slog slope slosh slot slouch slow slug slumber slump slur smack smash smear
smile smirk smoke smooth smother smoulder smudge smuggle snack snag snail snap snare snarl snatch sneak sneer
sneeze sniff snigger snip snipe snoop snooze snore snort snow snub snuggle soak soap soar sob socialise
socialize soften soil solicit solidify solve soothe sort sound soup sour source span spank spar spare spark
sparkle spatter spawn spear specialise specialize specify speckle spectate speculate spice spike spiral spire
spite splash splatter splice splint splinter splutter sponge sponsor spoof spool spoon sport spot spout sprain
sprawl spray sprint sprout spruce spur spurn spurt spy squabble squall squander square squash squat squawk
squeak squeal squeeze squint squirm squirt stab stabilise stack staff stage stagger stain stake stalk stall
stammer stamp stampede star starch stare start startle starve state station stave stay steady steam steel steep
steer stem step sterilise stew stiffen stifle still stimulate stipulate stir stitch stock stoke stomach stomp
stone stoop stop store storm stow straddle straighten strain strand strangle strap stray streak stream
strengthen stress stretch strew strip stripe stroke stroll structure struggle strum strut stub stud study stuff
stumble stump stun stunt stutter style subdue subject submerge submit subscribe subside subsidise substitute
subtract succeed succumb suck sue suffer suffice suffocate sugar suggest suit sulk sum summarise summarize
summon sun supervise supplement supply support suppose suppress surf surface surge surmise surpass surprise
surrender surround survey survive suspect suspend sustain swab swaddle swagger swallow swamp swap swarm swat
sway sweat sweeten swerve swig swill swindle swipe swirl swish switch swivel swoon swoop sympathise sympathize
tabulate tack tackle tag tail tailor taint talk tally tame tamper tan tangle tank tap tape taper target tarnish
tarry task taste tattoo taunt tax taxi team tease telephone televise temper tempt tend tender term terminate
terrify terrorise test testify tether thank thatch thaw theorise thicken thin thirst thrash thread threaten
thresh thrill thrive throb throng throttle thud thump thunder thwart tick tickle tide tidy tie tighten tile till
tilt timber time tin tinge tingle tinker tint tip tiptoe tire toast toil token tolerate toll tone tool toot
tooth top topple torch torment torture toss total totter touch toughen tour tout tow tower toy trace track trade
traffic trail train tramp trample trance transact transcend transcribe transfer transform translate transmit
transplant transport trap trash travel trawl treasure treat treble tree trek tremble trespass trial trick
trickle trifle trigger trim trip triumph troop trot trouble trounce trudge trumpet truncate trundle trunk truss
trust try tuck tug tumble tune tunnel turn tutor twiddle twig twine twinkle twirl twist twitch twitter type
typify umpire unbend unbind unblock unbolt unbutton uncover undermine underline underrate undress unearth
unfasten unfold unify unite unload unlock unmask unpack unplug unravel unroll untangle untie unveil unwind
unwrap update upgrade uphold upload urge use usher usurp utilise utilize utter vacate vacuum validate value
vanish vanquish vaporise varnish vary vault veer vegetate veil vend venerate vent ventilate venture verbalise
verge verify vet veto vex vibrate victimise video view vilify vindicate violate visit visualise visualize
vocalise voice void volunteer vomit vote vouch vow voyage wade waddle wag wage wager waggle wail wait waive walk
wall wallow waltz wander wane want warble ward warm warn warp warrant wash waste watch water wave waver wax
weaken wean weary weather wedge wed weed weigh weight welcome weld well westernise wheel wheeze whet whim
whimper whine whip whir whirl whisk whisper whistle white whiten whittle widen wield wiggle wilt wince winch
wink winter wipe wire wish wither withhold witness wobble wolf wonder word work worm worry worsen worship wound
wrangle wrap wreak wreathe wreck wrench wrestle wriggle wrinkle wrist yank yap yard yawn yearn yell yelp yield
yoke zap zero zigzag zip zone zoom
`,
    nouns: `
light ability absence accent accident account ache achievement acorn acre act action activity actor actress addition
address adult advantage adventure advert advertisement advice affair afternoon age agency agent agreement aim
air aircraft airline airport aisle alarm album alley alphabet ambulance amount angel anger angle animal ankle
anniversary announcement annoyance answer ant antenna anxiety apartment ape apology appetite apple appliance
application appointment approach apricot apron arch architect area arena argument arm armchair army arrangement
arrival arrow art article artist ash aspect assembly assignment assistant athlete atlas atmosphere attempt
attendant attention attic attitude audience aunt author autumn avenue average award axe axle baby back backpack
backyard bacon badge badger bag baggage bait baker bakery balance balcony ball ballet balloon bamboo banana band
bandage bang banjo bank banner banquet bar barber bargain bark barn barrel barrier base baseball basement basin
basket basketball bat batch bath bathroom bathtub battery battle bay beach beacon bead beak beam bean bear beard
beast beat beaver bed bedroom bee beef beer beet beetle beginner beginning behaviour behavior belief bell belly
belt bench bend berry bet beverage bicycle bike bill bin binder biology birch bird birth birthday biscuit bishop
bit bite blackboard blade blame blanket blast blaze blazer blend blessing blind blink blister blizzard block
blog blood bloom blossom blouse blow blue blunder board boat body boil bolt bomb bond bone bonfire bonnet bonus
book bookcase booklet bookshelf bookshop bookstore boom boost boot booth border boss bother bottle bottom
boulder bounce boundary bouquet bow bowl box boxer boy bracelet bracket braid brain brake branch brand brass
bravery bread break breakfast breath breed breeze brick bride bridge briefcase brightness brim broadcast
broccoli brochure brook broom broth brother brow brown bruise brush bubble bucket buckle bud budget buffalo
buffet bug builder building bulb bulk bull bullet bulletin bully bump bun bunch bundle bunk bunny burden bureau
burger burglar burial burn burst bus bush business butcher butter butterfly button buyer buzz cab cabbage cabin
cabinet cable cactus cafe cafeteria cage cake calculator calendar calf call calm camel camera camp campaign
campus canal canary candidate candle candy cane canoe canvas canyon cap capacity cape capital captain caption
capture car caramel caravan card cardboard cardigan care career cargo carnation carnival carpenter carpet
carriage carrier carrot cart carton cartoon cascade case cash cashier casserole cast castle casualty cat catalog
catalogue catch category caterpillar cathedral cattle cauliflower cause caution cave ceiling celebration celery
cell cellar cello cement cemetery cent centre center century cereal ceremony certificate chain chair chalk
challenge chamber champion chance change channel chaos chap chapel chapter character charge chariot charity
charm chart chase chat cheap check checkout cheek cheer cheese chef chemical chemist chemistry cheque cherry
chess chest chick chicken chief child childhood chill chimney chimpanzee chin chip chisel chocolate choice choir
chord chore chorus christening chunk church cider cigar cinema cinnamon circle circuit circular circumstance
circus citizen city claim clam clamp clap clarinet class classmate classroom clause claw clay cleaner cleaning
clearance clerk click client cliff climate climax climb clinic clip cloak clock clog closet cloth clothing cloud
clove clover clown club clue clump clutch coach coal coast coat cobweb cockpit cocoa coconut cocoon cod code
coffee coffin coil coin coincidence cold collapse collar colleague collection college collision colony colour
color colt column comb combination comedian comedy comet comfort comic comma command comment commerce commission
committee communication community commuter companion company comparison compartment compass compensation
competition complaint complex compliment component composer composition compost compound computer concentration
concept concern concert conclusion concrete condition condo conduct conductor cone conference confession
confidence conflict confusion congratulation congress connection conquest conscience consent consequence
conservation consideration consonant constable construction consultant consumer contact container content
contest context continent contract contrast contribution control convention conversation conversion convoy cook
cooker cookie cooking cool cooler cooperation copper copy coral cord core cork corn corner corps correction
correspondent corridor cost costume cot cottage cotton couch cough council counsel count counter country
countryside county couple coupon courage course court courtesy courtyard cousin cove cover cow coward cowboy
coyote crab crack cracker cradle craft craftsman cramp crane crash crate crater crawl crayon cream crease
creation creature credit creek crew crib cricket crime criminal crimson crisis crisp critic criticism crocodile
crook crop cross crossing crossroad crouch crow crowd crown cruelty cruise crumb crunch crusade crush crust
crutch cry crystal cub cube cuckoo cucumber cuddle cuff cuisine culprit cultivation culture cup cupboard curb
cure curiosity curl currency current curriculum curry curse curtain curve cushion custard custody custom
customer cut cutlery cutlet cycle cyclist cylinder cymbal cynic cypress dad daddy daffodil dagger daily dairy
daisy dam damage dame damp dance dancer dandelion danger dare darkness darling dart dash data date daughter dawn
day daylight daze deal dealer dean death debate debris debt debut decade decay deceit december decency deception
decision deck declaration decline decor decoration decrease dedication deed deer defeat defect defence defense
defender deficiency deficit definition deflation degree delay delegate delegation delete delicacy delight
delivery delta demand democracy demon demonstration den denial denim dent dentist department departure
dependence deposit depot depression depth deputy derby descendant descent description desert deserter design
designer desire desk despair dessert destination destiny destroyer destruction detail detective detention
detergent deterioration determination detour devastation development device devil devotion dew diagnosis diagram
dial dialect dialogue diameter diamond diaper diary dice dictation dictator dictionary die diesel diet
difference difficulty dig digest digit dignity dike dilemma dill dime dimension diner dinghy dining dinner
dinosaur dip diploma diplomat direction director directory dirt disability disadvantage disagreement
disappearance disappointment disaster disc discharge disciple discipline disclosure disco discomfort discount
discovery discretion discussion disease disgrace disguise disgust dish dishwasher disk dislike dismay dismissal
disorder dispatch dispenser display disposal dispute disruption dissent distance distinction distortion
distraction distress distribution district disturbance ditch dive diver diversion diversity divide dividend
diving division divorce dizziness dock doctor doctrine document dodge doe dog doll dollar dolphin domain dome
domestic donation donkey donor doom door doorbell doorway dose dot double doubt dough doughnut dove down
downfall downpour dozen draft drag dragon dragonfly drain drake drama drape draught draw drawer drawing dread
dream dreamer dress dresser dressing drift drill drink drip drive driver drizzle drone drool drop drought drove
drug drum drummer dryer duck duckling duct due duel duet duke dumpling dune dung dungeon duplicate durability
duration dusk dust dustbin duster duty duvet dwarf dwelling dye dynamite dynasty eagle ear earache earl earnings
earphone earring earth earthquake ease easel easter eating eavesdropper ebb eccentric echo eclipse economy edge
edition editor education eel effect efficiency effort egg eggplant ego eight elbow elder election elector
electricity electron elegance element elephant elevation elevator elf elimination elk ellipse elm elopement
eloquence email embargo embarrassment embassy ember emblem embrace embroidery embryo emerald emergency emigrant
eminence emission emotion emperor emphasis empire employee employer employment empress emptiness enamel
enclosure encounter encouragement encyclopedia end ending endorsement endurance enemy energy enforcement
engagement engine engineer engineering enjoyment enlargement enlightenment enormity enquiry enrollment ensemble
enterprise entertainment enthusiasm entrance entry envelope envy epic epidemic episode epoch equality equation
equator equipment equity equivalent era eraser erosion errand error eruption escalator escape escort essay
essence establishment estate estimate eternity ethics etiquette evacuation evaluation evaporation evasion eve
evening event evergreen evidence evil evolution ewe exaggeration exam examination examiner example excavation
excellence exception excess exchange excitement exclamation exclusion excursion excuse execution executive
exemption exercise exertion exhaust exhaustion exhibit exhibition exile existence exit expanse expansion
expectation expedition expense experience experiment expert expiry explanation explosion explorer export
exposure express expression extension extent exterior extinction extra extract extreme eye eyebrow eyelash
eyelid eyesight fable fabric face facility fact factor factory faculty fad failure fair fairy faith fake falcon
fall fame family famine fan fancy fang fantasy fare farm farmer farming fashion fate father fatigue fault favour
favor favourite favorite fawn fear feast feat feather feature february fee feed feedback feeling feet fellow
fence fender fern ferry fertility festival fetch feud fever fiber fibre fiction fiddle field fiend fierceness
fig fight fighter figure file fill film filter fin final finance finch finding fine finger fingerprint finish
fire firefighter fireplace firework fish fisherman fishing fist fit fitness fixture fizz flag flake flame
flamingo flange flank flannel flap flash flask flavour flavor flaw flax flea fleece fleet flesh flight fling
flint flip flock flood floor flora florist flour flow flower flu fluid flute flutter fly foal foam focus fodder
foe fog foil fold foliage folk folklore follower folly fondness font food fool foot football footpath footprint
footstep forage force forearm forecast forefinger forehead foreigner foreman forest forge forgery forgiveness
fork form format formation formula fort fortnight fortress fortune forum fossil foul foundation fountain fowl
fox fraction fracture fragment fragrance frame framework franchise frankness fraud fray freak freckle freedom
freezer freight frenzy frequency freshman friction fridge friend friendship fright fringe frock frog front
frontier frost froth frown fruit frustration fry fuel fugitive fulfilment fume function fund funeral fungus
funnel fur furnace furniture furrow fury fuse fuss future fuzz gadget gaiety gain gait gala galaxy gale gallery
galley gallon gallop gambler gambling game gander gang gap garage garbage garden gardener gargoyle garland
garlic garment garnet garrison gas gasoline gasp gate gateway gathering gauge gauze gaze gazette gear gecko gel
gem gender gene genius genre gentleman geography geology geometry gerbil germ gesture getaway ghost giant gift
giggle gill gin ginger giraffe girder girdle girl gist give glacier gladness glamour glance gland glare glass
glaze gleam glee glen glide glimmer glimpse glint glitter globe gloom glory glossary glove glow glue gnat gnome
goal goalkeeper goat goblet goblin god goddess goggles going gold goldfish golf gondola gong goodbye goodness
goods goose gorge gorilla gosling gospel gossip gourd government governor gown grab grace grade gradient
graduate graduation graft grain gram grammar granary grandchild granddaughter grandfather grandmother
grandparent grandson granite granny grant grape grapefruit graph grasp grass grasshopper grate gratitude grave
gravel gravity gravy graze grease greatness greed green greenhouse greeting grey gray grid grief grievance grill
grimace grime grin grip grit groan grocer grocery groom groove gross ground group grove growl growth grub grudge
grumble grunt guarantee guard guardian guess guest guidance guide guild guilt guinea guitar gulf gull gulp gum
gun gust gut gutter guy gym gymnasium gymnast habit habitat hacker haddock hail hair haircut hairdresser
hairdryer hall hallway halo halt halter ham hamburger hamlet hammer hammock hamper hamster hand handbag handbook
handful handicap handkerchief handle handshake handwriting handyman hanger hankie happening happiness harassment
harbour harbor hardship hardware harm harmony harness harp harshness harvest haste hat hatch hatchet hate hatred
haul haven havoc hawk hay hazard haze head headache heading headline headlight headmaster headquarters health
heap hearing heart hearth heat heater heath heather heating heaven heaviness hedge hedgehog heel height heir
helicopter hell hello helm helmet help helper hem hemisphere hen herald herb herd hermit hero heroine heron
herring hesitation hiccup hide hideout hierarchy highway hiker hiking hill hillside hilt hind hinge hint hip
hippo hire hiss historian history hit hive hoard hoax hobby hockey hoe hog hoist hold holder hole holiday hollow
holly holster home homeland homework honesty honey honeymoon honk honour honor hood hoof hook hoop hoot hop hope
horizon horn hornet horror horse horseshoe hose hospice hospital hospitality host hostage hostel hostess
hostility hotel hound hour house household housewife housing hovel hover howl hub huddle hue hug hull hum human
humanity humidity humiliation humility hummingbird humour humor hump hunch hundred hunger hunt hunter hunting
hurdle hurricane hurry hurt husband hush husk hut hyacinth hybrid hydrant hydrogen hyena hygiene hymn hyphen
hypothesis ice iceberg icicle icing icon idea ideal identification identity idiom idiot idleness idol igloo
ignition ignorance illness illumination illusion illustration image imagination imitation immigrant immunity
impact impatience impediment imperfection implement implication import importance impression imprisonment
improvement impulse inability inaccuracy inauguration incense incentive inch incident inclination income
inconvenience increase increment indecision independence index indication indicator indictment indifference
indigestion indignation individual industry inequality inertia infancy infant infection inference inferior
infinity infirmary inflammation inflation influence influx information infrastructure ingredient inhabitant
inheritance initial initiative injection injury injustice ink inlet inmate inn innocence innovation input
inquiry insect insertion inside insight insignia insistence insomnia inspection inspector inspiration
installation instalment instance instant instinct institute institution instruction instructor instrument
insulation insult insurance intake integrity intellect intelligence intent intention interaction intercourse
interest interface interference interior interlude intermission intern internet interpretation interpreter
interruption intersection interval intervention interview intestine intimacy introduction intruder intuition
invasion invention inventor inventory inversion investigation investigator investment invitation invoice
involvement iris iron irony irregularity irrigation irritation island isle isolation issue itch item itinerary
ivory ivy jab jack jacket jackpot jade jail jam janitor january jar jargon jasmine jaw jay jazz jealousy jean
jeans jelly jellyfish jeopardy jerk jersey jest jet jetty jewel jeweller jewellery jewelry jigsaw job jockey jog
jogger joint joke joker jolt journal journalist journey joy judge judgement judgment judo jug juggler juice
jukebox jumble jump jumper junction jungle junior junk jury justice justification juvenile kangaroo karate keel
keeper keeping kennel kerb kernel kettle key keyboard keyhole kick kid kidnapper kidney kill kiln kilogram
kilometre kilometer kilt kin kind kindergarten kindness king kingdom kingfisher kiosk kipper kiss kit kitchen
kite kitten kiwi knack knapsack knave knee kneecap knife knight knitting knob knock knot knowledge knuckle koala
label labour labor laboratory labourer lace lack lad ladder ladle lady ladybird ladybug lag lagoon lair lake
lamb lament lamp lance land landing landlady landlord landmark landscape landslide lane language lantern lap
lapel lapse laptop larch lard larder lark larva laser lash lass lasso latch latitude latter lattice laugh
laughter launch launderette laundry laurel lava lavatory lavender law lawn lawsuit lawyer lay layer layout
laziness lead leader leadership leaf leaflet league leak lean leap leaping learner learning lease leash leather
leave lecture lecturer ledge ledger leech leek leeway leg legacy legend legging legislation leisure lemon
lemonade lender length lens lentil leopard leotard leper lesson letter lettuce level lever levy liability
liaison liar liberal liberation liberty librarian library licence license lichen lick lid lie lieutenant life
lifeboat lifeguard lifestyle lifetime lift ligament lighter lighthouse lighting lightning likelihood likeness
liking lilac lily limb lime limit limousine limp line lineage linen liner linger lingerie linguist lining link
linoleum lion lip lipstick liquid liquor list listener litany literacy literature litre liter litter liver
livestock living lizard llama load loaf loan loathing lobby lobe lobster locality location loch lock locker
locket locomotive locust lodge lodger lodging loft log logic loin loneliness longing longitude look lookout loom
loop loophole loot lord lorry loser loss lot lotion lottery lotus lounge louse love lover lowland loyalty
lozenge lubricant luck luggage lull lullaby lumber lump lunch luncheon lung lunge lurch lure lust lute luxury
lynx lyric machine machinery mackerel magazine magic magician magistrate magnet magnificence magnifier magnitude
magnolia magpie mahogany maid maiden mail mailbox mainland maintenance maize majesty major majority make maker
makeup malady male malice mall mallet malnutrition malt mammal mammoth man manager mandarin mandate mane manger
mango mania manicure manifest manifesto mankind manner manoeuvre manor mansion mantel mantle manual manufacturer
manure manuscript map maple marathon marble march mare margarine margin marigold marina marine mariner
marionette mark market marketing marmalade maroon marquee marriage marrow marsh marshal martyr marvel mascot
mask mason masonry masquerade mass massacre massage mast master masterpiece mat match mate material maternity
mathematics maths math matinee matrimony matrix matron matter mattress maturity maxim maximum mayonnaise mayor
maze meadow meal meaning means measles measure measurement meat mechanic mechanism medal medallion media
mediation medical medication medicine meditation medium medley meeting megaphone melancholy mellow melody melon
member membrane memento memoir memorandum memorial memory menace mender menu merchandise merchant mercury mercy
merger meringue merit mermaid merriment mesh mess message messenger metal metaphor meteor meter metre method
metric metropolis microbe microphone microscope microwave midday midnight midst midwife migrant migration mildew
mile mileage milestone militia milk mill miller millet million millionaire mime mimic mince mind mine miner
mineral miniature minibus minimum mining minister ministry mink minnow minority minstrel mint minus minute
miracle mirage mire mirror mirth misconduct misdeed miser misery misfit misfortune mishap mislead miss missile
mission missionary mist mistake mistress mistrust misunderstanding misuse mite mitten mix mixer mixture moan
moat mob mobile mobility moccasin mock mode model moderation modesty modification module moisture mold mole
molecule mollusc moment momentum monarch monarchy monastery monday money monk monkey monologue monopoly monotony
monsoon monster month monument mood moon moor moose mop moped moral morale morality morning morsel mortar
mortgage mosaic mosque mosquito moss motel moth mother motif motion motivation motive motor motorbike motorcycle
motorist motorway motto mould mound mount mountain mourner mourning mouse mousse moustache mouth mouthful move
movement movie mower mud muddle muesli muffin muffler mug mulberry mule multiple multitude mumble mummy mumps
munch mural murder murderer murmur muscle muse museum mushroom music musician musket mussel mustache mustang
mustard muster mute mutiny mutton muzzle myrtle mystery myth nail naivety name nanny nap napkin nappy narrative
narrator nastiness nation nationality native nature naughtiness nausea navigation navy neatness necessity neck
necklace necktie nectar need needle negative neglect negligence negotiation neighbour neighbor neighbourhood
neighborhood nephew nerve nest net netball nettle network neuron news newspaper newsagent newt nib nibble nicety
niche nick nickel nickname niece night nightclub nightdress nightfall nightgown nightingale nightmare nil nip
nitrogen nobody nod node noise nomad nomination nonsense noodle nook noon noose norm normality nose nostril
notary notation notch note notebook notice notification notion nought noun nourishment novel novelist novelty
novice nozzle nudge nuisance number numeral nun nurse nursery nurture nut nutmeg nutrient nutrition nylon nymph
oak oar oasis oat oath oatmeal obedience obelisk obesity obituary object objection objective obligation oblivion
obscenity obscurity observance observation observatory observer obsession obstacle obstruction occasion occupant
occupation occurrence ocean octave octopus oculist oddity odds odour odor offence offense offer offering office
officer official offshoot offspring ogre oil ointment okra olive omelette omen omission onion onlooker onset
onslaught onus ooze opal opening opera operation operator opinion opponent opportunity opposition oppression
option optician optimism optimist oracle orange orator orbit orchard orchestra orchid ordeal order ordinance ore
organ organism organisation organization organizer orientation orifice origin originality ornament orphan
orphanage ostrich other otter ounce outbreak outburst outcast outcome outcry outfit outing outlaw outlay outlet
outline outlook output outrage outset outsider outskirts oval ovation oven overalls overcoat overdose overdraft
overflow overhaul overlap overload oversight overture overtime overview owl owner ownership ox oxen oxygen
oyster ozone pace pacifier pack package packaging packet pact pad padding paddle paddock padlock pagan page
pageant pail pain paint painter painting pair pal palace palate pale palette paling palm pamphlet pan pancake
panda pane panel pang panic panorama pansy panther pantomime pantry pants papa papaya paper paperback parachute
parade paradise paradox paraffin paragraph parallel paralysis parameter parapet parasite parasol parcel
parchment pardon parent parenthood parish park parking parliament parlour parlor parody parole parrot parsley
parsnip parson part partition partner partnership partridge party pass passage passenger passion passport
password past pasta paste pastime pastor pastry pasture patch patent path pathway patience patient patio patriot
patrol patron patronage pattern pauper pause pave pavement pavilion paw pawn pay payment pea peace peach peacock
peak peal peanut pear pearl peasant peat pebble peck pedal peddler pedestal pedestrian pedigree peek peel peep
peer peg pelican pellet pelt pen penalty pence pencil pendant pendulum penguin peninsula penitence penny pension
pensioner pentagon penthouse people pepper peppermint perception perch percentage perfection performance
performer perfume peril perimeter period periodical perk permanence permission permit perpetrator persecution
perseverance persimmon persistence person personality personnel perspective perspiration persuasion pertinence
pessimism pest pesticide pet petal petition petrel petrol petroleum petticoat pettiness petunia pew pewter
phantom pharmacist pharmacy phase pheasant phenomenon philosopher philosophy phobia phoenix phone phonograph
photo photograph photographer photography phrase physician physicist physics physique pianist piano pick pickle
pickpocket picnic picture pie piece pier pig pigeon piglet pigment pigsty pike pile pilgrim pilgrimage pill
pillar pillow pillowcase pilot pimple pin pinafore pinball pincers pinch pine pineapple ping pinion pink
pinnacle pint pioneer pip pipe pipeline piper pipette piracy pirate pistol piston pit pitch pitcher pitchfork
pity pivot pixel pixie pizza placard place placement placenta plague plaice plaid plaintiff plait plan plane
planet plank plankton planner planning plant plantation plaque plaster plastic plate plateau platform platinum
platitude platoon platter plausibility play playback playground playgroup playmate plaything playwright plea
pleasantry pleasure pleat pledge plenty pliers plight plod plot plough plow ploy pluck plug plum plumage plumber
plumbing plume plummet plump plunder plunge plural plush ply plywood pneumonia poacher pocket pod podium poem
poet poetry point pointer poison poke poker pole police policeman policewoman policy polish politeness
politician politics poll pollen pollution polo polyester pomp poncho pond pony poodle pool pope poplar poppy
populace population porch porcupine pore pork porous porpoise porridge port portal porter portfolio porthole
portion portrait pose position posse possession possibility possum post postage postcard poster posterity
postman postmark postponement posture posy pot potato potency potential pothole potion potter pottery pouch
poultry pounce pound pour pout poverty powder power practicality practice prairie praise pram prank prawn prayer
preach preacher precaution precedent precept precinct precipice precision predator predecessor predicament
prediction preface prefect preference prefix pregnancy prejudice preliminary prelude premier premiere premise
premium preoccupation preparation preposition prerogative preschool prescription presence presentation
preservation preserve president press pressure prestige presumption pretence pretense pretext prettiness pretzel
prevalence prevention preview prey price prick pride priest primate primer primrose prince princess principal
principle print printer printing priority prism prison prisoner privacy privilege prize probability probation
probe problem procedure proceeding proceeds process procession processor proclamation procurement prod prodigy
produce producer product production profanity profession professional professor proficiency profile profit
profusion program programme programmer progress prohibition project projectile projector prologue promenade
prominence promise promotion prong pronoun pronunciation proof prop propaganda propagation propeller property
prophecy prophet proportion proposal proposition proprietor propriety propulsion prose prosecution prosecutor
prospect prosperity prostitute protagonist protection protector protein protest protocol prototype protractor
protrusion proverb province provision provocation prow prowess prowler proximity proxy prudence prune pry psalm
psychiatrist psychologist psychology pub puberty public publication publicity publisher puck pudding puddle puff
puffin pug pull pullover pulp pulpit pulse puma pumice pump pumpkin pun punch punctuation puncture punishment
punt pup pupil puppet puppy purchase purge purity purple purpose purr purse pursuit push pushchair puss pussy
putter putty puzzle pyjamas pyramid python quack quadrangle quadruplet quail quaintness quake qualification
quality qualm quandary quantity quarantine quarrel quarry quart quarter quartet quartz quay queen query quest
question questionnaire queue quibble quiche quickness quicksand quill quilt quince quinine quintet quirk quit
quiver quiz quota quotation quote rabbi rabbit rabble race racehorse racer racetrack racism rack racket racquet
radar radiance radiation radiator radical radio radish radium radius raffle raft rafter rag rage raid raider
rail railing railway railroad raiment rain rainbow raincoat raindrop rainfall raise raisin rake rally ram ramble
ramp rampage rampart ranch rancher rancour random range ranger rank ransom rant rap rapid rapids rapport rapture
rarity rascal rash rasher raspberry rat rate ratio ration rattle rattlesnake ravage raven ravine ray rayon razor
reach reaction reactor reader readiness reading realism reality realization realm reaper reason reasoning
reassurance rebate rebel rebellion rebound rebuff rebuke recall recap recapture receipt receiver reception
receptionist recess recession recipe recipient recital recitation reckoning recline recluse recognition recoil
recollection recommendation reconciliation record recorder recording recount recovery recreation recruit
recruitment rectangle rector recurrence recycling redemption redness reduction redundancy reed reef reek reel
referee reference referendum refill refinement refinery reflection reflex reform reformer refrain refreshment
refrigerator refuge refugee refund refusal refuse regard regatta regent regime regiment region register
registrar registration registry regret regularity regulation rehearsal reign rein reindeer reinforcement
rejection rejoicing relapse relation relationship relative relaxation relay release relevance reliability
reliance relic relief religion relish reluctance remainder remains remand remark remedy remembrance reminder
remission remnant remorse remoteness removal renaissance rendezvous rendition renewal renovation renown rent
rental reorganisation repair repairman reparation repayment repeal repeat repellent repertoire repetition
replacement replay replica reply report reporter repose repository representation representative repression
reprieve reprimand reprint reprisal reproach reproduction reptile republic repugnance repulsion reputation
repute request requiem requirement requisite rescue research researcher resemblance resentment reservation
reserve reservoir reshuffle residence resident residue resignation resilience resin resistance resolution
resolve resonance resort resource respect respiration respite response responsibility rest restaurant
restoration restraint restriction result resumption retail retailer retaliation retardation retention reticence
retina retinue retirement retort retrieval retreat return reunion rev revelation revelry revenge revenue
reverence reverend reverie reversal reverse reversion review reviewer revision revival revocation revolt
revolution revolver revue reward rhetoric rhinoceros rhododendron rhubarb rhyme rhythm rib ribbon rice riches
richness rickshaw riddance riddle ride rider ridge ridicule rifle rift rig rigging rigidity rigour rim rind ring
ringleader rink rinse riot rip ripple rise riser risk rite ritual rival rivalry river rivet road roadside
roadway roam roar roast robber robbery robe robin robot rock rocket rod rodent rodeo roe rogue role roll roller
romance romp roof rook room roommate roost rooster root rope rosary rose rosemary rosette roster rostrum rot
rota rotation rotor rouge roughness round roundabout rounders rouse rout route routine rove row rowdy rowing
royal royalty rub rubber rubbish rubble ruby rucksack rudder rudeness rue ruffian ruffle rug rugby ruin rule
ruler rum rumble rummage rumour rumor rump run runaway rung runner running runway rupture ruse rush rusk rust
rustle rut rye sabotage sabre sack sacrament sacrifice sacrilege sadness saddle safari safe safeguard safety
saffron sag saga sage sail sailing sailor saint sake salad salary sale salesman saliva salmon salon saloon salt
salute salvage salvation salve sample sanctity sanctuary sand sandal sandpaper sandstone sandwich sanity sap
sapling sapphire sarcasm sardine sash satchel satellite satin satire satisfaction saturation saturday sauce
saucepan saucer sauna saunter sausage savanna save saver saving saviour savour savoury saw sawdust saxophone say
saying scab scaffold scaffolding scald scale scallop scalp scalpel scamp scamper scan scandal scanner scapegoat
scar scarcity scare scarecrow scarf scene scenery scent sceptic schedule scheme scholar scholarship school
schoolboy schoolchild schoolgirl schooling science scientist scissors scoff scold scone scoop scooter scope
scorch score scoreboard scorer scorn scorpion scoundrel scour scourge scout scowl scramble scrap scrapbook
scrape scratch scrawl scream screech screen screening screenplay screw screwdriver scribble scribe scrimmage
script scripture scroll scrounge scrub scruff scruple scrutiny scuffle scullery sculptor sculpture scum scurry
scuttle scythe sea seabed seafood seagull seal seam seaman seance search searchlight seashell seashore seaside
season seasoning seat seaweed seclusion secrecy secret secretary secretion sect section sector security sedan
sedation sedative sediment seduction seed seedling seeker seepage seesaw segment segregation seizure selection
self selfishness seller semblance semester semicircle semicolon semifinal seminar senate senator sender senior
seniority sensation sense sensibility sensitivity sensor sentence sentiment sentinel sentry separation september
sequel sequence sequin serenade serenity sergeant series sermon serpent serum servant serve server service
serviette servitude session set setback settee setting settlement settler severity sewage sewer sewing sex
shabbiness shack shade shading shadow shaft shag shake sham shambles shame shampoo shamrock shank shanty shape
share shareholder shark sharpener sharpness shatter shave shawl shear sheath shed sheen sheep sheet shelf shell
shellfish shelter shelving shepherd sheriff sherry shield shift shilling shimmer shin shine shingle ship
shipment shipping shipwreck shipyard shire shirt shiver shoal shock shoe shoelace shoot shooting shop shopkeeper
shopper shopping shore shortage shortcoming shortcut shorthand shorts shot shotgun shoulder shout shove shovel
show showcase showdown shower showroom shred shrew shrewdness shriek shrimp shrine shrink shrivel shroud shrub
shrubbery shrug shudder shuffle shutter shuttle shyness sibling sickle sickness side sideboard sidewalk siding
siege sierra siesta sieve sift sigh sight sightseeing sign signal signature signboard significance signpost
silence silencer silhouette silk sill silliness silo silt silver similarity simile simmer simplicity simulation
sin sincerity sinew singer singing sink sinner sinus sip siphon sir siren sirloin sister sit site sitting
situation size sizzle skate skateboard skater skein skeleton sketch skew skewer ski skid skier skiff skiing
skill skillet skim skin skip skipper skirmish skirt skit skittle skulk skull skunk sky skylark skylight skyline
skyscraper slab slacks slag slain slam slander slang slant slap slash slat slate slaughter slave slavery slaw
slay sled sledge sleek sleep sleeper sleet sleeve sleigh slenderness slice slick slide slime sling slingshot
slink slip slipper slit sliver slobber slogan slop slope slosh slot sloth slouch slough slovenliness slowness
sludge slug sluice slum slumber slump slur slush smack smallpox smartness smash smear smell smelt smile smirk
smite smith smithy smock smog smoke smoker smoothness smother smoulder smudge smuggler snack snag snail snake
snap snapshot snare snarl snatch sneak sneaker sneer sneeze sniff snigger snip snipe sniper snob snooker snoop
snooze snore snorkel snort snout snow snowball snowdrift snowdrop snowfall snowflake snowman snub snuff soak
soap soar sob sobriety soccer sociability society sock socket soda sodium sofa softness software soil sojourn
solace solder soldier solemnity solicitor solidarity solidity solitude soloist solstice solubility solution
solvent sombrero somersault son sonata song sonnet soot soother sophistication soprano sorcerer sorcery sore
sorrow sort soul sound soundness soup source souvenir sovereign sovereignty sow soya spa space spaceship spade
spaghetti span spaniel spanner spar spare spark sparkle sparkler sparrow spasm spate spatter spatula spawn
speaker speaking spear specialist speciality specialty species specification specimen speck spectacle spectacles
spectator spectre spectrum speculation speech speed spell spelling spending sperm sphere sphinx spice spider
spike spill spillage spin spinach spindle spine spinner spinning spinster spiral spire spirit spit spite spittle
splash splatter spleen splendour splice splint splinter split splutter spoil spoke spokesman sponge sponsor
sponsorship spontaneity spoof spool spoon spoonful sport sportsman spot spotlight spouse spout sprain sprat
sprawl spray spread spree sprig spring springboard sprinkle sprint sprite sprocket sprout spruce spur spurt spy
squabble squad squadron squalor squall squander square squash squat squatter squaw squawk squeak squeal
squeamishness squeeze squelch squid squiggle squint squire squirm squirrel squirt stab stability stable stack
stadium staff stag stage stagger staging stagnation stain stair staircase stairway stake stale stalemate stalk
stall stallion stalwart stamen stamina stammer stamp stampede stance stand standard standpoint standstill stanza
staple stapler star starboard starch stare starfish starling start starter starvation state stateliness
statement statesman station stationer stationery statistic statistics statue stature status statute stay
steadfastness steadiness steak steal stealth steam steamer steed steel steeple steer stem stench stencil step
stepfather stepmother stereo stern stethoscope stew steward stewardess stick sticker stickiness stiffness stigma
stile stillness stimulant stimulation stimulus sting stinginess stink stint stipend stipulation stir stirrup
stitch stoat stock stockade stocking stockpile stodge stoic stoker stole stomach stone stool stoop stop stoppage
stopper storage store storey stork storm story stove stow straddle straightness strain strainer strait strand
strangeness stranger strangle strap stratagem strategy stratum straw strawberry stray streak stream streamer
street streetcar strength strenuousness stress stretch stretcher strew strictness stride strife strike striker
string strip stripe striving stroke stroll stroller stronghold structure struggle strum strut stub stubble
stubbornness stud student studio study stuff stuffing stump stunt stupidity stupor sturdiness stutter sty style
subdivision subject subjection sublimity submarine submission subscriber subscription subsection subsidence
subsidiary subsidy subsistence substance substitute substitution subtlety subtraction suburb suburbs subversion
subway success succession successor suction suddenness sufferer suffering sufficiency suffix suffocation
suffrage sugar suggestion suicide suit suitability suitcase suite suitor sulk sullenness sulphur sultan sultana
sultriness sum summary summer summit summons sun sunbathing sunbeam sunburn sunday sunflower sunglasses sunlight
sunrise sunset sunshade sunshine sunstroke superiority supermarket supernatural superstition supervision
supervisor supper supplement supplier supply support supporter supposition suppression supremacy surcharge
surety surf surface surfboard surfeit surge surgeon surgery surname surplus surprise surrender surrogate
surround surroundings surveillance survey surveyor survival survivor suspect suspense suspension suspicion
sustenance swab swaddle swagger swallow swamp swan swank swap swarm swat swathe sway swear sweat sweater
sweatshirt sweep sweeper sweet sweetener sweetheart sweetness swell swelling swerve swiftness swig swill swim
swimmer swimming swimsuit swindle swindler swine swing swipe swirl swish switch switchboard swivel swoon swoop
sword sycamore syllable syllabus symbol symbolism symmetry sympathy symphony symptom synagogue syndicate
syndrome synonym synopsis syntax synthesis syringe syrup system tab table tablecloth tablespoon tablet tabloid
tack tackle tact tactic tactics tadpole tag tail tailor tailoring taint take takeaway takeover tale talent
talisman talk talker tally talon tambourine tameness tamper tan tandem tang tangent tangerine tangle tango tank
tankard tanker tanner tantrum tap tape taper tapestry tapioca tar tardiness target tariff tarnish tarpaulin
tartan task tassel taste tatters tattoo taunt tautness tavern tax taxation taxi taxpayer tea teacher teaching
teacup teak teal team teammate teamwork teapot tear teardrop tease teaser teaspoon teat technician technique
technology teddy tedium teem teenager teens teepee teeter telegram telegraph telephone telescope television
teller telling temper temperament temperance temperature tempest temple tempo temptation ten tenacity tenancy
tenant tendency tendon tendril tenement tenet tennis tenor tension tent tentacle tenure tepee term termination
terminology termite terms terrace terrain terrapin terrier territory terror terrorism test testament testimony
testing tether text textbook textile texture thank thankfulness thanks thatch thaw theatre theater theft theme
theology theorem theory therapist therapy thermometer thesis thickness thicket thief thigh thimble thing thinker
thinking thirst thistle thong thorn thoroughfare thoroughness thought thousand thrash thread thresh threshold
thrift thrill thriller throat throb throne throng throttle throw thrush thrust thud thug thumb thump thunder
thunderbolt thunderstorm thursday thyme tiara tick ticket tickle tide tidings tidiness tidy tie tier tiger
tightness tights tile till tiller tilt timber time timetable timidity timing tin tincture tinder tinge tingle
tinker tinkle tinsel tint tip tiptoe tirade tire tiredness tissue titbit tithe title titter toad toadstool toast
toaster tobacco toboggan toddler toe toffee toga toil toilet token tolerance toll tomato tomb tombstone tome
tomfoolery ton tone tongs tongue tonic tonnage tonne tonsil tool toot tooth toothache toothbrush toothpaste top
topaz topic topping torch torment tornado torpedo torrent torso tortoise torture toss tot total totem toucan
touch toughness tour tourism tourist tournament tousle tout tow towel tower town township toxin toy trace track
tract traction tractor trade trademark trader tradesman tradition traffic tragedy trail trailer train trainer
training trait traitor tram trammel tramp trample trampoline trance tranquillity transaction transcript transfer
transformation transformer transfusion transgression transistor transit transition translation translator
transmission transmitter transom transparency transplant transport transportation trap trapeze trapper trappings
trash trauma travail travel traveller traveler trawl trawler tray treachery treacle tread treadle treadmill
treason treasure treasurer treasury treat treatise treatment treaty treble tree trek trellis tremble tremor
trench trend trepidation trespass trespasser tress trestle trial triangle tribe tribulation tribunal tribune
tributary tribute trick trickery trickle trickster tricycle trident trifle trigger trill trillion trilogy trim
trimming trinity trinket trio trip tripe triple triplet tripod triumph trivia trivet troll trolley trombone
troop trooper trophy tropic tropics trot trotter troubadour trouble troublemaker trough trounce troupe trousers
trousseau trout trowel truant truce truck truffle trump trumpet trunk truss trust trustee truth try tryst tub
tuba tubby tube tuber tuberculosis tuck tuesday tuft tug tuition tulip tumble tumbler tummy tumour tumor tumult
tuna tundra tune tunic tunnel turban turbine turbulence tureen turf turkey turmoil turn turnip turnover
turnstile turntable turpentine turquoise turret turtle tusk tussle tutor tutorial tutu twang tweed tweet
tweezers twig twilight twill twin twine twinge twinkle twirl twist twitch twitter tycoon type typewriter typhoid
typhoon typist tyranny tyrant tyre udder ugliness ulcer ultimatum umbrella umpire unanimity uncle uncertainty
underclothes undercurrent underdog underestimate undergraduate underground undergrowth underline underling
underpants underpass understanding understudy undertaker undertaking underwear underworld undoing unease
uneasiness unemployment unevenness unfairness unhappiness unicorn uniformity unification union uniqueness unison
unit unity universe university unkindness unrest untidiness upbringing update upgrade upheaval upholstery upkeep
upland uplift uprising uproar upset upshot upstart uptake upturn uranium urchin urge urgency urine urn usage use
usefulness user usher usurper utensil utility utterance vacancy vacation vaccination vaccine vacuum vagabond
vagrant vagueness vale valet valiance validity valley valour value valve vampire van vandal vandalism vane
vanguard vanilla vanity vantage vapour vapor variance variant variation variety varnish vase vassal vastness vat
vault veal vector veer vegetable vegetarian vegetation vehemence vehicle veil vein velocity velour velvet
vendetta vendor veneer veneration vengeance venison venom vent ventilation ventilator venture venue veracity
veranda verb verbiage verdict verge verification vermin vernacular verse version versus vertebra vertex vertigo
verve vessel vest vestibule vestige vestment vestry vet veteran veterinarian veto vexation via viaduct vial
vibration vicar vice vicinity victim victor victory victuals video view viewer viewpoint vigil vigilance
vignette vigour vigor viking villa village villager villain vindication vine vinegar vineyard vintage vinyl
viola violation violence violet violin violinist viper virgin virtue virus visa viscount visibility vision visit
visitor visor vista visual vitality vitamin vivacity vocabulary vocalist vocation vodka vogue voice void volcano
vole volition volley volleyball volt voltage volume volunteer vomit vortex vote voter voucher vow vowel voyage
voyager vulgarity vulture wad wade wader wafer waffle wag wage wager waggon wagon wail waist waistcoat wait
waiter waiting waitress waiver wake walk walker walking wall wallet wallow wallpaper walnut walrus waltz wand
wander wanderer wane want war warble ward warden warder wardrobe ware warehouse warfare warhead wariness warlock
warmth warning warp warrant warranty warren warrior warship wart wartime wash washer washing wasp waste
wastebasket watch watcher watchman water waterfall waterfront watermelon waterproof watershed watt wave
wavelength waver wax way wayside weakness weal wealth weapon wear weariness weasel weather weave weaver web
wedding wedge wedlock wednesday weed week weekday weekend weeknight weep weevil weft weigh weight weir weirdness
welcome weld welfare well welt welter wench wetness whack whale wharf wheat wheel wheelbarrow wheelchair wheeze
whelk whelp whereabouts wherewithal whet whey whiff whim whimper whimsy whine whinny whip whir whirl whirlpool
whirlwind whisk whisker whiskey whisky whisper whist whistle white whiteboard whiteness whitewash whittle whizz
whole wholesale wick wickedness wicker wicket width wield wife wig wiggle wigwam wildcat wilderness wildlife
wile wilfulness willingness willow willpower wilt wily wimple win wince winch wind windfall windmill window
windowsill windpipe windscreen windshield wine wing wink winner winter wipe wiper wire wireless wiring wisdom
wish wisp wisteria wit witch witchcraft withdrawal wither withholding witness wits wizard wizardry wobble woe
wok wolf woman womanhood womb wonder wonderland wont wood woodchuck woodcutter woodland woodpecker woodwork woof
wool wording word work workbook worker workforce working workman workmanship workplace workshop world worm
wormwood worry worse worship worst worsted worth worthiness wound wraith wrangle wrap wrapper wrapping wrath
wreath wreck wreckage wren wrench wrestle wrestler wretch wriggle wring wrinkle wrist wristband writ writer
writhe writing wrong wrongdoing xylophone yacht yak yam yank yap yard yardstick yarn yawn year yearning yeast
yell yelp yeoman yew yield yodel yoga yoghurt yogurt yoke yokel yolk yore youngster youth yowl yule zeal zealot
zebra zenith zephyr zero zest zigzag zinc zing zip zipper zither zodiac zombie zone zoo zoologist zoology zoom
zucchini
`,
    plurals: `
child:children man:men woman:women person:people tooth:teeth foot:feet mouse:mice goose:geese louse:lice ox:oxen
leaf:leaves knife:knives life:lives wife:wives half:halves self:selves shelf:shelves thief:thieves wolf:wolves
loaf:loaves calf:calves elf:elves scarf:scarves hoof:hooves potato:potatoes tomato:tomatoes hero:heroes
echo:echoes cactus:cacti fungus:fungi nucleus:nuclei syllabus:syllabi focus:foci stimulus:stimuli radius:radii
analysis:analyses crisis:crises thesis:theses axis:axes basis:bases diagnosis:diagnoses hypothesis:hypotheses
oasis:oases phenomenon:phenomena criterion:criteria medium:media datum:data curriculum:curricula
bacterium:bacteria appendix:appendices index:indices matrix:matrices vertex:vertices sheep:sheep deer:deer
fish:fish series:series species:species aircraft:aircraft grandchild:grandchildren schoolchild:schoolchildren
policeman:policemen policewoman:policewomen fireman:firemen postman:postmen fisherman:fishermen
sportsman:sportsmen salesman:salesmen workman:workmen gentleman:gentlemen snowman:snowmen
businessman:businessmen
`,
    massNouns: `
water bread music homework advice furniture information luggage baggage money rice milk coffee tea juice sugar
salt flour butter cheese meat beef pork chicken fish soup honey jam oil vinegar pepper food fruit pasta toast
chocolate ice snow rain fog mist sunshine weather air smoke steam dust dirt mud sand gravel grass wood timber
paper cardboard cloth cotton wool silk leather plastic glass metal gold silver iron steel copper coal gas petrol
electricity energy heat light darkness news traffic equipment machinery software knowledge research evidence
progress luck fun happiness sadness anger love patience courage honesty help health education work travel
transport shopping housework laundry rubbish garbage trash clothing jewellery jewelry scenery nature wildlife
mail attention behaviour behavior
`,
    adjectives: `
able abnormal absent absolute absurd abundant academic acceptable accurate aching acid active actual acute
additional adequate adorable adult advanced adventurous afraid aged aggressive agile agreeable alert alike alive
alone amazed amazing ambitious ample amused amusing ancient angry annoyed annoying anxious apparent appealing
appropriate aromatic arrogant artificial artistic ashamed asleep astonished astonishing athletic attentive
attractive audible automatic available average awake aware awesome awful awkward bad bald bare basic beautiful
beloved beneficial best better big bitter bizarre black blank bland bleak blind bloody blue blunt blurry bold
bony boring bored born bossy bound brainy brave brief bright brilliant brisk broad broke broken brown bumpy busy
calm capable careful careless caring casual cautious central certain challenging charming cheap cheerful
chemical chewy chief childish chilly chubby civil classic clean clear clever close closed cloudy clumsy coarse
cold colourful colorful comfortable comic coming common compact complete complex complicated concerned concrete
confident confused confusing conscious considerable consistent constant content contrary convenient conventional
cool cooperative corny correct corrupt costly cosy cozy crafty cramped crazy creamy creative creepy crisp
critical crooked crowded crucial crude cruel crunchy cuddly cultural curious curly current curved cute daily
damaged damp dangerous daring dark dazzling dead deadly deaf dear decent decisive deep defeated defective
defenceless delicate delicious delighted delightful demanding dense dependable dependent deserted detailed
determined devoted different difficult digital dim direct dirty disabled disappointed disappointing disastrous
discreet disgusted disgusting dishonest distant distinct distressed disturbed disturbing dizzy domestic dominant
double doubtful downcast dramatic drastic dreadful dreamy dreary drowsy drunk dry dual due dull dumb dusty
dutiful eager early earnest easy eccentric economic economical edible educated educational effective efficient
elaborate elastic elderly electric electrical electronic elegant elementary eligible embarrassed embarrassing
emotional empty enchanting encouraging endless energetic engaged enjoyable enormous entertaining enthusiastic
entire envious equal equivalent essential eternal ethical evasive even eventual everyday evident evil exact
exaggerated excellent exceptional excess excessive excited exciting exclusive exhausted exhausting existing
exotic expectant expected expensive experienced experimental expert explicit express expressive exquisite
external extra extraordinary extreme fabulous faded faint fair faithful fake false familiar famous fancy
fantastic far fascinated fascinating fashionable fast fat fatal fatty faulty favourable favorable favourite
favorite fearful fearless feeble female fertile festive few fickle fierce filthy final financial fine finished
firm first fiscal fit fixed flaky flat flawless flexible flimsy fluffy fluid foggy fond foolish forceful foreign
forgetful formal former fortunate forward foul fragile fragrant frail frank frantic free freezing frequent fresh
fried friendly frightened frightening frilly frizzy front frosty frozen frugal fruitful frustrated frustrating
full fun functional fundamental funny furious furry fussy future fuzzy gallant gaudy gaunt gay general generous
gentle genuine giant giddy gifted gigantic giving glad glamorous glaring gleaming global gloomy glorious glossy
glowing golden good gorgeous graceful gracious gradual grand grateful grave gray greasy great greedy green
gregarious grey grim grimy gripping grizzled gross grotesque grown grubby grumpy guarded guilty gullible gusty
hairy half handsome handy happy hard hardy harmful harmless harsh hasty hateful haunting healthy hearty heavenly
heavy hectic helpful helpless hidden hideous high hilarious hoarse hollow holy home honest honourable hopeful
hopeless horrible horrid horrific hostile hot huge human humble humid humorous hungry hurried hurt hurtful
hushed husky icy ideal identical idle idiotic ignorant ill illegal illogical imaginary imaginative immediate
immense immoral immune impartial impatient imperfect impersonal implicit impolite important imposing impossible
impractical impressive improper impulsive inaccurate inactive inadequate incapable incidental inclined
incomplete inconsiderate inconsistent inconvenient incorrect incredible indecisive independent indifferent
indirect individual industrial industrious inefficient inevitable inexpensive infamous infantile inferior
infinite inflexible influential informal informative infrequent ingenious inhabited inherent initial injured
inner innocent innovative inquisitive insane insecure insensitive inside insignificant insistent insolent
inspiring instant instinctive institutional instructive insufficient intact intellectual intelligent intense
intensive intent intentional interested interesting interfering internal international intimate intricate
intrigued intriguing introverted invalid invaluable invisible involved inward irate irregular irrelevant
irresponsible irritable irritated irritating isolated itchy jagged jealous jobless joint jolly jovial joyful
joyous jubilant judicious juicy jumbled jumpy junior just keen kind kindly knotty knowing knowledgeable known
lacking laden lame lanky large last lasting late latest latter laughable lavish lawful lazy leading lean learned
least left legal legendary leisurely lengthy lenient lesser lethal level liable liberal licensed lifeless light
likable likely limited limp linear liquid literal literary little live lively livid living loathsome local lofty
logical lone lonely long loose lopsided lost loud lousy lovable lovely loving low lower loyal lucid lucky
ludicrous lukewarm lumpy luminous lush luxurious lying mad magical magnetic magnificent main major male
malicious mammoth manageable mandatory manifest manly manual many marine marked married marvellous marvelous
masculine massive masterful matching material mathematical mature meagre mean meaningful measly mechanical
medical mediocre medium meek mellow melodic melted memorable menacing mental merciful merciless mere merry messy
metallic meticulous middle mighty mild military milky mindful mindless mingled miniature minimal minor minute
miraculous mischievous miserable misguided misleading missing mistaken misty mixed mobile mock moderate modern
modest moist mouldy moldy momentary monetary monstrous monthly moody moral morbid more mortal most motionless
motivated mountainous mournful movable moving muddy muffled muggy multiple mundane municipal murky muscular
musical mute muted mutual muzzy mysterious mystical naive naked nameless narrow nasal nasty national native
natural naughty nauseous naval near nearby neat necessary needless needy negative neglected negligent
neighbouring neighboring nervous neutral new nice nifty nimble nippy noble noisy nominal nonsense normal
northern nosy notable noted noteworthy noticeable notorious novel noxious nuclear nude numb numerous nursing
nutritious nutty obedient obese objective obliged oblivious obnoxious obscene obscure observant obsessed
obsolete obstinate obvious occasional occupational occupied odd odious odorous offended offensive official oily
old ominous onerous ongoing only opaque open operational opinionated opportune opposed opposite oppressive
optimal optimistic optional opulent oral orange orderly ordinary organic original ornate orphaned orthodox
outdated outer outgoing outlandish outrageous outside outstanding oval overall overcast overdue overgrown
overjoyed overlooked overpriced oversized overwhelming owing own packed painful painless painstaking painted
pale paltry panicky panoramic parallel paramount parched parental parliamentary parochial partial particular
partisan passing passionate passive past pasty patchy patent paternal pathetic patient patriotic patronising
payable peaceful peculiar pedantic pending penetrating pensive peppy perceptible perceptive perennial perfect
perfumed perilous periodic peripheral perishable permanent permissible perpetual perplexed perplexing persistent
personal persuasive pertinent perturbed pervasive perverse pessimistic petite petty pharmaceutical phenomenal
philosophical phoney phony physical picky pictorial picturesque piercing pink pious piquant pitiful pitiless
pivotal placid plain plaintive plane plastic plausible playful pleasant pleased pleasing pleasurable plentiful
pliable plucky plump plural plush poetic poignant pointed pointless poisonous polar polished polite political
polluted pompous ponderous poor popular populous porous portable portly positive possessive possible postal
posthumous potent potential powdery powerful powerless practical practised pragmatic praiseworthy precarious
precious precise precocious predictable predominant preferable preferential pregnant prehistoric prejudiced
preliminary premature premier premium preoccupied preparatory prepared preposterous present presentable
preserved presidential pressing prestigious presumable pretentious pretty prevailing prevalent previous
priceless prickly prim primary prime primitive primordial princely principal printed prior prissy pristine
private privileged prize probable problematic procedural prodigious productive profane professional proficient
profitable profound profuse programmed progressive prohibited prolific prolonged prominent promiscuous promising
prompt prone pronounced proper prophetic proportional prosaic prosperous protective protracted proud proven
proverbial provident provincial provisional provocative proximate prudent prudish psychiatric psychic
psychological public puffy pugnacious pulpy punctual pungent punitive puny pure purple purposeful pushy puzzled
puzzling quaint qualified quarrelsome queasy queer querulous questionable quick quiet quirky quizzical quoted
radiant radical ragged raging rainy rambling rampant ramshackle rancid random rank rapid rapt rare rash rasping
rational raucous ravenous raw ready real realistic rear reasonable reassured reassuring rebellious recent
receptive reckless recognisable recognizable recreational rectangular recurrent red redundant refined reflective
refreshed refreshing regal regional regretful regrettable regular reigning related relative relaxed relaxing
relentless relevant reliable relieved religious reluctant remaining remarkable remorseful remote removable
renewable renowned repeated repentant repetitive repulsive reputable reputed required resentful reserved
resident residential resigned resilient resistant resolute resounding resourceful respectable respectful
respective responsible responsive restful restless restored restrained restricted resultant retired
retrospective reusable revealing reverent reversible revolting revolutionary rewarding rhythmic rich ridiculous
right righteous rightful rigid rigorous ripe risky ritual roaring robust rocky roguish romantic roomy rosy
rotten rotund rough round routine rowdy royal rubbery ruddy rude rueful rugged ruined ruling rumbling rundown
running rural rushed rustic ruthless sacred sad safe saintly salient salty same sandy sane sanguine sanitary
sarcastic satirical satisfactory satisfied satisfying saucy savage scalding scaly scandalous scant scarce scared
scarlet scary scathing scattered scenic sceptical scheming scholarly scientific scorching scornful scrappy
scratchy scrawny screeching scruffy scrumptious scrupulous sealed seamless searing seasonal secluded second
secondary secret sectional secular secure sedate sedentary seductive seedy seeming seething seismic select
selective selfish selfless senile senior sensational senseless sensible sensitive sensory sentimental separate
septic sequential serene serial serious serrated servile settled severe shabby shaded shadowy shady shaggy
shaken shaking shaky shallow shameful shameless shapeless shapely sharp shattered shattering sheepish sheer
sheltered shifty shimmering shiny shivering shocked shocking shoddy short showery showy shrewd shrill shrunken
shut shy sick sickening sickly sighted significant silent silken silky silly similar simple simultaneous sincere
sinful single singular sinister sizable sizeable sizzling skeletal skeptical sketchy skilful skillful skilled
skimpy skinny skittish slack slanted slanting slapdash slashed slaughtered sleek sleeping sleepless sleepy
slender slick slight slim slimy slippery slipshod sloppy slothful slovenly slow sluggish slushy sly small smart
smashed smashing smeared smelly smiling smoggy smoked smoky smooth smothered smouldering smudged smug snappy
snarling sneaky snide snobbish snoopy snooty snowy snug soaked soaking soapy sober sociable social socialist
soft soggy solar sole solemn solid solitary solvent sombre somber sonic sophisticated sorry soulful sound
soundless sour southern spacious spare sparing sparkling sparse spartan spasmodic spastic spatial special
specialised specialized specific speckled spectacular spectral speculative speechless speedy spellbinding spent
spherical spicy spiffy spiky spinal spindly spineless spiny spiral spirited spiritual spiteful splendid
splintered split spoiled spoken spongy spontaneous spooky sporadic sporting sporty spotless spotted spotty
sprawling sprightly sprouting spruce spry spurious squalid squashed squeaky squeamish squelchy squiggly stacked
staggering stagnant staid stained stale stalwart stammering stamped standard staple starchy stark starry
startled startling starved starving stately static stationary statistical statuesque staunch steadfast steady
stealthy steamy steel steep stellar stereotypical sterile sterling stern sticky stiff stifling still stilted
stimulating stinging stingy stinking stipulated stirring stitched stocky stodgy stoic stolid stone stony stooped
stormy stout straight straightforward strained straitened stranded strange strangled strategic stray streaked
streamlined strenuous stressed stressful stretched strewn strict strident striking stringent stringy striped
strong structural stubborn stubby stuck studious stuffed stuffy stumbling stunned stunning stunted stupendous
stupid sturdy stuttering stylish suave subconscious subdued subject subjective sublime submerged submissive
subordinate subsequent subservient subsidiary substantial substantive subtle suburban subversive successful
successive succinct succulent sudden suffering sufficient suffocating sugary suggestive suicidal suitable suited
sulky sullen sultry summery sumptuous sunburnt sunken sunlit sunny super superb supercilious superficial
superfluous superior supernatural superstitious supine supple supplementary supportive supposed suppressed
supreme sure surgical surly surpassing surplus surprised surprising surreal surrounding susceptible suspect
suspended suspicious sustainable sustained svelte swaggering swampy swanky swarthy sweaty sweeping sweet
swelling sweltering swift swinish swirling swollen syllabic symbolic symmetrical sympathetic symptomatic
synonymous syntactic synthetic systematic tacit taciturn tacky tactful tactical tactless tainted talented
talkative tall tame tangible tangled tangy tanned tantalising tantalizing tasteful tasteless tasty tattered taut
tawdry tawny taxing teachable tearful tearing teasing technical technological tedious teeming teenage telling
temperate tempestuous temporary tempted tempting tenacious tense tentative tenuous tepid terminal terrible
terrific terrified terrifying territorial terse tertiary testy tetchy textual thankful thankless thatched thawed
theatrical thematic theoretical therapeutic thermal thick thieving thin thirsty thorny thorough thoughtful
thoughtless thrashing threadbare threatening thrifty thrilled thrilling thriving throaty throbbing thundering
thunderous thwarted ticklish tidal tidy tight timeless timely timid tinned tiny tipsy tired tireless tiresome
tiring titanic toasty toiling tolerable tolerant tonal toothless toothsome topical topless topmost torpid
torrential torrid tortured tortuous total tottering touched touching touchy tough touring tousled towering toxic
traceable tractable traditional tragic trailing trained traitorous tranquil transcendent transient transitional
transitory transparent transported trapped trashy traumatic travelled travelling treacherous treasonable
treasured treatable treble trembling tremendous tremulous trenchant trendy trepid triangular tribal tricky
trifling trim trimmed trinity tripartite triple trite triumphal triumphant trivial trodden tropical troubled
troublesome troubling truant truculent true trusted trusting trustworthy trusty truthful trying tubby tubular
tuneful turbulent turgid twinkling twisted twisty twitchy typical tyrannical ugly ulterior ultimate ultra unable
unaccustomed unaffected unaided unanimous unarmed unattached unattractive unauthorised unavailable unavoidable
unaware unbalanced unbearable unbeatable unbelievable unbiased unborn unbroken uncanny uncaring uncertain
unchanged uncivil unclean unclear uncomfortable uncommon unconscious unconvinced uncooked uncouth uncovered
undaunted undecided undeniable underage underdone underfed underground underhand underlying undermined underpaid
underrated undersized understandable undeserved undesirable undeveloped undignified undisputed undivided undone
undoubted undue undulating unearthly uneasy uneconomic uneducated unemployed unending unenviable unequal
unequivocal unerring unethical uneven uneventful unexpected unexplained unfailing unfair unfaithful unfamiliar
unfashionable unfavourable unfeeling unfinished unfit unflagging unfolded unforeseen unforgettable unforgivable
unfortunate unfounded unfriendly unfulfilled unfurnished ungainly ungodly ungrateful unguarded unhappy unharmed
unhealthy unheard unheeded unhelpful unholy unhurt uniform unimaginable unimportant uninhabited uninjured
unintelligible unintentional uninterested uninteresting uninterrupted uninvited unique unit united universal
unjust unkempt unkind unknown unlawful unleaded unlike unlikely unlimited unlit unlocked unlovely unlucky
unmanageable unmanly unmanned unmarked unmarried unmistakable unmitigated unmoved unnamed unnatural unnecessary
unnerving unnoticed unobserved unobtainable unobtrusive unoccupied unofficial unopened unorthodox unpaid
unpalatable unparalleled unpardonable unpleasant unpopular unprecedented unpredictable unprepared unpretentious
unprincipled unproductive unprofessional unprofitable unprovoked unpublished unqualified unquestionable
unreadable unreal unrealistic unreasonable unrelated unrelenting unreliable unremarkable unrepentant unresolved
unresponsive unrestrained unripe unrivalled unruffled unruly unsafe unsaid unsatisfactory unsavoury unscathed
unscrupulous unseemly unseen unselfish unsettled unsettling unshakable unsightly unskilled unsociable
unsolicited unsolved unsophisticated unsound unsparing unspeakable unspoiled unstable unsteady unstinting
unstoppable unsuccessful unsuitable unsung unsure unsurpassed unsuspecting untamed untangled untapped untenable
untested unthinkable untidy untiring untold untouched untoward untrained untried untrue untrustworthy untruthful
unused unusual unutterable unvarnished unveiled unwanted unwarranted unwary unwashed unwavering unwelcome unwell
unwholesome unwieldy unwilling unwise unwitting unworkable unworthy unwritten upbeat upcoming upper uppity
upright uproarious upside upstairs upstanding upstream uptight upturned upward urban urbane urgent usable used
useful useless usual usurious utmost utter vacant vacuous vagrant vague vain valiant valid valuable valued
vanishing vapid variable variant varied various varnished vast vaulted vaunted vegetarian vehement veiled
velvety vengeful venial venomous ventral venturesome veracious verbal verbose verdant verified veritable
vermilion vernal versatile versed vertical vested veteran vexatious vexed viable vibrant vibrating vicarious
vice vicious victorious vigilant vigorous vile villainous vindictive vinegary violent violet viral virgin virile
virtual virtuous virulent visceral viscous visible visionary visiting visual vital vitreous vitriolic vivacious
vivid vocal vocational vociferous voguish voiceless volatile volcanic voluble voluminous voluntary voluptuous
voracious votive vowed vulgar vulnerable wacky waggish wailing waiting waking walled wan wandering waning wanton
warbling warlike warm warning warped warranted wary washable washed wasted wasteful watchful water watery
wavering wavy waxen waxing wayward weak wealthy weaned weary weatherproof wedded wee weekly weeping weighty
weird welcome well western wet whacking wheezy whimsical whining whipped whirling whispering whistling white
whitish whole wholesale wholesome whopping wicked wide widespread widowed wiggly wild wilful willing willowy
wily wimpy wincing windless windswept windy winged winking winning winsome wintry wiry wise wishful wistful
witchy withdrawn withered withering witless witty wizened wobbly woeful wolfish womanly wonderful wondrous
wonted wood wooded wooden woody woolly wordless wordy working workmanlike worldly worn worried worrisome
worrying worse worshipful worst worth worthless worthwhile worthy wounded woven wrapped wrathful wrecked
wretched wriggling wrinkled wrinkly written wrong wrongful wrought wry yawning yearly yearning yellow yellowish
yielding young youthful yummy zany zealous zesty zigzag zippy zonal
`,
    adverbs: `
abroad accidentally actively actually afterwards again ago ahead almost alone aloud already also altogether
always amazingly angrily annually anxiously anyway anywhere apart apparently around aside asleep awake awkwardly
away back backward backwards badly barely beautifully best better beyond bitterly blindly boldly bravely briefly
brightly broadly busily calmly carefully carelessly casually certainly cheerfully clearly cleverly closely
clumsily coldly commonly completely confidently consequently constantly continually continuously correctly
cosily courageously cruelly curiously currently daily dangerously daringly darkly deeply defiantly deliberately
delightfully desperately differently directly distantly doubtfully downstairs downtown dreadfully eagerly early
easily east eastward elegantly elsewhere emotionally endlessly enormously enough entirely equally especially
even evenly eventually ever everywhere evidently exactly exceedingly exclusively extensively extremely
faithfully famously far fast fatally fiercely finally firmly first fondly foolishly forever formally formerly
forth fortunately forward frankly frantically freely frequently fully furiously further furthermore generally
generously gently genuinely gladly gleefully gracefully gradually gratefully greatly greedily happily hard
hardly hastily heartily heavily helpfully helplessly here hereby highly home honestly hopefully hopelessly
hourly however humbly hungrily hurriedly immediately impatiently imperfectly impolitely importantly improperly
incorrectly increasingly incredibly indeed independently indirectly individually indoors inevitably initially
innocently inside instantly instead intensely intentionally internally inward ironically irritably jealously
jointly joyfully joyously jubilantly just justly keenly kindly knowingly lamely largely lately later latterly
lazily least less lightly likewise literally little loftily lonely longingly loosely loudly lovingly loyally
luckily madly magically mainly majestically manually markedly meanwhile mechanically meekly mentally mercifully
merely merrily mildly miserably mockingly moreover mortally mostly much mutually mysteriously naively namely
narrowly naturally naughtily nearby nearly neatly necessarily needlessly negatively nervously never nevertheless
newly next nicely nightly nobly noisily nonetheless normally north northward notably noticeably now nowadays
nowhere obediently obnoxiously obviously occasionally oddly offensively officially offshore often ominously once
onward openly optimistically orally ordinarily originally otherwise outdoors outright outside outward overboard
overhead overnight overseas overtly painfully partially particularly partly passionately passively patiently
peacefully peculiarly perfectly perhaps periodically permanently personally persistently physically pitifully
plainly playfully pleasantly poetically pointedly politely poorly positively possibly potentially powerfully
practically precisely predictably preferably presently presumably previously primarily principally privately
probably professionally profoundly progressively promptly properly proudly publicly punctually purely purposely
quaintly quarterly queerly questionably quickly quietly quite quizzically radically rapidly rarely rashly rather
readily really reasonably reassuringly recently recklessly recognisably regretfully regularly reluctantly
remarkably repeatedly reportedly reproachfully reputedly resentfully resolutely respectfully respectively
restfully restlessly righteously rightfully rightly rigidly roughly routinely rudely ruefully sadly safely
sagely sarcastically satisfactorily savagely scarcely scornfully searchingly secretly securely seemingly seldom
selfishly sensibly sensitively separately serenely seriously severely shakily shamefully sharply sheepishly
shortly shrewdly shrilly shyly sideways silently similarly simply simultaneously sincerely singly skilfully
slightly slowly slyly smartly smoothly smugly sneakily softly solely solemnly solidly somehow sometimes somewhat
somewhere soon sorely sorrowfully south southward sparingly specially specifically speedily spontaneously
sporadically squarely stably staunchly steadfastly steadily stealthily sternly stiffly still stoutly straight
strangely strenuously strictly strikingly strongly stubbornly studiously stupidly subsequently substantially
subtly successfully successively suddenly sufficiently suitably sulkily sullenly superbly superficially
supposedly supremely surely surprisingly suspiciously sweetly swiftly sympathetically systematically tacitly
tactfully tamely tastefully tearfully technically tediously temporarily tenderly tensely tentatively terribly
thankfully then thence there thereafter thereby therefore thickly thinly thoroughly thoughtfully thoughtlessly
threateningly thriftily thus tidily tightly timidly tirelessly today together tomorrow tonight too totally
touchingly toughly tragically tremendously triumphantly truly trustingly truthfully twice typically ultimately
unabashedly unanimously unbearably unconsciously understandably uneasily unevenly unexpectedly unfairly
unfortunately unhappily uniformly uniquely universally unjustly unkindly unknowingly unnecessarily unofficially
unreasonably unusually unwillingly upstairs upward upwards urgently usefully uselessly usually utterly vaguely
vainly valiantly variously vastly vehemently verbally very vibrantly viciously vigilantly vigorously vilely
violently virtually visibly visually vividly vocally voluntarily vulnerably warily warmly watchfully weakly
wearily weekly weirdly well west westward wholly wickedly widely wildly wilfully willingly wisely wistfully
wonderfully woefully wordlessly worriedly wrongly wryly yearly yearningly yesterday yet youthfully zealously
zestfully afterward anymore
`,
    degree: `
very quite too so really rather extremely fairly pretty incredibly slightly almost nearly completely totally
absolutely utterly highly terribly awfully somewhat barely hardly especially particularly exceptionally
remarkably surprisingly unusually enormously deeply entirely perfectly partly fully mostly amazingly reasonably
moderately relatively increasingly just even far much more most less least enough
`,
    timeNouns: `
week month year morning night evening afternoon day weekend summer winter spring autumn fall monday tuesday
wednesday thursday friday saturday sunday time moment minute hour decade century season term semester fortnight
holiday
`,
    intransitive: `
sleep arrive laugh fall cry smile die go come rise sit stand lie appear disappear happen occur exist wait run
walk swim fly jump dance sing sneeze cough yawn snore nap rest sigh frown grin giggle shout scream whisper speak
talk work play travel depart return leave retire graduate succeed fail agree disagree complain apologise
apologize argue bark meow roar howl chirp growl purr quack squeak rain snow shine sparkle glow glitter shimmer
fade melt freeze boil evaporate grow bloom blossom wilt float sink drift slide slip skid stumble trip crawl
creep march race wander rush hurry kneel bow shiver tremble sweat blush faint collapse recover breathe swallow
blink wink wake awake dream behave misbehave vanish emerge erupt explode function live reside remain stay belong
matter last lapse linger pause stop start begin end finish continue proceed arise flow drip leak pour bleed ache
hurt itch improve worsen increase decrease decline vary differ fluctuate shrink swell stretch bend sway swing
rotate spin revolve vibrate rattle clatter rumble thunder boom crash bang tick chime ring buzz hum
`,
    ditransitive: `
give send hand lend show offer tell teach bring buy pass sell owe promise award grant mail post feed serve throw
toss read write sing cook bake make build find get pay charge cost save spare deny refuse wish leave fetch pour
order book reserve prepare knit sew draw paint ask text email phone allow assign
`,
    clause: `
say think know believe hope notice realise realize feel admit explain mention promise suggest agree decide
discover dream expect fear forget guess hear imagine learn pretend prove remember reply report see show suppose
tell understand worry announce answer argue assume boast claim complain conclude confess confirm declare deny
doubt ensure estimate find indicate insist mean observe predict propose reckon recognise recognize recommend
regret repeat reveal shout state swear warn whisper wish write add acknowledge accept bet deduce demand
demonstrate emphasise emphasize hint imply inform note persuade convince remark reassure remind request sense
suspect check guarantee determine establish maintain object pray read scream sigh mutter murmur yell hold
`,
    question: `
wonder ask know forget remember decide discover explain find guess learn see tell understand check inquire
enquire question doubt consider debate determine establish investigate discuss notice realise realize hear show
reveal predict imagine care mind matter mention say ponder
`,
    infinitive: `
want try decide hope plan agree refuse need learn forget remember promise offer choose manage fail start begin
like love hate prefer seem wish intend expect aim appear arrange attempt bother care claim continue dare demand
deserve desire determine help hesitate long mean neglect pretend proceed propose resolve strive struggle swear
tend threaten volunteer wait yearn afford ask cease come consent endeavour endeavor get hurry rush prepare seek
`,
    objectInfinitive: `
ask tell want expect allow encourage invite advise remind teach help force persuade warn order beg need cause
challenge command compel convince direct enable entitle forbid get instruct lead like love prefer motivate
oblige permit pressure recommend require request send tempt trust urge wish authorise authorize inspire pay
choose hire train call
`,
    linking: `
seem become look feel sound stay remain get grow turn appear taste smell keep go come prove fall run be stand
lie
`,
    // put, motion, selectsPP and giveTo are exactly the lists in eval/GUIDE.md rule 8, so the guesser and the
    // gold trees agree on which PPs are complements
    put: `
put place set hang lay
`,
    motion: `
go come walk run drive fly move travel return hurry climb jump fall swim ride sail follow
`,
    selectsPP: `
depend:on rely:on belong:to listen:to look:at,for,after talk:to,with,about speak:to,with,about think:about,of
wait:for ask:for care:about,for agree:with apply:for laugh:at consist:of worry:about deal:with believe:in refer:to
point:at search:for pay:for hope:for dream:of,about
`,
    particles: `
knock:over,down,off pick:up give:up,back,away,out,in turn:on,off,up,down,over,in,out,back,around put:on,off,away,down,up,out
take:off,out,away,back,over,up,down set:up,off,out look:up,after,out switch:on,off throw:away,out wake:up
sit:down stand:up get:up,back,out,off bring:up,back,in,out break:down,up,in,out call:off,back,up carry:on,out
check:in,out clean:up,out come:back,in,out,up,off cut:off,down,out,up drop:off,in,out eat:up,out fill:in,out,up
find:out hand:in,out,over,back hang:up,on,out hold:on,up,back keep:up,on,away,out leave:out,behind
let:in,out,down lie:down make:up,out pass:out,away,on pay:back,off point:out pull:down,off,out,up,over
run:away,out,over,off send:off,out,back shut:down,up,off slow:down speed:up sort:out show:off,up tidy:up
try:on,out use:up work:out write:down,up log:in,on,off,out fall:down,off,out go:on,out,away,back,off,up,down
grow:up lock:up,in,out plug:in mix:up print:out read:out,through ring:up,back rub:out save:up sell:out
close:down open:up back:up blow:up,out
`,
    giveTo: `
give send hand lend show sell offer explain mention read write
`,
  };
})(typeof window !== 'undefined' ? (window.GT = window.GT || {}) : (globalThis.GT = globalThis.GT || {}));
