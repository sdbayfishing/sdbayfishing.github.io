// Sea life on the ropes. Each one is an old engraving, cut into thin strips that are shifted a little every frame,
// so the whale beats its tail, the crab steps and the seahorse sways.
const REM = parseFloat(getComputedStyle(document.documentElement).fontSize);
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (t) => Math.min(1, Math.max(0, t));
const between = (low, high) => low + Math.random() * (high - low);

// size: width in rem on big and small screens. ride: how much of its height sits above the rope.
// head: where the Z's come from. eye: middle x and y, half width, and the colors of the lid and its lashes. All shares of the drawing.
// bend(u, c): how far to shift the strip at u (0 to 1 along the body), as a fraction of its width.
const KINDS = {
  whale: {
    size: [30, 13], ride: 0.5, room: 0.08, speed: 0.05, range: [0.27, 0.985], cruises: true,
    head: [0.1, 0.02], eye: [0.265, 0.53, 0.016, "#17150f", "#e6dcc3"],
    bend: (u, c) => 0.036 * u ** 2.4 * Math.sin(c.beat - u * 2.1) - 0.006 * Math.sin(c.beat + 0.5) * (1 - u),
  },
  crab: {
    size: [8.5, 6], ride: 0.86, room: 0.05, speed: 0.3, rest: [1.5, 6], range: [0.03, 0.97], start: 0.68, head: [0.56, 0.2],
    // The legs reach out past the shell and step one after another. The shell only bobs.
    bend: (u, c) => { const out = Math.max(0, Math.abs(u - 0.5) - 0.17) / 0.33; return -c.going * (0.055 * out * Math.max(0, Math.sin(c.beat + u * 21)) + 0.008 * Math.sin(c.beat * 2)) - (1 - c.going) * 0.01 * out * Math.max(0, Math.sin(c.time * 1.3 + u * 4)); },
    pulse: 11,
  },
  seahorse: {
    size: [4, 3.2], ride: 0.9, room: 0.12, tall: true, spot: 0.8, head: [0.72, 0.1], eye: [0.55, 0.183, 0.075, "#e6dcc3", "#0a0b0b"],
    // Rows this time: the tail holds the rope and the rest leans with the water
    bend: (u, c) => 0.085 * (1 - u) ** 1.5 * Math.sin(c.time * 0.9 - (1 - u) * 1.6),
  },
  flyingfish: { size: [8, 5.5], leap: true, room: 0, bend: () => 0, head: [0.86, 0.1], eye: [0.889, 0.4, 0.034, "#e6dcc3", "#0a0b0b"] },
};

function load(name) {
  const img = new Image();
  img.src = `art/${name}.webp`;
  return img.decode().then(() => img);
}

function rig(canvas, img, kind) {
  const c = { canvas, img, kind, pen: canvas.getContext("2d"), time: between(0, 9), beat: 0, going: 0, wait: 0, nap: 0, awake: false };
  canvas.insertAdjacentHTML("afterend", ZZZ);
  c.snore = canvas.nextElementSibling;
  c.snore.style.setProperty("--snooze", `-${between(0, 5).toFixed(1)}s`);
  c.fit = () => {
    const rope = canvas.parentElement.clientWidth, dense = Math.min(3, Math.max(1, devicePixelRatio));
    const wide = Math.round(kind.size[innerWidth > 760 ? 0 : 1] * REM), high = Math.round(wide * img.height / img.width);
    if (c.rope === rope && c.wide === wide && c.dense === dense) return;
    Object.assign(c, { rope, wide, high, dense, pad: Math.ceil(wide * kind.room) });
    const w = kind.leap ? Math.min(rope, wide * 3.6) : wide + (kind.tall ? c.pad * 2 : 0), h = kind.leap ? wide * 0.88 : high + (kind.tall ? 0 : c.pad * 2);
    canvas.width = Math.round(w * dense); canvas.height = Math.round(h * dense);
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    // One copy at exactly the size it's shown, so the strips line up without seams
    c.sheet = document.createElement("canvas");
    c.sheet.width = Math.round(wide * dense); c.sheet.height = Math.round(high * dense);
    const pen = c.sheet.getContext("2d");
    pen.imageSmoothingQuality = "high";
    pen.drawImage(img, 0, 0, c.sheet.width, c.sheet.height);
    c.shut = kind.eye ? closeEye(c.sheet, kind.eye) : c.sheet;
    canvas.style.top = `${8 - (kind.leap ? h : (kind.tall ? 0 : c.pad) + high * kind.ride)}px`;
    if (kind.range) {
      c.low = rope * kind.range[0] * (rope < 760 ? 0.1 : 1); c.high = Math.max(c.low, rope * kind.range[1] - wide);
      c.x = c.goal = Math.min(c.high, Math.max(c.low, c.x ?? (kind.cruises ? c.high : rope * kind.start - wide / 2)));
    } else c.x = kind.leap ? rope * 0.5 - w / 2 : rope * kind.spot - w / 2;
    paint(c);
  };
  new ResizeObserver(c.fit).observe(canvas.parentElement);
  new IntersectionObserver(([seen]) => { c.awake = seen.isIntersecting; }, { rootMargin: "80px" }).observe(canvas);
  c.fit();
  return c;
}

// The same drawing with its eye shut
function closeEye(sheet, [x, y, r, skin, lash]) {
  const shut = document.createElement("canvas"), pen = shut.getContext("2d"), wide = r * sheet.width;
  shut.width = sheet.width; shut.height = sheet.height;
  pen.drawImage(sheet, 0, 0);
  pen.translate(x * sheet.width, y * sheet.height);
  pen.fillStyle = skin; pen.strokeStyle = lash; pen.lineCap = "round"; pen.lineWidth = Math.max(1.4, wide * 0.34);
  pen.beginPath(); pen.arc(0, 0, wide, 0, 7); pen.fill();
  pen.beginPath(); pen.arc(0, -wide * 0.35, wide * 0.95, 0.35, Math.PI - 0.35); pen.stroke();
  return shut;
}

// Bedtime: whoever is on the move finishes first, then only breathes
function doze(c, step) {
  if (c.dash !== undefined) return cruise(c, step);
  if (c.air !== undefined) return jump(c, step);
  c.goal = c.x; c.wait = 1.5;
  c.going *= 1 - Math.min(1, step * 5);
  c.beat += step * 0.4;
}

// It wanders: picks a spot on the rope, goes there, rests, picks another
function wander(c, step) {
  const { kind } = c, left = c.goal - c.x;
  const pace = kind.speed * c.wide;
  if (Math.abs(left) < 1) {
    c.wait -= step;
    if (c.wait <= 0) {
      c.goal = between(c.low, c.high);
      c.wait = between(...kind.rest);
    }
  }
  const want = Math.abs(left) < 1 ? 0 : clamp(Math.abs(left) / (pace * 0.6) + 0.15);
  c.going += (want - c.going) * Math.min(1, step * 5);
  c.x += Math.sign(left) * Math.min(Math.abs(left), pace * c.going * step);
  c.beat += step * kind.pulse * c.going;
}

// It swims slowly along the rope, then scurries backward to where it started, tail going like mad
const SCURRY = 1.1; // Seconds to get back
function cruise(c, step) {
  if (c.dash === undefined) {
    c.x -= c.kind.speed * c.wide * step * (1 + 0.35 * Math.sin(c.beat));
    c.beat += step * 1.5;
    if (c.x <= c.low) c.dash = 0;
    return;
  }
  c.dash = Math.min(1, c.dash + step / SCURRY);
  c.x = c.low + (c.high - c.low) * ease(c.dash);
  c.beat -= step * (1.5 + 20 * Math.sin(Math.PI * c.dash));
  if (c.dash === 1) c.dash = undefined;
}

const LEAP = 2.1; // Seconds in the air
function jump(c, step) {
  if (c.air === undefined) { c.wait -= step; if (c.wait <= 0) { c.air = 0; c.way = Math.random() < 0.5 ? -1 : 1; } return; }
  c.air += step / LEAP;
  if (c.air > 1.45) { c.air = undefined; c.wait = between(1.5, 5); }
}

function paint(c) {
  const { pen, kind, dense, canvas } = c, sheet = asleep ? c.shut : c.sheet;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  if (asleep) {
    const [x, y] = kind.head, tall = sheet.height / dense, side = kind.leap ? (canvas.width / dense - c.wide) / 2 : kind.tall ? c.pad : 0, up = kind.leap ? canvas.height / dense - tall * 0.8 : kind.tall ? 0 : c.pad;
    c.snore.style.transform = `translate(${(c.x + side + x * c.wide).toFixed(1)}px, ${(parseFloat(canvas.style.top) + up + y * tall).toFixed(1)}px)`;
  }
  if (kind.leap) return paintLeap(c);
  const strip = Math.max(1, Math.round(1.5 * dense)), pad = c.pad * dense, unit = sheet.width;
  if (kind.tall) for (let y = 0; y < sheet.height; y += strip) pen.drawImage(sheet, 0, y, unit, strip, pad + kind.bend(y / sheet.height, c) * unit, y, unit, strip);
  else for (let x = 0; x < unit; x += strip) pen.drawImage(sheet, x, 0, strip, sheet.height, x, pad + kind.bend(x / unit, c) * unit, strip, sheet.height);
  canvas.style.transform = `translateX(${c.x.toFixed(2)}px)`;
}

// Up out of the water, a long glide, and back in. The rope is the waterline.
function paintLeap(c) {
  const { pen, dense, canvas, wide, high } = c, sheet = asleep ? c.shut : c.sheet;
  canvas.style.transform = `translateX(${c.x.toFixed(2)}px)`;
  const air = REDUCED && !asleep ? 0.4 : c.air;
  if (air === undefined && c.nap) { // Asleep on the surface, half under water
    pen.setTransform(dense, 0, 0, dense, canvas.width / 2, canvas.height - high * dense * (0.3 - 0.9 * (1 - ease(c.nap))) - 1.5 * dense * Math.sin(c.time * 2));
    pen.rotate(-0.05 + 0.03 * Math.sin(c.time * 1.4));
    pen.drawImage(sheet, -wide / 2, -high / 2, wide, high);
    return;
  }
  if (air === undefined) return;
  const w = canvas.width / dense, h = canvas.height / dense, way = c.way ?? 1;
  const from = wide * 0.75, reach = w - from * 2, up = h - high * 0.6;
  const height = (t) => up * 4 * t * (1 - t) - high * 0.55;
  pen.setTransform(dense * way, 0, 0, dense, way < 0 ? canvas.width : 0, 0);
  if (air < 1) {
    pen.save();
    pen.translate(from + reach * air, h - height(air));
    pen.rotate(-Math.atan2((height(air + 0.01) - height(air - 0.01)), reach * 0.02) * 0.8 + 0.03 * Math.sin(c.time * 26));
    pen.drawImage(sheet, -wide / 2, -high / 2, wide, high);
    pen.restore();
  }
  if (REDUCED) return;
  pen.fillStyle = "#e6dcc3";
  for (const [born, x] of [[0.05, from + reach * 0.05], [0.93, from + reach * 0.97]]) {
    const age = (air - born) * LEAP;
    if (age < 0 || age > 0.9) continue;
    for (let k = 0; k < 11; k++) { // Drops, thrown the same way every time
      const vx = (k - 4.2) * 9 + (k % 3) * 5, vy = 62 + ((k * 37) % 50), y = vy * age - 120 * age * age, r = (1.6 + (k % 3) * 0.9) * (1 - age / 1.1);
      if (y > 0) { pen.beginPath(); pen.ellipse(x + vx * age, h - y, r * 0.8, r * 1.3, 0, 0, 7); pen.fill(); }
    }
  }
}

const critters = [];
for (const canvas of document.querySelectorAll(".critter")) {
  const name = canvas.classList[1];
  load(name).then((img) => critters.push(rig(canvas, img, KINDS[name]))).catch(() => canvas.remove()); // No picture, no critter
}

let tick = null;
function stir(now) {
  const step = Math.min(0.05, (now - (tick ?? now)) / 1000);
  tick = now;
  for (const c of critters) {
    if (!c.awake) continue;
    c.time += step * (asleep ? 0.4 : 1);
    c.nap = clamp(c.nap + (asleep && c.air === undefined ? step : -step) / 1.2);
    if (asleep) doze(c, step);
    else if (c.kind.cruises) cruise(c, step);
    else if (c.kind.range) wander(c, step);
    if (c.kind.leap && !asleep && !c.nap) jump(c, step);
    paint(c);
  }
  requestAnimationFrame(stir);
}
if (!REDUCED) requestAnimationFrame(stir);
else addEventListener("bedtime", () => critters.forEach((c) => { c.nap = asleep ? 1 : 0; paint(c); }));
