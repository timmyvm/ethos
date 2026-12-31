"use client";

import { useEffect, useRef } from "react";
import { art } from "@/components/press/art";
import { Tick } from "@/components/press/icons";
import { still } from "@/components/press/still";
import { ItemArt } from "@/components/shop/ItemArt";
import { TapTick } from "@/components/ui/TapTick";
import type { ShopItem } from "@/lib/shop";
import { useRovingRadio } from "@/lib/use-roving-radio";

/** One the edge of the phone cuts as it is pressed comes all the way on, and brings the next one with it. */
const shown = (tile: HTMLElement) => tile.scrollIntoView({ block: "nearest", inline: "center", behavior: still() ? "auto" : "smooth" });

/**
 * What there is, on one shelf under his name: it goes off the side of a phone, so he is in
 * view for every one of them, and on a computer it turns at the end of its half. Each is a
 * key: the thing by itself, big, and at its foot what it costs, or a tick once there is
 * nothing left of it to get, on a key that has gone gold. Pressing one puts it on him, and
 * costs nothing, so one their coins do not reach yet is as bright as the rest and its price
 * is as dark: only the coin beside the price is the place for one, drawn as the places for a
 * day off are (app/look/shop.css). While their coins are read the things are there and what
 * is under them is not, because it may be a tick; and nothing can be pressed yet.
 */
export function Tiles({ things, on, mine, far, just, onTry }: {
  things: readonly ShopItem[];
  /** the one that is on, or null while their coins are read */
  on: ShopItem | null;
  /** whether it is theirs */
  mine: (item: ShopItem) => boolean;
  /** whether their coins do not reach it yet */
  far: (item: ShopItem) => boolean;
  /** the one they got a moment ago: its tick lands */
  just: string | null;
  onTry: (item: ShopItem) => void;
}) {
  const { getItemProps } = useRovingRadio({ values: things, value: on, onChange: onTry });
  /* What is on as the Shop opens may be far along the shelf (the one they pressed to get here, or the first their coins reach): it is in the middle of it at once, with no move, so the key that has the ring is one they can see. Only the shelf goes sideways for it, and never the page. */
  const shelf = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    const row = shelf.current, tile = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!row || !tile || opened.current) return;
    opened.current = true;
    if (row.scrollWidth > row.clientWidth) row.scrollLeft += tile.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - tile.offsetWidth) / 2;
  }, [on]);
  return (
    <div ref={shelf} role="radiogroup" aria-label="Try one on" aria-busy={on ? undefined : true} className="tiles" data-no-swipe="">
      {things.map((item, i) => {
        const has = mine(item);
        return on ? (
          <button key={item.id} type="button" role="radio" aria-checked={on === item} aria-label={`${item.name}, ${has ? "yours" : `${item.price} coins`}`} data-item={item.id} data-mine={has ? "" : undefined} data-far={far(item) ? "" : undefined} className="choice tile" onClick={(e) => { onTry(item); shown(e.currentTarget); }} {...getItemProps(i)}>
            {/* pictures of things, and only he in the booth is here himself */}
            <ItemArt id={item.id} />
            <span className="tile-price">{has ? <span className={just === item.id ? "land" : undefined}><Tick size={18} /></span> : <><i>{art.coin}</i>{item.price}</>}</span>
            <TapTick moment="select" />
          </button>
        ) : (
          <span key={item.id} className="choice tile" data-waits=""><ItemArt id={item.id} /><span className="tile-price">&nbsp;</span></span>
        );
      })}
    </div>
  );
}
