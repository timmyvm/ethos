import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fakeDb } from "./billing-fakes";
import { guestAddressFor, isGuestAccount } from "./guest-address";
import {
  DEFAULT_DAILY_CAP,
  GUEST_COPY,
  checkGuestPassword,
  dailyCap,
  guestRefusal,
  hashGuestPassword,
  makeGuestAccount,
  parseGuestHash,
  type GuestLoginRow,
} from "./guest-login";

/*
 * The guest login's server half (docs/guest-login.md): the password
 * against the row's scrypt hash, the refusals, and the account it makes.
 * The password in these tests is a test's own, never the real one.
 */

const PASSWORD = "a test phrase for the fixture";
const SALT = Buffer.from("00112233445566778899aabbccddeeff", "hex");

async function row(over: Partial<GuestLoginRow> = {}): Promise<GuestLoginRow> {
  return {
    email: "guest@speakethos.com",
    pass_hash: await hashGuestPassword(PASSWORD, SALT),
    daily_cap: 40,
    enabled: true,
    ...over,
  };
}

describe("the hash", () => {
  it("is scrypt:<saltHex>:<hashHex>, N 16384, r 8, p 1, 32 bytes", async () => {
    const stored = await hashGuestPassword(PASSWORD, SALT);
    expect(stored).toMatch(/^scrypt:00112233445566778899aabbccddeeff:[0-9a-f]{64}$/);
    const { scryptSync } = await import("node:crypto");
    const key = scryptSync(PASSWORD, SALT, 32, { N: 16384, r: 8, p: 1 }).toString("hex");
    expect(stored).toBe(`scrypt:${SALT.toString("hex")}:${key}`);
  });

  it("reads only the one format", () => {
    expect(parseGuestHash(`scrypt:${"ab".repeat(16)}:${"cd".repeat(32)}`)).not.toBeNull();
    for (const bad of [
      "hunter2",
      `bcrypt:${"ab".repeat(16)}:${"cd".repeat(32)}`,
      `scrypt:${"ab".repeat(16)}:${"cd".repeat(16)}`,
      `scrypt:${"ab".repeat(16)}:${"CD".repeat(32)}`,
      `scrypt:abc:${"cd".repeat(32)}`,
      `scrypt:${"ab".repeat(4)}:${"cd".repeat(32)}`,
      `scrypt:${"ab".repeat(16)}:${"cd".repeat(32)}:extra`,
      "",
      null,
      42,
    ]) {
      expect(parseGuestHash(bad), String(bad)).toBeNull();
    }
  });
});

describe("the password check", () => {
  it("lets the right password in", async () => {
    expect(await checkGuestPassword(await row(), PASSWORD)).toBe("ok");
  });

  it("refuses a wrong one, a near one, an empty one and a long one", async () => {
    const r = await row();
    for (const wrong of ["", "a test phrase for the fixture ", "A test phrase for the fixture", "nope", "x".repeat(2000)]) {
      expect(await checkGuestPassword(r, wrong), JSON.stringify(wrong.slice(0, 40))).toBe("wrong");
    }
    expect(await checkGuestPassword(r, undefined)).toBe("wrong");
    expect(await checkGuestPassword(r, 12345)).toBe("wrong");
  });

  it("calls a row whose hash is malformed broken, even for the right password", async () => {
    for (const pass_hash of [PASSWORD, "scrypt:zz:zz", `scrypt:${"ab".repeat(16)}:`, ""]) {
      expect(await checkGuestPassword(await row({ pass_hash }), PASSWORD)).toBe("broken");
    }
  });

  it("is off when the row is disabled or missing, before any hashing", async () => {
    expect(await checkGuestPassword(await row({ enabled: false }), PASSWORD)).toBe("off");
    expect(await checkGuestPassword(null, PASSWORD)).toBe("off");
    // A disabled row with a broken hash is still just off.
    expect(await checkGuestPassword(await row({ enabled: false, pass_hash: "x" }), PASSWORD)).toBe("off");
  });

  it("accepts what the docs' one-line command prints", async () => {
    const doc = readFileSync("docs/guest-login.md", "utf8");
    const line = doc.match(/printf %s "\$P" \| node -e '([^']+)'/);
    expect(line, "the command in docs/guest-login.md").not.toBeNull();
    const run = spawnSync(process.execPath, ["-e", line![1]], { input: PASSWORD, encoding: "utf8" });
    expect(run.status).toBe(0);
    const printed = run.stdout.trim();
    expect(printed).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{64}$/);
    expect(await checkGuestPassword(await row({ pass_hash: printed }), PASSWORD)).toBe("ok");
    expect(await checkGuestPassword(await row({ pass_hash: printed }), "something else")).toBe("wrong");
  });

  it("never names the password in the docs or the migration", () => {
    // The docs show where it goes, never what it is.
    const doc = readFileSync("docs/guest-login.md", "utf8");
    expect(doc).not.toMatch(/password (is|=) ["'`]/i);
    const sql = readFileSync("supabase/migrations/0041_guest_login.sql", "utf8");
    expect(sql).not.toMatch(/insert\s+into\s+public\.guest_login/i);
  });
});

describe("the daily cap", () => {
  it("is the row's whole number, else 40", () => {
    expect(DEFAULT_DAILY_CAP).toBe(40);
    expect(dailyCap({ daily_cap: 12 })).toBe(12);
    expect(dailyCap({ daily_cap: 0 })).toBe(0);
    expect(dailyCap({ daily_cap: -1 })).toBe(40);
    expect(dailyCap({ daily_cap: 2.5 })).toBe(40);
    expect(dailyCap(null)).toBe(40);
  });
});

describe("what the server says", () => {
  const hour = { allowed: false, window: "hour" as const, retryAfterS: 2400 };
  const day = { allowed: false, window: "day" as const, retryAfterS: 9 * 3600 };

  it("reads like the app's other limit lines", () => {
    expect(guestRefusal("guesses", hour)).toBe("Too many tries in a row. Try again in about 40 minutes.");
    expect(guestRefusal("address", day)).toBe("That's 5 guest accounts today on this network. It resets in about 9 hours.");
    expect(guestRefusal("full", day)).toBe("The guest login is full for today. It resets in about 9 hours.");
  });

  it("keeps COPY-RULES: no em dash, no banned word", () => {
    const lines = [...Object.values(GUEST_COPY), guestRefusal("guesses", hour), guestRefusal("address", day), guestRefusal("full", day)];
    for (const line of lines) {
      expect(line).not.toMatch(/—/);
      expect(line).not.toMatch(/\b(gym|workout|drill|reps?|training)\b/i);
    }
  });
});

describe("the account it makes", () => {
  function signer(answer: "ok" | "fail") {
    const calls: { email: string; password: string }[] = [];
    const client = {
      auth: {
        async signInWithPassword(c: { email: string; password: string }) {
          calls.push(c);
          return answer === "ok"
            ? { data: { session: { access_token: "at", refresh_token: "rt", expires_in: 3600, token_type: "bearer" } }, error: null }
            : { data: { session: null }, error: { message: "Invalid login credentials" } };
        },
      },
    };
    return { calls, client: client as unknown as SupabaseClient };
  }

  it("is new, at its own id's address, confirmed and flagged in app_metadata, then signed in", async () => {
    const db = fakeDb([]);
    const s = signer("ok");
    const made = await makeGuestAccount(db.asClient(), s.client);
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    const asked = db.state.created[0] as Record<string, unknown>;
    expect(asked.id).toBe(made.id);
    expect(asked.email).toBe(guestAddressFor(made.id));
    expect(asked.email_confirm).toBe(true);
    expect(asked.app_metadata).toEqual({ guest_login: true });
    expect(asked.user_metadata).toBeUndefined();
    // A long random password, used once to sign in and never returned.
    expect(String(asked.password).length).toBeGreaterThanOrEqual(40);
    expect(s.calls).toEqual([{ email: asked.email, password: asked.password }]);
    expect(JSON.stringify(made)).not.toContain(String(asked.password));
    const { data } = await db.asClient().auth.admin.getUserById(made.id);
    expect(isGuestAccount(data.user)).toBe(true);
  });

  it("makes a different account every time", async () => {
    const db = fakeDb([]);
    const a = await makeGuestAccount(db.asClient(), signer("ok").client);
    const b = await makeGuestAccount(db.asClient(), signer("ok").client);
    expect(a.ok && b.ok && a.id !== b.id).toBe(true);
    const pw = db.state.created.map((c) => (c as { password: string }).password);
    expect(pw[0]).not.toBe(pw[1]);
  });

  it("takes the account back out when its sign-in fails", async () => {
    const db = fakeDb([]);
    const made = await makeGuestAccount(db.asClient(), signer("fail").client);
    expect(made.ok).toBe(false);
    const id = (db.state.created[0] as { id: string }).id;
    expect(db.state.deletedUsers).toEqual([id]);
    expect(db.state.users.has(id)).toBe(false);
  });

  it("says no when the account cannot be made", async () => {
    const db = fakeDb([]);
    db.state.fail.push({ table: "auth.users", op: "create", error: { code: "XX000", message: "Database error creating new user" } });
    const s = signer("ok");
    expect((await makeGuestAccount(db.asClient(), s.client)).ok).toBe(false);
    expect(s.calls).toEqual([]);
  });
});
