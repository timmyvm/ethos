/**
 * Every state of You and the Shop, side by side (docs/duo/audit/CHECKLIST.md, rows 253 to 280).
 *
 *   node scripts/look-you.mjs                              all of them, both themes, 393x852
 *   node scripts/look-you.mjs shop you-guest --size 320x568 --theme dark --dir /tmp/x
 *   node scripts/look-you.mjs --list                       their names
 *
 * A name is the start of a state's name below ("shop" is all of the Shop's). For one
 * screen use scripts/peek.mjs; this reaches what it can't: somebody with no account, a
 * plan of every kind, a badge won since last time, coins being spent, a photo that
 * will not save.
 *
 * It exits 1 when a state could not be reached or a page threw.
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const argv = process.argv.slice(2);
const flag = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i < 0 ? fallback : argv.splice(i, 2)[1]; };
const DIR = flag("dir", process.env.PEEK_DIR ?? "/tmp/peek").replace(/\/?$/, "/");
/* not "you": that is a state of its own, and the sheet of them all was written over its picture */
const OUT = flag("out", "sheet");
const COLS = Number(flag("cols", 0));
const SIZES = flag("size", "393x852").split(",").map((s) => s.split("x").map(Number));
const THEMES = flag("theme", "light,dark").split(",");
const { BASE, LAUNCH, answering, open, phone, playwright, sheet, sleep } = await import("./phone.mjs");
const F = await import("./look-fixtures.mjs");
mkdirSync(DIR, { recursive: true });

/* ------------------------------------------------------------ what is so */
const json = (body, status = 200) => ({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
/** a table answering with these rows, whatever is asked of it */
const table = (name, rows) => (c) => c.route(`**/rest/v1/${name}**`, (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill(json(rows))));
const broken = (glob) => (c) => c.route(glob, (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill(json({ message: "look" }, 500))));
const refused = (glob, status) => (c) => c.route(glob, (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill(json({ error: "look" }, status))));
const never = (glob) => (c) => c.route(glob, () => {});
const all = (...fs) => async (c) => { for (const f of fs) await f(c); };
/** the name on the account, and what a new one is answered with */
const named = (display_name, saves = 200) => (c) => c.route("**/rest/v1/profiles**", (r) => {
  const q = r.request();
  if (q.method() === "OPTIONS") return r.fallback();
  if (q.method() !== "GET") return r.fulfill(json(saves === 200 ? [] : { message: "look" }, saves));
  const row = { ...F.profile, display_name };
  return r.fulfill(json(/pgrst\.object/.test(q.headers().accept ?? "") ? row : [row]));
});

const day = (n) => new Date(Date.now() - n * 86_400_000).toISOString();
const xp = (total) => table("xp_events", [{ amount: total, created_at: day(3) }]);
const earned = (n) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, kind: "earned", amount: 1, reason: "streak_day", earned_on: day(i + 1).slice(0, 10), created_at: day(i + 1) }));
const spent = (reason, amount, i = 0) => ({ id: `s${reason}${i}`, kind: "spent", amount, reason: `shop:${reason}`, earned_on: null, created_at: day(2) });
const coins = (n, ...bought) => table("coin_ledger", [...earned(n + bought.reduce((a, [, p]) => a + p, 0)), ...bought.map(([r, p], i) => spent(r, p, i))]);
/** what the server says to whoever asks for a thing to wear for no coins: that it has a price, or that it does not know it (supabase/migrations/0045) */
const SOLD = [{ ok: false, balance: 0, detail: "wrong price" }], UNSOLD = [{ ok: false, balance: 0, detail: "unknown item" }];
const prices = (answer) => (c) => c.route("**/rest/v1/rpc/spend_coins", (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill(json(answer))));
/** whose it is, as components/demos/wear/worn.ts `markOf` marks it */
const markOf = (id) => { let h = 0x811c9dc5; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return (h >>> 0).toString(36); };
/** what he has on already, on this phone */
const wears = (has, put = {}) => ({ "ethos.prefs": JSON.stringify({ worn: { of: markOf(F.session.user.id), has: has.map((x) => `wear_${x}`), put } }) });
/** the shop's own till: it answers this, a breath later, and what was bought is in the ledger from then on */
const till = (answer, ms, have = 9) => async (c) => {
  const rows = [...earned(have + 8), spent("pose_speaking", 8)];
  await c.route("**/rest/v1/coin_ledger**", (r) => (r.request().method() === "OPTIONS" ? r.fallback() : r.fulfill(json(rows))));
  await c.route("**/rest/v1/rpc/spend_coins", async (r) => {
    if (r.request().method() === "OPTIONS") return r.fallback();
    const { p_reason, p_amount } = r.request().postDataJSON();
    if (p_amount === 0) return r.fulfill(json(SOLD));
    await sleep(ms);
    if (answer.ok) rows.push({ ...spent(p_reason.slice(5), p_amount, 1), created_at: new Date().toISOString() });
    await r.fulfill(json([answer])).catch(() => {});
  });
};
/** as many recordings as this, a day apart, getting better all the way */
const ums = (n) => ({ filler_count: n, fillers: Array.from({ length: n }, (_, k) => ({ t: 2 + k * 3, word: ["um", "uh", "um", "like"][k % 4] })) });
const long = (n) => Array.from({ length: n }, (_, i) => {
  const was = F.reps[i % F.reps.length], of = Math.max(0, 14 - Math.round((i / n) * 13));
  /* and scored as that many are, so that the word beside the number is the one they would get */
  return { ...was, id: `long-${i}`, client_id: `long-${i}`, lesson_id: null, created_at: F.dayIso(n - i), ...ums(of), ethos_index: 480 + Math.round((i / n) * 340), wpm: 184 - Math.round((i / n) * 34), dimensions: { ...was.dimensions, tier1: { ...was.dimensions?.tier1, fillers: Math.max(20, 100 - of * 8), pace: Math.min(96, 40 + Math.round((i / n) * 56)) } } };
});

/** somebody with recordings and no account, who has said Later once */
const guest = (extra = {}, asked = {}) => {
  const user = { ...F.session.user, email: "", is_anonymous: true, ...asked };
  const token = JSON.stringify({ ...F.session, user });
  return { "sb-supabase-auth-token": token, "sb-supabase.local-auth-token": token, "ethos.first.scored": day(1), "ethos.first.later": day(1), "ethos.onboarding": JSON.stringify({ answers: { ageBand: "18_24", goal: "sharper", pains: ["fillers"], level: "some", ...extra }, step: 14, done: true, start: "easy", synced: true, walk: 4 }) };
};
/** the letter this phone asked for, so long ago (lib/email-asked.ts) */
const letter = (email, ago) => ({ "ethos.email-asked": JSON.stringify({ user: F.session.user.id, email, at: Date.now() - ago }) });
/** and nobody has opened it: asked who they are, the auth server still says a guest. Somebody who has is taken on to pick a password (components/EmailWatch.tsx), and is not on You any more. */
const unopened = (new_email) => (c) => c.route("**/auth/v1/user**", (r) => (r.request().method() === "GET" ? r.fulfill(json({ ...F.session.user, email: "", is_anonymous: true, new_email })) : r.fallback()));
const apple = (over = {}) => table("apple_subscriptions", [{ original_transaction_id: "a1", product_id: "com.speakethos.app.premium.monthly", status: 1, expires_at: new Date(Date.now() + 12 * 86_400_000).toISOString(), auto_renew: true, environment: "Production", in_trial: false, trial_started_at: null, updated_at: day(1), ...over }]);

/* -------------------------------------------------------- what is done there */
const see = (selector) => (page) => page.locator(selector).first().waitFor();
const ready = see("[data-skill=fillers]");
/** a key hears nothing for its first third of a second (components/press/still.ts), so a press waits that out */
const press = (selector, ms = 700) => async (page) => { await page.locator(selector).first().waitFor(); await sleep(420); await page.locator(selector).first().click(); await sleep(ms); };
const foot = async (page) => { await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(300); };
const does = (...steps) => async (page, context) => { for (const s of steps) await s(page, context); };
const type = (selector, words) => (page) => page.locator(selector).first().fill(words);
/** hold a finger on it */
const hold = (selector) => async (page) => { const b = await page.locator(selector).first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await sleep(160); };
/** the long read of what came before the newest ninety, answered another way (lib/client-data.ts `fetchRepsBefore`) */
const older = (answer) => (c) => c.route("**/rest/v1/reps**", (r) => (/^lt\./.test(new URL(r.request().url()).searchParams.get("created_at") ?? "") ? answer(r) : r.fallback()));
/** what this phone has counted: one thing earned on a recording that has been deleted since (lib/kept-count.ts) */
const wonOnOneThatIsGone = JSON.stringify({ v: 1, uid: F.session.user.id, to: day(400), of: 0, longest: null, slips: null, rate: null, between: 0, held: 0, zone: 0, won: { zone: { rep: "gone", at: day(31), n: 151 } }, ways: {} });
/** the same person, whose last recording was a bad one */
const worst = () => F.reps.map((r, i, all) => (i < all.length - 1 ? r : { ...r, filler_count: 16, dimensions: { ...r.dimensions, tier1: { ...r.dimensions?.tier1, fillers: 12, repairs: 4 } } }));
/** a tap first, on another page, so a sound may play; then over to You along the tabs */
const fromLog = async (page) => { await page.touchscreen.tap(200, 90); await sleep(1200); await page.locator("nav a[href='/you']").first().click(); await page.locator("[data-look=you-since]").waitFor(); };
const offline = async (_, context) => { await context.setOffline(true); await sleep(300); };
/** the mirror has somebody in it */
const shop = see("[data-look=mirror]");
/* somebody's own: a dusk over hills, drawn here so that it needs no file and can never be mistaken for him */
const PHOTO = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 256 256">
  <defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b4a7a"/><stop offset="0.55" stop-color="#e98a5d"/><stop offset="1" stop-color="#f6c58a"/></linearGradient></defs>
  <rect width="256" height="256" fill="url(#s)"/><circle cx="170" cy="150" r="34" fill="#ffe2a8"/>
  <path d="M0 190 Q60 150 120 180 T256 170 V256 H0Z" fill="#3a2f45"/><path d="M0 220 Q80 190 160 215 T256 205 V256 H0Z" fill="#231c2e"/>
</svg>`)).png().toBuffer();
/** an account that keeps one already, and wears it */
const LINK = "http://supabase.local/storage/v1/object/sign/avatars/u1/1.png?token=look";
const kept = async (c) => {
  await c.route("http://supabase.local/storage/v1/**", (r) => r.fulfill({ status: 200, headers: { ...F.cors, "Content-Type": "image/png" }, body: PHOTO }));
  await c.route("**/api/avatar", (r) => r.fulfill(json({ url: LINK })));
  await c.route("**/rest/v1/profiles**", (r) => { const row = { ...F.profile, equipped_pose: "photo" }; return r.request().method() === "GET" ? r.fulfill(json(/pgrst\.object/.test(r.request().headers().accept ?? "") ? row : [row])) : r.fallback(); });
};
const pickPhoto = (page) => page.setInputFiles("input[type=file]", { name: "me.png", mimeType: "image/png", buffer: PHOTO });

/** name, path, then what makes it so (rows, plan, set, context, say) and what to do there (then) */
const STATES = [
  ["you", "/you", { then: ready }],
  ["you-end", "/you", { then: does(ready, foot) }],
  ["you-tail-pressed", "/you", { then: does(ready, hold("[data-look=you-tail]")), settle: 0 }],
  ["you-tail", "/you", { then: does(ready, press("[data-look=you-tail]")) }],
  ["you-pressed", "/you", { then: does(ready, hold("[data-skill=pace]")), settle: 0 }],
  ["you-picture-pressed", "/you", { then: does(ready, hold("[data-look=avatar]")), settle: 0 }],
  ["you-premium", "/you", { plan: "code", then: ready }],
  ["you-premium-end", "/you", { plan: "code", then: does(ready, foot) }],
  ["you-gold", "/you", { rows: long(311), context: all(xp(14210), coins(128)), then: ready }],
  ["you-gold-end", "/you", { rows: long(311), context: all(xp(14210), coins(128)), then: does(ready, foot) }],
  ["you-one", "/you", { rows: F.reps.slice(0, 1), context: all(xp(10), coins(1), table("lexicon", [])), then: ready }],
  ["you-one-end", "/you", { rows: F.reps.slice(0, 1), context: all(xp(10), coins(1), table("lexicon", [])), then: does(ready, foot) }],
  ["you-two", "/you", { rows: F.reps.slice(0, 2), context: all(xp(20), coins(2)), then: ready }],
  /* a hundred days and then four with nothing, on the page and in the sheet his tail opens; and one recording some days ago, with no account to make the next */
  ["you-ended", "/you", { rows: F.lifeRows(100, "4"), then: ready }],
  ["you-ended-tail", "/you", { rows: F.lifeRows(100, "4"), then: does(ready, press("[data-look=you-tail]")) }],
  ["you-guest-ended", "/you", { set: guest(), rows: F.lifeRows(1, "4"), context: named(null), then: does(ready, see("text=The next one needs an account")) }],
  /* as many coins as have a comma in them */
  ["you-coins", "/you", { context: table("coin_ledger", [{ ...earned(1)[0], amount: 9999 }]), then: ready }],
  ["you-ninety", "/you", { rows: long(90), context: xp(5200), then: ready }],
  ["you-older-coming", "/you", { rows: long(96), context: older(() => {}), then: does(ready, foot) }],
  ["you-older-failed", "/you", { rows: long(96), context: older((r) => r.fulfill(json({ message: "look" }, 500))), then: does(ready, see("text=Some of this didn")) }],
  /* opened again with that long read never answered: what the phone counted the first time is enough */
  ["you-older-kept", "/you", { rows: long(96), then: async (page, context) => { await see("[data-look=you-earned]")(page); await older(() => {})(context); await page.reload(); await see("[data-look=you-earned]")(page); await foot(page); } }],
  ["you-none", "/you", { rows: [], context: all(xp(0), coins(0), table("lexicon", [])), then: see("[data-look=you-none]") }],
  ["you-none-end", "/you", { rows: [], context: all(xp(0), coins(0), table("lexicon", [])), then: does(see("[data-look=you-none]"), foot) }],
  ["you-guest", "/you", { set: guest(), rows: F.reps.slice(0, 1), context: named(null), then: does(ready, see("text=The next one needs an account")) }],
  ["you-guest-signed", "/you", { set: guest({ name: "Timothy" }), rows: F.reps.slice(0, 3), context: named(null), then: does(ready, see("text=The next one needs an account")) }],
  ["you-guest-asked", "/you", { set: { ...guest({}, { new_email: "sam@example.com" }), ...letter("sam@example.com", 9 * 60_000) }, rows: F.reps.slice(0, 3), context: all(named(null), unopened("sam@example.com")), then: does(ready, see("text=Open the link")) }],
  ["you-guest-just-asked", "/you", { set: { ...guest({ name: "Bartholomew" }, { new_email: "b.featherstone@protonmail.com" }), ...letter("b.featherstone@protonmail.com", 15_000) }, rows: F.reps.slice(0, 1), context: all(named(null), unopened("b.featherstone@protonmail.com")), then: does(ready, see("text=Open the link")) }],
  ["you-guest-not-sent", "/you", { set: { ...guest({}, { new_email: "sam@example.com" }), ...letter("sam@example.com", 9 * 60_000) }, rows: F.reps.slice(0, 3), context: all(named(null), broken("**/auth/v1/user**")), then: does(ready, press("button:has-text('Send it again')", 1200)) }],
  ["you-loading", "/you", { quick: true, context: all(never("**/rest/v1/reps**"), never("**/rest/v1/profiles**"), never("**/rest/v1/xp_events**"), never("**/rest/v1/coin_ledger**"), never("**/rest/v1/billing**")), then: async () => sleep(1200) }],
  ["you-loading-end", "/you", { quick: true, context: all(never("**/rest/v1/reps**"), never("**/rest/v1/profiles**"), never("**/rest/v1/xp_events**"), never("**/rest/v1/coin_ledger**"), never("**/rest/v1/billing**")), then: foot }],
  ["you-failed", "/you", { context: broken("**/rest/v1/reps**"), then: see("text=Your days didn") }],
  ["you-all-failed", "/you", { context: all(broken("**/rest/v1/reps**"), broken("**/rest/v1/profiles**"), broken("**/rest/v1/xp_events**"), broken("**/rest/v1/billing**"), broken("**/rest/v1/lexicon**")), then: see("text=Your days didn") }],
  ["you-all-failed-end", "/you", { context: all(broken("**/rest/v1/reps**"), broken("**/rest/v1/profiles**"), broken("**/rest/v1/xp_events**"), broken("**/rest/v1/billing**"), broken("**/rest/v1/lexicon**")), then: does(see("text=Your days didn"), foot) }],
  ["you-failed-twice", "/you", { context: broken("**/rest/v1/reps**"), then: does(see("text=Your days didn"), press("text=Try again", 2600)) }],
  ["you-offline", "/you", { then: does(ready, offline) }],
  /* two to work on, one of them the lowest it has ever been */
  ["you-work", "/you", { rows: worst(), then: does(ready, async (page) => { await page.evaluate(() => scrollTo(0, 330)); await sleep(300); }) }],
  ["you-lessons", "/you", { then: does(ready, press("[data-look=you-lessons]", 900)) }],
  ["you-lessons-pressed", "/you", { then: does(ready, hold("[data-look=you-lessons]")), settle: 0 }],
  ["you-badge-lands", "/history", { set: { "ethos.badges.seen": JSON.stringify(["first", "minute", "nolike"]) }, then: does(fromLog, foot) }],
  ["name", "/you", { then: does(ready, press("[data-look=you-name]")) }],
  ["name-typed", "/you", { then: does(ready, press("[data-look=you-name]"), type("#you-name", "Tim")) }],
  ["name-none", "/you", { context: named(null), then: ready }],
  ["name-step", "/you", { context: named("Alexandra Smith"), then: ready }],
  ["name-long", "/you", { context: named("Bartholomew Featherstone"), then: ready }],
  ["name-failed", "/you", { context: named("Timothy", 500), then: does(ready, press("[data-look=you-name]"), type("#you-name", "Tim"), press("[data-look=name-sheet] .key", 900)) }],
  ["photo-saving", "/you", { context: never("**/api/avatar"), then: does(ready, pickPhoto, async () => sleep(700)) }],
  ["photo-failed", "/you", { context: broken("**/api/avatar"), then: does(ready, pickPhoto, see("[data-look=avatar-error]")) }],
  ["photo-not-one", "/you", { then: does(ready, (page) => page.setInputFiles("input[type=file]", { name: "notes.png", mimeType: "image/png", buffer: Buffer.from("not a picture") }), see("[data-look=avatar-error]")) }],
  ["photo-too-many", "/you", { context: refused("**/api/avatar", 429), then: does(ready, pickPhoto, see("[data-look=avatar-error]")) }],
  ["photo-not-on", "/you", { context: refused("**/api/avatar", 503), then: does(ready, pickPhoto, see("[data-look=avatar-error]")) }],
  ["photo-expired", "/you", { context: refused("**/api/avatar", 401), then: does(ready, pickPhoto, see("[data-look=avatar-error]")) }],
  ["picture-sheet", "/you", { then: does(ready, press("[data-look=avatar]")) }],
  ["picture-new", "/you", { rows: F.reps.slice(0, 1), context: coins(1), set: { "ethos.prefs": JSON.stringify({ pose: null }) }, then: does(ready, press("[data-look=avatar]")) }],
  ["picture-photo", "/you", { context: kept, then: does(ready, press("[data-look=avatar]")) }],
  ["picture-remove", "/you", { context: kept, then: does(ready, press("[data-look=avatar]"), press("text=Remove your photo")) }],
  ["picture-no-photos", "/you", { context: refused("**/api/avatar", 503), then: does(ready, press("[data-look=avatar]")) }],
  ["picture-coins-failed", "/you", { context: broken("**/rest/v1/coin_ledger**"), then: does(ready, press("[data-look=avatar]")) }],
  ["picture-not-changed", "/you", { context: named("Timothy", 500), then: does(ready, press("[data-look=avatar]"), press("[data-picture-row=hello]", 3200)) }],
  ["skill-fillers", "/you", { then: does(ready, press("[data-skill=fillers]")) }],
  ["skill-pausing", "/you", { then: does(ready, press("[data-skill=pause]")) }],
  ["skill-pace", "/you", { then: does(ready, press("[data-skill=pace]")) }],
  ["skill-variety", "/you", { then: does(ready, press("[data-skill=range]")) }],
  ["skill-restarts-long", "/you", { rows: long(311), then: does(ready, press("[data-skill=repairs]")) }],
  ["skill-fillers-long", "/you", { rows: long(311), then: does(ready, press("[data-skill=fillers]")) }],
  ["skill-one", "/you", { rows: F.reps.slice(0, 1), then: does(ready, press("[data-skill=pause]")) }],
  ["skill-work", "/you", { rows: worst(), then: does(ready, press("[data-skill=fillers]")) }],
  ["skill-judged", "/you", { plan: "code", then: does(see("[data-skill=structure]"), press("[data-skill=structure]")) }],
  ["skill-judged-none", "/you", { plan: "code", rows: F.LEVEL_MIX, then: does(see("[data-skill=engagement]"), press("[data-skill=engagement]")) }],
  ["earned", "/you", { then: does(ready, press("[data-badge=zone]")) }],
  ["earned-next", "/you", { then: does(ready, press("[data-look=you-next]")) }],
  ["earned-gone", "/you", { set: { "ethos.count": wonOnOneThatIsGone }, then: does(ready, press("[data-look=you-all]"), press("[data-look=all-earned] [data-badge=zone]", 900)) }],
  ["fourteen", "/you", { then: does(ready, press("[data-look=you-all]")) }],
  ["fourteen-end", "/you", { then: does(ready, press("[data-look=you-all]"), async (p) => { await p.locator("[data-sheet-scroll]").evaluate((el) => el.scrollTo(0, el.scrollHeight)); }) }],
  ["fourteen-one", "/you", { rows: F.reps.slice(0, 1), then: does(ready, press("[data-look=you-all]")) }],
  ["fourteen-far", "/you", { then: does(ready, press("[data-look=you-all]"), press("[data-look=all-earned] [data-badge=held]", 900)) }],
  ["fourteen-back", "/you", { then: does(ready, press("[data-look=you-all]"), press("[data-look=all-earned] [data-badge=held]", 900), press("[data-look=earned-sheet] .key[data-tone=quiet]", 900)) }],
  ["earned-all", "/you", { rows: long(311), then: does(ready, press("[data-look=you-all]")) }],
  ["say-none-due", "/you", { say: { on: true, dry: true }, then: does(ready, foot) }],
  ["say-new", "/you", { say: { on: true, empty: true }, then: does(ready, foot) }],
  ["say-failed", "/you", { context: broken("**/rest/v1/lexicon**"), then: does(ready, see("text=Some of this didn")) }],
  ["coins-failed", "/you", { context: broken("**/rest/v1/coin_ledger**"), then: does(ready, see("text=Some of this didn"), foot) }],
  ["plan-month-3", "/you", { plan: "active3", then: does(ready, foot) }],
  ["plan-floor", "/you", { plan: "floor", then: does(ready, foot) }],
  ["plan-ending", "/you", { plan: "ending", then: does(ready, foot) }],
  ["plan-declined", "/you", { plan: "pastdue", then: does(ready, foot) }],
  ["plan-unpaid", "/you", { plan: "unpaid", then: does(ready, foot) }],
  ["plan-pending", "/you", { plan: "incomplete", then: does(ready, foot) }],
  ["plan-ended", "/you", { plan: "ended", then: does(ready, foot) }],
  ["plan-apple", "/you", { context: apple(), then: does(ready, foot) }],
  ["plan-apple-ending", "/you", { context: apple({ auto_renew: false }), then: does(ready, foot) }],
  ["plan-apple-trial", "/you", { context: apple({ in_trial: true, trial_started_at: day(3) }), then: does(ready, foot) }],
  ["plan-apple-declined", "/you", { context: apple({ billing_retry: true, expires_at: day(1), grace_until: day(-9) }), then: does(ready, foot) }],
  ["plan-apple-off", "/you", { context: apple({ billing_retry: true, expires_at: day(20), grace_until: day(4) }), then: does(ready, foot) }],
  ["plan-failed", "/you", { context: broken("**/rest/v1/billing**"), then: does(ready, foot, see("text=Your plan didn")) }],
  ["plan-manage", "/you", { plan: "active3", then: does(ready, press("[data-look=plan-row]")) }],
  ["plan-have", "/you", { plan: "code", then: does(ready, press("[data-look=premium-explore]")) }],
  ["plan-switching", "/you?checkout=done", { plan: "month1", context: never("**/api/billing/sync"), then: does(ready, async () => sleep(900)) }],
  ["plan-on", "/you?checkout=done", { plan: "month1", then: does(ready, async () => sleep(1800)) }],
  ["plan-slow", "/you?checkout=done", { context: broken("**/api/billing/sync"), then: does(ready, async () => sleep(5200)) }],
  ["plan-dropped", "/you", { plan: "drop4", set: { "ethos.ladder.seen": "3" }, then: does(ready, async () => sleep(1900)) }],

  ["shop", "/shop", { context: all(prices(SOLD), coins(12)), then: shop }],
  ["shop-end", "/shop", { context: all(prices(SOLD), coins(12)), then: does(shop, foot) }],
  ["shop-pressed", "/shop", { context: all(prices(SOLD), coins(12)), then: does(shop, hold(".tile[data-item=wear_beanie]")), settle: 0 }],
  ["shop-ducks", "/shop", { context: all(prices(SOLD), coins(12)), then: does(shop, press(".tile[data-item=wear_glasses]", 90)), settle: 0 }],
  ...["glasses", "bowtie", "beanie", "scarf", "phones", "hat", "vinyl"].map((x) => [`shop-try-${x}`, "/shop", { context: all(prices(SOLD), coins(12)), then: does(shop, press(`.tile[data-item=wear_${x}]`)) }]),
  ["shop-picture", "/shop", { context: all(prices(SOLD), coins(12)), then: does(shop, press(".tile[data-item=pose_celebrate]")) }],
  ["shop-asked", "/shop?try=pose_celebrate", { context: all(prices(SOLD), coins(12)), then: shop }],
  ["shop-came", "/shop", { context: all(prices(SOLD), coins(12)), then: does(shop, press("button[data-look=purse]")) }],
  ["shop-day-off", "/shop", { rows: long(9), context: all(prices(SOLD), coins(23)), then: does(shop, press(".tile[data-item=streak_freeze]")) }],
  /* what he has on already, and one of them pressed: it comes off, and goes on again */
  ["shop-on", "/shop", { set: wears(["moustache", "beanie", "scarf"]), context: all(prices(SOLD), coins(7, ["wear_moustache", 5], ["wear_beanie", 13], ["wear_scarf", 16])), then: does(shop, press(".tile[data-item=wear_beanie]")) }],
  ["shop-off", "/shop", { set: wears(["moustache", "beanie", "scarf"]), context: all(prices(SOLD), coins(7, ["wear_moustache", 5], ["wear_beanie", 13], ["wear_scarf", 16])), then: does(shop, press(".tile[data-item=wear_beanie]"), press(".shop-key .key", 900)) }],
  ["shop-all-on", "/shop", { set: wears(["moustache", "glasses", "bowtie", "beanie", "phones", "vinyl"]), context: all(prices(SOLD), coins(3, ["wear_moustache", 5], ["wear_glasses", 9], ["wear_bowtie", 10], ["wear_beanie", 13], ["wear_phones", 20], ["wear_vinyl", 30])), then: does(shop, press(".tile[data-item=wear_phones]")) }],
  ["shop-everything", "/shop", { rows: long(60), context: all(prices(SOLD), coins(184, ["wear_moustache", 5], ["wear_glasses", 9], ["wear_bowtie", 10], ["wear_beanie", 13], ["wear_scarf", 16], ["wear_phones", 20], ["wear_hat", 24], ["wear_vinyl", 30], ["pose_speaking", 8], ["pose_workout", 8], ["pose_celebrate", 12])), then: shop }],
  ["shop-rich", "/shop", { rows: long(60), context: all(prices(SOLD), coins(312)), set: { "ethos.prefs": JSON.stringify({ pose: null }) }, then: shop }],
  ["shop-poor", "/shop", { rows: F.reps.slice(0, 2), context: all(prices(SOLD), coins(0)), then: shop }],
  ["shop-full", "/shop", { rows: long(60), context: all(prices(SOLD), coins(40)), then: does(shop, press(".tile[data-item=streak_freeze]")) }],
  ["shop-buying", "/shop", { context: till({ ok: true, balance: 1, detail: "ok" }, 9000), then: does(shop, press(".shop-key .key", 400)) }],
  ["shop-turns", "/shop", { context: till({ ok: true, balance: 1, detail: "ok" }, 60), then: does(shop, press(".shop-key .key", 180)), settle: 0 }],
  ["shop-bought", "/shop", { context: till({ ok: true, balance: 1, detail: "ok" }, 60), then: does(shop, press(".shop-key .key", 700)), settle: 0 }],
  ["shop-bought-after", "/shop", { context: till({ ok: true, balance: 1, detail: "ok" }, 60), then: does(shop, press(".shop-key .key", 2600)) }],
  ["shop-bought-vinyl", "/shop", { context: till({ ok: true, balance: 1, detail: "ok" }, 60, 41), then: does(shop, press(".tile[data-item=wear_vinyl]"), press(".shop-key .key", 3400)) }],
  ["shop-bought-picture", "/shop", { context: till({ ok: true, balance: 1, detail: "ok" }, 60, 12), then: does(shop, press(".tile[data-item=pose_workout]"), press(".shop-key .key", 2600)) }],
  ["shop-bought-day-off", "/shop", { rows: long(9), context: till({ ok: true, balance: 9, detail: "ok" }, 60, 31), then: does(shop, press(".tile[data-item=streak_freeze]"), press(".shop-key .key", 2600)) }],
  ["shop-refused", "/shop", { context: till({ ok: false, balance: 9, detail: "wrong price" }, 60), then: does(shop, press(".shop-key .key", 900)) }],
  ["shop-not-worn", "/shop", { context: all(prices(SOLD), coins(3, ["pose_speaking", 8], ["pose_workout", 8]), (c) => c.route("**/rest/v1/profiles**", (r) => (["GET", "OPTIONS"].includes(r.request().method()) ? r.fallback() : r.fulfill(json({ message: "look" }, 500))))), then: does(shop, press(".tile[data-item=pose_workout]"), press(".shop-key .key", 100), see(".mirror-line[data-wrong]")) }],
  /* before the eight prices are in: the four things there have always been */
  ["shop-few", "/shop", { context: all(prices(UNSOLD), coins(12)), then: shop }],
  ["shop-few-worn", "/shop", { context: all(prices(UNSOLD), coins(4, ["pose_speaking", 8])), then: does(shop, press(".tile[data-item=pose_speaking]")) }],
  ["shop-few-all", "/shop", { rows: long(60), context: all(prices(UNSOLD), coins(40, ["pose_speaking", 8], ["pose_workout", 8], ["pose_celebrate", 12])), then: shop }],
  ["shop-loading", "/shop", { quick: true, context: all(prices(SOLD), never("**/rest/v1/coin_ledger**")), then: async () => sleep(900) }],
  ["shop-failed", "/shop", { context: all(prices(SOLD), broken("**/rest/v1/coin_ledger**")), then: see("text=Your coins didn") }],
  ["shop-offline", "/shop", { context: all(prices(SOLD), coins(12)), then: does(shop, offline) }],
];
if (argv.includes("--list")) { console.log(STATES.map(([name]) => name).join(" ")); process.exit(0); }

const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0;
/* a whole name is that one, and the start of some is all of those */
const names = STATES.map(([name]) => name);
const wanted = STATES.filter(([name]) => !argv.length || argv.some((a) => (names.includes(a) ? name === a : name.startsWith(a))));
/* not the app's doing: a dev server that went away, or handed out half a file. Such a state is taken again once it answers */
const SERVER = /Invalid or unexpected token|JSON input|Loading chunk|ERR_CONNECTION|ERR_EMPTY|page\.goto: Timeout|Access is denied/;
for (const [w, h] of SIZES) for (const theme of THEMES) {
  const shots = [];
  for (const [name, path, state] of wanted) for (let go = 1; go; ) {
    F.repsMode.rows = state.rows ?? null;
    Object.assign(F.sayMode, { on: false, dry: false, empty: false, ...state.say });
    const { context, page, said } = await phone(browser, { w, h, theme, set: state.set ?? {} });
    page.setDefaultTimeout(25_000);
    if (state.plan) F.resetPlan(state.plan);
    await state.context?.(context);
    const file = `${DIR}${name}-${w}x${h}-${theme}.png`;
    try {
      if (state.quick) await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" }).then(() => page.waitForSelector("main"));
      else await open(page, path);
      await state.then?.(page, context);
      await sleep(state.settle ?? 700);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 1) said.push(`THREW nothing, but it is ${wide} wider than the phone`);
    } catch (e) { said.push(`FAILED ${e.message.split("\n")[0]}`); }
    await page.screenshot({ path: file }).catch(() => {});
    await context.close();
    if (go < 3 && said.some((s) => SERVER.test(s))) { go++; await answering(); continue; }
    go = 0;
    shots.push({ file, name });
    for (const s of new Set(said)) { if (/^(FAILED|THREW)/.test(s)) bad++; if (!/^HTTP/.test(s)) console.log(`${name} ${w}x${h} ${theme}: ${s}`); }
  }
  if (shots.length) { const out = `${DIR}${OUT}-${w}x${h}-${theme}.png`; await sheet(browser, shots, out, COLS || undefined); console.log(`${out}  (${shots.length} pictures)`); }
}
await browser.close();
process.exit(bad ? 1 : 0);
