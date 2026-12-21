"use strict";
/*
 * A 9:16 rooftop at dusk, in the room's vocabulary (components/room/art/):
 * the same seven-stop sky, flat halo rings, stacked cloud bands with lit
 * undersides, three city layers that get darker and bigger as they come
 * closer, seeded lit windows, haze at the feet of each layer, glare beams
 * at .04 and .05, a lacquer floor with the sun's streak, one contact
 * shadow, and the room's vignette. One sun, low on the right: Demos's key
 * light and amber rim, the purple in his shadows, the near towers' lit
 * right fifth and rim strip, and the streak on the parapet all agree with it.
 * The stage is the room's: viewBox 0 0 900 1600, anything that matters
 * inside x 100 to 800.
 */
(function () {
  const r1 = (n) => Math.round(n * 10) / 10;
  function seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let x = s;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rects = (list) => list.map(([x, y, w, h]) => `M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}z`).join("");
  function tower(base) {
    return ([x, w, top, roof = "flat"]) => {
      const b = base;
      if (roof === "step") { const i = w * 0.18, s = Math.min(36, w * 0.3); return `M${x} ${b}V${top + s}H${x + i}V${top}H${x + w - i}V${top + s}H${x + w}V${b}Z`; }
      if (roof === "antenna") { const ax = x + w * 0.62; return `M${x} ${b}V${top}H${ax - 2}V${top - 44}h5V${top}H${x + w}V${b}Z`; }
      if (roof === "slant") return `M${x} ${b}V${top + Math.min(32, w * 0.35)}L${x + w} ${top}V${b}Z`;
      if (roof === "dome") return `M${x} ${b}V${top + w * 0.28}Q${x} ${top} ${x + w / 2} ${top}Q${x + w} ${top} ${x + w} ${top + w * 0.28}V${b}Z`;
      if (roof === "spire") return `M${x} ${b}V${top + 40}L${x + w / 2} ${top - 60}L${x + w} ${top + 40}V${b}Z`;
      return `M${x} ${b}V${top}H${x + w}V${b}Z`;
    };
  }
  function windows(towers, seed, gx, gy, ww, wh, lit, until) {
    const rnd = seeded(seed), on = [], off = [];
    for (const [x, w, top] of towers) {
      const cols = Math.floor((w - 24 + (gx - ww)) / gx);
      if (cols < 1) continue;
      const span = cols * gx - (gx - ww), x0 = x + (w - span) / 2;
      for (let y = top + 48; y < until; y += gy)
        for (let c = 0; c < cols; c++) (rnd() < lit ? on : off).push([x0 + c * gx, y, ww, wh]);
    }
    return { on: rects(on), off: rects(off) };
  }

  const W = 900, H = 1600;
  /* a cloud: two or three stacked bands of uneven length, the far ones first;
     each band is its lit underside (sunset pink) with the body laid over it, lifted */
  function cloud(x, y, bands, base, lit) {
    return bands.map(([dx, dy, w, h]) =>
      `<rect x="${x + dx}" y="${y + dy}" width="${w}" height="${h}" rx="${h / 2}" fill="${lit}"/>` +
      `<rect x="${x + dx}" y="${r1(y + dy - h * 0.34)}" width="${w}" height="${h}" rx="${h / 2}" fill="${base}"/>`).join("");
  }
  window.SceneCloud = cloud;
  const HZ = 1180;            /* the city's base, hidden behind the parapet */
  const PARAPET = 1196;       /* the roof's far edge */
  const SUN = [818, 1066];
  const FEET = [496, 1384];   /* where Demos stands */
  const SCALE = 0.74;
  const SKY_END = 1300;       /* the sky runs long, so his head sits in its top half */

  const FAR = [[-240, 70, 1060, "step"], [-170, 54, 1084], [-116, 64, 1050, "antenna"], [-52, 48, 1078], [-4, 72, 1066, "slant"],
    [68, 52, 1090], [120, 66, 1056, "dome"], [186, 50, 1080], [236, 70, 1048, "step"], [306, 46, 1074], [352, 64, 1060, "antenna"],
    [416, 56, 1086], [472, 70, 1054], [542, 48, 1078, "slant"], [590, 66, 1064], [656, 52, 1090], [708, 70, 1050, "spire"],
    [904, 56, 1084], [948, 70, 1054, "dome"], [1018, 60, 1076], [1078, 70, 1062]];
  const MID = [[-240, 110, 960, "step"], [-130, 90, 1000], [-40, 120, 940, "slant"], [80, 84, 990], [164, 110, 930, "antenna"],
    [274, 96, 970], [370, 124, 950, "step"], [494, 86, 996, "dome"], [580, 70, 1010], [930, 90, 980, "antenna"], [1020, 118, 950, "step"], [1076, 90, 990]];
  /* the near cluster stands behind Demos, so his coat never meets the pink band; the gap on the right keeps the sun clear */
  const NEAR = [[-240, 170, 900, "step"], [-80, 150, 780, "antenna"], [70, 130, 840], [200, 160, 720, "step"],
    [360, 140, 800, "antenna"], [500, 186, 846, "slant"], [912, 150, 1010, "step"], [1062, 120, 960]];

  function scene() {
    const sky = [[0, "#1a1744"], [0.3, "#33296b"], [0.52, "#653c8a"], [0.68, "#a84b8b"], [0.8, "#e06a73"], [0.91, "#f99a68"], [1, "#ffcf86"]];
    const stars = [[96, 120, 2.6, 0.6], [250, 210, 2, 0.5], [420, 96, 2.4, 0.7], [610, 180, 1.8, 0.45], [780, 120, 2.2, 0.6],
      [860, 300, 2, 0.5], [150, 380, 1.8, 0.45], [520, 330, 2, 0.5], [700, 420, 1.8, 0.4], [330, 470, 1.8, 0.4], [60, 560, 2, 0.45]];
    const midW = windows(MID, 7, 16, 22, 6, 9, 0.12, HZ);
    const nearW = windows(NEAR, 11, 20, 26, 8, 12, 0.2, HZ);
    const nearLit = NEAR.map(([x, w, top]) => `M${x + w * 0.8} ${HZ}V${top}H${x + w}V${HZ}Z`).join("");
    const nearRim = NEAR.map(([x, w, top]) => `M${x + w - 4} ${HZ}V${top}H${x + w}V${HZ}Z`).join("");

    const { demos } = window.Demos;
    const d = demos("speaking", { uid: "sc", sun: 1, over: { dir: "right" } });
    const fig = d.svg.replace('class="contact"', 'fill="#08061a" opacity="0.5"');
    const gx = FEET[0] - 500 * SCALE, gy = FEET[1] - 920 * SCALE;
    const A = (x, y) => [r1(gx + x * SCALE), r1(gy + y * SCALE)]; /* artboard to stage */
    /* sound arcs in amber, on their own layer; views.js moves them to his mouth once the figure is in the DOM */
    const [mx, my] = [0, 0];
    const arc = (r, sw, o) => {
      const a0 = -42 * Math.PI / 180, a1 = 36 * Math.PI / 180;
      return `<path d="M${r1(mx + r * Math.cos(a0))} ${r1(my + r * Math.sin(a0))}A${r} ${r} 0 0 1 ${r1(mx + r * Math.cos(a1))} ${r1(my + r * Math.sin(a1))}" fill="none" stroke="#F5C531" stroke-width="${sw}" stroke-linecap="round" opacity="${o}"/>`;
    };
    const arcs = `<g data-name="sound_arcs" id="sound-arcs">${arc(46, 11, 1)}${arc(80, 11, 0.75)}${arc(114, 11, 0.5)}</g>`;

    return `<div style="position:relative;width:1080px;height:1920px;overflow:hidden;background:#191641">
    <svg viewBox="0 0 ${W} ${H}" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg" style="display:block">
    <defs>
      <linearGradient id="sky" x1="0" y1="40" x2="0" y2="${SKY_END}" gradientUnits="userSpaceOnUse">
        ${sky.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}
      </linearGradient>
      <linearGradient id="farhaze" x1="0" y1="${HZ - 150}" x2="0" y2="${HZ}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#f6a37f" stop-opacity="0"/><stop offset="1" stop-color="#f6a37f" stop-opacity="0.85"/>
      </linearGradient>
      <linearGradient id="midhaze" x1="0" y1="${HZ - 150}" x2="0" y2="${HZ}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#c76c8c" stop-opacity="0"/><stop offset="1" stop-color="#c76c8c" stop-opacity="0.9"/>
      </linearGradient>
      <linearGradient id="nearhaze" x1="0" y1="${HZ - 170}" x2="0" y2="${HZ}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#c46a8c" stop-opacity="0"/><stop offset="1" stop-color="#c46a8c" stop-opacity="0.75"/>
      </linearGradient>
      <linearGradient id="floor" x1="0" y1="${PARAPET}" x2="0" y2="${H}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#2e2850"/><stop offset="0.35" stop-color="#221d3f"/><stop offset="1" stop-color="#141127"/>
      </linearGradient>
      <linearGradient id="streak" x1="0" y1="${PARAPET}" x2="0" y2="${H}" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#ff9f7a" stop-opacity="0.32"/><stop offset="1" stop-color="#ff9f7a" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect x="-80" y="-80" width="${W + 160}" height="${PARAPET + 100}" fill="url(#sky)"/>
    <g fill="#fff4e0">${stars.map(([x, y, r, o]) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="${o}"/>`).join("")}</g>
    <g data-name="clouds">
      ${cloud(-70, 330, [[176, -58, 150, 40], [70, -30, 270, 42], [0, 0, 420, 44]], "#4a3380", "#a5508e")}
      ${cloud(560, 600, [[130, -50, 110, 34], [40, -26, 220, 36], [0, 0, 330, 38]], "#673d8a", "#d0628a")}
    </g>
    <g fill="#ffd894">
      <circle cx="${SUN[0]}" cy="${SUN[1]}" r="250" opacity="0.08"/>
      <circle cx="${SUN[0]}" cy="${SUN[1]}" r="170" opacity="0.12"/>
      <circle cx="${SUN[0]}" cy="${SUN[1]}" r="112" opacity="0.2"/>
    </g>
    <circle cx="${SUN[0]}" cy="${SUN[1]}" r="64" fill="#fff0c9"/>
    <path d="${FAR.map(tower(HZ)).join("")}" fill="#cf7489"/>
    <rect x="-80" y="${HZ - 150}" width="${W + 160}" height="170" fill="url(#farhaze)"/>
    <path d="${MID.map(tower(HZ)).join("")}" fill="#8a5291"/>
    <path d="${midW.on}" fill="#ffd690" opacity="0.9"/>
    <rect x="-80" y="${HZ - 150}" width="${W + 160}" height="170" fill="url(#midhaze)"/>
    <path d="${NEAR.map(tower(HZ)).join("")}" fill="#45387c"/>
    <path d="${nearLit}" fill="#5b468f"/>
    <path d="${nearW.off}" fill="#3b2f6e"/>
    <path d="${nearW.on}" fill="#ffd27e"/>
    <path d="${nearRim}" fill="#ff9f7e" opacity="0.7"/>
    <rect x="-80" y="${HZ - 170}" width="${W + 160}" height="190" fill="url(#nearhaze)"/>
    <!-- glare across the air, two long thin beams from the upper right -->
    <path d="M900 -80L1010 -80L240 ${PARAPET}L150 ${PARAPET}Z" fill="#fff" opacity="0.04"/>
    <path d="M1040 -80L1090 -80L420 ${PARAPET}L380 ${PARAPET}Z" fill="#fff" opacity="0.05"/>
    <!-- the roof: parapet cap with its lit edge and the sun's streak, then the lacquer floor -->
    <rect x="-80" y="${PARAPET - 18}" width="${W + 160}" height="18" fill="#16122d"/>
    <rect x="-80" y="${PARAPET - 18}" width="${W + 160}" height="6" fill="#5c4d8e"/>
    <rect x="${SUN[0] - 150}" y="${PARAPET - 18}" width="300" height="6" fill="#ffb487" opacity="0.8"/>
    <rect x="-80" y="${PARAPET}" width="${W + 160}" height="${H - PARAPET + 80}" fill="url(#floor)"/>
    <rect x="-80" y="${PARAPET}" width="${W + 160}" height="26" fill="#33264d" opacity="0.7"/>
    <path d="M${SUN[0] - 90} ${PARAPET}L${SUN[0] + 90} ${PARAPET}L${SUN[0] + 230} ${H}L${SUN[0] - 230} ${H}Z" fill="url(#streak)"/>
    <!-- one contact shadow: the rig's own ellipse under his feet, in the room's darkest ink -->
    <g transform="translate(${r1(gx)} ${r1(gy)}) scale(${SCALE})">${fig}</g>
    ${arcs}
    </svg>
    <div style="position:absolute;inset:0;pointer-events:none;background:radial-gradient(150% 100% at 50% 45%, transparent 66%, rgba(8,6,26,0.4) 100%)"></div>
    </div>`;
  }
  window.SceneArt = { scene };
})();
