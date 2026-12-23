"use strict";
/* The sheets: ?view=poses | scene | sizes | compare | export */
(function () {
  const { demos, finish, P } = window.Demos;
  const view = new URLSearchParams(location.search).get("view") || "poses";
  const root = document.getElementById("view");
  const r1 = (n) => Math.round(n * 10) / 10;
  let uidN = 0;
  const uid = (s) => `${s}${uidN++}`;
  const contactFill = (ground) => (ground === "dark" ? 'fill="#000" opacity="0.5"' : 'fill="#201E1D" opacity="0.12"');

  const FULL_VIEW = [100, 40, 800, 910];
  function full(pose, { ground = "light", h = 362, over = {}, view = FULL_VIEW, sun = 0 } = {}) {
    const d = demos(pose, { uid: uid("f"), ground, over, sun });
    const w = Math.round((h * view[2]) / view[3]);
    return `<svg viewBox="${view.join(" ")}" width="${w}" height="${h}">${d.svg.replace('class="contact"', `class="contact" ${contactFill(ground)}`)}</svg>`;
  }
  const HEAD_VIEW = [276, 104, 448, 448];
  function headSvg(size, { pose = "icon", icon = true, ground = "light", disc = false, over = {} } = {}) {
    const d = demos(pose, { uid: uid("h"), icon, ground, over });
    if (disc) {
      const cx = 500, cy = 336, r = 232;
      const id = uid("disc");
      return `<svg viewBox="${cx - r} ${cy - r} ${2 * r} ${2 * r}" width="${size}" height="${size}" style="overflow:hidden;border-radius:50%">` +
        `<defs><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>` +
        `<g clip-path="url(#${id})"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#33296b"/><g transform="translate(${cx} ${cy + 18}) scale(0.9) translate(${-cx} ${-cy})">${d.head}</g></g></svg>`;
    }
    return `<svg viewBox="${HEAD_VIEW.join(" ")}" width="${size}" height="${size}">${d.head}</svg>`;
  }
  const cell = (cls, inner, cap, style = "") => `<div class="cell ${cls}" style="${style}">${inner}<div class="cap">${cap}</div></div>`;

  const POSE_SET = [
    ["neutral", "neutral", {}],
    ["speaking", "speaking", {}],
    ["speaking", "speaking, facing right", { dir: "right" }],
    ["listening", "listening", {}],
    ["celebrating", "celebrating", {}],
    ["asleep", "asleep", {}],
    ["practising", "practising", {}],
    ["wave", "wave (a moment)", {}],
  ];

  if (view === "poses") {
    const row = (ground) => {
      const cls = ground === "dark" ? "k" : "w";
      return `<div class="grid" style="grid-template-columns: repeat(9, auto)">` +
        POSE_SET.map(([pose, cap, over]) => cell(cls, full(pose, { ground, over }), cap)).join("") +
        cell(cls, `<div style="height:362px;display:flex;align-items:center">${headSvg(170, { ground })}</div>`, "head icon") +
        `</div>`;
    };
    const exprs = [
      ["closed", { mouth: "closed" }], ["smile", { mouth: "smile" }], ["open", { mouth: "open" }], ["wide", { mouth: "wide" }],
      ["O", { mouth: "o" }], ["E", { mouth: "e" }], ["M B P", { mouth: "mbp" }], ["F V", { mouth: "fv" }],
      ["lid open", { lid: 0 }], ["lid .6, sleepy", { lid: 0.6 }], ["lid shut, blink", { lid: 1 }],
      ["happy", { eyes: "happy", mouth: "wide" }], ["asleep", { eyes: "sleep" }],
    ];
    root.innerHTML = `<h1>Demos, the full pose set</h1>
      <p class="sub">Hand-written SVG, one rig, chibi build: the head is half his height, the body a small coat-coloured bean 0.62 of the head's width with the head's soft corners, short soft limbs, a domed dark underside low on the belly running into the legs. No side strips: one occlusion shadow where forms overlap and one rim on the silhouette's key-light side (top left, mirrored poses included). On #121212 a thin #8A3424 rim also lifts the limbs' outer edges.</p>
      <div class="rowlabel">on #FFFFFF</div>${row("light")}
      <div class="rowlabel">on #121212</div>${row("dark")}
      <div class="rowlabel">mouth frames and lids, the same head: the jaw drives the chin (open, wide, O drop it; O narrows the muzzle, E widens it, M B P presses and puffs it)</div>
      <div class="grid" style="grid-template-columns: repeat(13, auto)">${exprs.map(([cap, over]) =>
        cell("w", headSvg(150, { pose: "icon", icon: false, over }), cap)).join("")}</div>`;
  }

  if (view === "sizes") {
    const sizes = [32, 48, 96, 160];
    const strip = (ground, disc, label) => {
      const cls = ground === "dark" ? "k" : "w";
      return `<div class="rowlabel">${label}</div><div class="pair" style="align-items:flex-end">` +
        sizes.map((s) => cell(cls, headSvg(s, { ground, disc }), `${s} px`, "padding:12px 14px 8px")).join("") + `</div>`;
    };
    const bodyFace = `<div class="rowlabel">one face: the icon (left) is the standing pose's own head (right), same eyes, brows and mouth</div>
      <div class="pair" style="align-items:flex-end">
        ${cell("w", headSvg(96), "icon, 96")}${cell("w", `<svg viewBox="290 150 420 420" width="96" height="96" style="overflow:hidden">${demos("neutral", { uid: uid("bf") }).svg.replace('class="contact"', 'opacity="0"')}</svg>`, "neutral pose, 96 crop")}</div>`;
    const sil = (h) => {
      const d = demos("neutral", { uid: uid("s") });
      const w = Math.round((h * FULL_VIEW[2]) / FULL_VIEW[3]);
      return `<svg viewBox="${FULL_VIEW.join(" ")}" width="${w}" height="${h}" style="filter:brightness(0)">${d.svg.replace('class="contact"', 'class="contact" opacity="0"')}</svg>`;
    };
    root.innerHTML = `<h1>Demos, the head at every size</h1>
      <p class="sub">The head is the body's own head, not a separate drawing: one face at every size. Eyes 1.2 times rig v1's. Ears broad with round tips, the back of the ear in coat, cream only as a band round the dark inside.</p>
      ${strip("light", false, "on #FFFFFF")}${strip("dark", false, "on #121212")}${strip("light", true, "in the dusk disc, #33296b (profile picture and splash)")}
      ${bodyFace}
      <div class="rowlabel">silhouette test, all ink</div>
      <div class="pair" style="align-items:flex-end">${cell("w", sil(48), "48 px")}${cell("w", sil(120), "120 px")}
        ${cell("w", (() => { const d = demos("celebrating", { uid: uid("s") }); return `<svg viewBox="${FULL_VIEW.join(" ")}" width="${Math.round(120 * 800 / 910)}" height="120" style="filter:brightness(0)">${d.svg.replace('class="contact"', 'class="contact" opacity="0"')}</svg>`; })(), "120 px, celebrating")}</div>`;
  }

  if (view === "compare") {
    const A = "file:///home/user/ethos/assets/";
    const items = [
      ["neutral", A + "demos-onboard-hello.png", "neutral"],
      ["speaking", A + "demos-onboard-speaking.png", "speaking"],
      ["listening", A + "demos-onboard-listening.png", "listening"],
      ["celebrating", A + "demos-celebrate.png", "celebrating"],
      ["asleep", A + "demos-asleep.png", "asleep"],
      ["practising", A + "demos-onboard-mic.png", "practising"],
      ["icon", "file:///home/user/ethos/public/demos-bust/hello.webp", "head"],
    ];
    const S = 280;
    const sq = [60, 40, 880, 900];
    const newOne = (pose) => {
      if (pose === "icon") return headSvg(S - 40);
      const d = demos(pose, { uid: uid("c") });
      return `<svg viewBox="${sq.join(" ")}" width="${Math.round(S * 880 / 900)}" height="${S}">${d.svg.replace('class="contact"', `class="contact" ${contactFill("light")}`)}</svg>`;
    };
    root.innerHTML = `<h1>Demos, before and after</h1>
      <p class="sub">Top: the current art (AI image tool, assets/ and public/demos-bust/). Bottom: the new hand-written SVG, same poses, same size.</p>
      <div class="rowlabel">now</div>
      <div class="grid" style="grid-template-columns: repeat(7, ${S + 12}px)">${items.map(([, src, cap]) =>
        cell("w", `<div style="width:${S}px;height:${S}px;display:flex;align-items:center;justify-content:center"><img src="${src}" style="max-width:${S}px;max-height:${S}px"></div>`, cap)).join("")}</div>
      <div class="rowlabel">new</div>
      <div class="grid" style="grid-template-columns: repeat(7, ${S + 12}px)">${items.map(([pose, , cap]) =>
        cell("w", `<div style="width:${S}px;height:${S}px;display:flex;align-items:center;justify-content:center">${newOne(pose)}</div>`, cap)).join("")}</div>`;
  }

  if (view === "pick") {
    /* the pick: one row on white, the same viewBox for every pose (so the scale is shared), the head at 96 */
    const q = new URLSearchParams(location.search);
    const VB = (q.get("vb") || "120 130 780 800").split(" ").map(Number);
    const h = Number(q.get("h") || 420);
    document.body.style.background = "#fff";
    const fig = (pose) => {
      const d = demos(pose, { uid: uid("p") });
      return `<svg viewBox="${VB.join(" ")}" width="${Math.round((h * VB[2]) / VB[3])}" height="${h}">${d.svg.replace('class="contact"', `class="contact" ${contactFill("light")}`)}</svg>`;
    };
    const c = (inner, cap) => `<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px">${inner}<div class="cap">${cap}</div></div>`;
    root.style.background = "#fff";
    root.innerHTML = `<div style="display:flex;align-items:flex-end;gap:8px">` +
      ["neutral", "speaking", "celebrating", "listening"].map((p) => c(fig(p), p)).join("") +
      c(`<div style="height:${h}px;display:flex;align-items:flex-end;padding-bottom:24px">${headSvg(96)}</div>`, "head") + `</div>`;
  }

  if (view === "one") {
    const q = new URLSearchParams(location.search);
    const poses = (q.get("pose") || "neutral").split(",");
    const h = Number(q.get("h") || 560);
    const grounds = (q.get("g") || "w,k,dusk").split(",");
    const over = q.get("dir") ? { dir: q.get("dir") } : {};
    root.innerHTML = `<div class="pair">${poses.map((pose) => grounds.map((g) =>
      g === "w" ? cell("w", full(pose, { h, over }), pose) :
      g === "k" ? cell("k", full(pose, { h, over, ground: "dark" }), pose) :
      cell("dusk", full(pose, { h, over, sun: 1 }), pose + ", sun right", "background:#4a3380")).join("")).join("")}</div>`;
  }

  if (view === "exprs") {
    const exprs = [
      ["closed", { mouth: "closed" }], ["smile", { mouth: "smile" }], ["open", { mouth: "open" }], ["wide", { mouth: "wide" }],
      ["O", { mouth: "o" }], ["E", { mouth: "e" }], ["M B P", { mouth: "mbp" }], ["F V", { mouth: "fv" }],
      ["lid .6", { lid: 0.6 }], ["lid shut", { lid: 1 }], ["happy", { eyes: "happy", mouth: "wide" }], ["asleep", { eyes: "sleep" }],
    ];
    root.innerHTML = `<div class="grid" style="grid-template-columns: repeat(6, auto)">${exprs.map(([cap, over]) =>
      cell("w", headSvg(220, { pose: "icon", icon: false, over }), cap)).join("")}</div>`;
  }

  if (view === "live") {
    /* the blink, proven: the same head live, paused at mid-blink by the render script */
    const d = demos("neutral", { uid: uid("l"), live: true });
    root.innerHTML = `<div class="pair">${cell("w", `<svg id="livesvg" viewBox="${FULL_VIEW.join(" ")}" width="${Math.round(362 * 800 / 910)}" height="362">${d.svg.replace('class="contact"', `class="contact" ${contactFill("light")}`)}</svg>`, "live blink, 5.3 s")}</div>`;
  }

  if (view === "scene") {
    document.body.style.background = "#191641";
    root.style.padding = "0";
    root.innerHTML = window.SceneArt.scene();
    /* the sound arcs start at his mouth, out on the side he faces */
    const stage = root.querySelector("svg");
    const mouth = stage.querySelector('g[data-frame] [data-name="mouth"]');
    if (mouth) {
      const bb = mouth.getBBox();
      const M = stage.getScreenCTM().inverse().multiply(mouth.getScreenCTM());
      const p = new DOMPoint(bb.x + bb.width, bb.y + bb.height / 2).matrixTransform(M);
      const q = new DOMPoint(bb.x, bb.y + bb.height / 2).matrixTransform(M);
      const at = p.x > q.x ? p : q;
      document.getElementById("sound-arcs").setAttribute("transform", `translate(${Math.round(at.x + 64)} ${Math.round(at.y - 4)})`);
    }
  }

  if (view === "export") {
    const list = [
      ["neutral", "neutral", {}], ["wave", "wave", {}], ["speaking", "speaking", {}],
      ["speaking", "speaking-right", { dir: "right" }], ["listening", "listening", {}],
      ["celebrating", "celebrating", {}], ["asleep", "asleep", {}], ["practising", "practising", {}],
    ];
    const out = {};
    const work = document.getElementById("work");
    for (const [pose, file, over] of list) {
      const d = demos(pose, { uid: "demos-" + file, ids: true, over });
      work.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">${d.svg.replace('class="contact"', 'data-name="ground_shadow" fill="#201E1D" opacity="0.12"')}</svg>`;
      finish(work);
      out[file] = work.innerHTML;
    }
    const h = demos("icon", { uid: "demos-head", ids: true, icon: true });
    work.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${HEAD_VIEW.join(" ")}" width="444" height="444">${h.head}</svg>`;
    finish(work);
    out["head-icon"] = work.innerHTML;
    window.EXPORTS = out;
    root.textContent = Object.keys(out).join(", ");
  }

  finish(document);
  document.body.dataset.ready = "1";
})();
