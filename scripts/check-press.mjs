/**
 * The press gate (DESIGN.md, section 1). It puts a finger on everything a person
 * can press on a page and looks at what happens, then looks for anything that
 * pretends.
 *
 *   node scripts/check-press.mjs /games "/you :: click text=Plan"      these
 *   node scripts/check-press.mjs                                       every page there is (scripts/pages.mjs)
 *   node scripts/check-press.mjs /games /you --size 1280x800           as they are on a computer
 *
 * It fails:
 *   SILENT   pressable, and nothing about it changes under a finger
 *   GOES     pressable, looks like a key, and does not go down by its own lip
 *   LIES     has a lip and cannot be pressed
 *   NESTED   a lip inside a lip
 *   LIFTED   a soft shadow, a blur or a gradient on anything
 *   ORANGE   more than one orange key up at once
 *   RUST     an orange word on any other key: there is one orange, and it is a fill
 *   BOXED    a key or a card with the grey line of a field round it: what is not orange is paper
 *   DEAD     it cannot be opened, and does not say so when it is pressed (`data-no`, components/press/engine.ts)
 *   MUTE     it says no, and nothing in it says when or why (`data-why`)
 *   ASLEEP   the page never came up, so nothing on it was pressed: not a pass
 * A page may hold one of these on purpose: `data-press-ok="why"` on the element.
 */
import * as F from "./look-fixtures.mjs";
import { PAGES } from "./pages.mjs";
import { LAUNCH, open, phone, playwright, sleep, wake } from "./phone.mjs";

const args = process.argv.slice(2), sized = args.indexOf("--size");
const [w, h] = sized < 0 ? [] : args.splice(sized, 2)[1].split("x").map(Number);
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
const who = (path) => PAGES.find(([p]) => p === path)?.[1] ?? {};
const scenes = (args.length ? args : PAGES.map(([p]) => p)).map((a) => { const [path, ...rest] = a.split("::"); return { path: path.trim(), who: who(path.trim()), steps: rest.join("::").split(";").map((s) => s.trim()).filter(Boolean) }; });
let bad = 0, seen = 0;

async function check({ path, steps, who: { one, games, say, ...theirs } }) {
  const { context, page, said } = await phone(browser, { scale: 1, ...(w ? { w, h, desk: w >= 900 } : null), ...theirs });
  const out = [];
  try {
    /* the page that is meant not to exist says what `wake` takes for one a server has not made yet */
    const awake = path === "/no-such-page" ? await open(page, path, said).then(() => sleep(1500)) : await wake(page, path, said);
    if (awake === false) out.push("ASLEEP  the page never woke");
    await sleep(700);
    for (const s of steps) { const [, verb, rest] = s.match(/^(\w+)\s*([\s\S]*)$/); if (verb === "click") await page.locator(rest).first().click({ timeout: 5000 }); else if (verb === "wait") await sleep(Number(rest)); await sleep(500); }
    /* what pretends */
    out.push(...await page.evaluate(() => {
      const say = [];
      const ok = (el) => !!el.closest("[data-press-ok]");
      const name = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}.${String(el.className?.baseVal ?? el.className).trim().split(/\s+/).slice(0, 3).join(".")} "${(el.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 34)}"`;
      const pressable = (el) => el.matches("a[href],button,summary,label[data-press],[role='button'],[role='tab'],[role='radio'],[role='checkbox'],[role='switch'],[data-press]");
      const lip = (cs) => { const m = cs.boxShadow.match(/(?:rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/); return m && Number(m[1]) === 0 && Number(m[2]) >= 2 && Number(m[3]) === 0 && !/inset/.test(cs.boxShadow) ? Number(m[2]) : 0; };
      const shown = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02; };
      let orange = 0;
      const probe = document.body.appendChild(document.createElement("i"));
      probe.style.color = "var(--edge)";
      const edge = getComputedStyle(probe).color;
      probe.remove();
      for (const el of document.querySelectorAll("body *")) {
        if (!shown(el) || ok(el)) continue;
        const cs = getComputedStyle(el);
        const L = lip(cs);
        /* a cover's lip is its card's own, in another shade, and goes down with it (components/press/PictureKey.tsx) */
        const own = el.matches(".pk-cover");
        if (L && !own && !pressable(el) && !el.closest("[role='switch']")) say.push(`LIES    ${name(el)}`);
        if (L && !own && el.parentElement?.closest(".key,.choice,.rec,.rc-disc")) say.push(`NESTED  ${name(el)}`);
        if (el.matches(".key,.choice,.segmented-option") && !el.closest(".royal,[data-room]") && parseFloat(cs.borderTopWidth) > 0 && cs.borderTopColor === edge) say.push(`BOXED   ${name(el)}`);
        /* one that was just pressed is down for good, and one that is only a place for what is coming is nobody's to press */
        if (el.matches("[aria-disabled='true']:is(a,button,label,.choice,.key,.go-row,[role='button'],[role='radio'],[role='checkbox'],[role='switch']):not([data-no],[data-held],[aria-busy='true'])") && !el.closest("[data-no],[inert],[aria-hidden='true']") && !el.querySelector(".skeleton,.tile-disc")) say.push(`DEAD    ${name(el)}`);
        if (el.matches("[data-no]:not([data-why])") && !el.querySelector("[data-why]")) say.push(`MUTE    ${name(el)}`);
        for (const pseudo of [null, "::before", "::after"]) {
          const c = pseudo ? getComputedStyle(el, pseudo) : cs;
          if (pseudo && c.content === "none") continue;
          if (/(?:rgba?\([^)]*\)|color\([^)]*\)|oklab\([^)]*\)) -?[\d.]+px -?[\d.]+px [1-9][\d.]*px/.test(c.boxShadow)) say.push(`LIFTED  a soft shadow on ${name(el)}${pseudo ?? ""}`);
          if (/blur\((?!0px)/.test(c.filter + (c.backdropFilter ?? ""))) say.push(`LIFTED  a blur on ${name(el)}${pseudo ?? ""}`);
          if (/gradient\(/.test(c.backgroundImage)) say.push(`LIFTED  a gradient on ${name(el)}${pseudo ?? ""}`);
        }
        if (el.matches(".key") && el.dataset.tone === "go" && el.getAttribute("aria-disabled") !== "true" && !el.closest("[inert]")) orange++;
        if (el.matches(".key:not([data-tone='go'],[data-danger]),.choice,.segmented-option,.text-link") && !el.closest(".royal")) { const [r, g, b] = (cs.color.match(/[\d.]+/g) ?? []).map(Number); if (r > 150 && g > 40 && g < r * 0.72 && b < g * 0.75) say.push(`RUST    ${name(el)} ${cs.color}`); }
      }
      if (orange > 1) say.push(`ORANGE  ${orange} orange keys up at once`);
      return [...new Set(say)];
    }));
    /* what is pressed */
    const n = await page.evaluate(() => {
      const all = [...document.querySelectorAll("a[href],button,summary,[role='button'],[role='tab'],[role='radio'],[role='checkbox'],[role='switch'],[data-press]")].filter((el) => {
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        return r.width > 4 && r.height > 4 && cs.visibility !== "hidden" && !el.disabled && el.getAttribute("aria-disabled") !== "true" && el.getAttribute("aria-busy") !== "true" && !el.closest("[inert],[aria-hidden='true']");
      });
      window.__all = all; return all.length;
    });
    /* and what says no: it is off its place in the first two frames, its words turn, and nothing it does or opens happens */
    out.push(...await page.evaluate(async () => {
      const say = [], here = location.href;
      for (const el of [...document.querySelectorAll("[data-no]")].filter((e) => e.getBoundingClientRect().width && !e.closest("[inert]")).slice(0, 12)) {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = document.elementFromPoint(x, y);
        if (!hit || !el.contains(hit)) continue;
        const opt = { bubbles: true, cancelable: true, composed: true, isPrimary: true, pointerId: 7, pointerType: "mouse", button: 0, buttons: 1, clientX: x, clientY: y, detail: 1 };
        const name = `"${(el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 34)}"`;
        hit.dispatchEvent(new PointerEvent("pointerdown", opt));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        if (Math.abs(el.getBoundingClientRect().left - b.left) < 0.5) say.push(`DEAD    it says no and does not move: ${name}`);
        document.dispatchEvent(new PointerEvent("pointerup", { ...opt, buttons: 0 }));
        hit.dispatchEvent(new MouseEvent("click", opt));
        const why = el.matches("[data-why]") ? el : el.querySelector("[data-why]"), ink = Object.assign(document.body.appendChild(document.createElement("i")), { style: "" });
        el.append(ink); ink.style.color = "var(--ink)";
        if (why && getComputedStyle(why).color !== getComputedStyle(ink).color) say.push(`MUTE    its words do not turn: ${name}`);
        ink.remove();
        if (location.href !== here) say.push(`DEAD    it says no and goes somewhere: ${name}`);
        await new Promise((r) => setTimeout(r, 200));
      }
      return say;
    }));
    let here = 0;
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(async (i) => {
        const el = window.__all[i];
        if (!el.isConnected) return null;
        el.scrollIntoView({ block: "center", behavior: "instant" });
        const b = el.getBoundingClientRect(); const x = b.left + b.width / 2; const y = b.top + b.height / 2;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !(el.contains(hit) || hit.closest("a[href],button,[role]") === el)) return null; /* something is over it: another screen's business */
        const look = (e) => [e, ...e.querySelectorAll("*")].slice(0, 40).map((q) => { const c = getComputedStyle(q); const a = getComputedStyle(q, "::after"); return [c.transform, c.opacity, c.backgroundColor, c.boxShadow, c.color, c.filter, c.borderColor, a.top, a.transform, a.boxShadow].join("|"); }).join("~");
        const cs = getComputedStyle(el); const m = cs.boxShadow.match(/\) (-?[\d.]+)px (-?[\d.]+)px 0px/); const lip = m && !/inset/.test(cs.boxShadow) ? Number(m[2]) : 0;
        const before = look(el); const y0 = b.top;
        const opt = { bubbles: true, cancelable: true, composed: true, isPrimary: true, pointerId: 7, pointerType: "mouse", button: 0, buttons: 1, clientX: x, clientY: y };
        hit.dispatchEvent(new PointerEvent("pointerdown", opt));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))));
        const during = look(el); const went = el.getBoundingClientRect().top - y0;
        document.dispatchEvent(new PointerEvent("pointercancel", { ...opt, buttons: 0 }));
        await new Promise((r) => setTimeout(r, 90));
        const name = `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).trim().split(/\s+/).slice(0, 3).join(".")} "${(el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 34)}"`;
        if (el.closest("[data-press-ok]")) return { name };
        return { name, silent: before === during, short: lip >= 2 && Math.abs(went - lip) > 0.6 ? `${went.toFixed(1)} of ${lip}` : null };
      }, i).catch(() => null);
      if (!r) continue;
      seen++; here++;
      if (r.silent) out.push(`SILENT  ${r.name}`);
      if (r.short) out.push(`GOES    ${r.short}px: ${r.name}`);
    }
    if (!here) out.push("ASLEEP  nothing on it could be pressed");
  } catch (e) { out.push(`FAILED  ${e.message.split("\n")[0]}`); }
  const lines = [...new Set(out)];
  bad += lines.length;
  console.log(`${lines.length ? "✗" : "✓"} ${path}${steps.length ? ` :: ${steps.join("; ")}` : ""}${lines.length ? `\n   ${lines.slice(0, 24).join("\n   ")}${lines.length > 24 ? `\n   and ${lines.length - 24} more` : ""}` : ""}`);
  await context.close();
}
/* Three at a time; but the fixtures are one for the whole script, so a page that needs somebody else at its door is opened by itself. */
const alone = scenes.filter(({ who: { one, games, say } }) => one || games || say), rest = scenes.filter((s) => !alone.includes(s));
await Promise.all(Array.from({ length: 3 }, async () => { for (let s; (s = rest.shift()); ) await check(s); }));
for (const s of alone) {
  F.repsMode.rows = s.who.one ? F.lifeRows(1) : null; F.gamesMode.on = !!s.who.games; F.session.user.is_anonymous = !!s.who.one;
  Object.assign(F.sayMode, { on: !!s.who.say, dry: false, empty: false }); F.savedWordsMode.rows = (s.who.say ? F.SAY_SAVED : []).map((r) => ({ ...r }));
  await check(s);
}
console.log(`\n${seen} things pressed on ${scenes.length} pages, ${bad} to fix`);
await browser.close();
process.exitCode = bad ? 1 : 0;
