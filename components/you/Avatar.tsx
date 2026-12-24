"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { PictureCoin } from "@/components/picture/PictureCoin";
import { PictureProblem, PictureSheet } from "@/components/picture/PictureChoices";
import { usePicture } from "@/components/picture/usePicture";
import { TapTick } from "@/components/ui/TapTick";
import { PICTURE_COPY, lipOf } from "@/lib/picture";

/**
 * Your picture on You (#485, one picture since #488): the coin every surface
 * draws (components/picture/usePicture.tsx), and here it is a key. Press it and
 * the pictures you can wear come up on a sheet, the same ones Settings' Profile
 * lists. A photo you pick shows at once, dimmed, while it saves.
 *
 * A hook, because its three parts stand in three places: the coin, a failure's
 * line under it, and the sheet over the page.
 */
export function useYouAvatar({ name, nameKnown, size = 72 }: { name: string | null; nameKnown: boolean; /** px */ size?: number }): { coin: ReactNode; problem: ReactNode; sheet: ReactNode } {
  const state = usePicture({ name, nameKnown, choices: true });
  const [open, setOpen] = useState(false);
  return {
    coin: (
      <>
        <button type="button" data-look="avatar" data-press="" className="coin-key" style={{ "--lip": lipOf(state.picture) } as CSSProperties} aria-label={PICTURE_COPY.change} aria-haspopup="dialog" aria-busy={state.saving || undefined} onClick={() => setOpen(true)}>
          <PictureCoin picture={state.picture} size={size} dim={state.saving} />
          <TapTick moment="tap" />
        </button>
        {state.input}
      </>
    ),
    problem: <PictureProblem state={state} />,
    sheet: open ? <PictureSheet state={state} onClose={() => setOpen(false)} /> : null,
  };
}
