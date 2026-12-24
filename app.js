// Draws the board.
const $ = (id) => document.getElementById(id);
const WORDS = ["Stay home", "Maybe", "Go"];
const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

// Always show San Diego time, even if the visitor is somewhere else.
const format = (options) => new Intl.DateTimeFormat("en-US", { timeZone: ZONE, ...options });
const clock = format({ hour: "numeric", minute: "2-digit" });
const hourOnly = format({ hour: "numeric" });
const shortClock = (t) => clock.format(t).replace(":00", "");
const hour24 = format({ hour: "numeric", hourCycle: "h23" });
const longDate = format({ weekday: "long", month: "long", day: "numeric" });
const weekday = format({ weekday: "long" });
const shortDate = format({ month: "short", day: "numeric" });
const numericDate = format({ year: "numeric", month: "numeric", day: "numeric" });

function startOfDay(t) {
  const [m, d, y] = numericDate.format(t).split("/").map(Number);
  const guess = Date.UTC(y, m - 1, d, 8); // Midnight in winter time
  return Number(hour24.format(guess)) === 1 ? guess - HOUR : guess;
}
const nextDay = (dayStart) => startOfDay(dayStart + 36 * HOUR); // 36 hours in is safe when clocks change

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"/></svg>`;
const point = (degrees) => POINTS[Math.round(degrees / 45) % 8];

// Leaves the page alone when nothing changed, so open details and focus survive.
function draw(id, html) {
  const box = $(id);
  if (box.lastHtml === html) return;
  box.lastHtml = html;
  box.innerHTML = html;
}

function feet(value) {
  const text = Math.abs(value).toFixed(1);
  return value < 0 && text !== "0.0" ? `\u2212${text}` : text;
}

function countdown(ms) {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
}

let fishFrom = "shore";
try { if (localStorage.getItem("fishFrom") === "boat") fishFrom = "boat"; } catch { /* Storage is blocked; use the default. */ }

function drawNow(now) {
  const next = read("tides")?.find((t) => t.time > now);
  if (!next) {
    draw("now", FEEDS.tides.failed
      ? `<p class="state">Can't reach NOAA</p><p>The tide tables didn't load. Check your connection and try again.</p><button type="button" class="retry">Try again</button>`
      : `<p class="loading">Reading the water&hellip;</p>`);
    return;
  }
  const high = next.type === "H";
  draw("now", `<p class="state">Tide is ${high ? "rising" : "falling"}</p>
    <p class="countdown">${high ? "High" : "Low"} in ${countdown(next.time - now)}</p>
    <p>${feet(next.value)} ft at ${clock.format(next.time)}</p>`);
}

// The Weather Service writes its warnings in parts, like "* WHERE...San Diego County". Same words, laid out so they're easier to read.
const NOTICE_NAMES = { "IMPACTS": "What it can do", "ADDITIONAL DETAILS": "Details", "PRECAUTIONARY/PREPAREDNESS ACTIONS": "What to do" };
function noticeParts({ text, advice }) {
  const flow = (words) => escapeHtml(words.trim()).split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ")).join("<br><br>");
  const pieces = text.split(/(?:^|\n)\s*\* ?([A-Z][A-Z /]+)\.\.\.\s*/);
  const parts = pieces[0].trim() ? [["The report", pieces[0]]] : [];
  for (let i = 1; i < pieces.length; i += 2) parts.push([NOTICE_NAMES[pieces[i]] ?? pieces[i][0] + pieces[i].slice(1).toLowerCase(), pieces[i + 1]]);
  if (advice.trim()) parts.push(["What to do", advice]);
  return parts.map(([name, words]) => `<dt>${escapeHtml(name)}</dt><dd>${flow(words)}</dd>`).join("");
}
// Straight to where it came from
function noticeSource(a) {
  const [, kind, office] = a.code.match(/^([A-Z]{3})([A-Z]{3})$/) ?? [];
  const links = [
    kind && [`https://forecast.weather.gov/product.php?site=${office}&issuedby=${office}&product=${kind}`, "Read the full report"],
    [`https://forecast.weather.gov/showsigwx.php?warnzone=CAZ043&warncounty=CAC073&firewxzone=CAZ243&local_place1=San+Diego+CA&product1=${encodeURIComponent(a.event)}&lat=32.7157&lon=-117.1617`, "Every warning for San Diego"],
    ["https://www.weather.gov/sgx/", "The San Diego weather office"],
    /flood|surf|tide/i.test(a.event) && ["https://tidesandcurrents.noaa.gov/stationhome.html?id=9410170", "NOAA\u2019s tide gauge in the bay"],
  ].filter(Boolean);
  return `<div class="source"><p>Sent out by ${escapeHtml(a.sender)}${a.sent ? ` on ${weekday.format(a.sent)}, ${numericDate.format(a.sent).split("/").slice(0, 2).join("/")} at ${clock.format(a.sent)}` : ""}.</p>
    <ul>${links.map(([to, label]) => `<li><a href="${to}" target="_blank" rel="noopener">${label}</a></li>`).join("")}</ul></div>`;
}

let warnings = [];
function drawAlerts(now) {
  // Once a warning is out, the earlier watch for the same thing is just noise.
  const list = read("alerts")?.filter((a, _, all) =>
    !all.some((b) => b.event === a.event.replace("Watch", "Warning") && b !== a && b.event !== a.event && b.to >= a.to));
  if (!list) return draw("alerts", FEEDS.alerts.failed
    ? `<p class="alert-off">Weather warnings didn't load. Check <a href="https://www.weather.gov/sgx/">the National Weather Service</a> before you go.</p>` : "");
  // topside.js flies these on the banner. The plain words stay in the page for screen readers.
  warnings = list.map((a) => ({ event: a.event, when: `${a.from > now ? `from ${weekday.format(a.from)} ${clock.format(a.from)} ` : ""}until ${weekday.format(a.to)} ${clock.format(a.to)}` }));
  draw("alerts", !list.length ? "" : `<details class="alert"><summary title="Read the full warning"><span class="spoken">${warnings.map((w) => escapeHtml(`${w.event} ${w.when}`)).join(". ")}</span><canvas aria-hidden="true"></canvas></summary>
    <div class="alert-text">${list.map((a, i) => `<article class="notice"><h3>${escapeHtml(a.event)} <span>${warnings[i].when}</span></h3><dl>${noticeParts(a)}</dl>${noticeSource(a)}</article>`).join("")}</div></details>`);
  window.flyBanner?.();
}

function range(values) {
  const low = Math.round(Math.min(...values));
  const high = Math.round(Math.max(...values));
  return low === high ? `${low}` : `${low} to ${high}`;
}

// Says when a flood warning actually matters: around the next very high tide.
function floodNote() {
  const alert = read("alerts")?.find((a) => /flood/i.test(a.event));
  if (!alert) return "";
  const now = Date.now();
  const high = read("tides")?.find((t) => t.type === "H" && t.time > now - 2 * HOUR && t.time < alert.to + 6 * HOUR && t.value + surge() >= FLOOD_TIDE);
  return high ? `${escapeHtml(alert.event)}: low roads and docks may flood around ${weekday.format(high.time)}'s ${clock.format(high.time)} high` : "";
}

function verdict(id, activity, dayStart, isToday) {
  const plan = planDay(activity, dayStart);
  if (plan.level == null) {
    const waiting = !FEEDS.wind.failed && !FEEDS.curve.failed;
    return draw(id, `<p class="word">${waiting ? "&hellip;" : "No call"}</p><p>${waiting ? "Checking conditions" : `${plan.why || "Not enough data"}, so there's no rating.`}</p>`);
  }
  const day = isToday ? "Today" : "Tomorrow";
  const best = activity === "sail" ? null : bestBites(dayStart, 1)[0];
  const score = activity === "sail" ? null : plan.slots ? average(plan.slots) : best?.score;
  const bite = score == null ? "" : `<p class="bite"><strong>${score}</strong><span>of 100<br>${biteWord(score)} bite</span></p>`;
  if (plan.level === 0) return draw(id, `<p class="word level-0">Stay home</p><p class="window">${day}</p><p>${escapeHtml(plan.why)}</p>${bite}`);

  const winds = plan.slots.map((s) => s.c.wind);
  const gust = Math.round(Math.max(...plan.slots.map((s) => s.c.gust ?? s.c.wind)));
  const middle = plan.slots[Math.floor(plan.slots.length / 2)].c;
  const notes = plan.why ? [escapeHtml(plan.why)] : [];
  if (activity !== "sail") {
    const fastest = plan.slots.reduce((a, b) => (Math.abs(b.c.rate) > Math.abs(a.c.rate) ? b : a)).c.rate;
    notes.push(`${fastest < 0 ? "Falling" : "Rising"} tide, up to ${Math.abs(fastest).toFixed(1)} ft an hour`);
    if (plan.slots.some((s) => s.lowLight)) notes.push(`Includes ${plan.from < dayStart + 12 * HOUR ? "sunrise" : "sunset"}`);
  }
  const flood = floodNote();
  if (flood) notes.push(flood);
  notes.push(`Wind ${range(winds)} kn${middle.from === null ? "" : ` from the ${point(middle.from)}`}, gusts to ${gust}`);
  draw(id, `<p class="word level-${plan.level}">${WORDS[plan.level]}</p>
    <p class="window">${day}, ${clock.format(Math.max(plan.from, Date.now()))} to ${clock.format(plan.to)}</p>
    <ul>${notes.map((n) => `<li>${n}</li>`).join("")}</ul>${bite}`);
}

// The sky behind the tide chart: daylight is bright paper and night is black, with the sun and moon on the paths they really take today.
function drawSky({ now, day, end, sun, x, left, right, roof, horizon, bottom, floor, wide }) {
  const height = (altitude) => horizon - Math.sin(altitude * RAD) * (horizon - roof - 20);
  const moonAltitude = (t) => moonPosition(t).altitude;
  const rise = x(sun.rise), set = x(sun.set);
  const inDay = (px) => px > rise && px < set;
  // Daylight comes up over an hour and a half or so around sunrise, and goes down the same way
  const width = right - left, at = (t) => Math.min(1, Math.max(0, (x(t) - left) / width));
  const early = 75 * MINUTE, late = 30 * MINUTE;
  const glow = ["night-stop", "ember-stop", "red-stop", "gold-stop", "day-stop"];
  const steps = [0, 0.3, 0.58, 0.8, 1];
  const fade = (stop) => [...steps.map((k, n) => stop(at(sun.rise - early + k * (early + late)), n)), ...steps.map((k, n) => stop(at(sun.set - late + k * (early + late)), 4 - n))].join("");
  const across = `gradientUnits="userSpaceOnUse" x1="${left}" x2="${right}" y1="0" y2="0"`;
  const box = (extra = "") => `<rect ${extra} x="${left}" y="${roof}" width="${width}" height="${bottom - roof}"/>`;
  const s = [`<defs><linearGradient id="daylight" ${across}>${fade((o, n) => `<stop class="${glow[n]}" offset="${o.toFixed(4)}" stop-opacity="${[0, 0.75, 1, 1, 1][n]}"/>`)}</linearGradient>
    <linearGradient id="bright" ${across}>${fade((o, n) => `<stop offset="${o.toFixed(4)}" stop-color="#fff" stop-opacity="${[0, 0, 0.15, 0.6, 1][n]}"/>`)}</linearGradient>
    <mask id="by-day" maskUnits="userSpaceOnUse" x="${left}" y="${roof}" width="${width}" height="${bottom - roof}">${box('fill="url(#bright)"')}</mask></defs>
    ${box('class="night"')}`];

  // Stars, scattered the same way every time. The daylight goes over them, so they fade out at dawn.
  for (let k = 0; k < 96; k++) {
    const t = day + ((k * 0.61803) % 1) * (end - day), sy = roof + 7 + ((k * 0.7548) % 1) * (horizon - roof - 14);
    if (t > sun.rise && t < sun.set) continue;
    const r = k % 5 ? 0.9 + (k % 3) * 0.3 : 4.5, i = r * 0.22;
    s.push(k % 5 ? `<circle class="star" cx="${x(t).toFixed(1)}" cy="${sy.toFixed(1)}" r="${r}"/>`
      : `<path class="star" transform="translate(${x(t).toFixed(1)} ${sy.toFixed(1)})" d="M0 ${-r}L${i} ${-i}L${r} 0L${i} ${i}L0 ${r}L${-i} ${i}L${-r} 0L${-i} ${-i}Z"/>`);
  }

  // Each sits where it is this minute. When it's down, it waits, dimmed, at the top of its path.
  const place = (altitude, size) => {
    const up = altitude(now) > 0;
    let t = up ? now : day;
    if (!up) for (let k = day; k < end; k += HOUR / 4) if (altitude(k) > altitude(t)) t = k;
    return { t, up, px: Math.min(right - size / 2, Math.max(left + size / 2, x(t))), py: Math.min(horizon - size * 0.2, Math.max(roof + size / 2, height(altitude(t)))) };
  };
  const a = place(sunAltitude, 46), b = place(moonAltitude, 32);
  if (Math.abs(a.px - b.px) < 42 && Math.abs(a.py - b.py) < 42) b.px = a.px + (a.px > (left + right) / 2 ? -46 : 46);

  // Carved rays spread from the sun across the daylight
  const rays = Array.from({ length: 40 }, (_, k) => {
    const turn = k * Math.PI / 20, half = k % 2 ? 0.02 : 0.034;
    return `M${a.px} ${a.py}L${[-half, half].map((d) => `${(a.px + 1200 * Math.cos(turn + d)).toFixed(1)} ${(a.py + 1200 * Math.sin(turn + d)).toFixed(1)}`).join("L")}Z`;
  }).join("");

  const path = (altitude) => {
    const points = [];
    for (let t = day; t <= end; t += HOUR / 4) points.push(`${x(t).toFixed(1)} ${height(altitude(t)).toFixed(1)}`);
    return `M${points.join("L")}`;
  };
  // The paths are pale at night and dark by day, and the one gives way to the other
  const paths = `<g clip-path="url(#sky)"><path class="track track-moon" d="${path(moonAltitude)}"/><path class="track" d="${path(sunAltitude)}"/></g><path class="horizon" d="M${left} ${horizon}H${right}"/>`;
  s.push(paths, box('fill="url(#daylight)"'), `<g class="over-day" mask="url(#by-day)"><path class="sunrays" clip-path="url(#plot-sky)" d="${rays}"/>${paths}</g>`);
  s.push(`<g class="${b.up ? "" : "down"} ${inDay(b.px) ? "over-day" : ""}">${moonSvg(moonAt(b.t)).replace('class="moon"', `x="${b.px - 16}" y="${b.py - 16}" width="32" height="32"`)}</g>
    <image class="${a.up ? "" : "down"}" href="art/sun-day.svg" x="${a.px - 23}" y="${a.py - 23}" width="46" height="46"/>
    <path class="frame-line" d="M${left} ${bottom}V${roof}H${right}V${bottom}"/>`);

  // Sunrise and sunset, inside the daylight where there's room and outside it where there isn't
  for (const [word, t, side] of [["Sunrise", sun.rise, 1], ["Sunset", sun.set, -1]]) {
    const crowded = [x(now), a.px].some((px) => Math.abs(px - x(t) - side * 76) < 72); // The sun or the red line would run into it
    const inside = wide && !crowded;
    const inward = inside ? side : -side, anchor = inward > 0 ? "start" : "end", px = x(t) + inward * (inside ? 26 : 62);
    s.push(`<path class="edge" d="M${x(t)} ${bottom}V${floor}"/>`, wide ? `<text class="edge-name${inside ? " on-day" : ""}" x="${px}" y="${roof + 17}" text-anchor="${anchor}">${word} ${clock.format(t)}</text>`
      : `<text class="edge-name" x="${x(t) + inward * 16}" y="${horizon - 22}" text-anchor="${anchor}">${word}<tspan x="${x(t) + inward * 16}" dy="16">${clock.format(t)}</tspan></text>`);
  }
  return s.join("");
}

// ---- Tide curve with the hourly ratings lined up underneath ----
let picked = null; // The time being inspected, or null for now

function drawChart(now) {
  const box = $("chart");
  const day = startOfDay(now);
  const end = nextDay(day);
  if (picked !== null && (picked < day || picked >= end)) picked = null;
  const curve = read("curve")?.filter((p) => p.time >= day - HOUR && p.time <= end + HOUR);
  if (!curve?.length) return draw("chart", `<p class="empty">${FEEDS.curve.failed ? "The tide curve didn't load." : "Drawing the tide&hellip;"}</p>`);

  const W = Math.max(300, box.clientWidth);
  const wide = W >= 560;
  const left = 46, right = W - 4, roof = 24, horizon = 104, top = 122, bottom = 342, H = 458;
  const values = curve.map((p) => p.value);
  const lo = Math.min(...values) - 1.9, hi = Math.max(...values) + 0.6;
  const x = (t) => left + ((t - day) / (end - day)) * (right - left);
  const y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const line = (drop) => "M" + curve.map((p) => `${x(p.time).toFixed(1)} ${(y(p.value) + drop).toFixed(1)}`).join("L");
  const sun = sunTimes(day);
  const s = [`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>
    <clipPath id="plot"><rect x="${left}" y="${top - 12}" width="${right - left}" height="${bottom - top + 12}"/></clipPath>
    <clipPath id="plot-sky"><rect x="${left}" y="${roof}" width="${right - left}" height="${bottom - roof}"/></clipPath>
    <clipPath id="sky"><rect x="${left}" y="${roof}" width="${right - left}" height="${horizon - roof}"/></clipPath>
    <pattern id="maybe" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M1.5 0V6" class="maybe-cut"/></pattern></defs>`];
  s.push(drawSky({ now, day, end, sun, x, left, right, roof, horizon, bottom, floor: H - 6, wide }));

  // The water: solid ink with carved lines echoing the curve, like the emblem's waves.
  s.push(`<g clip-path="url(#plot)"><path class="water" d="${line(0)}L${right + 60} ${bottom + 9}L${left - 60} ${bottom + 9}Z"/>`);
  for (let i = 1; i < 26; i++) s.push(`<path class="cut" stroke-width="${Math.max(0.5, 2.4 - i * 0.16)}" d="${line(i * 9)}"/>`);
  s.push(`<path class="tide-line" d="${line(0)}"/></g>`);
  s.push(`<path class="axis" d="M${left} ${bottom}H${right}"/><path class="zero" d="M${left} ${y(0)}H${right}"/>`);
  for (let v = Math.ceil(lo / 2) * 2; v <= hi; v += 2) s.push(`<text x="${left - 8}" y="${y(v) + 5}" text-anchor="end">${v < 0 ? "\u2212" : ""}${Math.abs(v)}</text>`);
  for (const t of read("tides") || []) {
    if (t.time < day || t.time >= end) continue;
    const px = Math.min(right - 26, Math.max(left + 26, x(t.time)));
    const bright = t.type === "H" && px > x(sun.rise) && px < x(sun.set);
    s.push(`<text class="mark${bright ? " on-day" : ""}" x="${px}" y="${t.type === "H" ? y(t.value) - 10 : y(t.value) + 24}" text-anchor="middle">${feet(t.value)} ft</text>`);
  }
  const gap = W < 560 ? 6 : 3;
  for (let t = day + gap * HOUR; t < end; t += HOUR) {
    if (Number(hour24.format(t)) % gap === 0) s.push(`<text x="${x(t)}" y="${bottom + 20}" text-anchor="middle">${hourOnly.format(t)}</text>`);
  }

  // Ratings by the half hour
  [["Sail", "sail", bottom + 34], ["Fish", fishFrom, bottom + 76]].forEach(([label, activity, row]) => {
    s.push(`<text class="row-name" x="0" y="${row + 21}">${label}</text>`);
    const [open, close] = hoursFor(activity, sun);
    const runs = []; // Neighbouring half hours with the same answer, so each block can be named once
    for (let t = day; t < end; t += SLOT) {
      const dark = t + SLOT <= open || t >= close;
      const level = dark ? "dark" : rateSlot(activity, t, sun).level ?? "none";
      const past = t + SLOT <= now;
      const w = x(t + SLOT) - x(t) - 2;
      if (typeof level === "number") {
        s.push(`<rect class="slot slot-${level}${past ? " gone" : ""}" x="${x(t) + 1}" y="${row}" width="${w}" height="30"/>`);
        if (level === 0) s.push(`<path class="cross${past ? " gone" : ""}" d="M${x(t) + 3} ${row + 9}l${w - 4} 12m0-12l${4 - w} 12"/>`);
      }
      const last = runs.at(-1);
      if (last?.level === level && last.past === past) last.to = t + SLOT;
      else runs.push({ level, past, from: t, to: t + SLOT });
    }
    // Being past doesn't matter where there's no rating, so join those stretches up again
    const joined = runs.reduce((all, run) => {
      const last = all.at(-1);
      if (last && last.level === run.level && typeof run.level !== "number") last.to = run.to; else all.push({ ...run });
      return all;
    }, []);
    for (const { level, past, from, to } of joined) {
      const room = x(to) - x(from), middle = (x(from) + x(to)) / 2;
      if (typeof level === "number") {
        const word = WORDS[level], size = word.length * 8 + 14;
        if (room > size + 8) s.push(`<g class="${past ? "was" : ""}">${level === 2 && !past ? "" : `<rect class="tag" x="${middle - size / 2}" y="${row + 4}" width="${size}" height="22"/>`}<text class="run run-${level}" x="${middle}" y="${row + 21}" text-anchor="middle">${word}</text></g>`);
        continue;
      }
      const why = level === "none" ? "No forecast" : activity === "shore" ? (to <= sun.rise ? "Not rated before first light" : "Not rated this late") : activity === "sail" ? "Too dark to sail" : "Too dark for a small boat";
      const size = why.length * 7.4 + 20;
      if (room > size + 20) s.push(`<path class="blank" d="M${x(from) + 3} ${row + 15}H${middle - size / 2}M${middle + size / 2} ${row + 15}H${x(to) - 3}"/><text class="why" x="${middle}" y="${row + 20}" text-anchor="middle">${why}</text>`);
      else s.push(`<path class="blank" d="M${x(from) + 3} ${row + 15}H${x(to) - 3}"/>`);
    }
  });

  s.push(`<path class="now-line" d="M${x(now)} ${roof - 4}V${H - 6}"/>`);
  const nowX = Math.min(right - 48, Math.max(left + 48, x(now)));
  s.push(`<text class="now-label" x="${nowX}" y="13" text-anchor="middle">You are here</text>`);
  if (picked !== null) s.push(`<path class="pick-back" d="M${x(picked)} ${roof - 4}V${H - 6}"/><path class="pick-line" d="M${x(picked)} ${roof - 4}V${H - 6}"/><circle class="pick-dot" cx="${x(picked)}" cy="${y(tideAt(picked))}" r="6"/>`);
  s.push("</svg>");
  draw("chart", s.join(""));
  box.scale = { left, right, day, end };

  const t = picked ?? now;
  const c = conditions(t);
  const flow = Math.abs(c.rate) < CURRENT.some ? "slack or slow" : c.rate > 0 ? "rising" : "falling";
  const rating = (label, activity) => {
    const [open, close] = hoursFor(activity, sun);
    if (t < open || t >= close) return `${label}: ${activity === "shore" ? "not rated in the dark" : "too dark"}`;
    const r = rateSlot(activity, t, sun);
    return `${label}: ${r.level === null ? "no call" : WORDS[r.level].toLowerCase()}${r.why ? ` (${r.why})` : ""}`;
  };
  const summary = `${picked === null ? "Now" : clock.format(t)}. Tide ${feet(c.tide)} ft, ${flow}. ${c.wind === null ? "No wind forecast" : `Wind ${Math.round(c.wind)} kn, gusts ${Math.round(c.gust ?? c.wind)}`}. ${rating("Sail", "sail")}. ${rating("Fish", fishFrom)}.`;
  draw("readout", escapeHtml(summary) + (picked === null ? ` <span>Slide along the chart to check another time.</span>` : ""));
  box.setAttribute("aria-valuemax", Math.round((end - day) / MINUTE) - 1);
  box.setAttribute("aria-valuenow", Math.round((t - day) / MINUTE));
  box.setAttribute("aria-valuetext", summary);
}

// The solid arrow is measured wind, the outlined one is the forecast.
function compass(measured, forecastFrom) {
  const marks = Array.from({ length: 32 }, (_, i) => `<path d="M0 -92V${i % 4 ? -87 : -82}" transform="rotate(${i * 11.25})"/>`).join("");
  const spike = (angle, r, w) => `<g transform="rotate(${angle})"><path class="light" d="M0 0L0 ${-r}L${w} ${-w}Z"/><path class="dark" d="M0 0L0 ${-r}L${-w} ${-w}Z"/></g>`;
  const arrow = (from, cls) => (from === null ? "" : `<path class="${cls}" transform="rotate(${from})" d="M0 -40L-15 -84L0 -74L15 -84Z"/>`);
  return `<svg class="compass" viewBox="-116 -116 232 232" aria-hidden="true"><g class="ring"><circle r="96"/><circle r="78"/>${marks}</g>
    ${[45, 135, 225, 315].map((a) => spike(a, 50, 11)).join("")}${[0, 90, 180, 270].map((a) => spike(a, 72, 14)).join("")}${arrow(forecastFrom, "arrow-forecast")}${arrow(measured, "arrow")}
    <text y="-100">N</text><text x="107" y="6">E</text><text y="114">S</text><text x="-107" y="6">W</text></svg>`;
}

// An old brass barometer: red needle for now, pale needle for three hours ago.
function barometer(now, before) {
  const angle = (inches) => (Math.min(31, Math.max(28.5, inches)) - 29.75) * 104;
  const marks = Array.from({ length: 26 }, (_, i) => `<path d="M0 -92V${i % 5 ? -86 : -79}" transform="rotate(${angle(28.5 + i / 10)})"/>`).join("");
  const words = [["Stormy", 28.75], ["Rain", 29.25], ["Change", 29.75], ["Fair", 30.25], ["Dry", 30.75]]
    .map(([word, at]) => `<text transform="rotate(${angle(at)}) translate(0 -60)">${word}</text>`).join("");
  const needle = (value, cls) => (value === null ? "" : `<path class="${cls}" transform="rotate(${angle(value)})" d="M-4 18L-2.5 -50L0 -84L2.5 -50L4 18Z"/>`);
  return `<svg class="barometer" viewBox="-104 -104 208 208" aria-hidden="true"><g class="ring"><circle r="100"/><circle r="95"/>${marks}</g>${words}${needle(before, "needle-before")}${needle(now, "needle")}<circle class="hub" r="7"/></svg>`;
}

function moonSvg({ phase }) {
  const waning = phase > 0.5;
  const p = waning ? 1 - phase : phase;
  const rx = 40 * Math.abs(Math.cos(2 * Math.PI * p));
  return `<svg class="moon" viewBox="-44 -44 88 88" aria-hidden="true"><circle class="moon-disc" r="40"/>
    <path class="moon-lit" d="M0 -40A40 40 0 0 1 0 40A${rx} 40 0 0 ${p < 0.25 ? 0 : 1} 0 -40Z"${waning ? ' transform="scale(-1 1)"' : ""}/>
    <path class="moon-face" d="M-22 -2c1-11 16-11 19-2 1 9-5 14-12 13-6 0-8-6-7-11ZM22 -2c-1-11-16-11-19-2-1 9 5 14 12 13 6 0 8-6 7-11ZM0 10l-5 10c2 3 4 1 5-1 1 2 3 4 5 1ZM-9 27v8M-3 27v9M3 27v9M9 27v8"/></svg>`;
}

function trend({ pressure, before }) {
  if (before === null) return "No reading from three hours ago to compare";
  const change = pressure - before;
  if (Math.abs(change) < 0.02) return "Steady over three hours";
  const way = change > 0 ? "Rising" : "Falling";
  return `${way}${Math.abs(change) >= 0.06 ? " fast" : ""}, ${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(2)} in three hours`;
}

function drawGauges(now, day) {
  const c = conditions(now);
  const gone = (feed) => (FEEDS[feed].failed ? "No reading" : "&hellip;");
  const swell = read("swell");
  const height = during(swell?.height, now), period = during(swell?.period, now), swellFrom = during(swell?.from, now);
  const temp = read("temp"), level = read("level"), sun = sunTimes(day), moon = moonAt(now);
  const air = read("airport");
  const measured = air?.wind ?? null;
  const calm = measured !== null && measured < 1;
  const predicted = level && tideAt(level.time);
  const off = predicted == null ? null : level.value - predicted;
  const gauge = (name, value, note, art = "") => `<div class="gauge">${art}<div><h3>${name}</h3><p class="value">${value}</p><p>${note}</p></div></div>`;
  draw("gauges", [
    `<div class="gauge dial"><div class="helm-dial"><img src="art/wheel.svg" alt="">${compass(calm ? null : air?.from ?? null, c.from)}</div><div><h3>Wind at the airport</h3>
      <p class="value">${measured === null ? gone("airport") : calm ? "Calm" : `${Math.round(measured)} <small>kn</small>`}</p>
      <p>${measured === null ? "Not reporting" : `${calm || air.from === null ? "" : `From the ${point(air.from)}${air.gust ? `, gusts ${Math.round(air.gust)}` : ""}. `}Measured at ${clock.format(air.windTime)}`}</p>
      <p>${c.wind === null ? "Forecast unavailable" : `Forecast: ${Math.round(c.wind)} kn${c.from === null ? "" : ` from the ${point(c.from)}`}, gusts ${Math.round(c.gust ?? c.wind)}`}</p></div></div>`,
    `<div class="gauge dial">${barometer(air?.pressure ?? null, air?.before ?? null)}<div><h3>Barometer</h3>
      <p class="value">${air?.pressure == null ? gone("airport") : `${air.pressure.toFixed(2)} <small>in</small>`}</p>
      <p>${air?.pressure == null ? "Not reporting" : trend(air)}</p></div></div>`,
    gauge("Water temperature", temp ? `${Math.round(temp.value)}&deg;` : gone("temp"), temp ? `Measured at ${clock.format(temp.time)}` : "Station isn't reporting"),
    gauge("Water level", level ? `${feet(level.value)} <small>ft</small>` : gone("level"),
      off === null ? (level ? "Measured in the bay" : "Station isn't reporting") : Math.abs(off) < 0.1 ? "Right on the prediction" : `${Math.abs(off).toFixed(1)} ft ${off > 0 ? "above" : "below"} prediction`),
    gauge("Swell outside the bay", height === null ? gone("swell") : `${height.toFixed(1)} <small>ft</small>`,
      height === null ? "Forecast unavailable" : [period && `${Math.round(period)} seconds`, swellFrom !== null && `from the ${point(swellFrom)}`].filter(Boolean).join(", ")),
    gauge("Visibility", air?.visibility == null ? gone("airport") : `${air.visibility >= 9.9 ? "10+" : air.visibility < 3 ? air.visibility.toFixed(1) : Math.round(air.visibility)} <small>mi</small>`,
      air?.visibility == null ? "Not reporting" : air.visibility < VISIBILITY.stop ? "Thick fog or haze" : air.visibility < VISIBILITY.maybe ? "Murky" : air.visibility < 9.9 ? "Some haze" : "Clear at the airport"),
    gauge("Sun", clock.format(sun.set).replace(/\s?([AP]M)/, " <small>$1</small>"), `Sunset. Last light ${clock.format(sun.dusk)}, sunrise ${clock.format(sun.rise)}`),
    gauge("Moon", `${Math.round(moon.lit * 100)}% <small>lit</small>`, moon.name, moonSvg(moon)),
  ].join(""));
}

function drawTides(now, today, tomorrow) {
  const tides = read("tides");
  if (!tides) return draw("days", "");
  const next = tides.find((t) => t.time > now);
  draw("days", [["Today", today], ["Tomorrow", tomorrow]].map(([title, start]) => {
    const end = nextDay(start);
    const items = tides.filter((t) => t.time >= start && t.time < end).map((t) => `<li class="tide ${t === next ? "next" : t.time <= now ? "past" : ""}">
      ${icon(t.type === "H" ? "high" : "low")}<p class="height">${feet(t.value)} <small>ft</small></p>
      <p class="when">${t.type === "H" ? "High" : "Low"} at ${clock.format(t.time)}</p></li>`);
    return `<section><h2>${title}'s tides <span>${longDate.format(start)}</span></h2><ul class="tides">${items.join("")}</ul></section>`;
  }).join(""));
}

function dayWeather(day) {
  const rows = (read("bay") || []).filter((r) => r.time >= day && r.time < nextDay(day) && r.temp != null);
  if (rows.length < 12) return "&ndash;";
  const rain = rows.reduce((sum, r) => sum + (r.rain ?? 0), 0);
  return `${Math.round(Math.max(...rows.map((r) => r.temp)))}&deg;, ${rain < 0.01 ? "dry" : rain < 0.1 ? "a few drops" : `${rain.toFixed(1)} in rain`}`;
}

function drawWeek(today) {
  const rows = [];
  for (let i = 0, day = today; i < 7; i++, day = nextDay(day)) {
    const cell = (activity) => {
      const plan = planDay(activity, day);
      if (plan.over) return `<td class="none">Done for today</td>`;
      if (plan.level === null) return `<td class="none">No call yet</td>`;
      return `<td><span class="chip chip-${plan.level}">${WORDS[plan.level]}</span> ${plan.level ? `<span class="hours">${shortClock(plan.from)} to ${shortClock(plan.to)}</span>` : ""}</td>`;
    };
    const sun = sunTimes(day);
    const winds = [];
    for (let t = sun.rise; t < sun.set; t += HOUR) { const c = conditions(t); if (c.wind !== null) winds.push(c.wind, c.gust ?? c.wind); }
    const heights = (read("tides") || []).filter((t) => t.time >= day && t.time < nextDay(day)).map((t) => t.value);
    rows.push(`<tr><th scope="row">${i ? weekday.format(day) : "Today"} <span>${shortDate.format(day)}</span></th>${cell("sail")}${cell(fishFrom)}
      <td>${bestBites(day, 1)[0]?.score ?? "&ndash;"}</td><td>${dayWeather(day)}</td><td>${winds.length ? `${Math.round(Math.max(...winds))} kn` : "&ndash;"}</td><td>${heights.length ? `${feet(Math.min(...heights))} to ${feet(Math.max(...heights))} ft` : "&ndash;"}</td></tr>`);
  }
  draw("week", `<table><thead><tr><th scope="col">Day</th><th scope="col">Sail</th><th scope="col">Fish</th><th scope="col">Bite <span>of 100</span></th><th scope="col">Weather</th><th scope="col">Top gust</th><th scope="col">Tide range</th></tr></thead><tbody>${rows.join("")}</tbody></table>`);
}

function render() {
  const now = Date.now();
  const today = startOfDay(now);
  const tomorrow = nextDay(today);
  // Once there's under two hours of daylight left, look to tomorrow.
  const useToday = now < sunTimes(today).set - 2 * HOUR;
  drawAlerts(now);
  drawNow(now);
  verdict("sail", "sail", useToday ? today : tomorrow, useToday);
  verdict("fishing", fishFrom, useToday ? today : tomorrow, useToday);
  drawChart(now);
  drawReport(now, useToday ? today : tomorrow, useToday);
  drawGauges(now, today);
  drawTides(now, today, tomorrow);
  drawWeek(today);
  window.drawTimeline?.(); // These live in map.js, topside.js and plate.js, which load after this
  window.drawScenes?.();
  window.drawPlate?.();
}

// ---- Controls ----
document.querySelectorAll("[name=from]").forEach((input) => {
  input.checked = input.value === fishFrom;
  input.onchange = () => {
    fishFrom = input.value;
    try { localStorage.setItem("fishFrom", fishFrom); } catch { /* Fine, it just won't be remembered. */ }
    render();
  };
});

const chart = $("chart");
function pick(t) {
  if (!chart.scale) return;
  const { day, end } = chart.scale;
  picked = t === null ? null : Math.min(end - MINUTE, Math.max(day, t));
  drawChart(Date.now());
}
const pickAt = (event) => {
  if (!chart.scale) return;
  const { left, right, day, end } = chart.scale;
  pick(day + ((event.clientX - chart.getBoundingClientRect().left - left) / (right - left)) * (end - day));
};
chart.onpointermove = pickAt;
chart.onpointerdown = pickAt;
chart.onpointerleave = (event) => { if (event.pointerType === "mouse") pick(null); };
chart.onkeydown = (event) => {
  const step = { ArrowRight: SLOT, ArrowUp: SLOT, ArrowLeft: -SLOT, ArrowDown: -SLOT }[event.key];
  if (step) { event.preventDefault(); pick((picked ?? Date.now()) + step); }
  if (event.key === "Escape") pick(null);
};
document.addEventListener("click", (event) => { if (event.target.closest(".retry")) refreshFeeds(true, render); });
addEventListener("resize", () => drawChart(Date.now()));

render();
refreshFeeds(true, render);
setInterval(() => { render(); refreshFeeds(false, render); }, 30 * 1000);
