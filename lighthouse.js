// The lighthouse menu: folds away, lights the window for the section you're in, and keeps its lamp turning.
const menu = document.getElementById("menu");
const bands = [...menu.querySelectorAll("a")];
const stops = bands.map((a) => document.querySelector(a.hash));

function mark(index) {
  bands.forEach((a, i) => i === index ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  // On a phone the menu is a sliding strip, so keep the lit tab in view.
  if (menu.scrollWidth > menu.clientWidth) menu.scrollTo({ left: bands[index].offsetLeft - menu.clientWidth / 3, behavior: REDUCED ? "auto" : "smooth" });
}

// A picked tab stays lit while the page scrolls past the others, until you scroll yourself.
let held = null;
let current = -1;
function track() {
  let index = 0;
  if (held !== null) index = held;
  else stops.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.35) index = i; });
  if (index !== current) mark((current = index));
}
addEventListener("scroll", track, { passive: true });
addEventListener("resize", track);
for (const kind of ["wheel", "touchmove"]) addEventListener(kind, () => { held = null; }, { passive: true });
addEventListener("keydown", (event) => { if (/^(Arrow|Page|Home|End| )/.test(event.key) && event.target === document.body) held = null; });
addEventListener("pointerdown", (event) => { if (event.clientX > document.documentElement.clientWidth) held = null; }); // Dragging the scroll bar

// ---- The light. A lens turns behind the glass and throws a ray from each side.
// Seen from the ground, a ray is longest side-on, shortens as it comes around, and flashes when it points at you.
const LAP = 11; // Seconds for one full turn
const rays = [...document.querySelectorAll(".ray")];
const flare = document.getElementById("flare");
const halo = document.querySelector(".halo");
const ribs = Array.from({ length: 10 }, () => document.getElementById("ribs").appendChild(document.createElementNS("http://www.w3.org/2000/svg", "line")));
const rise = (x, from, to) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
const CRUISE = 2 * Math.PI / LAP;
let heading = 0.5; // Radians: 0 points across the page, a quarter turn points at you
let glow = 1; // The lamp: 1 is lit, 0 is out

function shineAt(angle) {
  rays.forEach((ray, k) => {
    const across = Math.cos(angle + (k % 2) * Math.PI), toward = Math.sin(angle + (k % 2) * Math.PI);
    ray.style.transform = `matrix(${across.toFixed(4)}, ${(toward * 0.09).toFixed(4)}, 0, ${(0.8 + toward * 0.3).toFixed(4)}, 0, 0)`;
    // Two copies trade places slowly, one behind the lamp room and one in front, so nothing jumps
    const front = rise(toward, -0.45, 0.45);
    ray.style.opacity = (rise(Math.abs(across), 0.05, 0.6) * (0.8 + toward * 0.2) * (k > 1 ? front : 1 - front) * glow).toFixed(3);
  });
  const facing = rise(Math.abs(Math.sin(angle)), 0.9, 1);
  flare.style.opacity = (facing * 0.95 * glow).toFixed(3);
  flare.style.transform = `rotate(${(Math.cos(angle) * 20).toFixed(1)}deg) scale(${(0.35 + facing * 0.65).toFixed(3)})`;
  halo.style.opacity = ((0.32 + facing * 0.6) * glow).toFixed(3);
  ribs.forEach((rib, k) => {
    const a = angle + k * Math.PI / 5, x = 120 + 18 * Math.sin(a), reach = 26 * Math.sqrt(1 - (0.9 * Math.sin(a)) ** 2);
    rib.setAttribute("x1", x); rib.setAttribute("x2", x);
    rib.setAttribute("y1", 120 - reach); rib.setAttribute("y2", 120 + reach);
    rib.setAttribute("opacity", Math.max(0, Math.cos(a)).toFixed(2));
  });
}

let last = null;
function turnLight(now) {
  const step = Math.min(0.1, (now - (last ?? now)) / 1000);
  last = now;
  const want = asleep ? 0 : 1, changing = glow !== want;
  glow = Math.abs(want - glow) < 0.004 ? want : glow + (want - glow) * Math.min(1, step * 3);
  if (glow) heading = (heading + step * CRUISE) % (2 * Math.PI);
  if (changing || (glow && innerWidth >= 1180)) shineAt(heading);
  requestAnimationFrame(turnLight);
}
shineAt(heading);
if (!REDUCED) requestAnimationFrame(turnLight);
else addEventListener("bedtime", () => { glow = asleep ? 0 : 1; shineAt(heading); });

bands.forEach((a, i) => a.addEventListener("click", (event) => {
  event.preventDefault();
  held = i;
  track();
  stops[i].scrollIntoView({ behavior: REDUCED ? "auto" : "smooth" });
  try { history.replaceState(null, "", a.hash); } catch { /* Some browsers block this on local files. */ }
}));

const fold = document.getElementById("fold");
function setFolded(folded) {
  document.body.classList.toggle("folded", folded);
  fold.setAttribute("aria-expanded", String(!folded));
  fold.title = folded ? "Open the menu" : "Fold the menu";
  fold.setAttribute("aria-label", folded ? "Open the lighthouse menu" : "Fold the lighthouse menu");
  try { localStorage.setItem("folded", folded ? "yes" : ""); } catch { /* It just won't be remembered. */ }
  // The chart and map measure their own width, so tell them it changed.
  setTimeout(() => dispatchEvent(new Event("resize")), 450);
}
// He waves goodbye, goes in and shuts the door, then the tower folds. Opening it brings him back out.
let doorway;
fold.onclick = () => {
  const is = document.body.classList;
  const leaving = !is.contains("bye") && !is.contains("shut");
  clearTimeout(doorway);
  if (!leaving) { // Folded already, or called back halfway
    is.remove("bye");
    setFolded(false);
    doorway = setTimeout(() => is.remove("shut"), REDUCED ? 0 : 380);
    return;
  }
  const foldAway = () => { is.add("shut"); is.remove("bye"); setFolded(true); };
  if (REDUCED) return foldAway();
  is.add("bye");
  doorway = setTimeout(() => {
    is.add("shut");
    doorway = setTimeout(foldAway, 650);
  }, 900);
};
$("surface").onclick = () => { held = null; scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" }); };
try { if (localStorage.getItem("folded")) { document.body.classList.add("shut"); setFolded(true); } } catch { /* Leave it open. */ }
track();
