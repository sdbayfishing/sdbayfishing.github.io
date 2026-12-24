# Dead Reckoning

A sailing and fishing board for San Diego Bay, drawn like an old sailor's woodcut. It pulls together tides, wind, swell, sun, moon and weather warnings, then makes a simple call for each: go, maybe or stay home. The Chart Room maps public piers, ramps, reefs, wrecks, banks and buoys with radar, animated wind and waves, sea temperature and a five-day timeline. The fish guide covers the bay, the coast from Oceanside to the border, and the county's lakes and rivers.

![Skull moon rising from the sea behind a red-sailed sloop](art/emblem.svg)

## Run it

Open `index.html` in a browser. There is nothing to install and no API key.

## How it works

No framework and no build step. Each script has one job:

| File | Job |
| --- | --- |
| `config.js` | Location, wind limits and chart spots. Start here to make it yours. |
| `fishes.js` | 65 kinds of fish, rays, sharks and lobster: when, where, bait, size, rules and whether to eat them |
| `waters.js` | Who lives where in the three waters (the bay, the coast, the lakes and rivers), plus each lake's open days, rules and tested servings |
| `feeds.js` | Loads live data from NOAA and the National Weather Service |
| `sky.js` | Works out sun and moon times |
| `ratings.js` | Turns conditions into go, maybe or stay home |
| `app.js` | Draws the page |
| `report.js` | Fishing report and 24-hour fishing clock |
| `map.js` | Runs the Chart Room |
| `underlay.js` | A rough copy of the chart that sits behind the sharp one, so fast zooming never shows bare black |
| `basemap.js` | Colors for the detailed road map and the depth map |
| `layers.js` | Weather layers, moving lines and forecasts |
| `bedtime.js` | The "The fishes are sleeping" button: the page goes dark, lamps out, eyes shut, Z's up. `--night` in `style.css` sets how dark. |
| `lighthouse.js` | The lighthouse menu and its turning lamp |
| `topside.js` | The rippling warning banner, the emblem you can set spinning, and the live scenes under Sail and Fish |
| `critters.js` | The whale, crab, seahorse and flying fish that live on the ropes between sections |
| `beasts.js` | The ships and the odd sea creature on the chart. A couple turn up in new places on every visit, only in open water, and they clear out as you zoom in. There's a box to turn them off. |
| `plate.js` | The fish plate: months, search, stamps, and which fish is up next |
| `haunts.js` | "Where they hang out": three old-style charts, for the bay, the coast, and the lakes and rivers. Pick a fish to see its spots, or tap a place to see its fish. |
| `bay.js`, `shore.js`, `lakes.js` | The shapes on those charts |
| `rising.js` | The bubbles and jellyfish that rise behind the fish |
| `swim.js` | Bends the engravings so each fish swims the way its kind does, then winks. Needs WebGL2, and shows plain pictures without it. |
| `bodies.js` | Where each fish's eyes, back, belly and side fin sit on its drawing, and which way it swims |
| `coast.js` | Coastline and protected-area outlines |
| `depths.js` | How deep the water is, as bands, lines and single readings |
| `vendor/` | [Leaflet](https://leafletjs.com) 1.9.4 (BSD 2-Clause), [MapLibre GL JS](https://maplibre.org) 4.7.1 (BSD 3-Clause) and its Leaflet plugin (ISC). Full texts are in `vendor/LICENSES.txt`. |
| `tools/draw_art.py` | Draws the original artwork in `art/` |
| `tools/draw_scenes.py` | Draws the pier, kayak, bridge and the rest of the live scenes, and the lamp posts at the rope ends, lit and unlit |
| `tools/draw_flash.py` | Draws the sheet of nautical icons behind the page. `LINE` and `WASH` set how strongly it shows. |
| `tools/make_prints.py` | Turns old engravings into art for a dark page. Add names after the folder to redo only those. |
| `tools/make_fish.py` | Cuts fish out of old engravings and tints them like a hand-colored plate |
| `tools/make_sea.py` | Makes the kelp, seabed, jellyfish and title frame around the fish |
| `tools/make_davy.py` | Cuts Davy Jones into layers so he can rock, tints him and gives him a cigar |
| `tools/make_deep.py` | Cuts out and colors the oarfish and the sea devil on the way down to him |
| `tools/make_bay.py` | Builds `bay.js` from the eelgrass survey and map tiles |
| `tools/make_waters.py` | Builds `shore.js` and `lakes.js` from the state's kelp surveys and map tiles |
| `tools/shapes.py` | Reads map tiles and traces outlines for the two above |

**Sail** looks for at least two hours of daylight with enough wind and not too much. **Fish** scores the bite out of 100: up to 50 for moving water, 25 for low light, 15 for pressure and 10 for light wind. Moon times are shown but not scored. Weather warnings can lower either call, and tidal flood warnings only count around very high water. If wind data is missing, the board makes no call.

The fishing report shows what each part of the bite score gave and why. The weights are in `config.js`.

The two small scenes show the bay right now. The sloop heels with the measured wind, the sun or moon sits where the time of day puts it, the water climbs the pier with the real tide, and a better bite brings more fish.

Data comes from the [NOAA CO-OPS API](https://api.tidesandcurrents.noaa.gov/api/prod/) and the [National Weather Service API](https://www.weather.gov/documentation/services-web-api).

The Chart Room also uses:

- Coastline, ramps, piers and some wrecks: [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL
- Protected areas and artificial reefs: California Department of Fish and Wildlife
- Detailed map: [OpenFreeMap](https://openfreemap.org), from OpenStreetMap data
- Radar: [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu)
- Wind and wave maps: [Open-Meteo](https://open-meteo.com), CC BY 4.0, free for non-commercial use
- Water depth: NOAA's [Electronic Navigational Charts](https://encdirect.noaa.gov) and [global sea floor grid](https://www.ncei.noaa.gov/products/etopo-global-relief-model), public domain, simplified for drawing. Not for navigation.
- Public pier list: [California Department of Fish and Wildlife](https://wildlife.ca.gov/Fishing/Ocean/Beach-Fishing)

The fish guide for the bay comes from:

- Which kinds live here: the Port of San Diego's [2022 fish survey of the bay](https://pantheonstorage.blob.core.windows.net/environment/2022_Fisheries-Inventory-and-Utilization-of-San-Diego-Bay.pdf)
- Where, when and bait: Pier Fishing in California's pages for [Shelter Island](https://www.pierfishing.com/shelter-island-pier/), [Coronado Ferry Landing](https://www.pierfishing.com/the-old-ferry-landing-coronado/) and [Embarcadero Marina Park](https://www.pierfishing.com/embarcadero-marina-park-pier/)
- Size and bag limits: California's [2026 ocean sport fishing booklet](https://nrm.dfg.ca.gov/FileHandler.ashx?DocumentID=239985&inline). Rules change, so check the [current page](https://wildlife.ca.gov/Fishing/Ocean/Regulations/Fishing-Map/Southern) before you keep anything.
- Eating, and the five marks beside the names: the state's [San Diego Bay fish advisory](https://oehha.ca.gov/fish/advisories/san-diego-bay). Fish it doesn't list follow the [advice for the whole coast](https://oehha.ca.gov/fish/advisories/statewide-advisory-eating-fish-california-coastal-locations-without-site-specific-advice).
- Where they hang out: counts from the Port of San Diego's fish surveys of [2015](https://pantheonstorage.blob.core.windows.net/environment/2015-Fisheries-Inventory-and-Utilization-of-San-Diego-Bay-Sep-2015.pdf), [2016](https://pantheonstorage.blob.core.windows.net/environment/2016-El-Nino-Bay-Wide-Fish-Survey.pdf), [2019](https://www.oxy.edu/sites/default/files/assets/VRG/vrg_fish_report_2019_final.pdf) and [2022](https://pantheonstorage.blob.core.windows.net/environment/2022_Fisheries-Inventory-and-Utilization-of-San-Diego-Bay.pdf). The nets miss some kinds and never covered the mouth of the bay, so those follow the pier guides above and are a best guess. The chart says which is which.
- Eelgrass and depths on that chart: Naval Facilities Engineering Systems Command Southwest 2024. [San Diego Bay 2023 Eelgrass Inventory](https://pantheonstorage.blob.core.windows.net/environment/2023-San-Diego-Bay-Eelgrass-Inventory-report.pdf). Prepared by Merkel & Associates, Inc. Coast and piers are from OpenStreetMap.

For the coast:

- Where, when and bait: Pier Fishing in California's pages for [Oceanside](https://www.pierfishing.com/oceanside-pier/), [Oceanside Harbor](https://www.pierfishing.com/oceanside-small-craft-harbor-fishing-pier/), [Crystal Pier](https://www.pierfishing.com/crystal-pier/), [Ocean Beach](https://www.pierfishing.com/ocean-beach-pier/) and [Imperial Beach](https://www.pierfishing.com/imperial-beach-pier/), a guide to [Mission Bay](https://calflyfisher.com/destinations/san-diegos-mission-bay/), and the state's pages on [surf fish](https://wildlife.ca.gov/Conservation/Marine/Surf) and [grunion](https://www.wildlife.ca.gov/fishing/ocean/grunion). Nobody counts the fish out there, so how many live where is a best guess from those.
- Size and bag limits: the same 2026 ocean booklet, and the state's [2026 rockfish seasons](https://nrm.dfg.ca.gov/FileHandler.ashx?DocumentID=185058)
- Eating: the state's advice for [the whole coast](https://oehha.ca.gov/fish/advisories/statewide-advisory-eating-fish-california-coastal-locations-without-site-specific-advice) and [Mission Bay](https://oehha.ca.gov/fish/advisories/mission-bay)
- Kelp on the chart: the state's [aerial surveys](https://wildlife.ca.gov/Conservation/Marine/Kelp/Aerial-Kelp-Surveys), 2014 to 2016. Depths are NOAA's and the coastline is from OpenStreetMap.

For the lakes and rivers:

- Fish, open days and rules: each lake's own page (linked from its card on the chart), [San Diego Fish Reports](https://www.sandiegofishreports.com/lakes/) and the state's [2026 freshwater booklet](https://nrm.dfg.ca.gov/FileHandler.ashx?DocumentID=209090). Open days and fees change, so check before you drive out.
- Rivers: a [survey of the San Diego River](https://www.waterboards.ca.gov/sandiego/press_room/community_outreach/docs/R9_SDRiver_Fish.pdf) and a [history of trout in the county's creeks](http://www.cemar.org/ssrp/pdfs/SSRP_SanDiego.pdf). Four creeks have only old trout reports, from that history and a [local article on 1999 trout plants](https://www.sandiegoreader.com/news/2018/dec/17/waterfront-struggling-trout-while-ponds-dry-puddle/?page=all). Their cards say "might still be there." The San Dieguito River has no fish list worth trusting, and its card says so. The Otay River's ponds are from the [river park's map](https://www.sandiego.gov/sites/default/files/legacy/park-and-recreation/pdf/OVRPmapWebView.pdf), and the Tijuana River warning is from [the county](https://www.sandiegocounty.gov/content/sdc/hhsa/programs/phs/community_epidemiology/south-region-health-concerns/about-contaminated-water.html).
- Eating: the state's guides for [lakes](https://www.oehha.ca.gov/advisories/statewide-advisory-eating-fish-californias-lakes-and-reservoirs-without-site-specific) and [rivers](https://oehha.ca.gov/advisories/statewide-advisory-eating-fish-california-rivers-streams-and-creeks-without-site-specific), and its own tests at six lakes: Murray, Hodges, Henshaw, Morena, El Capitan and Cuyamaca
- Lakes and rivers on the chart are from OpenStreetMap

The fish were engraved between the 1880s and 1913 and are in the public domain. The colors and the eyes were added here. Eye colors are a best guess. Twenty-five show the exact kind, and the other cards name the close relative in the drawing. They come from:

- George Brown Goode's [*The Fisheries and Fishery Industries of the United States*](https://archive.org/details/fisheriesfisheryx01good), 1884, mostly drawn by H. L. Todd
- Jordan and Evermann's [*The Fishes of North and Middle America*](https://archive.org/details/fishesofnorthmid04jord), plates, 1900
- David Starr Jordan's [*A Guide to the Study of Fishes*](https://archive.org/details/guidetostudyoffi02jord), 1905
- Leon J. Cole's [*The German Carp in the United States*](https://archive.org/details/germancarpinunit00cole), for the carp
- Samuel Garman's [*The Plagiostomia*](https://archive.org/details/memoirsofmuseumo3602harv), 1913, for most of the sharks and rays
- A few more fisheries reports of the time, from the Freshwater and Marine Image Bank on [Wikimedia Commons](https://commons.wikimedia.org)

The sea around the fish is public domain too, with colors added here:

- Kelp and seabed: an engraving from Jules Verne's [*Twenty Thousand Leagues Under the Seas*](https://archive.org/details/twentythousandle1875vern), 1875 edition
- Title frame: François Collignon after Stefano della Bella, about 1640 to 1645, from [The Met](https://www.metmuseum.org/art/collection/search/397483)
- Giant kelp: William Henry Harvey's [*Phycologia Australica*](https://archive.org/details/phycologiaaustra04harv), volume 4
- Moon jelly and barrel jelly: Louis Figuier's [*The Ocean World*](https://archive.org/details/oceanworldbeingd00figuuoft), 1872
- Purple jelly: after Agassiz, from an article bound into a copy of [*Seaside Studies in Natural History*](https://archive.org/details/seasidestudiesin01agas), 1871

Davy Jones at the bottom of the page is John Tenniel's cartoon "Davy Jones's Locker" from [*Punch*, December 10, 1892](https://archive.org/details/sim_punch_1892-12-10_103_2683), in the public domain. The line under him is the original caption. The colors, the cigar and the speech balloon were added here.

The oarfish and the sea devil on the way down are from Goode and Bean's [*Oceanic Ichthyology*](https://archive.org/details/special-bulletin-oceanic-ichthyology_1895), 1895, plates CXVII and CXX, with colors added here.

The pictures beside the fish, after the harbor, are five more of Gustave Doré's plates for *The Rime of the Ancient Mariner*, from an [1876 edition](https://archive.org/details/bwb_C0-ACJ-179).

The other engravings are all public domain or CC0, from Wikimedia Commons:

- Octopus: *La Pieuvre*, wood engraving by Fortuné Louis Méaulle for Victor Hugo's *Toilers of the Sea*, 1880s
- Sailing ship: the frigate *Akbar*, by Joseph Swain after Edwin Weedon, 1859
- Fisherman with a pipe: *Visser uit Blankenberge*, 1841, Rijksmuseum
- The storm, sea serpents, ice, lookout, albatross, moonlit ship and harbor at the sides of wide screens: Gustave Doré's plates for Coleridge's *The Rime of the Ancient Mariner*, 1876
- Sperm whale: Encyclopædia Britannica, 1911
- Crab, seahorse, flying fish, the other ships and creatures on the chart, and the frigate at the bottom of the page: Pearson Scott Foresman archive

Everything else, including the lighthouse, diving helmet, ship's wheel, skull moon and the little fish under the pier, is original.

Marks you drop on the chart are saved in your browser only. Keep secret spots out of `config.js`, because that file is public.

## Roadmap

- [x] Tides and tide curve
- [x] Wind, swell, water temperature and warnings
- [x] Sail and fish ratings
- [x] Seven-day view
- [x] Chart Room with radar, wind, waves and spots
- [x] Fishing report, bite score and fishing clock
- [x] Detailed map with weather layers and timeline
- [x] Measured wind, barometer and visibility
- [x] Guide to 65 kinds of fish by month
- [x] Bedtime button
- [x] Charts of where each fish hangs out in the bay, along the coast and in the lakes, and marks for what's safe to eat
- [ ] Live buoy cards, fetched by GitHub Actions
- [ ] Private catch log
- [ ] Daily log of readings

The ratings are a planning aid. Do not use this for navigation.
