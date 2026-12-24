// Makes the old engravings swim. Each drawing is stretched over a fine net, and the net bends the way that kind of
// fish really moves: the wave runs from nose to tail, side to side, so in side view the tail swings toward you and away.
// Fins, gills and mouth move on their own. One graphics-card painter is shared by every fish on the page.
const Swim = (() => {
  const POINTS = 32, PITCH = 0.17; // How far above the fish we're standing: shows a bit of the bend from the top
  const TAU = Math.PI * 2;

  // head, tail: how far the nose and the tail swing, in body lengths. wave: length of the wave. beat: tail beats a second.
  // work, coast: seconds it swims, then glides. idle: how much it still moves while gliding.
  // fan, fold, swing: side fin beats a second, how much it folds in, how much it turns. ripple: the fins on back and belly.
  const KINDS = {
    cruise: { head: 0.02, tail: 0.088, wave: 1.05, beat: 1.05, work: [1.4, 2.8], coast: [1, 2.6], idle: 0.22, fan: 1, fold: 0.09, swing: 0.1, ripple: 0.012 },
    hover: { head: 0.008, tail: 0.045, wave: 1.25, beat: 0.8, work: [0.6, 1.3], coast: [2.2, 4.5], idle: 0.12, fan: 1.7, fold: 0.14, swing: 0.17, ripple: 0.018 }, // Rows with its side fins
    dart: { head: 0.014, tail: 0.06, wave: 1.15, beat: 2, work: [0.5, 1.1], coast: [1.8, 3.6], idle: 0.07, fan: 0.6, fold: 0.12, swing: 0.08, ripple: 0.006 }, // A few quick kicks, then a long glide
    rest: { head: 0.002, tail: 0.022, wave: 1.3, beat: 0.6, work: [0.4, 0.8], coast: [3, 6], idle: 0.05, fan: 0.55, fold: 0.15, swing: 0.12, ripple: 0.02 }, // Sits on the bottom and breathes
    shark: { head: 0.034, tail: 0.115, wave: 0.95, beat: 0.5, work: [5, 9], coast: [0.8, 1.6], idle: 0.6, fan: 0.12, fold: 0.05, swing: 0.05, ripple: 0 },
    // Seen from above
    guitar: { above: true, head: 0.006, tail: 0.06, wave: 1, beat: 0.6, work: [2, 4], coast: [1, 2], idle: 0.3, wing: 0.02, along: 5 },
    ray: { above: true, head: 0, tail: 0.035, stiff: 0.55, wave: 0.9, beat: 0.55, work: [2, 4], coast: [1.4, 3], idle: 0.3, wing: 0.05, along: 9 }, // The edge ripples
    wings: { above: true, head: 0, tail: 0.03, stiff: 0.75, wave: 0.8, beat: 0.42, work: [2.4, 4.8], coast: [1.6, 3.2], idle: 0.22, wing: 0.17, along: 1.6 }, // The whole wing flaps
    flat: { above: true, head: 0.002, tail: 0.012, wave: 0.8, beat: 0.7, work: [1.4, 3], coast: [2, 4.5], idle: 0.2, wing: 0.022, along: 15 },
    pulse: { above: true, head: 0, tail: 0.055, wave: 0.85, beat: 0.36, work: [9, 9], coast: [0.1, 0.2], idle: 1, pulse: 0.17 }, // Jellyfish: the bell squeezes, and the tentacles follow
    crawl: { above: true, head: 0.004, tail: 0.01, wave: 1.2, beat: 0.5, work: [1, 2.4], coast: [1.6, 3.6], idle: 0.15, wing: 0.014, along: 11 },
  };

  // ---- One fish's mood and muscles ----
  // Every fish keeps its own time, so no two ever move in step.
  class Motion {
    constructor(fish) {
      this.fish = fish;
      const { moves, bell } = BODIES[fish.id];
      this.kind = bell ? { ...KINDS[moves], bell, stiff: bell } : KINDS[moves];
      this.seed = Math.random() * 100;
      this.phase = Math.random() * TAU; this.row = Math.random() * TAU; this.age = this.seed;
      this.effort = 0; this.alive = 0; this.wait = between(0.1, 0.8); this.working = false; this.surge = 0;
      this.calm = 4; // How quickly it settles down. Smaller is slower.
      this.winks = Infinity; this.shut = null; this.lid = 0; // Seconds to the next wink, and how closed the lid is
      this.doze = asleep ? 1 : 0; // Both eyes, for bedtime
    }
    wink() { this.shut ??= { t: 0, eye: Math.floor(Math.random() * 2) }; }
    blink(dt) {
      this.doze = clamp(this.doze + dt * (asleep ? 1.1 : -2.8));
      if (!asleep && (this.winks -= dt) < 0) { this.wink(); this.winks = between(3.5, 6.5); }
      if (!this.shut) return;
      const t = (this.shut.t += dt), down = t < 0.11 ? t / 0.11 : t < 0.34 ? 1 : 1 - (t - 0.34) / 0.22;
      this.lid = down <= 0 ? 0 : down * down * (3 - 2 * down);
      if (t > 0.56) { this.shut = null; this.lid = 0; }
    }
    step(dt, urge = 0, awake = true) {
      const k = this.kind, drift = Math.sin(this.age * 0.53 + this.seed) + Math.sin(this.age * 0.83 + this.seed * 3); // -2 to 2, never quite repeats
      this.age += dt;
      if ((this.wait -= dt) < 0) { this.working = !this.working; this.wait = between(...(this.working ? k.work : k.coast)); this.push = between(0.75, 1.2); }
      const want = urge || (this.working ? this.push : k.idle);
      this.effort += (want - this.effort) * (1 - Math.exp(-dt * (want > this.effort ? 4.5 : 1.4)));
      this.alive += ((awake ? 1 : 0) - this.alive) * (1 - Math.exp(-dt * (awake ? 4 : this.calm)));
      if (!awake && this.alive < 0.004) this.alive = 0;
      this.blink(dt);
      this.phase += dt * TAU * k.beat * (0.5 + 0.6 * this.effort) * (1 + 0.1 * drift) * (k.pulse ? 1 + 0.4 * Math.cos(this.phase) : 1); // A jellyfish squeezes fast and opens slowly
      this.row += dt * TAU * (k.fan ?? 0) * (1 + 0.22 * drift);
      this.surge += ((this.effort - k.idle) * 0.022 - this.surge) * (1 - Math.exp(-dt * 1.1));
    }
    // Where the backbone is: x, y, how close to you, and which way it's turned, at 33 points from nose to tail
    spine(into) {
      const { kind: k, alive } = this, much = this.effort * alive, stiff = k.stiff ?? 0, d = 1 / POINTS;
      const reach = (s) => { const u = Math.max(0, (s - stiff) / (1 - stiff)), dip = 0.5 * (k.head + k.tail) - 0.55 * k.tail; return (k.head + (4 * dip - 3 * k.head - k.tail) * u + (2 * k.tail + 2 * k.head - 4 * dip) * u * u) * much; };
      const side = (s) => reach(s) * Math.sin(this.phase - (TAU * s) / k.wave);
      const bob = 0.006 * alive * Math.sin(this.age * 0.7), nod = 0.012 * alive * Math.sin(this.age * 0.43 + this.seed);
      let x = 0, before = side(0), nose = 0;
      for (let i = 0; i <= POINTS; i++) {
        const s = i * d, z = side(s), turn = i ? Math.atan2(z - before, d) : Math.atan2(side(d) - z, d);
        if (i) x += Math.cos(turn) * d;
        if (i === 10) nose = x - s; // The body swings around a point behind the head
        into[i * 4] = x;
        into[i * 4 + 1] = (k.above ? z : z * PITCH) + bob + nod * (s - 0.4);
        into[i * 4 + 2] = k.above ? 0 : z;
        into[i * 4 + 3] = turn;
        before = z;
      }
      for (let i = 0; i <= POINTS; i++) into[i * 4] -= nose + this.surge * alive;
      return into;
    }
  }

  // ---- The painter ----
  const VERTEX = `#version 300 es
  in vec2 net; uniform float shape, facesRight, above; uniform vec4 spine[${POINTS + 1}], place, fin, stroke; uniform float finWidth, back[7], belly[7], rowing, ripple, breath, wing, along, beat, pulse, bell;
  out vec2 at; out float light, along01;
  void main() {
    at = net;
    float s = facesRight > .5 ? 1. - net.x : net.x, half_ = .5 / shape;
    vec2 p = vec2(s, (net.y - .5) / shape);
    float z = 0., glow = 0.;
    along01 = s;
    if (finWidth > 0.) { // The side fin turns and folds around its root
      vec2 reach = fin.zw - fin.xy, along_ = normalize(reach), across = vec2(-along_.y, along_.x), q = p - fin.xy;
      float a = dot(q, along_) / length(reach), b = dot(q, across) / finWidth;
      float w = smoothstep(-.05, .5, a) * (1. - smoothstep(1., 1.5, a)) * (1. - smoothstep(.8, 1.35, abs(b)));
      p += (across * sin(rowing) * stroke.x - along_ * (.5 - .5 * cos(rowing)) * stroke.y) * a * length(reach) * w;
      glow += w * sin(rowing + .6) * stroke.y * 1.1;
    }
    if (ripple > 0.) { // Fins on the back and belly wave from front to back
      float f = clamp((s - .2) * 10., 0., 5.999); int i = int(f); float t = f - float(i), here = smoothstep(.2, .3, s) * (1. - smoothstep(.74, .8, s));
      float over = max(mix(back[i], back[i + 1], t) - p.y, p.y - mix(belly[i], belly[i + 1], t));
      float w = smoothstep(0., .16, over) * here, sweep = beat * 1.6 - s * 17.;
      p.x += w * ripple * sin(sweep); p.y -= sign(p.y) * w * ripple * .6 * cos(sweep); glow += w * cos(sweep) * ripple * 7.;
    }
    if (above < .5) { // Gills and jaw
      p.x += .5 * breath * exp(-pow((s - .2) / .035, 2.)); glow += 9. * breath * exp(-pow((s - .19) / .03, 2.));
      p.y += breath * (1. - smoothstep(0., .1, s)) * smoothstep(-.01, .02, p.y);
    }
    if (pulse > 0.) { // A squeeze starts at the bell and runs down the tentacles
      p.y *= 1. - pulse * (.5 + .5 * sin(beat - max(0., s - bell) * 4.5)) * smoothstep(0., bell, s);
      p.x -= pulse * .3 * (.5 + .5 * sin(beat)) * (1. - smoothstep(0., bell * 1.6, s));
    }
    if (wing > 0.) { // Rays and flatfish: the edges rise and fall
      float q = abs(p.y) / half_, lift = sin(beat - along * s) * pow(q, 1.5) * wing, steep = lift / half_ * 1.2;
      z += lift; p.y *= 1. - min(.4, steep * steep * .7); glow += steep * .45 * sign(p.y);
    }
    float f = clamp(p.x, 0., 1.) * ${POINTS}., over = p.x - clamp(p.x, 0., 1.); int i = int(min(f, ${POINTS - 1}.));
    vec4 c = mix(spine[i], spine[i + 1], f - float(i));
    vec2 q;
    if (above > .5) q = c.xy + vec2(over, 0.) + vec2(-sin(c.w), cos(c.w)) * p.y;
    else { q = vec2(c.x + over, p.y); z += c.z; glow -= c.w * .42; }
    q = vec2(.4, 0.) + (q - vec2(.4, 0.)) / (1. - z * .6);
    if (above < .5) q.y += c.y;
    if (facesRight > .5) q.x = 1. - q.x;
    light = clamp(1. + glow, .72, 1.2);
    gl_Position = vec4((q.x - .5) * place.x + place.z, -q.y * place.y + place.w, 0., 1.);
  }`;
  // The ink goes on first, a little patchy like a hand stamp. Then the watercolor runs in from the nose.
  const FRAGMENT = `#version 300 es
  precision highp float; in vec2 at; in float light, along01; uniform sampler2D ink, paint; uniform float shape, stamped, painted, seed, bite; uniform vec4 eyes[2]; uniform vec2 lids; out vec4 color;
  float speck(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    vec4 wash = texture(paint, at); float line = 1. - texture(ink, at, -.7).r, thin = 1. - texture(ink, at, 1.6).r; line = clamp(line + (line - thin) * bite, 0., 1.); // Shrinking blurs the lines, so this cuts them back in
    for (int i = 0; i < 2; i++) { // Winking: a lid the color of the skin around the eye comes down to meet the lower one
      float shut = i == 0 ? lids.x : lids.y; vec4 e = eyes[i]; vec2 q = (at - e.xy) / max(e.zw, .0001); float r = length(q);
      if (shut <= 0. || r > 1.15) continue;
      vec4 skin = vec4(0.); float shade = 0.;
      for (int k = 0; k < 4; k++) { vec2 by = e.xy + e.zw * vec2(k < 2 ? -1.2 : 1.2, k % 2 == 0 ? -.95 : .95); skin += textureLod(paint, by, 3.); shade += .25 * (1. - textureLod(ink, by, 4.).r); }
      float round_ = sqrt(max(0., 1. - q.x * q.x)), upper = mix(-1.08, .42, shut) * round_, lower = mix(1.08, .42, shut) * round_, fold = clamp((q.y + round_) / (upper + round_ + .01), 0., 1.);
      float lid = smoothstep(1.1, 1., r) * max(smoothstep(.05, -.05, q.y - upper), smoothstep(-.05, .05, q.y - lower));
      float crease = smoothstep(.13, .05, abs(fold - .52)) * step(q.y, upper) * smoothstep(1., .7, abs(q.x)) * .5, lash = smoothstep(.2, .11, abs(q.y - upper)) * smoothstep(1.1, 1.02, r);
      wash.rgb = mix(wash.rgb, skin.rgb / max(skin.a, .01) * wash.a * (.9 + .16 * fold), lid);
      line = max(mix(line, max(shade * .7, crease), lid), lash);
    }
    vec2 p = at * vec2(shape, 1.) + seed; float patchy = .65 * cloud(p * 7.) + .35 * cloud(p * 40.);
    float print = smoothstep(patchy - .12, patchy + .2, stamped * 1.25), edge = along01 * .8 + patchy * .3, wet = smoothstep(edge - .015, edge + .03, painted * 1.15);
    float rim = wet * (1. - smoothstep(0., .14, painted * 1.15 - edge));
    line = min(1., line * mix(1.45, 1., wet)); vec3 body = mix(vec3(.93, .88, .76) * wash.a, wash.rgb * (1. - .22 * rim), wet);
    float cover = mix(.72 * print, 1., wet); line *= print;
    color = vec4((body * cover * (1. - line) + vec3(.11, .088, .062) * line * wash.a) * light, wash.a * max(cover, line));
  }`;

  let gl, program, spots, mesh, broken = false;
  const sheets = new Map(), waiting = {}, bones = new Float32Array((POINTS + 1) * 4), screen = document.createElement("canvas");

  function start() {
    if (gl || broken) return !broken;
    gl = screen.getContext("webgl2", { alpha: true, antialias: true });
    if (!gl) { broken = true; return false; }
    screen.addEventListener("webglcontextlost", () => { broken = true; });
    program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn("Fish painter:", gl.getProgramInfoLog(program)); broken = true; return false; }
    gl.useProgram(program);
    const WIDE = 120, HIGH = 40, net = [], order = [];
    for (let y = 0; y <= HIGH; y++) for (let x = 0; x <= WIDE; x++) {
      net.push(x / WIDE, y / HIGH);
      if (x < WIDE && y < HIGH) { const n = y * (WIDE + 1) + x; order.push(n, n + 1, n + WIDE + 1, n + 1, n + WIDE + 2, n + WIDE + 1); }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(net), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
    const slot = gl.getAttribLocation(program, "net"); gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
    mesh = order.length;
    spots = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(program, i); spots[name.replace("[0]", "")] = gl.getUniformLocation(program, name); }
    gl.uniform1i(spots.ink, 0); gl.uniform1i(spots.paint, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }
  function texture(img) {
    const t = gl.createTexture(), sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  }

  // Each fish's fine drawing is its own small script, fetched the first time that fish is needed
  window.fishArt = async (id, ink, paint) => {
    try {
      const both = await Promise.all([ink, paint].map(async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; }));
      if (sheets.size > 9) { const [old] = sheets.keys(); sheets.get(old).forEach((t) => gl.deleteTexture(t)); sheets.delete(old); delete waiting[old]; }
      gl.activeTexture(gl.TEXTURE0);
      sheets.set(id, both.map(texture));
    } catch { delete waiting[id]; }
  };
  // True once the fish can be painted
  function ready(id) {
    if (!start()) return false;
    if (sheets.has(id)) return true;
    if (!waiting[id]) { waiting[id] = Object.assign(document.createElement("script"), { src: `art/${BODIES[id].from ?? "fish/big"}/${id}.js`, onload() { this.remove(); }, onerror() { this.remove(); } }); document.head.append(waiting[id]); }
    return false;
  }

  const numbers = (text) => text.split(" ").map(Number);
  const measures = {};
  function measure(fish) {
    if (measures[fish.id]) return measures[fish.id];
    const b = BODIES[fish.id], eyes = (b.eye ?? "").split(", ").filter(Boolean).map((e) => numbers(e).slice(0, 4).map((n) => n / 100)), tall = (y) => (y / 100 - 0.5) / fish.shape, edge = (text) => { const v = numbers(text).map(tall); return new Float32Array([v[0], ...v, v[4]]); };
    const fin = b.fin && numbers(b.fin);
    return (measures[fish.id] = { fin: fin ? [fin[0] / 100, tall(fin[1]), fin[2] / 100, tall(fin[3])] : [0, 0, 1, 0], width: fin ? fin[4] / 100 : 0, back: b.back ? edge(b.back) : new Float32Array(7), belly: b.belly ? edge(b.belly) : new Float32Array(7), edged: Boolean(b.back), sees: eyes.length, eyes: new Float32Array([...eyes.flat(), 0, 0, 0, 0].slice(0, 8)) });
  }

  // Paints a fish onto a page canvas. x, y: its middle. long: its length. All in that canvas's own pixels.
  function paint(pen, motion, { x, y, long, stamped = 1, painted = 1, bite = 0.9 }) {
    const { fish, kind: k, alive } = motion, m = measure(fish), { width: w, height: h } = pen.canvas, extra = w * h < 9e5 ? 2 : 1; // Small ones get painted double size, then shrunk, for crisp lines
    if (!w || !h || !ready(fish.id)) return false;
    const W = w * extra, H = h * extra;
    if (screen.width < W || screen.height < H) { screen.width = Math.max(screen.width, W); screen.height = Math.max(screen.height, H); }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const sheet = sheets.get(fish.id), [ink, wash] = sheet;
    sheets.delete(fish.id); sheets.set(fish.id, sheet); // Keeps the ones in use from being thrown out
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wash); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ink);
    gl.uniform4fv(spots.spine, motion.spine(bones));
    gl.uniform4f(spots.place, (2 * long) / w, (2 * long) / h, (2 * x) / w - 1, 1 - (2 * y) / h);
    gl.uniform4f(spots.fin, ...m.fin); gl.uniform4f(spots.stroke, (k.swing ?? 0) * alive, (k.fold ?? 0) * alive, 0, 0);
    gl.uniform4fv(spots.eyes, m.eyes); gl.uniform2f(spots.lids, ...[0, 1].map((i) => Math.max(ease(motion.doze), motion.lid && motion.shut.eye % m.sees === i ? motion.lid : 0)));
    gl.uniform1fv(spots.back, m.back); gl.uniform1fv(spots.belly, m.belly);
    for (const [name, value] of Object.entries({
      shape: fish.shape, facesRight: fish.faces === "right" ? 1 : 0, above: k.above ? 1 : 0, finWidth: m.width, rowing: motion.row, ripple: m.edged ? (k.ripple ?? 0) * alive * (0.5 + 0.5 * motion.effort) : 0,
      breath: k.above ? 0 : 0.0035 * alive * (0.5 + 0.5 * Math.sin(motion.age * 3.1)), wing: (k.wing ?? 0) * alive * (0.25 + 0.75 * motion.effort), along: k.along ?? 0, beat: motion.phase, pulse: (k.pulse ?? 0) * alive, bell: k.bell ?? 0, stamped, painted, bite, seed: motion.seed,
    })) gl.uniform1f(spots[name], value);
    gl.drawElements(gl.TRIANGLES, mesh, gl.UNSIGNED_SHORT, 0);
    pen.clearRect(0, 0, w, h);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(screen, 0, screen.height - H, W, H, 0, 0, w, h);
    return true;
  }
  return { Motion, paint, ready, works: () => start() };
})();
