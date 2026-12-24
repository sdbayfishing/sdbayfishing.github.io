// "The fishes are sleeping": one button that puts the page to bed. The lighthouse and the pier lamps go out,
// everything with gills closes its eyes, and the Z's start. Press it again and they all wake up.
// The other scripts read "asleep" as they draw, and listen for "bedtime" when something has to change right away.
let asleep = false;
// Goes next to anything that snores. Hidden until bedtime.
const ZZZ = '<b class="zzz" aria-hidden="true"><i>Z</i><i>z</i><i>z</i></b>';

(() => {
  const button = $("bedtime"), dark = new Image();
  dark.src = "art/post-out.svg"; // Ready before it's needed, so the posts don't blink as their lamps go out
  button.onclick = () => {
    asleep = !asleep;
    dispatchEvent(new Event("bedtime"));
    void button.offsetWidth; // Lets anything just added start out awake, so it can fall asleep
    document.documentElement.classList.toggle("asleep", asleep);
    button.setAttribute("aria-pressed", String(asleep));
    button.querySelector("use").setAttribute("href", asleep ? "#icon-sun" : "#icon-sleep");
    button.querySelector("span").textContent = asleep ? "Wake them up" : "The fishes are sleeping";
  };
})();
