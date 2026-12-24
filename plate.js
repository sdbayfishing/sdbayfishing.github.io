// The fish guide: one big plate from an old sea atlas. Every fish gets stamped onto it from a real engraving.
// It covers one water at a time: the bay, the coast, or the lakes and rivers (waters.js).
// Up top, one at a time gets a closer look: stamped, painted, a short swim, then it settles and gives you a wink.
// They take turns until you pick one.
// Down in the lists they hold still like prints, and now and then one of them wakes up. How they move is in swim.js.
(() => {
  const box = $("plate"), closeup = $("closeup"), tank = closeup.querySelector(".tank"), glass = tank.querySelector("canvas"), stamp = $("season-stamp"), seek = $("seek-fish"), found = $("found-fish");
  const phone = matchMedia("(max-width: 760px)");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const TURN = 14; // Seconds each fish stays up
  const thisMonth = () => Number(numericDate.format(Date.now()).split("/")[0]);
  let month = thisMonth(), today = month, water = "bay", here = WATERS.bay, byId = {}, shown = null, line = [], turns = !REDUCED, clock = 0;

  // ---- Bedtime ----
  // Up close, swim.js shuts their eyes. The flat prints get a small lid laid over each eye, cut from the skin just behind it.
  const sight = (f) => BODIES[f.id].eye.split(", ").map((e) => e.split(" ").slice(0, 4).map((n) => n / 100));
  const EDGE = 1.25; // How far past the eye a lid's canvas goes
  function lid(img, f, [x, y, wide, high]) {
    const c = document.createElement("canvas"), pen = c.getContext("2d"), { naturalWidth: w, naturalHeight: h } = img;
    c.className = "lid";
    c.width = 72; c.height = Math.round((72 * high * h) / (wide * w));
    Object.assign(c.style, { left: `${(x - wide * EDGE) * 100}%`, top: `${(y - high * EDGE) * 100}%`, width: `${wide * EDGE * 200}%`, height: `${high * EDGE * 200}%` });
    const a = 36 / EDGE, b = c.height / 2 / EDGE;
    pen.translate(36, c.height / 2);
    pen.beginPath(); pen.ellipse(0, 0, a * 1.1, b * 1.1, 0, 0, 7); pen.save(); pen.clip();
    const back = f.faces === "right" ? -1 : 1;
    pen.filter = "blur(2px)";
    for (const away of [3.1, 2.3]) pen.drawImage(img, (x - wide * EDGE + back * away * wide) * w, (y - high * EDGE) * h, 2 * wide * EDGE * w, 2 * high * EDGE * h, -36, -c.height / 2, 72, c.height);
    pen.filter = "none";
    pen.fillStyle = "rgb(27 24 18 / .1)"; pen.fillRect(-36, -c.height / 2, 72, c.height);
    pen.restore();
    pen.strokeStyle = "#1b1812"; pen.lineCap = "round";
    const arc = (size, tall, from, to, thick, show) => { pen.globalAlpha = show; pen.lineWidth = thick * Math.min(a, b); pen.beginPath(); pen.ellipse(0, 0, a * size, b * tall, 0, from, to); pen.stroke(); };
    arc(1.02, 0.46, 0.12, Math.PI - 0.12, 0.3, 1); arc(0.8, 0.5, Math.PI + 0.5, 2 * Math.PI - 0.5, 0.13, 0.55); arc(1.05, 1.05, 0, 7, 0.1, 0.5);
    return c;
  }
  function tuckIn() {
    document.querySelectorAll("#fish .imprint").forEach((print, i) => {
      if (print.querySelector(".lid")) return;
      const img = print.querySelector("img"), fish = byId[print.parentElement.dataset.fish];
      const close = () => { if (!print.querySelector(".lid")) img.after(...sight(fish).map((eye) => lid(img, fish, eye))); };
      print.style.setProperty("--nod", `${(i % 7) * 0.13}s`);
      if (img.complete && img.naturalWidth) close(); else img.addEventListener("load", close, { once: true });
      if (i % 4 === 1) { // A few of them snore
        const [[x, y]] = sight(fish);
        print.insertAdjacentHTML("beforeend", ZZZ);
        Object.assign(print.lastElementChild.style, { left: `${x * 100}%`, top: `${y * 100 - 14}%` });
        print.lastElementChild.style.setProperty("--snooze", `-${((i * 1.37) % 5.4).toFixed(2)}s`);
      }
    });
  }

  // ---- The lists ----
  const when = (f) => (f.best.includes(month) ? "best" : f.around.includes(month) ? "around" : "away");
  const back = (f) => MONTHS[ALL_YEAR.map((k) => (month - 1 + k) % 12).find((m) => f.around.includes(m + 1))];
  const picture = (f) => `<img src="art/fish/${f.id}.webp" width="640" height="${Math.round(640 / f.shape)}" alt="" loading="lazy" decoding="async">`;
  // Nobody stamps perfectly straight, so each one sits a little crooked, always the same way
  const crooked = (f) => (((FISH.findIndex((one) => one.id === f.id) * 37) % 11) - 5) * 0.32;
  const card = (f) => `<li style="--r:${f.shape};--tilt:${crooked(f).toFixed(2)}deg"><button type="button" data-fish="${f.id}"><span class="imprint">${picture(f)}</span><strong>${markIcon(markOf(f), says(markOf(f))[0])} ${f.name}</strong><em>${f.latin}</em></button></li>`;

  const says = (name) => here.marks[name] ?? MARKS[name]; // What a mark means in this water

  // Prints land one after another as they come into view
  const landing = new IntersectionObserver((entries) => {
    let n = 0;
    for (const { target, isIntersecting } of entries) if (isIntersecting) { target.style.setProperty("--wait", `${n++ * 70}ms`); target.classList.add("landed"); landing.unobserve(target); }
  }, { threshold: 0.3 });

  function lay() {
    const best = here.fish.filter((f) => when(f) === "best"), around = here.fish.filter((f) => when(f) === "around"), away = here.fish.filter((f) => when(f) === "away");
    const name = MONTHS[month - 1];
    draw("plate-number", `Plate ${ROMAN[month - 1]}. ${name}`);
    draw("plate-months", MONTHS.map((m, i) => `<button type="button" data-month="${i + 1}" aria-pressed="${i + 1 === month}" aria-label="${m}${i + 1 === today ? ", now" : ""}"${i + 1 === today ? ' class="now"' : ""}>${m.slice(0, 3)}</button>`).join(""));
    const few = phone.matches && around.length > 9 && !box.dataset.all;
    sleep();
    draw("fish", `${best.length ? `<h3><span>At their best in ${name}</span></h3><ul>${best.map(card).join("")}</ul>` : ""}
      <h3><span>${best.length ? "Also around" : `Around in ${name}`}</span></h3><ul>${(few ? around.slice(0, 8) : around).map(card).join("")}</ul>
      ${few ? `<button type="button" id="more-fish">Show ${around.length - 8} more</button>` : ""}
      ${away.length ? `<details><summary>Not around in ${name} (${away.length})</summary><ul>${away.map(card).join("")}</ul></details>` : ""}`);
    landing.disconnect();
    document.querySelectorAll("#fish li").forEach((li) => landing.observe(li));
    line = [...best, ...around];
    sift();
    mark();
    if (asleep) tuckIn();
  }
  const mark = () => document.querySelectorAll("#fish [data-fish]").forEach((b) => b.toggleAttribute("aria-current", b.dataset.fish === shown?.id));

  // ---- Good to eat? ---- The legend. Press a mark and the fish that carry it stand out.
  let sought = null;
  function sift() {
    const used = Object.keys(MARKS).filter((name) => here.fish.some((f) => markOf(f) === name));
    if (!used.includes(sought)) sought = null;
    draw("marks", `<p>Good to eat?</p><ul style="--marks:${used.length}">${used.map((name) => `<li><button type="button" data-mark="${name}" aria-pressed="${name === sought}">${markIcon(name, says(name)[0])}<span><strong>${says(name)[0]}</strong>${says(name)[1]}</span></button></li>`).join("")}</ul>
      <p class="from">${here.advice}</p>`);
    document.querySelectorAll("#fish li").forEach((li) => li.classList.toggle("passed", Boolean(sought) && markOf(byId[li.firstElementChild.dataset.fish]) !== sought));
  }
  $("marks").addEventListener("click", (event) => {
    const name = event.target.closest("[data-mark]")?.dataset.mark;
    if (!name) return;
    sought = name === sought ? null : name;
    if (sought && $("more-fish")) { box.dataset.all = "yes"; lay(); } else sift(); // A phone starts with a short list, so look through all of it
    const away = document.querySelector("#fish details");
    if (sought && away && !document.querySelector("#fish > ul > li:not(.passed)")) away.open = true; // They're all out of season
    document.querySelector(`[data-mark="${name}"]`).focus({ preventScroll: true });
  });

  // ---- A closer look ----
  function describe(f) {
    const state = when(f), now = month === today;
    draw("closeup-notes", `<h3>${f.name}</h3><p class="latin"><em>${f.latin}</em>${f.also ? `, also called ${f.also}` : ""}</p>
      <p class="season">${state === "best" ? (now ? "At its best right now" : `At its best in ${MONTHS[month - 1]}`) : state === "around" ? (now ? "Around now" : `Around in ${MONTHS[month - 1]}`) : `Back in ${back(f)}`}</p>
      <div class="months" aria-hidden="true">${ALL_YEAR.map((m) => `<i class="${f.best.includes(m) ? "prime" : f.around.includes(m) ? "around" : ""}${m === month ? " here" : ""}">${"JFMAMJJASOND"[m - 1]}</i>`).join("")}</div>
      <dl><dt>Where</dt><dd>${f.where} <a href="#haunts">${here.see}</a></dd><dt>Bait</dt><dd>${f.bait}</dd><dt>Size</dt><dd>Grows to ${f.size}.</dd><dt>Keeping it</dt><dd>${f.keep}</dd><dt>Eating it</dt><dd>${markIcon(markOf(f), says(markOf(f))[0])} ${here.eating(f)}</dd></dl>
      ${f.cousin || f.drawn ? `<p class="cousin">${f.cousin ? `The drawing shows its close cousin, ${f.cousin}.` : `Drawn from ${f.drawn}.`}</p>` : ""}`);
    ink(state === "best" ? ["At its best", MONTHS[month - 1]] : state === "around" ? ["Around", MONTHS[month - 1]] : ["Back in", back(f)], state);
  }
  // The passport stamp: says if it's here this month
  function ink([top, low], state) {
    stamp.innerHTML = `<svg viewBox="0 0 200 200" class="ink-${state}"><defs><path id="stamp-top" d="M31 100a69 69 0 0 1 138 0"/><path id="stamp-low" d="M18 100a82 82 0 0 0 164 0"/></defs>
      <circle cx="100" cy="100" r="95" stroke-width="5"/><circle cx="100" cy="100" r="87" stroke-width="1.6"/><circle cx="100" cy="100" r="62" stroke-width="1.6"/>
      <text class="ring" text-anchor="middle"><textPath href="#stamp-top" startOffset="50%">${here.stamp[0]}</textPath></text>
      <text class="ring${here.stamp[1].length > 12 ? " tight" : ""}" text-anchor="middle"><textPath href="#stamp-low" startOffset="50%">${here.stamp[1]}</textPath></text>
      <rect x="6" y="79" width="188" height="42" class="bar"/>
      <text x="100" y="${top.length > 8 ? 108 : 109}" text-anchor="middle" class="word" font-size="${top.length > 8 ? 29 : 33}">${top}</text>
      <text x="100" y="146" text-anchor="middle" class="when" font-size="${low.length > 7 ? 19 : 22}">${low}</text>
      <path d="M100 48l4 9 10 1-7.500 6.500 2.200 9.500-8.700-5-8.700 5 2.200-9.500-7.500-6.500 10-1z" class="star"/></svg>`;
    stamp.classList.remove("down");
  }
  const press = () => { void stamp.offsetWidth; stamp.classList.add("down"); };

  // The featured fish: it darts off, the next one is stamped in black ink, the color runs in, it swims a little, then holds still
  const star = { fish: WATERS.bay.fish[0], motion: null, stage: "live", t: 0, next: null, pen: glass.getContext("2d") };
  const LEAVE = 0.55, FALL = 0.15, COLOR = 0.55, DONE = 1.75, SWIM = 2.6;
  function begin(f) { star.fish = f; star.motion = new Swim.Motion(f); star.motion.calm = 2; star.motion.winks = DONE + SWIM + 2.4; if (REDUCED) star.motion.doze = asleep ? 1 : 0; star.stage = "in"; star.t = 0; star.landed = false; }
  function show(f) {
    if (f === shown) return;
    if (f.id === shown?.id) { shown = f; describe(f); mark(); Haunts.show(f); setTimeout(press, 120); $("find-fish").value = f.id; return; } // The same fish in another water
    const first = !shown;
    shown = f; clock = 0;
    describe(f); mark(); Haunts.show(f);
    const [[x, y]] = sight(f), nap = tank.querySelector(".zzz"), room = Swim.works() ? [0.88, 0.86] : [1, 1];
    nap.style.setProperty("--long", `min(${room[0] * 100}cqw, ${room[1] * 100 * f.shape}cqh)`);
    nap.style.setProperty("--x", x - 0.5); nap.style.setProperty("--y", (y - 0.5) / f.shape);
    $("find-fish").value = f.id;
    if (first) begin(f); else { star.next = f; if (star.stage !== "out") { star.stage = "out"; star.t = 0; } }
    if (REDUCED) { begin(f); still(); }
  }
  // Fits the frame, which keeps one shape so nothing below it jumps
  const dense = () => Math.min(2, Math.max(1, devicePixelRatio));
  function fit() {
    const d = dense(), w = Math.round(tank.clientWidth * d), h = Math.round(tank.clientHeight * d);
    if (glass.width !== w || glass.height !== h) { glass.width = w; glass.height = h; star.resting = false; }
    return Math.min(0.88 * w, 0.86 * h * star.fish.shape);
  }
  function shape(dt) {
    const s = star, { width: w, height: h } = glass, long = fit(), nose = s.fish.faces === "right" ? 1 : -1, look = { x: w / 2, y: h / 2, long, stamped: 1, painted: 1 };
    if (s.stage === "out") {
      s.t += dt; s.motion.step(dt, 2.1);
      look.x += nose * w * 1.25 * Math.min(1, s.t / LEAVE) ** 2.4;
      if (s.t > LEAVE) { begin(s.next); s.next = null; return null; }
    } else if (s.stage === "in") {
      if (!Swim.ready(s.fish.id)) return null; // The clock starts once the drawing is here
      s.t += dt;
      const fall = clamp(s.t / FALL);
      look.long *= 1 + 0.55 * (1 - fall * fall);
      look.fade = 0.25 + 0.75 * fall;
      look.stamped = 0.72 + 0.28 * clamp((s.t - FALL) / 0.35);
      look.painted = clamp((s.t - COLOR) / (DONE - COLOR));
      if (fall === 1 && !s.landed) { s.landed = true; if (!REDUCED) { closeup.classList.remove("thud"); void closeup.offsetWidth; closeup.classList.add("thud"); } setTimeout(press, REDUCED ? 0 : 750); }
      s.motion.step(dt, 0, s.t > DONE - 0.4);
      if (s.t > DONE) { s.stage = "live"; Swim.ready(line[(line.indexOf(shown) + 1) % line.length]?.id ?? shown.id); }
    } else { s.t += dt; s.motion.step(dt, 0, s.t < DONE + SWIM && !asleep); }
    return look;
  }
  function paintStar(dt) {
    const look = shape(dt), { pen } = star;
    if (!look) { pen.clearRect(0, 0, glass.width, glass.height); loupe.hidden = true; return; }
    const resting = star.stage === "live" && !star.motion.alive && !star.motion.lid && star.motion.doze === (asleep ? 1 : 0) && !point;
    if (resting && star.resting) return; // Nothing has changed, so there's nothing to paint
    star.resting = resting && Swim.ready(star.fish.id);
    glass.style.opacity = look.fade ?? 1;
    if (Swim.paint(pen, star.motion, look)) magnify(look);
  }

  // ---- The magnifying glass: the engraving at its full detail, wherever you point ----
  const loupe = Object.assign(document.createElement("div"), { className: "loupe", hidden: true }), loupePen = loupe.appendChild(document.createElement("canvas")).getContext("2d");
  tank.append(loupe);
  const ZOOM = 2.5;
  let point = null;
  tank.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { const r = tank.getBoundingClientRect(); point = [e.clientX - r.left, e.clientY - r.top]; } });
  tank.addEventListener("pointerleave", () => { point = null; loupe.hidden = true; });
  tank.addEventListener("click", () => { if (!REDUCED && !asleep && star.stage === "live") { star.t = DONE; star.motion.wink(); } }); // Click it for another swim
  function magnify(look) {
    const show = point && star.stage === "live";
    loupe.hidden = !show;
    if (!show) return;
    const d = dense(), size = Math.round(loupe.clientWidth * d), canvas = loupePen.canvas;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    loupe.style.transform = `translate(${point[0]}px, ${point[1]}px) translate(-50%, -50%)`;
    Swim.paint(loupePen, star.motion, { ...look, long: look.long * ZOOM, x: size / 2 + (look.x - point[0] * d) * ZOOM, y: size / 2 + (look.y - point[1] * d) * ZOOM });
  }

  // ---- Prints that wake up ----
  // One at a time, a print in the lists stirs, swims a little and settles again. Point at one and it wakes right away.
  const ROOM = 0.16; // Extra canvas around the print, as a share of its width
  let guests = [], rest = 2;
  function wake(print, life) {
    if (asleep || !Swim.works() || guests.some((g) => g.print === print)) return;
    const fish = byId[print.parentElement.dataset.fish];
    const motion = new Swim.Motion(fish);
    motion.winks = 0.8;
    guests.push({ print, fish, life, motion, canvas: null });
  }
  function sleep() { guests.forEach((g) => { g.canvas?.remove(); g.print.classList.remove("awake"); }); guests = []; }
  function stir(dt) {
    if (!asleep && (rest -= dt) < 0 && !guests.some((g) => g.life < 99)) {
      const seen = [...document.querySelectorAll("#fish li.landed .imprint")].filter((p) => { const r = p.getBoundingClientRect(); return r.width && r.top > 60 && r.bottom < innerHeight - 20; });
      const pick = seen[Math.floor(Math.random() * seen.length)];
      if (pick) wake(pick, between(4, 6.5));
      rest = between(2, 4.5);
    }
    for (const g of guests) {
      if (asleep) g.life = Math.min(g.life, 0);
      const held = !asleep && g.print.parentElement.matches(":hover, :focus-visible");
      if (!Swim.ready(g.fish.id)) { if (g.life > 99 && !held) g.life = 0; continue; }
      if (g.life > 99 && !held) g.life = 0.8;
      if (g.life <= 99 && held) g.life = 100;
      if (g.life <= 99) g.life -= dt;
      const w = g.print.clientWidth, h = w / g.fish.shape, d = dense() < 1.5 ? 1 : 2, pad = w * ROOM;
      if (!g.canvas) {
        g.canvas = document.createElement("canvas");
        g.canvas.width = Math.round((w + 2 * pad) * d); g.canvas.height = Math.round((h + 2 * pad) * d);
        Object.assign(g.canvas.style, { left: `${-pad}px`, top: `${-pad}px`, width: `${w + 2 * pad}px`, height: `${h + 2 * pad}px` });
      }
      g.motion.step(dt, held ? 1.15 : 0, g.life > 0);
      if (Swim.paint(g.canvas.getContext("2d"), g.motion, { x: g.canvas.width / 2, y: g.canvas.height / 2, long: w * d, bite: 1.5 }) && !g.canvas.isConnected) { g.print.append(g.canvas); g.print.classList.add("awake"); }
    }
    for (const g of guests.filter((one) => one.life < -1.1)) { g.canvas?.remove(); g.print.classList.remove("awake"); }
    guests = guests.filter((g) => g.life >= -1.1 && g.print.isConnected);
  }
  $("fish").addEventListener("pointerover", (e) => { const b = e.target.closest("[data-fish]"); if (b && e.pointerType === "mouse" && !REDUCED) wake(b.firstElementChild, 100); });
  $("fish").addEventListener("focusin", (e) => { const b = e.target.closest("[data-fish]"); if (b?.matches(":focus-visible") && !REDUCED) wake(b.firstElementChild, 100); });

  // ---- Finding one ----
  const plain = (text) => text.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "").trim();
  // Names count most, then other names, then where it lives and what it eats
  function rank(f, want) {
    const name = plain(f.name), also = plain(`${f.also ?? ""} ${f.latin}`), rest = plain(`${f.where} ${f.bait}`), words = want.split(/ +/);
    const starts = (text) => words.every((w) => ` ${text}`.includes(` ${w}`));
    const inside = (w) => name.split(" ").some((part) => part.includes(w) && part.length - w.length > 2); // Finds stingray for "ray", but not gray
    return name.startsWith(want) ? 0 : starts(name) ? 1 : words.every(inside) ? 2 : starts(also) ? 3 : starts(`${name} ${rest}`) ? 4 : 9;
  }
  // How many letters are off between a typed word and the start of a real one
  function slips(a, b) {
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
    return Math.min(...row.slice(-3));
  }
  const nearly = (f, want) => want.length > 3 && want.split(/ +/).every((w) => plain(`${f.name} ${f.also ?? ""}`).split(" ").some((part) => part[0] === w[0] && slips(w, part) <= (w.length > 6 ? 2 : 1)));
  let hits = [], at = -1;
  function search() {
    const want = plain(seek.value);
    // This water first, then the others, so a trout still turns up while you're looking at the bay
    const all = [water, ...Object.keys(WATERS).filter((w) => w !== water)].flatMap((w) => WATERS[w].fish.map((f) => ({ f, w }))).filter(({ f, w }, i, every) => every.findIndex((one) => one.f.id === f.id) === i);
    hits = want ? all.map((hit) => ({ ...hit, r: rank(hit.f, want) })).filter(({ r }) => r < 9).sort((a, b) => a.r - b.r || (a.w !== water) - (b.w !== water) || (when(a.f) === "away") - (when(b.f) === "away") || a.f.name.localeCompare(b.f.name)).slice(0, 7) : [];
    if (!hits.length) hits = all.filter(({ f }) => nearly(f, want)).slice(0, 7).map((hit) => ({ ...hit, r: 1 })); // Forgives a typo or two
    at = hits.length ? 0 : -1;
    list(want);
  }
  const capital = (text) => text[0].toUpperCase() + text.slice(1);
  function list(want = plain(seek.value)) {
    const say = ({ f, r, w }) => (w !== water ? capital(WATERS[w].at) : r === 4 ? (plain(f.bait).includes(want.split(" ")[0]) ? f.bait : f.where) : r === 3 && f.also ? `Also called ${f.also}` : { best: "At its best now", around: month === today ? "Around now" : `Around in ${MONTHS[month - 1]}`, away: `Back in ${back(f)}` }[when(f)].replace("now", month === today ? "now" : `in ${MONTHS[month - 1]}`));
    found.innerHTML = hits.map((hit, i) => `<li role="option" id="hit-${i}" data-hit="${i}" aria-selected="${i === at}">${picture(hit.f)}<span><strong>${hit.f.name}</strong><small>${say(hit)}</small></span></li>`).join("") || `<li class="nobody">No fish by that name. Try a shorter word.</li>`;
    found.hidden = !want;
    seek.setAttribute("aria-expanded", String(Boolean(want)));
    if (at >= 0) seek.setAttribute("aria-activedescendant", `hit-${at}`); else seek.removeAttribute("aria-activedescendant");
  }
  function close() { found.hidden = true; seek.setAttribute("aria-expanded", "false"); seek.removeAttribute("aria-activedescendant"); }
  function take(hit) {
    if (!hit) return;
    seek.value = ""; close(); stop();
    if (hit.w !== water) sail(hit.w, hit.f.id); else show(hit.f);
    const r = closeup.getBoundingClientRect();
    if (phone.matches || r.bottom > innerHeight + 200) closeup.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: phone.matches ? "start" : "center" });
  }
  seek.addEventListener("input", search);
  seek.addEventListener("focus", () => { if (seek.value) search(); });
  seek.addEventListener("blur", () => setTimeout(close, 150));
  seek.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (hits.length) { e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length; list(); } }
    else if (e.key === "Enter") { e.preventDefault(); take(hits[at]); }
    else if (e.key === "Escape") { seek.value = ""; close(); }
  });
  found.addEventListener("pointerdown", (e) => { const li = e.target.closest("[data-hit]"); e.preventDefault(); if (li) take(hits[li.dataset.hit]); });

  // ---- Buttons ----
  const step = (by) => { const i = line.indexOf(shown); show(line[(i + by + line.length) % line.length] ?? line[0]); };
  const stop = () => { turns = false; };
  closeup.addEventListener("click", (event) => { const by = event.target.closest("[data-step]")?.dataset.step; if (by) { stop(); step(Number(by)); } });
  $("plate-months").addEventListener("click", (event) => { const to = event.target.closest("[data-month]"); if (to) { setMonth(Number(to.dataset.month)); document.querySelector(`[data-month="${month}"]`).focus({ preventScroll: true }); } });
  $("find-fish").addEventListener("change", (event) => { stop(); show(byId[event.target.value]); });
  $("fish").addEventListener("click", (event) => {
    if (event.target.id === "more-fish") { box.dataset.all = "yes"; lay(); return; }
    const pick = event.target.closest("[data-fish]");
    if (!pick) return;
    stop(); show(byId[pick.dataset.fish]);
    if (closeup.getBoundingClientRect().top < 0) closeup.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "center" });
  });
  function setMonth(to) {
    month = to;
    lay();
    Haunts.turn(to);
    if (when(shown) === "away") show(line[0]); else { describe(shown); setTimeout(press, 120); }
    Haunts.refresh();
  }

  // ---- Another water ---- The bay, the coast, or the lakes and rivers. Everything on the plate follows.
  function sail(to, id = shown?.id) {
    water = to; here = WATERS[to]; byId = Object.fromEntries(here.fish.map((f) => [f.id, f]));
    document.querySelectorAll("[data-water]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.water === to)));
    $("fish-heading").textContent = here.heading; $("plate-title").textContent = here.title;
    $("fish-aside").innerHTML = here.end; $("haunt-credit").innerHTML = here.credit;
    $("find-fish").innerHTML = [...here.fish].sort((a, b) => a.name.localeCompare(b.name)).map((f) => `<option value="${f.id}">${f.name}</option>`).join("");
    delete box.dataset.all;
    lay();
    Haunts.turn(month); Haunts.water(to);
    show(byId[id] ?? line[0]);
  }
  box.addEventListener("click", (event) => {
    const to = event.target.closest("[data-water]")?.dataset.water;
    if (to && to !== water) sail(to);
  });

  // ---- Keep it all moving ----
  let last = null, near = false, over = false, around = false;
  new IntersectionObserver(([entry]) => { near = entry.isIntersecting; if (near && REDUCED) still(); }, { threshold: 0.2 }).observe(closeup);
  new IntersectionObserver(([entry]) => { around = entry.isIntersecting; }, { rootMargin: "200px" }).observe(box);
  closeup.addEventListener("pointerenter", () => { over = true; });
  closeup.addEventListener("pointerleave", () => { over = false; });
  $("haunts").addEventListener("pointerenter", () => { over = true; }); // Nor while you're reading the chart
  $("haunts").addEventListener("pointerleave", () => { over = false; });
  Haunts.start((id) => { stop(); if (!id) return; if (byId[id] === shown) Haunts.show(shown); else show(byId[id]); }, () => line, (to) => { sail(to); $("haunts").scrollIntoView({ behavior: REDUCED ? "auto" : "smooth" }); });
  function swim(now) {
    requestAnimationFrame(swim);
    const real = Math.min(1, (now - (last ?? now)) / 1000), dt = Math.min(0.05, real);
    last = now;
    if (!around) return;
    if (near) {
      if (turns && !asleep && !over && star.stage === "live" && !box.contains(document.activeElement) && (clock += real) > TURN) step(1);
      paintStar(dt);
    }
    stir(dt);
  }
  // Without the motion: the finished print, holding still
  function still() {
    star.stage = "in"; star.t = DONE; star.landed = true; star.motion.alive = 0; press();
    const go = () => { if (Swim.ready(star.fish.id)) { glass.style.opacity = 1; const long = fit(); Swim.paint(star.pen, star.motion, { x: glass.width / 2, y: glass.height / 2, long }); } else if (Swim.works()) setTimeout(go, 120); };
    go();
  }
  // No graphics card to draw with: show the plain picture instead
  function plainly() {
    glass.hidden = true;
    const img = tank.appendChild(new Image());
    img.className = "plain"; img.alt = "";
    tank.classList.add("flat");
    // Its lids sit in a box the exact size of the picture, which is fitted inside the tank
    const over_ = tank.appendChild(Object.assign(document.createElement("div"), { className: "eyes" }));
    img.addEventListener("load", () => {
      const w = Math.min(tank.clientWidth, tank.clientHeight * shown.shape), h = w / shown.shape;
      Object.assign(over_.style, { width: `${w}px`, height: `${h}px`, left: `${(tank.clientWidth - w) / 2}px`, top: `${(tank.clientHeight - h) / 2}px` });
      over_.replaceChildren(...sight(shown).map((eye) => lid(img, shown, eye)));
    });
    setInterval(() => { const src = `art/fish/${shown.id}.webp`; if (img.getAttribute("src") !== src) { img.src = src; press(); } }, 100);
  }

  WATERS.bay.end = $("fish-aside").innerHTML; WATERS.bay.credit = $("haunt-credit").innerHTML; // The page starts out on the bay
  sail("bay");
  new IntersectionObserver((entries, watch) => { // Nothing heavy loads until you're close
    if (!entries.some((e) => e.isIntersecting)) return;
    watch.disconnect();
    if (!Swim.works()) plainly(); else if (REDUCED) { still(); new ResizeObserver(still).observe(tank); } else requestAnimationFrame(swim);
  }, { rootMargin: "600px" }).observe(box);
  phone.addEventListener("change", lay);

  addEventListener("bedtime", () => {
    star.resting = false;
    if (asleep) tuckIn(); else { clock = 0; star.motion.winks = between(1.5, 3); }
    if (REDUCED && Swim.works()) { star.motion.doze = asleep ? 1 : 0; still(); }
  });

  // The page redraws itself all day. The plate only needs to when the month turns.
  window.drawPlate = () => { if (thisMonth() !== today) { today = thisMonth(); setMonth(today); } };
})();
