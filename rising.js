// What rises through the water behind the fish: air from the divers and the seabed, and three jellyfish out of old books.
// The jellyfish are painted by swim.js, lying on their side like a fish, then turned so the bell points up.
(() => {
  const box = $("plate"), sea = box.querySelector(".sea"), floor = sea.querySelector(".floor img");
  if (REDUCED) return;
  const water = Object.assign(document.createElement("div"), { className: "rising" });
  sea.append(water);
  const phone = matchMedia("(max-width: 760px)"), rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

  const SLOW = 0.45; // Everything drifts while they sleep
  // ---- Bubbles ----
  // Where air comes out, as shares of the seabed picture. The three helmets puff most.
  const VENTS = [[0.305, 0.17], [0.372, 0.16], [0.425, 0.18], [0.305, 0.17], [0.372, 0.16], [0.425, 0.18], [0.09, 0.42], [0.7, 0.4], [0.87, 0.24]];
  function bubble([x, y], width, late, begun = 0) {
    const size = (width * rem()) / 16;
    const tall = floor.clientHeight * (1 - y), room = sea.clientHeight - tall;
    const far = Math.random() < 0.26 ? room * between(0.12, 0.45) : room * between(0.75, 1.02); // Some pop on the way up
    const air = document.createElement("i"), speed = 58 + size * 5; // Big ones rise faster
    air.style.cssText = `left:${x * floor.clientWidth + between(-14, 14)}px;bottom:${tall}px;--size:${size.toFixed(1)}px;--sway:${between(4, 13).toFixed(1)}px;--pace:${between(1.3, 2.6).toFixed(2)}s`;
    water.append(air);
    const trip = air.animate([{ transform: "none", scale: 0.5, opacity: 0 }, { opacity: 0.95, offset: Math.min(0.2, 60 / far) }, { opacity: 0.9, offset: 0.97 }, { transform: `translateY(${-far}px)`, scale: 1.2, opacity: 0 }], { duration: (far / speed) * 1000, delay: late, fill: "backwards" });
    trip.onfinish = () => air.remove();
    if (asleep) trip.playbackRate = SLOW;
    if (begun) trip.currentTime = begun * trip.effect.getTiming().duration;
  }
  const open = () => { const seen = VENTS.filter(([x]) => x * floor.clientWidth < sea.clientWidth - 20); return seen[Math.floor(Math.random() * seen.length)]; };
  function puff() {
    const from = open(), many = Math.round(between(2, phone.matches ? 4 : 6));
    for (let i = 0, late = 0; i < many; i++, late += between(90, 330)) bubble(from, Math.random() < 0.2 ? between(18, 28) : between(7, 16), late);
  }

  // ---- Jellyfish ----
  // shape: length over width. long: length in rems. show: how solid. The art is made by tools/make_sea.py.
  const JELLIES = [{ id: "pelagia", shape: 1.88, long: 27, show: 0.7 }, { id: "aurelia", shape: 0.68, long: 15.5, show: 0.8 }, { id: "rhizostoma", shape: 1.65, long: 23, show: 0.78 }];
  const LANES = [0.13, 0.48, 0.84];
  let jellies = [];
  function gather() {
    const lanes = [...LANES].sort(() => Math.random() - 0.5), third = Math.random();
    jellies = JELLIES.sort(() => Math.random() - 0.5).map((kind, i) => {
      const canvas = document.createElement("canvas");
      canvas.style.opacity = 0;
      water.append(canvas);
      return { ...kind, canvas, pen: canvas.getContext("2d"), motion: new Swim.Motion(kind), lane: lanes[i], up: (((i + third) / 3) % 1), nudge: between(-0.04, 0.04), seed: Math.random() * 9, age: 0 };
    });
  }
  function drift(jelly, dt, frame) {
    const { motion, canvas, pen } = jelly, tall = sea.clientHeight, wide = sea.clientWidth, long = jelly.long * rem() * (phone.matches ? 0.62 : 1);
    motion.step(dt);
    jelly.age += dt;
    if (jelly.up <= 1) jelly.up *= tall; // Starts out somewhere in the water
    jelly.up += dt * 3.5 * rem() * (phone.matches ? 0.7 : 1) * (0.4 + 1.5 * Math.max(0, Math.cos(motion.phase))); // Every squeeze is a push
    if (jelly.up > tall + long * 0.7) { // Off the top. Comes back from the seabed somewhere else.
      const taken = jellies.map((one) => one.lane), free = LANES.filter((lane) => !taken.includes(lane));
      jelly.up = floor.clientHeight * 0.45;
      jelly.lane = [...free, jelly.lane][Math.floor(Math.random() * (free.length + 1))];
      jelly.nudge = between(-0.04, 0.04);
    }
    const y = frame.bottom - jelly.up, d = Math.min(1.5, Math.max(1, devicePixelRatio)), w = long * 1.2, h = (long / jelly.shape) * 1.4;
    if (y < -long || y > innerHeight + long || !Swim.ready(jelly.id)) return;
    if (Math.abs(canvas.width - w * d) > 2) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; }
    if (!Swim.paint(pen, motion, { x: canvas.width / 2, y: canvas.height / 2, long: long * d })) return;
    const lean = 6 * Math.sin(jelly.age * 0.21 + jelly.seed), half = long / jelly.shape / 2 + 24; // Stays clear of the frame
    const x = Math.min(wide - half, Math.max(half, (jelly.lane + jelly.nudge) * wide)) + 12 * Math.sin(jelly.age * 0.17 + jelly.seed);
    canvas.style.transform = `translate(${x - w / 2}px, ${h / 2 - jelly.up}px) rotate(${90 + lean}deg)`;
    canvas.style.opacity = jelly.show * clamp((jelly.up - floor.clientHeight * 0.45) / (long * 0.8));
  }

  // ---- Only while you can see the water ----
  let last = null, near = false, wait = 0, begun = false;
  function rise(now) {
    if (!near) { last = null; return; }
    requestAnimationFrame(rise);
    const dt = Math.min(0.05, (now - (last ?? now)) / 1000) * (asleep ? SLOW : 1), frame = sea.getBoundingClientRect();
    last = now;
    if ((wait -= dt) < 0) { puff(); wait = between(0.6, 1.6); }
    jellies.forEach((jelly) => drift(jelly, dt, frame));
  }
  addEventListener("bedtime", () => water.getAnimations({ subtree: true }).forEach((a) => { if (!(a instanceof CSSAnimation)) a.updatePlaybackRate(asleep ? SLOW : 1); }));
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === near) return;
    near = entry.isIntersecting;
    water.getAnimations({ subtree: true }).forEach((a) => (near ? a.play() : a.pause()));
    if (!near) return;
    if (!begun) { begun = true; if (Swim.works()) gather(); for (let i = 0; i < (phone.matches ? 20 : 44); i++) bubble(open(), between(7, 21), 0, Math.random() * 0.9); }
    requestAnimationFrame(rise);
  }, { rootMargin: "300px" }).observe(box);
})();
