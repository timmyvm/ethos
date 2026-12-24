/**
 * For the scripts that sign somebody in or up (components/AuthForm.tsx).
 *
 * The first page asks how, and "Continue with email" is one of the answers. Where there is
 * nothing to choose between (another app's browser, somebody who has just chosen it on
 * "Put your name on it"), the fields are on it already.
 */
export async function byEmail(page, timeout = 30_000) {
  const field = page.locator("#email");
  const key = page.getByRole("button", { name: "Continue with email", exact: true });
  await field.or(key).first().waitFor({ timeout });
  /* a key that has only just come takes no press (components/press/Key.tsx): a script is quicker than a person */
  if (await key.count()) {
    await page.waitForTimeout(450);
    await key.first().click();
  }
  await field.waitFor({ timeout });
  await page.waitForTimeout(450);
  return field;
}

/** What a page says, in the straight quotes and plain spaces lib/ writes it in (lib/typeset.ts sets them). */
export const plain = (text) => (text ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
