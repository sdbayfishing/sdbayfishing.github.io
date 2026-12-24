// Weather over the chart: colored fields, flowing lines and the hourly timeline.
const GRID = { south: 31.7, north: 33.9, west: -120.6, east: -116, rows: 10, cols: 14 };
const HOURS_AHEAD = 120;

// Color stops: value, then red, green, blue. Each runs dark to light so more always looks like more,
// and each has its own color family so a glance tells you which one you're on.
const WARMTH = [[28, 30, 92], [92, 44, 128], [170, 66, 112], [226, 120, 74], [252, 206, 110]];
const LAYERS = {
  wind: { from: "air", key: "wind", flow: ["windU", "windV"], colors: [[0, 10, 26, 28], [6, 14, 78, 74], [12, 62, 142, 106], [18, 216, 178, 72], [25, 216, 84, 50], [35, 255, 214, 198]], unit: "kn", name: "Wind" },
  gust: { from: "air", key: "gust", flow: ["windU", "windV"], colors: [[0, 26, 14, 10], [8, 94, 40, 22], [15, 172, 80, 32], [22, 228, 146, 52], [30, 250, 210, 112], [42, 255, 246, 218]], unit: "kn", name: "Gusts" },
  waves: { from: "sea", key: "wave", flow: ["waveU", "waveV"], colors: [[0, 12, 16, 38], [2, 26, 44, 100], [4, 44, 82, 154], [7, 88, 144, 200], [11, 168, 206, 224], [16, 242, 248, 242]], unit: "ft", digits: 1, name: "Waves" },
  current: { from: "sea", key: "current", flow: ["currentU", "currentV"], colors: [[0, 10, 26, 16], [0.4, 26, 84, 44], [0.8, 92, 146, 58], [1.5, 220, 226, 128]], unit: "kn", digits: 1, name: "Ocean current" },
  seatemp: { from: "sea", key: "seaTemp", colors: [54, 59, 64, 69, 74].map((v, i) => [v, ...WARMTH[i]]), unit: "\u00b0F", name: "Sea temperature" },
  temp: { from: "air", key: "temp", colors: [40, 52, 64, 78, 95].map((v, i) => [v, ...WARMTH[i]]), unit: "\u00b0F", name: "Air temperature" },
  rain: { from: "air", key: "rain", colors: [[0, 12, 24, 28], [0.02, 18, 84, 96], [0.1, 36, 146, 156], [0.3, 124, 214, 206], [0.6, 232, 252, 240]], unit: "in", digits: 2, name: "Rain" },
  cloud: { from: "air", key: "cloud", colors: [[0, 18, 18, 18], [50, 92, 92, 90], [100, 208, 206, 198]], unit: "%", name: "Clouds" },
  pressure: { from: "air", key: "pressure", colors: [[1000, 32, 22, 12], [1010, 98, 68, 30], [1020, 172, 128, 60], [1032, 242, 216, 152]], unit: "hPa", name: "Pressure" },
};

const FRESH = 3 * HOUR;
// Keeps each forecast for three hours, so reloading the page doesn't use up the free service's limit.
// If the service can't be reached, a copy up to a day old still covers the hours ahead.
async function savedJson(name, url) {
  let old = null;
  try { old = JSON.parse(localStorage.getItem(name)); } catch { /* Nothing usable saved. */ }
  const age = old?.url === url ? Date.now() - old.at : Infinity;
  if (age < FRESH) return old.data;
  let data;
  try { data = (await getJson(url)).map(({ hourly }) => ({ hourly })); } catch (error) {
    if (age < 24 * HOUR) return old.data;
    throw error;
  }
  try { localStorage.setItem(name, JSON.stringify({ url, at: Date.now(), data })); } catch { /* Storage is full or blocked; carry on without. */ }
  return data;
}

const nodes = Array.from({ length: GRID.rows * GRID.cols }, (_, i) => [
  GRID.south + ((GRID.north - GRID.south) * Math.floor(i / GRID.cols)) / (GRID.rows - 1),
  GRID.west + ((GRID.east - GRID.west) * (i % GRID.cols)) / (GRID.cols - 1),
]);
const fields = {}; // Loaded forecasts: air and sea

async function loadField(kind) {
  const saved = fields[kind];
  if (saved?.data && Date.now() - saved.at < FRESH) return saved.data;
  if (saved?.loading) return saved.loading;
  const at = `latitude=${nodes.map((n) => n[0].toFixed(2))}&longitude=${nodes.map((n) => n[1].toFixed(2))}&timeformat=unixtime&forecast_days=6&wind_speed_unit=kn&temperature_unit=fahrenheit`;
  const loading = savedJson(`field-${kind}`, kind === "air"
    ? `https://api.open-meteo.com/v1/forecast?${at}&precipitation_unit=inch&cell_selection=nearest&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_2m,precipitation,cloud_cover,pressure_msl`
    : `https://marine-api.open-meteo.com/v1/marine?${at}&length_unit=imperial&hourly=wave_height,wave_direction,sea_surface_temperature,ocean_current_velocity,ocean_current_direction`)
    .then((places) => {
      const grid = (name) => places[0].hourly.time.map((_, h) => places.map((p) => p.hourly[name][h] ?? NaN));
      // Split speed and heading into east and north parts, so they blend properly between points.
      const split = (speed, heading, sign) => [Math.sin, Math.cos].map((f) => speed.map((row, h) => row.map((s, i) => sign * s * f(heading[h][i] * RAD))));
      const out = { times: places[0].hourly.time.map((t) => t * 1000) };
      if (kind === "air") {
        Object.assign(out, { wind: grid("wind_speed_10m"), gust: grid("wind_gusts_10m"), temp: grid("temperature_2m"), rain: grid("precipitation"), cloud: grid("cloud_cover"), pressure: grid("pressure_msl") });
        [out.windU, out.windV] = split(out.wind, grid("wind_direction_10m"), -1); // Wind is named for where it comes from
      } else {
        Object.assign(out, { wave: grid("wave_height"), seaTemp: grid("sea_surface_temperature"), current: grid("ocean_current_velocity") });
        [out.waveU, out.waveV] = split(out.wave, grid("wave_direction"), -1);
        [out.currentU, out.currentV] = split(out.current, grid("ocean_current_direction"), 1); // Currents are named for where they go
      }
      fields[kind] = { data: out, at: Date.now() };
      return out;
    });
  fields[kind] = { ...saved, loading };
  try { return await loading; } catch (error) { fields[kind] = saved; throw error; }
}

// One hour's values, blended between the forecasts either side of time t.
function slice(data, key, t) {
  const h = Math.min(data.times.length - 2, Math.max(0, Math.floor((t - data.times[0]) / HOUR)));
  const part = Math.min(1, Math.max(0, (t - data.times[h]) / HOUR));
  return data[key][h].map((v, i) => v + (data[key][h + 1][i] - v) * part);
}

// Blend the four nearest points, skipping any with no data.
function sample(values, lat, lon) {
  const y = ((lat - GRID.south) / (GRID.north - GRID.south)) * (GRID.rows - 1);
  const x = ((lon - GRID.west) / (GRID.east - GRID.west)) * (GRID.cols - 1);
  if (!(y >= -0.6 && x >= -0.6 && y <= GRID.rows - 0.4 && x <= GRID.cols - 0.4)) return NaN;
  const r = Math.min(GRID.rows - 2, Math.max(0, Math.floor(y))), c = Math.min(GRID.cols - 2, Math.max(0, Math.floor(x)));
  const dy = Math.min(1, Math.max(0, y - r)), dx = Math.min(1, Math.max(0, x - c));
  let sum = 0, weight = 0;
  for (const [i, w] of [[r * GRID.cols + c, (1 - dy) * (1 - dx)], [r * GRID.cols + c + 1, (1 - dy) * dx], [(r + 1) * GRID.cols + c, dy * (1 - dx)], [(r + 1) * GRID.cols + c + 1, dy * dx]]) {
    if (!Number.isNaN(values[i])) { sum += values[i] * w; weight += w; }
  }
  return weight > 0.02 ? sum / weight : NaN;
}

function colorFor(stops, value) {
  if (value <= stops[0][0]) return stops[0].slice(1);
  for (let i = 1; i < stops.length; i++) {
    if (value > stops[i][0]) continue;
    const part = (value - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
    return [1, 2, 3].map((k) => stops[i - 1][k] + (stops[i][k] - stops[i - 1][k]) * part);
  }
  return stops.at(-1).slice(1);
}

// Two canvases over the map: one for color, one for the moving lines. Both reach past the edges of the view,
// so dragging the map uncovers weather that's already drawn.
const CELL = 12, FLOW_CELL = 16; // Pixels per color sample and per wind sample

// How far the map and its weather reach past the frame, as a share of its size. Less on a big screen, to stay quick.
const overhang = (map) => Math.min(0.35, 400 / Math.max(map.getSize().x, map.getSize().y));

// The colors for one hour as a small picture, to be stretched to full size. under(x, y) gives the place below a pixel.
function colorSheet(layer, values, width, height, under) {
  const small = document.createElement("canvas");
  small.width = Math.ceil(width / CELL);
  small.height = Math.ceil(height / CELL);
  const image = new ImageData(small.width, small.height);
  const lons = Array.from({ length: small.width }, (_, x) => under((x + 0.5) * CELL, 0).lng);
  for (let y = 0, i = 0; y < small.height; y++) {
    const { lat } = under(0, (y + 0.5) * CELL);
    for (let x = 0; x < small.width; x++, i += 4) {
      const value = sample(values, lat, lons[x]);
      if (!Number.isNaN(value)) image.data.set([...colorFor(layer.colors, value), 150], i);
    }
  }
  small.getContext("2d").putImageData(image, 0, 0);
  return small;
}

const WeatherCanvas = L.Layer.extend({
  onAdd(map) {
    this.color = L.DomUtil.create("canvas", "weather-color leaflet-zoom-animated", map.getPane("weather"));
    this.lines = L.DomUtil.create("canvas", "leaflet-zoom-animated", map.getPane("weather"));
    this.visible = true;
    this.watch = new IntersectionObserver(([entry]) => { this.visible = entry.isIntersecting; });
    this.watch.observe(map.getContainer());
    this.place();
    this.timer = requestAnimationFrame((now) => this.step(now));
  },
  onRemove() {
    cancelAnimationFrame(this.timer);
    this.watch.disconnect();
    this.color.remove();
    this.lines.remove();
  },
  getEvents() {
    return { moveend: this.place, resize: this.place, move: this.reach, zoomanim: this.stretch,
      zoom() { this.stretch({ zoom: this._map.getZoom(), center: this._map.getCenter() }); } };
  },
  show(layer, data, t) { this.layer = layer; this.data = data; this.t = t; this.paint(); },
  clear() { this.data = null; for (const c of [this.color, this.lines]) c.getContext("2d").clearRect(0, 0, c.width, c.height); },
  // The place under a point on the canvas
  under(x, y) { return this._map.layerPointToLatLng([this.corner.x + x, this.corner.y + y]); },
  // Grow or shrink along with the map while it zooms
  stretch({ zoom, center }) {
    for (const c of [this.color, this.lines]) L.DomUtil.setTransform(c, this._map._latLngToNewLayerPoint(this.northWest, zoom, center), this._map.getZoomScale(zoom, this.zoom));
  },
  // On a long drag, move the canvases along before the view runs off them.
  reach() {
    if (this._map.getZoom() !== this.zoom) return;
    const { x, y } = this._map.containerPointToLayerPoint([0, 0]).subtract(this.corner);
    if (Math.min(x, y, 2 * this.pad.x - x, 2 * this.pad.y - y) < 40) this.place();
  },
  place() {
    const map = this._map, size = map.getSize();
    const pad = size.multiplyBy(overhang(map)).round();
    const corner = map.containerPointToLayerPoint([-pad.x, -pad.y]).round();
    const [width, height] = [size.x + 2 * pad.x, size.y + 2 * pad.y];
    const kept = this.zoom === map.getZoom() && this.lines.width === width && this.lines.height === height;
    const shift = kept && map.latLngToLayerPoint(this.northWest).subtract(corner).round();
    if (!kept) { for (const c of [this.color, this.lines]) { c.width = width; c.height = height; } this.specks = []; }
    else if (shift.x || shift.y) { // Carry the trails along
      const g = this.lines.getContext("2d");
      g.globalCompositeOperation = "copy";
      g.drawImage(this.lines, shift.x, shift.y);
      for (const s of this.specks ?? []) { s.x += shift.x; s.y += shift.y; }
    }
    Object.assign(this, { pad, corner, zoom: map.getZoom(), northWest: map.layerPointToLatLng(corner), landPath: null });
    for (const c of [this.color, this.lines]) L.DomUtil.setPosition(c, corner);
    this.paint();
  },
  paint() {
    if (!this.data || !this._map) return;
    const { layer } = this, { width, height } = this.color;
    if (!width || !height) return;
    const small = colorSheet(layer, slice(this.data, layer.key, this.t), width, height, (x, y) => this.under(x, y));
    const g = this.color.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, width, height);
    g.imageSmoothingQuality = "high";
    g.drawImage(small, 0, 0, small.width * CELL, small.height * CELL);
    if (layer.from === "sea") { g.globalCompositeOperation = "destination-out"; g.fill(this.land()); }
    this.chartFlow();
    if (!this.flow) { this.lines.getContext("2d").clearRect(0, 0, width, height); return; }
    if (REDUCED) this.arrows();
  },
  // Work out the direction of flow once per square, so thousands of lines can look it up.
  chartFlow() {
    const keys = this.layer.flow;
    if (!keys) { this.flow = null; return; }
    const [east, north] = keys.map((key) => slice(this.data, key, this.t));
    const { width, height } = this.lines;
    const cols = Math.ceil(width / FLOW_CELL), rows = Math.ceil(height / FLOW_CELL);
    const flow = { cols, rows, u: new Float32Array(cols * rows), v: new Float32Array(cols * rows) };
    const lons = Array.from({ length: cols }, (_, x) => this.under((x + 0.5) * FLOW_CELL, 0).lng);
    for (let y = 0, i = 0; y < rows; y++) {
      const { lat } = this.under(0, (y + 0.5) * FLOW_CELL);
      for (let x = 0; x < cols; x++, i++) { flow.u[i] = sample(east, lat, lons[x]); flow.v[i] = sample(north, lat, lons[x]); }
    }
    this.flow = flow;
    const count = Math.min(3000, Math.round((width * height) / 1000));
    this.specks = (this.specks ?? []).slice(0, count);
    while (this.specks.length < count) this.specks.push(this.speck());
  },
  flowAt(x, y) {
    const { cols, rows, u, v } = this.flow;
    const c = Math.floor(x / FLOW_CELL), r = Math.floor(y / FLOW_CELL);
    return c >= 0 && r >= 0 && c < cols && r < rows ? [u[r * cols + c], v[r * cols + c]] : [NaN, NaN];
  },
  land() {
    if (this.landPath) return this.landPath;
    const path = new Path2D();
    for (const ring of LAND) {
      ring.forEach((p, i) => { const { x, y } = this._map.latLngToLayerPoint(p); i ? path.lineTo(x - this.corner.x, y - this.corner.y) : path.moveTo(x - this.corner.x, y - this.corner.y); });
      path.closePath();
    }
    return (this.landPath = path);
  },
  speck() { return { x: Math.random() * this.lines.width, y: Math.random() * this.lines.height, life: Math.random() * 90 }; },
  step(now) {
    this.timer = requestAnimationFrame((next) => this.step(next));
    if (!this.flow || !this.data || REDUCED || !this.visible || now - (this.last ?? 0) < 33 || this._map.getZoom() !== this.zoom) return;
    this.last = now;
    const g = this.lines.getContext("2d");
    g.globalCompositeOperation = "destination-in"; // Fade the old trails
    g.fillStyle = "rgb(0 0 0 / .955)";
    g.fillRect(0, 0, this.lines.width, this.lines.height);
    g.globalCompositeOperation = "source-over";
    g.strokeStyle = "rgb(240 232 212 / .75)";
    g.lineWidth = 1.5;
    g.beginPath();
    const pace = { wave: 0.35, current: 1.8 }[this.layer.key] ?? 0.28;
    for (const s of this.specks) {
      const [u, v] = this.flowAt(s.x, s.y);
      if (--s.life < 0 || Number.isNaN(u)) { Object.assign(s, this.speck(), { life: 40 + Math.random() * 60 }); continue; }
      g.moveTo(s.x, s.y);
      s.x += u * pace;
      s.y -= v * pace;
      g.lineTo(s.x, s.y);
    }
    g.stroke();
    if (this.layer.from === "sea") { g.globalCompositeOperation = "destination-out"; g.fill(this.land()); }
  },
  // Still arrows for anyone who has asked their computer for less motion.
  arrows() {
    const g = this.lines.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, this.lines.width, this.lines.height);
    g.fillStyle = "#f0e8d4";
    for (let x = 40; x < this.lines.width; x += 70) for (let y = 40; y < this.lines.height; y += 70) {
      const [u, v] = this.flowAt(x, y);
      if (Number.isNaN(u)) continue;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(u, v));
      g.fill(new Path2D("M0 -12L6 3L1.5 1V12H-1.5V1L-6 3Z"));
      g.restore();
    }
    if (this.layer.from === "sea") { g.globalCompositeOperation = "destination-out"; g.fill(this.land()); g.globalCompositeOperation = "source-over"; }
  },
});

const show = (value, layer) => `${value.toFixed(layer.digits ?? 0)}${/^[\u00b0%]/.test(layer.unit) ? "" : " "}${layer.unit}`;

function legendHtml(layer) {
  const [first, last] = [layer.colors[0][0], layer.colors.at(-1)[0]];
  const at = (v) => `${(((v - first) / (last - first)) * 100).toFixed(1)}%`;
  return `<div class="legend-bar" style="background:linear-gradient(90deg,${layer.colors.map(([v, ...rgb]) => `rgb(${rgb}) ${at(v)}`).join(",")})"></div>
    <div class="legend-marks">${layer.colors.map(([v]) => `<span style="left:${at(v)}">${v}</span>`).join("")}</div><b>${layer.unit}</b>`;
}

// Everything the forecast says about one place, for pop-ups and spot cards.
async function weatherAt(lat, lon, t) {
  const [air, seaData] = await Promise.allSettled([loadField("air"), loadField("sea")]);
  const out = [];
  if (air.status === "fulfilled") {
    const get = (key) => sample(slice(air.value, key, t), lat, lon);
    const from = (Math.atan2(-get("windU"), -get("windV")) / RAD + 360) % 360;
    if (!Number.isNaN(get("wind"))) out.push(`Wind <strong>${Math.round(get("wind"))} kn</strong> from the ${point(from)}, gusts ${Math.round(get("gust"))}`);
  }
  if (seaData.status === "fulfilled" && !LAND.some((ring) => insideRing([lat, lon], ring))) {
    const get = (key) => sample(slice(seaData.value, key, t), lat, lon);
    // The ocean forecast is for open water and means little inside the bays.
    const sheltered = lat > 32.6 && lat < 32.8 && lon > -117.236;
    if (sheltered) return out.join("<br>") || "The forecast for this spot didn't load.";
    if (!Number.isNaN(get("wave"))) out.push(`Waves <strong>${get("wave").toFixed(1)} ft</strong>`);
    if (!Number.isNaN(get("seaTemp"))) out.push(`Sea <strong>${Math.round(get("seaTemp"))}&deg;</strong>`);
  }
  return out.length ? out.join("<br>") : "The forecast for this spot didn't load.";
}
