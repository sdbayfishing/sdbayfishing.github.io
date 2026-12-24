// The moving parts at the top of the page: the warning banner, the emblem, and the little scenes under Sail and Fish.

// ---- The banner: a strip of sailcloth that ripples while the warning runs along it.
const CLOTH = 78; // Height of the strip on the page
const RUN = 48; // Pixels the words travel each second
const picture = (name) => { const img = new Image(); img.src = `art/${name}.svg`; return img; };
const clothArt = Object.fromEntries(["cloth", "cloth-fold", "cloth-shine", "emblem-star"].map((name) => [name, picture(name)]));
const banner = { canvas: null, travel: 0, clock: 0, speed: 1 };

// One long flat strip of cloth and one of lettering, both meeting themselves end to end.
function cutCloth(width, scale) {
  const sheet = (w) => {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * scale); c.height = CLOTH * scale;
    const pen = c.getContext("2d");
    pen.scale(scale, scale);
    pen.textBaseline = "middle";
    return pen;
  };
  const BIG = '700 38px "Grenze Gotisch", Georgia, serif', SMALL = "600 25px Grenze, Georgia, serif";
  const ruler = sheet(1);
  const size = (font, text) => { ruler.font = font; return ruler.measureText(text).width; };
  const words = warnings.map((w) => ({ ...w, big: size(BIG, w.event), small: size(SMALL, w.when) }));
  const gap = 46, badge = 40;
  const once = words.reduce((sum, w) => sum + w.big + 14 + w.small + gap * 2 + badge, 0);
  const times = Math.max(1, Math.ceil((width + 200) / once));
  const length = Math.round(once * times);

  const cloth = sheet(length + 8), letters = sheet(length + 8);
  const tiles = Math.max(1, Math.round(length / (CLOTH * 10)));
  for (let k = 0; k <= tiles; k++) cloth.drawImage(clothArt.cloth, k * length / tiles, 0, length / tiles + 1, CLOTH);
  letters.filter = "url(#rough)"; // Roughs up the letters like the headings. Browsers without it just draw them clean.
  const middle = CLOTH / 2 + 1;
  const write = (font, text, x, y) => {
    letters.font = font;
    letters.fillStyle = "#0a0b0b"; letters.fillText(text, x + 2, y + 2.5);
    letters.fillStyle = "#f4ecd8"; letters.fillText(text, x, y);
  };
  let x = gap / 2;
  for (let k = 0; k < times; k++) {
    for (const w of words) {
      write(BIG, w.event, x, middle);
      write(SMALL, w.when, x + w.big + 14, middle + 2);
      x += w.big + 14 + w.small + gap;
      letters.fillStyle = "#0a0b0b";
      letters.beginPath(); letters.arc(x + badge / 2, middle, badge / 2, 0, 7); letters.fill();
      letters.drawImage(clothArt["emblem-star"], x + 4, middle - badge / 2 + 4, badge - 8, badge - 8);
      x += badge + gap;
    }
  }
  return { cloth: cloth.canvas, letters: letters.canvas, length, scale };
}

const ripple = (x, t) => 5.5 * Math.sin(x / 54 + t * 1.9) + 1.8 * Math.sin(x / 23 + t * 2.7);

function paintBanner() {
  const { canvas, strip } = banner;
  const width = canvas.clientWidth, height = canvas.clientHeight, scale = strip.scale;
  if (canvas.width !== Math.round(width * scale)) { canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale); }
  const pen = canvas.getContext("2d");
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.clearRect(0, 0, width, height);
  const top = (height - CLOTH) / 2, t = banner.clock, step = 4;
  const lay = (sheet) => {
    for (let x = 0; x < width; x += step) {
      const from = (x + banner.travel) % strip.length;
      pen.drawImage(sheet, from * scale, 0, (step + 0.5) * scale, CLOTH * scale, x, top + ripple(x, t), step + 0.5, CLOTH);
    }
  };
  lay(strip.cloth);
  // Shade one side of every ripple and catch the light on the other
  const lap = 2 * Math.PI * 54;
  for (let k = Math.floor(t * 1.9 / (2 * Math.PI)) - 1; k * lap - t * 1.9 * 54 < width + 100; k++) {
    const x = k * lap - t * 1.9 * 54;
    pen.globalAlpha = 0.55;
    pen.drawImage(clothArt["cloth-fold"], x - 55, top + 9 + ripple(x, t), 110, CLOTH - 18);
    pen.drawImage(clothArt["cloth-shine"], x + lap / 2 - 45, top + 11 + ripple(x + lap / 2, t), 90, CLOTH - 22);
    pen.globalAlpha = 1;
  }
  lay(strip.letters);
}

async function rigBanner(canvas) {
  // Wait for the lettering and the cloth, but don't let a missing font hold up a warning.
  const fonts = Promise.all(['700 38px "Grenze Gotisch"', "600 25px Grenze"].map((f) => document.fonts.load(f)));
  await Promise.all([Promise.race([fonts, new Promise((done) => setTimeout(done, 2500))]).catch(() => {}), ...Object.values(clothArt).map((img) => img.decode())]);
  if (banner.canvas !== canvas) return;
  const cut = () => {
    if (!canvas.clientWidth) return;
    if (!banner.strip || banner.width < canvas.clientWidth) {
      banner.width = canvas.clientWidth;
      banner.strip = cutCloth(banner.width, Math.min(2, Math.max(1, devicePixelRatio)));
    }
    paintBanner();
  };
  banner.strip = null;
  cut();
  new ResizeObserver(cut).observe(canvas);
}

// Called after the warnings are drawn; only starts over when they changed.
window.flyBanner = () => {
  const canvas = document.querySelector("#alerts canvas");
  if (canvas === banner.canvas) return;
  banner.canvas = canvas;
  banner.strip = null;
  if (canvas) rigBanner(canvas).catch(() => { // No art, so show the plain words instead
    canvas.hidden = true;
    canvas.previousElementSibling.className = "alert-off";
  });
};

function moveBanner(step) {
  const { canvas, strip } = banner;
  if (!strip || canvas.getBoundingClientRect().bottom < 0) return;
  // Holds still to be read when you point at it, reach it with the keyboard or open it
  const hold = canvas.parentElement.matches(":hover, :focus-visible") || canvas.closest("details").open;
  banner.speed += ((hold ? 0 : 1) - banner.speed) * Math.min(1, step * 4);
  banner.travel = (banner.travel + RUN * banner.speed * step) % strip.length;
  banner.clock += step * (0.35 + 0.65 * banner.speed);
  paintBanner();
}

// ---- The emblem. Each click is one lap: the rope spins, the sea rolls, the sloop rides it and the skull swells up.
// Everything follows one number, so it all winds down together and stops exactly where it started.
const emblem = document.getElementById("emblem");
const layer = (name) => emblem.querySelector(`.${name}`);
const swells = [...emblem.querySelectorAll(".swell")].map((img, k) => ({ img, crests: [3, 4, 5][k], share: [150 / 1100, 190 / 1180, 230 / 1260][k] * 100 }));
const lap = { at: 0, goal: 0, speed: 0 };
const EAGER = 0.95; // Higher gets it done sooner
emblem.onclick = () => { lap.goal = Math.min(lap.goal + 1, Math.ceil(lap.at) + 3); };

function moveEmblem(step) {
  if (lap.goal === lap.at) return;
  lap.speed += (EAGER * EAGER * (lap.goal - lap.at) - 2 * EAGER * lap.speed) * step;
  lap.at += lap.speed * step;
  if (Math.abs(lap.goal - lap.at) < 0.0004 && Math.abs(lap.speed) < 0.0004) Object.assign(lap, { at: 0, goal: 0, speed: 0 });
  const push = Math.min(2, lap.speed / (EAGER / Math.E)); // 1 at the height of a single click
  const phase = lap.at * 6 * Math.PI;
  layer("rope").style.transform = `rotate(${(lap.at * 540).toFixed(2)}deg)`;
  layer("skull").style.transform = `scale(${(0.66667 * (1 + 0.27 * push)).toFixed(4)})`;
  layer("eye").style.transform = `rotate(${(lap.at * -720).toFixed(2)}deg)`;
  layer("boat").style.transform = `translate(${(-9 * push * Math.sin(phase / 2)).toFixed(2)}%, ${(-9 * push * Math.sin(phase)).toFixed(2)}%) rotate(${(7 + 13 * push * Math.cos(phase)).toFixed(2)}deg)`;
  swells.forEach(({ img, crests, share }, k) => {
    const along = ((lap.at * crests) % 1 + 1) % 1;
    img.style.transform = `translate(${(-along * share).toFixed(3)}%, ${(-4 * push * Math.sin(phase + k * 1.7)).toFixed(2)}%)`;
  });
}

// ---- The scenes: what the bay is doing this minute.
const sailScene = $("sail-scene"), fishScene = $("fish-scene");
const within = (x, low, high) => Math.min(high, Math.max(low, x));
function setVars(box, vars) {
  for (const [name, value] of Object.entries(vars)) if (box.style.getPropertyValue(name) !== value) box.style.setProperty(name, value);
}

window.drawScenes = () => {
  const now = Date.now();
  const today = startOfDay(now);
  const sun = sunTimes(today);
  const c = conditions(now);
  const air = read("airport");
  const measured = air?.wind != null;
  const wind = measured ? air.wind : c.wind;
  const from = measured ? air.from : c.from;

  draw("sail-now", `<strong>Right now</strong><span>${wind === null ? "Waiting for a wind reading" : wind < 1 ? "Not a breath of wind"
    : `Wind ${Math.round(wind)} kn${from === null ? "" : ` from the ${point(from)}`}${measured && air.gust ? `, gusts to ${Math.round(air.gust)}` : ""}`}${measured ? `, measured ${clock.format(air.windTime)}` : ""}</span>`);
  const blow = Math.round((wind ?? 0) / 2) * 2; // In steps, so small changes don't restart the motion
  const day = now > sun.rise && now < sun.set;
  const setBefore = now < sun.rise ? sunTimes(startOfDay(today - 12 * HOUR)).set : sun.set;
  const riseAfter = now < sun.rise ? sun.rise : sunTimes(nextDay(today)).rise;
  const across = day ? (now - sun.rise) / (sun.set - sun.rise) : (now - setBefore) / (riseAfter - setBefore);
  setVars(sailScene, {
    "--heel": `${within(blow * 0.9, 1, 20)}deg`, "--sea": `${within(8 - blow * 0.3, 2.2, 8).toFixed(1)}s`,
    "--wind": `${within(140 / (blow + 3), 5, 40).toFixed(1)}s`, "--gusts": String(blow < 2 ? 0 : within(0.25 + blow * 0.04, 0, 0.9).toFixed(2)),
    "--sky-x": (8 + across * 84).toFixed(1), "--sky-y": (56 - 36 * Math.sin(Math.PI * across)).toFixed(1),
  });
  const sky = sailScene.querySelector(".sky"), body = `art/${day ? "sun" : "moon"}.svg`;
  if (sky.getAttribute("src") !== body) sky.src = body;

  const level = read("level")?.value ?? c.tide;
  const temp = read("temp")?.value;
  const bite = biteAt(c, sun);
  const flow = c.rate === null ? "" : Math.abs(c.rate) < 0.15 ? ", slack" : c.rate > 0 ? " and rising" : " and falling";
  draw("fish-now", `<strong>Right now</strong><span>${level === null ? "Waiting for the tide" : `Water ${feet(level)} ft${flow}`}${temp == null ? "" : `, ${Math.round(temp)}\u00b0F`}${bite ? `. Bite ${bite.score} of 100, ${biteWord(bite.score).toLowerCase()}` : ""}</span>`);
  fishScene.dataset.from = fishFrom;
  // The pier stands still and the real tide climbs up and down it
  setVars(fishScene, { "--water": `${(6.75 - within(level ?? 3, -2.5, 8.5) * 0.18).toFixed(2)}rem`, "--nibble": `${within(Math.round(15 - (bite?.score ?? 0) / 9), 4, 14)}s` });

  // Better bite, more fish. Faster water, faster fish. They're whatever is in season this month.
  const month = Number(numericDate.format(now).split("/")[0]);
  const drawn = FISH.filter((f) => f.scene);
  const about = [...drawn.filter((f) => f.best.includes(month)), ...drawn.filter((f) => !f.best.includes(month) && f.around.includes(month))];
  const count = bite ? 1 + Math.round(bite.score / 25) : 2;
  const pace = 26 - Math.round(within(Math.abs(c.rate ?? 0) / CURRENT.strong, 0, 1) * 3) * 3;
  draw("shoal", about.length ? Array.from({ length: count }, (_, k) => {
    const f = k % 3 === 2 && about[1] ? about[1 + (k % (about.length - 1))] : about[0];
    return `<span style="--lane:${[8, 48, 26, 66, 0][k]}%;--pace:${pace + [0, 7, 3, 11, 5][k]}s;--start:-${[4, 15, 21, 9, 27][k]}s;--long:${[5.4, 4.4, 5.8, 4, 3.6][k]}rem"><img src="art/${f.scene}.svg" alt="">${ZZZ}</span>`;
  }).join("") : "");
};

let before = null;
function sail(now) {
  const step = Math.min(0.05, (now - (before ?? now)) / 1000);
  before = now;
  moveBanner(step);
  moveEmblem(step);
  requestAnimationFrame(sail);
}
flyBanner();
drawScenes();
if (!REDUCED) requestAnimationFrame(sail);
