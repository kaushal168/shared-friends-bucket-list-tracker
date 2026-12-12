import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { AppDatabase } from "./index";
import { appMeta, curiosities } from "./schema";
import type { CuriosityTopic } from "@/lib/types";

interface SeedCuriosity {
  topic: CuriosityTopic;
  title: string;
  body: string;
  sourceUrl?: string;
  imageUrl?: string;
}

const DEPRECATED_V1_TITLES = [
  "Why Slow Reading Rebuilds Deep Attention That Feeds Quietly Erode",
  "Why Cozy Bookstores and Cafes Feel Essential: The 'Third Place'",
  "Blue Whales Slow Their Heartbeats Down to Two Beats a Minute Underwater",
  "Leicester City's 5000-to-1 Miracle Started With a Pizza Promise",
  "The 1914 Christmas Truce: Enemy Soldiers Played Football in No-Man's-Land",
  "Eliud Kipchoge's Sub-Two-Hour Marathon Looked Like Quiet Clockwork",
  "Didier Drogba Dropped to His Knees in a Locker Room and Helped Pause a Civil War",
  "Sócrates: The Brazilian Football Captain Who Was Also a Practicing Doctor and Led a Democracy",
  "Sócrates: The Brazilian Captain Who Practiced Medicine and Led a Club Democracy",
];

export const STARTER_CURIOSITIES: readonly SeedCuriosity[] = [
  // 🤖 AI & Tech (9)
  {
    topic: "ai_tech",
    title: "Modern AI Doesn't Lookup Answers, It Improvises Like a Jazz Musician",
    body: "Instead of searching a giant filing cabinet, an AI model reads your sentence and predicts the most likely next chunk of a word, one piece at a time. When you train a neural network on billions of pages, that simple guessing game forces it to learn grammar, reasoning, coding, and tone along the way. That is also why it can sound wildly confident when guessing wrong: it is optimizing for what sounds true, not checking a database.",
  },
  {
    topic: "ai_tech",
    title: "Apollo 11's Flight Software Was Literally Hand-Woven by Seamstresses",
    body: "Back in the 1960s, NASA could not trust fragile chips in deep space, so engineers invented 'rope memory' where copper wires were threaded through tiny magnetic cores. A wire passing through a core meant a 1, and passing around it meant a 0. Textile workers in Massachusetts physically wove the Moon landing code by hand, earning it the affectionate nickname 'LOL memory' (Little Old Lady memory).",
  },
  {
    topic: "ai_tech",
    title: "Your Phone's GPS Needs Einstein's Relativity So You Don't Miss Turns",
    body: "GPS satellites sit high above Earth where gravity is weaker, and they race around the planet at 14,000 km/h. Because time ticks slightly slower with speed and slightly faster in weaker gravity, satellite clocks drift ahead of clocks on your phone by about 38 microseconds every single day. Without Einstein's equations built right into GPS software, navigation errors would pile up by roughly 10 kilometers per day.",
  },
  {
    topic: "ai_tech",
    title: "AlphaFold Solved a 50-Year Biology Puzzle That Used to Take PhDs Years",
    body: "Proteins are tiny molecular machines whose jobs depend entirely on how their 2D ribbon of amino acids folds into a 3D origami shape. Figuring out just one protein's shape in a wet lab could take years of X-ray crystallography. In 2020, DeepMind's AlphaFold learned the physics-like patterns of folding and mapped almost every known protein on Earth (over 200 million of them), giving medicine researchers an open atlas.",
  },
  {
    topic: "ai_tech",
    title: "Every CAPTCHA You Clicked Quietly Trained Self-Driving Cars",
    body: "When you clicked every square containing a traffic light, bus, or crosswalk to prove you were human, you were also acting as a micro-teacher for computer vision systems. Earlier reCAPTCHA prompts even digitized millions of smudged scanned books and street numbers from Google Street View. That collective human habit helped build the labeled datasets machines needed to recognize street signs in rain and glare.",
  },
  {
    topic: "ai_tech",
    title: "How Beach Sand Turns Into Microchips Using Mirrors Smoother Than Earth",
    body: "Computer chips start as ultra-pure silicon melted from quartz sand, sliced into shiny wafers thinner than a credit card. Inside modern lithography machines, lasers fire at microscopic tin droplets 50,000 times a second to create extreme ultraviolet light that prints circuits smaller than a virus. The mirrors steering that light are so flat that if one were blown up to the size of Germany, the tallest bump would be under a millimeter high.",
  },
  {
    topic: "ai_tech",
    title: "The Unsung Navy Admiral Who Taught Computers to Understand English Words",
    body: "In the early 1950s, programmers had to write software in raw numeric machine codes because peers insisted computers could only do arithmetic, not understand words. Rear Admiral Grace Hopper built the first compiler anyway, translating human-readable instructions into machine math. She also popularized 'debugging' after her team taped an actual dead moth out of a Harvard relay computer.",
  },
  {
    topic: "ai_tech",
    title: "Why the Y2K Bug Never Broke the World: An Invisible Army Fixed It First",
    body: "Early computers saved precious memory by storing years as two digits, meaning '00' could make banks, power grids, and flight systems think it was 1900 instead of 2000. When January 1 arrived with almost no chaos, people joked it had all been hype. In reality, hundreds of thousands of engineers spent years rewriting billions of lines of code beforehand so nothing noticeable would happen.",
  },
  {
    topic: "ai_tech",
    title: "Deep Sea Cables Still Carry Over 98% of the Global Internet",
    body: "When you load a site or hop on a video call, your data is rarely bouncing off satellites in space. Almost all international internet traffic shoots as pulses of laser light through hair-thin glass fibers wrapped inside garden-hose-sized cables resting on the ocean floor. Specialized ships constantly patrol the oceans to haul damaged cables up from miles underwater and splice them back together.",
  },

  // 🩺 Healthcare & Body (9)
  {
    topic: "healthcare",
    title: "Your Brain Literally Washes Itself While You Sleep",
    body: "During awake hours, busy neurons produce metabolic waste that floats around brain tissue like clutter after a long workday. When you enter deep sleep, brain cells shrink slightly and cerebrospinal fluid surges through widening channels like gentle waves, rinsing away waste proteins linked to neurodegeneration. Pulling an all-nighter does not just make you tired; your brain skips its overnight cleaning shift.",
  },
  {
    topic: "healthcare",
    title: "CRISPR Was Discovered by Studying How Bacteria Remember Past Viruses",
    body: "Before scientists turned CRISPR into a gene-editing tool, it was a quirky microbial immune trick spotted in yogurt starter bacteria. Whenever a bacterium survives a viral attack, it snips a mugshot of that virus's DNA and stores it inside its own genome in tidy spaced repeats. Next time that virus shows up, the bacterium loads the mugshot into a protein scissor and slices the invader immediately.",
  },
  {
    topic: "healthcare",
    title: "Placebos Still Work Even When Patients Are Told They Are Sugar Pills",
    body: "Doctors used to think placebos only worked through trickery, until clinical trials tested 'open-label placebos' where patients were explicitly told the bottle held zero active medicine. Surprisingly, many patients with chronic pain, IBS, and migraines still experienced real symptom relief. Just the ritual of care, attention, and a comforting routine tells the nervous system to release its own natural painkillers.",
  },
  {
    topic: "healthcare",
    title: "Your Gut-Brain Cable Carries Four Times More Traffic Up Than Down",
    body: "We talk about butterflies in our stomach as if the brain sends mood signals down to our belly. In reality, roughly 80% of the fibers in the vagus nerve carry sensory updates from your gut up to your brain, not the other way around. Your microbiome helps produce neurotransmitters like serotonin locally, quietly nudging mood, inflammation, and stress resilience every day.",
  },
  {
    topic: "healthcare",
    title: "A Tiny Mirror Box Helped Amputees Unclench Phantom Hands",
    body: "Many people who lose an arm feel vivid 'phantom pain', as if an invisible fist is clenched so tightly that nails dig into a missing palm. Neuroscientist V.S. Ramachandran placed a vertical mirror down the center of a cardboard box so the patient saw their remaining hand reflected where the missing one belonged. Moving both hands while watching the reflection tricked the brain's pain loop into releasing the grip.",
  },
  {
    topic: "healthcare",
    title: "Why Humming Multiplies Sinus Nitric Oxide Fifteenfold",
    body: "Your paranasal sinuses produce nitric oxide, a natural gas that widens blood vessels and helps keep nasal passages clear of microbes. Swedish researchers discovered that simply humming on an exhale creates oscillating airflow that boosts nitric oxide release from sinuses by about 15 times compared to quiet breathing. It is one reason slow vocalizing or humming often feels oddly soothing after congestion or stress.",
  },
  {
    topic: "healthcare",
    title: "Your Stomach Replaces Its Lining Every Few Days So It Doesn't Digest You",
    body: "Stomach acid is strong enough to dissolve metal razor blades over time and easily breaks down tough food proteins. To survive its own chemistry, the stomach coats itself in protective alkaline mucus and constantly regenerates its surface epithelial cells every three to five days. You are quietly walking around with a brand-new stomach surface almost every week.",
  },
  {
    topic: "healthcare",
    title: "mRNA Vaccines Act Like a Temporary Training Postcard, Not a Permanent Edit",
    body: "Traditional vaccines inject weakened microbes or purified proteins to teach your immune system what to watch for. mRNA vaccines instead deliver a fragile recipe card written in genetic ink that your cells read for a day or two to build one harmless surface spike protein. Once your immune guards memorize the practice target, enzymes shred the temporary recipe completely.",
  },
  {
    topic: "healthcare",
    title: "The Human Nose Quietly Beats the Myths: You Can Detect Over a Trillion Scents",
    body: "For decades textbooks repeated an unproven guess from the 1920s claiming humans could only tell about 10,000 smells apart. When Rockefeller University researchers actually tested blends of scent molecules on volunteers, they found human smell discrimination easily reaches at least a trillion distinct combinations. Scent memory also wires straight into emotion and memory centers without passing the brain's usual relay station.",
  },

  // ∞ Math & Deep Ideas (9)
  {
    topic: "math_ideas",
    title: "The Riemann Hypothesis: A $1 Million Mystery Hidden in the Chaos of Prime Numbers",
    body: "Prime numbers (2, 3, 5, 7, 11...) look wildly random when you count upward, yet Bernhard Riemann noticed in 1859 that their hidden rhythm mirrors a strange landscape called the zeta function. Every 'zero' on a single vertical line in his complex map acts like a musical note; together they orchestrate exactly how primes appear. Proving all nontrivial zeros lie on that one line would unlock deepest number theory and win a $1 million Millennium Prize.",
    sourceUrl: "https://en.wikipedia.org/wiki/Riemann_hypothesis",
  },
  {
    topic: "math_ideas",
    title: "Only 23 People in a Room Gives You a 50-50 Chance of a Shared Birthday",
    body: "Most people think you would need around 180 folks in a room before two share a birthday because there are 365 days in a year. The trick is you are not comparing everyone to YOUR birthday; you are comparing every possible pair of people to each other. With 23 people, there are already 253 pairs, pushing the odds of at least one match past 50.7% (and at 75 people, it is 99.9%).",
  },
  {
    topic: "math_ideas",
    title: "Benford's Law Catches Financial Fraud Because Real Numbers Start With '1'",
    body: "In real-world datasets (city populations, river lengths, tax returns, street addresses), leading digits are not split evenly at 11% each. Nearly 30% of natural numbers begin with 1, about 18% start with 2, and less than 5% start with 9 because things grow multiplicatively. Forensic accountants regularly scan spreadsheets against Benford's Law because humans making up fake numbers spread digits too evenly and get caught.",
  },
  {
    topic: "math_ideas",
    title: "Hilbert's Hotel: Why Even a Completely Full Infinite Hotel Still Has Room",
    body: "Imagine a hotel with infinitely many rooms, and every single room has a guest inside. If one new traveler walks up at midnight, the receptionist simply asks every guest to move from Room N to Room N+1, freeing Room 1 cleanly. Even if an infinitely long bus of new guests arrives, moving everyone from Room N to Room 2N opens every odd-numbered room at once.",
  },
  {
    topic: "math_ideas",
    title: "A Walk Across Seven Bridges Invented GPS Routing and Social Networks",
    body: "In 1736, citizens of Königsberg wondered if you could stroll across all seven of their city's bridges without crossing any bridge twice. Leonhard Euler realized the map's distances did not matter at all, only how land masses connected as dots and lines. By stripping away geometry into pure connections, he invented graph theory, the mathematical backbone behind Google Maps, flight networks, and friend graphs.",
  },
  {
    topic: "math_ideas",
    title: "Gödel Proved Some Mathematical Truths Can Never Be Proven Inside Their Own Rules",
    body: "In the early 1900s, mathematicians dreamed of writing one complete rulebook able to prove every true mathematical statement automatically. Then 25-year-old Kurt Gödel built a clever mathematical version of 'This statement cannot be proven' inside arithmetic itself. It shattered the dream forever: any consistent system rich enough for basic arithmetic will always contain true facts beyond its own proofs.",
  },
  {
    topic: "math_ideas",
    title: "Gabriel's Horn Holds Finite Paint Inside, Yet Takes Infinite Paint to Coat Outside",
    body: "If you spin the curve 1/x around an axis stretching out to infinity, you get an infinitely long trumpet shape called Gabriel's Horn. Using calculus, its interior volume shrinks fast enough to equal a finite amount (pi cubic units, easily filled by a single bucket of paint). Yet its outer surface area grows slowly enough to add up to infinity, creating an unforgettable paradox of how infinity behaves.",
  },
  {
    topic: "math_ideas",
    title: "The Monty Hall Trick: Why Switching Doors Doubles Your Odds of Winning",
    body: "Pick one of three doors hiding a car behind one and goats behind two. The host, who knows where the car is, opens another door showing a goat and asks if you want to switch. Almost everyone's gut screams it's 50-50, yet switching wins 2 out of 3 times: your first pick had a 2/3 chance of being wrong, and the host's deliberate reveal concentrates that entire 2/3 probability onto the remaining unopened door.",
  },
  {
    topic: "math_ideas",
    title: "Why 0.999 Repeating Forever Is Literally Equal to 1 (Not Almost 1)",
    body: "Our intuition treats 0.999... as a moving number chasing 1 without ever touching it, yet it is actually a finished static value with zero gap between them. One clean proof: 1/3 equals 0.333..., and multiplying both sides by 3 gives 1 = 0.999.... Even simpler, if two real numbers are truly different, there must exist a number halfway between them, and nothing fits between 0.999... and 1.",
  },
  {
    topic: "math_ideas",
    title: "Srinivasa Ramanujan's Last Notebook Equations Now Describe Black Holes",
    body: "In 1920, months before dying at age 32 in Kumbakonam, Srinivasa Ramanujan scribbled mysterious functions called 'mock theta functions' in a final letter without explaining where they came from. Mathematicians spent over eighty years figuring out how they fit together. Then string theorists discovered Ramanujan's formulas match the exact quantum mathematics needed to count the hidden states inside black holes.",
    sourceUrl: "https://en.wikipedia.org/wiki/Mock_modular_form",
  },
  {
    topic: "math_ideas",
    title: "Kerala Mathematicians Discovered Infinite Calculus Series 250 Years Before Newton",
    body: "In the 14th century, astronomer Madhava of Sangamagrama along Kerala's coast derived the exact infinite power series for pi, sine, and cosine, writing proofs down in rhythmic Sanskrit verse. European textbooks long credited Leibniz and Newton two and a half centuries later for those same expansions. Today historians recognize the Madhava-Gregory-Leibniz series started beside Kerala backwaters.",
    sourceUrl: "https://en.wikipedia.org/wiki/Madhava_of_Sangamagrama",
  },

  // 🗺️ Dream Places (9 with verified Wikipedia photos)
  {
    topic: "dream_places",
    title: "Socotra Island: A Real Place With Umbrella-Shaped Trees That Look From Another Planet",
    body: "Sitting off the coast of Yemen in the Arabian Sea, Socotra was isolated long enough that over a third of its plant life grows nowhere else on Earth. Its most iconic resident, the Dragon's Blood Tree, forms surreal wide mushroom canopies over misty limestone plateaus and oozes deep crimson sap. Walking across Socotra's white sand dunes and turquoise lagoons genuinely feels like landing on a gentle sci-fi planet.",
    sourceUrl: "https://en.wikipedia.org/wiki/Socotra",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/Dragonblood_tree_in_Socotra_2.jpg/330px-Dragonblood_tree_in_Socotra_2.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "The Faroe Islands Built the World's Only Undersea Roundabout",
    body: "Between Iceland and Norway, 18 dramatic volcanic islands rise out of North Atlantic mist, dotted with waterfalls plunging straight into the sea and sheep grazing on turf-roofed wooden homes. To connect islands cleanly, engineers carved an 11-kilometer tunnel beneath the ocean floor featuring a glowing blue-green undersea roundabout lit by an artist's sculptures. No point anywhere in the Faroes is more than 5 kilometers from the ocean.",
    sourceUrl: "https://en.wikipedia.org/wiki/Eysturoyartunnilin",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Eysturoyartunnilin.jpg/330px-Eysturoyartunnilin.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Giethoorn: A Fairytale Dutch Village With Canals Instead of Roads",
    body: "In the old center of Giethoorn in the Netherlands, cars are left outside town because there are no roads inside, only glassy canals crossed by more than 170 tiny wooden footbridges. Mail arrives by quiet electric boat, thatched farmhouses sit on peat islands framed by hydrangeas, and winter turns the waterways into skating lanes. Locals still joke the loudest noise around is a duck landing on water.",
    sourceUrl: "https://en.wikipedia.org/wiki/Giethoorn",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Giethoorn_Netherlands_flckr05.jpg/330px-Giethoorn_Netherlands_flckr05.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Chefchaouen: Why an Entire Moroccan Mountain Town Is Painted Shades of Blue",
    body: "Tucked high into Morocco's Rif Mountains, Chefchaouen's twisting medina staircases, arched doorways, and flower-pot walls glow in soothing cobalt, sky blue, and powder periwinkle. Historians trace the blue tradition back centuries to Jewish refugees who associated blue dye with sky and peace, plus practical perks: it keeps alleyways cooler in summer and repels mosquitoes. Early morning walks through its quiet stairways feel like stepping inside a watercolor.",
    sourceUrl: "https://en.wikipedia.org/wiki/Chefchaouen",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Chefchaouen-the-blue-city-of-morocco-with-palm-trees-and-the-mountain-view-in-the-backrgound.jpg/330px-Chefchaouen-the-blue-city-of-morocco-with-palm-trees-and-the-mountain-view-in-the-backrgound.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Salar de Uyuni Turns Into the Largest Mirror on Earth After Rain",
    body: "High in the Bolivian Andes lies a bright white salt flat stretching over 10,000 square kilometers, left behind when prehistoric lakes dried up. During the rainy season, a thin sheet of still water coats the ultra-flat crust and reflects clouds so cleanly that the horizon completely vanishes. Standing there feels like walking slowly through the middle of the sky.",
    sourceUrl: "https://en.wikipedia.org/wiki/Salar_de_Uyuni",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Salar_Uyuni_au01.jpg/330px-Salar_Uyuni_au01.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Yakushima: Japan's Mossy Cedar Forest That Inspired Studio Ghibli",
    body: "Off southern Japan sits Yakushima, a misty subtropical island where heavy rainfall nurtures emerald moss carpets and ancient cedar trees over 1,000 years old (the famous Jōmon Sugi may exceed 2,000). Artist Hayao Miyazaki spent days sketching deep inside its Shiratani Unsuikyo ravine before creating the lush spirit forest of Princess Mononoke. Rain here makes the woods feel even more alive.",
    sourceUrl: "https://en.wikipedia.org/wiki/Yakushima",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Yakushima.jpg/330px-Yakushima.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Colmar: Pastel Half-Timbered Canals Right Between France and Germany",
    body: "In France's Alsace region, the old town of Colmar looks like someone illustrated a cozy European storybook and forgot to take the set down. Painted timber houses lean softly over flower-lined canals in 'Little Venice', bakeries scent cobblestone lanes with warm brioche, and every corner shifts subtly between French warmth and German craftsmanship. Even at sunset in winter or spring, it stays remarkably calm.",
    sourceUrl: "https://en.wikipedia.org/wiki/Colmar",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/View_of_%C3%89glise_Saint-Martin_%2843833049001%29.jpg/330px-View_of_%C3%89glise_Saint-Martin_%2843833049001%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Svalbard: The Arctic Archipelago With Polar Bears, No Cats, and Earth's Seed Vault",
    body: "Halfway between mainland Norway and the North Pole sits Svalbard, where the sun never rises for four winter months and never sets for four summer months. Inside a permafrost mountain sits the Global Seed Vault, safeguarding over a million backup crop samples for humanity. Locals leave doors unlocked in case someone needs quick shelter from polar bears, and cozy cafes stay brightly candlelit all winter.",
    sourceUrl: "https://en.wikipedia.org/wiki/Svalbard",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Longyearbyen-spisshus-2022.jpg/330px-Longyearbyen-spisshus-2022.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Lofoten Islands: Arctic Beaches Surrounded by Dramatic Peaks and Aurora Skies",
    body: "Above the Arctic Circle in northern Norway, sharp granite peaks shoot straight out of turquoise bays lined with white sand and bright red fishermen cabins built on stilts. In summer, surfers catch waves under midnight sun; in winter, the northern lights ribbon directly over tiny quiet harbors like Reine. Few places pair dramatic mountains with such peaceful coastal stillness.",
    sourceUrl: "https://en.wikipedia.org/wiki/Lofoten",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Moskenes_Reinebringen_lub_2025-07-21_img09_Aussicht.jpg/330px-Moskenes_Reinebringen_lub_2025-07-21_img09_Aussicht.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Meghalaya's Living Root Bridges: Forest Crossings Grown Over Decades, Not Built",
    body: "Deep in the misty hills around Nongriat in Meghalaya, villagers never nailed planks over violent monsoon rivers because wooden bridges rot fast in heavy rain. Instead, Khasi and Jaintia elders patiently guide aerial roots of rubber fig trees across hollowed betel nut trunks for 15 to 30 years. Unlike concrete, these bridges actually grow stronger as decades pass, holding whole groups safely for centuries.",
    sourceUrl: "https://en.wikipedia.org/wiki/Living_root_bridges",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Living_root_bridges%2C_Nongriat_village%2C_Meghalaya2.jpg/330px-Living_root_bridges%2C_Nongriat_village%2C_Meghalaya2.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Spiti Valley & Key Monastery: A 1,000-Year Himalayan Sanctuary Above the Clouds",
    body: "Sitting at 4,166 meters in Himachal Pradesh's cold desert mountains, Key Monastery stacks whitewashed prayer rooms down a sharp rocky ridge above the winding Spiti river. Nearby mountain villages like Langza sit on ancient ocean fossils, and tiny Hikkim runs the world's highest post office where travelers still mail postcards home by foot. Clear winter nights turn the whole valley into an untouched stargazing dome.",
    sourceUrl: "https://en.wikipedia.org/wiki/Key_Monastery",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/1000_Year_loop.jpg/330px-1000_Year_loop.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Hampi: Balancing Martian Boulders and Temple Pillars Tuned Like Musical Notes",
    body: "Scattered across Karnataka's surreal granite hills sit the 14th-century stone ruins of the Vijayanagara Empire, once one of the richest cities on Earth. Inside Vittala Temple, craftsmen carved slender granite pillars so precisely that gently tapping different columns rings distinct classical Indian musical notes. Sunset over Tungabhadra river boulders feels completely suspended outside normal time.",
    sourceUrl: "https://en.wikipedia.org/wiki/Hampi",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Wide_angle_of_Galigopuram_of_Virupaksha_Temple%2C_Hampi_%2804%29_%28cropped%29.jpg/330px-Wide_angle_of_Galigopuram_of_Virupaksha_Temple%2C_Hampi_%2804%29_%28cropped%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },
  {
    topic: "dream_places",
    title: "Valley of Flowers: A Hidden Himalayan Meadow Buried in Snow Half the Year",
    body: "Tucked high in Uttarakhand at 3,600 meters, this narrow alpine valley sleeps under thick white snow for six months every year without a trace of green. Once monsoon snowmelt wakes the soil between July and September, hundreds of wild orchid, poppy, and rare Brahma Kamal species bloom across terraced cliffs overnight. You can only reach it on foot past cascading glacier waterfalls.",
    sourceUrl: "https://en.wikipedia.org/wiki/Valley_of_Flowers_National_Park",
    imageUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Valley_of_flowers_national_park%2C_Uttarakhand%2C_India_03_%28edit%29.jpg/330px-Valley_of_flowers_national_park%2C_Uttarakhand%2C_India_03_%28edit%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail",
  },

  // 🥐 Food & Word Origins (10 — etymology & culinary history)
  {
    topic: "origins",
    title: "The Word 'Salary' Exists Because Roman Soldiers Were Paid Around Salt",
    body: "Two thousand years ago, salt was essential for preserving meat, tanning leather, and flavoring rations across huge distances, making it precious military currency. The Latin word 'salarium' referred to the allowance Roman soldiers received specifically to buy salt (and eventually morphed into regular pay). That same root still gives us 'salad' (salted greens) and 'salami'.",
    sourceUrl: "https://en.wikipedia.org/wiki/Salary",
  },
  {
    topic: "origins",
    title: "'Quarantine' Literally Means Forty Days of Waiting Outside Venice",
    body: "During 14th-century plague outbreaks, the port city of Venice needed to keep ships trading without letting outbreaks flood ashore. Officials first ordered arriving vessels to anchor offshore for thirty days ('trentina'), then stretched the wait to forty days, called 'quaranta giorni' in Venetian Italian. Centuries later, that Venetian maritime number became our universal word for isolation.",
    sourceUrl: "https://en.wikipedia.org/wiki/Quarantine",
  },
  {
    topic: "origins",
    title: "Chocolate Chip Cookies Weren't an Accident: Nestlé Bought the Recipe for $1",
    body: "Everyone repeats the myth that Ruth Wakefield ran out of baker's chocolate and tossed broken chunks in by mistake, hoping they would melt. In truth, Wakefield ran the famous Toll House Inn in 1938 and intentionally chopped a Nestlé chocolate bar to invent a crisp cookie to serve alongside ice cream. Nestlé saw sales explode and signed a deal for the recipe: one dollar in cash plus a lifetime supply of chocolate.",
    sourceUrl: "https://en.wikipedia.org/wiki/Chocolate_chip_cookie",
  },
  {
    topic: "origins",
    title: "Croissants Aren't Originally French: They Started as an Austrian Pastry",
    body: "The buttery crescent feels unmistakably Parisian, yet French bakers adapted it from the Austrian 'kipferl', a crescent bread roll eaten in Vienna for centuries. In 1839, an Austrian artillery officer named August Zang opened a Viennese bakery in Paris that became an instant sensation among locals. Early in the 1900s, French bakers swapped brioche dough for laminated puff pastry and made it their own.",
    sourceUrl: "https://en.wikipedia.org/wiki/Croissant",
  },
  {
    topic: "origins",
    title: "Caesar Salad Was Invented in Mexico During a 4th of July Kitchen Rush",
    body: "Julius Caesar never ate a bite of Caesar salad. In July 1924, Italian immigrant restaurateur Caesar Cardini ran low on kitchen supplies in Tijuana, Mexico during an American holiday weekend crowd. He dramatically tossed romaine, garlic oil, croutons, Parmesan, Worcestershire sauce, and coddled egg right at guests' tables so the showmanship felt intentional, creating an instant classic.",
    sourceUrl: "https://en.wikipedia.org/wiki/Caesar_salad",
  },
  {
    topic: "origins",
    title: "Why 'Clue' Used to Mean a Literal Ball of Yarn",
    body: "In Old and Middle English, a 'clew' was simply a tightly wound ball of thread or yarn. According to Greek mythology, Ariadne handed Theseus a clew of thread so he could unspool it inside the Labyrinth, defeat the Minotaur, and follow the string safely back out. By the 1500s, people began using 'clue' figuratively for anything that guides you out of a puzzle.",
  },
  {
    topic: "origins",
    title: "The Word 'Robot' Comes From a 1920 Czech Play About Forced Labor",
    body: "Long before circuit boards existed, Czech writer Karel Čapek wrote the 1920 sci-fi play 'R.U.R.' about synthetic biological workers built to free humans from drudgery. His brother Josef suggested calling them 'roboti', from the Czech word 'robota' meaning grueling, unpaid peasant labor. Within a few years the play translated globally, locking the word into science and pop culture forever.",
    sourceUrl: "https://en.wikipedia.org/wiki/R.U.R.",
  },
  {
    topic: "origins",
    title: "'Checkmate' Comes From Persian for 'The King Is Helpless'",
    body: "Chess traveled from ancient India through Persia and the Islamic world into Europe, carrying its victory cry right along with it. When you trap an opponent's king, you are echoing the Persian phrase 'Shah Mat'. Despite popular belief that it means 'the king is dead', 'mat' in Persian actually translates closer to 'stumped, ambushed, or left helpless with nowhere left to turn'.",
    sourceUrl: "https://en.wikipedia.org/wiki/Checkmate",
  },
  {
    topic: "origins",
    title: "Dom Pérignon Spent Years Trying to Remove Bubbles From Champagne",
    body: "When Benedictine monk Dom Pérignon worked at a French abbey in the late 1600s, sparkling wine was considered a flawed nightmare. Cold winters paused fermentation, then spring warmth restarted yeast inside sealed glass bottles, creating pressure strong enough to blow corks off and trigger chain-reaction explosions in wine cellars. Ironically, while trying to tame the fizz, he perfected thicker English glass and wire corking that made champagne possible.",
    sourceUrl: "https://en.wikipedia.org/wiki/Dom_P%C3%A9rignon_(monk)",
  },
  {
    topic: "origins",
    title: "Tonic Water Started as Bitter Malaria Medicine, and Still Glows Neon Under UV Light",
    body: "British officers stationed in 19th-century India hated swallowing bitter quinine powder extracted from tree bark to ward off malaria. So they mixed quinine into carbonated water, sugar, citrus, and gin, turning survival medicine into the gin and tonic. Even modern store-bought tonic water still contains real quinine, whose molecules absorb invisible UV light and re-emit a vivid electric blue glow in a dark room.",
  },
  {
    topic: "origins",
    title: "How 'Shampoo', 'Bungalow', 'Pajamas', and 'Juggernaut' Came From Indian Languages",
    body: "In 1814, Indian entrepreneur Sake Dean Mahomed opened 'Mahomed's Indian Vapour Baths' in Brighton, introducing Britons to 'champo' (from Hindi/Sanskrit chapati-style pressing and oil head massage), which entered English as shampoo. Around the same time, British officers borrowed 'bangla' (thatched Bengal-style single-story homes) into bungalow, 'pāyjāma' into pajamas, and Puri's massive Jagannath chariot processions into juggernaut.",
    sourceUrl: "https://en.wikipedia.org/wiki/Sake_Dean_Mahomed",
  },
  {
    topic: "origins",
    title: "Masala Chai Only Became Everyday Indian Comfort Thanks to Railway Tea Stalls",
    body: "For nearly a century, tea plantations in Assam and Darjeeling grew leaves almost purely for London export, while most Indian families rarely drank tea at home. When the Great Depression hurt overseas sales in the 1930s, the Indian Tea Association launched stalls at railway junctions to hook local commuters. Street chaiwalas rebelled against plain brewed tea by boiling cheap tea dust directly with milk, sugar, crushed ginger, and cardamom, inventing modern masala chai.",
    sourceUrl: "https://en.wikipedia.org/wiki/Masala_chai",
  },

  // ⚡ Wild True Stories (9 — extraordinary history, science & max 2 rare sports moments)
  {
    topic: "true_stories",
    title: "Vasili Arkhipov: The One Submarine Officer Who Single-Handedly Prevented Nuclear War",
    body: "At the peak of the 1962 Cuban Missile Crisis, US warships dropped non-lethal depth charges to force an undetected Soviet submarine B-59 to surface. Trapped deep underwater with no radio contact and baking temperatures, the sub's captain and political officer believed World War III had begun and voted to fire a nuclear torpedo. Launching required all three senior officers to agree; Vasili Arkhipov calmly refused, persuading them to surface instead.",
    sourceUrl: "https://en.wikipedia.org/wiki/Vasili_Arkhipov",
  },
  {
    topic: "true_stories",
    title: "The 1911 Theft That Accidentally Made the Mona Lisa Famous",
    body: "Before 1911, Leonardo da Vinci's Mona Lisa hung quietly in the Louvre without huge crowds, mostly admired by art historians. Then an Italian handyman hid overnight in a supply closet, unhooked the small painting from the wall, tucked it under his coat, and walked straight out. Front-page headlines worldwide stayed obsessed for two years until it was recovered in Florence, turning it into the most recognized painting on Earth.",
    sourceUrl: "https://en.wikipedia.org/wiki/Mona_Lisa",
  },
  {
    topic: "true_stories",
    title: "Nellie Bly Beat Jules Verne's '80 Days Around the World' With Only One Bag",
    body: "In 1889, 25-year-old investigative journalist Nellie Bly convinced her skeptical newspaper editor to let her try beating Jules Verne's fictional 'Around the World in 80 Days' in real life. Packing a single satchel, one sturdy dress, and a small flask of cold cream, she traveled by steamship, train, rickshaw, and burro while sending dispatches home via telegraph. She returned to New Jersey after 72 days, 6 hours, and 11 minutes.",
    sourceUrl: "https://en.wikipedia.org/wiki/Nellie_Bly",
  },
  {
    topic: "true_stories",
    title: "Satyendra Nath Bose's Rejected Paper Caught Einstein's Eye and Named Half the Universe",
    body: "In 1924, while teaching physics in Dhaka, Satyendra Nath Bose made an intuitive leap while counting light particles and derived Planck's famous radiation formula cleanly without classical guesswork. Rejected by a British journal, he mailed his manuscript directly to Albert Einstein asking him to translate it into German if worthwhile. Einstein did just that, unlocking Bose-Einstein physics and naming an entire class of cosmic particles 'bosons'.",
    sourceUrl: "https://en.wikipedia.org/wiki/Satyendra_Nath_Bose",
  },
  {
    topic: "true_stories",
    title: "Jagadish Chandra Bose Transmitted Radio Waves in 1895 and Refused to Patent Them",
    body: "Before Marconi made global radio headlines, physicist Jagadish Chandra Bose demonstrated wireless millimeter-wave signals inside Calcutta's Town Hall in 1895, ringing a bell and setting off gunpowder through solid walls. A pioneer of open science, he famously disliked commercial patents and left his detector designs free for the world to build on. He later invented the crescograph to prove plants react subtly to light, heat, and stress.",
    sourceUrl: "https://en.wikipedia.org/wiki/Jagadish_Chandra_Bose",
  },
  {
    topic: "true_stories",
    title: "Anandi Gopal Joshi Earned Her Medical Degree in 1886 at Just 21 Years Old",
    body: "After losing her newborn infant at age 14 with no woman doctor nearby in Maharashtra, young Anandibai Joshi resolved to study Western medicine herself despite fierce opposition. At 19 she sailed alone from Calcutta to Philadelphia, learned rigorous clinical anatomy in bitter Pennsylvania winters, and graduated from Women's Medical College in 1886. Queen Victoria personally sent a congratulatory note on her achievement.",
    sourceUrl: "https://en.wikipedia.org/wiki/Anandi_Gopal_Joshi",
  },
  {
    topic: "true_stories",
    title: "Katherine Johnson Hand-Checked the Computer's Orbital Math Before John Glenn Flew",
    body: "When NASA first installed electronic IBM computers to plot John Glenn's 1962 orbital flight around Earth, the astronaut famously did not trust the machine's flashing numbers alone. 'Get the girl to check the numbers,' Glenn asked, referring to mathematician Katherine Johnson, who had calculated America's earliest space trajectories by hand. She spent a day and a half verifying every decimal point; only when she confirmed they matched did Glenn say, 'I'm ready to go.'",
    sourceUrl: "https://en.wikipedia.org/wiki/Katherine_Johnson",
  },
  {
    topic: "true_stories",
    title: "Ada Lovelace Imagined AI Composing Music Back in 1843",
    body: "Before electricity powered a single computer, Ada Lovelace studied Charles Babbage's mechanical 'Analytical Engine', a brass machine only sketched on paper. While others saw a glorified calculator for tax tables, Lovelace wrote an algorithm for it and predicted in 1843 that machines manipulating symbols could someday weave music, art, and science too. She also stayed remarkably grounded, warning that such machines can only execute whatever we know how to order them to do.",
    sourceUrl: "https://en.wikipedia.org/wiki/Ada_Lovelace",
  },
  {
    topic: "true_stories",
    title: "How One Doctor's Stubborn Soap Rule Sparked Modern Medical Hygiene",
    body: "In 1847 Vienna, Dr. Ignaz Semmelweis noticed maternity wards staffed by doctors had far higher death rates than adjacent wards staffed by midwives. He realized doctors were walking straight from dissecting cadavers to delivering babies without washing their hands, carrying invisible particles. When he ordered doctors to scrub with chlorinated lime water, mortality plummeted by over 90%, even though medical establishments mocked him for years before germ theory vindicated him.",
    sourceUrl: "https://en.wikipedia.org/wiki/Ignaz_Semmelweis",
  },
  {
    topic: "true_stories",
    title: "Tenzing and Hillary Agreed Never to Reveal Who Took the First Step on Everest",
    body: "When Edmund Hillary and Tenzing Norgay finally stood atop Mount Everest in May 1953, reporters back down immediately bombarded them to ask who stepped onto the summit first. Knowing it would divide their partnership and spark nationalist ego, both men shook hands on keeping it shared as 'we reached it together as a team.' Only years later in Tenzing's autobiography did he gently clarify the order while insisting neither could have made it alone.",
  },

  // 🧠 Mind & World (9 — cognitive quirks, perception, culture, space & wonder; zero preachy wellness)
  {
    topic: "mind_world",
    title: "Why Summers Feel Endless as a Kid and Years Fly Past as an Adult",
    body: "Your brain measures remembered time not by clock ticks, but by how many new, vivid memories it records during a stretch. When you are ten, every summer brings new places, new songs, new friends, and tiny firsts, so looking back feels packed and long. When adult weeks repeat the same commute and routine, your brain compresses the sameness, making novelty and mini-adventures the real secret to slowing life down.",
  },
  {
    topic: "mind_world",
    title: "Why Walking Through a Doorway Makes You Forget Why You Entered the Room",
    body: "Psychologists call it the 'Doorway Effect', and it happens in both real rooms and video game rooms. Your brain neatly packs up memories by 'event boundaries'; crossing a doorway signals that the old chapter ended and a new setting started, filing the previous thought away to clear working memory. Step back into the hallway for two seconds and your mind often retrieves the forgotten thought right away.",
  },
  {
    topic: "mind_world",
    title: "Trees Quietly Share Food and Warnings Underground Through Fungal Networks",
    body: "Beneath a quiet forest floor, tree roots weave into microscopic fungal threads nicknamed the 'Wood Wide Web'. Towering sunlit mother trees actually pump surplus carbon sugars through these fungal cables to shaded seedlings struggling in dim light, and trees chewed by beetles send chemical alarm pulses that cue neighbors to raise bitter leaf defenses early. A forest behaves less like competing loners and more like a slow, generous neighborhood.",
  },
  {
    topic: "mind_world",
    title: "Octopuses Have Three Hearts, Blue Blood, and Mini-Brains Inside Every Arm",
    body: "Because octopus blood uses copper instead of iron to carry oxygen, it runs pale blue and needs three separate hearts (two for gills, one for the body, which pauses briefly while swimming). Even wilder, two-thirds of an octopus's neurons do not live in its central head at all; they sit directly in its eight arms. Each arm can taste, explore, and solve small puzzles somewhat independently while the main brain sets the overall plan.",
  },
  {
    topic: "mind_world",
    title: "Kintsugi: The Art That Makes Broken Bowls More Valuable Than Unbroken Ones",
    body: "Traditional Japanese Kintsugi repairs cracked ceramics using natural lacquer dusted with powdered gold, silver, or platinum. Instead of disguising the break with invisible glue, the craftsman highlights every fracture line in gleaming gold so the cup's history becomes its centerpiece. It treats survival, repair, and imperfection as something genuinely worth honoring rather than hiding.",
  },
  {
    topic: "mind_world",
    title: "The Zeigarnik Effect: Why Unfinished Tasks Keep Whispering in Your Head",
    body: "In the 1920s, psychologist Bluma Zeigarnik noticed waiters at a busy cafe could recite huge unpaid orders effortlessly, then forgot every detail seconds after the bill settled. Your brain keeps open loops highlighted on a sticky note until closure arrives, which is why tiny unresolved tasks drain disproportionate mental energy. Even writing a 2-line plan for tomorrow tells your mind the loop is safely parked so you can rest.",
  },
  {
    topic: "mind_world",
    title: "The Baader-Meinhof Illusion: Why You Suddenly Spot a New Word Everywhere",
    body: "Once you learn an obscure word, notice a specific vintage car, or fall in love with a tiny song, it suddenly seems to appear three times that same week. Nothing changed in the universe; your brain's frequency radar simply started tagging what it used to discard as background noise, then selective memory makes every new sighting feel uncanny.",
  },
  {
    topic: "mind_world",
    title: "The Overview Effect: Why Seeing Earth From Orbit Rewires Astronauts",
    body: "Coined by space philosopher Frank White after interviewing dozens of astronauts, the 'Overview Effect' describes a sudden emotional shift when humans look down at Earth floating as a fragile blue marble with no drawn borders. Seeing paper-thin atmosphere glowing over oceans and continents makes national divisions feel absurdly small and sparks a lasting awe and urge to protect the planet.",
    sourceUrl: "https://en.wikipedia.org/wiki/Overview_effect",
  },
  {
    topic: "mind_world",
    title: "Synesthesia: Why Some Brains Naturally Hear Colors or Taste Words",
    body: "For roughly 3 to 5 percent of people, sensory pathways stay warmly cross-wired, so reading the letter 'A' always glows crimson or listening to a cello triggers flashes of indigo ribbons. Brain scans confirm that hearing music genuinely lights up visual color areas in synesthetes, proving perception is far more personal and blended than five tidy separate boxes.",
    sourceUrl: "https://en.wikipedia.org/wiki/Synesthesia",
  },
];

const CURIOSITIES_SEED_FLAG = "curiosities_seeded_v1";
const CURIOSITIES_DECK_V2_FLAG = "curiosities_deck_v2";
const CURIOSITIES_DECK_V3_FLAG = "curiosities_deck_v3";

async function getCuriositiesColumnNames(db: AppDatabase): Promise<Set<string>> {
  const result = await db.run(sql.raw("PRAGMA table_info(curiosities)"));
  const names = new Set<string>();
  const rows = (result as { rows?: Array<Record<string, unknown>> }).rows ?? [];
  for (const row of rows) {
    if (typeof row.name === "string") {
      names.add(row.name);
    }
  }
  return names;
}

async function ensureCuriositiesTable(db: AppDatabase): Promise<void> {
  await db.run(
    sql.raw(`
      CREATE TABLE IF NOT EXISTS curiosities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        topic TEXT NOT NULL DEFAULT 'mind_world',
        personal_note TEXT NOT NULL DEFAULT '',
        source_url TEXT,
        source_type TEXT NOT NULL DEFAULT 'curated',
        image_url TEXT,
        image_mime_type TEXT,
        image_data TEXT,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        discuss_flag INTEGER NOT NULL DEFAULT 0,
        is_seen INTEGER NOT NULL DEFAULT 0,
        added_to_bucket INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL DEFAULT 'user1',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `)
  );

  const cols = await getCuriositiesColumnNames(db);
  if (cols.size > 0 && !cols.has("image_url")) {
    await db.run(sql.raw("ALTER TABLE curiosities ADD COLUMN image_url TEXT;"));
  }
}

function toInsertRow(item: SeedCuriosity, ts: Date) {
  return {
    title: item.title,
    body: item.body,
    topic: item.topic,
    personalNote: "",
    sourceUrl: item.sourceUrl ?? null,
    sourceType: "curated" as const,
    imageUrl: item.imageUrl ?? null,
    imageMimeType: null,
    imageData: null,
    isFavorite: false,
    discussFlag: false,
    isSeen: false,
    addedToBucket: false,
    createdBy: "user1" as const,
    createdAt: ts,
    updatedAt: ts,
  };
}

export async function ensureCuriositiesSeeded(db: AppDatabase): Promise<boolean> {
  await ensureCuriositiesTable(db);

  const v3Existing = await db
    .select()
    .from(appMeta)
    .where(eq(appMeta.key, CURIOSITIES_DECK_V3_FLAG))
    .limit(1);

  if (v3Existing[0]?.value === "true") {
    return false;
  }

  const insertedV3Flag = await db
    .insert(appMeta)
    .values({ key: CURIOSITIES_DECK_V3_FLAG, value: "true" })
    .onConflictDoNothing()
    .returning();

  if (insertedV3Flag.length === 0) {
    return false;
  }

  // Keep v1/v2 flags marked consistent on fresh or upgraded DBs.
  await db
    .insert(appMeta)
    .values([
      { key: CURIOSITIES_SEED_FLAG, value: "true" },
      { key: CURIOSITIES_DECK_V2_FLAG, value: "true" },
    ])
    .onConflictDoNothing();

  // Remove only unmodified deprecated curated cards if upgrading an older DB.
  await db
    .delete(curiosities)
    .where(
      and(
        eq(curiosities.sourceType, "curated"),
        eq(curiosities.isFavorite, false),
        eq(curiosities.discussFlag, false),
        eq(curiosities.addedToBucket, false),
        inArray(curiosities.title, DEPRECATED_V1_TITLES)
      )
    );

  // Deduplicate any exact-title duplicate rows created by concurrent cold-start seeds.
  const allRows = await db
    .select({
      id: curiosities.id,
      title: curiosities.title,
      sourceType: curiosities.sourceType,
      isFavorite: curiosities.isFavorite,
      discussFlag: curiosities.discussFlag,
      addedToBucket: curiosities.addedToBucket,
      isSeen: curiosities.isSeen,
    })
    .from(curiosities)
    .orderBy(asc(curiosities.id));

  const bestRowByTitle = new Map<
    string,
    { id: number; score: number }
  >();
  const duplicateIds: number[] = [];

  for (const row of allRows) {
    const norm = row.title.trim().toLowerCase();
    const score =
      (row.isFavorite ? 8 : 0) +
      (row.discussFlag ? 4 : 0) +
      (row.addedToBucket ? 4 : 0) +
      (row.isSeen ? 2 : 0) +
      (row.sourceType !== "curated" ? 1 : 0);

    const existing = bestRowByTitle.get(norm);
    if (!existing) {
      bestRowByTitle.set(norm, { id: row.id, score });
    } else if (score > existing.score) {
      duplicateIds.push(existing.id);
      bestRowByTitle.set(norm, { id: row.id, score });
    } else {
      duplicateIds.push(row.id);
    }
  }

  if (duplicateIds.length > 0) {
    await db
      .delete(curiosities)
      .where(inArray(curiosities.id, duplicateIds));
  }

  // Enforce uniqueness for curated cards at DB level going forward.
  await db.run(
    sql.raw(
      "CREATE UNIQUE INDEX IF NOT EXISTS curiosities_curated_title_uniq ON curiosities(lower(trim(title))) WHERE source_type = 'curated';"
    )
  );

  const byTitle = new Map(
    Array.from(bestRowByTitle.entries()).map(([k, v]) => [k, v.id])
  );

  const baseMs = Date.now();
  const toInsert: Array<ReturnType<typeof toInsertRow>> = [];

  for (let idx = 0; idx < STARTER_CURIOSITIES.length; idx++) {
    const item = STARTER_CURIOSITIES[idx];
    const existingId = byTitle.get(item.title.trim().toLowerCase());
    if (existingId) {
      if (item.imageUrl) {
        await db
          .update(curiosities)
          .set({ imageUrl: item.imageUrl })
          .where(eq(curiosities.id, existingId));
      }
      continue;
    }

    const ts = new Date(baseMs - (STARTER_CURIOSITIES.length - idx) * 1000);
    toInsert.push(toInsertRow(item, ts));
  }

  if (toInsert.length > 0) {
    await db.insert(curiosities).values(toInsert).onConflictDoNothing();
  }

  return toInsert.length > 0;
}
