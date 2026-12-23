"use strict";
/*
 * Demos, rig v2. One file, loaded by the character sheets (demos.html) and
 * by the screen mockups (frames/*.html), so the two never drift.
 *
 * Every shape is a hand-typed path, ellipse or circle on a 1000 x 1000
 * artboard: centre x 500, ground line y 920. Code only does what a person
 * does with a ruler: it mirrors a left part to the right, sweeps a typed
 * width profile along a typed spine (the body), joins typed circles into a
 * capsule (arms, legs), and turns the face on a cylinder (the 3/4 view).
 *
 * The build, after the critique of rig v1:
 *   body     a pear, hips 1.3 x the chest, 20% shorter than v1; the head
 *            sits 12% into the chest with one chin shadow under it
 *   belly    one dark mass from the chest into the legs, 55% of the body's
 *            width, a soft top, #8A3424 with #6E2517 on its shadow side
 *   face     cheeks are teardrops joined to the muzzle, ending in a tuft at
 *            each jaw corner; tear marks are short wedges, eye to muzzle
 *   shading  no side strips. One occlusion shadow where forms overlap
 *            (head on chest, arm on body, body on tail and legs, muzzle on
 *            cheek) and ONE rim along the whole figure's silhouette on the
 *            key-light side. Cards: key top left, rim in each colour's
 *            highlight. Scenes: key from the sun, rim #F5C531 at 70%, and
 *            the shadow tones pulled toward the sky.
 *   no lines every mark is a filled shape: mouths, closed lids, happy and
 *            sleeping eyes are crescents, not strokes.
 */
(function () {
  const P = {
    coat: ["#EC7F4E", "#D35E38", "#B4432A"],
    cream: ["#FFF7EC", "#F5E8D7", "#E2CDB4"],
    rust: ["#8A3424", "#6E2517", "#521A10"],
    ink: "#201E1D",
    mouth: "#4A1712",
    tongue: "#E8806E",
    amber: ["#F5C531", "#E0A800", "#C27C00"],
  };
  /* scene variants: the shadow tones pulled toward the dusk sky (purple ambient) */
  const SKY_SHADOW = { coat: "#9A3A3E", cream: "#CDB6BC", rust: "#43172A", belly: "#5C2233" };

  const NUM = /-?\d+(?:\.\d+)?/g;
  const r1 = (n) => Math.round(n * 10) / 10;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const D2R = Math.PI / 180;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, k) => [a[0] * k, a[1] * k];
  const len = (a) => Math.hypot(a[0], a[1]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
  const pt = (a) => `${r1(a[0])} ${r1(a[1])}`;

  /** Mirror a left-side path about x = 500 (absolute M/L/C/Q/Z only). */
  function mirror(d) {
    let i = 0;
    return d.replace(NUM, (n) => (i++ % 2 === 0 ? String(r1(1000 - Number(n))) : n));
  }
  /** A closed smooth outline through typed points (Catmull-Rom as cubics). */
  function smooth(pts, closed = true, k = 1 / 6) {
    const n = pts.length;
    const at = (i) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
    let d = `M${pt(pts[0])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      const c1 = add(p1, mul(sub(p2, p0), k)), c2 = sub(p2, mul(sub(p3, p1), k));
      d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
    }
    return d + (closed ? "Z" : "");
  }
  /** Two typed circles joined by their outer tangents: a tapered capsule. */
  function capsule(a, b) {
    const [x1, y1, ra] = a, [x2, y2, rb] = b;
    const d = Math.hypot(x2 - x1, y2 - y1) || 0.01;
    const base = Math.atan2(y2 - y1, x2 - x1);
    const off = Math.acos(clamp((ra - rb) / d, -1, 1));
    const p = (x, y, r, ang) => [x + r * Math.cos(ang), y + r * Math.sin(ang)];
    const a1 = p(x1, y1, ra, base + off), b1 = p(x2, y2, rb, base + off);
    const b2 = p(x2, y2, rb, base - off), a2 = p(x1, y1, ra, base - off);
    return `M${pt(a1)}L${pt(b1)}A${rb} ${rb} 0 0 0 ${pt(b2)}L${pt(a2)}A${ra} ${ra} 0 1 0 ${pt(a1)}Z`;
  }
  const circle = (c, r) => `M${r1(c[0] - r)} ${r1(c[1])}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
  /** An ellipse as four cubics, so the face turn can bend it. */
  function ell(cx, cy, rx, ry) {
    const k = 0.5523;
    return `M${r1(cx - rx)} ${r1(cy)}C${r1(cx - rx)} ${r1(cy - ry * k)} ${r1(cx - rx * k)} ${r1(cy - ry)} ${r1(cx)} ${r1(cy - ry)}` +
      `C${r1(cx + rx * k)} ${r1(cy - ry)} ${r1(cx + rx)} ${r1(cy - ry * k)} ${r1(cx + rx)} ${r1(cy)}` +
      `C${r1(cx + rx)} ${r1(cy + ry * k)} ${r1(cx + rx * k)} ${r1(cy + ry)} ${r1(cx)} ${r1(cy + ry)}` +
      `C${r1(cx - rx * k)} ${r1(cy + ry)} ${r1(cx - rx)} ${r1(cy + ry * k)} ${r1(cx - rx)} ${r1(cy)}Z`;
  }
  /** Cubic segments [p0, c1, c2, p1, c1, c2, p2 ...]: path and arc length. */
  function cubics(ps) {
    let d = `M${pt(ps[0])}`, L = 0;
    for (let i = 0; i + 3 < ps.length; i += 3) {
      const [a, b, c, e] = [ps[i], ps[i + 1], ps[i + 2], ps[i + 3]];
      d += `C${pt(b)} ${pt(c)} ${pt(e)}`;
      let prev = a;
      for (let s = 1; s <= 40; s++) {
        const t = s / 40, m = 1 - t;
        const q = [m * m * m * a[0] + 3 * m * m * t * b[0] + 3 * m * t * t * c[0] + t * t * t * e[0], m * m * m * a[1] + 3 * m * m * t * b[1] + 3 * m * t * t * c[1] + t * t * t * e[1]];
        L += len(sub(q, prev)); prev = q;
      }
    }
    return { d, L };
  }

  /* ------------------------------------------------------------------ head
   * Head space: centre x 500, the neck pivot at (500, 470). The coat dome,
   * a soft jaw with one rounded tuft at each corner, and the chin, which
   * the cream mask fills.
   */
  const HEAD_R = "M500 206C586 206 650 248 668 316C680 362 684 408 674 446C664 484 628 512 584 528C560 535 530 538 500 538"; /* a clean jaw: no corner tufts (they read as jowls) */
  const HEAD = (() => {
    const right = HEAD_R;
    const left = mirror(right.replace(/^M500 206/, "")).trim();
    /* left half, walked back from the chin to the crown */
    const lp = left.match(/C[^C]+/g).map((c) => c.slice(1).trim().split(/\s+/).map(Number));
    /* reverse the left half's cubics so the outline closes in one direction */
    const ends = [[500, 206]];
    lp.forEach((c) => ends.push([c[4], c[5]]));
    let d = right;
    for (let i = lp.length - 1; i >= 0; i--) {
      const c = lp[i];
      const to = ends[i];
      d += `C${c[2]} ${c[3]} ${c[0]} ${c[1]} ${to[0]} ${to[1]}`;
    }
    return d + "Z";
  })();
  /* the right cheek: a teardrop off the muzzle that ends in the jaw tuft (clipped to the head) */
  const CHEEK_R = "M546 400C556 382 584 372 608 376C632 380 646 398 644 422C642 444 652 464 676 480C694 490 704 500 704 510C670 548 596 586 490 586L490 432C520 424 538 414 546 400Z";
  const CHEEK_L = mirror(CHEEK_R);
  /* tear marks: a short wedge from the inner eye to the muzzle's top edge (the muzzle covers its foot) */
  const TEAR_R = "M541 349C549 350 555 356 554 364L549 398L533 398L534 362C534 355 536 350 541 349Z";
  const TEAR_L = mirror(TEAR_R);
  const EYE = { x: 62, y: 338, rx: 25.5, ry: 32, cat: 8.4 };
  const BROW = { x: 58, y: 290, rx: 22, ry: 13 };
  const NOSE = "M478 395Q500 387 522 395Q531 399 525 407L509 421Q500 428 491 421L475 407Q469 399 478 395Z";
  /* ears, left: a broad rounded triangle; back of the ear in coat, a cream band, the dark inside */
  const EAR_C = [[350, 196, 46], [430, 254, 46], [344, 276, 40]];
  const EAR_BASE = [388, 262];
  function hull3(cs) {
    /* outer tangents of three circles listed clockwise, joined by arcs */
    const n = cs.length, ang = [];
    for (let i = 0; i < n; i++) {
      const [x1, y1, ra] = cs[i], [x2, y2, rb] = cs[(i + 1) % n];
      const d = Math.hypot(x2 - x1, y2 - y1);
      ang.push(Math.atan2(y2 - y1, x2 - x1) - Math.acos(clamp((ra - rb) / d, -1, 1)));
    }
    const p = (c, a) => [c[0] + c[2] * Math.cos(a), c[1] + c[2] * Math.sin(a)];
    let d = `M${pt(p(cs[0], ang[0]))}`;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, c = cs[j];
      const a = p(c, ang[i]), b = p(c, ang[j]);
      let delta = ang[j] - ang[i];
      while (delta < 0) delta += 2 * Math.PI;
      while (delta >= 2 * Math.PI) delta -= 2 * Math.PI;
      d += `L${pt(a)}A${c[2]} ${c[2]} 0 ${delta > Math.PI ? 1 : 0} 1 ${pt(b)}`;
    }
    return d + "Z";
  }
  const inset = (cs, by, toward = [400, 240]) => cs.map(([x, y, r]) => [lerp(x, toward[0], by / 90), lerp(y, toward[1], by / 90), Math.max(6, r - by)]);
  const mirC = (cs) => cs.map(([x, y, r]) => [1000 - x, y, r]).reverse();
  const EARS = {
    l: [hull3(EAR_C), hull3(inset(EAR_C, 13)), hull3(inset(EAR_C, 26))],
    r: [hull3(mirC(EAR_C)), hull3(mirC(inset(EAR_C, 13))), hull3(mirC(inset(EAR_C, 26)))],
  };

  /* ---------------------------------------------------------------- poses
   * turn: -1 is a full 3/4 facing the viewer's left, 0 is front.
   * spine: hip and chest shift (x), bend (the spine's control point, x),
   *        neck (y of the torso top), arch (bend toward the facing side).
   * head:  tilt (deg), dx, dy, s, pitch (+ is chin up).
   * arms:  up / fore are degrees from straight down, + is away from the body;
   *        or elbow and wrist as points. paw: mitten, open (palm up), wave,
   *        grip. layer: back (behind the body), mid (over it, under the
   *        head), front (over the head).
   * legs:  dx, lift, rot (shin swing), toe (foot angle, default 15 out).
   * tail:  a typed spine from the hip, in cubic segments.
   */
  const TAILS = {
    /* out from behind the near hip, along the floor and up in one easy curl */
    rest: [[560, 752], [660, 800], [770, 790], [808, 716], [838, 656], [836, 600], [806, 556]],
    /* contrapposto: the hip is out to the right, so the tail swings back the other way and curls in */
    counter: [[560, 764], [656, 800], [700, 716], [770, 690], [846, 664], [872, 580], [822, 540]],
    /* lifted: up behind him in a tall question mark */
    lifted: [[560, 740], [664, 724], [700, 620], [742, 540], [778, 470], [852, 452], [868, 516]],
    /* listening: low and still, curled round toward his feet */
    low: [[560, 770], [660, 830], [790, 850], [832, 784], [862, 734], [840, 676], [792, 668]],
  };
  const BASE = {
    turn: -0.55, dir: "left", lean: 0, lift: 0,
    hip: 0, chest: 0, bend: 0, neck: 452, toward: 0,
    head: { tilt: 0, dx: 0, dy: 0, s: 1, pitch: 0 },
    ears: [{ rot: 0, open: 1 }, { rot: 0, open: 1 }],
    brows: [0, 0], look: [0, 0], eyes: "open", lid: 0.04, mouth: "closed",
    armL: { up: 10, fore: -6, paw: "mitten", layer: "back" },
    armR: { up: 12, fore: -16, paw: "mitten", layer: "mid" },
    legL: { dx: 0, lift: 0, rot: 0 }, legR: { dx: 0, lift: 0, rot: 0 },
    tail: "rest", tailRot: 0, sparkles: false, prop: null,
  };
  const POSES = {
    /* relaxed: weight a touch on the near leg, arms loose, head level */
    neutral: {
      hip: 6, chest: -4, head: { tilt: 3 },
      armL: { up: 30, fore: 14, paw: "mitten", layer: "back" },
      armR: { up: 22, fore: -6, paw: "mitten", layer: "mid" },
      ears: [{ rot: 4, open: 0.96 }, { rot: 2, open: 1 }],
      mouth: "smile",
    },
    /* mid-sentence: weight on the near leg, hip out, chest back over it,
       the far paw presenting palm up from a bent elbow, the tail swung the other way */
    speaking: {
      turn: -0.7, hip: 24, chest: -18, bend: 20, lean: -2,
      head: { tilt: -7, dx: -6, pitch: 2 },
      ears: [{ rot: -4, open: 1.04 }, { rot: -6, open: 1.06 }],
      brows: [5, 8], look: [-2, -1], lid: 0, mouth: "open",
      armL: { up: 38, fore: 112, paw: "open", layer: "mid" },
      armR: { up: 6, fore: -10, paw: "mitten", layer: "mid" },
      legL: { dx: -16, lift: 7, rot: 9 }, legR: { dx: 4, lift: 0, rot: -2 },
      tail: "counter",
    },
    /* the most important pose: the whole body leaning in toward you, both
       ears forward, eyes on you, one paw at his chest */
    listening: {
      turn: -0.18, toward: 1, lean: -5, bend: -8,
      head: { tilt: 10, dx: -6, dy: 22, s: 1.08, pitch: -4 },
      ears: [{ rot: -14, open: 1.14 }, { rot: -14, open: 1.14 }],
      brows: [7, 4], look: [3, 3], lid: 0, mouth: "smile",
      armL: { up: 8, fore: -4, paw: "mitten", layer: "back" },
      armR: { elbow: [656, 708], wrist: [570, 652], paw: "chest", layer: "front" },
      tail: "low",
    },
    /* arched back, chin up, bent arms rising from the shoulders, tail lifted */
    celebrating: {
      turn: -0.3, lift: 22, neck: 440, bend: -26, chest: 10, hip: -4,
      head: { tilt: 5, dy: -6, pitch: 9 },
      ears: [{ rot: 10, open: 1.02 }, { rot: 8, open: 1.02 }],
      brows: [9, 9], eyes: "happy", mouth: "wide",
      armL: { up: 102, fore: 164, paw: "mitten", layer: "mid" },
      armR: { up: 102, fore: 164, paw: "mitten", layer: "mid" },
      legL: { dx: -10, lift: 0, rot: 7, toe: 26 }, legR: { dx: 10, lift: 0, rot: -7, toe: 26 },
      tail: "lifted", sparkles: true,
    },
    /* the microphone a short gap in front of his mouth, his paw round the handle under its head */
    practising: {
      turn: -0.7, hip: 8, chest: -6, bend: 6,
      head: { tilt: -4, pitch: 1 },
      ears: [{ rot: -2, open: 1.02 }, { rot: -4, open: 1.04 }],
      brows: [4, 6], look: [-3, 1], lid: 0.02, mouth: "o",
      armL: { elbow: [420, 620], paw: "grip", layer: "front" },
      armR: { up: 16, fore: -8, paw: "mitten", layer: "mid" },
      prop: { kind: "mic", at: [334, 448], grip: [364, 534] },
    },
    /* a small wave, for the moments he walks in (first open of the day, a milestone) */
    wave: {
      turn: -0.4, hip: -10, chest: 6, bend: -8,
      head: { tilt: 7, pitch: 1 },
      ears: [{ rot: 0, open: 1.04 }, { rot: -6, open: 1.06 }],
      brows: [6, 6], look: [1, 0], mouth: "smile",
      armL: { up: 8, fore: -6, paw: "mitten", layer: "back" },
      armR: { up: 122, fore: 168, paw: "wave", layer: "back" },
      legL: { dx: -4, lift: 0, rot: 0 }, legR: { dx: 8, lift: 6, rot: -6 },
    },
    /* curled up, built in its own branch below */
    asleep: { asleep: true, turn: -0.75, eyes: "sleep", mouth: "closed", lid: 0 },
    /* the head alone: the avatar, the splash, the profile picture */
    icon: { turn: -0.3, mouth: "smile", ears: [{ rot: 2, open: 1 }, { rot: 0, open: 1.02 }] },
  };
  function poseOf(name, over = {}) {
    const src = { ...POSES[name], ...over };
    const p = { ...BASE, ...src };
    p.head = { ...BASE.head, ...(src.head || {}) };
    for (const k of ["armL", "armR", "legL", "legR"]) p[k] = { ...BASE[k], ...(src[k] || {}) };
    p.ears = (src.ears || BASE.ears).map((e) => ({ ...{ rot: 0, open: 1 }, ...e }));
    return p;
  }

  /* ---------------------------------------------------------------- paint
   * The figure is written once with colour tokens (@c1 is coat base, @k0
   * cream highlight, @b1 belly ...) and resolved per copy: the figure
   * itself, its rim copy, and the black and white silhouettes its masks
   * are cut from.
   */
  function painter(scene) {
    const base = {
      c0: P.coat[0], c1: P.coat[1], c2: scene ? SKY_SHADOW.coat : P.coat[2],
      k0: P.cream[0], k1: P.cream[1], k2: scene ? SKY_SHADOW.cream : P.cream[2],
      r0: P.rust[0], r1: P.rust[1], r2: scene ? SKY_SHADOW.rust : P.rust[2],
      b1: P.rust[0], b2: scene ? SKY_SHADOW.belly : P.rust[1],
      g: scene ? P.rust[0] : P.rust[1], /* the tail's dark rings: lifted off the dusk in scenes */
      t: P.rust[0], i: P.ink, w: "#FFFFFF", m: P.mouth, n: P.tongue,
      a0: P.amber[0], a1: P.amber[1], a2: P.amber[2],
    };
    const hi = { ...base, c1: P.coat[0], c2: P.coat[0], k1: P.cream[0], k2: P.cream[0], r1: P.rust[0], r2: P.rust[0], b1: "#9C3F2B", b2: "#9C3F2B", g: P.rust[0], t: P.rust[0], a1: P.amber[0], a2: P.amber[0] };
    return (markup, mode) => markup.replace(/@([a-z][0-9]?)/g, (_, k) => {
      if (mode === "white") return "#fff";
      if (mode === "black") return "#000";
      if (mode === "sun") return P.amber[0];
      if (mode === "limbs") return /^r[012]$|^b[12]$/.test(k) ? P.rust[0] : "none";
      if (mode === "hi") return hi[k] || base[k];
      return base[k];
    });
  }

  /* ---------------------------------------------------------------- builder
   * opts: uid (unique id prefix), sun (+1 sun on the right, -1 left, 0 a
   * card: key light top left), ground ("light" or "dark"), ids (named
   * groups get ids, for the standalone SVGs), live (the blink runs),
   * over (pose overrides).
   */
  function demos(poseName, opts = {}) {
    const { uid = "d", sun = 0, ground = "light", ids = false, over = {}, live = false } = opts;
    const p = poseOf(poseName, over);
    const scene = !!sun, dark = ground === "dark";
    const flip = p.dir === "right";
    const paint = painter(scene);
    const defs = [];
    const u = (s) => `${uid}-${s}`;
    let named = true; /* ids only on the figure copy itself */
    const nm = (name) => `data-name="${name}"${ids && named ? ` id="${name}"` : ""}`;

    /* the key light, as the direction it travels, in the figure's own (maybe mirrored) space */
    let L = scene ? norm([-sun * 1, 0.42]) : norm([0.62, 0.78]);
    if (flip) L = [-L[0], L[1]];
    const sh = (k) => `${r1(L[0] * k)} ${r1(L[1] * k)}`; /* a shadow offset of k units */

    /* ---------------- the turn: a point on the face cylinder, turned ---------------- */
    const th = p.turn * 24 * D2R;
    const RF = 182;
    const bump = (x, y) => {
      /* the muzzle stands 54 units proud of the face; smooth falloff past its edge */
      const q = Math.hypot((x - 500) / 76, (y - 444) / 60);
      const t = clamp((1.5 - q) / 0.5, 0, 1);
      return 54 * t * t * (3 - 2 * t);
    };
    const tx = (x, y, extra = 0) => {
      const dx = clamp(x - 500, -RF, RF);
      const z = Math.sqrt(RF * RF - dx * dx) + bump(x, y) + extra;
      return 500 + dx * Math.cos(th) + z * Math.sin(th) - RF * Math.sin(th) * 0.18;
    };
    const turnPath = (d, extra = 0) => {
      const nums = d.match(NUM).map(Number);
      let i = 0;
      return d.replace(NUM, () => {
        const k = i++;
        return k % 2 === 0 ? String(r1(tx(nums[k], nums[k + 1], extra))) : String(nums[k]);
      });
    };
    const widthOf = (d) => {
      const xs = d.match(NUM).map(Number).filter((_, k) => k % 2 === 0);
      return Math.max(...xs) - Math.min(...xs);
    };

    /* ---------------- head ---------------- */
    const H = p.head;
    const pitch = H.pitch || 0;
    const jaw = { drop: 0, w: 1, puff: 0 };
    const MJ = { open: [14, 1, 0], wide: [22, 1.03, 0], o: [16, 0.9, 0], e: [6, 1.08, 0], fv: [4, 1, 0], mbp: [0, 1.02, 8] };
    if (MJ[p.mouth]) [jaw.drop, jaw.w, jaw.puff] = MJ[p.mouth];
    const mw = 74 * jaw.w, yb = 490 + jaw.drop;
    const MUZZLE = `M500 384C${r1(500 + 0.56 * mw)} 384 ${r1(500 + mw + jaw.puff)} 404 ${r1(500 + mw + jaw.puff)} 438C${r1(500 + mw + jaw.puff)} ${yb - 24} ${r1(500 + 0.62 * mw)} ${yb} 500 ${yb}` +
      `C${r1(500 - 0.62 * mw)} ${yb} ${r1(500 - mw - jaw.puff)} ${yb - 24} ${r1(500 - mw - jaw.puff)} 438C${r1(500 - mw - jaw.puff)} 404 ${r1(500 - 0.56 * mw)} 384 500 384Z`;
    /* pitch: chin up moves the face up the head and shows the jaw's underside */
    const fy = -pitch * 1.6;
    const faceT = (d, extra = 0) => turnPath(d.replace(NUM, (n, off, s) => n), extra);
    const shiftY = (d, dy) => { let i = 0; return d.replace(NUM, (n) => (i++ % 2 === 1 ? String(r1(Number(n) + dy)) : n)); };

    /* the jaw drives the chin: the head's bottom drops with the muzzle */
    const headD = jaw.drop ? HEAD.replace(/(\d+(?:\.\d+)?) 538/g, (m, x) => `${x} ${538 + jaw.drop}`) : HEAD;
    const muzzleD = turnPath(shiftY(MUZZLE, fy * 0.7));
    defs.push(`<clipPath id="${u("hclip")}"><path d="${headD}"/></clipPath>`);
    const cheekR = turnPath(shiftY(CHEEK_R, fy * 0.5)), cheekL = turnPath(shiftY(CHEEK_L, fy * 0.5));
    const tearR = turnPath(shiftY(TEAR_R, fy)), tearL = turnPath(shiftY(TEAR_L, fy));

    /* eyes: one face everywhere, the icon included */
    const eyes = [];
    for (const side of [-1, 1]) {
      const cx0 = 500 + side * EYE.x, cy0 = EYE.y + fy;
      const outline = turnPath(ell(cx0, cy0, EYE.rx, EYE.ry));
      const xs = outline.match(NUM).map(Number).filter((_, k) => k % 2 === 0);
      let x0 = Math.min(...xs), x1 = Math.max(...xs);
      /* the far eye keeps 8% of the head's width inside the silhouette */
      const edgeL = 318 + 0.08 * 364, edgeR = 682 - 0.08 * 364;
      let nudge = 0;
      if (x0 < edgeL) nudge = edgeL - x0;
      if (x1 > edgeR) nudge = edgeR - x1;
      eyes.push({ side, cx: (x0 + x1) / 2 + nudge, cy: cy0, rx: (x1 - x0) / 2, ry: EYE.ry });
    }
    const brows = [-1, 1].map((side, i) => turnPath(ell(500 + side * BROW.x, BROW.y + fy - p.brows[i], BROW.rx, BROW.ry)));
    const noseD = turnPath(shiftY(NOSE, fy * 0.8), 6);
    const mouthAt = (d) => turnPath(shiftY(d, fy * 0.8 + jaw.drop * 0.25), 2);

    const eyeMark = (e, i) => {
      const { cx, cy, rx, ry } = e;
      const lx = cx + p.look[0], ly = cy + p.look[1];
      const side = e.side < 0 ? "l" : "r";
      if (p.eyes === "happy") {
        /* a crescent, bowed up: the cheeks pushing the eyes into a smile */
        return `<path ${nm("eye_" + side)} d="M${r1(cx - rx * 0.95)} ${r1(cy + 4)}Q${r1(cx)} ${r1(cy - ry * 1.05)} ${r1(cx + rx * 0.95)} ${r1(cy + 4)}Q${r1(cx)} ${r1(cy - ry * 0.55)} ${r1(cx - rx * 0.95)} ${r1(cy + 4)}Z" fill="@i"/>`;
      }
      if (p.eyes === "sleep") {
        return `<path ${nm("eye_" + side)} d="M${r1(cx - rx * 0.95)} ${r1(cy + 2)}Q${r1(cx)} ${r1(cy + ry * 0.85)} ${r1(cx + rx * 0.95)} ${r1(cy + 2)}Q${r1(cx)} ${r1(cy + ry * 0.48)} ${r1(cx - rx * 0.95)} ${r1(cy + 2)}Z" fill="@i"/>`;
      }
      const clip = u("eye-" + side);
      defs.push(`<clipPath id="${clip}"><ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx + 1)}" ry="${r1(ry + 1)}"/></clipPath>`);
      /* the catchlight sits top left of the eye in the WORLD, so a mirrored figure moves it to the local right */
      const cs = flip ? 1 : -1;
      const ccx = lx + cs * rx * 0.34, ccy = ly - ry * 0.36;
      const top = cy - ry - 3, H2 = 2 * ry + 6;
      /* the lid: coat with a curved lower edge, f of the way down */
      const lid = (f) => {
        const yb = top + f * H2;
        return `M${r1(cx - rx - 4)} ${r1(top - 2)}H${r1(cx + rx + 4)}V${r1(yb - ry * 0.28)}Q${r1(cx)} ${r1(yb + ry * 0.42)} ${r1(cx - rx - 4)} ${r1(yb - ry * 0.28)}Z`;
      };
      /* shut: a thin ink crescent where the lid closes, bowed down */
      const shut = `M${r1(cx - rx * 0.92)} ${r1(cy + 1)}Q${r1(cx)} ${r1(cy + ry * 0.62)} ${r1(cx + rx * 0.92)} ${r1(cy + 1)}Q${r1(cx)} ${r1(cy + ry * 0.62 - 9)} ${r1(cx - rx * 0.92)} ${r1(cy + 1)}Z`;
      const f = p.lid;
      let s = `<g ${nm("eye_" + side)}>`;
      if (f < 0.98) {
        s += `<g clip-path="url(#${clip})"><ellipse ${nm("pupil_" + side)} cx="${r1(lx)}" cy="${r1(ly)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="@i"/>` +
          `<circle ${nm("catch_" + side)} cx="${r1(ccx)}" cy="${r1(ccy)}" r="${EYE.cat}" fill="@w"/>` +
          (f > 0.01 ? `<path ${nm("lid_" + side)} d="${lid(f)}" fill="@c1"/>` : "") +
          (live ? `<path data-name="blink_${side}" d="${lid(1.04)}" fill="@c1"><animateTransform attributeName="transform" type="translate" values="0 ${-H2 - 6};0 ${-H2 - 6};0 0;0 0;0 ${-H2 - 6};0 ${-H2 - 6}" keyTimes="0;0.93;0.952;0.958;0.98;1" dur="5.3s" repeatCount="indefinite"/></path>` : "") +
          `</g>`;
        if (live) s += `<path data-name="blink_shut_${side}" d="${shut}" fill="@i" opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.951;0.959" calcMode="discrete" dur="5.3s" repeatCount="indefinite"/></path>`;
      } else {
        s += `<path ${nm("lid_" + side)} d="${shut}" fill="@i"/>`;
      }
      return s + `</g>`;
    };

    /* mouths: every one a filled shape, hung from the jaw */
    const dj = jaw.drop;
    const MOUTH = {
      closed: `<path d="M483 431Q500 444 517 431L519 434Q500 454 481 434Z" fill="@m"/>`,
      smile: `<path d="M476 428Q500 448 524 428L527 432Q500 460 473 432Z" fill="@m"/>`,
      open: `<path d="M480 428Q500 422 520 428Q524 ${452 + dj} 500 ${456 + dj}Q476 ${452 + dj} 480 428Z" fill="@m"/>` +
        `<path d="M486 ${444 + dj}Q500 ${436 + dj} 514 ${444 + dj}Q510 ${455 + dj} 500 ${456 + dj}Q490 ${455 + dj} 486 ${444 + dj}Z" fill="@n"/>`,
      wide: `<path d="M470 426Q500 418 530 426Q532 ${458 + dj} 500 ${462 + dj}Q468 ${458 + dj} 470 426Z" fill="@m"/>` +
        `<path d="M480 ${448 + dj}Q500 ${436 + dj} 520 ${448 + dj}Q514 ${461 + dj} 500 ${462 + dj}Q486 ${461 + dj} 480 ${448 + dj}Z" fill="@n"/>`,
      o: `<ellipse cx="500" cy="${443 + dj * 0.5}" rx="13" ry="${15 + dj * 0.45}" fill="@m"/>` +
        `<path d="M490 ${452 + dj * 0.8}Q500 ${446 + dj * 0.8} 510 ${452 + dj * 0.8}Q506 ${458 + dj * 0.95} 500 ${458 + dj * 0.95}Q494 ${458 + dj * 0.95} 490 ${452 + dj * 0.8}Z" fill="@n"/>`,
      e: `<path d="M470 428Q500 424 530 428Q526 ${444 + dj} 500 ${446 + dj}Q474 ${444 + dj} 470 428Z" fill="@m"/>` +
        `<path d="M484 ${440 + dj}Q500 ${434 + dj} 516 ${440 + dj}Q510 ${446 + dj} 500 ${446 + dj}Q490 ${446 + dj} 484 ${440 + dj}Z" fill="@n"/>`,
      mbp: `<path d="M480 434Q500 438 520 434L521 441Q500 446 479 441Z" fill="@m"/>`,
      fv: `<path d="M480 428Q500 424 520 428Q520 ${448 + dj} 500 ${449 + dj}Q480 ${448 + dj} 480 428Z" fill="@m"/>` +
        `<path d="M481 428Q500 424 519 428L518 436Q500 433 482 436Z" fill="@k1"/>`,
    };
    const mouthSvg = MOUTH[p.mouth].replace(/d="([^"]+)"/g, (_, d) => `d="${mouthAt(d)}"`)
      .replace(/<ellipse cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)"/, (_, cx, cy, rx, ry) => `<path d="${mouthAt(ell(+cx, +cy, +rx, +ry))}"`);

    /* ears: anchored on the turned head, narrowed on the far side */
    const ear = (side, e) => {
      const name = side < 0 ? "ear_l" : "ear_r";
      const bx0 = side < 0 ? EAR_BASE[0] : 1000 - EAR_BASE[0], by = EAR_BASE[1];
      const bx = tx(bx0, 240) + (side < 0 ? -6 : 6) * Math.abs(p.turn);
      const ddx = clamp(Math.cos(th) - ((bx0 - 500) / Math.sqrt(RF * RF - (bx0 - 500) ** 2)) * Math.sin(th), 0.62, 1.08);
      const sx = ddx * e.open;
      const [eo, eb, ei] = EARS[side < 0 ? "l" : "r"];
      const rot = side < 0 ? -e.rot : e.rot;
      const tf = `translate(${r1(bx - bx0)} ${r1(-pitch * 1.2)}) translate(${bx0} ${by}) rotate(${r1(rot)}) scale(${r1(sx * 100) / 100} 1) translate(${-bx0} ${-by})`;
      return `<g ${nm(name)} transform="${tf}"><path d="${eo}" fill="@c1"/><path d="${eb}" fill="@k1"/><path d="${ei}" fill="@r1"/></g>`;
    };

    const faceMarks = (() => {
      const s = [];
      /* far-side marks are clipped to the head and dropped when the turn leaves them under 3 units */
      const keep = (d) => widthOf(d) >= 3;
      s.push(`<g clip-path="url(#${u("hclip")})">`);
      if (keep(tearL)) s.push(`<path ${nm("tear_l")} d="${tearL}" fill="@t"/>`);
      if (keep(tearR)) s.push(`<path ${nm("tear_r")} d="${tearR}" fill="@t"/>`);
      if (keep(cheekL)) s.push(`<path ${nm("cheek_l")} d="${cheekL}" fill="@k1"/>`);
      if (keep(cheekR)) s.push(`<path ${nm("cheek_r")} d="${cheekR}" fill="@k1"/>`);
      /* no occlusion crescent under the muzzle: it drew a second chin */
      brows.forEach((d, i) => { if (keep(d)) s.push(`<path ${nm(i ? "brow_r" : "brow_l")} d="${d}" fill="@k0"/>`); });
      s.push(`</g>`);
      return s.join("");
    })();

    const headInner =
      `${ear(-1, p.ears[0])}${ear(1, p.ears[1])}` +
      `<path ${nm("face_mask")} d="${headD}" fill="@c1"/>` + faceMarks +
      `<path ${nm("muzzle")} d="${muzzleD}" fill="@k1"/>` +
      eyes.map(eyeMark).join("") +
      `<path ${nm("nose")} d="${noseD}" fill="@i"/>` +
      `<g ${nm("mouth")}>${mouthSvg}</g>`;
    /* the head's silhouette, for the occlusion masks */
    const headSil = (f) => `<path d="${headD}" fill="${f}"/><path d="${muzzleD}" fill="${f}"/>`;

    /* ---------------- body: a pear swept along a spine ---------------- */
    const T = p.toward || 0;
    const LEGX = p.asleep ? 0 : 28; /* longer legs: the torso and head ride 28 up, the feet stay on the ground */
    const P0 = [500 + p.hip, 774 - LEGX], P1 = [500 + p.chest, p.neck - LEGX + T * 22];
    const C = [(P0[0] + P1[0]) / 2 + p.bend, (P0[1] + P1[1]) / 2];
    const B = (t) => [(1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * C[0] + t * t * P1[0], (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * C[1] + t * t * P1[1]];
    const Tg = (t) => norm([2 * (1 - t) * (C[0] - P0[0]) + 2 * t * (P1[0] - C[0]), 2 * (1 - t) * (C[1] - P0[1]) + 2 * t * (P1[1] - C[1])]);
    const Nr = (t) => { const g = Tg(t); return [-g[1], g[0]]; };
    const US = [0, 0.1, 0.22, 0.34, 0.48, 0.62, 0.76, 0.88, 1];
    const HW = [102, 120, 124, 121, 113, 102, 88, 72, 58].map((w, i) => w * (1 + T * 0.09 * clamp((US[i] - 0.4) / 0.5, 0, 1)));
    const front = -Math.sign(p.turn) * Math.min(1, Math.abs(p.turn)); /* +1: belly side bulges to the image left */
    const torsoPts = [];
    US.forEach((t, i) => torsoPts.push(add(B(t), mul(Nr(t), HW[i] * (1 - 0.05 * front * (t > 0.15 && t < 0.7 ? 1 : 0))))));
    torsoPts.push(add(B(1), mul(Tg(1), 24)));
    for (let i = US.length - 1; i >= 0; i--) torsoPts.push(sub(B(US[i]), mul(Nr(US[i]), HW[i] * (1 + 0.06 * front * (US[i] > 0.15 && US[i] < 0.7 ? 1 : 0)))));
    torsoPts.push(sub(B(0), mul(Tg(0), 28)));
    const torsoD = smooth(torsoPts);
    defs.push(`<clipPath id="${u("tclip")}"><path d="${torsoD}"/></clipPath>`);
    /* one coat: the coat runs from the head over the shoulders and the chest. The dark is only the
       lower belly, a broad dome that runs out the bottom into the legs (a red panda's underside) */
    const bShift = p.turn * 40;
    const hwAt = (t) => { for (let i = 1; i < US.length; i++) if (t <= US[i]) return lerp(HW[i - 1], HW[i], (t - US[i - 1]) / (US[i] - US[i - 1])); return HW[HW.length - 1]; };
    const bAt = (t, w) => add(add(B(Math.max(0, t)), mul(Tg(0), t < 0 ? t * 300 : 0)), mul(Nr(Math.max(0, t)), bShift + w));
    const BU = [-0.14, 0, 0.1, 0.2, 0.27];
    const BW = [0.8, 0.7, 0.52, 0.42, 0.3];
    const BTOP = 0.31;
    const belPts = [];
    BU.forEach((t, i) => belPts.push(bAt(t, hwAt(Math.max(0, t)) * BW[i])));
    belPts.push(bAt(BTOP, 0));
    for (let i = BU.length - 1; i >= 0; i--) belPts.push(bAt(BU[i], -hwAt(Math.max(0, BU[i])) * BW[i]));
    const bellyD = smooth(belPts);
    defs.push(`<mask id="${u("m-belly")}" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000"><path d="${bellyD}" fill="#fff"/><path d="${bellyD}" transform="translate(${sh(-26)})" fill="#000"/></mask>`);

    /* ---------------- legs (artboard space) ---------------- */
    const hipY = 774 - LEGX, ankleY = 878;
    const legOf = (side, lg) => {
      const hx = B(0.04)[0] + side * 54 + p.turn * 8 + lg.dx;
      const top = [hx, hipY - lg.lift, 35];
      const sw = (lg.rot || 0) * D2R;
      const ank = [hx, ankleY - lg.lift, 29];
      ank[0] = hx - Math.sin(sw) * (ankleY - hipY);
      const toe = (lg.toe ?? 15) * side;
      const fx = ank[0] + side * 12, fy = 898 - lg.lift;
      const footD = `M${r1(fx - 48)} ${r1(fy)}C${r1(fx - 48)} ${r1(fy - 22)} ${r1(fx - 26)} ${r1(fy - 26)} ${r1(fx)} ${r1(fy - 26)}C${r1(fx + 30)} ${r1(fy - 26)} ${r1(fx + 50)} ${r1(fy - 18)} ${r1(fx + 50)} ${r1(fy + 2)}C${r1(fx + 50)} ${r1(fy + 18)} ${r1(fx + 30)} ${r1(fy + 22)} ${r1(fx)} ${r1(fy + 22)}C${r1(fx - 28)} ${r1(fy + 22)} ${r1(fx - 48)} ${r1(fy + 16)} ${r1(fx - 48)} ${r1(fy)}Z`;
      const footT = `rotate(${r1(toe)} ${r1(fx)} ${r1(fy)})${side < 0 ? ` translate(${r1(2 * fx)} 0) scale(-1 1)` : ""}`;
      return { shin: capsule(top, ank), foot: footD, footT, name: side < 0 ? "leg_l" : "leg_r" };
    };
    const legs = p.asleep ? [] : [legOf(-1, p.legL), legOf(1, p.legR)];
    const legSil = (f) => legs.map((l) => `<path d="${l.shin}" fill="${f}"/><path d="${l.foot}" transform="${l.footT}" fill="${f}"/>`).join("");

    /* ---------------- arms: tapered from the torso's top corners, mitten paws ---------------- */
    const UPPER = 98, FORE = 90;
    const armOf = (side, a) => {
      const t = 0.84;
      const far = (side < 0) === (p.turn < 0);
      const inset = 8 + (far ? 10 * Math.abs(p.turn) : 0);
      const S = add(B(t), mul(Nr(t), side * (hwAt(t) - inset)));
      S[1] += 6;
      let E, W;
      if (a.elbow) { E = a.elbow; W = a.wrist; }
      else {
        const ua = a.up * D2R, fa = a.fore * D2R;
        E = [S[0] + side * UPPER * Math.sin(ua), S[1] + UPPER * Math.cos(ua)];
        W = [E[0] + side * FORE * Math.sin(fa), E[1] + FORE * Math.cos(fa)];
      }
      const dir = norm(sub(W, E));
      const across = [-dir[1], dir[0]];
      /* the thumb sits on the side of the paw toward the body's centre line */
      const toCentre = Math.sign((500 - W[0]) * across[0] + (600 - W[1]) * across[1]) || 1;
      const th2 = mul(across, toCentre);
      const rot = (Math.atan2(dir[1], dir[0]) * 180) / Math.PI;
      let paw = "", palm = "";
      if (a.paw === "open") {
        /* palm up: a flattened mitten, fingers out, the palm showing on top */
        const c = add(W, mul(dir, 26));
        const up = across[1] < 0 ? across : mul(across, -1);
        /* the paw cupped upward: a wide mitten, its palm (lighter) facing up, the thumb raised at its root */
        paw = `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="44" ry="28" transform="rotate(${r1(rot)} ${r1(c[0])} ${r1(c[1])})" fill="@b1"/>` +
          `<ellipse cx="${r1(W[0] + up[0] * 26 + dir[0] * 10)}" cy="${r1(W[1] + up[1] * 26 + dir[1] * 10)}" rx="15" ry="11" transform="rotate(${r1(rot - 50)} ${r1(W[0] + up[0] * 26 + dir[0] * 10)} ${r1(W[1] + up[1] * 26 + dir[1] * 10)})" fill="@b1"/>`;
        const pc = add(add(c, mul(up, 12)), mul(dir, 4));
        palm = `<ellipse cx="${r1(pc[0])}" cy="${r1(pc[1])}" rx="30" ry="11" transform="rotate(${r1(rot)} ${r1(pc[0])} ${r1(pc[1])})" fill="@b2"/>`;
      } else if (a.paw === "wave") {
        const c = add(W, mul(dir, 18));
        paw = `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="33" ry="37" transform="rotate(${r1(rot + 90)} ${r1(c[0])} ${r1(c[1])})" fill="@b1"/>` +
          `<circle cx="${r1(W[0] + th2[0] * 30)}" cy="${r1(W[1] + th2[1] * 30)}" r="13" fill="@b1"/>`;
        palm = `<ellipse cx="${r1(c[0] + dir[0] * 2)}" cy="${r1(c[1] + dir[1] * 2)}" rx="16" ry="18" transform="rotate(${r1(rot + 90)} ${r1(c[0])} ${r1(c[1])})" fill="@b2"/>`;
      } else if (a.paw === "grip") {
        /* wrapped round a handle: a fist across the forearm line, the thumb over the top */
        const c = add(W, mul(dir, 14));
        paw = `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="30" ry="27" transform="rotate(${r1(rot)} ${r1(c[0])} ${r1(c[1])})" fill="@b1"/>` +
          `<ellipse cx="${r1(c[0] + across[0] * -20 + dir[0] * 6)}" cy="${r1(c[1] + across[1] * -20 + dir[1] * 6)}" rx="15" ry="11" transform="rotate(${r1(rot)} ${r1(c[0] + across[0] * -20)} ${r1(c[1] + across[1] * -20)})" fill="@b1"/>`;
      } else {
        const c = add(W, mul(dir, 14));
        paw = `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="34" ry="30" transform="rotate(${r1(rot)} ${r1(c[0])} ${r1(c[1])})" fill="@b1"/>` +
          `<circle cx="${r1(W[0] + th2[0] * 25 + dir[0] * 8)}" cy="${r1(W[1] + th2[1] * 25 + dir[1] * 8)}" r="12.5" fill="@b1"/>`;
      }
      const limb = capsule([S[0], S[1], 27], [E[0], E[1], 23]) + capsule([E[0], E[1], 23], [W[0], W[1], 20]);
      const name = side < 0 ? "arm_l" : "arm_r";
      const capId = u("cap-" + (side < 0 ? "l" : "r"));
      /* the coat over the shoulder, and the dark of the arm rising into it as a soft dome (fur, not a sleeve hem) */
      const uSE = norm(sub(E, S));
      const domeC = add(S, mul(uSE, 62));
      defs.push(`<mask id="${capId}" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000"><circle cx="${r1(S[0] - uSE[0] * 8)}" cy="${r1(S[1] - uSE[1] * 8)}" r="78" fill="#fff"/><circle cx="${r1(domeC[0])}" cy="${r1(domeC[1])}" r="36" fill="#000"/><path d="M${pt(add(domeC, [-uSE[1] * 36, uSE[0] * 36]))}L${pt(add(add(domeC, [-uSE[1] * 36, uSE[0] * 36]), mul(uSE, 200)))}L${pt(add(add(domeC, [uSE[1] * 36, -uSE[0] * 36]), mul(uSE, 200)))}L${pt(add(domeC, [uSE[1] * 36, -uSE[0] * 36]))}Z" fill="#000"/></mask>`);
      const cap = `<g ${nm("shoulder_" + (side < 0 ? "l" : "r"))} mask="url(#${capId})"><path d="${limb}" fill="@c1"/></g>`;
      const svg = `<g ${nm(name)}><path d="${limb}" fill="@b1"/>${cap}<g ${nm("paw_" + (side < 0 ? "l" : "r"))}>${paw}${palm}</g></g>`;
      /* an arm raised in front of the face is split at the elbow: the shoulder and upper arm go
         under the head (the coat shoulder never lands on his cheek), the forearm and paw over it */
      const upperD = capsule([S[0], S[1], 27], [E[0], E[1], 23]), foreD = capsule([E[0], E[1], 23], [W[0], W[1], 20]);
      const svgUpper = `<g ${nm(name)}><path d="${upperD}" fill="@b1"/><g mask="url(#${capId})"><path d="${upperD}" fill="@c1"/></g></g>`;
      const svgFore = `<g ${nm(name + "_fore")}><path d="${foreD}" fill="@b1"/><g ${nm("paw_" + (side < 0 ? "l" : "r"))}>${paw}${palm}</g></g>`;
      const sil = (f) => `<path d="${limb}" fill="${f}"/>${paw.replace(/fill="@b1"/g, `fill="${f}"`)}`;
      return { svg, svgUpper, svgFore, sil, W, dir, S, E, layer: a.layer };
    };
    /* the microphone sets where the holding paw goes: round the handle, just under the head */
    if (p.prop && p.prop.kind === "mic") {
      const g = p.prop.grip;
      p.armL = { ...p.armL, wrist: sub(g, mul(norm(sub(g, p.armL.elbow)), 14)) };
    }
    const arms = p.asleep ? [] : [armOf(-1, p.armL), armOf(1, p.armR)];

    /* ---------------- head placement on the neck ---------------- */
    const neck = add(B(1), [0, 20 + T * 4]);
    const hs = 0.84 * (H.s || 1);
    const headTf = `translate(${r1(neck[0] - 500 + H.dx)} ${r1(neck[1] - 470 + H.dy)}) rotate(${r1(H.tilt)} 500 470) translate(500 470) scale(${r1(hs * 1000) / 1000}) translate(-500 -470)`;
    /* a head-space point in artboard space, through the same transform */
    const headPt = (q) => {
      const a = H.tilt * D2R, v = [(q[0] - 500) * hs, (q[1] - 470) * hs];
      return [500 + v[0] * Math.cos(a) - v[1] * Math.sin(a) + neck[0] - 500 + H.dx, 470 + v[0] * Math.sin(a) + v[1] * Math.cos(a) + neck[1] - 470 + H.dy];
    };
    /* the cream blaze: the lower face's cream carried on down the throat to mid-chest. A shield that
       tapers to a soft point, never an oval belly. Its top hides under the chin and turns with it;
       its tip sits on the body's front line */
    const chinW = headPt([tx(500, 538 + jaw.drop), 538 + jaw.drop]);
    let tChin = 1;
    for (let t = 1; t > 0; t -= 0.005) { if (B(t)[1] >= chinW[1]) { tChin = t; break; } }
    const spineLen = len(sub(P1, P0)) || 1;
    const chinOff = chinW[0] - B(tChin)[0];
    /* typed in a local frame: u across the chest (+ is the image right), v down the spine from the
       chin. The right half, top to tip; the left half is its mirror */
    const BLAZE_R = [[0, -72], [36, -72], [64, -60], [66, -34], [68, -6], [64, 22], [52, 42], [40, 62], [20, 76], [7, 84], [3, 86.5]];
    const BLAZE_TIP = 86;
    /* the far half is foreshortened by the turn, the near half a touch broader */
    const farSign = p.turn < 0 ? -1 : 1;
    const uK = (u) => (Math.sign(u) === farSign ? 1 - 0.45 * Math.abs(p.turn) : 1 + 0.08 * Math.abs(p.turn));
    const blazeAt = ([u, v]) => {
      const t = tChin - v / spineLen;
      const k = clamp(1 - v / BLAZE_TIP, 0, 1);
      const off = lerp(bShift, chinOff, k);
      return add(B(clamp(t, 0, 1)), add(mul(Tg(1), t > 1 ? (t - 1) * spineLen : 0), mul(Nr(clamp(t, 0, 1)), off + u * uK(u))));
    };
    /* BLAZE_R ends on a control point; close the tip with its mirror, then walk the left half up */
    const bl = [...BLAZE_R.slice(0, 10), [3, 86.5], [-3, 86.5], [-7, 84], ...BLAZE_R.slice(0, 9).reverse().map(([u, v]) => [-u, v])];
    const blazeD = "M" + pt(blazeAt(bl[0])) + bl.slice(1).reduce((acc, q, i) => acc + (i % 3 === 0 ? "C" : " ") + pt(blazeAt(q)), "") + "Z";

    /* ---------------- tail ---------------- */
    let tailSpine = TAILS[p.tail] || TAILS.rest;
    if (p.asleep) tailSpine = [[730, 724], [806, 790], [780, 862], [640, 862], [500, 860], [364, 846], [330, 770]];
    const tailC = cubics(tailSpine);
    const TAIL_W = 100, TIP_R = 53;
    const tipP = tailSpine[tailSpine.length - 1];
    const tailEnd = norm(sub(tipP, tailSpine[tailSpine.length - 2]));
    /* the fluffy end: the last dark band swells a little past the tail's width and rounds off */
    const tipC = add(tipP, mul(tailEnd, -tailC.L / 9 / 2 + 22));
    const tipA = (Math.atan2(tailEnd[1], tailEnd[0]) * 180) / Math.PI;
    const tipShape = (f) => `<ellipse cx="${r1(tipC[0])}" cy="${r1(tipC[1])}" rx="${r1(tailC.L / 9 / 2 + 26)}" ry="${TIP_R}" transform="rotate(${r1(tipA)} ${r1(tipC[0])} ${r1(tipC[1])})" fill="${f}"/>`;
    const bands = 9, band = tailC.L / bands; /* odd: the root band and the tip band are both dark */
    const tailTf = p.tailRot ? ` transform="rotate(${p.tailRot} ${tailSpine[0][0]} ${tailSpine[0][1]})"` : "";
    const tailInner = (ring) =>
      `<path d="${tailC.d}" fill="none" stroke="@c1" stroke-width="${TAIL_W}" stroke-linecap="round"/>` +
      `<path d="${tailC.d}" fill="none" stroke="${ring}" stroke-width="${TAIL_W + 0.5}" stroke-dasharray="${r1(band)} ${r1(band)}"/>` +
      tipShape(ring);
    const tailSil = (f) => `<path d="${tailC.d}" fill="none" stroke="${f}" stroke-width="${TAIL_W}" stroke-linecap="round"/>${tipShape(f)}`;

    /* ---------------- props and accents, amber, on their own layers ---------------- */
    const sparkle = (x, y, s, c) =>
      `<path d="M${x} ${y - s}Q${r1(x + s * 0.18)} ${r1(y - s * 0.18)} ${x + s} ${y}Q${r1(x + s * 0.18)} ${r1(y + s * 0.18)} ${x} ${y + s}Q${r1(x - s * 0.18)} ${r1(y + s * 0.18)} ${x - s} ${y}Q${r1(x - s * 0.18)} ${r1(y - s * 0.18)} ${x} ${y - s}Z" fill="${c}"/>`;
    const sparkles = p.sparkles ? `<g ${nm("sparkles")}>${sparkle(196, 214, 30, P.amber[0])}${sparkle(810, 150, 22, P.amber[0])}${sparkle(868, 312, 14, P.amber[1])}${sparkle(150, 382, 13, P.amber[1])}</g>` : "";

    /* the microphone: ink handle with one amber band, an amber head with ink slots for its grille */
    let mic = "", micSil = "";
    if (p.prop && p.prop.kind === "mic") {
      const grip = p.prop.grip, headC = p.prop.at;
      const d = norm(sub(headC, grip)); /* the handle points from the paw up to the head */
      const across = [-d[1], d[0]];
      const q = (a, w) => add(add(grip, mul(d, a)), mul(across, w));
      const reach = len(sub(headC, grip));
      const handle = `M${pt(q(reach - 20, -15))}L${pt(q(-70, -11))}Q${pt(q(-83, 0))} ${pt(q(-70, 11))}L${pt(q(reach - 20, 15))}Z`;
      /* the one amber band, in the gap between the paw and the head */
      const R = 44;
      const bandD = `M${pt(q(reach - R + 4, -16.5))}L${pt(q(reach - R - 14, -16))}L${pt(q(reach - R - 14, 16))}L${pt(q(reach - R + 4, 16.5))}Z`;
      const clipId = u("mic-head");
      defs.push(`<clipPath id="${clipId}"><circle cx="${r1(headC[0])}" cy="${r1(headC[1])}" r="${R - 7}"/></clipPath>`);
      const ang = (Math.atan2(d[1], d[0]) * 180) / Math.PI + 90;
      const slots = [-20, -8, 4, 16].map((y) => `<rect x="${r1(headC[0] - 40)}" y="${r1(headC[1] + y - 3.2)}" width="80" height="6.4" rx="3.2" fill="@i"/>`).join("");
      mic = `<g ${nm("prop_mic")}><path d="${handle}" fill="@i"/><path d="${bandD}" fill="@a1"/>` +
        `<circle cx="${r1(headC[0])}" cy="${r1(headC[1])}" r="${R}" fill="@a1"/>` +
        `<g clip-path="url(#${clipId})"><g transform="rotate(${r1(ang)} ${r1(headC[0])} ${r1(headC[1])})">${slots}</g></g></g>`;
      micSil = (f) => `<path d="${handle}" fill="${f}"/><circle cx="${r1(headC[0])}" cy="${r1(headC[1])}" r="${R}" fill="${f}"/>`;
    }

    /* ---------------- assemble ---------------- */
    const occ = (id, casterSil, k, receiver) => {
      defs.push(`<mask id="${u(id)}" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000"><g transform="translate(${sh(k)})">${casterSil}</g></mask>`);
      return `<g ${nm(id)} mask="url(#${u(id)})">${receiver}</g>`;
    };

    /* the chin's shadow drops mostly straight down onto the chest: a crescent, not a collar */
    const occChin = (casterSil, receiver) => {
      defs.push(`<mask id="${u("occ_chin")}" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000"><g transform="translate(${r1(L[0] * 4)} 9)">${casterSil}</g></mask>`);
      return `<g ${nm("occ_chin")} mask="url(#${u("occ_chin")})">${receiver}</g>`;
    };
    let fig;
    if (p.asleep) {
      /* curled: one rounded mass lying with its back to the right, the head
         on the forepaws at the front, the tail round the front and over the nose */
      const bodyD = "M330 800C330 690 430 610 560 610C700 610 800 690 800 800C800 880 760 920 700 920L410 920C360 920 330 870 330 800Z";
      const bodyTf = "";
      /* the forepaws, resting on the tail where it passes in front, the chin on them */
      const PAWS = [[566, 818, 38, 24, -8], [500, 832, 40, 25, 6]];
      const pawsSil = (f) => PAWS.map(([x, y, rx, ry, a]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})" fill="${f}"/>`).join("");
      const hd = `translate(-92 292) rotate(-10 500 470) translate(500 470) scale(0.86) translate(-500 -470)`;
      /* the tail is drawn once round the front, under the paws and the head; its dark tip is drawn
         again over the head so it lies across the nose */
      fig = `
        <g ${nm("demos")}>
          <path ${nm("body")} d="${bodyD}" fill="@c1"/>
          ${occ("occ_head_body", `<g transform="${hd}">${headSil("#fff")}</g>`, 18, `<path d="${bodyD}" fill="@c2"/>`)}
          ${occ("occ_tail_body", tailSil("#fff"), 14, `<path d="${bodyD}" fill="@c2"/>`)}
          <g ${nm("tail")}>${tailInner("@g")}</g>
          ${occ("occ_paws_tail", pawsSil("#fff"), 10, tailSil("@c2"))}
          <g ${nm("paws")}>${pawsSil("@b1")}</g>
          <g ${nm("head")} transform="${hd}">${headInner}</g>
          ${occ("occ_tip_head", tipShape("#fff"), 12, `<g transform="${hd}">${headSil("@c2")}</g>`)}
          <g ${nm("tail_tip")}>${tipShape("@g")}</g>
        </g>`;
    } else {
      const back = arms.filter((a) => a.layer === "back"), mid = arms.filter((a) => a.layer === "mid"), frontA = arms.filter((a) => a.layer === "front");
      const torsoAll = (shade, blazeLit = false) => `<path d="${torsoD}" fill="${shade ? "@c2" : "@c1"}"/>` +
        `<g clip-path="url(#${u("tclip")})"><path d="${bellyD}" fill="${shade ? "@b2" : "@b1"}"/>${shade ? "" : `<g mask="url(#${u("m-belly")})"><path d="${bellyD}" fill="@b2"/></g>`}` +
        `<path ${shade ? "" : nm("blaze")} d="${blazeD}" fill="${shade && !blazeLit ? "@k2" : "@k1"}"/></g>`;
      const overArms = [...mid, ...frontA];
      const tailRoot = sub(tailSpine[0], [0, 0]);
      fig = `
        <g ${nm("demos")}>
          <g ${nm("tail")}${tailTf}>${tailInner("@g")}${occ("occ_body_tail", `<path d="${torsoD}" fill="#fff"/>${legSil("#fff")}`, 18, `<path d="${tailC.d}" fill="none" stroke="@c2" stroke-width="${TAIL_W}" stroke-linecap="round"/><path d="${tailC.d}" fill="none" stroke="@r2" stroke-width="${TAIL_W + 0.5}" stroke-dasharray="${r1(band)} ${r1(band)}"/>`)}</g>
          ${back.map((a) => a.svg).join("")}
          <g ${nm("legs")}>${legs.map((l) => `<g ${nm(l.name)}><path d="${l.shin}" fill="@b1"/><path d="${l.foot}" transform="${l.footT}" fill="@b1"/></g>`).join("")}
            ${occ("occ_body_legs", `<path d="${torsoD}" fill="#fff"/>`, 10, legSil("@b2"))}</g>
          <g ${nm("body")}>${torsoAll(false)}
            ${occChin(`<g transform="${headTf}">${headSil("#fff")}</g>`, torsoAll(true, true))}
            ${overArms.length ? occ("occ_arms", overArms.map((a) => a.sil("#fff")).join(""), 14, torsoAll(true)) : ""}
          </g>
          ${mid.map((a) => a.svg).join("")}${frontA.map((a) => a.svgUpper).join("")}
          <g ${nm("head")} transform="${headTf}">${headInner}</g>
          ${mic}
          ${frontA.map((a) => a.svgFore).join("")}
        </g>`;
    }
    /* the figure, then its ONE rim: the whole silhouette minus itself pushed away from the key light */
    const leanTf = p.asleep ? "" : `translate(0 ${-p.lift}) rotate(${p.lean} 500 ${920 - p.lift})`;
    const rimW = scene ? 11 : 9;
    const bare = fig.replace(/ id="[^"]+"/g, "");
    defs.push(`<mask id="${u("rim")}" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000"><g>${paint(bare, "white")}</g><g transform="translate(${sh(rimW)})">${paint(bare, "black")}</g></mask>`);
    let rim = `<g data-name="rim" mask="url(#${u("rim")})"${scene ? ' opacity="0.7"' : ""}>${paint(bare, scene ? "sun" : "hi")}</g>`;
    if (dark) {
      /* on near-black the dark limbs need their outer edge too: a thin #8A3424 rim on the side away from the key */
      defs.push(`<mask id="${u("rim2")}" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000"><g>${paint(bare, "white")}</g><g transform="translate(${sh(-7)})">${paint(bare, "black")}</g></mask>`);
      rim += `<g data-name="rim_dark" mask="url(#${u("rim2")})">${paint(bare, "limbs")}</g>`;
    }
    const contactRx = p.asleep ? 300 : 176 - p.lift * 1.6;
    const contact = dark
      ? `<g data-name="ground_shadow"><ellipse cx="500" cy="${GROUND + 2}" rx="${r1(contactRx + 40)}" ry="22" fill="#1E1E1E"/><ellipse cx="${p.asleep ? 540 : 500}" cy="${GROUND + 1}" rx="${r1(contactRx - 20)}" ry="13" fill="#000" opacity="0.35"/></g>`
      : `<ellipse class="contact" data-name="ground_shadow" cx="${p.asleep ? 540 : 500}" cy="${GROUND + 1}" rx="${r1(contactRx)}" ry="${r1(16 - p.lift * 0.12)}"/>`;
    const mirrorTf = flip ? ` transform="translate(1000 0) scale(-1 1)"` : "";
    const body = `<g transform="${leanTf}">${paint(fig, "base")}${rim}</g>`;

    /* the head alone (the icon and the size sheet): its own rim */
    const headFig = `<g ${nm("head")}>${headInner}</g>`;
    const headBare = headFig.replace(/ id="[^"]+"/g, "");
    defs.push(`<mask id="${u("hrim")}" maskUnits="userSpaceOnUse" x="-500" y="-500" width="2000" height="2000">${paint(headBare, "white")}<g transform="translate(${sh(rimW)})">${paint(headBare, "black")}</g></mask>`);
    const headOnly = `${paint(headFig, "base")}<g mask="url(#${u("hrim")})"${scene ? ' opacity="0.7"' : ""}>${paint(headBare, scene ? "sun" : "hi")}</g>`;

    return {
      svg: `<defs>${defs.join("")}</defs><g data-frame="1"><g${mirrorTf}>${contact}${body}${sparkles}</g></g>`,
      head: `<defs>${defs.join("")}</defs><g data-frame="1"><g${mirrorTf}>${headOnly}</g></g>`,
    };
  }
  const GROUND = 920;

  /* kept for callers of v1: everything is baked at build time now */
  function finish() {}

  window.Demos = { demos, finish, POSES, P, SKY_SHADOW };
})();
