/* node colours.js pose...: palette share above / below the chin, and silhouette widths by row (rendered, light card, 2x) */
const { chromium } = require("/opt/node-tools/node_modules/playwright");
const path = require("path"); const { execSync } = require("child_process");
const FIN = process.env.FIN || __dirname;
const PAL = { coat0:"#EC7F4E", coat1:"#D35E38", coat2:"#B4432A", cream0:"#FFF7EC", cream1:"#F5E8D7", cream2:"#E2CDB4", rust0:"#8A3424", rust1:"#6E2517", rust2:"#521A10", ink:"#201E1D", mouth:"#4A1712", tongue:"#E8806E", hiB:"#9C3F2B" };
const hex = (h) => [1,3,5].map((i) => parseInt(h.slice(i,i+2),16));
const pal = Object.entries(PAL).map(([k,v]) => [k, hex(v)]);
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  for (const pose of process.argv.slice(2)) {
    await pg.goto("file://" + path.join(FIN, "demos.html") + `?view=one&pose=${pose}&h=800&g=w`);
    await pg.waitForSelector("body[data-ready='1']");
    const m = await pg.evaluate(() => {
      const svg = document.querySelector("#view svg");
      const fig = [...svg.querySelectorAll('[data-name="demos"]')].find((e) => !e.closest("mask,clipPath,defs"));
      const head = fig.querySelector('[data-name="head"]');
      const r = (el) => el.getBoundingClientRect();
      const mask = r(head.querySelector('[data-name="face_mask"]')), muz = r(head.querySelector('[data-name="muzzle"]'));
      return { chin: Math.max(mask.bottom, muz.bottom), headL: mask.left, headR: mask.right, headTop: mask.top, svg: (({x,y,width,height}) => ({x,y,width,height}))(r(svg)) };
    });
    const file = path.join(__dirname, `col-${process.env.TAG||"x"}-${pose}.png`);
    await pg.screenshot({ path: file, clip: m.svg });
    const W = Math.round(m.svg.width*2), Hh = Math.round(m.svg.height*2);
    const raw = execSync(`convert ${file} -depth 8 rgb:-`, { maxBuffer: 1<<28 });
    const chinY = Math.round((m.chin - m.svg.y)*2);
    const cnt = { above:{}, below:{} }; let tot = { above:0, below:0 };
    /* rows: silhouette width (non-white) */
    const rowW = [];
    for (let y = 0; y < Hh; y++) {
      let a=-1,z=-1;
      for (let x = 0; x < W; x++) {
        const i = (y*W+x)*3, c = [raw[i],raw[i+1],raw[i+2]];
        if (c[0]>245 && c[1]>245 && c[2]>245) continue;
        if (Math.abs(c[0]-c[1])<12 && Math.abs(c[1]-c[2])<12 && c[0]>180) continue; /* grey ground shadow */
        let best=null,bd=1e9; for (const [k,p] of pal){ const d=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2; if(d<bd){bd=d;best=k;} }
        if (bd > 900) continue; /* antialias */
        const zone = y < chinY ? "above" : "below";
        cnt[zone][best]=(cnt[zone][best]||0)+1; tot[zone]++;
        if (a<0) a=x; z=x;
      }
      rowW.push(a<0?0:z-a);
    }
    /* bands under the chin, inside the head's x span (keeps the tail out): 0-120 px and 0-300 px */
    const hl = Math.round((m.headL - m.svg.x)*2), hr = Math.round((m.headR - m.svg.x)*2);
    const band = (d0, d1) => { const o = {}; let t = 0;
      for (let y = chinY + d0; y < Math.min(Hh, chinY + d1); y++) for (let x = Math.max(0,hl); x < Math.min(W,hr); x++) {
        const i = (y*W+x)*3, c = [raw[i],raw[i+1],raw[i+2]];
        if (c[0]>245 && c[1]>245 && c[2]>245) continue;
        let best=null,bd=1e9; for (const [k,p] of pal){ const d=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2; if(d<bd){bd=d;best=k;} }
        if (bd > 900) continue; o[best]=(o[best]||0)+1; t++; }
      return [o, t]; };
    const fam = (o,t) => { const f={coat:0,cream:0,rust:0,other:0}; for (const [k,v] of Object.entries(o)) { const g=k.startsWith("coat")?"coat":k.startsWith("cream")?"cream":(k.startsWith("rust")||k==="hiB")?"rust":"other"; f[g]+=v; } return Object.fromEntries(Object.entries(f).map(([k,v])=>[k,(100*v/t).toFixed(0)+"%"])); };
    /* mean luminance per zone */
    const lum = (o,t) => { let s=0; for (const [k,v] of Object.entries(o)) { const [R,G,B]=hex(PAL[k]); s+=v*(0.2126*R+0.7152*G+0.0722*B); } return (s/t).toFixed(0); };
    console.log(pose, "chin y(px)", chinY, "of", Hh, " head", fam(cnt.above,tot.above), "L", lum(cnt.above,tot.above), " body", fam(cnt.below,tot.below), "L", lum(cnt.below,tot.below));
    for (const [d0, d1] of [[0, 120], [0, 300]]) { const [o, t] = band(d0, d1); console.log(`  band ${d0}-${d1}px under chin`, fam(o, t), "L", lum(o, t)); }
    console.log("  head px width", Math.round((m.headR-m.headL)*2), " body silhouette widths below chin (+10,+40,+100,+200 px):", [10,40,100,200].map((d)=>rowW[chinY+d]).join(" "));
  }
  await b.close();
})();
