"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { PictureCoin } from "@/components/picture/PictureCoin";
import { PictureProblem, PictureSheet } from "@/components/picture/PictureChoices";
import { usePicture } from "@/components/picture/usePicture";
import { TapTick } from "@/components/ui/TapTick";
import { PICTURE_COPY, lipOf } from "@/lib/picture";

/**
 * Their picture where it is as good as a page's title: on You, and in Settings' Your
 * account (#485, one picture since #488). It is the coin every surface draws
 * (components/picture/usePicture.tsx), and here it is a key: press it and the pictures
 * they can wear come up on a sheet. A photo they pick is on it at once, half there with
 * three dots over it while it is on its way; one that does not get through is taken off
 * again, and `problem` says why.
 *
 * A hook, because its three parts stand in three places. `problem` is null, or words for
 * the line under the name to say instead of what it says: nothing moves for it.
 */
export function useYouAvatar({ name, nameKnown, size = 72 }: { name: string | null; nameKnown: boolean; /** px */ size?: number }): { coin: ReactNode; problem: ReactNode; sheet: ReactNode } {
  const state = usePicture({ name, nameKnown, choices: true });
  const [open, setOpen] = useState(false);
  return {
    coin: (
      <>
        <button type="button" data-look="avatar" data-press="" className="coin-key" style={{ "--lip": lipOf(state.picture) } as CSSProperties} aria-label={PICTURE_COPY.change} aria-haspopup="dialog" aria-busy={state.saving || undefined} onClick={() => setOpen(true)}>
          <PictureCoin picture={state.picture} size={size} />
          {state.saving ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : <TapTick moment="tap" />}
        </button>
        {state.input}
      </>
    ),
    problem: state.error ? <PictureProblem state={state} /> : null,
    sheet: open ? <PictureSheet state={state} onClose={() => setOpen(false)} /> : null,
  };
}
