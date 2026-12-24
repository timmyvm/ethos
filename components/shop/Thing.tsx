"use client";

import { Fragment, useState, type ReactNode } from "react";
import { art } from "@/components/press/art";
import { Tick } from "@/components/press/icons";
import { Key } from "@/components/press/Key";
import { PictureRow } from "@/components/press/PictureKey";
import { ItemArt } from "@/components/shop/ItemArt";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { BUY_OFFLINE, buyWords, type ShopItem, type Stands } from "@/lib/shop";
import { useOnline } from "@/lib/use-online";

/** A line of two sentences breaks between them where there is not room for both. */
const Said = ({ words }: { words: string }) => (words.match(/[^.]+\.?/g) ?? [words]).map((s, i) => <Fragment key={i}>{i ? " " : ""}<span className="inline-block">{s.trim()}</span></Fragment>);

/** A price, as it stands on a key: the coin, and how many. */
const Price = ({ n }: { n: number }) => <><span className="price-coin" aria-hidden="true">{art.coin}</span>{n}</>;

/**
 * One thing in the Shop: what it looks like, what it is, and one small key that has
 * the whole of where it stands on it (lib/shop.ts `stands`): what it costs; the same
 * key, down, and how far off it is; Wear it; and Worn, down, because it is on.
 */
export function Thing({ item, state, got, wrong, onBuy, onWear }: {
  item: ShopItem;
  /** null while their coins are being read: what it is is known, and only its key is on the way */
  state: Stands | null;
  /** what it says when it has just been got, and its picture and its key land with it */
  got: string | null;
  /** what went wrong with it, said where its line was */
  wrong: string | null;
  onBuy: () => void;
  onWear: () => void;
}) {
  const news = got !== null;
  return (
    <li data-item={item.id} data-state={state?.is}>
      <PictureRow
        size={72}
        art={<span key={got ?? "is"} className={`block ${news ? "land" : ""}`}><ItemArt id={item.id} size={72} /></span>}
        title={item.name}
        line={wrong ? <span role="alert" className="text-ink"><Said words={wrong} /></span> : news ? <span className="text-good-ink"><Said words={got} /></span> : <Said words={state?.line ?? item.blurb} />}
        className="thing"
        end={<span key={got ?? "is"} className={`thing-key ${news ? "land" : ""}`}><ItemKey item={item} state={state} onBuy={onBuy} onWear={onWear} /></span>}
      />
    </li>
  );
}

function ItemKey({ item, state, onBuy, onWear }: { item: ShopItem; state: Stands | null; onBuy: () => void; onWear: () => void }): ReactNode {
  if (!state) return <Skeleton className="h-10 w-[74px]" />;
  switch (state.is) {
    case "buy": return <Key tone="plain" size="s" aria-haspopup="dialog" aria-label={`${item.name}, ${item.price} coins`} onClick={onBuy}><Price n={item.price} /></Key>;
    case "wear": return <Key tone="plain" size="s" felt="toggle" aria-label={`Wear it: ${item.name}`} onClick={onWear}>Wear it</Key>;
    case "worn": return <Key tone="plain" size="s" disabled data-worn="" aria-label={`${item.name}, worn`}><Tick size={13} />Worn</Key>;
    case "unread": return <Key tone="plain" size="s" disabled aria-label={`${item.name}, ${item.price} coins`}><Price n={item.price} /></Key>;
    default: return <><Key tone="plain" size="s" disabled aria-label={`${item.name}, ${item.price} coins. ${state.off}`}><Price n={item.price} /></Key><small aria-hidden="true">{state.off}</small></>;
  }
}

/**
 * Coins that are spent stay spent, so it is asked once, close up: the thing itself,
 * what happens when it is theirs, and what is left after. It says it did not go
 * through right over the key, and the key comes back up. With no network there is
 * nothing to press: it says why, and the key comes up with the connection.
 */
export function BuySheet({ item, coins, held, onBuy, onClose }: { item: ShopItem; coins: number; /** freezes they have */ held: number | null; /** null when it is theirs, else what went wrong */ onBuy: () => Promise<string | null>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const online = useOnline();
  const over = busy || online ? wrong : BUY_OFFLINE;
  const buy = async () => {
    setBusy(true);
    setWrong(null);
    const answer = await onBuy();
    setBusy(false);
    setWrong(answer);
    return answer === null;
  };
  const say = buyWords(item, coins, held);
  return (
    <SheetPage id={item.id} look="buy-sheet" label={item.name} title={item.name} cross={false} toEnd={over !== null} onClose={onClose} foot={<BuyKeys price={item.price} busy={busy} off={!online && !busy} onBuy={buy} onClose={onClose} />}>
      <p className="text-body text-ink-2">{say.what}</p>
      <span className="thing-close-up"><ItemArt id={item.id} size={148} /></span>
      <p className="text-body">{say.cost}</p>
      {over ? <p role="alert" className="mt-3 text-row text-pretty">{over}</p> : null}
    </SheetPage>
  );
}

/** Inside the sheet, so both ways out are its own way out. */
function BuyKeys({ price, busy, off, onBuy, onClose }: { price: number; busy: boolean; /** no network */ off: boolean; onBuy: () => Promise<boolean>; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return (
    <>
      <Key busy={busy} disabled={off} onClick={() => void onBuy().then((over) => { if (over) close(); })}>Buy it for {price} coins</Key>
      <Key tone="quiet" disabled={busy} onClick={close}>Not now</Key>
    </>
  );
}
