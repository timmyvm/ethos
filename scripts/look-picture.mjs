/**
 * The one picture of a person (#488, lib/picture.ts), in every state it can be in and
 * everywhere it is worn: the coin on You and the sheet it opens, the six in Settings'
 * Profile, and the Shop's row for the one they bought. Side by side, both themes.
 *
 *   npx next dev -p 3123      (as scripts/peek.mjs says)
 *   node scripts/look-picture.mjs                        all of it, 393x852
 *   node scripts/look-picture.mjs photo both --size 320x568,430x932 --theme dark --dir /tmp/x
 *
 *   photo    a photo of theirs, chosen
 *   pose     the speaking pose, which they own in all of these, and no photo
 *   neither  nothing chosen and no photo: their initial
 *   hello    his hello, which everybody has
 *   both     the speaking pose chosen, with a photo kept behind it
 *
 * It leaves with 1 where the picture on You is not the one picked on its own sheet, in
 * Profile and in the Shop, where something is wider than the phone, or a page threw.
 * What goes wrong with a photo, and what the Shop does, is scripts/look-you.mjs.
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import * as F from "./look-fixtures.mjs";
import { LAUNCH, phone, playwright, sheet, sleep, wake } from "./phone.mjs";

const argv = process.argv.slice(2);
const flag = (name, d) => { const i = argv.indexOf(`--${name}`); return i < 0 ? d : argv.splice(i, 2)[1]; };
const DIR = String(flag("dir", process.env.LOOK_OUT ?? "/tmp/look-picture")).replace(/\/?$/, "/");
const SIZES = String(flag("size", "393x852")).split(",").map((s) => s.split("x").map(Number));
const THEMES = String(flag("theme", "light,dark")).split(",");
mkdirSync(DIR, { recursive: true });

/** choice is what the account has stored; row, the choice that has to be picked; kind, what the coin has to draw. */
const SCENES = {
  photo: { choice: "photo", photo: true, row: "photo", kind: "photo" },
  pose: { choice: "pose_speaking", photo: false, row: "pose_speaking", kind: "pose" },
  neither: { choice: null, photo: false, row: "initial", kind: "initial" },
  hello: { choice: "hello", photo: false, row: "hello", kind: "pose" },
  both: { choice: "pose_speaking", photo: true, row: "pose_speaking", kind: "pose" },
};
const names = argv.length ? argv : Object.keys(SCENES);
for (const n of names) if (!SCENES[n]) { console.log(`no scene ${n}: ${Object.keys(SCENES).join(" ")}`); process.exit(1); }

/* A photo somebody might pick: a dusk over hills, drawn here so it needs no file and can never be mistaken for him. */
const PHOTO = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b4a7a"/><stop offset="0.55" stop-color="#e98a5d"/><stop offset="1" stop-color="#f6c58a"/></linearGradient></defs>
  <rect width="256" height="256" fill="url(#s)"/><circle cx="170" cy="150" r="34" fill="#ffe2a8"/>
  <path d="M0 190 Q60 150 120 180 T256 170 V256 H0Z" fill="#3a2f45"/><path d="M0 220 Q80 190 160 215 T256 205 V256 H0Z" fill="#231c2e"/>
</svg>`)).jpeg({ quality: 88 }).toBuffer();
const LINK = "http://supabase.local/storage/v1/object/sign/avatars/u1/1.jpg?token=look";

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const shots = [];
let bad = 0;
const ok = (what, good, detail = "") => { if (!good) bad++; console.log(`${good ? "PASS" : "FAIL"}  ${what}${detail && !good ? `  (${detail})` : ""}`); };

async function run(name, w, h, theme) {
  const s = SCENES[name], at = `${name} ${w}x${h} ${theme}`;
  F.profile.equipped_pose = s.choice;
  const { context, page, said } = await phone(browser, { w, h, theme, set: { "ethos.prefs": JSON.stringify({ theme, reducedMotion: false, pose: s.choice, skipIntros: true, haptics: false }) } });
  await context.route("http://supabase.local/storage/v1/**", (r) => r.fulfill({ status: 200, headers: { ...F.cors, "Content-Type": "image/jpeg" }, body: PHOTO }));
  await context.route("**/api/avatar", (r) => r.fulfill(s.photo ? F.json({ url: LINK }) : F.json({ none: true }, 404)));
  const shot = async (what) => {
    const file = `${DIR}${name}-${what}-${w}x${h}-${theme}.png`;
    await page.screenshot({ path: file });
    shots.push({ file, name: `${name}, ${what} ${w} ${theme}` });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (wide > 0) ok(`${at}: ${what} is no wider than the phone`, false, `${wide} over`);
  };
  const picked = () => page.locator("[data-picture-row][aria-checked=true]").evaluateAll((all) => all.map((el) => el.dataset.pictureRow).join());
  try {
    await wake(page, "/you", said, "[data-look=avatar] [data-picture]:not([data-picture=unknown])");
    await sleep(900);
    const kind = await page.locator("[data-look=avatar] [data-picture]").getAttribute("data-picture");
    const seen = s.kind !== "photo" || (await page.locator("[data-look=avatar] img").evaluate((i) => i.naturalWidth > 0 && getComputedStyle(i).opacity === "1"));
    await shot("you");
    await page.locator("[data-look=avatar]").click();
    await page.waitForSelector("[data-look=picture-sheet]", { timeout: 9000 });
    await sleep(900);
    const onSheet = await picked();
    await shot("sheet");
    await wake(page, "/settings/profile", said, "[data-look=picture-section] [data-picture-row][aria-checked=true]");
    await page.locator("[data-look=picture-section]").evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70));
    await sleep(900);
    const inProfile = await picked();
    await shot("profile");
    await wake(page, "/shop", said, "[data-item=pose_speaking][data-state]:not([data-state=unread])");
    await page.locator("[data-item=pose_speaking]").evaluate((el) => el.scrollIntoView({ block: "center" }));
    await sleep(900);
    const inShop = await page.locator("[data-item=pose_speaking]").getAttribute("data-state");
    await shot("shop");
    ok(`${at}: the coin on You draws it, and it is the one picked on its sheet, in Profile and in the Shop`,
      kind === s.kind && seen && onSheet === s.row && inProfile === s.row && inShop === (s.row === "pose_speaking" ? "worn" : "wear"),
      JSON.stringify({ kind, seen, onSheet, inProfile, inShop }));
  } catch (e) { ok(`${at}: every page came`, false, e.message.split("\n")[0]); await shot("stuck").catch(() => {}); }
  for (const x of new Set(said)) if (/^THREW/.test(x)) ok(`${at}: nothing threw`, false, x);
  await context.close();
}
for (const [w, h] of SIZES) for (const theme of THEMES) for (const name of names) await run(name, w, h, theme);
F.profile.equipped_pose = F.POSE_PREF;

await sheet(browser, shots, `${DIR}picture.png`, 8);
await browser.close();
console.log(`${DIR}picture.png  (${shots.length} pictures)\n${bad ? `${bad} to fix` : "every check passed"}`);
process.exit(bad ? 1 : 0);
