// Live data. Each feed loads on its own, so one going down doesn't sink the rest.
const MINUTE = 60 * 1000;
const NWS = "https://api.weather.gov";

async function getJson(url, retry = true) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`${response.status} from ${url}`);
    return await response.json();
  } catch (error) {
    if (!retry) throw error;
    // Both services drop the odd request, so give it one more go.
    await new Promise((done) => setTimeout(done, 2000));
    return getJson(url, false);
  }
}

async function noaa(options) {
  const query = new URLSearchParams({ station: STATION, datum: "MLLW", units: "english", time_zone: "gmt", format: "json", ...options });
  const data = await getJson(`https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${query}`);
  const rows = data.predictions || data.data;
  if (!rows?.length) throw new Error(data.error?.message || "NOAA sent no data");
  return rows.map((r) => ({ time: Date.parse(r.t.replace(" ", "T") + "Z"), value: r.v === "" ? NaN : Number(r.v), type: r.type }));
}

// Start a day early so today is complete, whatever the time difference.
const predictions = (interval) => noaa({
  product: "predictions", interval, range: "240",
  begin_date: new Date(Date.now() - 24 * HOUR).toISOString().slice(0, 10).replaceAll("-", ""),
});

async function latest(product, maxAge) {
  const row = (await noaa({ product, date: "latest" })).at(-1);
  if (!Number.isFinite(row.value) || Date.now() - row.time > maxAge) throw new Error(`${product} reading is missing or old`);
  return row;
}

// The Weather Service sends spans such as "2026-12-23T13:00:00+00:00/P1DT6H".
function span(validTime) {
  const [start, length] = validTime.split("/");
  const [, d = 0, h = 0, m = 0] = length.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/);
  const from = Date.parse(start);
  return { from, to: from + ((d * 24 + +h) * 60 + +m) * MINUTE };
}

async function forecast([lat, lon], fields) {
  const point = await getJson(`${NWS}/points/${lat},${lon}`);
  const { properties } = await getJson(point.properties.forecastGridData);
  if (Date.now() - Date.parse(properties.updateTime) > 24 * HOUR) throw new Error("Forecast is more than a day old");
  const out = {};
  for (const [name, [source, unit, scale]] of Object.entries(fields)) {
    const layer = properties[source];
    // Refuse to guess: a silent unit change would make the wind look wrong.
    if (unit && layer.uom !== unit) throw new Error(`${source} came in ${layer.uom}`);
    out[name] = layer.values.map((v) => ({ ...span(v.validTime), value: v.value === null || !scale ? v.value : v.value * scale }));
  }
  return out;
}

async function alerts() {
  const data = await getJson(`${NWS}/alerts/active?zone=${ALERT_ZONES}`);
  return data.features.map(({ properties: p }) => ({
    event: p.event, text: p.description || p.headline || "", advice: p.instruction || "",
    sender: p.senderName || "the National Weather Service", sent: Date.parse(p.sent), code: p.parameters?.AWIPSidentifier?.[0] ?? "", // Like CFWSGX: the kind of report, then the office
    from: Date.parse(p.onset || p.effective), to: Date.parse(p.ends || p.expires),
  })).filter((a) => a.to > Date.now());
}

// Wind, pressure and visibility measured at the airport, with a pressure trend over three hours.
async function airport() {
  const data = await getJson(`${NWS}/stations/${AIRPORT}/observations?limit=60`);
  const rows = data.features.map(({ properties: p }) => ({
    time: Date.parse(p.timestamp), wind: p.windSpeed, gust: p.windGust, from: p.windDirection, pressure: p.barometricPressure, visibility: p.visibility,
  })).sort((a, b) => b.time - a.time);
  const fresh = (field) => rows.find((r) => r[field]?.value != null && Date.now() - r.time < 80 * MINUTE);
  const number = (row, field, unit, scale) => {
    if (row?.[field]?.value == null) return null;
    if (row[field].unitCode !== unit) throw new Error(`${field} came in ${row[field].unitCode}`);
    return row[field].value * scale;
  };
  const w = fresh("wind"), p = fresh("pressure"), v = fresh("visibility");
  if (!w && !p && !v) throw new Error("Airport readings are missing or old");
  const target = (p?.time ?? 0) - 3 * HOUR;
  const before = p && rows.filter((r) => r.pressure?.value != null && Math.abs(r.time - target) < 40 * MINUTE)
    .sort((a, b) => Math.abs(a.time - target) - Math.abs(b.time - target))[0];
  return {
    windTime: w?.time ?? null, wind: number(w, "wind", KMH, 1 / 1.852), gust: number(w, "gust", KMH, 1 / 1.852), from: number(w, "from", "wmoUnit:degree_(angle)", 1),
    pressureTime: p?.time ?? null, pressure: number(p, "pressure", "wmoUnit:Pa", 1 / 3386.389), before: number(before, "pressure", "wmoUnit:Pa", 1 / 3386.389),
    visibilityTime: v?.time ?? null, visibility: number(v, "visibility", "wmoUnit:m", 1 / 1609.344),
  };
}

// Hourly pressure, temperature and rain for the bay, from three days back to a week ahead.
async function bayWeather() {
  const { hourly, hourly_units: units } = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${BAY[0]}&longitude=${BAY[1]}&hourly=temperature_2m,precipitation,pressure_msl&temperature_unit=fahrenheit&precipitation_unit=inch&timeformat=unixtime&past_days=3&forecast_days=8`);
  if (units.pressure_msl !== "hPa" || units.precipitation !== "inch") throw new Error("Bay weather came in unexpected units");
  return hourly.time.map((t, i) => ({ time: t * 1000, temp: hourly.temperature_2m[i], rain: hourly.precipitation[i], pressure: hourly.pressure_msl[i] }));
}

const KMH = "wmoUnit:km_h-1";
const FEEDS = {
  // every: how often to reload. keep: how long an old copy can still be trusted.
  tides: { load: () => predictions("hilo"), every: 6 * HOUR, keep: 72 * HOUR },
  curve: { load: () => predictions("15"), every: 6 * HOUR, keep: 72 * HOUR },
  level: { load: () => latest("water_level", HOUR), every: 6 * MINUTE, keep: 30 * MINUTE },
  temp: { load: () => latest("water_temperature", 3 * HOUR), every: 15 * MINUTE, keep: HOUR },
  wind: {
    load: () => forecast(BAY, {
      wind: ["windSpeed", KMH, 1 / 1.852], gust: ["windGust", KMH, 1 / 1.852],
      from: ["windDirection", "wmoUnit:degree_(angle)", 1], sky: ["weather"],
    }), every: 30 * MINUTE, keep: 3 * HOUR,
  },
  swell: {
    load: () => forecast(OCEAN, {
      height: ["waveHeight", "wmoUnit:m", 3.28084], period: ["wavePeriod", "nwsUnit:s", 1],
      from: ["primarySwellDirection", "wmoUnit:degree_(angle)", 1],
    }), every: 30 * MINUTE, keep: 3 * HOUR,
  },
  bay: { load: bayWeather, every: HOUR, keep: 6 * HOUR },
  airport: { load: airport, every: 10 * MINUTE, keep: 30 * MINUTE },
  alerts: { load: alerts, every: 5 * MINUTE, keep: 15 * MINUTE },
};

// The latest trustworthy copy of a feed, or null.
const read = (name) => (Date.now() - (FEEDS[name].at ?? -Infinity) < FEEDS[name].keep ? FEEDS[name].data : null);

async function refreshFeeds(force, onChange) {
  await Promise.all(Object.entries(FEEDS).map(async ([name, feed]) => {
    // After a failure, wait a minute before asking again.
    const due = force || Date.now() - (feed.tried ?? -Infinity) > (feed.failed ? MINUTE : feed.every);
    if (feed.busy || !due) return;
    feed.busy = true;
    feed.tried = Date.now();
    try {
      feed.data = await feed.load();
      feed.at = Date.now();
      feed.failed = false;
    } catch (error) {
      console.warn(name, error);
      feed.failed = true;
    }
    feed.busy = false;
    onChange();
  }));
}
