/**
 * Every form in the app is sent, once, by a tap on its key, where a key could carry the tick an
 * iPhone's Safari needs: a label lying over the button (components/ui/TapTick.tsx). A label takes
 * the tap for itself in every engine but the iPhone's, and this runs in one of those, so a form
 * key that carries one fails here even though it would work on today's phones.
 *
 *   npx next dev -p 3123      (as for scripts/peek.mjs)
 *   node scripts/check-send.mjs                     every form
 *   node scripts/check-send.mjs /signin /tester     these
 */
import { IPHONE, LAUNCH, phone, playwright, sleep, wake } from "./phone.mjs";

const FORMS = {
  "/signin": { guest: true, before: (p) => p.getByRole("button", { name: /with email/i }).first().tap({ timeout: 15000 }), type: [["input[type=email]", "sam@example.com"], ["input[type=password]", "a-long-password-1"]] },
  "/signup": { guest: true, before: (p) => p.getByRole("button", { name: /with email/i }).first().tap({ timeout: 15000 }), type: [["input[type=email]", "sam@example.com"], ["input[type=password]", "a-long-password-1"]] },
  "/auth/forgot": { guest: true, type: [["input[type=email]", "sam@example.com"]] },
  "/settings/profile": { type: [["main input", "Sam"]] },
  "/settings/account/email": { type: [["main input[type=email]", "sam@example.com"]] },
  "/settings/account/password": { type: [["main input[type=password]", "a-long-password-1"], ["main input[type=password] >> nth=1", "another-long-one-2"]], some: true },
  "/tester": { type: [["main input", "1234"]] },
  "/you?paywall=1": { before: async (p) => { await p.locator("[role=dialog]").first().waitFor({ timeout: 15000 }); await sleep(900); if (!(await p.locator("#premium-code").count())) await p.getByRole("button", { name: /I have an? (invite )?code/i }).first().tap({ timeout: 15000 }); }, type: [["#premium-code", "LETMEIN"]] },
};
const only = process.argv.slice(2);
const { chromium } = await playwright();
const browser = await chromium.launch(LAUNCH);
let bad = 0;
for (const [path, form] of Object.entries(FORMS)) {
  if (only.length && !only.includes(path)) continue;
  const { context, page, said } = await phone(browser, { scale: 1, ua: IPHONE, guest: !!form.guest, set: { "ethos.prefs": JSON.stringify({ theme: "light", reducedMotion: false, skipIntros: true, haptics: true }) } });
  /* no vibration to ask for, as on an iPhone; and a form that is sent is counted and goes no further */
  await context.addInitScript(() => { try { delete Navigator.prototype.vibrate; } catch {} window.__sent = 0; document.addEventListener("submit", (e) => { window.__sent++; e.preventDefault(); e.stopImmediatePropagation(); }, true); });
  let say = "";
  try {
    await wake(page, path, said);
    /* a key is deaf for its first third of a second (components/press/still.ts NEW_MS) */
    await sleep(700);
    if (form.before) { await form.before(page).catch(() => {}); await sleep(700); }
    for (const [sel, text] of form.type) await page.locator(sel).first().fill(text, { timeout: 15000 }).catch((e) => { if (!form.some) throw e; });
    await page.waitForFunction(() => { const k = document.querySelector("button[type=submit]"); return !!k && k.getAttribute("aria-disabled") !== "true"; }, null, { timeout: 15000 });
    await sleep(450);
    const key = page.locator("button[type=submit]").last();
    const words = (await key.innerText()).trim();
    await key.tap({ timeout: 15000 }); await sleep(300);
    const sent = await page.evaluate(() => window.__sent);
    say = sent === 1 ? `ok    ${path}  "${words}" sends once` : `FAIL  ${path}  "${words}" was tapped and sent ${sent} times`;
    if (sent !== 1) bad++;
  } catch (e) { bad++; say = `FAIL  ${path}  ${e.message.split("\n")[0]}`; await page.screenshot({ path: `/tmp/check-send-${path.replace(/\W+/g, "-")}.png` }).catch(() => {}); }
  console.log(say);
  await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
