"use client";

import { useRef } from "react";
import { useMoment, useMoments, type Ask } from "@/components/say/useMoments";
import { Player } from "@/components/press/Player";
import { RedRow } from "@/components/ui/Confirm";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { playedLine, type PlayedWord } from "@/lib/player-line";
import { unheard, type Moment } from "@/lib/say-moment";
import type { SayItem, SayRead } from "@/lib/say-store";
import { youOn } from "@/lib/say-view";
import { curly } from "@/lib/typeset";
import { saidIn } from "@/lib/upgrade";

/**
 * One phrase, opened from its row. The better words are its name. Under it is them, saying
 * it: first the way they did, in the sentence they said, with the old words struck and the
 * better ones after them; and then, once they have, the last time they said the better ones,
 * in a sentence of their own. Two of them, named the same way, one over the other in one
 * booth, as the two are on the page that says what he heard (components/result/Heard.tsx):
 * that is what has changed.
 *
 * A recording that cannot be opened is a sentence with nothing to press, and nothing is said
 * about that. Where neither can there is no booth: words that are only read stand on the page.
 */
export function SwapSheet({ item, takes, onClose, onRemove }: { item: SayItem; takes: SayRead["takes"]; onClose: () => void; /** once the sheet has gone */ onRemove: () => void }) {
  const { swap, uses } = item;
  const asks = useRef<Ask[]>([{ key: "old", item, of: "old" }, { key: "new", item, of: "new" }]).current;
  const at = useMoments(takes, asks);
  const last = uses[0];
  const theirs = last ? saidIn(swap.better, takes.get(last.repId)?.transcript ?? "")?.sentence : null;
  const plays = (!!swap.sentence && at.get("old") !== null) || (!!theirs && at.get("new") !== null);
  return (
    <SheetPage id="swap" look="say-sheet" label={swap.better} title={<span className="text-good-ink">{curly(swap.better)}</span>} onClose={onClose}>
      <div data-say-sheet="" className="say-sheet">
        <div className={plays ? "say-both booth" : "say-both"} data-dark={plays ? "" : undefined}>
          {swap.sentence ? <Said when={item.saidOn} moment={at.get("old")} words={unheard(swap.sentence, { phrase: swap.said, better: swap.better })} /> : <p className="say-old"><s>{curly(swap.said)}</s></p>}
          {last && theirs ? <Said now when={last.createdAt} moment={at.get("new")} words={unheard(theirs, { phrase: swap.better })} /> : null}
        </div>
        <TakeOff better={swap.better} onRemove={onRemove} onClose={onClose} />
      </div>
    </SheetPage>
  );
}

/** Them saying it, on a day. Until it is known when each word was said it is the same sentence in the same place, and its key is down. */
function Said({ when, moment, words, now = false }: { when: string; moment: Moment | null | undefined; words: PlayedWord[]; /** it is the better words that were said in it: they are green on its line as they are in its sentence */ now?: boolean }) {
  const sound = useMoment(moment);
  if (moment === null) return <p className="play-words">{words.map((w, i) => <span key={i}>{i ? " " : ""}<span data-kind={w.kind}>{curly(w.text)}</span></span>)}</p>;
  return <Player className={now ? "say-now" : ""} sound={sound} title={youOn(moment?.at ?? when)} words={moment?.words ?? words} bars={moment?.bars ?? playedLine({ seconds: words.length * 0.4, words }).bars.map(() => 0)} />;
}

/** The last row of it. It can be put back until they leave the page, so its key is not a red one. */
function TakeOff({ better, onRemove, onClose }: { better: string; onRemove: () => void; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <RedRow look="say-off" ask={{ title: "Take it off the list?", line: `Your recordings stay as they are. Only “${curly(better)}” goes.`, action: "Take it off", tone: "go", onYes: async () => { onRemove(); close(); return null; } }}>Take it off the list</RedRow>;
}
