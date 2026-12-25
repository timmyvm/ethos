"use client";

import { art } from "@/components/press/art";
import { Tick } from "@/components/press/icons";
import { ItemArt } from "@/components/shop/ItemArt";
import { TapTick } from "@/components/ui/TapTick";
import { SHOP, type ShopItem } from "@/lib/shop";
import { useRovingRadio } from "@/lib/use-roving-radio";

/**
 * The four things under the mirror, side by side: each is what it looks like and what it
 * costs, or a tick once there is nothing left of it to get. Pressing one puts it on, and
 * costs nothing. While their coins are read they are discs, and nothing can be pressed.
 */
export function Tiles({ on, mine, just, onTry }: {
  /** the one that is on, or null while nothing is known */
  on: ShopItem | null;
  /** whether it is theirs */
  mine: (item: ShopItem) => boolean;
  /** the one they got a moment ago: its tick lands */
  just: string | null;
  onTry: (item: ShopItem) => void;
}) {
  const { getItemProps } = useRovingRadio({ values: SHOP, value: on, onChange: onTry });
  return (
    <div role="radiogroup" aria-label="Try one on" aria-busy={on ? undefined : true} className="tiles">
      {SHOP.map((item, i) => {
        const has = mine(item);
        return on ? (
          <button key={item.id} type="button" role="radio" aria-checked={on === item} aria-label={`${item.name}, ${has ? "yours" : `${item.price} coins`}`} data-item={item.id} data-mine={has ? "" : undefined} className="choice tile" onClick={() => onTry(item)} {...getItemProps(i)}>
            {/* pictures of things, and only he in the mirror is here himself */}
            <ItemArt id={item.id} size={56} still />
            <span className="tile-price">{has ? <span className={just === item.id ? "land" : undefined}><Tick size={16} /></span> : <><i>{art.coin}</i>{item.price}</>}</span>
            <TapTick moment="select" />
          </button>
        ) : (
          <span key={item.id} className="choice tile" aria-disabled="true"><span className="tile-disc" /><span className="tile-price">&nbsp;</span></span>
        );
      })}
    </div>
  );
}
