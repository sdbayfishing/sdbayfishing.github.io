// Ships and the odd sea creature out in open water, like the drawings on an old chart. A new scatter every visit.
// They're for the wide view: a couple at a time, and a new one only when you move to empty water. Zoom in to read the chart
// and they get out of your way, first the creatures, then the ships. The ones you've passed stay where they were.
const CAST = { // Width on screen, then height as a share of it
  galleon: [150, 0.87], clipper: [124, 1.19], junk: [136, 0.92], dhow: [130, 0.98], lugger: [116, 1.27], felucca: [150, 0.75], galley: [146, 0.64], sloop: [112, 1.08],
  kraken: [128, 1.05], squid: [164, 0.5], swordfish: [170, 0.43], shark: [164, 0.43], narwhal: [160, 0.71],
};
const CREATURES = ["kraken", "squid", "swordfish", "shark", "narwhal"];
const afloat = []; // Everything placed so far, oldest first
const herd = L.layerGroup().addTo(sea);
let search = null;
const shipsOn = $("beasts");

sea.createPane("beasts").style.zIndex = 430; // Above the weather, below the marks

const shoreBoxes = LAND.map((ring) => ({ ring, box: L.latLngBounds(ring) }));
const dry = (p) => shoreBoxes.some(({ ring, box }) => box.contains(p) && insideRing([p.lat, p.lng], ring));
const sizeOf = (name) => {
  const width = CAST[name][0] * Math.min(1, Math.max(0.55, sea.getSize().x / 640)); // Smaller on a phone
  return [width, width * CAST[name][1]];
};

// Open water only: no shore, marked spot or place name underneath, and well away from the others.
function roomFor(at, name, others) {
  const [w, h] = sizeOf(name).map((size) => size / 2 + 6);
  const zoom = sea.getZoom(), p = sea.project(at), apart = 0.36 * Math.max(sea.getSize().x, sea.getSize().y);
  const clear = (other, x, y) => { const q = sea.project(other); return Math.abs(q.x - p.x) > x || Math.abs(q.y - p.y) > y; };
  if (dry(at) || !others.every((o) => sea.project(o.at).distanceTo(p) > apart)) return false;
  if (!allSpots().every((s) => clear(s.at, w + 16, h + 16))) return false;
  if (!PLACES.every(([, lat, lon, from]) => from > zoom || clear([lat, lon], w + 50, h + 8))) return false;
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) if (dry(sea.unproject([p.x + (w * i) / 3, p.y + (h * j) / 2]))) return false;
  return true;
}

const LEAVE = 11, CLEAR = 12.5; // Zoomed in past the first, one ship at most and nothing new. Past the second, just the chart.
const welcome = (drawing, shown) => shipsOn.checked && (sea.getZoom() <= LEAVE || (sea.getZoom() <= CLEAR && !shown.length && !isCreature(drawing)));
const inView = () => afloat.filter((drawing) => drawing.marker && sea.getBounds().contains(drawing.at));
const isCreature = ({ name }) => CREATURES.includes(name);

// Would a drawing here come up behind the compass, the buttons, the scale or the credits?
function underButtons(x, y, w, h) {
  const chart = sea.getContainer(), map = chart.getBoundingClientRect();
  return [...chart.parentElement.querySelectorAll(".leaflet-control, .chart-rose")].some((control) => {
    const box = control.getBoundingClientRect();
    return Math.abs(box.x + box.width / 2 - map.x - x) < (box.width + w) / 2 && Math.abs(box.y + box.height / 2 - map.y - y) < (box.height + h) / 2;
  });
}

// Try one random place for one more drawing.
function launchOne() {
  const seen = inView();
  // Ships come first, and there's one creature at most
  const creature = seen.some((d) => !isCreature(d)) && !seen.some(isCreature) && Math.random() < 0.5;
  const recent = afloat.slice(-5).map((d) => d.name);
  const names = Object.keys(CAST).filter((name) => CREATURES.includes(name) === creature && !recent.includes(name));
  const name = names[Math.floor(Math.random() * names.length)];
  const [w, h] = sizeOf(name), size = sea.getSize();
  const x = between(w / 2, size.x - w / 2), y = between(h / 2, size.y - h / 2), at = sea.containerPointToLatLng([x, y]);
  if (!underButtons(x, y, w, h) && roomFor(at, name, afloat.filter((d) => d.marker))) afloat.push({ name, at });
}

// Show the drawings that still have room at this zoom, and hide the rest.
function settle() {
  const near = sea.getBounds().pad(0.3), shown = [];
  for (const drawing of afloat) {
    if (welcome(drawing, shown) && near.contains(drawing.at) && roomFor(drawing.at, drawing.name, shown)) {
      shown.push(drawing);
      drawing.marker ??= L.marker(drawing.at, { pane: "beasts", interactive: false, keyboard: false, icon: L.divIcon({ className: "beast", iconSize: sizeOf(drawing.name),
        html: `<img src="art/${drawing.name}.webp" alt="" style="--beat:${between(6, 10).toFixed(1)}s">${isCreature(drawing) ? ZZZ : ""}` }) }).addTo(herd);
    } else { drawing.marker?.remove(); drawing.marker = null; }
  }
}

// Finding open water takes a moment, so it's spread over a few frames to keep the map smooth.
function release(tries = 400) {
  cancelAnimationFrame(search);
  const until = performance.now() + 5, enough = !shipsOn.checked || sea.getZoom() > LEAVE ? 0 : sea.getZoom() < 10 ? 3 : 2;
  settle();
  while (tries-- > 0 && inView().length < enough) {
    if (performance.now() > until) { search = requestAnimationFrame(() => release(tries)); return; }
    const before = afloat.length;
    launchOne();
    if (afloat.length > before) settle();
  }
}
try { shipsOn.checked = localStorage.getItem("no-beasts") !== "yes"; } catch { /* They just start out on. */ }
shipsOn.onchange = () => { try { localStorage.setItem("no-beasts", shipsOn.checked ? "" : "yes"); } catch { /* It just won't be remembered. */ } release(); };
release();
sea.on("moveend", () => release());
sea.on("resize", () => { herd.clearLayers(); afloat.length = 0; release(); });
