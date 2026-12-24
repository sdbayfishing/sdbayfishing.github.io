// The fishing report and the 24-hour fishing clock.
const turn = (t, day, end) => ((t - day) / (end - day)) * 360 + 180; // Midnight at the bottom, noon on top
const onDial = (r, angle) => `${(r * Math.sin(angle * RAD)).toFixed(1)} ${(-r * Math.cos(angle * RAD)).toFixed(1)}`;
const arc = (r, a, b) => `M${onDial(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${onDial(r, b)}`;

function fishClock(day, now) {
  const end = nextDay(day);
  const sun = sunTimes(day);
  const s = [`<svg class="fish-clock" viewBox="-190 -190 380 380" role="img" aria-label="24-hour clock showing the bite, moon times and tides"><circle class="dial" r="184"/><circle class="dial-in" r="152"/>`];
  // Night
  s.push(`<path class="dark-hours" d="${arc(168, turn(sun.set, day, end), turn(sun.rise, day, end) + 360)}"/>`);
  for (let h = 0; h < 24; h++) s.push(`<path class="tick-mark" d="M0 -152V${h % 6 ? -157 : -163}" transform="rotate(${h * 15})"/>`);
  for (const [h, word] of [[0, "12 AM"], [6, "6 AM"], [12, "12 PM"], [18, "6 PM"]]) {
    s.push(`<text class="hour" transform="translate(${onDial(171, h * 15 + 180)})" y="5">${word}</text>`);
  }
  // The bite, half an hour at a time
  for (let t = day; t < end; t += SLOT) {
    const bite = biteAt(conditions(t), sun);
    if (!bite) continue;
    const mid = turn(t + SLOT / 2, day, end);
    const top = 62 + bite.score * 0.58;
    s.push(`<path class="spoke spoke-${biteWord(bite.score).toLowerCase()}" d="M${onDial(62, mid)}L${onDial(top, mid)}"/>`);
  }
  // Moon times sit outside the bite, because they don't count toward it
  for (const m of moonTimes(day, end)) s.push(`<path class="moon-time${m.major ? " major" : ""}" d="${arc(130, turn(m.time - HOUR, day, end), turn(m.time + HOUR, day, end))}"/>`);
  for (const t of read("tides") || []) {
    if (t.time < day || t.time >= end) continue;
    const [x, y] = onDial(143, turn(t.time, day, end)).split(" ");
    s.push(`<circle class="tide-seat" cx="${x}" cy="${y}" r="14"/><use href="#icon-${t.type === "H" ? "high" : "low"}" x="${x - 9}" y="${y - 9}" width="18" height="18"/>`);
  }
  if (now >= day && now < end) s.push(`<path class="hand" transform="rotate(${turn(now, day, end)})" d="M-3 -54L0 -150L3 -54Z"/>`);
  s.push(`<circle class="face" r="54"/>`);
  return s.join("");
}

function rainOver(hours, now) {
  const rows = read("bay")?.filter((r) => r.time > now - hours * HOUR && r.time <= now);
  return rows?.length >= hours - 2 ? rows.reduce((sum, r) => sum + (r.rain ?? 0), 0) : null;
}

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;

// What each part gave over a stretch, in whole points that add up to its score.
function shareOut({ slots, score }) {
  const parts = Object.keys(BITE).map((name) => ({ name, exact: mean(slots.map((s) => s.points[name])) }));
  for (const p of parts) p.points = Math.floor(p.exact);
  let left = score - parts.reduce((sum, p) => sum + p.points, 0);
  for (const p of parts.toSorted((a, b) => b.exact % 1 - a.exact % 1)) {
    if (left > 0 && p.points < BITE[p.name]) { p.points++; left--; }
  }
  if (left < 0) parts.reduce((a, b) => (b.points > a.points ? b : a)).points += left;
  return Object.fromEntries(parts.map((p) => [p.name, p.points]));
}

// The story behind one stretch: a few words for the list, and a plain sentence for each part of the score.
function explain({ slots, from, to }, sun) {
  const rates = slots.map((s) => s.c.rate);
  const speed = mean(rates.map(Math.abs)), rising = mean(rates) > 0;
  const turns = Math.min(...rates) < -0.1 && Math.max(...rates) > 0.1;
  const pace = speed >= 1 ? "Fast" : speed >= CURRENT.some ? "Medium" : "Slow";
  const middle = (from + to) / 2, edge = Math.abs(middle - sun.rise) < Math.abs(middle - sun.set) ? "sunrise" : "sunset";
  const dim = slots.filter((s) => s.lowLight).length / slots.length;
  const dark = middle < sun.rise || middle > sun.set;
  const glasses = new Set(slots.map(({ t }) => { const p = pressureAt(t); return !p ? "none" : p.change <= -1 ? "falling" : p.change >= 1.5 ? "rising" : "steady"; }));
  const glass = glasses.size > 1 ? "mixed" : [...glasses][0];
  const winds = slots.map((s) => s.c.wind).filter((w) => w !== null), wind = winds.length ? mean(winds) : null;
  return {
    rising, turns,
    short: `${turns ? "Tide turning" : `${pace === "Medium" ? "" : `${pace} `}${rising ? "rising" : "falling"} tide`}, ${dim >= 0.5 ? `around ${edge}` : dim ? `partly near ${edge}` : dark ? "in the dark" : "in full daylight"}`,
    current: `${turns ? "The tide turns in this stretch, moving" : rising ? "The tide is rising" : "The tide is falling"} about ${speed.toFixed(1)} ft an hour. ${pace === "Fast" ? "That's quick, and moving water carries food to the fish."
      : pace === "Medium" ? "That's a medium pace. The faster it moves, the more food it carries to the fish." : "That's slow, so less food drifts past the fish."}`,
    light: dim === 1 ? `It's right around ${edge}. Fish feel safer in dim light and come out to hunt.` : dim ? `${dim >= 0.5 ? "Most" : "Part"} of it is close to ${edge}, when dim light makes fish bolder.`
      : dark ? "It's dark. Some fish feed at night, so it gets half." : "It's full daylight. Fish are often warier, so look deeper or in the shade.",
    pressure: { falling: "The barometer is falling. Many anglers say fish feed hard before the weather changes.", rising: "The barometer is rising. Many anglers say fish slow down until it levels off.",
      steady: "The barometer is steady, which doesn't help or hurt much.", mixed: "The barometer changes course in this stretch, so it gets part of the points.", none: "No barometer figures for then, so it gets a middle score." }[glass],
    wind: wind === null ? "No wind forecast for then, so this assumes it's calm." : `${wind < 10 ? "Light wind" : wind < 15 ? "Breezy" : "Windy"}, about ${Math.round(wind)} kn. ${wind < 10 ? "Easy to cast, and easy to feel a nibble." : "That makes it harder to cast and to feel a nibble."}`,
  };
}

function lureTip(now) {
  const rain = rainOver(24, now), rain3 = rainOver(72, now);
  if (rain3 === null) return "Can't check for recent rain right now, so look at the water. If it's clear, use natural colors and thin line. If it's murky, use something bright or smelly so fish can find it.";
  if (rain3 >= 0.2) return `${rain3.toFixed(1)} inches of rain in three days, so expect murky water near drains and creeks. Use something bright or smelly so fish can find it. The county advises staying out of the water for three days after rain.`;
  if (rain >= 0.05) return "A little rain in the last day, so it may be murky near drains and creeks. Something bright or smelly is easier for fish to find there.";
  return "Hardly any rain, so the water should be fairly clear. Fish can see well, so use natural colors and thin line.";
}

const PARTS = [["current", "Moving water"], ["light", "Low light"], ["pressure", "Air pressure"], ["wind", "Calm wind"]];
let chosenBite = null; // The stretch being explained, by its start. The best one unless you pick another.

function biteScale(score) {
  const bands = BITE_WORDS.toReversed().map(([least, word], i, all) => ({ least, word, most: all[i + 1]?.[0] ?? 100 }));
  return `<div class="bite-scale" role="img" aria-label="${score} on a scale of 0 to 100. ${bands.map((b) => `${b.word} is ${b.least} and up`).join(", ")}.">
    <div class="bite-bands">${bands.map((b) => `<span class="band-${b.word.toLowerCase()}" style="flex:${b.most - b.least}">${b.word}</span>`).join("")}</div>
    ${bands.map((b) => `<small style="left:${b.least}%">${b.least}</small>`).join("")}<small style="left:100%">100</small>
    <b class="bite-mark" style="left:${score}%">${score}</b></div>`;
}

const keyRow = (art, name, meaning) => `<li><svg viewBox="0 0 40 24" aria-hidden="true">${art}</svg><span><b>${name}</b> ${meaning}</span></li>`;
const CLOCK_KEY = [
  keyRow('<path class="spoke" d="M5 22V15M12 22V12"/><path class="spoke spoke-good" d="M20 22V8"/><path class="spoke spoke-great" d="M28 22V4M35 22V2"/>', "Rays", "Longer is a better bite"),
  keyRow('<path class="dark-hours" d="M2 12H38" style="stroke-width:16"/>', "Gray ring", "Night"),
  keyRow('<use href="#icon-high" x="8" width="24" height="24"/>', "Whale tail", "High tide"),
  keyRow('<use href="#icon-low" x="8" width="24" height="24"/>', "Anchor", "Low tide"),
  keyRow('<path class="moon-time major" d="M3 16Q20 6 37 16"/>', "Red bar", "Moon overhead or underfoot"),
  keyRow('<path class="moon-time" d="M3 16Q20 6 37 16"/>', "Red dots", "Moonrise or moonset"),
].join("");

function drawReport(now, day, isToday) {
  const best = bestBites(day, 3);
  if (!best.length) return draw("report", `<p class="empty">${FEEDS.curve.failed ? "The tides didn't load, so there's no report." : "Reading the water&hellip;"}</p>`);
  draw("report", `<div class="clock-box"><div class="diver"><img src="art/helmet.svg" alt="" width="680" height="860">
      <div class="glass-pane" id="bite-dial"></div><p class="plate" id="bite-plate"></p><div class="bubbles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
      <div class="clock-key"><p>The clock covers 24 hours, with noon at the top and midnight at the bottom.</p><ul class="key" id="bite-key"></ul></div></div>
    <div class="report-text" id="bite-text"></div><div class="bite-tips" id="bite-tips"></div>`);

  const sun = sunTimes(day);
  const place = Math.max(0, best.findIndex((w) => w.slots[0].t === chosenBite));
  const shown = best[place], story = explain(shown, sun), points = shareOut(shown);
  const span = (w) => `${clock.format(w.from)} to ${clock.format(w.to)}`;

  draw("bite-dial", `${fishClock(day, now)}<text class="clock-score" y="-1">${shown.score}</text><text class="clock-of" y="17">of 100</text><text class="clock-word" y="37">${biteWord(shown.score)}</text></svg>`);
  draw("bite-plate", `<b>${["Best bite", "Second best", "Third best"][place]}</b>${span(shown)}`);
  draw("bite-key", CLOCK_KEY + (now >= day && now < nextDay(day) ? keyRow('<path class="hand" d="M4 9L36 12L4 15Z"/>', "Red hand", "The time now") : ""));

  draw("bite-text", `<h3 class="headline">${isToday ? "Today" : "Tomorrow"}'s best bite: <span>${span(best[0])}</span></h3>
    <p>The bite score is how eager the fish should be to eat, out of 100. It's a guide, not your odds of catching one.</p>
    ${biteScale(shown.score)}
    <ol class="best">${best.map((w, i) => `<li><button type="button" data-bite="${w.slots[0].t}" aria-pressed="${i === place}"><strong>${w.score}</strong><span><b>${span(w)}</b><small>${capital(explain(w, sun).short)}</small></span><em>${biteWord(w.score)}</em></button></li>`).join("")}</ol>
    <h3>Why ${shown.score}?</h3>
    <p>Four things add up to the score. Pick another time above to see its score explained.</p>
    <ul class="bite-parts">${PARTS.map(([name, title]) => `<li><h4>${title}</h4><span><b>${points[name]}</b> of ${BITE[name]} points</span><i style="--got:${(points[name] / BITE[name] * 100).toFixed(0)}%"></i><p>${story[name]}</p></li>`).join("")}</ul>`);

  draw("bite-tips", `<div><h3>Where to try</h3><p>${story.turns ? "The tide turns in this stretch. Try the edges of channels, where fish wait for the water to start moving again."
      : story.rising ? "On a rising tide, fish follow the water into the shallows to feed. Try sand flats, rock walls and eelgrass, the grassy patches underwater."
      : "A falling tide pulls small baitfish off the shallows, and bigger fish wait below for them. Try drop-offs, channel edges and creek mouths."}</p></div>
    <div><h3>What to use</h3><p>${lureTip(now)}</p></div>
    <div><h3>Moon times</h3><p>Plenty of anglers swear by these, but they don't count toward the score. Underfoot means the moon is on the far side of the Earth.</p>
      <ul>${moonTimes(day, nextDay(day)).map((m) => `<li>${capital(m.name.replace("Moon ", ""))} <b>${clock.format(m.time)}</b></li>`).join("")}</ul></div>`);
}

document.getElementById("report").addEventListener("click", (event) => {
  const picked = event.target.closest("[data-bite]");
  if (!picked) return;
  chosenBite = Number(picked.dataset.bite);
  render();
  document.querySelector(`[data-bite="${chosenBite}"]`)?.focus({ preventScroll: true });
});
