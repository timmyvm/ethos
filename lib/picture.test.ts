import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PictureProblem, Tiles } from "@/components/picture/PictureChoices";
import { PictureCoin } from "@/components/picture/PictureCoin";
import type { PictureState } from "@/components/picture/usePicture";
import { WEAR } from "@/components/demos/wear";
import { ItemArt, looksOf } from "@/components/shop/ItemArt";
import { SheetHead } from "@/components/ui/SheetHead";
import { DEMOS_POSES } from "@/components/demos/rig";
import {
  DAY_OFF,
  DRAWN,
  HELLO,
  INITIAL,
  PHOTO,
  PICTURE_COPY,
  afterBrokenPhoto,
  isPaidPose,
  lipOf,
  needsLedger,
  needsPhoto,
  photoPath,
  pictureChoices,
  pictureRow,
  resolvePicture,
  rowName,
  type Picture,
  type PictureInput,
} from "./picture";
import { onPhotoBroke, photoBroke } from "./picture-client";
import { POSE_STAGE, SHOP, SHOP_PICTURE, itemById, ownedFrom, stands } from "./shop";

/*
 * One picture (#488). Before it, one person had three: You's card drew
 * #485's photo or the initial, Settings drew Demos in the pose worn
 * (#479), Today's corner drew the initial, and the Shop sold poses "on
 * You" that showed nowhere. These hold the rules of the one picture, its
 * fallback, the Shop's words, and that every surface draws it from one
 * source.
 */

const URL_A = "https://x.supabase.co/storage/v1/object/sign/avatars/u1/1.webp?token=a";
const POSES = Object.keys(POSE_STAGE);
const owns = (...ids: string[]) => new Set(ids);
const at = (over: Partial<PictureInput>): Picture =>
  resolvePicture({ choice: null, photo: null, owned: owns(), letter: "T", nameKnown: true, ...over });

describe("the choice's rules", () => {
  it("draws the photo when the photo is chosen", () => {
    expect(at({ choice: PHOTO, photo: URL_A })).toEqual({ kind: "photo", url: URL_A });
  });

  it("draws a pose the ledger proves, as Demos in that pose", () => {
    for (const id of POSES) {
      expect(at({ choice: id, owned: owns(id) })).toEqual({ kind: "pose", id, pose: POSE_STAGE[id] });
    }
  });

  it("draws Hello for everyone: it needs no purchase", () => {
    expect(at({ choice: HELLO, owned: owns() })).toEqual({ kind: "pose", id: HELLO, pose: HELLO });
  });

  it("draws the initial when the initial is chosen, even over a kept photo", () => {
    expect(at({ choice: INITIAL, photo: URL_A })).toEqual({ kind: "initial", letter: "T" });
  });

  it("lets the latest choice win when a photo and a pose both exist, and never takes the photo away", () => {
    // A pose chosen over a kept photo: the pose shows ...
    const pose = at({ choice: "pose_speaking", photo: URL_A, owned: owns("pose_speaking") });
    expect(pose).toEqual({ kind: "pose", id: "pose_speaking", pose: "speaking" });
    // ... and the photo is still a row to go back to.
    expect(pictureChoices({ hasPhoto: true, owned: owns("pose_speaking"), shown: pictureRow(pose) })[0]).toBe(PHOTO);
    // The photo chosen again over the owned pose: the photo shows.
    expect(at({ choice: PHOTO, photo: URL_A, owned: owns("pose_speaking") })).toEqual({ kind: "photo", url: URL_A });
  });

  it("trusts a worn pose until the ledger is read, so a bought pose never flashes the initial", () => {
    expect(at({ choice: "pose_celebrate", owned: null })).toEqual({ kind: "pose", id: "pose_celebrate", pose: "celebrate" });
  });

  it("never draws a pose the ledger does not prove: a hand-edited choice unlocks nothing", () => {
    expect(at({ choice: "pose_celebrate", owned: owns("pose_speaking") })).toEqual({ kind: "initial", letter: "T" });
    expect(at({ choice: "pose_celebrate", owned: owns(), photo: URL_A })).toEqual({ kind: "photo", url: URL_A });
    // A short-paid spend proves nothing (ownedFrom's own rule).
    const short = ownedFrom([{ kind: "spent", reason: "shop:pose_celebrate", amount: 1 }]).ids;
    expect(at({ choice: "pose_celebrate", owned: short })).toEqual({ kind: "initial", letter: "T" });
    // An id the Shop does not sell is no pose at all.
    expect(isPaidPose("pose_unknown")).toBe(false);
    expect(at({ choice: "pose_unknown", owned: owns("pose_unknown") })).toEqual({ kind: "initial", letter: "T" });
  });

  it("draws nothing while the choice, or the photo it needs, is unread", () => {
    expect(at({ choice: undefined })).toEqual({ kind: "unknown" });
    expect(at({ choice: null, photo: undefined })).toEqual({ kind: "unknown" });
    expect(at({ choice: PHOTO, photo: undefined })).toEqual({ kind: "unknown" });
    // A pose or Hello needs no photo, so it draws at once.
    expect(at({ choice: HELLO, photo: undefined })).toEqual({ kind: "pose", id: HELLO, pose: HELLO });
    // The initial waits for the name, so a letter never swaps for the outline.
    expect(at({ choice: INITIAL, nameKnown: false })).toEqual({ kind: "unknown" });
  });

  it("reads the photo only where the choice could need it, and the ledger only for a paid pose", () => {
    expect(needsPhoto(null, null)).toBe(true);
    expect(needsPhoto(PHOTO, null)).toBe(true);
    expect(needsPhoto(HELLO, null)).toBe(false);
    expect(needsPhoto(INITIAL, null)).toBe(false);
    expect(needsPhoto("pose_speaking", null)).toBe(false);
    expect(needsPhoto("pose_speaking", owns("pose_speaking"))).toBe(false);
    // A pose the ledger refused falls back to the photo, so the photo is read.
    expect(needsPhoto("pose_speaking", owns())).toBe(true);
    expect(needsLedger("pose_speaking")).toBe(true);
    for (const c of [null, PHOTO, INITIAL, HELLO]) expect(needsLedger(c)).toBe(false);
  });
});

describe("the fallback with no choice", () => {
  it("is the photo when one is kept", () => {
    expect(at({ choice: null, photo: URL_A })).toEqual({ kind: "photo", url: URL_A });
  });

  it("is the initial with no photo, never Demos (#485: he left You's card; he is furniture nowhere)", () => {
    const fallback = at({ choice: null, photo: null });
    expect(fallback).toEqual({ kind: "initial", letter: "T" });
    expect(fallback.kind).not.toBe("pose");
  });

  it("is a person's outline with no name", () => {
    expect(at({ choice: null, letter: null })).toEqual({ kind: "initial", letter: null });
    expect(rowName(INITIAL, null)).toBe(PICTURE_COPY.none);
  });
});

describe("the choices", () => {
  it("list your photo, your initial, Hello, then each pose owned in the Shop's order", () => {
    expect(pictureChoices({ hasPhoto: true, owned: owns("pose_celebrate", "pose_speaking"), shown: PHOTO })).toEqual([
      PHOTO,
      INITIAL,
      HELLO,
      "pose_speaking",
      "pose_celebrate",
    ]);
    expect(pictureChoices({ hasPhoto: false, owned: owns(), shown: INITIAL })).toEqual([INITIAL, HELLO]);
  });

  it("keep the pose on screen as a row while the ledger is unread", () => {
    expect(pictureChoices({ hasPhoto: false, owned: null, shown: "pose_workout" })).toEqual([INITIAL, HELLO, "pose_workout"]);
  });

  it("check the picture on screen, so a fallback is checked as what it is", () => {
    expect(pictureRow(at({ choice: null, photo: URL_A }))).toBe(PHOTO);
    expect(pictureRow(at({ choice: null, photo: null }))).toBe(INITIAL);
    expect(pictureRow(at({ choice: "pose_speaking", owned: owns() }))).toBe(INITIAL);
    expect(pictureRow({ kind: "unknown" })).toBeNull();
  });

  it("name each row so a first-timer knows it in two seconds", () => {
    expect(rowName(PHOTO, "T")).toBe("Your photo");
    expect(rowName(INITIAL, "T")).toBe("Your initial");
    expect(rowName(HELLO, "T")).toBe("Hello");
    expect(rowName("pose_speaking", "T")).toBe("Talking");
    expect(rowName("pose_workout", "T")).toBe("On the clock");
    expect(rowName("pose_celebrate", "T")).toBe("Celebrating");
  });
});

describe("Demos in a coin", () => {
  const drawn = (picture: Picture, size = 44) => renderToStaticMarkup(createElement(PictureCoin, { picture, size }));
  const ALL = [HELLO, ...Object.values(POSE_STAGE)] as const;

  it("is his head and shoulders, drawn in code, never a full figure and never a picture file", () => {
    for (const pose of ALL) {
      const html = drawn({ kind: "pose", id: pose, pose });
      expect(html, pose).toMatch(/data-picture="pose"/);
      expect(html, pose).toContain(`data-pose="${DRAWN[pose].pose}" data-crop="bust"`);
      expect(html, pose).not.toMatch(/<img|\.webp/);
    }
  });

  it("tells the four apart: each has a pose of its own on the same well ground, and the three that are sold are none of them Hello", () => {
    const looks = ALL.map((p) => DRAWN[p]);
    expect(new Set(looks.map((l) => l.pose)).size).toBe(ALL.length);
    expect(looks.every((l) => l.ground === "var(--well)" && l.lip === "var(--edge)")).toBe(true);
    for (const l of looks) expect(DEMOS_POSES).toContain(l.pose);
    /* a pose sold for coins has something in it that Hello does not: a mic, a watch, both paws up */
    expect(Object.values(POSE_STAGE).map((p) => DRAWN[p].pose)).toEqual(["mic", "clock", "celebrate"]);
  });

  it("stands on its own ground in both themes, so his limbs are never lifted for a dark page", () => {
    expect(readFileSync("components/demos/demos.css", "utf8")).toMatch(/\.demos\[data-crop="bust"\][^{]*\{ --demos-dark: #6e2518; --demos-dark-lo: #561a10; \}/);
  });

  it("is alive where there is room to see it, and still in a small one, or where he is not theirs", () => {
    const coin = readFileSync("components/picture/PictureCoin.tsx", "utf8");
    expect(coin).toMatch(/const ALIVE = 56;/);
    expect(coin).toMatch(/idle=\{size >= ALIVE && !still\}/);
    expect(readFileSync("components/picture/PictureChoices.tsx", "utf8")).toMatch(/size=\{SIZE\} still \/>/);
  });

  it("draws the photo, the letter on a record, a blank record, or nothing", () => {
    expect(drawn({ kind: "photo", url: URL_A })).toContain(`src="${URL_A.replace(/&/g, "&amp;")}"`);
    expect(drawn({ kind: "initial", letter: "T" })).toMatch(/<svg[\s\S]*>T<\/text>/);
    const blank = drawn({ kind: "initial", letter: null });
    expect(blank).toMatch(/<svg/);
    expect(blank).not.toMatch(/<text/);
    const empty = drawn({ kind: "unknown" });
    expect(empty).not.toMatch(/<img|<svg|<text/);
  });

  it("lands when it takes another's place, and is simply there the first time", () => {
    for (const picture of [{ kind: "pose", id: HELLO, pose: HELLO }, { kind: "photo", url: URL_A }, { kind: "initial", letter: "T" }] as Picture[]) expect(drawn(picture)).not.toMatch(/class="land"/);
    expect(readFileSync("components/picture/PictureCoin.tsx", "utf8")).toMatch(/className=\{swapped\.current \? "land" : undefined\}/);
  });

  it("where it is a key it has a lip in its own colour, and goes down by exactly that", () => {
    expect(lipOf({ kind: "pose", id: HELLO, pose: HELLO })).toBe(DRAWN.hello.lip);
    expect(lipOf({ kind: "initial", letter: "T" })).toBe("var(--sleeve-lip)");
    /* a pale coin on a dark crescent, for as long as it was being read */
    expect(lipOf({ kind: "unknown" })).toBe("var(--edge)");
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toMatch(/\.coin-key\[data-down\] \{ opacity: 1; transform: translateY\(var\(--depth\)\); box-shadow: 0 0 0 var\(--lip\); transition: none; \}/);
    const you = readFileSync("components/you/Avatar.tsx", "utf8");
    expect(you).toMatch(/className="coin-key"/);
    expect(you).toMatch(/aria-label=\{PICTURE_COPY\.change\} aria-haspopup="dialog"/);
  });

  it("is what the Shop sells: its tile is the pose of the coin it becomes, in the round of that coin, on the tile's own paper", () => {
    for (const id of POSES) {
      const shop = renderToStaticMarkup(createElement(ItemArt, { id }));
      expect(shop).toContain(`data-pose="${DRAWN[POSE_STAGE[id]].pose}"`);
      /* The round is what cuts him, as it does in the booth: a bust that ended in a flat line across his chest was cut by an edge nobody had drawn (31 Dec). */
      expect(shop).toMatch(/<span class="tile-coin"><span class="demos /);
      /* A band of the coin's ground behind it was a grey box inside a grey key (31 Dec, #989): the key's paper is what it stands on, and the coin's ground is the coin's. */
      expect(shop).not.toContain("background:");
    }
    /* And a day off is the moon it is counted in over him, so the shelf is not one more panda (31 Dec). He is asleep for it in the booth, and the one night colour it has is its coin's, wherever that is drawn. */
    const freeze = renderToStaticMarkup(createElement(ItemArt, { id: "streak_freeze" }));
    expect(freeze).toContain('data-thing="moon"');
    expect(freeze).not.toContain("data-pose=");
    expect(looksOf("streak_freeze").pose).toBe("asleep");
    expect(freeze).not.toContain("background:");
    expect(readFileSync("components/press/art.tsx", "utf8")).toContain(`<circle cx="24" cy="24" r="24" fill="${DAY_OFF.ground}" />`);
    expect(Object.values(DRAWN).map((d) => d.ground)).not.toContain(DAY_OFF.ground);
  });

  it("is only him where a picture of him is what is sold: a thing to wear is the thing", () => {
    for (const id of Object.keys(WEAR)) {
      const tile = renderToStaticMarkup(createElement(ItemArt, { id }));
      expect(tile, id).not.toContain("data-pose=");
      expect(tile.match(/<svg/g), id).toHaveLength(1);
    }
  });
});

/*
 * The chooser: the six it can be, all in colour, each a tile as in the Shop.
 * One they have not got was grey, with the Shop named in a line underneath.
 */
describe("the choices, drawn", () => {
  const state = (over: Partial<PictureState> = {}): PictureState => ({
    picture: { kind: "initial", letter: "T" }, shown: INITIAL, rows: [INITIAL, HELLO, "pose_speaking"], owned: new Set(["pose_speaking"]), photo: null, photos: true, letter: "T", nameKnown: true, saving: false, error: null, retry: null,
    choose: () => {}, pickPhoto: () => {}, removePhoto: async () => null, input: null, ...over,
  });
  const drawn = (over?: Partial<PictureState>) => renderToStaticMarkup(createElement(Tiles, { state: state(over), onClose: () => {} }));
  const words = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, "|").split("|").map((w) => w.trim()).filter(Boolean);
  const price = (id: string) => String(itemById(id)!.price);
  /** each tile's own opening tag, in the order they stand */
  const tiles = (html: string) => [...html.matchAll(/<(?:button|a|span)[^>]*class="choice tile"[^>]*>/g)].map((m) => m[0]);

  it("is six pictures in two rows whatever they have, and none of them moves when that changes", () => {
    const six = (over?: Partial<PictureState>) => { const html = drawn(over); expect(tiles(html)).toHaveLength(6); return words(html).slice(0, 6); };
    expect(six()).toEqual(["Add a photo", "Your initial", "Hello", "Talking", price("pose_workout"), price("pose_celebrate")]);
    expect(six({ rows: [INITIAL, HELLO], owned: new Set() })).toEqual(["Add a photo", "Your initial", "Hello", ...POSES.map(price)]);
    expect(six({ rows: [INITIAL, HELLO, ...POSES], owned: new Set(POSES) })).toEqual(["Add a photo", "Your initial", "Hello", "Talking", "On the clock", "Celebrating"]);
    expect(six({ photo: URL_A, rows: [PHOTO, INITIAL, HELLO, "pose_speaking"], shown: PHOTO })[0]).toBe("Your photo");
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.wardrobe \{ display: grid; grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  });
  it("is one radio a picture they have, one of them on; the rest are the way to the Shop, with that one in the mirror", () => {
    const html = drawn();
    expect((html.match(/role="radio"/g) ?? []).length).toBe(3);
    expect((html.match(/aria-checked="true"/g) ?? []).length).toBe(1);
    expect(html).toMatch(/aria-checked="true" data-picture-row="initial"[^>]*class="choice tile"/);
    expect(html).toContain(`role="radiogroup" aria-label="${PICTURE_COPY.sheetTitle}"`);
    expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(["/shop?try=pose_workout", "/shop?try=pose_celebrate"]);
    expect(readFileSync("app/shop/page.tsx", "utf8")).toMatch(/new URLSearchParams\(window\.location\.search\)\.get\("try"\)/);
  });
  it("draws one that is not theirs in full colour, with what it costs under it", () => {
    const html = drawn({ rows: [INITIAL, HELLO], owned: new Set() });
    for (const id of POSES) {
      expect(html, id).toContain(`background:${DRAWN[POSE_STAGE[id]].ground}`);
      expect(html, id).toContain(`aria-label="${itemById(id)!.name}, ${price(id)} coins in the Shop"`);
    }
    expect(html).not.toMatch(/ disabled=|grayscale/);
  });
  it("says nothing about what is theirs until it knows: no price, and an empty coin where a photo might be", () => {
    const html = drawn({ rows: [INITIAL, HELLO], owned: null, photo: undefined });
    expect(words(html)).toEqual(["Your initial", "Hello", "Talking", "On the clock", "Celebrating"]);
    expect((html.match(/data-picture="unknown"/g) ?? []).length).toBe(1);
    expect(tiles(html).map((t) => /aria-disabled/.test(t))).toEqual([true, false, false, false, false, false]);
  });
  it("has no tile for a photo where one cannot be kept, and says nothing of it", () => {
    const html = drawn({ photos: false });
    expect(tiles(html)).toHaveLength(5);
    expect(words(html).join(" ")).not.toMatch(/photo/i);
    /* the server said so when it was asked for theirs, or when it was handed one */
    expect(readFileSync("lib/avatar-client.ts", "utf8").match(/if \(res\.status === 503\) nowhere = true;/g)).toHaveLength(2);
  });
  it("a photo on its way is there already, half there with three dots over it", () => {
    const going = drawn({ photo: "blob:me", rows: [PHOTO, INITIAL, HELLO, "pose_speaking"], shown: PHOTO, saving: true });
    expect(going.match(/opacity-60/g)).toHaveLength(1);
    const you = readFileSync("components/you/Avatar.tsx", "utf8");
    expect(you).toMatch(/aria-busy=\{state\.saving \|\| undefined\}/);
    expect(you).toMatch(/\{state\.saving \? <span className="dots" aria-hidden="true"><i \/><i \/><i \/><\/span>/);
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.coin-key\[aria-busy="true"\] img \{ opacity: 0\.5 !important; \}/);
  });
  it("with a photo there, it can be changed or taken away, and taking it away is last and asks first", () => {
    expect(words(drawn({ photo: URL_A, rows: [PHOTO, INITIAL, HELLO, "pose_speaking"], shown: PHOTO })).slice(6)).toEqual(["Choose another photo", "Remove your photo"]);
    expect(readFileSync("components/picture/PictureChoices.tsx", "utf8")).toMatch(/<RedRow ask=\{\{ title: AVATAR_COPY\.removeAsk, line: shown === PHOTO \? AVATAR_COPY\.removeWorn : AVATAR_COPY\.removeOther, action: "Remove it", onYes: state\.removePhoto \}\}>/);
  });
  it("says what went wrong in the place of the line under their name, and only when something has", () => {
    const wrong = state({ error: "Your photo didn’t save.", retry: { label: "Try again", run: () => {} } });
    const line = renderToStaticMarkup(createElement(PictureProblem, { state: wrong }));
    expect(words(line)).toEqual(["Your photo didn’t save.", "Try again"]);
    expect(line).toMatch(/^<span role="alert"/);
    expect(readFileSync("components/you/Avatar.tsx", "utf8")).toMatch(/problem: state\.error \? <PictureProblem state=\{state\} \/> : null/);
    expect(readFileSync("app/you/page.tsx", "utf8")).toMatch(/avatar\.problem \?/);
  });
});

/*
 * You's picture sheet is an information sheet, so its head is theirs: its name
 * at the left and the way out at the right, on one row (#496).
 */
describe("the picture sheet's head", () => {
  it("is one row: the name at the left, the cross at the right", () => {
    const head = renderToStaticMarkup(createElement(SheetHead, { onClose: () => {}, title: "Your picture" }));
    const name = head.indexOf("<h2");
    const done = head.indexOf('data-look="sheet-done"');
    expect(name).toBeGreaterThan(-1);
    expect(name).toBeLessThan(done);
    expect(head).toMatch(/<h2[^>]*>Your picture<\/h2>/);
    expect(head).not.toMatch(/text-center/);
  });

  it("is what the picture's sheet draws, with no second head under it", () => {
    const sheet = readFileSync("components/picture/PictureChoices.tsx", "utf8");
    const body = sheet.slice(sheet.indexOf("export function PictureSheet"), sheet.indexOf("export function Tiles"));
    expect(body).toMatch(/<SheetPage id="picture" look="picture-sheet" label=\{PICTURE_COPY\.sheetTitle\} title=\{PICTURE_COPY\.sheetTitle\} onClose=\{onClose\}>/);
    expect(sheet).not.toMatch(/<h2/);
  });
});

describe("the Shop's words", () => {
  const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  it("sell a pose as your picture, in one line under its name", () => {
    for (const id of POSES) expect(itemById(id)!.blurb, id).toMatch(/^Your picture, /);
    expect(SHOP_PICTURE.bought).toBe("It’s yours, and it’s your picture now.");
  });

  it("say on the one key what is left to do with one that is theirs, and when there is nothing", () => {
    const has = { coins: 0, owned: ownedFrom(POSES.map((id) => ({ kind: "spent", reason: `shop:${id}`, amount: 99 }))), held: 0 };
    for (const id of POSES) {
      expect(stands(itemById(id)!, { ...has, worn: null })).toEqual({ does: "wear", says: "Wear it" });
      expect(stands(itemById(id)!, { ...has, worn: id })).toEqual({ does: null, says: "That’s you now" });
    }
  });

  it("no longer say a pose goes on You, which nothing on You draws", () => {
    for (const item of SHOP) expect(item.blurb, item.id).not.toMatch(/on You\b/);
    for (const src of ["app/shop/page.tsx", "components/shop/Mirror.tsx", "components/shop/Tiles.tsx", "lib/shop.ts"].map(code)) {
      expect(src).not.toMatch(/["'`][^"'`]*\bon You\b[^"'`]*["'`]/);
      expect(src).not.toMatch(/On You/);
    }
  });
});

describe("every picture surface reads one source", () => {
  const src = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const SURFACES = {
    /* the big one that is pressed, on You and in Settings' Your account */
    you: "components/you/Avatar.tsx",
    /* and the first row of Settings, which goes there */
    settings: "components/settings/Them.tsx",
  };

  it("each surface reads the one hook and draws the one coin, and the big one is one thing in two places", () => {
    for (const [name, path] of Object.entries(SURFACES)) {
      const s = src(path);
      expect(s, name).toMatch(/usePicture\(\{|useYouAvatar\(\{/);
      expect(s, name).toMatch(/<PictureCoin\b/);
    }
    for (const path of ["app/you/page.tsx", "app/settings/account/page.tsx"]) expect(src(path), path).toMatch(/useYouAvatar\(\{/);
  });

  it("no surface reads the choice, the photo or the ledger for a picture by itself", () => {
    for (const [name, path] of Object.entries({ ...SURFACES, youPage: "app/you/page.tsx", todayPage: "app/page.tsx" })) {
      const s = src(path);
      expect(s, name).not.toMatch(/fetchAvatar|heldAvatar|adoptAccountPose|readPrefs\(\)\.pose|fetchWholeLedger|equipped_pose/);
      expect(s, name).not.toMatch(/PoseAvatar|YouDemos|you-avatar"|demos-onboard-/);
    }
  });

  it("the hook saves a choice the way the worn pose always was, and a pose never deletes the photo", () => {
    const hook = src("components/picture/usePicture.tsx");
    expect(hook).toMatch(/wearPose\(row, updateEquippedPose\)/);
    expect(hook).toMatch(/adoptAccountPose\(p\.equipped_pose\)/);
    // Only "Remove photo" removes it: choosing never reaches removeAvatar.
    const choose = hook.slice(hook.indexOf("function choose("), hook.indexOf("async function keep("));
    expect(choose).not.toMatch(/removeAvatar/);
    expect(hook.match(/removeAvatar\(\)/g)?.length).toBe(1);
    // A saved photo is the latest choice.
    const keep = hook.slice(hook.indexOf("async function keep("), hook.indexOf("async function removePhoto("));
    expect(keep.indexOf("uploadAvatar(")).toBeLessThan(keep.indexOf("wear(PHOTO)"));
  });

  it("both open the same sheet, and a photo is picked in one place", () => {
    expect(src("components/you/Avatar.tsx")).toMatch(/<PictureSheet state=\{state\}/);
    // The photo is picked through #485's one picker, never a second.
    for (const path of ["components/picture/PictureChoices.tsx", "components/settings/Them.tsx", "components/you/Avatar.tsx"]) expect(src(path), path).not.toMatch(/type="file"/);
    expect(src("components/picture/usePicture.tsx").match(/type="file"/g)?.length).toBe(1);
  });
});

/*
 * A photo whose link will not load (#488 review). The link is signed for
 * an hour and held for the visit: a phone left open past it drew the dead
 * link on the next mount, read again, kept the dead one (`samePhoto`: the
 * new link names the same photo), and every coin, Today's corner first,
 * stayed an empty circle. The same happened to a photo removed on another
 * phone, and to a storage outage.
 */
describe("a photo that will not load", () => {
  const DEAD = "https://x.supabase.co/storage/v1/object/sign/avatars/u1/1.webp?token=old";
  const none = new Set<string>();

  it("asks once more for a fresh link, then draws the initial, never an empty coin", () => {
    // First failure: the link is forgotten and read again.
    expect(afterBrokenPhoto(DEAD, DEAD, none)).toEqual({ photo: undefined, refetch: true });
    // The same photo failing again (its fresh link too): no photo, so the initial.
    const retried = new Set([photoPath(DEAD)]);
    const fresh = DEAD.replace("token=old", "token=new");
    expect(afterBrokenPhoto(fresh, fresh, retried)).toEqual({ photo: null, refetch: false });
    expect(resolvePicture({ choice: PHOTO, photo: null, owned: owns(), letter: "T", nameKnown: true })).toEqual({ kind: "initial", letter: "T" });
    expect(photoPath(fresh)).toBe(photoPath(DEAD));
  });

  it("changes nothing for a link no longer drawn, a second coin's report, or the phone's own copy", () => {
    expect(afterBrokenPhoto(URL_A, DEAD, none)).toEqual({ photo: URL_A, refetch: false });
    expect(afterBrokenPhoto(undefined, DEAD, none)).toEqual({ photo: undefined, refetch: false });
    expect(afterBrokenPhoto(null, DEAD, none)).toEqual({ photo: null, refetch: false });
    expect(afterBrokenPhoto("blob:http://x/1", "blob:http://x/1", none)).toEqual({ photo: "blob:http://x/1", refetch: false });
  });

  it("is heard from any coin by the hook that drew it", () => {
    const heard: string[] = [];
    const stop = onPhotoBroke((url) => heard.push(url));
    photoBroke(DEAD);
    stop();
    photoBroke(URL_A);
    expect(heard).toEqual([DEAD]);
    const strip = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    // The coin reports a photo's error: it is the only picture in it that is fetched.
    const coin = strip("components/picture/PictureCoin.tsx");
    expect(coin).toMatch(/onError=\{\(\) => photoBroke\(url\)\}/);
    expect(coin.match(/<img/g)).toHaveLength(1);
    const hook = strip("components/picture/usePicture.tsx");
    expect(hook).toMatch(/onPhotoBroke\(\(url\) => \{/);
    expect(hook).toMatch(/afterBrokenPhoto\(photoNow\.current, url, retried\.current\)/);
    expect(hook).toMatch(/if \(next\.refetch\) \{\s*retried\.current\.add\(photoPath\(url\)\);\s*readPhoto\(\);/);
  });
});

const bare = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/* The photo's saving moved whole into the one picture's hook (#488),
   components/picture/usePicture.tsx; its failed line into
   components/picture/PictureChoices.tsx's PictureProblem. */
describe("the photo's coin while it saves", () => {
  it("draws the square the phone made, never the camera's original", () => {
    const hook = bare("components/picture/usePicture.tsx");
    const keep = hook.slice(hook.indexOf("async function keep("), hook.indexOf("async function removePhoto("));
    expect(keep).toMatch(/picture = await makeAvatar\(file\)/);
    expect(keep).toMatch(/setLocal\(URL\.createObjectURL\(picture\.blob\)\)/);
    expect(keep).toMatch(/await uploadAvatar\(picture\)/);
    expect(keep).not.toMatch(/createObjectURL\(file\)/);
    // The made square is drawn before it is sent.
    expect(keep.indexOf("setLocal(")).toBeLessThan(keep.indexOf("uploadAvatar("));
  });

  it("puts under a failed line only the door avatarRetry names, its own words on it", () => {
    const hook = bare("components/picture/usePicture.tsx");
    const line = bare("components/picture/PictureChoices.tsx");
    expect(hook).toMatch(/const door = error \? avatarRetry\(error\) : null;/);
    expect(hook).toMatch(/const retry = door \? \{ label: door\.label, run: does\[door\.does\] \} : null;/);
    expect(line).toMatch(/\{state\.retry \? <>\{" "\}<button type="button" onClick=\{state\.retry\.run\}/);
    expect(line).toMatch(/\{state\.retry\.label\}/);
    expect(line).not.toMatch(/>\s*Try again\s*</);
  });
});
