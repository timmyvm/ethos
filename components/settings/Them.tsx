"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { PictureCoin } from "@/components/picture/PictureCoin";
import { usePicture } from "@/components/picture/usePicture";
import { Coming } from "@/components/press/Coming";
import { Chevron, PencilIcon, Tick } from "@/components/press/icons";
import { useSecondTap } from "@/components/press/second-tap";
import { still } from "@/components/press/still";
import { Address } from "@/components/settings/Address";
import type { TheirName } from "@/components/settings/useTheirName";
import { ErrorLine } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { NAME_PAGE } from "@/lib/account-gate";
import type { AccountView } from "@/lib/account-settings";
import { MAX_NAME, NAME_OFFLINE, cleanName } from "@/lib/answers";
import { historyMove } from "@/lib/back";
import { CARRIED } from "@/lib/entrances";
import { useOnline } from "@/lib/use-online";

/* ------------------------------------------------- their picture, from one page to the other */

/** Where it was on the page they came from, what shape it was cut to there, and when. It is on both, so it goes from the one place to the other. */
let was: { at: DOMRect; cut: string; when: number } | null = null;
const cutOf = (coin: Element) => getComputedStyle(coin).borderRadius;
const leave = (coin: Element | null | undefined) => { if (coin) was = { at: coin.getBoundingClientRect(), cut: cutOf(coin), when: performance.now() }; };
/** Longer ago than this and the page it was on its way to never came. */
const WAS_MS = 8000;
const GOES_MS = 400;

/** Whatever holds their picture on either page: it comes from where it was, and is remembered as the page goes. On the front page it is a square, to the edges of its key, and on its own a coin, and it turns from the one into the other on the way. */
function useCarried<T extends HTMLElement>() {
  const holds = useRef<T>(null);
  useLayoutEffect(() => {
    const coin = holds.current?.querySelector<HTMLElement>(".picture-coin"), from = was;
    was = null;
    /* a back the phone made has been drawn by the phone already */
    const drawn = historyMove();
    if (coin && from && performance.now() - from.when < WAS_MS && !still() && !(drawn && !drawn.own)) {
      const it = coin.closest<HTMLElement>("button") ?? coin;
      /* where it is at rest, and not where it had got to */
      for (const a of [...it.getAnimations(), ...coin.getAnimations()]) if (a.id === CARRIED) a.cancel();
      const to = coin.getBoundingClientRect(), k = from.at.width / to.width;
      const goes = (el: HTMLElement, frames: Keyframe[]) => {
        const easing = getComputedStyle(document.documentElement).getPropertyValue("--move").trim();
        try { el.animate(frames, { id: CARRIED, duration: GOES_MS, easing }); } catch { el.animate(frames, { id: CARRIED, duration: GOES_MS, easing: "ease-out" }); }
      };
      if (to.width && from.at.width) {
        goes(it, [{ transformOrigin: "0 0", transform: `translate(${from.at.left - to.left}px, ${from.at.top - to.top}px) scale(${k})` }, { transformOrigin: "0 0", transform: "none" }]);
        /* drawn smaller than it is laid out, a corner of so many pixels is smaller too */
        const cut = from.cut.replace(/([\d.]+)px/g, (_, px: string) => `${(Number(px) / k).toFixed(1)}px`);
        if (cut !== cutOf(coin)) goes(coin, [{ borderRadius: cut }, { borderRadius: cutOf(coin) }]);
      }
    }
    return () => leave(coin);
  }, []);
  return holds;
}

/** Its longest word, in letters. A line turns between two words, or after a hyphen, and never inside one, so that is what decides how big they can all be. */
const longest = (words: string) => Math.max(...words.replace(/-/g, "- ").split(/\s+/).map((w) => w.length));

/* ------------------------------------------------------------------ the first key of Settings */

/** An address of more letters than this takes three lines beside their picture, and is a step smaller for it: all of it is there. */
const LONG_ADDRESS = 40;

/**
 * Who this is, and the door to the page about them: their picture to the edges of a square of
 * ink, what they are called and what they sign in with, on one key, as the week's boss is on
 * Today (components/home/Row.tsx `BossKey`). Somebody with no account yet has a record with
 * nothing on its label, and it opens the page where they write on it.
 */
export function Them({ who, account, email, recorded }: { who: TheirName; account: AccountView | undefined; /** what this phone knows of it before the server has said */ email: string | null; /** there is a recording to put a name on */ recorded: boolean }) {
  const nobody = !!account && account.kind !== "account";
  const picture = usePicture({ name: who.name, nameKnown: who.known || who.profile === "failed" });
  const holds = useCarried<HTMLAnchorElement>();
  const second = useSecondTap();
  const href = !nobody ? "/settings/account" : recorded ? `${NAME_PAGE}?next=/settings` : "/signup?next=/settings";
  /* with no name to say, it says what the page is */
  const title = nobody ? "Create an account" : who.name ?? (who.known || who.profile === "failed" ? "Your account" : null);
  const line = nobody ? "So your recording opens anywhere." : account?.guestLogin ? "Guest login" : email ? <Address>{email}</Address> : null;
  return (
    <Link ref={holds} href={href} className="choice them" data-look="settings-them" onClick={(e) => { if (second(e)) e.preventDefault(); }}>
      <span className="them-cover" data-dark=""><PictureCoin picture={nobody ? { kind: "initial", letter: null } : picture.picture} size={92} still /></span>
      <span className="them-words" style={{ "--w": longest(title ?? "") } as CSSProperties}>
        <b>{title ?? <Skeleton type="" lines={[112]} />}</b>
        <small data-long={email && line && !account?.guestLogin && email.length > LONG_ADDRESS ? "" : undefined}>{line ?? <Skeleton type="" lines={[168]} />}</small>
      </span>
      <Chevron className="flex-none" />
      <Coming />
    </Link>
  );
}

/* ------------------------------------------------------------- the top of the page about them */

/** How long "Saved" stands where the line was. */
const SAID_MS = 2200;

/**
 * Their picture and their name, as big as the title of any page, because it is this one's.
 * The name is somewhere to write: press it and type. It is kept when they are done, which
 * is Return or a press anywhere else, and the line under it says so. One that did not get
 * through stays as it was typed, says why, and is kept by itself when the signal is back.
 */
export function TheirFace({ who, heading, coin, problem }: { who: TheirName; /** the page's own heading (components/ui/ScreenHeader.tsx `around`): the name is what is seen */ heading: ReactNode; coin: ReactNode; /** a photo that did not save says so in the place of the line under the name */ problem?: ReactNode }) {
  const holds = useCarried<HTMLDivElement>();
  return (
    <div ref={holds} className="me">
      {coin}
      <div className="me-named">
        <span className="me-heading">{heading}</span>
        {who.known ? <Name who={who} problem={problem} />
          : who.profile === "failed" ? <ErrorLine onRetry={who.again}>Your name didn’t load.</ErrorLine>
          : <span className="me-name"><Skeleton type="" lines={[140]} /></span>}
      </div>
    </div>
  );
}

function Name({ who, problem }: { who: TheirName; problem?: ReactNode }) {
  const [draft, setDraft] = useState(who.name ?? "");
  const [writing, setWriting] = useState(false);
  const [state, setState] = useState<"rest" | "saving" | "saved" | "failed">("rest");
  const field = useRef<HTMLTextAreaElement>(null);
  const online = useOnline();
  const next = cleanName(draft), changed = next !== who.name;

  /* the account's own has landed over what this phone knew, and nobody is in the middle of writing another */
  useEffect(() => { if (!writing && state === "rest") setDraft(who.name ?? ""); }, [who.name]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (state !== "saved") return;
    const id = window.setTimeout(() => setState("rest"), SAID_MS);
    return () => window.clearTimeout(id);
  }, [state]);

  const keep = async () => {
    if (!changed) { setDraft(who.name ?? ""); return setState("rest"); }
    if (!online) return setState("failed");
    setState("saving");
    const kept = await who.keep(next);
    if (kept) setDraft(next ?? "");
    setState(kept ? "saved" : "failed");
  };
  /* the signal is back, and there is one that never got through */
  const wasOnline = useRef(online);
  useEffect(() => {
    if (online && !wasOnline.current && state === "failed") void keep();
    wasOnline.current = online;
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); field.current?.blur(); }
    else if (e.key === "Escape") { setDraft(who.name ?? ""); setState("rest"); window.requestAnimationFrame(() => field.current?.blur()); }
  };
  return (
    <>
      <label className="me-name" data-writing={writing ? "" : undefined} style={{ "--w": longest(draft || "Your name") } as CSSProperties}>
        <span className="sr-only">Your name</span>
        {/* As tall as what is in it, with the pencil after the last word: the same words, behind the ones that are typed. */}
        <span aria-hidden="true"><span>{draft || "Your name"}</span>{"\u2060"}<PencilIcon /></span>
        <textarea
          ref={field}
          name="displayName"
          rows={1}
          placeholder="Your name"
          autoComplete="nickname"
          autoCapitalize="words"
          autoCorrect="off"
          enterKeyHint="done"
          spellCheck={false}
          maxLength={MAX_NAME}
          value={draft}
          onChange={(e) => { setDraft(e.target.value.replace(/\s*\n\s*/g, " ")); setState("rest"); }}
          onFocus={() => setWriting(true)}
          onBlur={() => { setWriting(false); void keep(); }}
          onKeyDown={onKeyDown}
        />
      </label>
      <p role="status" className="me-line" data-wrong={state === "failed" ? "" : undefined}>
        {state === "failed" ? (online ? <>That didn’t save. <button type="button" className="text-link" onClick={() => void keep()}>Try again</button></> : NAME_OFFLINE)
          : state === "saved" ? <span className="rise me-saved"><Tick size={14} />Saved</span>
          : problem}
      </p>
    </>
  );
}
