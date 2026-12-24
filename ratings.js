// Turns conditions into Go (2), Maybe (1) or Stay home (0). null means there isn't enough data.
const SLOT = 30 * 60 * 1000;

const during = (spans, t) => spans?.find((s) => t >= s.from && t < s.to)?.value ?? null;

function tideAt(t) {
  const curve = read("curve");
  if (!curve) return null;
  const i = Math.floor((t - curve[0].time) / (15 * MINUTE));
  if (i < 0 || i + 1 >= curve.length) return null;
  const part = (t - curve[i].time) / (15 * MINUTE);
  return curve[i].value + (curve[i + 1].value - curve[i].value) * part;
}

// Feet per hour; negative when the tide is falling.
function tideRate(t) {
  const before = tideAt(t - SLOT);
  const after = tideAt(t + SLOT);
  return before === null || after === null ? null : after - before;
}

function conditions(t) {
  const w = read("wind");
  return {
    t, wind: during(w?.wind, t), gust: during(w?.gust, t), from: during(w?.from, t),
    sky: (during(w?.sky, t) || []).map((s) => s.weather || "").join(" "),
    tide: tideAt(t), rate: tideRate(t),
    alerts: read("alerts")?.filter((a) => t >= a.from && t < a.to) ?? null,
  };
}

// How far the water is running above the prediction right now.
function surge() {
  const level = read("level");
  const predicted = level && tideAt(level.time);
  return predicted == null ? 0 : Math.max(0, level.value - predicted);
}

function alertLevel(event, activity, c) {
  if (/tsunami|tornado|thunderstorm|high wind|hurricane|tropical storm/i.test(event)) return 0;
  const mild = /watch|statement/i.test(event);
  if (/small craft|gale|storm|marine|hazardous seas|fog|wind/i.test(event)) return activity === "shore" || mild ? 1 : 0;
  // Tidal flooding is a high-water problem, so it shouldn't spoil the rest of the day.
  if (/flood/i.test(event)) return c.tide === null || c.tide + surge() >= FLOOD_TIDE ? 1 : 2;
  if (/surf|beach/i.test(event)) {
    if (activity === "shore") return /warning/i.test(event) ? 0 : 1;
    return /warning/i.test(event) ? 1 : 2;
  }
  return 2;
}

// Collects every concern and keeps the worst one.
function safety(c, activity) {
  if (c.wind === null) return { level: null, why: "No wind forecast" };
  const limit = LIMITS[activity];
  let wind = c.wind;
  let gust = c.gust ?? c.wind;
  const found = [];
  // For the hour around now, what's been measured can lower a rating but never raise it.
  const measured = Math.abs(c.t - Date.now()) < HOUR ? read("airport") : null;
  if (measured) {
    wind = Math.max(wind, measured.wind ?? 0);
    gust = Math.max(gust, measured.gust ?? 0);
    if (measured.visibility !== null && measured.visibility < VISIBILITY.stop) found.push([0, "Very poor visibility"]);
    else if (measured.visibility !== null && measured.visibility < VISIBILITY.maybe) found.push([1, "Poor visibility"]);
  }
  if (/thunder/.test(c.sky)) found.push([0, "Thunderstorms in the forecast"]);
  for (const a of c.alerts || []) found.push([alertLevel(a.event, activity, c), a.event]);
  if (wind >= limit.stopWind || gust >= limit.stopGust) found.push([0, "Too much wind"]);
  else if (wind >= limit.maybeWind || gust >= limit.maybeGust) found.push([1, "Getting windy"]);
  if (/fog/.test(c.sky)) found.push([1, "Fog in the forecast"]);
  if (c.alerts === null) found.push([1, "Can't check for warnings right now"]);
  if (limit.drifting && wind < limit.drifting) found.push([1, "Light wind, you may be motoring"]);
  const [level, why] = found.reduce((worst, f) => (f[0] < worst[0] ? f : worst), [2, ""]);
  return { level, why };
}

// Pressure in hPa at a time, and how much it changed over the three hours before.
function pressureAt(t) {
  // Around now, trust the airport's barometer over the forecast.
  const air = Math.abs(t - Date.now()) < HOUR ? read("airport") : null;
  if (air?.pressure != null && air.before != null) return { now: air.pressure * 33.8639, change: (air.pressure - air.before) * 33.8639 };
  const rows = read("bay");
  if (!rows) return null;
  const i = Math.floor((t - rows[0].time) / HOUR);
  if (i < 3 || !rows[i] || rows[i].pressure == null || rows[i - 3].pressure == null) return null;
  return { now: rows[i].pressure, change: rows[i].pressure - rows[i - 3].pressure };
}

const biteWord = (score) => BITE_WORDS.find(([least]) => score >= least)[1];

// The bite, 0 to 100: mostly moving water, then low light, with a little for pressure and calm.
function biteAt(c, sun) {
  if (c.rate === null) return null;
  const { t } = c;
  const lowLight = Math.min(Math.abs(t - sun.rise), Math.abs(t - sun.set)) <= HOUR;
  const night = t < sun.rise || t > sun.set;
  const p = pressureAt(t);
  const wind = Math.max(c.wind ?? 0, 0);
  const parts = {
    current: Math.min(1, Math.abs(c.rate) / CURRENT.strong),
    light: lowLight ? 1 : night ? 0.5 : 0.2,
    pressure: !p ? 0.6 : p.change <= -1 ? 1 : p.change >= 1.5 ? 0.3 : 0.6,
    wind: wind < 10 ? 1 : wind < 15 ? 0.5 : 0,
  };
  const points = Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, BITE[name] * part]));
  return { score: Math.round(Object.values(points).reduce((sum, p) => sum + p, 0)), lowLight, points };
}

function rateSlot(activity, t, sun) {
  const c = conditions(t);
  const safe = safety(c, activity);
  if (activity === "sail") return { t, c, ...safe, score: 0 };
  const bite = biteAt(c, sun);
  if (!bite) return { t, c, level: null, why: "No tide data", score: 0 };
  if (safe.level === 2 && bite.score < 55) return { t, c, level: 1, why: Math.abs(c.rate) < CURRENT.some ? "Slow water" : "So-so bite", ...bite };
  return { t, c, ...safe, ...bite };
}

const average = (slots) => Math.round(slots.reduce((sum, s) => sum + s.score, 0) / slots.length);

// The best few two-hour stretches for the bite alone, best first, without overlaps.
function bestBites(dayStart, count) {
  const sun = sunTimes(dayStart);
  const [open, close] = hoursFor(fishFrom, sun);
  const slots = [];
  for (let t = dayStart; t + SLOT <= close; t += SLOT) {
    if (t >= open && t + SLOT > Date.now()) slots.push(rateSlot(fishFrom, t, sun));
  }
  if (!slots.length || slots.some((s) => s.c.rate === null)) return [];
  const size = Math.min(4, slots.length);
  const runs = slots.slice(size - 1).map((_, i) => slots.slice(i, i + size)).sort((a, b) => average(b) - average(a));
  const picked = [];
  for (const run of runs) {
    if (picked.length < count && picked.every((p) => run[0].t >= p.at(-1).t + SLOT || run.at(-1).t + SLOT <= p[0].t)) picked.push(run);
  }
  return picked.map((run) => ({ from: Math.max(run[0].t, Date.now()), to: run.at(-1).t + SLOT, score: average(run), slots: run }));
}

// Hours worth considering: sail and boat in daylight, shore fishing a bit past dark.
function hoursFor(activity, sun) {
  if (activity === "shore") return [sun.dawn, sun.set + 2 * HOUR];
  return [sun.rise, sun.set];
}

function commonest(items) {
  const counts = new Map();
  for (const i of items) if (i) counts.set(i, (counts.get(i) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}

// The best stretch of a day for one activity, ignoring time that has already gone.
function planDay(activity, dayStart) {
  const sun = sunTimes(dayStart);
  const [open, close] = hoursFor(activity, sun);
  const slots = [];
  for (let t = dayStart; t + SLOT <= close; t += SLOT) {
    if (t >= open && t + SLOT > Date.now()) slots.push(rateSlot(activity, t, sun));
  }
  if (!slots.length) return { over: true };
  const rated = slots.filter((s) => s.level !== null);
  if (rated.length < slots.length / 2) return { level: null, why: slots.find((s) => s.level === null).why };

  const needed = Math.min(activity === "sail" ? 4 : 2, slots.length);
  const score = (run) => run.reduce((sum, s) => sum + (activity === "sail" ? 1 : s.score), 0);
  for (const level of [2, 1]) {
    const runs = [];
    let run = [];
    for (const s of [...slots, null]) {
      if (s && s.level !== null && s.level >= level) run.push(s);
      else { if (run.length >= needed) runs.push(run); run = []; }
    }
    if (!runs.length) continue;
    // Nobody fishes all day at full tilt: keep the best two hours.
    const options = activity === "sail" ? runs : runs.flatMap((r) =>
      r.length <= 4 ? [r] : r.slice(3).map((_, i) => r.slice(i, i + 4)));
    const best = options.reduce((a, b) => (score(b) > score(a) ? b : a));
    return { level, slots: best, from: best[0].t, to: best.at(-1).t + SLOT, why: level === 1 ? commonest(best.map((s) => s.why)) : "" };
  }
  return { level: 0, why: commonest(rated.filter((s) => s.level === 0).map((s) => s.why)) || "No good stretch long enough" };
}
