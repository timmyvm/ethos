/**
 * One picture of the person (#488): the rules, with no React and no
 * network.
 *
 * A person has one picture, picked in one place, and every surface that
 * shows a picture of them draws it from here: You, and Settings' index
 * and its Profile.
 *
 * A picture is one of:
 *  - **your photo**, kept in the private `avatars` bucket (#485);
 *  - **Demos in a pose you own**: Hello for everyone, and each pose the
 *    coin ledger proves was bought (`ownedFrom`), his head and shoulders
 *    in a coin (`DRAWN`), never a full figure in a 44pt circle;
 *  - **your initial**, on the label of a record (a blank label before
 *    there is a name).
 *
 * **Where the choice lives.** In the column that held the worn pose,
 * `profiles.equipped_pose` (0007; text, 40 at most since 0030), saved the
 * way a pose always was: on the phone at once (`prefs.pose`), marked
 * pending, then on the account (lib/pose-save.ts `wearPose`), the
 * account's answer winning once it lands (`adoptAccountPose`). It holds
 * a pose's Shop id, or one of PHOTO, INITIAL and HELLO, or null for no
 * choice made. No migration: the words fit the column.
 *
 * **Which wins when both exist.** The latest choice. Saving a photo
 * chooses it; choosing a pose (or Hello, or the initial) shows that and
 * leaves the photo where it is, one tap away in the same list; only
 * "Remove photo" removes it. A choice of a pose never deletes a photo.
 *
 * **With no choice** (null, an old account, a pose the ledger cannot
 * prove): the photo if there is one, else the initial. Not Demos's
 * Hello: he is on your picture only when you put him there (#485).
 */

import type { DemosPose } from "@/components/demos/rig";
import { itemById, POSE_STAGE, type StagePose } from "./shop";

/** The stored choice for "my photo". */
export const PHOTO = "photo";
/** The stored choice for "my initial". */
export const INITIAL = "initial";
/** The stored choice for Demos's hello, the pose every account owns. */
export const HELLO = "hello";

/** A Demos pose a picture can draw: his hello, or one the Shop sells. */
type PicturePose = StagePose | typeof HELLO;

/** What a picture of the person draws. */
export type Picture =
  | { kind: "photo"; url: string }
  | { kind: "pose"; id: string; pose: PicturePose }
  /** The name's first letter, on a record's label; null leaves the label blank. */
  | { kind: "initial"; letter: string | null }
  /** Not read yet: the coin holds its place with nothing in it. */
  | { kind: "unknown" };

/** A row in the list of choices: PHOTO, INITIAL, HELLO, or a pose's Shop id. */
export type PictureRow = string;

/** A paid pose's Shop id (`pose_speaking` and the rest). */
export function isPaidPose(id: string | null | undefined): id is string {
  return !!id && id in POSE_STAGE;
}

export interface PictureInput {
  /** The stored choice: undefined until read, null for none. */
  choice: string | null | undefined;
  /** The photo's link: undefined until read, null for none. */
  photo: string | null | undefined;
  /** The paid poses the ledger proves; null while it is unread or failed (the choice is trusted). */
  owned: ReadonlySet<string> | null;
  /** The name's first letter, or null with no name. */
  letter: string | null;
  /** Whether the name has been read: the initial waits for it, so a letter never takes a blank record's place. */
  nameKnown: boolean;
}

/**
 * The picture to draw. A paid pose stands until the ledger is read (the
 * device's copy paints first, as the pose always did, so a bought pose
 * never flashes the initial), and once read only what it proves.
 */
export function resolvePicture({ choice, photo, owned, letter, nameKnown }: PictureInput): Picture {
  if (choice === undefined) return { kind: "unknown" };
  if (isPaidPose(choice) && (owned === null || owned.has(choice))) {
    return { kind: "pose", id: choice, pose: POSE_STAGE[choice] };
  }
  if (choice === HELLO) return { kind: "pose", id: HELLO, pose: HELLO };
  if (choice !== INITIAL) {
    // PHOTO, nothing chosen, or a pose the ledger cannot prove: the photo if there is one.
    if (photo === undefined) return { kind: "unknown" };
    if (photo) return { kind: "photo", url: photo };
  }
  return nameKnown ? { kind: "initial", letter } : { kind: "unknown" };
}

/** Whether drawing this choice could need the photo: every choice but a Demos or the initial. */
export function needsPhoto(choice: string | null | undefined, owned: ReadonlySet<string> | null): boolean {
  if (choice === HELLO || choice === INITIAL) return false;
  if (isPaidPose(choice)) return owned !== null && !owned.has(choice);
  return true;
}

/** Whether drawing this choice needs the ledger: only a paid pose has to be proved. */
export function needsLedger(choice: string | null | undefined): boolean {
  return isPaidPose(choice);
}

/**
 * What the photo becomes when its link will not load in a coin (the
 * img's error). A link is signed for an hour and held for the visit, so
 * a phone left open draws a dead one on its next mount, and reading
 * again cannot fix it alone: the new link names the same stored photo,
 * and `samePhoto` keeps the one already drawn. So the first failure of a
 * photo forgets the link and asks again (`refetch`); a second failure of
 * the same photo draws as no photo, the initial in its place, never an
 * empty circle. A link that is not the one drawn (already replaced, or
 * reported by a second coin) and the phone's own copy change nothing.
 */
export function afterBrokenPhoto(
  drawn: string | null | undefined,
  broken: string,
  retried: ReadonlySet<string>
): { photo: string | null | undefined; refetch: boolean } {
  if (broken.startsWith("blob:") || drawn !== broken) return { photo: drawn, refetch: false };
  return retried.has(photoPath(broken)) ? { photo: null, refetch: false } : { photo: undefined, refetch: true };
}

/** A photo's stored path, without the signature that changes on every read. */
export function photoPath(url: string): string {
  return url.split("?")[0];
}

/** The row a list of choices checks: the picture on screen, named as a choice. Null while unknown. */
export function pictureRow(picture: Picture): PictureRow | null {
  switch (picture.kind) {
    case "photo":
      return PHOTO;
    case "pose":
      return picture.id;
    case "initial":
      return INITIAL;
    default:
      return null;
  }
}

/**
 * The choices, in order: your photo (when there is one), your initial,
 * Hello, then each pose the ledger proves, in the Shop's order. While the
 * ledger is unread the pose on screen stands in the list too, so the
 * picture showing is always a row here.
 */
export function pictureChoices({
  hasPhoto,
  owned,
  shown,
}: {
  hasPhoto: boolean;
  owned: ReadonlySet<string> | null;
  shown: PictureRow | null;
}): PictureRow[] {
  const rows: PictureRow[] = [];
  if (hasPhoto) rows.push(PHOTO);
  rows.push(INITIAL, HELLO);
  for (const id of Object.keys(POSE_STAGE)) {
    if (owned ? owned.has(id) : id === shown) rows.push(id);
  }
  return rows;
}

/**
 * How a picture of Demos is drawn in its coin: which pose of the rig
 * (components/demos/rig.ts), and the ground it stands on. Three of the
 * four are sold for coins, so each has a ground of its own as well as its
 * prop, and they are told apart at 40 pixels (docs/duo/plan.md). A picture
 * is not the page, so these are not the page's colours, and they are the
 * same in both themes. `lip` is the ground in shade, for where the coin is
 * a key.
 */
export const DRAWN: Record<PicturePose, { pose: DemosPose; ground: string; lip: string }> = {
  hello: { pose: "hello", ground: "var(--well)", lip: "var(--edge)" },
  speaking: { pose: "mic", ground: "var(--well)", lip: "var(--edge)" },
  clock: { pose: "clock", ground: "var(--well)", lip: "var(--edge)" },
  celebrate: { pose: "celebrate", ground: "var(--well)", lip: "var(--edge)" },
};

/** And a day off, which is worn by nobody: him asleep on a dark sleeve of its own, on Today's row and in the strip (`art.dayoff`, components/press/art.tsx). */
export const DAY_OFF: { pose: DemosPose; ground: string; lip: string } = { pose: "asleep", ground: "#2a2623", lip: "#4a4038" };

/** What a coin that is a key stands on: its own colour in shade, the record's for a letter, and a plain key's until it is known. */
export function lipOf(picture: Picture): string {
  switch (picture.kind) {
    case "pose":
      return DRAWN[picture.pose].lip;
    case "initial":
      return "var(--sleeve-lip)";
    case "photo":
      return "var(--ink-3)";
    default:
      return "var(--edge)";
  }
}

/** A row's name in the list: what the picture is, in two seconds. */
export function rowName(row: PictureRow, letter: string | null): string {
  if (row === PHOTO) return PICTURE_COPY.photo;
  if (row === INITIAL) return letter ? PICTURE_COPY.initial : PICTURE_COPY.none;
  if (row === HELLO) return "Hello";
  // The Shop's name without "Demos, ": "Talking", "Celebrating".
  const name = itemById(row)?.name.replace(/^Demos,\s*/, "") ?? row;
  return `${name[0].toUpperCase()}${name.slice(1)}`;
}

/** Every string the picture says, in one place (COPY-RULES). */
export const PICTURE_COPY = {
  /** The sheet's title on You, and the coin's name. */
  sheetTitle: "Your picture",
  /** The coin on You: a tap opens the choices. */
  change: "Change your picture",
  photo: "Your photo",
  initial: "Your initial",
  /** The initial's row when there is no name to take a letter from. */
  none: "No picture",
} as const;
