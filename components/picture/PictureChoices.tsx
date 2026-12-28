"use client";

import Link from "next/link";
import { type CSSProperties } from "react";
import { ActionRow } from "@/components/settings/Rows";
import { PictureCoin } from "@/components/picture/PictureCoin";
import { rowPicture, type PictureState } from "@/components/picture/usePicture";
import { art } from "@/components/press/art";
import { Coming } from "@/components/press/Coming";
import { RedRow } from "@/components/ui/Confirm";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { TapTick } from "@/components/ui/TapTick";
import { AVATAR_COPY } from "@/lib/avatar";
import { PHOTO, PICTURE_COPY, rowName, type PictureRow } from "@/lib/picture";
import { POSE_STAGE, itemById } from "@/lib/shop";
import { useRovingRadio } from "@/lib/use-roving-radio";

const SIZE = 72;

/** an empty coin, waiting for a photo */
const Empty = () => (
  <span className="picture-coin" style={{ "--coin": `${SIZE}px` } as CSSProperties} aria-hidden="true">
    <svg viewBox="0 0 72 72" fill="none" stroke="var(--ink-2)" strokeWidth="6" strokeLinecap="round" style={{ display: "block" }}><path d="M36 25v22M25 36h22" /></svg>
  </span>
);

/**
 * Your picture (#488): the six it can be, all of them in colour, each a tile as in the
 * Shop. Pressing one is choosing it, and the sheet closes on it, so what they see next is
 * the picture they picked. What everybody has comes first: a photo of theirs, or an empty
 * coin that asks for one (#485's picker, the only one there is), their initial, and Hello.
 * Then the three the Shop sells: one they have not got has its price under it, and pressing
 * it opens the Shop with that one in the mirror. Where a photo cannot be kept there is no
 * tile for one.
 */
export function PictureSheet({ state, onClose }: { state: PictureState; onClose: () => void }) {
  return (
    <SheetPage id="picture" look="picture-sheet" label={PICTURE_COPY.sheetTitle} title={PICTURE_COPY.sheetTitle} onClose={onClose}>
      <Tiles state={state} onClose={onClose} />
    </SheetPage>
  );
}

/** Inside the sheet, so a pick leaves the way every way out does. */
export function Tiles({ state, onClose }: { state: PictureState; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  const { rows, shown, letter, photo, photos, owned } = state;
  const choose = (row: PictureRow) => { state.choose(row); close(); };
  const pickPhoto = () => { state.pickPhoto(); close(); };
  /* arrow keys move the choice and leave the sheet open; a press picks and closes it */
  const { getItemProps } = useRovingRadio({ values: rows, value: shown, onChange: state.choose });
  const tile = (row: PictureRow) => (
    <button key={row} type="button" role="radio" aria-checked={shown === row} data-picture-row={row} onClick={() => choose(row)} {...getItemProps(rows.indexOf(row))} className="choice tile">
      <PictureCoin picture={rowPicture(row, state)} size={SIZE} dim={row === PHOTO && state.saving} still />
      {/* while the name is unread the initial keeps its own words, so "No picture" never flashes before "Your initial" */}
      <span>{rowName(row, state.nameKnown ? letter : "?")}</span>
      <TapTick moment="select" />
    </button>
  );
  /* one that is there takes this place, so adding a photo moves nothing */
  const add = !photos || photo ? null : photo === undefined
    ? <span key="add" className="choice tile" aria-disabled="true"><PictureCoin picture={{ kind: "unknown" }} size={SIZE} /><span><Skeleton type="" lines={[64]} /></span></span>
    : <button key="add" type="button" onClick={pickPhoto} className="choice tile" data-picture-row="add"><Empty /><span>{AVATAR_COPY.add}</span><TapTick /></button>;
  return (
    <>
      <div className="wardrobe">
        {add}
        <div role="radiogroup" aria-label={PICTURE_COPY.sheetTitle} className="contents">{rows.filter((row) => !(row in POSE_STAGE)).map(tile)}</div>
        {Object.entries(POSE_STAGE).map(([id, pose]) => {
          if (rows.includes(id)) return tile(id);
          const { name, price } = itemById(id)!;
          return (
            <Link key={id} href={`/shop?try=${id}`} prefetch={false} data-picture-row={id} data-locked="" className="choice tile" aria-label={owned ? `${name}, ${price} coins in the Shop` : `${name}, in the Shop`}>
              <PictureCoin picture={{ kind: "pose", id, pose }} size={SIZE} still />
              {/* whether it is theirs is not said until it is known */}
              {owned ? <span className="tile-price"><i>{art.coin}</i>{price}</span> : <span>{rowName(id, letter)}</span>}
              <Coming />
            </Link>
          );
        })}
      </div>
      {photo && photos ? (
        <div className="mt-3">
          <ActionRow label={AVATAR_COPY.choose} onClick={pickPhoto} />
          <RedRow ask={{ title: AVATAR_COPY.removeAsk, line: shown === PHOTO ? AVATAR_COPY.removeWorn : AVATAR_COPY.removeOther, action: "Remove it", onYes: state.removePhoto }}>{AVATAR_COPY.remove}</RedRow>
        </div>
      ) : null}
    </>
  );
}

/** What went wrong with a picture, in one line with its one door (lib/avatar.ts `avatarRetry`). It is words and no paragraph: it stands in the place of the line under their name, on whatever page that is. */
export function PictureProblem({ state }: { state: PictureState }) {
  return (
    <span role="alert" data-look="avatar-error" className="text-bad-ink">
      {state.error}
      {state.retry ? <>{" "}<button type="button" onClick={state.retry.run} className="text-link">{state.retry.label}</button></> : null}
    </span>
  );
}
