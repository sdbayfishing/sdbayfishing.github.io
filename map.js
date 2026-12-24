// The Chart Room: a hand-drawn sea chart with live radar, wind and waves on top.
const TYPES = { launch: "Launch ramp", pier: "Pier", light: "Lighthouse", wreck: "Wreck", reef: "Artificial reef", bank: "Offshore bank", buoy: "Weather buoy", mine: "Your mark" };
const FAR_TYPES = ["pier", "bank", "buoy", "light"]; // Still shown when zoomed out; the rest would pile up
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

const sea = L.map("sea-chart", { center: [32.69, -117.2], zoom: 11, zoomSnap: 0.5, maxZoom: 16, maxBounds: L.latLngBounds([[31.72, -120.58], [33.88, -116.02]]), maxBoundsViscosity: 1, renderer: L.svg({ padding: 0.6 }), scrollWheelZoom: false, zoomControl: false });
// You can zoom out until the chart fills the frame, and no further, so there's never a blank edge.
function fitChart() {
  sea.options.minZoom = 0;
  sea.setMinZoom(sea.getBoundsZoom(sea.options.maxBounds, true));
}
fitChart();
sea.on("resize", () => {
  fitChart();
  for (const layer of [drawn, harbor]) if (layer) layer.options.padding = overhang(sea);
});
L.control.zoom({ position: "topright" }).addTo(sea);
// Leaflet's scale bar knows miles and kilometers; sailors want nautical miles.
const NauticalScale = L.Control.Scale.extend({
  _updateImperial(meters) {
    const max = meters / 1852;
    const size = [50, 30, 20, 10, 5, 3, 2, 1, 0.5, 0.2, 0.1, 0.05].find((n) => n <= max) ?? 0.05;
    this._updateScale(this._iScale, `${size} nm`, size / max);
  },
});
new NauticalScale({ imperial: true, metric: false }).addTo(sea);
// Scrolling the page shouldn't zoom the chart until you've clicked into it.
sea.on("focus", () => sea.scrollWheelZoom.enable());
sea.on("blur", () => sea.scrollWheelZoom.disable());
sea.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, <a href="https://openfreemap.org">OpenFreeMap</a>');
for (const [name, z] of [["weather", 420], ["marks", 610]]) sea.createPane(name).style.zIndex = z;
sea.getPane("weather").style.pointerEvents = "none";

sea.createPane("under").style.zIndex = 140;
const underlay = new Underlay().addTo(sea);

// The hand-drawn chart. It sits underneath, so it also covers for the detailed map if that can't load.
sea.createPane("drawn").style.zIndex = 150;
const drawn = L.svg({ pane: "drawn", padding: overhang(sea) });
// Water lining: old engravers drew the shore again and again, fainter each time.
[[46, "far"], [44, "gap"], [33, "mid"], [31, "gap"], [21, "near"], [19, "gap"], [11, "close"], [8.5, "gap"]].forEach(([weight, cls]) =>
  L.polyline(LAND, { weight, className: `shore-${cls}`, interactive: false, smoothFactor: 1.5, pane: "drawn", renderer: drawn }).addTo(sea));
L.polygon(LAND, { weight: 2, className: "land", interactive: false, smoothFactor: 1, pane: "drawn", renderer: drawn }).addTo(sea);

let harbor = null;
let harborReady = false;
let mapStyle = "harbor";
try {
  harbor = L.maplibreGL({ style: harborStyle(), interactive: false, attributionControl: false, padding: overhang(sea) }); // The padding draws past the edges, so a drag never uncovers a blank strip
  harbor.on("add", () => harbor.getMaplibreMap().once("idle", () => { harborReady = true; $("room").classList.add("detailed"); drawLabels(); }));
} catch (error) { console.warn("Detailed map unavailable", error); }

// The depth map is the detailed map with its water swapped for colored depths.
function showDepths(on) {
  const map = harbor.getMaplibreMap();
  const apply = () => map.getStyle().layers.forEach(({ id }) => {
    // Lakes and channels nobody has sounded go gray, because black would read as deep
    if (id === "lakes" || id === "creeks") map.setPaintProperty(id, id === "lakes" ? "fill-color" : "line-color", on ? "#3b3a32" : "#0b0d0e");
    if (id.startsWith("depth-")) map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    if (id.startsWith("shore-") || id === "water-names") map.setLayoutProperty(id, "visibility", on ? "none" : "visible");
  });
  map.getLayer("land") ? apply() : map.once("style.load", apply);
}

// Repaint the rough copy to match whatever the sharp map is showing.
function paintUnder() {
  const layer = LAYERS[weather], data = layer && fields[layer.from]?.data;
  underlay.paint(mapStyle, layer, data && slice(data, layer.key, chartTime()));
}

function setStyle(name) {
  mapStyle = name;
  if (harbor) {
    try {
      if (name === "drawn") harbor.remove();
      else { harbor.addTo(sea); showDepths(name === "depths"); }
    } catch (error) { console.warn("Detailed map unavailable", error); harbor = null; }
  }
  if (name === "drawn") harborReady = false;
  $("room").classList.toggle("detailed", harborReady);
  paintUnder();
  $("room").classList.toggle("has-depths", name === "depths");
  drawLabels();
}

const protectedAreas = L.layerGroup(PROTECTED.map((area) => L.polygon(area.rings, { weight: 2, className: area.closed ? "no-take" : "limited" })
  .bindPopup(`<strong>${escapeHtml(area.name)}</strong><br>${area.closed ? "No fishing" : "Fishing is restricted"}. <a href="${escapeHtml(area.url || "https://wildlife.ca.gov/Conservation/Marine/MPAs")}">Official rules</a>`))).addTo(sea);

const labels = L.layerGroup().addTo(sea);
function drawLabels() {
  labels.clearLayers();
  if (mapStyle !== "drawn" && harborReady) return; // The detailed map has its own lettering
  for (const [name, lat, lon, from, kind = "shore"] of PLACES) {
    if (sea.getZoom() >= from) L.marker([lat, lon], { interactive: false, keyboard: false, pane: "marks", icon: L.divIcon({ className: `place place-${kind}`, html: `<span>${name}</span>`, iconSize: [0, 0] }) }).addTo(labels);
  }
}

// ---- Radar: the last 50 minutes, played as a loop ----
const FRAMES = [50, 40, 30, 20, 10, 0];
let weather = "wind";
let radar = [];
let frame = FRAMES.length - 1;
let playing = !REDUCED;
let radarBroken = false;

function loadRadar() {
  radar.forEach((layer) => layer.remove());
  radarBroken = false;
  const stamp = Math.floor(Date.now() / (5 * MINUTE));
  radar = FRAMES.map((ago) => L.tileLayer(`https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913${ago ? `-m${ago}m` : ""}/{z}/{x}/{y}.png?t=${stamp}`, {
    pane: "weather", opacity: 0, maxNativeZoom: 10, maxZoom: 16, attribution: 'Radar: <a href="https://mesonet.agron.iastate.edu">Iowa State</a>',
  }).on("tileerror", () => { radarBroken = true; showFrame(); }).addTo(sea));
  showFrame();
}
function showFrame() {
  radar.forEach((layer, i) => layer.setOpacity(i === frame ? 0.8 : 0));
  if (weather !== "radar") return;
  const ago = FRAMES[frame];
  $("chart-note").textContent = radarBroken ? "Some of the radar didn't load, so don't trust a clear chart right now."
    : `Rain radar, ${ago ? `${ago} minutes ago` : "latest"}. No color means no rain picked up.`;
}
// ---- Forecast layers and the timeline ----
const canvas = new WeatherCanvas().addTo(sea);
const firstHour = () => Math.floor(Date.now() / HOUR) * HOUR;
let ahead = 0; // Hours from now on the timeline
let rolling = false;
const chartTime = () => (ahead ? firstHour() + ahead * HOUR : Date.now());

async function drawField() {
  const kind = weather;
  const layer = LAYERS[kind];
  const note = $("chart-note");
  if (kind === "none") {
    note.innerHTML = mapStyle !== "depths" ? "Click the map for the forecast and the depth at any point."
      : harbor ? "Each number is how many feet deep the water is at low tide, so add the tide to it. Pale water is shallow and dark water is deep. Click anywhere for the depth there. Simplified from NOAA's charts, so don't steer by it."
      : "The depth map can't be drawn in this browser, but clicking the water still gives you the depth.";
  }
  if (!layer) return paintUnder();
  if (!fields[layer.from]?.data) note.textContent = "Loading the forecast\u2026";
  let data;
  try { data = await loadField(layer.from); } catch (error) {
    console.warn(kind, error);
    if (weather === kind) { canvas.clear(); note.innerHTML = `The forecast didn't load. <button type="button" class="quiet" id="retry-field">Try again</button>`; $("retry-field").onclick = drawField; }
    return;
  }
  if (weather !== kind) return; // Switched while loading
  canvas.show(layer, data, chartTime());
  paintUnder();
  note.innerHTML = `${layer.name}, ${ahead ? `${weekday.format(chartTime())} ${hourOnly.format(chartTime())}` : "now"}. Click the map for the details at any point. Forecast: <a href="https://open-meteo.com/">Open-Meteo</a>.`;
}

function drawTimeline() {
  const start = firstHour();
  const strip = (activity, label) => {
    let bars = "";
    for (let h = 0; h < HOURS_AHEAD; h++) {
      const t = start + h * HOUR;
      const sun = sunTimes(startOfDay(t));
      const [open, close] = hoursFor(activity, sun);
      if (t >= open && t < close && rateSlot(activity, t, sun).level === 2) bars += `<i style="left:${(h / HOURS_AHEAD) * 100}%;width:${100 / HOURS_AHEAD + 0.05}%"></i>`;
    }
    return `<div class="go-strip"><span>${label}</span>${bars}</div>`;
  };
  let days = "";
  for (let day = startOfDay(start); day < start + HOURS_AHEAD * HOUR; day = nextDay(day)) {
    const left = Math.max(0, (day - start) / HOUR), right = Math.min(HOURS_AHEAD, (nextDay(day) - start) / HOUR);
    days += `<span style="left:${(left / HOURS_AHEAD) * 100}%;width:${((right - left) / HOURS_AHEAD) * 100}%">${right - left < 14 ? "" : `${format({ weekday: "short" }).format(day + 12 * HOUR)} ${format({ day: "numeric" }).format(day + 12 * HOUR)}`}</span>`;
  }
  draw("time-marks", strip("sail", "Sail") + strip(fishFrom, "Fish") + `<div class="time-days">${days}</div>`);
  $("time").setAttribute("aria-valuetext", ahead ? `${weekday.format(chartTime())} ${hourOnly.format(chartTime())}` : "Now");
  $("chart-table").style.setProperty("--turn", `${ahead * 15}deg`); // The ship's wheels turn with the hours
  $("time-now").textContent = ahead ? `${format({ weekday: "short" }).format(chartTime())} ${hourOnly.format(chartTime())}` : "Now";
}

function goTo(hour) {
  ahead = hour;
  $("time").value = hour;
  drawTimeline();
  drawField();
}

let beat = 0;
setInterval(() => {
  if (document.hidden) return;
  beat++;
  if (weather === "radar") {
    if (playing && beat % 2 === 0) { frame = (frame + 1) % FRAMES.length; showFrame(); }
  } else if (rolling && (weather === "none" || fields[LAYERS[weather].from]?.data)) goTo((ahead + 1) % HOURS_AHEAD);
}, 450);

function playLabel() {
  const on = weather === "radar" ? playing : rolling;
  $("play").lastElementChild.textContent = on ? "Pause" : "Play";
}

function drawLegend() {
  draw("legend", mapStyle === "depths" ? depthLegend()
    : weather === "radar" ? `<div class="legend-bar" style="background:linear-gradient(90deg,#04e9e7,#02c602,#fdf802,#fd9500,#fd0000,#bc0000)"></div><div class="legend-marks"><span style="left:0">Light rain</span><span style="left:100%">Heavy</span></div><b></b>`
    : LAYERS[weather] ? legendHtml(LAYERS[weather]) : "");
}

function setWeather(kind) {
  weather = kind;
  $("room").dataset.weather = kind;
  radar.forEach((layer) => layer.remove());
  radar = [];
  canvas.clear();
  sea.closePopup();
  drawLegend();
  if (kind === "radar") { paintUnder(); loadRadar(); } else drawField();
  playLabel();
}

// ---- Spots ----
let mine = [];
try { mine = JSON.parse(localStorage.getItem("mySpots")) || []; } catch { /* Start with none. */ }
// Where distances are measured from. Piers come first.
const starts = ["pier", "launch"].flatMap((type) => SPOTS.filter((s) => s.type === type));
let launch = starts[0];
try { launch = starts.find((s) => s.name === localStorage.getItem("startFrom")) ?? launch; } catch { /* Keep the first pier. */ }
let chosen = null;
let draft = null;
const markers = L.layerGroup().addTo(sea);
const course = L.polyline([], { className: "course", weight: 3, interactive: false }).addTo(sea);

const allSpots = () => [...mine, ...SPOTS];
const nearestFirst = (a, b) => bearing(launch.at, a.at).miles - bearing(launch.at, b.at).miles;

// Nautical miles and true heading along the great circle.
function bearing([lat1, lon1], [lat2, lon2]) {
  const [a, b, d] = [lat1 * RAD, lat2 * RAD, (lon2 - lon1) * RAD];
  const h = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(d / 2) ** 2;
  const heading = Math.atan2(Math.sin(d) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(d)) / RAD;
  return { miles: 2 * 3440.065 * Math.asin(Math.sqrt(h)), heading: (Math.round(heading) + 360) % 360 };
}

// Degrees and decimal minutes, the way a chartplotter shows them.
function position([lat, lon]) {
  const part = (value, plus, minus, width) => {
    const thousandths = Math.round(Math.abs(value) * 60000);
    return `${String(Math.floor(thousandths / 60000)).padStart(width, "0")}\u00b0 ${((thousandths % 60000) / 1000).toFixed(3).padStart(6, "0")}' ${value < 0 ? minus : plus}`;
  };
  return `${part(lat, "N", "S", 2)}, ${part(lon, "E", "W", 3)}`;
}

function insideRing([y, x], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i], [yj, xj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const protectedAt = (at) => PROTECTED.find((area) => area.rings.some((ring) => insideRing(at, ring)));

function drawMarkers() {
  markers.clearLayers();
  const far = sea.getZoom() < 11;
  for (const spot of allSpots()) {
    if (far && spot !== chosen && spot.type !== "mine" && !FAR_TYPES.includes(spot.type)) continue;
    L.marker(spot.at, { title: spot.name, alt: `${spot.name}, ${TYPES[spot.type]}`, pane: "marks", zIndexOffset: spot === chosen ? 500 : 0, icon: L.divIcon({
      className: `spot spot-${spot.type}${spot === chosen ? " chosen" : ""}`, html: `<svg aria-hidden="true"><use href="#spot-${spot.type}"/></svg>`, iconSize: [32, 32],
    }) }).on("click", () => choose(spot)).addTo(markers);
  }
}

function drawList() {
  const words = $("spot-search").value.trim().toLowerCase();
  const found = allSpots().filter((s) => `${s.name} ${TYPES[s.type]}`.toLowerCase().includes(words)).sort(nearestFirst);
  draw("spot-list", found.map((s) => `<li><button type="button" data-spot="${allSpots().indexOf(s)}"${s === chosen ? ' aria-current="true"' : ""}>
    <svg aria-hidden="true"><use href="#spot-${s.type}"/></svg><span>${escapeHtml(s.name)}</span><small>${bearing(launch.at, s.at).miles.toFixed(1)} nm</small></button></li>`).join("")
    || `<li class="none">No spots match that.</li>`);
}

function drawCard() {
  if (draft) return;
  if (!chosen) return draw("spot-card", `<p>Pick a spot for its position, distance and heading.</p>`);
  const { miles, heading } = bearing(launch.at, chosen.at);
  const area = protectedAt(chosen.at);
  const water = depthAt(chosen.at) ?? (chosen.type === "pier" ? depthBeside(chosen.at) : null);
  draw("spot-card", `<h3>${escapeHtml(chosen.name)}</h3><p class="kind">${TYPES[chosen.type]}</p>
    <p class="fix">${position(chosen.at)}</p>
    ${chosen === launch ? "<p>You're starting from here.</p>" : `<p><strong>${miles.toFixed(1)} nm</strong>, heading <strong>${String(heading).padStart(3, "0")}&deg; true</strong> from ${escapeHtml(launch.name)}. That's a straight line, which may cross land.</p>`}
    ${water ? `<p>Water ${water}.</p>` : ""}
    <p class="spot-weather" id="spot-weather">Checking the weather there&hellip;</p>
    ${area ? `<p class="caution">${area.closed ? "No fishing here" : "Fishing is restricted here"}: ${escapeHtml(area.name)}</p>` : ""}
    ${chosen.type === "pier" ? `<p>You don't need a fishing license on a public pier. Size and catch limits still apply. <a href="https://wildlife.ca.gov/Fishing/Ocean/Beach-Fishing">State rules</a></p>` : ""}
    <p class="actions"><button type="button" data-do="copy">Copy position</button>
    ${chosen.buoy ? `<a href="https://www.ndbc.noaa.gov/station_page.php?station=${chosen.buoy}">Live buoy readings</a>` : ""}
    ${chosen.type === "mine" ? `<button type="button" class="quiet" data-do="delete">Delete mark</button>` : ""}</p>`);
  const spot = chosen;
  weatherAt(...spot.at, Date.now()).then((html) => { if (chosen === spot && $("spot-weather")) $("spot-weather").innerHTML = `Now: ${html}`; });
}

function drawSpots() {
  drawMarkers();
  drawList();
  drawCard();
  course.setLatLngs(chosen && chosen !== launch ? [launch.at, chosen.at] : []);
  $("export").hidden = !mine.length;
  labelTab();
}

// In full screen on a phone the spots fold away behind a tab, so the map gets the room.
const spotsOpen = () => $("chart-table").classList.contains("spots-open");
function labelTab() {
  $("spots-tab").querySelector("span").textContent = spotsOpen() ? "Back to the map" : draft ? "Your new mark" : chosen ? chosen.name : "Find a spot";
}
function openSpots(open) {
  $("chart-table").classList.toggle("spots-open", open);
  $("spots-tab").setAttribute("aria-expanded", String(open));
  labelTab();
  if (!document.fullscreenElement) return;
  sea.invalidateSize({ animate: false });
  if (!open) return;
  $("ledger").scrollTop = 0;
  showRun(false);
}
$("spots-tab").onclick = () => openSpots(!spotsOpen());

// Show the whole run from where you start, not just the far end.
function showRun(animate) {
  if (chosen && chosen !== launch) sea.fitBounds(L.latLngBounds([launch.at, chosen.at]).pad(0.25), { maxZoom: 13, animate });
}
function choose(spot) {
  cancelDraft();
  chosen = spot;
  showRun(!REDUCED);
  drawSpots();
}

function saveMine() {
  try { localStorage.setItem("mySpots", JSON.stringify(mine)); return true; } catch { return false; }
}

function startDraft() {
  cancelDraft();
  chosen = null;
  drawSpots();
  draft = L.marker(sea.getCenter(), { draggable: true, pane: "marks", zIndexOffset: 900, icon: L.divIcon({ className: "spot spot-mine chosen", html: `<svg aria-hidden="true"><use href="#spot-mine"/></svg>`, iconSize: [40, 40] }) }).addTo(sea);
  draw("spot-card", `<form id="draft"><h3>New mark</h3><p>Drag the star, or click the chart to move it.</p><p class="fix" id="draft-fix"></p>
    <label for="draft-name">Name</label><input id="draft-name" maxlength="40" required autocomplete="off">
    <p class="actions"><button>Save mark</button><button type="button" class="quiet" data-do="cancel">Cancel</button></p></form>`);
  const show = () => { const p = draft.getLatLng(); $("draft-fix").textContent = position([p.lat, p.lng]); };
  draft.on("drag move", show);
  show();
  $("draft-name").focus({ preventScroll: true });
}
function cancelDraft() {
  draft?.remove();
  draft = null;
}

$("spot-card").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("draft-name").value.trim();
  if (!name) return;
  const p = draft.getLatLng();
  const spot = { name, type: "mine", at: [Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6))] };
  mine.unshift(spot);
  const saved = saveMine();
  openSpots(!saved);
  choose(spot);
  if (!saved) $("spot-card").insertAdjacentHTML("beforeend", `<p class="caution">This browser won't store marks, so it will be gone when you close the page.</p>`);
});
$("spot-card").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-do]");
  if (!button) return;
  if (button.dataset.do === "copy") {
    try { await navigator.clipboard.writeText(position(chosen.at)); button.textContent = "Copied"; } catch { button.textContent = "Couldn't copy"; }
  } else if (button.dataset.do === "cancel") { cancelDraft(); drawSpots(); }
  else if (button.dataset.sure) { mine = mine.filter((s) => s !== chosen); saveMine(); choose(null); }
  else { button.dataset.sure = "yes"; button.textContent = "Click again to delete"; }
});
$("spot-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-spot]");
  if (!button) return;
  openSpots(false);
  choose(allSpots()[button.dataset.spot]);
});
$("spot-search").oninput = drawList;
$("drop").onclick = startDraft;
$("export").onclick = () => {
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Dead Reckoning" xmlns="http://www.topografix.com/GPX/1/1">\n${mine.map((s) => `<wpt lat="${s.at[0]}" lon="${s.at[1]}"><name>${escapeHtml(s.name)}</name></wpt>`).join("\n")}\n</gpx>\n`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([gpx], { type: "application/gpx+xml" }));
  link.download = "my-marks.gpx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
sea.on("click", async ({ latlng }) => {
  if (draft) return draft.setLatLng(latlng);
  const t = chartTime();
  const popup = L.popup().setLatLng(latlng).setContent("Checking&hellip;").openOn(sea);
  const at = [latlng.lat, latlng.lng];
  const area = protectedAt(at);
  popup.setContent(`<strong>${ahead ? `${weekday.format(t)} ${hourOnly.format(t)}` : "Now"}</strong><br>${await weatherAt(...at, t)}${depthAt(at) ? `<br>Water ${depthAt(at)}` : ""}<br>${position(at)}${area ? `<br><strong>${area.closed ? "No fishing" : "Fishing is restricted"}</strong>: ${escapeHtml(area.name)}` : ""}`);
});

let here = null; // Where you are, once you've pressed Find me
function drawStarts() {
  const group = (label, spots) => (spots.length ? `<optgroup label="${label}">${spots.map((s) => `<option${s === launch ? " selected" : ""}>${s.name}</option>`).join("")}</optgroup>` : "");
  $("launch").innerHTML = (here ? group("You", [here]) : "") + group("Piers", starts.filter((s) => s.type === "pier")) + group("Boat launches", starts.filter((s) => s.type === "launch"));
}
drawStarts();
$("launch").onchange = (event) => {
  launch = [here, ...starts].find((s) => s?.name === event.target.value);
  if (launch !== here) try { localStorage.setItem("startFrom", launch.name); } catch { /* It just won't be remembered. */ }
  chosen ? choose(chosen) : drawSpots();
};

// ---- Map buttons ----
const youAreHere = L.layerGroup().addTo(sea);
function locate(button) {
  const note = $("chart-note");
  if (!navigator.geolocation) { note.textContent = "This browser can't share your location."; return; }
  button.disabled = true;
  // Stays in this page: it's only used to center the map and measure distances.
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    button.disabled = false;
    const at = [coords.latitude, coords.longitude];
    if (!sea.options.maxBounds.contains(at)) { note.textContent = "You're off the edge of this chart."; return; }
    launch = here = { name: "where you are", type: "mine", at };
    drawStarts();
    youAreHere.clearLayers();
    L.marker(at, { interactive: false, keyboard: false, pane: "marks", icon: L.divIcon({ className: "here-dot", iconSize: [20, 20] }) }).addTo(youAreHere);
    sea.setView(at, 13);
    drawSpots();
  }, () => { button.disabled = false; note.textContent = "Couldn't get your location. Check that location is allowed for this page."; }, { timeout: 15000 });
}
let roomTop = null; // Where the chart sat on the screen before it went full screen
const Tools = L.Control.extend({
  options: { position: "topright" },
  onAdd() {
    const box = L.DomUtil.create("div", "leaflet-bar tools");
    L.DomEvent.disableClickPropagation(box);
    const add = (label, path, act) => {
      const b = L.DomUtil.create("button", "", box);
      b.type = "button"; b.title = label; b.setAttribute("aria-label", label);
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
      b.onclick = () => act(b);
    };
    add("Find me", "M12 2v5M12 17v5M2 12h5M17 12h5M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z", locate);
    if (document.fullscreenEnabled) add("Full screen", "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6", () => {
      if (document.fullscreenElement) return document.exitFullscreen();
      roomTop = $("chart-table").getBoundingClientRect().top;
      $("chart-table").requestFullscreen();
    });
    add("Back to the bay", "M3 12L12 4l9 8M6 10v10h12V10", () => sea.setView([32.69, -117.2], 11));
    return box;
  },
});
new Tools().addTo(sea);
document.addEventListener("fullscreenchange", () => {
  openSpots(false);
  setTimeout(() => {
    sea.invalidateSize();
    // Come back to the same place on the page, even if things above have moved meanwhile
    if (!document.fullscreenElement && roomTop !== null) scrollBy({ top: $("chart-table").getBoundingClientRect().top - roomTop, behavior: "instant" });
  }, 100);
});

$("layer").onchange = (event) => setWeather(event.target.value);
let shownBefore = null; // Depths are easiest to read with no weather on top, so it steps aside and comes back after
$("style").onchange = (event) => {
  setStyle(event.target.value);
  const plain = mapStyle === "depths";
  if (plain && weather !== "none") shownBefore = weather;
  if (!plain && !(weather === "none" && shownBefore)) { shownBefore = null; drawLegend(); return drawField(); }
  $("layer").value = plain ? "none" : shownBefore;
  if (!plain) shownBefore = null;
  setWeather($("layer").value);
};
$("areas").onchange = (event) => { event.target.checked ? protectedAreas.addTo(sea) : protectedAreas.remove(); };
$("time").max = HOURS_AHEAD - 1;
$("time").oninput = (event) => { rolling = false; playLabel(); goTo(Number(event.target.value)); };
$("play").onclick = () => {
  if (weather === "radar") { playing = !playing; if (!playing) frame = FRAMES.length - 1; showFrame(); }
  else rolling = !rolling;
  playLabel();
};

sea.on("zoomend", () => { drawLabels(); drawMarkers(); });
setStyle("harbor");
drawSpots();
drawTimeline();
setWeather("wind");
setInterval(() => { if (weather === "radar") loadRadar(); else if (!rolling) drawField(); }, 5 * MINUTE);
setInterval(drawTimeline, 30 * 1000);
document.querySelectorAll("[name=from]").forEach((input) => input.addEventListener("change", drawTimeline));
