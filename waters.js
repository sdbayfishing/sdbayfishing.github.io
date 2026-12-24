// Who lives where, in the three waters the fish guide covers: the bay, the open coast, and the lakes and rivers.
// haunts.js draws the charts from this, and plate.js switches the whole guide over when you change waters.

// ---- The bay ----
// Each fish has five numbers, one for each part of the bay from the mouth down to the south end: 3 plenty, 2 some, 1 a few, 0 none known.
// The letters are what it hangs around: g eelgrass, f flats, c channel, d docks, r rocks, o open water.
// The last number is how many the Port of San Diego's surveys netted in 2015, 2016, 2019 and 2022, all together. Where the nets
// can't reach or rarely catch one, the numbers follow local pier fishing guides. Links are in the README.
const BAY_HAUNTS = {
  "spotted-bass": ["12333", "gdf", 1246], "sand-bass": ["22331", "fgr", 553], "kelp-bass": ["33210", "rdg", 77], "halibut": ["23232", "cf", 285],
  "corvina": ["01332", "gdf", 60], "white-seabass": ["11110", "dc", 3], "yellowfin-croaker": ["12222", "fd", 12], "spotfin-croaker": ["01210", "f", 8],
  "black-croaker": ["01321", "dr", 33], "white-croaker": ["02200", "cd", 0], "queenfish": ["01331", "dc", 95], "black-perch": ["23100", "rdg", 65],
  "rubberlip-perch": ["22100", "rd", 0], "pile-perch": ["01100", "d", 0], "rainbow-perch": ["22000", "gr", 0], "shiner-perch": ["13333", "gd", 2653],
  "opaleye": ["23100", "rd", 1], "halfmoon": ["22000", "rg", 0], "sargo": ["02211", "gd", 2], "barracuda": ["33211", "o", 64],
  "bonito": ["22211", "o", 0], "mackerel": ["33200", "o", 24], "jack-mackerel": ["22000", "o", 1], "topsmelt": ["13322", "gf", 19501],
  "jacksmelt": ["13213", "od", 184], "bonefish": ["01323", "fg", 105], "mullet": ["01123", "fo", 2], "needlefish": ["02301", "od", 6],
  "anchovy": ["33200", "o", 7873], "turbot": ["01133", "f", 120], "scorpionfish": ["22100", "r", 6], "staghorn": ["00223", "f", 31],
  "lizardfish": ["22200", "fc", 4], "midshipman": ["03221", "fc", 156], "sheephead": ["22000", "r", 0], "garibaldi": ["21000", "r", 0],
  "round-stingray": ["13333", "fcg", 2438], "bat-ray": ["02223", "fcg", 20], "butterfly-ray": ["00123", "f", 9], "guitarfish": ["02212", "fc", 1],
  "leopard-shark": ["12223", "fg", 0], "smoothhound": ["01222", "f", 1], "horn-shark": ["22100", "rg", 2], "lobster": ["33200", "dgr", 0],
};

// ---- The open coast ----
// Eight numbers, one for each stretch from north to south (O E D J P Q L I in shore.js), on the same 0 to 3 scale. Nobody counts the fish
// out here, so they follow local pier and surf fishing guides. Then what it hangs around: w waves, r rocks, k kelp, e the edge outside the
// kelp, o open water, p piers, q quiet water. For fish that also live in the bay, the rest is what's different out here: how much is safe to
// eat, where to look, and anything else to swap in.
const COAST_HAUNTS = {
  "barred-surfperch": ["33313013", "w"], "corbina": ["33323013", "w"], "walleye-surfperch": ["22213022", "wp"], "grunion": ["22233023", "w"],
  "lingcod": ["01120020", "e"], "vermilion": ["12130030", "e"], "cabezon": ["01120020", "r"], "whitefish": ["01130030", "e"], "yellowtail": ["12132031", "ko"],
  "spotted-bass": ["20000300", "q", [1, 3], "Mission Bay is their home. Try the edges of the eelgrass, docks and moored boats. Oceanside Harbor has some too.", { from: "Mission Bay" }],
  "sand-bass": ["22122222", "kq", [1, 2], "Sandy bottom beside the reefs and kelp, and off the piers."],
  "kelp-bass": ["23232131", "kr", [1, 2], "In and around the kelp. The beds off La Jolla and Point Loma are the famous ones."],
  "halibut": ["22223222", "wq", "unknown", "Sandy bottom just past the waves, off the piers and inside Mission Bay. Best from shore in spring and summer."],
  "corvina": ["00000202", "wq", "unknown", "Mission Bay when the water warms up. At Imperial Beach they follow the grunion in."],
  "white-seabass": ["12131031", "k", "unknown", "The edge of the kelp, mostly in spring. Small ones show up off the piers.", { best: months(3, 6) }],
  "yellowfin-croaker": ["22122212", "wq", [2, 4], "The waves in summer, in the deeper dips between sandbars. Best at night on a rising tide."],
  "spotfin-croaker": ["22112212", "wq", [2, 4], "Holes and dips in the sand, close to shore, in summer."],
  "white-croaker": ["22112012", "p", [2, 4], "Soft bottom off the middle of the piers."],
  "queenfish": ["22112022", "p", [2, 4], "Schools around the piers, best at sunset and after dark."],
  "black-perch": ["12121231", "rkq", [2, 6], "Rocks, jetties and the kelp close to shore."],
  "rubberlip-perch": ["01120020", "rk", "unknown", "Rocky reefs and kelp."],
  "pile-perch": ["21121021", "pr", [2, 6], "Pier pilings, jetties and rocks."],
  "rainbow-perch": ["01020020", "k", [2, 6], "Rocky reefs and the kelp beds."],
  "shiner-perch": ["20001200", "q", [2, 2], "Small schools in Mission Bay and Oceanside Harbor."],
  "opaleye": ["21130130", "r", "unknown", "Rocky shores with plenty of seaweed, like Sunset Cliffs."],
  "halfmoon": ["01120020", "rk", "unknown", "Rocks and kelp. Named for its tail."],
  "sargo": ["21122112", "rp", "unknown", "Rocks, jetties and pier pilings."],
  "barracuda": ["22232022", "op", "unknown", "Open water near the kelp and off the end of the piers."],
  "bonito": ["12132021", "op", "unknown", "Open water off the kelp and the end of the piers. Some years they hardly show up."],
  "mackerel": ["22222022", "op", "unknown", "Schools off the piers and around the kelp."],
  "jack-mackerel": ["21121021", "ok", "unknown", "Schools off the end of the piers and around the kelp."],
  "topsmelt": ["22112312", "pq", [2, 6], "Near the top of the water in Mission Bay and around the piers."],
  "jacksmelt": ["22222212", "pq", "unknown", "Near the top of the water around the piers."],
  "bonefish": ["00000101", "wq", "unknown", "A surprise catch in Mission Bay and at Imperial Beach."],
  "turbot": ["00000200", "q", [6, 7], "Sand and mud in Mission Bay.", { from: "Mission Bay" }],
  "scorpionfish": ["11131031", "rk", "unknown", "On the bottom around reefs and kelp. Its spines are venomous, so don't touch it."],
  "sheephead": ["12130030", "k", "unknown", "Rocky reefs and kelp, near the bottom."],
  "garibaldi": ["01130020", "rk", "no", "Bright orange, guarding its rocks. La Jolla Cove is the place to see them."],
  "round-stingray": ["22232322", "wq", "unknown", "Shallow sand, right where people wade. Shuffle your feet and they'll swim off."],
  "bat-ray": ["22122212", "wq", "unknown", "Sandy bottom off the beaches and in Mission Bay."],
  "butterfly-ray": ["00000001", "w", "unknown", "Warm sandy shallows off Imperial Beach."],
  "guitarfish": ["22123212", "wq", "unknown", "Shallow sand off the beaches. Crystal Pier is known for them. Harmless."],
  "leopard-shark": ["21131212", "wq", [0, 1], "The shallows at La Jolla Shores fill up with them in summer. That spot is a no-fishing area, so just go and look. No danger to people."],
  "smoothhound": ["22122112", "wq", [0, 1], "Sandy bottom off the beaches and piers, best at night."],
  "horn-shark": ["01121020", "rk", [0, 1], "Rocky reefs and kelp, out hunting at night. It has a sharp spine on each back fin."],
  "lobster": ["12131131", "rk", "unknown", "Rocky reefs and jetties, out walking at night."],
};

// ---- Lakes and rivers ----
// who: the fish that live there. trout: they're added in the cold months. trout!: there all year.
// eat: servings a week the state worked out for that one lake, for kids and women 18 to 49, then for everyone else.
// usual: the city only says "sunfish" and "catfish" here, so the kinds are its usual ones. label: which side its name goes on the chart.
const CITY = "https://www.sandiego.gov/reservoirs-lakes/", REPORTS = "https://www.sandiegofishreports.com/lakes/", OEHHA = "https://oehha.ca.gov/fish/";
const SUNFISH = "bluegill redear green-sunfish", CATFISH = "channel-catfish blue-catfish bullhead";
const LAKES = {
  "guajome": { name: "Guajome Lake", who: "largemouth bluegill green-sunfish channel-catfish bullhead carp", about: "A little park lake near Oceanside. Easy fishing from the bank.", page: `${REPORTS}695/guajome-lake.php`, label: "right" },
  "doane": { name: "Doane Pond", who: "trout channel-catfish bluegill bullhead", about: "A mountain pond in Palomar Mountain State Park, a good place to try trout. The park asks people not to fish the creek below it.", page: "https://www.parks.ca.gov/?page_id=26382", label: "right" },
  "henshaw": { name: "Lake Henshaw", who: "largemouth bluegill crappie channel-catfish bullhead carp", eat: { largemouth: [1, 3], carp: [2, 4], "channel-catfish": [6, 7], bluegill: [7, 7] }, advice: `${OEHHA}advisories/lake-henshaw`,
    about: "Wide, shallow and warm, below Palomar Mountain. Known for catfish and crappie.", page: `${REPORTS}694/lake-henshaw.php`, label: "right" },
  "wohlford": { name: "Lake Wohlford", who: "largemouth bluegill crappie channel-catfish blue-catfish carp trout", about: "In the hills above Escondido.", open: "Every day from mid-December to Labor Day, then weekends.", page: `${REPORTS}135/wohlford-lake.php`, label: "right" },
  "dixon": { name: "Dixon Lake", who: "largemouth smallmouth bluegill redear crappie channel-catfish blue-catfish trout", about: "A small lake in Escondido that grows giant bass.", rule: "You need the lake\u2019s own permit, but no state license.", page: "https://escondido.gov/458/Fishing-Information", label: "left" },
  "sutherland": { name: "Sutherland", who: `largemouth ${SUNFISH} ${CATFISH} crappie carp`, usual: true, about: "A quiet city lake up near Ramona.", open: "About March to September, Friday to Sunday.", page: `${CITY}sutherland-reservoir`, label: "right" },
  "hodges": { name: "Lake Hodges", who: `largemouth ${SUNFISH} ${CATFISH} crappie carp`, usual: true, eat: { "channel-catfish": [7, 7], carp: [1, 3], largemouth: [1, 2] }, advice: `${OEHHA}advisories/hodges-reservoir`,
    about: "A long, winding lake by Escondido, known for big bass.", open: "February to October, Wednesday, Saturday and Sunday.", rule: "Bass have to be 15 inches here, and crappie 10.", page: `${CITY}hodges-reservoir`, label: "left" },
  "poway": { name: "Lake Poway", who: "largemouth smallmouth bluegill redear crappie channel-catfish trout", about: "A tidy city lake with rental boats.", open: "Tuesday to Sunday.", rule: "You need the lake\u2019s own permit, but no state license. In March and April every bass goes back.", page: "https://poway.org/420/Fishing", label: "right" },
  "cuyamaca": { name: "Lake Cuyamaca", who: `trout! largemouth smallmouth ${SUNFISH.replace(" green-sunfish", "")} crappie channel-catfish bullhead carp sturgeon`, eat: { largemouth: [2, 2], carp: [2, 2], crappie: [2, 2], "rainbow-trout": [2, 2], bluegill: [2, 2] }, least: true,
    advice: `${OEHHA}press-release/press-release-fish/fish-advisory-lake-cuyamaca-offers-safe-eating-advice-five`, about: "Up in the mountains by Julian, and cool enough for trout all year.", rule: "Smallmouth bass and sturgeon always go back.", page: "https://www.lakecuyamaca.org/types-of-fish", label: "above" },
  "san-vicente": { name: "San Vicente", who: `largemouth ${SUNFISH} ${CATFISH} crappie carp`, usual: true, about: "A big, deep lake behind a tall dam near Lakeside.", open: "Monday, and Thursday to Sunday. The boat ramp closes when the water\u2019s low.", page: `${CITY}san-vicente-reservoir`, label: "above" },
  "miramar": { name: "Lake Miramar", who: `largemouth ${SUNFISH} ${CATFISH} crappie carp trout`, usual: true, about: "A small, clear city lake in Scripps Ranch with a path all the way around.", open: "Every day.", page: `${CITY}miramar-reservoir`, label: "left" },
  "el-capitan": { name: "El Capitan", who: `largemouth ${SUNFISH} crappie channel-catfish blue-catfish carp`, usual: true, eat: { largemouth: [0, 1], "blue-catfish": [0, 1], bluegill: [3, 7] }, advice: `${OEHHA}press-release/press-release-fish/fish-advisory-el-capitan-reservoir-offers-safe-eating-advice`,
    about: "A long lake in a steep canyon on the San Diego River.", open: "Friday to Tuesday. The boat ramp closes when the water\u2019s low.", rule: "Crappie have to be 10 inches here.", page: `${CITY}el-capitan-reservoir`, label: "right" },
  "jennings": { name: "Lake Jennings", who: "largemouth bluegill redear crappie channel-catfish blue-catfish carp trout", about: "In Lakeside, with a campground. Trout get added in winter and catfish in summer.", page: `${REPORTS}6/lake-jennings.php`, label: "right" },
  "santee": { name: "Santee Lakes", who: "largemouth bluegill channel-catfish carp trout", about: "A chain of small park lakes. Trout get added in winter and catfish in summer.", rule: "You need the park\u2019s own permit.", page: `${REPORTS}134/santee-lakes.php`, label: "left" },
  "loveland": { name: "Loveland", who: "largemouth bluegill crappie channel-catfish", about: "In the hills near Alpine. You fish from a marked stretch of shore.", open: "Every day.", page: `${REPORTS}399/loveland-reservoir.php`, label: "right" },
  "murray": { name: "Lake Murray", who: `largemouth ${SUNFISH} ${CATFISH} crappie carp trout`, usual: true, eat: { bluegill: [5, 5], largemouth: [2, 6], "channel-catfish": [1, 2] }, advice: `${OEHHA}advisories/murray-reservoir`,
    about: "An easygoing city lake next to La Mesa, with a paved path along the water.", open: "Every day.", page: `${CITY}murray-reservoir`, label: "right" },
  "chollas": { name: "Chollas Lake", who: "largemouth bluegill channel-catfish trout", about: "Just for kids: only anglers 15 and under can fish here, and it\u2019s free. Trout get added in winter and catfish in summer.", page: "https://sandiego.gov/park-and-recreation/centers/recctr/chollas", label: "right" },
  "sweetwater": { name: "Sweetwater Reservoir", who: "largemouth bluegill redear crappie channel-catfish bullhead carp", about: "Near Spring Valley and Bonita. You fish from the shore.", open: "Friday to Monday.", page: "https://www.sweetwater.org/258/Sweetwater-Reservoir", label: "left" },
  "barrett": { name: "Barrett Lake", who: "largemouth bluegill crappie bullhead", about: "Locked away in the back country and famous for wild numbers of bass. You have to book a spot.", open: "About May to September, Wednesday, Saturday and Sunday.", rule: "Every fish goes back. Lures only, with barbless hooks.", page: `${CITY}barrett-reservoir`, label: "left" },
  "morena": { name: "Lake Morena", who: "largemouth bluegill crappie channel-catfish carp trout", eat: { largemouth: [0, 1], carp: [1, 2], crappie: [1, 2] }, advice: `${OEHHA}advisories/lake-morena`,
    about: "High in the back country, with a big county campground.", page: "https://www.sdparks.org/content/sdparks/en/park-pages/LakeMorena/fishing.html", label: "above" },
  "upper-otay": { name: "Upper Otay", who: "largemouth bluegill crappie bullhead", about: "A small, weedy pond above the big lake. You walk in.", open: "Wednesday, Saturday and Sunday.", rule: "Every fish goes back. Lures only, with barbless hooks.", page: `${CITY}upper-otay-reservoir`, label: "above", small: "right" },
  "lower-otay": { name: "Lower Otay", who: `largemouth ${SUNFISH} ${CATFISH} crappie carp`, usual: true, about: "A big bass lake by Chula Vista. The boat ramp closes when the water\u2019s low.", open: "Wednesday, Saturday and Sunday.", page: `${CITY}lower-otay-reservoir`, label: "right", small: "left" },
};
// closed: the rule book shuts all or part of it. A "?" on a fish means the last word on it is old. where: the heading over its fish. none: said instead when
// there's no fish list. at: where its name goes on the chart, and how much it's tilted.
// A river the rule book doesn't name is closed if ocean fish can swim up it (section 7.00). Above a big dam the general stream season applies (section 5.85).
const RULES = "https://nrm.dfg.ca.gov/FileHandler.ashx?DocumentID=209090";
const RIVERS = {
  "santa-margarita": { name: "Santa Margarita River", who: "", closed: "Closed all year", about: "Closed to fishing below Interstate 15, to protect the rare trout that swim up from the ocean. It runs from Temecula down to the sea at Camp Pendleton.", at: [868, 215, -60] },
  "san-luis-rey": { name: "San Luis Rey River", who: "trout!", closed: "Closed all year", about: "The river itself is closed. Only its West Fork, a small creek up on Palomar Mountain, is open.", rule: "West Fork: lures only, up to 2 trout a day.", at: [1240, 222, 0] },
  "san-diego-river": { name: "San Diego River", who: "largemouth bluegill green-sunfish crappie bullhead carp channel-catfish", closed: "Ask before you fish", about: "It runs from the mountains through Santee and Mission Valley to Ocean Beach. These fish live in it, but the state\u2019s rule book closes any river ocean fish can swim up unless it names it, and it doesn\u2019t name this one. Call the state\u2019s South Coast office first: <a href=\"tel:+18584674201\">858-467-4201</a>.", at: [1120, 1262, -14] },
  "sweetwater-river": { name: "Sweetwater River", who: "trout!", about: "Upstream in the Cuyamaca mountains it holds a few wild trout. Drought has been hard on them.", rule: "Open all year above Sweetwater Reservoir. Lures only, up to 2 trout a day.", at: [1668, 1432, -22] },
  "boulder-creek": { name: "Boulder Creek", who: "trout!", about: "A steep little creek that drops from Lake Cuyamaca to El Capitan. A few wild trout, and a long walk to reach them.", rule: "Open all year above El Capitan. Lures only, up to 2 trout a day.", at: [1965, 905, 0] },
  "san-dieguito": { name: "San Dieguito River", who: "", closed: "Closed below Lake Hodges", about: "It starts in the hills past Ramona, fills Lake Hodges and meets the ocean at Del Mar. When biologists checked below the lake in 2002, it was dry.", none: "No fish list for this one turned up that\u2019s worth trusting.",
    rule: "Above the lake it\u2019s open. From mid-November to late April it\u2019s lures with barbless hooks only.", at: [1492, 726, 0] },
  "otay-river": { name: "Otay River", who: "largemouth bluegill", where: "In its ponds", closed: "The river is closed, but its ponds aren\u2019t", about: "It runs from Lower Otay to the south end of San Diego Bay. The park along it has three ponds where you can fish: Hollister, Fenton and Le May.", rule: "No boats or float tubes.",
    page: "https://www.sandiego.gov/sites/default/files/legacy/park-and-recreation/pdf/OVRPmapWebView.pdf", at: [1392, 1752, 0] },
  "tijuana-river": { name: "Tijuana River", who: "", closed: "Stay out of this one", about: "It comes in from Mexico and meets the ocean by Imperial Beach. It often carries raw sewage, and the county warns that touching the water can make you sick. It\u2019s closed to fishing too.",
    page: "https://www.sandiegocounty.gov/content/sdc/hhsa/programs/phs/community_epidemiology/south-region-health-concerns/about-contaminated-water.html", at: [1478, 1804, 0] },
  "cedar-creek": { name: "Cedar Creek", who: "trout?", about: "It drops out of the hills by Julian, over Cedar Creek Falls and into the San Diego River. In 2008 a local naturalist said a few trout lived here. Nothing newer turned up.",
    rule: "Open late April to mid-November, up to 5 trout a day. The rest of the year it\u2019s lures with barbless hooks, and every trout goes back. You need a permit to visit the falls.", page: "https://www.recreation.gov/permits/234735", at: [2010, 790, 0] },
  "pine-valley-creek": { name: "Pine Valley Creek", who: "trout?", about: "It runs from the Laguna Mountains through Pine Valley to Barrett Lake. In 2008 a local naturalist knew of trout up to 21 inches long here. Nothing newer turned up.", rule: "Open all year above Barrett Lake. Lures only, up to 2 trout a day.", at: [1838, 1446, 0] },
  "cottonwood-creek": { name: "Cottonwood Creek", who: "trout?", about: "It links Lake Morena to Barrett Lake, then runs down to the border. The state found trout between the two lakes in 1946, and more were added in 1999 and 2003. Nothing newer turned up.",
    rule: "Above Barrett Lake it\u2019s open late April to mid-November, up to 5 trout a day. The rest of the year it\u2019s lures with barbless hooks, and every trout goes back. Below Barrett it isn\u2019t clear, so ask the state first: <a href=\"tel:+18584674201\">858-467-4201</a>.", at: [2086, 1662, 0] },
  "kitchen-creek": { name: "Kitchen Creek", who: "trout?", about: "A small creek that comes off the Laguna Mountains toward Lake Morena. A local trout group added some in 1999. Nothing newer turned up.", rule: "Open all year above Lake Morena. Lures only, up to 2 trout a day.", at: [2388, 1348, 0, "end"] },
};
const LAKE_FISH = { trout: "rainbow-trout" };
const wholives = (place) => place.who.split(" ").filter(Boolean).map((id) => ({ id: LAKE_FISH[id.replace(/[!?]/, "")] ?? id, winter: id === "trout", maybe: id.endsWith("?") }));
const COLD = months(11, 4); // When lakes add trout

// ---- The switch ----
const COAST_GUIDE = `${OEHHA}advisories/statewide-advisory-eating-fish-california-coastal-locations-without-site-specific-advice`;
const LAKE_GUIDE = "https://www.oehha.ca.gov/advisories/statewide-advisory-eating-fish-californias-lakes-and-reservoirs-without-site-specific";
const COUNT = ["none", "one serving", "two", "three", "four", "five", "six", "seven"];
function servings([kids, others]) {
  if (!kids) return others ? "Not for kids or women 18 to 49. For everyone else, one serving a week at most." : "Don\u2019t. The state says nobody should eat it.";
  return kids === others ? `Up to ${COUNT[kids]}${kids > 1 ? " servings" : ""} a week for anyone.` : `Kids and women 18 to 49: ${COUNT[kids]}${kids > 1 ? " servings" : ""} a week. Everyone else: up to ${COUNT[others]}.`;
}
const HAND = "A serving is about the size and thickness of your hand.";
const WATERS = {
  bay: {
    name: "The bay", heading: "What\u2019s likely in the bay", title: "Fishes of San Diego Bay", stamp: ["SAN DIEGO BAY", "CALIFORNIA"], see: "See it on the bay chart", at: "in the bay",
    fish: FISH.filter((f) => BAY_HAUNTS[f.id]),
    eating: (f) => EATING[f.eat], marks: {},
    advice: `From the state\u2019s <a href="https://oehha.ca.gov/fish/advisories/san-diego-bay">San Diego Bay fish advice</a>. It covers chemicals that build up in fish here, so read it before you cook one. ${HAND}`,
  },
  coast: {
    name: "The coast", heading: "What\u2019s likely along the coast", title: "Fishes of the San\u00a0Diego\u00a0Coast", stamp: ["SAN DIEGO COAST", "CALIFORNIA"], see: "See it on the coast chart", at: "on the coast",
    fish: FISH.filter((f) => COAST_HAUNTS[f.id]).map((f) => { const [, , eat = f.eat, where = f.where, more = {}] = COAST_HAUNTS[f.id]; return { ...f, eat, where, ...more }; }),
    eating: (f) => (Array.isArray(f.eat) ? (f.from ? `From ${f.from}: ${servings(f.eat).replace(/^(Kids|Up|Not)/, (w) => w.toLowerCase())}` : servings(f.eat)) : f.eat === "no" ? EATING.no : `The state\u2019s <a href="${COAST_GUIDE}">guide for the coast</a> has no advice for this one.`),
    marks: { fine: ["OK to eat", "At least once a week, kids too"], unlisted: ["No advice for it", "The state\u2019s coast guide leaves this one out"] },
    advice: `From the state\u2019s <a href="${COAST_GUIDE}">guide for the whole coast</a> and its <a href="${OEHHA}advisories/mission-bay">Mission Bay advice</a>. They cover chemicals that build up in fish. ${HAND}`,
    end: `Seasons are a rough guide from local fishing sources. Before you keep anything, check the current <a href="https://wildlife.ca.gov/Fishing/Ocean/Regulations/Fishing-Map/Southern">size and bag limits</a>
      and <a href="https://wildlife.ca.gov/Conservation/Marine/MPAs/Network/Southern-California">no-fishing areas</a>. If you\u2019re 16 or older you need a state fishing license, except on a public pier.
      See what the boats are catching at <a href="https://www.sandiegofishreports.com/">San Diego Fish Reports</a>.`,
    credit: `A rough guide, since fish go where they like and nobody counts them out here. It follows <a href="https://www.pierfishing.com/">pier</a> and surf fishing guides. The waves, rocks and harbors are drawn bigger than life so you can see them.
      Kelp from the state\u2019s <a href="https://wildlife.ca.gov/Conservation/Marine/Kelp/Aerial-Kelp-Surveys">aerial surveys</a>, 2014 to 2016. Depths: NOAA. Coastline &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.`,
  },
  fresh: {
    name: "Lakes and rivers", heading: "What\u2019s likely in the lakes and rivers", title: "Fishes of the Lakes\u00a0and\u00a0Rivers", stamp: ["LAKES AND RIVERS", "SAN DIEGO COUNTY"], see: "See its lakes on the chart", at: "in the lakes",
    fish: (() => { const all = new Set([...Object.values(LAKES), ...Object.values(RIVERS)].flatMap((p) => wholives(p).map((w) => w.id))); return FISH.filter((f) => all.has(f.id)); })(),
    eating: (f) => (f.eat === "no" ? "You can\u2019t. It has to go back." : `${f.eat === "weekly" ? "Fine about once a week for anyone." : EATING.less} That\u2019s the state\u2019s <a href="${LAKE_GUIDE}">guide for all lakes</a>. A few lakes have their own advice, so tap yours on the chart.`),
    marks: { fine: ["OK to eat", "About once a week, kids too"], protected: ["Let it go", "Protected by law. It goes right back"] },
    advice: `From the state\u2019s <a href="${LAKE_GUIDE}">guide for all lakes</a>. It\u2019s about mercury, which builds up in fish. Some lakes were tested on their own, and their numbers are on the chart. ${HAND}`,
    end: `Seasons are a rough guide from local fishing sources. Before you go, check the <a href="${RULES}">freshwater rule book</a> and the lake\u2019s own page, since open days, ramps and fees change. If you\u2019re 16 or older you need a state
      fishing license, except at Dixon Lake and Lake Poway, and most lakes sell their own permit too. The state posts <a href="https://nrm.dfg.ca.gov/FishPlants/">when it adds trout</a>, and <a href="${REPORTS}">San Diego Fish Reports</a> has the latest catches.`,
    credit: `Who lives where comes from each lake\u2019s own page and <a href="${REPORTS}">San Diego Fish Reports</a>. Open days are from 2026. Some creeks have no recent fish list, and their cards say so. Lakes and rivers &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.`,
  },
};
