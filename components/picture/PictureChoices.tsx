"use client";

import type { CSSProperties } from "react";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { TapTick } from "@/components/ui/TapTick";
import { ActionRow, LinkRow } from "@/components/settings/Rows";
import { PictureCoin } from "@/components/picture/PictureCoin";
import { rowPicture, type PictureState } from "@/components/picture/usePicture";
import { AVATAR_COPY } from "@/lib/avatar";
import { PHOTO, PICTURE_COPY, rowName, type PictureRow } from "@/lib/picture";
import { POSE_STAGE } from "@/lib/shop";
import { useRovingRadio } from "@/lib/use-roving-radio";

const SIZE = 72;

/** an empty coin, waiting for a photo */
const Empty = () => (
  <span className="picture-coin" style={{ "--coin": `${SIZE}px`, background: "var(--go-tint)" } as CSSProperties} aria-hidden="true">
    <svg viewBox="0 0 72 72" fill="none" stroke="var(--go)" strokeWidth="6" strokeLinecap="round" style={{ display: "block" }}><path d="M36 24v24M24 36h24" /></svg>
  </span>
);

/**
 * The choices of a picture (#488): six pictures in two rows, each one a key, and
 * the one they wear has changed colour. Over, what everybody has: a photo of
 * theirs or an empty coin that asks for one (#485's picker, the only one), their
 * initial, and Hello. Under, the three the Shop sells. One they have not bought
 * is where it will be, down and grey, and the line under the six says where to
 * get it.
 *
 * The same choices stand in Settings' Profile and on the sheet the coin on You
 * opens, so both doors set one thing. `onPicked` runs after a picture is chosen
 * or the picker opens: the sheet closes on it, and what goes wrong is said by the
 * coin it was for. The Profile page stays, so there it is said here, right under
 * the six.
 */
export function PictureChoices({ state, onPicked }: { state: PictureState; onPicked?: () => void }) {
  const { rows, shown, letter, photo } = state;
  const pick = (row: PictureRow) => {
    state.choose(row);
    onPicked?.();
  };
  const pickPhoto = () => {
    state.pickPhoto();
    onPicked?.();
  };
  // Arrow keys move the choice and leave the sheet open; a press picks and closes it.
  const { getItemProps } = useRovingRadio({ values: rows, value: shown, onChange: state.choose });
  const tile = (row: PictureRow) => (
    <button key={row} type="button" role="radio" aria-checked={shown === row} data-picture-row={row} data-tile="" onClick={() => pick(row)} {...getItemProps(rows.indexOf(row))} className="choice">
      <PictureCoin picture={rowPicture(row, state)} size={SIZE} dim={row === PHOTO && state.saving} />
      {/* While the name is unread the initial keeps its own words, so "No picture" never flashes before "Your initial". */}
      <span>{rowName(row, state.nameKnown ? letter : "?")}</span>
      <TapTick moment="select" />
    </button>
  );
  const sold = Object.entries(POSE_STAGE);
  return (
    <>
      <div className="picture-grid">
        {/* one that is there takes this place, so adding a photo moves nothing */}
        {photo ? null : <button type="button" data-tile="" onClick={pickPhoto} disabled={photo === undefined} className="choice">{photo === undefined ? <PictureCoin picture={{ kind: "unknown" }} size={SIZE} /> : <Empty />}<span>{AVATAR_COPY.add}</span>{photo === undefined ? null : <TapTick />}</button>}
        <div role="radiogroup" aria-label={PICTURE_COPY.sheetTitle} className="contents">
          {rows.filter((row) => !(row in POSE_STAGE)).map(tile)}
          {/* Not theirs, or not known yet: then there is nothing in the coin, and nothing is said about it. */}
          {sold.map(([id, pose]) => rows.includes(id) ? tile(id) : (
            <button key={id} type="button" role="radio" aria-checked={false} disabled data-picture-row={id} data-tile="" className="choice">
              <PictureCoin picture={state.owned ? { kind: "pose", id, pose } : { kind: "unknown" }} size={SIZE} still />
              <span>{rowName(id, letter)}</span>
            </button>
          ))}
        </div>
      </div>
      {onPicked ? null : <PictureProblem state={state} className="pb-3" />}
      {photo ? <ActionRow label={AVATAR_COPY.choose} onClick={pickPhoto} /> : null}
      {state.owned && sold.some(([id]) => !rows.includes(id)) ? <LinkRow href="/shop" label={PICTURE_COPY.shop} /> : null}
      {/* the one red word is last */}
      {photo ? (
        <ActionRow
          label={AVATAR_COPY.remove}
          tone="destructive"
          onClick={() => {
            state.removePhoto();
            onPicked?.();
          }}
        />
      ) : null}
    </>
  );
}

/** What went wrong with a picture, under it: the photo's own line with its one door (lib/avatar.ts `avatarRetry`), or a choice that did not reach the account. */
export function PictureProblem({ state, className = "mt-2" }: { state: PictureState; className?: string }) {
  if (!state.error) return null;
  return (
    <p role="alert" data-look="avatar-error" className={`${className} text-caption text-ink-2`}>
      {state.error}
      {state.retry ? <>{" "}<button type="button" onClick={state.retry.run} className="text-link">{state.retry.label}</button></> : null}
    </p>
  );
}

/** The choices on a sheet: what the coin on You opens. A pick closes it, so what they see next is the picture they picked. */
export function PictureSheet({ state, onClose }: { state: PictureState; onClose: () => void }) {
  return (
    <Overlay label={PICTURE_COPY.sheetTitle} onClose={onClose} className="w-full max-w-[var(--app)]">
      <div data-look="picture-sheet" className="max-h-[92dvh] w-full max-w-[var(--app)] overflow-y-auto overscroll-contain rounded-t-sheet bg-ground px-4 pb-[max(1rem,var(--safe-b))]">
        <SheetHead onClose={onClose} title={PICTURE_COPY.sheetTitle} />
        <SheetChoices state={state} onClose={onClose} />
      </div>
    </Overlay>
  );
}

/** Inside the sheet, so a pick leaves the way every way out does: the sheet's own exit. */
function SheetChoices({ state, onClose }: { state: PictureState; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return (
    <div className="mt-4">
      <PictureChoices state={state} onPicked={close} />
    </div>
  );
}
