/* node geom.js pose...: artboard-unit geometry of head vs body from the live SVG */
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const path = require("path");
const FIN = process.env.FIN || __dirname;
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1400, height: 900 } });
  for (const pose of process.argv.slice(2)) {
    await pg.goto("file://" + path.join(FIN, "demos.html") + `?view=one&pose=${pose}&h=800&g=w`);
    await pg.waitForSelector("body[data-ready='1']");
    const m = await pg.evaluate(() => {
      const svg = document.querySelector("#view svg");
      const fig = [...svg.querySelectorAll('[data-name="demos"]')].find((e) => !e.closest("mask,clipPath,defs"));
      const frame = svg.querySelector("g[data-frame]");
      const inv = frame.getScreenCTM().inverse();
      const toA = (x, y) => new DOMPoint(x, y).matrixTransform(inv);
      const box = (el) => { const r = el.getBoundingClientRect(); const a = toA(r.left, r.top), z = toA(r.right, r.bottom); return { x0: a.x, y0: a.y, x1: z.x, y1: z.y, w: z.x - a.x, h: z.y - a.y }; };
      const q = (n) => fig.querySelector(`[data-name="${n}"]`);
      const head = q("head"), mask = box(q("face_mask")), muz = box(q("muzzle")), nose = box(q("nose"));
      const ears = [q("ear_l"), q("ear_r")].map(box);
      const torso = q("body").querySelector(":scope > path"), belly = q("body").querySelector("g[clip-path] > path");
      /* widths of a path at an artboard y, scanning in the path's own user space (torso is in the lean group) */
      const wAt = (el, yA) => {
        const m = el.getScreenCTM(), fm = frame.getScreenCTM();
        const rel = m.inverse().multiply(fm); /* artboard -> path space */
        let a = null, z = null;
        for (let x = 0; x <= 1000; x += 1) { const p = new DOMPoint(x, yA).matrixTransform(rel); if (el.isPointInFill(p)) { if (a === null) a = x; z = x; } }
        return a === null ? 0 : z - a;
      };
      const tb = box(torso), chin = Math.max(mask.y1, muz.y1);
      const legs = box(q("legs"));
      const armL = box(q("arm_l")), armR = box(q("arm_r"));
      const headTop = Math.min(mask.y0, ...ears.map((e) => e.y0));
      const ground = 920;
      return {
        headW: mask.w, headDomeH: mask.h, headWithEarsH: chin - headTop, headTop, chin, ground,
        figH: ground - headTop, belowChin: ground - chin,
        torsoTop: tb.y0, torsoBot: tb.y1, torsoVisH: tb.y1 - chin, torsoMaxW: tb.w,
        torsoW: [0, 20, 60, 120, 200].map((d) => [d, Math.round(wAt(torso, chin + d))]),
        bellyW: [0, 20, 60, 120].map((d) => [d, Math.round(wAt(belly, chin + d))]),
        headWrows: [-120, -60, -20, -5].map((d) => [d, Math.round(wAt(q("face_mask"), chin + d))]),
        muzzleW: muz.w, noseCx: (nose.x0 + nose.x1) / 2, headCx: (mask.x0 + mask.x1) / 2,
        legVis: ground - tb.y1,
        arm: [armL, armR].map((a) => Math.round(a.h)),
      };
    });
    const r = (o) => JSON.stringify(o, (k, v) => typeof v === "number" ? Math.round(v) : v);
    console.log(pose, r(m));
  }
  await b.close();
})();
