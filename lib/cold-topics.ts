import { weekStart } from "./level";

/**
 * The weekly boss's topics (mechanics.md boss mode): topics the user almost
 * certainly hasn't studied. The point is compression under ignorance —
 * research window, then explain from memory, scored on delivery AND
 * accuracy. The `truth` field is the ground truth the judge checks
 * confident wrong claims against.
 */

export interface ColdTopic {
  id: string;
  title: string;
  /** What a correct 90-second explanation must contain. The check is made against these, and nobody reads them. */
  truth: string[];
  /**
   * The same facts, one for one and in the same order, the way somebody would tell a friend: what is
   * read before the mic opens, and what stands beside each point after it. Nothing here may be missing
   * a fact that `truth` has, or somebody who said all they were shown would lose the point.
   */
  told: string[];
}

export const COLD_TOPICS: ColdTopic[] = [
  {
    id: "dunning-kruger",
    title: "The Dunning–Kruger effect",
    truth: [
      "People with low ability at a task overestimate their ability",
      "The original 1999 Kruger & Dunning studies covered humour, grammar, logic",
      "It is about metacognition: judging competence takes the same skill being measured",
      "Commonly misstated as 'stupid people think they're geniuses'; the real curve is subtler",
    ],
    told: [
      "People who are bad at something think they’re better than they are",
      "Kruger and Dunning tested it in 1999, on humour, grammar and logic",
      "To see how good you are, you need the very skill you’re missing",
      "It isn’t “stupid people think they’re geniuses”. The real graph is gentler",
    ],
    // en.wikipedia.org/wiki/Dunning–Kruger_effect
  },
  {
    id: "bretton-woods",
    title: "Bretton Woods",
    truth: [
      "1944 conference in New Hampshire, 44 allied nations",
      "Set up fixed exchange rates pegged to the US dollar, dollar convertible to gold",
      "Created the IMF and what became the World Bank",
      "Collapsed in 1971 when Nixon suspended dollar-gold convertibility",
    ],
    told: [
      "In 1944, 44 allied countries met in New Hampshire",
      "They fixed their money to the dollar, and the dollar to gold",
      "They set up the IMF, and what’s now the World Bank",
      "It fell apart in 1971, when Nixon stopped swapping dollars for gold",
    ],
    // en.wikipedia.org/wiki/Bretton_Woods_system
  },
  {
    id: "crispr",
    title: "CRISPR",
    truth: [
      "A bacterial immune system repurposed as a gene-editing tool",
      "Cas9 is a protein that cuts DNA at a location specified by a guide RNA",
      "The cell's own repair machinery then introduces the edit",
      "Doudna and Charpentier shared the 2020 Nobel Prize in Chemistry",
    ],
    told: [
      "Bacteria use it to fight viruses. We borrowed it to edit genes",
      "Cas9 is a protein that cuts DNA where a guide RNA sends it",
      "The cell mends the cut itself, and the mend is the edit",
      "Doudna and Charpentier shared the 2020 Nobel Prize in Chemistry",
    ],
    // en.wikipedia.org/wiki/CRISPR
  },
  {
    id: "jevons",
    title: "The Jevons paradox",
    truth: [
      "Efficiency gains can increase total consumption of a resource",
      "Jevons observed it with coal and steam engines in 1865",
      "Mechanism: efficiency lowers effective price, demand rises to more than compensate",
      "Cited in debates about energy policy and, lately, compute",
    ],
    told: [
      "Waste less of something and we can end up using more of it",
      "Jevons spotted it in 1865, with coal and steam engines",
      "It gets cheaper, so people do it far more, and the saving’s gone",
      "People bring it up about energy, and lately about computing power",
    ],
    // en.wikipedia.org/wiki/Jevons_paradox
  },
  {
    id: "gerrymander",
    title: "Gerrymandering",
    truth: [
      "Drawing electoral boundaries to favour one party",
      "Named after Elbridge Gerry, 1812 Massachusetts, a district shaped like a salamander",
      "Two main techniques: cracking (split opposition across seats) and packing (concentrate them into few)",
      "Measured with metrics like the efficiency gap",
    ],
    told: [
      "It’s drawing the voting map to help one party",
      "Named after Elbridge Gerry. In 1812 one Massachusetts seat looked like a salamander",
      "Cracking spreads the other side’s voters thin. Packing crams them into a few seats",
      "You can measure it. One way is called the efficiency gap",
    ],
    // en.wikipedia.org/wiki/Gerrymandering
  },
  {
    id: "shipping-containers",
    title: "Containerisation",
    truth: [
      "Malcolm McLean's standardised steel box, first voyage 1956",
      "Collapsed loading costs: the dominant cost in shipping was port labour, not distance",
      "Forced redesign of ports, ships, trucks and rail around one standard",
      "Widely credited as a major driver of late-20th-century globalisation",
    ],
    told: [
      "Malcolm McLean made one standard steel box. It first sailed in 1956",
      "Loading got cheap. The big cost had been work on the docks, not distance",
      "Ports, ships, trucks and trains were all rebuilt around the one box",
      "It gets a lot of the credit for globalisation in the late 1900s",
    ],
    // en.wikipedia.org/wiki/Containerization
  },
  {
    id: "antibiotic-resistance",
    title: "Antibiotic resistance",
    truth: [
      "Selection pressure: antibiotics kill susceptible bacteria, resistant ones survive and reproduce",
      "Resistance genes spread horizontally between bacteria via plasmids",
      "Driven by over-prescription and agricultural use, not by individuals 'building immunity'",
      "The person does not become resistant; the bacterial population does",
    ],
    told: [
      "Antibiotics kill the weak germs. The ones that survive have babies",
      "Germs hand the trick to each other, on loops of DNA called plasmids",
      "Too many prescriptions and farm use drive it, not people “building immunity”",
      "You don’t become resistant. The germs do",
    ],
    // en.wikipedia.org/wiki/Antimicrobial_resistance
  },
  {
    id: "moral-hazard",
    title: "Moral hazard",
    truth: [
      "Taking more risk because someone else bears the cost",
      "The term comes from the insurance trade: cover changes behaviour",
      "Banks judged too big to fail may lend more loosely, expecting rescue",
      "Distinct from adverse selection, which happens before a contract is signed",
    ],
    told: [
      "You take more risks when somebody else pays if it goes wrong",
      "The name comes from insurance: once you’re covered, you act differently",
      "A bank too big to fail may lend carelessly and expect a rescue",
      "It isn’t adverse selection. That happens before anybody signs",
    ],
    // en.wikipedia.org/wiki/Moral_hazard
  },
  {
    id: "gini-coefficient",
    title: "The Gini coefficient",
    truth: [
      "One number for inequality: 0 is perfect equality, 1 is one person holding everything",
      "Devised by the Italian statistician Corrado Gini in 1912",
      "Derived from the Lorenz curve, which plots cumulative income against population",
      "Two countries with the same Gini can hide very different distributions",
      "South Africa sits near the top of world rankings, Nordic countries near the bottom",
    ],
    told: [
      "0 means everybody has the same. 1 means one person has everything",
      "Corrado Gini, an Italian statistician, came up with it in 1912",
      "It’s read off the Lorenz curve, which adds up incomes from poorest to richest",
      "Two countries can have the same number and share money very differently",
      "South Africa comes near the top, the Nordic countries near the bottom",
    ],
    // en.wikipedia.org/wiki/Gini_coefficient
  },
  {
    id: "comparative-advantage",
    title: "Comparative advantage",
    truth: [
      "Trade can benefit both sides even when one side is better at producing everything",
      "What matters is opportunity cost, not absolute productivity",
      "David Ricardo formalised it in 1817 using English cloth and Portuguese wine",
      "Even a country worse at everything still holds a comparative advantage in something",
    ],
    told: [
      "Trade can help both sides, even if one is better at making everything",
      "What counts is opportunity cost: what you give up, not how fast you are",
      "David Ricardo worked it out in 1817, with English cloth and Portuguese wine",
      "Even a country worse at everything is least bad at something. That’s its advantage",
    ],
    // en.wikipedia.org/wiki/Comparative_advantage
  },
  {
    id: "tulip-mania",
    title: "Tulip mania",
    truth: [
      "A Dutch tulip bubble that peaked in the winter of 1636 to 1637",
      "The prized flame-streaked petals were caused by a plant virus",
      "Often called the first recorded speculative bubble",
      "Historians such as Anne Goldgar argue the crash's real economic damage was small",
    ],
    told: [
      "Dutch tulip prices shot up, and peaked in the winter of 1636 to 1637",
      "The petals with flames, the ones people wanted, came from a plant virus",
      "It’s often called the first price bubble on record",
      "Historians like Anne Goldgar say the crash hardly hurt the economy",
    ],
    // en.wikipedia.org/wiki/Tulip_mania
  },
  {
    id: "market-for-lemons",
    title: "The market for lemons",
    truth: [
      "George Akerlof's 1970 paper on used cars and information asymmetry",
      "Sellers know a car's quality, buyers do not, so offers sink toward the average",
      "Good cars exit and the lemons stay: adverse selection can unravel a market",
      "Akerlof shared the 2001 Nobel in economics for the work",
      "The fixes are signals and guarantees: warranties, inspections, branding",
    ],
    told: [
      "George Akerlof wrote it in 1970: used cars, where one side knows more",
      "The seller knows if the car’s bad. The buyer doesn’t, so offers an average price",
      "Good cars leave, lemons stay, and the market can fall apart. That’s adverse selection",
      "Akerlof shared the 2001 Nobel in economics for it",
      "What helps is proof: warranties, inspections, a name you trust",
    ],
    // en.wikipedia.org/wiki/The_Market_for_Lemons
  },
  {
    id: "lagrange-points",
    title: "Lagrange points",
    truth: [
      "Five positions where a small object keeps station with two orbiting bodies",
      "Named for Joseph-Louis Lagrange, who analysed the problem in 1772",
      "The James Webb Space Telescope loops around L2, about 1.5 million km from Earth",
      "L4 and L5 are stable; Jupiter's hold thousands of Trojan asteroids",
    ],
    told: [
      "Five spots where a small thing keeps in step with two orbiting ones",
      "Named after Joseph-Louis Lagrange, who worked on it in 1772",
      "The James Webb telescope circles one, L2, about 1.5 million km from Earth",
      "L4 and L5 hold steady. Jupiter’s have thousands of Trojan asteroids in them",
    ],
    // en.wikipedia.org/wiki/Lagrange_point
  },
  {
    id: "cosmic-microwave-background",
    title: "The cosmic microwave background",
    truth: [
      "Radiation left over from the universe at about 380,000 years old",
      "Penzias and Wilson found it by accident in 1964 and first blamed pigeon droppings",
      "Its temperature today is about 2.7 kelvin, almost uniform across the whole sky",
      "The accidental discovery won the 1978 Nobel Prize in Physics",
      "Tiny ripples in it are the seeds that grew into galaxies",
    ],
    told: [
      "It’s light left over from when the universe was about 380,000 years old",
      "Penzias and Wilson found it by accident in 1964, and blamed pigeon droppings first",
      "It’s about 2.7 kelvin now, almost the same all over the sky",
      "The accident won the 1978 Nobel Prize in Physics",
      "Tiny ripples in it grew into galaxies",
    ],
    // en.wikipedia.org/wiki/Cosmic_microwave_background
  },
  {
    id: "kessler-syndrome",
    title: "Kessler syndrome",
    truth: [
      "A cascade where collisions in orbit create debris that causes further collisions",
      "Proposed by NASA scientist Donald Kessler in 1978",
      "Debris in low Earth orbit moves at roughly 7 to 8 km per second",
      "The 2009 Iridium and Cosmos crash was the first accidental hit between intact satellites",
    ],
    told: [
      "One crash in orbit makes bits that cause more crashes, and so on",
      "Donald Kessler, a NASA scientist, said so in 1978",
      "Junk in low orbit does about 7 to 8 km a second",
      "In 2009 Iridium and Cosmos hit: the first accident between two whole satellites",
    ],
    // en.wikipedia.org/wiki/Kessler_syndrome
  },
  {
    id: "superconductivity",
    title: "Superconductivity",
    truth: [
      "Below a critical temperature, some materials carry current with zero resistance",
      "Discovered in mercury by Heike Kamerlingh Onnes in 1911",
      "Superconductors also expel magnetic fields, the Meissner effect, hence levitation",
      "MRI scanners run on superconducting magnets cooled by liquid helium",
      "So-called high-temperature versions still run far below zero, cooled with liquid nitrogen",
    ],
    told: [
      "Make some materials cold enough and electricity runs with zero resistance",
      "Heike Kamerlingh Onnes found it in mercury in 1911",
      "They push magnetic fields out too, so a magnet floats. That’s the Meissner effect",
      "MRI scanners run on superconducting magnets, kept cold with liquid helium",
      "Even the “high-temperature” ones need liquid nitrogen, far below zero",
    ],
    // en.wikipedia.org/wiki/Superconductivity
  },
  {
    id: "prions",
    title: "Prions",
    truth: [
      "Infectious agents made only of misfolded protein, carrying no DNA or RNA",
      "One misfolded prion converts normal proteins to its shape in a chain reaction",
      "Cause Creutzfeldt–Jakob disease in humans and mad cow disease in cattle",
      "Stanley Prusiner won the 1997 Nobel for the prion hypothesis",
      "They survive sterilisation that reliably kills bacteria and viruses",
    ],
    told: [
      "They infect you, but they’re only misfolded protein, with no DNA or RNA",
      "One bad one folds the normal ones into its shape, and on it goes",
      "They cause Creutzfeldt–Jakob disease in people and mad cow disease in cattle",
      "Stanley Prusiner won the 1997 Nobel for the idea",
      "They survive the sterilising that kills bacteria and viruses",
    ],
    // en.wikipedia.org/wiki/Prion
  },
  {
    id: "hela-cells",
    title: "HeLa cells",
    truth: [
      "The first immortal human cell line, growing in labs since 1951",
      "Taken from Henrietta Lacks, a cervical cancer patient, without her knowledge",
      "Helped test the polio vaccine and appear in tens of thousands of papers",
      "Her family learned of the cells decades later; the case reshaped consent rules",
    ],
    told: [
      "The first human cells that never died, growing in labs since 1951",
      "They came from Henrietta Lacks, who had cervical cancer, and nobody told her",
      "They helped test the polio vaccine, and tens of thousands of papers use them",
      "Her family found out decades later, and the rules on consent changed",
    ],
    // en.wikipedia.org/wiki/HeLa
  },
  {
    id: "semmelweis-handwashing",
    title: "Semmelweis and handwashing",
    truth: [
      "Ignaz Semmelweis, Vienna, 1847: hand washing in chlorinated lime cut maternal deaths",
      "Doctors were moving from autopsies straight to deliveries, carrying infection",
      "Deaths from childbed fever on his ward fell roughly tenfold",
      "Colleagues rejected the idea; he died in an asylum in 1865, before germ theory won",
    ],
    told: [
      "Vienna, 1847: Ignaz Semmelweis made doctors wash in chlorinated lime, and fewer mothers died",
      "Doctors had been going straight from dead bodies to births, carrying infection",
      "Deaths from childbed fever on his ward fell to about a tenth",
      "Other doctors said no. He died in an asylum in 1865, before germ theory won",
    ],
    // en.wikipedia.org/wiki/Ignaz_Semmelweis
  },
  {
    id: "placebo-effect",
    title: "The placebo effect",
    truth: [
      "Improvement after an inert treatment, driven by expectation and ritual",
      "Part of any measured placebo response is regression to the mean, not an effect at all",
      "The nocebo effect is the mirror: expecting harm produces real symptoms",
      "Strongest on self-rated outcomes like pain and nausea; it does not shrink tumours",
    ],
    told: [
      "A fake pill can help, because you expect it to and because of the ritual",
      "Some people would have got better anyway. That’s called regression to the mean",
      "The nocebo effect is the opposite: expect harm and you get real symptoms",
      "It’s strongest on things you rate yourself, like pain and nausea. It can’t shrink a tumour",
    ],
    // en.wikipedia.org/wiki/Placebo
  },
  {
    id: "loss-aversion",
    title: "Loss aversion",
    truth: [
      "Losses feel roughly twice as heavy as equal gains",
      "A pillar of Kahneman and Tversky's 1979 prospect theory",
      "Drives framing effects: the same choice flips when worded as a loss or a gain",
      "Kahneman won the 2002 Nobel in economics; Tversky had died in 1996",
    ],
    told: [
      "Losing something feels about twice as bad as winning it feels good",
      "It’s a big part of prospect theory, by Kahneman and Tversky in 1979",
      "Word the same choice as a loss and people switch. That’s framing",
      "Kahneman won the 2002 Nobel in economics. Tversky had died in 1996",
    ],
    // en.wikipedia.org/wiki/Loss_aversion
  },
  {
    id: "bystander-effect",
    title: "The bystander effect",
    truth: [
      "The more witnesses to an emergency, the less likely any one of them helps",
      "Shown in lab experiments by Darley and Latané in 1968",
      "Mechanisms: responsibility diffuses, and everyone reads everyone else's calm as safety",
      "The 1964 Kitty Genovese story that sparked it was overstated: some neighbours did act",
    ],
    told: [
      "The more people are watching, the less likely any one of them helps",
      "Darley and Latané showed it in the lab in 1968",
      "Everybody leaves it to somebody else, and reads the others’ calm as safety",
      "The 1964 Kitty Genovese story that started it was overstated: some neighbours did act",
    ],
    // en.wikipedia.org/wiki/Bystander_effect
  },
  {
    id: "spacing-effect",
    title: "The spacing effect",
    truth: [
      "Practice spread over days beats the same amount massed into one session",
      "Hermann Ebbinghaus documented it in 1885 while memorising nonsense syllables",
      "His forgetting curve drops steeply at first, then flattens",
      "Recall at growing intervals slows the forgetting; flashcard apps schedule exactly this",
    ],
    told: [
      "A bit each day beats the same amount in one go",
      "Hermann Ebbinghaus showed it in 1885, learning nonsense syllables by heart",
      "His forgetting curve drops fast at first, then levels off",
      "Recall it at longer and longer gaps and you forget slower. Flashcard apps do that",
    ],
    // en.wikipedia.org/wiki/Spacing_effect
  },
  {
    id: "marshmallow-test",
    title: "The marshmallow test",
    truth: [
      "Walter Mischel's Stanford studies of the early 1970s on delayed gratification",
      "A child chose one treat now or two after waiting about 15 minutes alone",
      "Early follow-ups linked longer waits to better teenage outcomes",
      "A 2018 revisit found the link mostly fades once family background is controlled for",
    ],
    told: [
      "Walter Mischel ran it at Stanford in the early 1970s, on waiting for a reward",
      "One treat now, or two if the child waits about 15 minutes alone",
      "At first, the children who waited seemed to do better as teenagers",
      "In 2018 the link mostly vanished once family background was counted",
    ],
    // en.wikipedia.org/wiki/Stanford_marshmallow_experiment
  },
  {
    id: "antikythera-mechanism",
    title: "The Antikythera mechanism",
    truth: [
      "A geared astronomical calculator raised from a Greek shipwreck in 1901",
      "Built around the 2nd century BC; it predicted eclipses and tracked lunar cycles",
      "About 30 bronze gears survive, read today with X-ray tomography",
      "Nothing as intricate survives again until medieval clockwork, a thousand years on",
    ],
    told: [
      "It’s a geared calculator for the sky, pulled from a Greek shipwreck in 1901",
      "It’s from about the 2nd century BC. It predicted eclipses and followed the moon",
      "About 30 bronze gears are left, and X-rays read them now",
      "Nothing that intricate survives again until medieval clocks, a thousand years later",
    ],
    // en.wikipedia.org/wiki/Antikythera_mechanism
  },
  {
    id: "year-without-a-summer",
    title: "The year without a summer",
    truth: [
      "1816: summer frosts and failed harvests across Europe and eastern North America",
      "The cause was the 1815 eruption of Mount Tambora in Indonesia, the largest on record",
      "Stratospheric aerosols dimmed sunlight and cooled the globe for over a year",
      "The gloomy Geneva summer produced Frankenstein, begun in a ghost story contest",
    ],
    told: [
      "In 1816, summer frosts killed the harvest across Europe and eastern North America",
      "Mount Tambora in Indonesia had erupted in 1815, the biggest on record",
      "What it threw up dimmed the sun and cooled the world for over a year",
      "Stuck indoors near Geneva, Mary Shelley began Frankenstein in a ghost story contest",
    ],
    // en.wikipedia.org/wiki/Year_Without_a_Summer
  },
  {
    id: "library-of-alexandria",
    title: "The Library of Alexandria",
    truth: [
      "The ancient Mediterranean's great research library, in Ptolemaic Egypt",
      "No single burning destroyed it; it declined over several centuries",
      "Caesar's fire in 48 BC damaged holdings, yet scholarship carried on after",
      "Most classical texts were lost to neglect and failed copying, not to flames",
    ],
    told: [
      "It was the great library of the ancient Mediterranean, in Egypt under the Ptolemies",
      "No one fire destroyed it. It faded over several centuries",
      "Caesar’s fire in 48 BC burnt some of it, and scholars carried on",
      "Most old books were lost because nobody copied them, not to flames",
    ],
    // en.wikipedia.org/wiki/Library_of_Alexandria
  },
  {
    id: "rosetta-stone",
    title: "The Rosetta Stone",
    truth: [
      "Found in 1799 by French soldiers rebuilding a fort near the town of Rosetta",
      "One priestly decree of 196 BC in three scripts: hieroglyphic, Demotic and Greek",
      "Jean-François Champollion announced the decipherment of hieroglyphs in 1822",
      "It has sat in the British Museum since 1802",
    ],
    told: [
      "French soldiers found it in 1799, mending a fort near the town of Rosetta",
      "It’s one priests’ decree from 196 BC in three scripts: hieroglyphic, Demotic and Greek",
      "Jean-François Champollion said he’d cracked hieroglyphs in 1822",
      "It’s been in the British Museum since 1802",
    ],
    // en.wikipedia.org/wiki/Rosetta_Stone
  },
  {
    id: "non-proliferation-treaty",
    title: "The Non-Proliferation Treaty",
    truth: [
      "Opened for signature in 1968; the bargain at the heart of the nuclear order",
      "Recognises five weapon states: the US, Russia, the UK, France and China",
      "Everyone else forswears the bomb in exchange for civilian nuclear help",
      "The five promised in Article VI to negotiate towards disarmament",
      "India, Pakistan and Israel never joined; North Korea withdrew in 2003",
    ],
    told: [
      "Countries began signing in 1968. It’s the deal most nuclear rules rest on",
      "Five may have the bomb: the US, Russia, the UK, France and China",
      "Everybody else gives it up, and gets help with peaceful nuclear power",
      "The five promised, in Article VI, to talk about getting rid of theirs",
      "India, Pakistan and Israel never joined. North Korea left in 2003",
    ],
    // en.wikipedia.org/wiki/Treaty_on_the_Non-Proliferation_of_Nuclear_Weapons
  },
  {
    id: "antarctic-treaty",
    title: "The Antarctic Treaty",
    truth: [
      "Signed by twelve nations in 1959, in force since 1961",
      "Bans military bases, weapons tests and nuclear waste on the continent",
      "Freezes every territorial claim without settling any of them",
      "A 1991 protocol added a ban on mining",
      "Any party may inspect any other party's station",
    ],
    told: [
      "Twelve countries signed in 1959, and it began in 1961",
      "No military bases, no weapons tests, no nuclear waste",
      "Everybody’s claim to the land is frozen, and none is settled",
      "Mining was banned too, in 1991",
      "Any country in it may inspect any other’s station",
    ],
    // en.wikipedia.org/wiki/Antarctic_Treaty_System
  },
  {
    id: "exclusive-economic-zone",
    title: "Exclusive economic zones",
    truth: [
      "A coastal state controls sea resources out to 200 nautical miles",
      "Created by the UN Convention on the Law of the Sea, agreed in 1982",
      "Not territory: foreign ships pass freely, but fish and seabed riches are exclusive",
      "Tiny islands cast huge zones, which is why remote rocks get contested",
      "Scattered territories give France and the United States the largest zones",
    ],
    told: [
      "A country controls what’s in the sea, 200 nautical miles out from its coast",
      "It comes from the UN’s law of the sea, agreed in 1982",
      "It isn’t territory. Ships can pass, but the fish and the seabed are yours",
      "Tiny islands get huge zones, so countries argue over remote rocks",
      "France and the US have the biggest, thanks to scattered territories",
    ],
    // en.wikipedia.org/wiki/Exclusive_economic_zone
  },
  {
    id: "marshall-plan",
    title: "The Marshall Plan",
    truth: [
      "US aid that helped rebuild Western Europe from 1948 to 1951",
      "About 13 billion dollars at the time, named for Secretary of State George Marshall",
      "The Soviet Union refused it and made its satellite states refuse too",
      "Its coordinating body, the OEEC, seeded later European economic integration",
    ],
    told: [
      "US money that helped rebuild Western Europe from 1948 to 1951",
      "About 13 billion dollars then, named after George Marshall, the Secretary of State",
      "The Soviet Union said no, and made its satellites say no too",
      "The OEEC ran it, and closer ties in Europe grew from that",
    ],
    // en.wikipedia.org/wiki/Marshall_Plan
  },
  {
    id: "submarine-cables",
    title: "Submarine cables",
    truth: [
      "Nearly all intercontinental internet traffic runs through undersea fibre, not satellites",
      "The first transatlantic telegraph cable worked in 1858 and failed within weeks",
      "In deep water the cable is only about as thick as a garden hose",
      "Fishing gear and anchors cause most faults; ships grapple the cable up to mend it",
    ],
    told: [
      "Nearly all internet between continents goes through cables under the sea, not satellites",
      "The first telegraph cable across the Atlantic worked in 1858, and died within weeks",
      "In deep water it’s only about as thick as a garden hose",
      "Fishing gear and anchors do most of the damage. Ships hook it up to mend it",
    ],
    // en.wikipedia.org/wiki/Submarine_communications_cable
  },
  {
    id: "domain-name-system",
    title: "The Domain Name System",
    truth: [
      "Translates names like wikipedia.org into the numeric addresses machines route by",
      "A delegated hierarchy: root servers point to top-level domains, then down the chain",
      "There are 13 root server addresses but hundreds of physical servers behind them",
      "Paul Mockapetris designed it in 1983, replacing one hand-edited hosts file",
    ],
    told: [
      "It turns a name like wikipedia.org into the number computers use to find it",
      "Root servers point to the .com and .org ones, and those point further down",
      "There are 13 root server addresses, and hundreds of machines behind them",
      "Paul Mockapetris designed it in 1983, to replace one file edited by hand",
    ],
    // en.wikipedia.org/wiki/Domain_Name_System
  },
  {
    id: "public-key-cryptography",
    title: "Public-key cryptography",
    truth: [
      "Two linked keys: anyone may encrypt with the public one, only the private one decrypts",
      "Solves key distribution: strangers can talk secretly with no prior shared secret",
      "Diffie and Hellman published the idea in 1976; RSA followed in 1977",
      "GCHQ's Clifford Cocks had it secretly by 1973, declassified only in 1997",
      "Every HTTPS padlock is this mathematics at work",
    ],
    told: [
      "Two keys: anybody can lock with the public one, only the private one unlocks",
      "So strangers can talk in secret without sharing a secret first",
      "Diffie and Hellman published it in 1976, and RSA came in 1977",
      "Clifford Cocks at GCHQ had it by 1973, kept secret until 1997",
      "It’s the maths behind every padlock in your browser",
    ],
    // en.wikipedia.org/wiki/Public-key_cryptography
  },
  {
    id: "turing-test",
    title: "The Turing test",
    truth: [
      "Alan Turing's 1950 imitation game: can a judge in text chat tell machine from human",
      "Proposed in the paper Computing Machinery and Intelligence, in the journal Mind",
      "He offered it to replace 'can machines think', a question he called too vague to debate",
      "Passing measures imitation in conversation, not understanding or thought",
    ],
    told: [
      "Alan Turing’s 1950 game: typing to both, can a judge tell machine from human?",
      "The paper was Computing Machinery and Intelligence, in a journal called Mind",
      "He wanted it instead of “can machines think”, which he found too vague",
      "Passing means it can imitate us in a chat, not that it understands",
    ],
    // en.wikipedia.org/wiki/Turing_test
  },
  {
    id: "packet-switching",
    title: "Packet switching",
    truth: [
      "Data is chopped into packets that route independently and reassemble at the far end",
      "Conceived separately in the 1960s by Paul Baran and Donald Davies, who coined 'packet'",
      "Replaced circuit switching, where a call held one dedicated line open end to end",
      "ARPANET's first message in 1969 delivered two letters, LO, before the link crashed",
    ],
    told: [
      "Data is cut into packets that each find their way and join up again",
      "Paul Baran and Donald Davies each thought of it in the 1960s. Davies coined “packet”",
      "Before that, a call kept one whole line open from end to end",
      "ARPANET’s first message, in 1969, got two letters across, LO, then crashed",
    ],
    // en.wikipedia.org/wiki/Packet_switching
  },
  {
    id: "habeas-corpus",
    title: "Habeas corpus",
    truth: [
      "A court order to produce a detained person and justify the detention",
      "The Latin means 'you shall have the body'",
      "England's Habeas Corpus Act of 1679 made the writ hard for the Crown to evade",
      "It can be suspended: Lincoln did so during the American Civil War",
    ],
    told: [
      "A court can order: bring the prisoner here, and say why you’re holding them",
      "It’s Latin for “you shall have the body”",
      "England’s Habeas Corpus Act of 1679 made it hard for the Crown to dodge",
      "It can be switched off: Lincoln did it in the American Civil War",
    ],
    // en.wikipedia.org/wiki/Habeas_corpus
  },
  {
    id: "doctrine-of-precedent",
    title: "The doctrine of precedent",
    truth: [
      "Common law courts are bound by earlier decisions of higher courts",
      "The Latin tag is stare decisis, to stand by what has been decided",
      "Only the ratio decidendi binds, the reasoning essential to the result; the rest is obiter",
      "Civil law countries like France and Germany work from codes; cases persuade, not bind",
    ],
    told: [
      "In common law, a court has to follow what higher courts decided before",
      "The Latin is stare decisis: stand by what’s been decided",
      "Only the reason that settled it binds, the ratio decidendi. The rest is obiter",
      "Civil law countries, like France and Germany, use codes. Cases persuade, not bind",
    ],
    // en.wikipedia.org/wiki/Precedent
  },
  {
    id: "double-jeopardy",
    title: "Double jeopardy",
    truth: [
      "An acquitted person cannot normally be tried again for the same offence",
      "Ancient roots: Roman law and the common law plea of autrefois acquit",
      "England added an exception in 2003 for grave crimes with compelling new evidence",
      "That reform followed the Stephen Lawrence case; a 2012 conviction used it",
    ],
    told: [
      "Once you’re found not guilty, they can’t normally try you for it again",
      "The idea is as old as Roman law. Common law calls it autrefois acquit",
      "Since 2003 England makes an exception for grave crimes with strong new evidence",
      "It followed the Stephen Lawrence case, and a 2012 conviction used it",
    ],
    // en.wikipedia.org/wiki/Double_jeopardy
  },
  {
    id: "nuremberg-trials",
    title: "The Nuremberg trials",
    truth: [
      "The Allied tribunal that tried leading Nazis at Nuremberg, 1945 to 1946",
      "Twelve of the main defendants were sentenced to death",
      "Established that following orders is no complete defence",
      "Put crimes against humanity into international law",
      "Its principles led towards the Genocide Convention and the ICC",
    ],
    told: [
      "The Allies put leading Nazis on trial at Nuremberg, 1945 to 1946",
      "Twelve of the main ones were sentenced to death",
      "It settled that following orders isn’t a full excuse",
      "It made crimes against humanity part of international law",
      "The Genocide Convention and the ICC grew from it",
    ],
    // en.wikipedia.org/wiki/Nuremberg_trials
  },
  {
    id: "haber-bosch",
    title: "The Haber–Bosch process",
    truth: [
      "Fixes nitrogen from air into ammonia for fertiliser, under fierce heat and pressure",
      "Fritz Haber demonstrated it in 1909; Carl Bosch industrialised it at BASF",
      "Fertiliser made this way feeds roughly half the people alive today",
      "It consumes roughly 1 to 2 percent of the world's energy supply",
      "Haber later ran Germany's chlorine gas programme in the First World War",
    ],
    told: [
      "It turns nitrogen from air into ammonia for fertiliser, under fierce heat and pressure",
      "Fritz Haber showed it in 1909. Carl Bosch at BASF made it big",
      "Food for about half the people alive grows on it",
      "It uses 1 to 2 percent of the world’s energy",
      "Haber later ran Germany’s chlorine gas in the First World War",
    ],
    // en.wikipedia.org/wiki/Haber_process
  },
  {
    id: "gps",
    title: "The Global Positioning System",
    truth: [
      "A receiver times signals from at least four satellites to fix position and clock",
      "The satellites carry atomic clocks; a nanosecond of error is about 30 cm on the ground",
      "Uncorrected relativity would drift the clocks by about 38 microseconds a day",
      "Civilian accuracy jumped in 2000 when the US switched off Selective Availability",
      "The constellation keeps at least 24 satellites aloft, run by the US Space Force",
    ],
    told: [
      "Your phone times signals from at least four satellites to get where and when it is",
      "They carry atomic clocks. A nanosecond out is about 30 cm on the ground",
      "Ignore relativity and the clocks drift about 38 microseconds a day",
      "It got sharper for everybody in 2000, when the US turned off Selective Availability",
      "At least 24 satellites are up there, run by the US Space Force",
    ],
    // en.wikipedia.org/wiki/Global_Positioning_System
  },
  {
    id: "tacoma-narrows",
    title: "The Tacoma Narrows collapse",
    truth: [
      "A new suspension bridge in Washington State tore itself apart in November 1940",
      "Wind near 40 mph set the deck twisting through aeroelastic flutter",
      "Textbooks long blamed simple resonance; the real mechanism is self-excited flutter",
      "Nicknamed Galloping Gertie; the only casualty was a dog left in a stranded car",
      "The failure made wind tunnel testing standard for long-span bridge decks",
    ],
    told: [
      "A new suspension bridge in Washington State tore itself apart in November 1940",
      "A wind of about 40 mph set the deck twisting. It’s called aeroelastic flutter",
      "Textbooks blamed resonance for years. Really, the twisting fed itself",
      "People called it Galloping Gertie. The only death was a dog in a car",
      "Since then, long bridges are tested in wind tunnels first",
    ],
    // en.wikipedia.org/wiki/Tacoma_Narrows_Bridge_(1940)
  },
  {
    id: "roman-concrete",
    title: "Roman concrete",
    truth: [
      "Roman harbour concrete has endured two millennia of seawater",
      "The binder mixed lime with volcanic ash called pozzolana, named after Pozzuoli",
      "The Pantheon's 43-metre dome is still the largest unreinforced concrete dome",
      "Research in 2023 showed embedded lime clasts let the material heal its own cracks",
    ],
    told: [
      "Roman harbour concrete has stood two thousand years of seawater",
      "They mixed lime with volcanic ash called pozzolana, named after Pozzuoli",
      "The Pantheon’s 43-metre dome is still the biggest one with no steel inside",
      "Research in 2023 showed lumps of lime in it heal its own cracks",
    ],
    // en.wikipedia.org/wiki/Roman_concrete
  },
  {
    id: "great-vowel-shift",
    title: "The Great Vowel Shift",
    truth: [
      "English long vowels moved step by step between roughly 1400 and 1700",
      "Spelling froze first, thanks to printing, which is why English spelling misleads",
      "'Bite' once sounded like 'beet', and 'meet' close to modern 'mate'",
      "Causes are still debated; dialect mixing in post-plague London is one theory",
    ],
    told: [
      "English long vowels moved, step by step, from about 1400 to 1700",
      "Printing had already frozen the spelling, so it misleads you now",
      "“Bite” used to sound like “beet”, and “meet” a bit like “mate”",
      "Nobody’s sure why. One idea is accents mixing in London after the plague",
    ],
    // en.wikipedia.org/wiki/Great_Vowel_Shift
  },
  {
    id: "linguistic-relativity",
    title: "Linguistic relativity",
    truth: [
      "The idea that the language you speak shapes how you think",
      "The strong claim, that language determines thought, is rejected by most linguists",
      "Weak effects are real: colour terms and direction words measurably nudge perception",
      "The 'dozens of Eskimo words for snow' factoid is exaggerated folklore",
      "Sapir and Whorf never co-wrote the hypothesis named after them",
    ],
    told: [
      "It’s the idea that your language shapes how you think",
      "That it decides what you can think? Most linguists say no",
      "A small effect is real, with words for colours and directions",
      "“Dozens of Eskimo words for snow” is mostly a tall story",
      "Sapir and Whorf never wrote it together, whatever the name says",
    ],
    // en.wikipedia.org/wiki/Linguistic_relativity
  },
  {
    id: "equal-temperament",
    title: "Equal temperament",
    truth: [
      "Tuning that splits the octave into twelve equal semitones",
      "Each semitone step is the twelfth root of two, about 1.0595",
      "A compromise: every key becomes playable, and none is perfectly in tune",
      "Older tunings kept some keys pure and left others with howling 'wolf' intervals",
    ],
    told: [
      "It splits an octave into twelve equal steps",
      "Each step multiplies the pitch by the twelfth root of two, about 1.0595",
      "It’s a compromise: you can play in every key, and none is quite in tune",
      "Older tunings kept some keys pure and gave others howling “wolf” notes",
    ],
    // en.wikipedia.org/wiki/Equal_temperament
  },
  {
    id: "plate-tectonics",
    title: "Plate tectonics",
    truth: [
      "Earth's rigid outer shell is broken into plates that drift on the mantle",
      "Alfred Wegener proposed continental drift in 1912 and was mocked for lacking a mechanism",
      "Seafloor spreading, mapped in the 1960s, supplied the mechanism and settled it",
      "Plates move a few centimetres a year, about the pace fingernails grow",
    ],
    told: [
      "Earth’s hard shell is broken into plates that drift on the mantle",
      "Alfred Wegener said the continents drift in 1912, and was mocked: he couldn’t say how",
      "Mapping the spreading sea floor in the 1960s gave the how, and settled it",
      "They move a few centimetres a year, as fast as your nails grow",
    ],
    // en.wikipedia.org/wiki/Plate_tectonics
  },
  {
    id: "great-oxidation-event",
    title: "The Great Oxidation Event",
    truth: [
      "Around 2.4 billion years ago, oxygen began accumulating in Earth's atmosphere",
      "The source was photosynthesising cyanobacteria",
      "For the anaerobic life already here, the new oxygen was a poison",
      "Banded iron formations record it: dissolved iron rusted out of the oceans",
      "It may have triggered the Huronian glaciation by destroying greenhouse methane",
    ],
    told: [
      "About 2.4 billion years ago, oxygen began building up in the air",
      "Cyanobacteria made it, living off sunlight",
      "To the life already here, oxygen was poison",
      "You can see it in rock: iron in the sea rusted and settled in bands",
      "It may have started an ice age, by destroying the methane that kept Earth warm",
    ],
    // en.wikipedia.org/wiki/Great_Oxidation_Event
  },
  {
    id: "el-nino",
    title: "El Niño",
    truth: [
      "A periodic warming of the central and eastern tropical Pacific",
      "Trade winds slacken, warm water shifts east, and weather patterns move worldwide",
      "Named by Peruvian fishermen for the Christ child; it peaks near Christmas",
      "La Niña is the cool opposite phase; the whole cycle is called ENSO",
      "Events arrive every two to seven years, on no fixed schedule",
    ],
    told: [
      "Every so often the middle and east of the tropical Pacific warms up",
      "The winds drop, warm water slides east, and weather shifts all over the world",
      "Fishermen in Peru named it after the Christ child. It peaks near Christmas",
      "La Niña is the cold half. The whole cycle is called ENSO",
      "It comes every two to seven years, and never on time",
    ],
    // en.wikipedia.org/wiki/El_Niño–Southern_Oscillation
  },
  {
    id: "milankovitch-cycles",
    title: "Milankovitch cycles",
    truth: [
      "Slow changes in Earth's orbit and tilt that set the rhythm of the ice ages",
      "Three cycles: orbit shape near 100,000 years, tilt near 41,000, wobble near 23,000",
      "Computed by Milutin Milankovic while interned during the First World War",
      "Deep-sea sediment cores confirmed the timings in a landmark 1976 study",
      "They redistribute sunlight by season and latitude; feedbacks amplify the signal",
    ],
    told: [
      "Slow changes in Earth’s orbit and tilt set the beat of the ice ages",
      "There are three: orbit about 100,000 years, tilt 41,000, wobble 23,000",
      "Milutin Milankovic worked it out while he was locked up in the First World War",
      "Mud from the deep sea proved the timing in 1976",
      "They shift sunlight between places and seasons, and feedbacks make it bigger",
    ],
    // en.wikipedia.org/wiki/Milankovitch_cycles
  },
];

/**
 * The Monday the rotation counts its weeks from: the first Monday of
 * 2026, at local midnight. Chosen so the week of Monday 16 November 2026
 * keeps the topic it already showed (#494): the turn moved, the topic on
 * screen that day did not.
 */
const FIRST_MONDAY: readonly [number, number, number] = [2026, 0, 5];

const WEEK_MS = 7 * 86_400_000;

/**
 * Which boss week `now` falls in, counted from `FIRST_MONDAY`: the same
 * Monday-to-Sunday week the boss's lock, Today's row and the Log's
 * Weekly boss count (`weekStart`). Two local Mondays are a whole number
 * of weeks apart, give or take a clock change's hour, so the division is
 * rounded, never floored: a span holding the start of summer time is
 * an hour short of its weeks and would otherwise count one fewer. Negative
 * before the first Monday.
 */
export function bossWeekNumber(now: Date = new Date()): number {
  const [y, m, d] = FIRST_MONDAY;
  return Math.round((weekStart(now).getTime() - new Date(y, m, d).getTime()) / WEEK_MS);
}

/**
 * This week's boss topic, one per week, in list order. It turns on
 * Monday, with the boss's week: counted in 7-day blocks from 1 January
 * it turned on whatever weekday the year began (a Thursday in 2026), so
 * from Thursday to Sunday Today named a topic the week's lock had
 * not reached (#494). A take names its own topic (`boss:<id>`), so what
 * is stored never moves with this.
 */
export function weeklyTopic(now: Date = new Date()): ColdTopic {
  const n = COLD_TOPICS.length;
  return COLD_TOPICS[((bossWeekNumber(now) % n) + n) % n];
}

/** How far a long one steps down, so it is two lines at most beside the key that swaps it, and the same size on every screen from there to Record (`data-long`, app/globals.css). */
export const longTopic = (title: string): "" | "very" | undefined => (title.length > 30 ? "very" : title.length > 24 ? "" : undefined);

/** The topics whose first word is a name, and keeps its capital in the middle of a sentence. */
const NAMES = /^(Bretton|CRISPR|El |HeLa|Kessler|Lagrange|Milankovitch|Roman|Semmelweis)/;

/** A topic as it reads inside a sentence: "Explain the Turing test", "Explain plate tectonics", "Explain CRISPR". */
export function inSentence(title: string): string {
  return NAMES.test(title) ? title : title.charAt(0).toLowerCase() + title.slice(1);
}
