"use client";

import { art } from "@/components/press/art";
import { Tick } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { ItemArt } from "@/components/shop/ItemArt";
import { TapTick } from "@/components/ui/TapTick";
import type { ShopItem } from "@/lib/shop";
import { useRovingRadio } from "@/lib/use-roving-radio";

/** One that was half under the mirror or the key as it was pressed comes out from there. */
const shown = (tile: HTMLElement) => tile.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" });

/**
 * What there is, four across under the mirror: each is the thing by itself and what it
 * costs, or a tick once there is nothing left of it to get. Pressing one puts it on him, and
 * costs nothing. While their coins are read the things are there and what is under them is
 * not, because it may be a tick; and nothing can be pressed yet.
 */
export function Tiles({ things, on, mine, just, onTry }: {
  things: readonly ShopItem[];
  /** the one that is on, or null while their coins are read */
  on: ShopItem | null;
  /** whether it is theirs */
  mine: (item: ShopItem) => boolean;
  /** the one they got a moment ago: its tick lands */
  just: string | null;
  onTry: (item: ShopItem) => void;
}) {
  const { getItemProps } = useRovingRadio({ values: things, value: on, onChange: onTry });
  return (
    <div role="radiogroup" aria-label="Try one on" aria-busy={on ? undefined : true} className="tiles">
      {things.map((item, i) => {
        const has = mine(item);
        return on ? (
          <button key={item.id} type="button" role="radio" aria-checked={on === item} aria-label={`${item.name}, ${has ? "yours" : `${item.price} coins`}`} data-item={item.id} data-mine={has ? "" : undefined} className="choice tile" onClick={(e) => { onTry(item); shown(e.currentTarget); }} {...getItemProps(i)}>
            {/* pictures of things, and only he in the mirror is here himself */}
            <ItemArt id={item.id} />
            <span className="tile-price">{has ? <span className={just === item.id ? "land" : undefined}><Tick size={16} /></span> : <><i>{art.coin}</i>{item.price}</>}</span>
            <TapTick moment="select" />
          </button>
        ) : (
          <span key={item.id} className="choice tile" data-waits=""><ItemArt id={item.id} /><span className="tile-price">&nbsp;</span></span>
        );
      })}
    </div>
  );
}
