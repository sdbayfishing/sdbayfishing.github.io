// "Where they hang out": old charts that shade in where the fish you're looking at spends its time. Tap a part of the chart instead and
// it lists who's there this month. There's one for the bay, one for the coast, and one for the lakes and rivers.
// Who lives where is in waters.js. The shapes are in bay.js, shore.js and lakes.js. plate.js tells it which fish and which water.
const Haunts = (() => {
  const map = $("haunt-map"), notes = $("haunt-notes"), jump = $("haunt-jump");
  const frame = map.parentElement;
  let tight = false, small = false; // tight: the notes sit under the chart, so it can lose some empty ocean. small: phone size, so fewer names.
  let fish = null, area = null, water = "bay", chart = null, month = 1, pick = () => {}, about = () => [], sail = () => {};

  const path = (d, more = "") => `<path d="${d}" fill-rule="evenodd" ${more}/>`;
  const listed = (names) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  const capital = (text) => text[0].toUpperCase() + text.slice(1);
  const lower = (name) => name.replace(/^(?!California|Pacific|Cortez)[A-Z]/, (c) => c.toLowerCase());
  const picture = (f) => `<img src="art/fish/${f.id}.webp" width="640" height="${Math.round(640 / f.shape)}" alt="" loading="lazy" decoding="async">`;
  const swatch = (inside) => `<svg class="swatch" viewBox="0 0 76 48" aria-hidden="true">${inside}</svg>`;
  const backTo = () => `<button type="button" class="back">Back to the ${lower(fish.name)}</button>`;
  const spotOn = ({ wide, tall, west, east, north, south }) => ([lat, lon]) => [((lon - west) / (east - west)) * wide, ((north - lat) / (north - south)) * tall];
  const INKS = `<defs>
      <pattern id="ink-land" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V15" stroke="#1b1812" stroke-opacity=".3" stroke-width="2.6"/></pattern>
      <pattern id="ink-grass" width="42" height="34" patternUnits="userSpaceOnUse"><path fill="none" stroke="#33431f" stroke-width="3.2" stroke-linecap="round" d="M8 28q3-11-2-20M13 28q0-13 5-21M18 28q0-8 7-12M31 15q2-6-1-11M35 15q1-6 4-10"/></pattern>
      <pattern id="ink-flats" width="30" height="30" patternUnits="userSpaceOnUse"><g fill="#1b1812" fill-opacity=".55"><circle cx="5" cy="6" r="2.3"/><circle cx="20" cy="13" r="2.3"/><circle cx="10" cy="23" r="2.3"/><circle cx="26" cy="27" r="2.3"/></g></pattern>
      <pattern id="ink-rocks" width="34" height="34" patternUnits="userSpaceOnUse"><path stroke="#1b1812" stroke-opacity=".7" stroke-width="3" d="M9 3v12M3 9h12M26 19v12M20 25h12"/></pattern>
      <pattern id="ink-surf" width="34" height="18" patternUnits="userSpaceOnUse"><path fill="none" stroke="#1b1812" stroke-opacity=".62" stroke-width="2.6" d="M-1 7q9 8 18 0t18 0M-18 16q9 8 18 0t18 0 18 0"/></pattern>
      <pattern id="ink-kelp" width="26" height="40" patternUnits="userSpaceOnUse"><path fill="none" stroke="#33431f" stroke-width="3" stroke-linecap="round" d="M7 38q-5-10 0-19T7 1M7 28l6-5M7 14l-6-5M20 20q4-9 0-18M20 40q-4-8 0-18M20 11l5-4M20 30l-6-4"/></pattern>
      <pattern id="ink-edge" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0V11M11 11V22" stroke="#1b1812" stroke-opacity=".5" stroke-width="2.6"/></pattern>
      <pattern id="ink-quiet" width="40" height="20" patternUnits="userSpaceOnUse"><path fill="none" stroke="#1b1812" stroke-opacity=".5" stroke-width="2.6" d="M2 6h20M22 16h16"/></pattern>
    </defs>`;
  const shoreline = (land) => `<g class="lining" fill="none" stroke-linejoin="round">${[46, 30, 15].map((w) => `${path(land, `stroke="#1b1812" stroke-opacity=".5" stroke-width="${w + 3}"`)}${path(land, `stroke="#e6dbb5" stroke-width="${w}"`)}`).join("")}</g>`;
  const inked = (land, line = 4.5) => `${path(land, 'fill="#d3c392"')}${path(land, `fill="url(#ink-land)" stroke="#1b1812" stroke-width="${line}"`)}`;
  const pier = ([name, , side], spot, full) => { const [x, y] = spot(SPOTS.find((s) => s.name === name).at); return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><circle/><text text-anchor="${side}" class="${side}">${full ? name : name.replace(" Pier", "")}</text></g>`; };
  const tapped = (key, says, inside) => `<g role="button" tabindex="0" data-area="${key}" aria-label="${says}">${inside}</g>`;

  // ======== The bay and the coast ======== Both are cut into parts, and a fish has a level in each: 3 plenty, 2 some, 1 a few, 0 none known.
  const WORDS = ["None known", "A few", "Some", "Plenty"];
  function parted({ box, narrowed, says, areas, order, shapes, places, piers, scene, credit, table, words, seasonal, extras = () => "", advice = {} }) {
    const level = (f, key) => Number(table[f.id]?.[0][order.indexOf(key)] ?? 0), keys = [...order];
    const inside = (letter, key) => (letter === "o" ? shapes.areas[key] : shapes.places[places[letter][0]]?.[key] ?? "");
    const spread = (letters, key) => letters.map((p) => inside(p, key)).join("") || shapes.places.surf?.[key] || shapes.places.quiet?.[key] || ""; // None of its spots here? Then along the beach.
    return {
      box, narrowed, says, scene: () => scene.call({ areas, piers }),
      choices: () => Object.entries(areas).map(([key, a]) => [key, a.title]),
      mark(f) { // Shades the chart for one fish
        const letters = [...table[f.id][1]], here = keys.filter((key) => level(f, key));
        map.querySelector(".wash").innerHTML = here.map((key, i) => `<g class="level-${level(f, key)}" style="--wait:${i * 90}ms">${path(spread(letters, key))}</g>`).join("");
        map.querySelector(".words").innerHTML = here.map((key, i) => { const [x, y, side = "middle"] = areas[key].at; return `<text class="level-${level(f, key)}" x="${x}" y="${y}" text-anchor="${side}" style="--wait:${i * 90 + 250}ms">${WORDS[level(f, key)]}</text>`; }).join("");
      },
      tell(f) {
        const at = (n) => keys.filter((key) => level(f, key) === n), most = Math.max(...keys.map((key) => level(f, key)));
        const near = piers.filter(([, key]) => level(f, key) >= Math.min(2, most)).map(([name]) => name.replace(" Pier", ""));
        return `<div class="haunt-fish"><h4>${f.name}</h4>${picture(f)}</div>
          <dl>${[3, 2, 1].filter((n) => at(n).length).map((n) => `<dt class="level-${n}">${WORDS[n]}</dt><dd>${capital(listed(at(n).map((key) => areas[key].name)))}</dd>`).join("")}</dl>
          <ul class="look">${[...table[f.id][1]].map((p) => `<li>${swatch(places[p][2])}${places[p][1]}</li>`).join("")}</ul>
          ${near.length ? `<p><b>Piers in those parts:</b> ${listed(near)}.</p>` : ""}
          <p class="know">${credit(f)} ${words}</p>`;
      },
      flag(key) { map.querySelector(".wash").innerHTML = `<g class="level-2">${path(shapes.areas[key])}</g>`; map.querySelector(".words").innerHTML = ""; },
      list(key) {
        // Out on the coast, a fish that's out of season counts for one less
        const now = (f) => { const n = level(f, key); return n > 1 && seasonal && f.best.length && !f.best.includes(month) ? n - 1 : n; };
        const a = areas[key], here = about().filter((f) => level(f, key)), of = (n) => here.filter((f) => now(f) === n);
        const line = (n) => of(n).length ? `<h5>${WORDS[n]}</h5><p class="others">${of(n).map((f, i, all) => `<span><button type="button" data-local="${f.id}">${f.name}</button>${i < all.length - 1 ? "," : ""}</span>`).join(" ")}</p>` : "";
        return `<h4>${a.title}</h4><p>${a.about}</p>
          ${of(3).length ? `<h5>Plenty this month</h5><ul class="locals">${of(3).map((f) => `<li><button type="button" data-local="${f.id}">${picture(f)}<span>${f.name}</span></button></li>`).join("")}</ul>` : ""}
          ${line(2)}${line(1)}${tested(advice[key])}${extras(key)}${backTo()}`;
      },
    };
  }
  // What the state worked out for one place, in servings a week
  const nameOf = (id) => (id === "bluegill" && water === "fresh" ? "Sunfish, all kinds" : FISH.find((f) => f.id === id).name);
  function tested(found) {
    if (!found) return "";
    const say = (n) => (n ? `${n}${found.least ? " or more" : ""}` : "none");
    return `<table class="servings"><thead><tr><th scope="col">Safe servings a week</th><th scope="col">Kids, women 18 to 49</th><th scope="col">Everyone else</th></tr></thead><tbody>${Object.entries(found.eat).map(([id, two]) => `<tr><th scope="row">${markIcon(markOf({ eat: two }))} ${nameOf(id)}</th>${two.map((n) => `<td>${say(n)}</td>`).join("")}</tr>`).join("")}</tbody></table>
      <p class="from-state">The state tested fish from right here. <a href="${found.page}">Its full advice</a></p>`;
  }

  const bay = parted({
    box: BAY_BOX, says: "Chart of San Diego Bay", order: "MNCBS", shapes: BAY_SHAPES, table: BAY_HAUNTS,
    areas: { // at: where its word goes on the chart
      M: { name: "the mouth", title: "The mouth of the bay", at: [410, 845], about: "Where the bay meets the ocean, below Point Loma. Rocky, deep and the clearest water." },
      N: { name: "the north bay", title: "The north bay", at: [560, 470], about: "Around Shelter Island and Harbor Island. Boat docks, rocks and eelgrass." },
      C: { name: "downtown and Coronado", title: "Downtown and Coronado", at: [1090, 455], about: "From the airport down to the bridge, with deep water and big piers." },
      B: { name: "below the bridge", title: "Below the bridge", at: [1500, 985], about: "From the bridge to National City. Shipyards on one side, grass and sand on the other." },
      S: { name: "the south bay", title: "The south bay", at: [1790, 1560], about: "Chula Vista to the salt ponds. Wide, warm and shallow." },
    },
    places: { // The letters in waters.js, the shapes they fill, what to call them, and the same marks as on the chart
      g: ["grass", "Eelgrass, the underwater meadows in the shallows", '<rect width="76" height="48" fill="url(#ink-grass)"/>'], f: ["flats", "Flats, shallow sand and mud", '<rect width="76" height="48" fill="url(#ink-flats)"/>'],
      c: ["channel", "The channel, the deep part ships use", '<rect width="76" height="48" fill="#5d6b5c" fill-opacity=".45"/>'], d: ["docks", "Docks and pilings", '<path fill="#1b1812" d="M0 10h60v8H0zM14 18h7v20h-7zM36 18h7v20h-7z"/>'],
      r: ["rocks", "Rocks along the shore", '<rect width="76" height="48" fill="url(#ink-rocks)"/>'], o: ["open", "Open water, always on the move", '<path fill="none" stroke="#1b1812" stroke-width="3.5" d="M0 18q9.5-10 19 0t19 0 19 0 19 0M0 34q9.5-10 19 0t19 0 19 0 19 0"/>'],
    },
    piers: [["Shelter Island Pier", "N", "start"], ["Embarcadero South Pier", "C", "start"], ["Coronado Ferry Landing Pier", "C", "end"], ["Pepper Park Pier", "B", "start"], ["Bayside Park Pier", "S", "start"]],
    words: "Tap a part of the bay to see who else is there.",
    credit(f) {
      const netted = BAY_HAUNTS[f.id][2];
      return netted >= 50 ? `Scientists netted ${netted.toLocaleString("en-US")} of these in four surveys of the bay, 2015 to 2022.` : f.id === "lobster" ? "The bay surveys only count fish, so this comes from local guides."
        : netted ? `The survey nets only caught ${netted}, so this leans on pier fishing guides.` : "The survey nets didn\u2019t catch any, so this comes from pier fishing guides.";
    },
    scene() {
      const everywhere = (place) => Object.values(BAY_SHAPES.places[place]).map((d) => path(d)).join("");
      const LAND = [["Point Loma", 200, 640, -74], ["Coronado", 890, 690, 0], ["Downtown", 1400, 330, 0], ["National City", 2020, 1050, 0], ["Chula Vista", 2110, 1500, 0], ["Silver Strand", 1465, 1400, 62]];
      return `${shoreline(BAY_SHAPES.land)}<g fill="#5d6b5c" fill-opacity=".24">${everywhere("channel")}</g>
        <g fill="url(#ink-flats)">${everywhere("flats")}</g><g fill="url(#ink-grass)">${everywhere("grass")}</g><g fill="url(#ink-rocks)">${everywhere("rocks")}</g>
        <g class="wash"></g><g>${inked(BAY_SHAPES.land)}${path(BAY_SHAPES.piers, 'fill="#1b1812"')}</g>
        <g class="bridge" fill="none"><path d="M1192 722Q1285 792 1350 712T1455 604" stroke="#1b1812" stroke-width="17"/><path d="M1192 722Q1285 792 1350 712T1455 604" stroke="#efe6c9" stroke-width="7"/></g>
        <g class="cuts" fill="none" stroke="#1b1812" stroke-width="3.5" stroke-dasharray="4 13" stroke-linecap="round">${path(Object.values(BAY_SHAPES.cuts).join(""))}</g>
        <g class="names">${LAND.map(([name, x, y, turn]) => `<text transform="translate(${x} ${y}) rotate(${turn})" text-anchor="middle">${name}</text>`).join("")}<text class="ocean" x="1290" y="1985" text-anchor="middle">Pacific Ocean</text><text class="small" x="1475" y="640">Coronado Bridge</text></g>
        <g class="parts">${Object.entries(this.areas).map(([key, a]) => tapped(key, `${a.title}: see who's there`, path(BAY_SHAPES.areas[key]))).join("")}</g>
        <g class="piers">${this.piers.map((p) => pier(p, spotOn(BAY_BOX))).join("")}</g><g class="words"></g>`;
    },
  });

  const MISSION = { page: "https://oehha.ca.gov/fish/advisories/mission-bay", eat: { "spotted-bass": [1, 3], "smoothhound": [1, 3], "yellowfin-croaker": [2, 5], "shiner-perch": [3, 3], "black-perch": [3, 7], "topsmelt": [6, 7], "turbot": [6, 7] } };
  const GUARDED = { // The protected areas in each stretch: ones with no fishing at all, then ones with special rules. Named as in coast.js, without the "State Marine ..." part.
    E: ["Batiquitos Lagoon", "San Elijo Lagoon", "Swami's"], D: ["San Diego-Scripps Coastal", "San Dieguito Lagoon"], J: ["Matlahuayl", "South La Jolla", "San Diego-Scripps Coastal"], Q: ["Famosa Slough"], L: ["Cabrillo"], I: ["Tijuana River Mouth"],
  };
  const guard = (name) => { const all = PROTECTED.filter((p) => p.name.startsWith(name)); return { name, url: all[0].url, closed: all.some((p) => p.closed), partly: all.some((p) => p.closed) && all.some((p) => !p.closed) }; };
  const coast = parted({
    box: SHORE_BOX, narrowed: "700 0 1495 2229", says: "Chart of the San Diego coast", order: "OEDJPQLI", shapes: SHORE_SHAPES, table: COAST_HAUNTS, seasonal: true, advice: { Q: MISSION },
    areas: { // sign: its name on the chart, in lines
      O: { name: "Oceanside", title: "Oceanside", sign: ["Oceanside"], at: [985, 190, "end"], about: "Wide sandy beaches, a long wooden pier and a small boat harbor." },
      E: { name: "Carlsbad to Encinitas", title: "Carlsbad to Encinitas", sign: ["Carlsbad to", "Encinitas"], at: [1210, 520, "end"], about: "Sandy beaches, with low reefs and patches of kelp just offshore." },
      D: { name: "Del Mar & Torrey Pines", title: "Del Mar and Torrey Pines", sign: ["Del Mar and", "Torrey Pines"], at: [1335, 930, "end"], about: "Long open beaches under tall cliffs, with hardly any reef." },
      J: { name: "La Jolla", title: "La Jolla", sign: ["La Jolla"], at: [1275, 1200, "end"], about: "Rocky shore, a big kelp forest, and a canyon that drops off close to land. A lot of it is protected, so check the lines." },
      P: { name: "Pacific & Mission Beach", title: "Pacific Beach and Mission Beach", sign: ["Pacific Beach and", "Mission Beach"], at: [1335, 1425, "end"], about: "Flat sandy beaches, with Crystal Pier in the middle." },
      Q: { name: "Mission Bay", title: "Mission Bay", sign: ["Mission Bay"], at: [1640, 1432, "start"], about: "Calm, warm and shallow, with eelgrass, docks and sandy bottom. Good for a first try." },
      L: { name: "Ocean Beach & Point Loma", title: "Ocean Beach and Point Loma", sign: ["Ocean Beach and", "Point Loma"], at: [1355, 1652, "end"], about: "Cliffs, reefs and one of the biggest kelp forests in California. Ocean Beach Pier has been closed since 2023, and the city plans to replace it." },
      I: { name: "Coronado & Imperial Beach", title: "Coronado and Imperial Beach", sign: ["Coronado and", "Imperial Beach"], at: [1650, 1975, "end"], about: "Wide beaches down to the Mexican border. Sewage from the Tijuana River often closes the water here, so check for beach closures first." },
    },
    places: {
      w: ["surf", "The waves, right off the sand", '<rect width="76" height="48" fill="url(#ink-surf)"/>'], r: ["rocks", "Rocky shore and shallow reefs", '<rect width="76" height="48" fill="url(#ink-rocks)"/>'],
      k: ["kelp", "Kelp, the tall underwater forests", '<rect width="76" height="48" fill="url(#ink-kelp)"/>'], e: ["edge", "Deeper bottom just outside the kelp", '<rect width="76" height="48" fill="url(#ink-edge)"/>'],
      o: ["open", "Open water, always on the move", '<path fill="none" stroke="#1b1812" stroke-width="3.5" d="M0 18q9.5-10 19 0t19 0 19 0 19 0M0 34q9.5-10 19 0t19 0 19 0 19 0"/>'],
      p: ["piers", "Around the piers", '<path fill="#1b1812" d="M0 10h60v8H0zM14 18h7v20h-7zM36 18h7v20h-7z"/>'], q: ["quiet", "Quiet water in Mission Bay and the harbor", '<rect width="76" height="48" fill="url(#ink-quiet)"/>'],
    },
    piers: [["Oceanside Pier", "O", "start"], ["Crystal Pier", "P", "start"], ["Imperial Beach Pier", "I", "start"]],
    words: "Tap a stretch of coast to see who else is there.",
    credit: () => "Nobody counts the fish out here, so this follows pier and surf fishing guides.",
    extras(key) {
      const all = (GUARDED[key] ?? []).map(guard), link = (p) => `<a href="${p.url}">${p.name}</a>`, shut = all.filter((p) => p.closed && !p.partly), some = all.filter((p) => !p.closed || p.partly);
      return all.length ? `<h5>Protected</h5><p>${shut.length ? `No fishing at ${listed(shut.map(link))}. ` : ""}${some.length ? `Special rules at ${listed(some.map(link))}, so check before you fish there.` : ""}</p>` : "";
    },
    scene() {
      const everywhere = (place) => Object.values(SHORE_SHAPES.places[place]).map((d) => path(d)).join("");
      const LAND = [["San Diego", 1880, 1570], ["Escondido", 1960, 400], ["Mexico", 2010, 2195]];
      const DEEP = [["60 feet deep", 1075, 300, 57], ["300 feet", 1190, 700, 66], ["1,200 feet", 742, 1110, 74], ["3,000 feet", 300, 830, 0]];
      return `<g class="deeps" fill="none" stroke="#1b1812" stroke-linejoin="round">${Object.values(SHORE_SHAPES.depths).map((d, i) => path(d, `stroke-width="${2.6 + i * 0.5}"`)).join("")}</g>
        ${shoreline(SHORE_SHAPES.land)}
        <g fill="url(#ink-surf)">${everywhere("surf")}</g><g fill="url(#ink-rocks)">${everywhere("rocks")}</g><g fill="url(#ink-edge)">${everywhere("edge")}</g><g fill="#6f7d45" fill-opacity=".3">${everywhere("kelp")}</g><g fill="url(#ink-kelp)">${everywhere("kelp")}</g><g fill="url(#ink-quiet)">${everywhere("quiet")}</g>
        <g class="wash"></g><g>${inked(SHORE_SHAPES.land, 3)}</g>
        <g class="edges" fill="none">${Object.entries(this.areas).map(([key]) => path(SHORE_SHAPES.areas[key])).join("")}</g>
        <g class="guarded">${Object.values(SHORE_SHAPES.protected).map((d) => path(d)).join("")}</g>
        <g class="border"><path d="M1818 2219L2200 2110"/></g>
        <g class="names">${LAND.map(([name, x, y]) => `<text x="${x}" y="${y}" text-anchor="middle">${name}</text>`).join("")}<text class="ocean" x="430" y="150" text-anchor="middle">Pacific Ocean</text></g>
        <g class="depth-names">${DEEP.map(([name, x, y, turn]) => `<text transform="translate(${x} ${y}) rotate(${turn})" text-anchor="middle">${name}</text>`).join("")}</g>
        <g class="parts">${Object.entries(this.areas).map(([key, a]) => tapped(key, `${a.title}: see who's there`, path(SHORE_SHAPES.areas[key]))).join("")}${tapped("bay", "San Diego Bay: open its own chart", path(SHORE_SHAPES.areas.Z))}</g>
        <g class="piers">${this.piers.map((p) => pier(p, spotOn(SHORE_BOX), true)).join("")}</g>
        <g class="signs">${Object.values(this.areas).map(({ sign, at: [x, y, side] }) => `<text text-anchor="${side}">${sign.map((line, i) => `<tspan x="${x}" ${i ? 'dy="1em"' : `y="${y}"`}>${line}</tspan>`).join("")}</text>`).join("")}<text text-anchor="start">${(tight ? ["San Diego", "Bay"] : ["San Diego Bay"]).map((line, i) => `<tspan x="1880" ${i ? 'dy="1em"' : 'y="1690"'}>${line}</tspan>`).join("")}<tspan class="aside-line" x="1880" dy="1.15em">${tight ? "Tap to open" : "Tap for its chart"}</tspan></text></g>
        <g class="words"></g>`;
    },
  });

  // ======== Lakes and rivers ======== Each one is its own place to tap. A fish either lives there or it doesn't, except trout, which most lakes only add in the cold months.
  const PLACES = { ...LAKES, ...RIVERS };
  const HILLS = [[33.363, -116.84, 1.25], [33.40, -116.97, 0.9], [33.30, -116.62, 1.15], [33.145, -116.605, 1.05], [32.947, -116.60, 1.3], [32.90, -116.50, 1.05], [32.83, -116.47, 1], [33.035, -116.965, 0.8], [32.955, -116.80, 0.9], [32.595, -116.84, 1.1], [32.70, -116.925, 0.8], [32.73, -116.62, 0.95], [33.21, -116.90, 0.9], [33.39, -117.20, 0.95], [33.40, -117.33, 1], [33.265, -117.13, 0.85], [33.07, -116.50, 1.1], [32.615, -116.49, 0.85], [33.21, -116.50, 1.1], [33.38, -116.55, 1.2]];
  const TOWNS = [["Oceanside", 33.20, -117.335], ["Escondido", 33.118, -117.10], ["Ramona", 33.045, -116.862], ["Julian", 33.075, -116.60], ["San Diego", 32.742, -117.155], ["El Cajon", 32.806, -116.93], ["Chula Vista", 32.625, -117.045], ["Alpine", 32.84, -116.70]];
  const inland = {
    box: LAKE_BOX, smaller: "850 60 1510 1790", says: "Chart of the county's lakes and rivers",
    choices: () => [["Lakes", Object.entries(LAKES)], ["Rivers and creeks", Object.entries(RIVERS)]].map(([group, all]) => [group, all.map(([key, p]) => [key, p.name]).sort((a, b) => a[1].localeCompare(b[1]))]),
    scene() {
      const across = (r) => { const half = r.name.length * 16.5 * Math.cos((r.at[2] * Math.PI) / 180) + 12; return r.at[3] ? Math.min(small ? 2350 : 2400, r.at[0]) : small ? Math.min(2360 - half, Math.max(850 + half, r.at[0])) : r.at[0]; }; // Keeps the whole name on a phone's chart
      const spot = spotOn(LAKE_BOX), side = { right: [17, 5, "start"], left: [-17, 5, "end"], above: [0, -16, "middle"] };
      return `${shoreline(LAKE_SHAPES.land)}<g>${path(LAKE_SHAPES.land, 'fill="#ddd0a3" stroke="#1b1812" stroke-width="4"')}${path(LAKE_SHAPES.mexico, 'fill="url(#ink-land)"')}</g>
        <g class="hills" fill="none" stroke="#1b1812" stroke-linecap="round" stroke-linejoin="round">${HILLS.map(([lat, lon, size]) => { const [x, y] = spot([lat, lon]); return `<path transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${size})" d="M-52 18C-38 6-32-6-20-20-12-32-6-38 2-40 12-34 16-22 26-12 36-2 42 8 58 18M2-40C-2-26 6-18 0-4M10-28C10-16 18-10 16 4M22-14C24-4 32 2 32 12M-10-26C-14-18-12-14-18-4"/>`; }).join("")}</g>
        <g class="water" fill="#4d6a66">${path(LAKE_SHAPES.others)}</g>
        <g class="names">${TOWNS.map(([name, lat, lon]) => { const [x, y] = spot([lat, lon]); return `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" text-anchor="middle">${name}</text>`; }).join("")}<text x="1500" y="1868" text-anchor="middle">Mexico</text><text class="ocean" x="300" y="330" text-anchor="middle">Pacific Ocean</text></g>
        <g class="rivers">${Object.entries(RIVERS).map(([key, r]) => tapped(key, `${r.name}: see who's there`, `${path(LAKE_SHAPES.rivers[key], 'class="reach"')}${path(LAKE_SHAPES.rivers[key], `class="line${r.closed ? " closed" : ""}${key.endsWith("creek") ? " creek" : ""}"`)}<text transform="translate(${across(r).toFixed(0)} ${r.at[1]}) rotate(${r.at[2]})" text-anchor="${r.at[3] ?? "middle"}">${r.name}</text>`)).join("")}</g>
        <g class="lakes">${Object.entries(LAKES).map(([key, l]) => { const [x, y] = LAKE_SHAPES.at[key], [dx, dy, anchor] = side[(small && l.small) || l.label]; return tapped(key, `${l.name}: see who's there`, `${LAKE_SHAPES.lakes[key] ? path(LAKE_SHAPES.lakes[key], 'class="shape"') : ""}<g transform="translate(${x} ${y})"><circle class="reach"/><circle class="ring"/><text text-anchor="${anchor}" style="--dx:${dx};--dy:${dy}">${l.name.replace(/^Lake /, "").replace(" Reservoir", "")}</text></g>`); }).join("")}</g>`;
    },
    // here: home all year. winter: trout time now. waiting: trout come back when it's cold. maybe: there once, but nobody has said so lately.
    how(key, f) { const one = wholives(PLACES[key]).find((w) => w.id === f.id); return !one ? null : one.maybe ? "maybe" : !one.winter ? "here" : COLD.includes(month) ? "winter" : "waiting"; },
    mark(f) { map.querySelectorAll("[data-area]").forEach((g) => { g.dataset.how = this.how(g.dataset.area, f) ?? "no"; }); },
    tell(f) {
      const at = (how, from) => Object.keys(from).filter((key) => this.how(key, f) === how), names = (keys) => keys.map((key) => `<button type="button" data-place="${key}">${PLACES[key].name}</button>`);
      const row = (word, keys) => keys.length ? `<dt>${word}</dt><dd>${names(keys).map((name, i, all) => `<span>${name}${i < all.length - 2 ? "," : i === all.length - 2 ? " and" : ""}</span>`).join(" ")}</dd>` : "", trout = f.id === "rainbow-trout";
      return `<div class="haunt-fish"><h4>${f.name}</h4>${picture(f)}</div>
        <dl class="places">${row(trout ? "Added about now" : "Lakes", at(trout ? "winter" : "here", LAKES))}${row("Back in winter", at("waiting", LAKES))}${row(trout ? "All year" : "", trout ? at("here", LAKES) : [])}${row("Rivers", at("here", RIVERS))}${row("Maybe still", at("maybe", RIVERS))}</dl>
        <p class="know">Tap a lake or a river for who\u2019s there, its rules and when it\u2019s open.${at("here", RIVERS).some((key) => RIVERS[key].closed) ? " A dashed river is closed, partly closed, or its rules aren\u2019t clear." : ""}</p>`;
    },
    flag(key) { map.querySelectorAll("[data-area]").forEach((g) => { g.dataset.how = g.dataset.area === key ? "here" : "other"; }); },
    list(key) {
      const p = PLACES[key], all = wholives(p).map((w) => ({ ...w, f: WATERS.fresh.fish.find((f) => f.id === w.id) })), later = (w) => w.winter && !COLD.includes(month), now = all.filter((w) => !later(w));
      const cards = (some) => `<ul class="locals">${some.map(({ f }) => `<li><button type="button" data-local="${f.id}">${picture(f)}<span>${f.name}</span></button></li>`).join("")}</ul>`;
      return `<h4>${p.name}</h4>${p.closed ? `<p class="shut">${p.closed}</p>` : ""}<p>${p.about}</p>
        ${p.open ? `<p><b>Usually open:</b> ${p.open}</p>` : ""}${p.rule ? `<p><b>Its own rules:</b> ${p.rule}</p>` : ""}
        ${now.length ? `<h5>${p.where ?? (now[0].maybe ? "Might still be there" : "Who\u2019s there")}</h5>${cards(now)}` : p.none ? `<p class="from-state">${p.none}</p>` : ""}${all.length > now.length ? `<h5>Back when it gets cold</h5>${cards(all.filter(later))}` : ""}
        ${p.usual ? `<p class="from-state">The city just says \u201csunfish\u201d and \u201ccatfish\u201d here, so these are its usual kinds.</p>` : ""}
        ${tested(p.eat && { eat: p.eat, page: p.advice, least: p.least })}
        ${p.page ? `<p><a href="${p.page}">More about ${p.name.endsWith("River") ? "the " : ""}${p.name}</a></p>` : `<p><a href="${RULES}">The state\u2019s freshwater rule book</a></p>`}${backTo()}`;
    },
  };

  const CHARTS = { bay, coast, fresh: inland };

  // ======== Showing them ========
  const press = () => { map.querySelectorAll("[data-area]").forEach((g) => g.setAttribute("aria-pressed", String(g.dataset.area === area))); jump.value = area ?? ""; };
  function unroll() { // Draws the current chart from scratch
    const { box, narrowed, smaller, says, scene } = chart, view = (tight && narrowed) || (small && smaller) || `0 0 ${box.wide} ${box.tall}`;
    map.className = `map-${water}`;
    map.innerHTML = `<svg viewBox="${view}" role="group" aria-label="${says}">${INKS}${scene()}</svg>`;
    lettering();
  }
  const lettering = () => map.style.setProperty("--u", map.firstElementChild ? map.firstElementChild.viewBox.baseVal.width / map.clientWidth : 2.25); // Lettering stays one size however big the chart is
  function choose(to) {
    water = to; chart = CHARTS[to]; area = null;
    unroll();
    const options = (all) => all.map(([key, name]) => `<option value="${key}">${name}</option>`).join(""), all = chart.choices();
    jump.innerHTML = `<option value="">${to === "fresh" ? "Pick a lake or river" : to === "coast" ? "Pick a stretch of coast" : "Pick a part of the bay"}</option>${Array.isArray(all[0][1]) ? all.map(([group, some]) => `<optgroup label="${group}">${options(some)}</optgroup>`).join("") : options(all)}`;
  }
  function showFish(f) { fish = f; area = null; chart.mark(f); press(); draw("haunt-notes", chart.tell(f)); }
  function showArea(key) { area = key; chart.flag(key); press(); draw("haunt-notes", chart.list(key)); }
  function tap(key) { pick(null); if (key === "bay") sail("bay"); else if (key === area) showFish(fish); else showArea(key); }

  map.addEventListener("click", (e) => { const g = e.target.closest("[data-area]"); if (g) tap(g.dataset.area); });
  map.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.dataset?.area) { e.preventDefault(); tap(e.target.dataset.area); } });
  jump.addEventListener("change", () => { pick(null); if (jump.value) showArea(jump.value); else showFish(fish); });
  notes.addEventListener("click", (e) => {
    const local = e.target.closest("[data-local]"), place = e.target.closest("[data-place]");
    if (local) pick(local.dataset.local); else if (place) tap(place.dataset.place); else if (e.target.closest(".back")) showFish(fish);
  });
  function fit() { // The chart's own width decides where the notes go
    const wide = frame.clientWidth, was = `${tight} ${small}`;
    if (!wide) return;
    tight = wide < 870; small = wide < 600;
    frame.classList.toggle("tight", tight); frame.classList.toggle("small", small);
    if (chart && fish && was !== `${tight} ${small}`) { unroll(); if (area) showArea(area); else showFish(fish); } else lettering();
  }
  fit();
  new ResizeObserver(fit).observe(frame);
  return {
    show: showFish, water: choose,
    turn: (to) => { month = to; }, // The month
    refresh: () => { if (area) showArea(area); else if (water === "fresh") showFish(fish); }, // After the month changed
    start: (onPick, aroundNow, onSail) => { pick = onPick; about = aroundNow; sail = onSail; },
  };
})();
