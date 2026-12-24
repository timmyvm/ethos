"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BossKey } from "@/components/games/BossKey";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { PictureKey } from "@/components/press/PictureKey";
import { art } from "@/components/press/art";
import { LinkRow } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { bossCardTopic, takeThisWeek } from "@/lib/boss";
import { beatenThisWeek, lastBossIndex } from "@/lib/boss-fight";
import { dayKey } from "@/lib/days";
import { fetchGameRounds, fetchProfile, fetchRepSpine, heldGameRounds, heldPremium, heldSpine, type RepSpine } from "@/lib/client-data";
import { expectDraw, markDrawn } from "@/lib/first-draw";
import { askedIdsFrom, drawFresh, gameById, gameOfTheDay, GAMES, needsPremium, type Game } from "@/lib/games";
import { dayState, hostileKey, lessonIdsNewestFirst, levelFact, MENU, NEEDS_NET, premiumAsk, premiumFact, tomorrowLine, UPLOAD_ROW, type BossWeek, type Fact, type Rounds } from "@/lib/games-menu";
import { restoreHeld } from "@/lib/held";
import { ladderState } from "@/lib/ladder";
import { weekStart } from "@/lib/level";
import { GAMES_LOG_HREF, GAMES_LOG_LABEL } from "@/lib/log-view";
import { repHref } from "@/lib/rep-config";
import { phoneStore } from "@/lib/store";
import { useOnline } from "@/lib/use-online";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";

/**
 * Games: a short column of big keys, each one game. The week's boss first,
 * bigger than the rest and the only orange one; then the ones that are free;
 * then the two that are Premium; and flat under them, because neither is one, a
 * file of their own and their scores. What each says is lib/games-menu.ts.
 *
 *  - Nothing is guessed. The week and the day are the device's, read after
 *    mount; a level, a count or "Premium" is said once it is known, and the
 *    keys never move for it. A press that lands before then waits for it, and
 *    the key stays down: a player with level 2 open must not be sent to level 1.
 *  - Today's free Premium game is first of the two and plays. Once its round is
 *    taken it opens the Premium sheet, as the other does.
 *  - A plan that did not load is never treated as free: somebody who pays must
 *    not meet the offer (#146). The two wait, down, under the reason.
 *  - Hostile Q&A and an upload are nothing without the server, so with no
 *    internet they are down. The rest record on the phone and are scored later.
 */

/** The week (its start) this phone last saw Demos turn up in: he arrives once a week, not on every visit. */
const SEEN_KEY = "ethos.practice.bossSeen";
/** A press that opened nothing (the network went as it was pressed) lets its key up again. */
const GIVE_UP_MS = 6000;
const PICTURE: Record<string, ReactNode> = { rush: art.sand, interview: art.brief };

export default function GamesPage() {
  const router = useRouter();
  const online = useOnline();
  /* What this visit already read (lib/held.ts) is on the screen in its first frame, and read again behind it. */
  const warm = useWarm();
  const [now, setNow] = useState<Date | null>(() => (warm ? new Date() : null));
  /** every recording's day, kind and number: the boss's week and Hostile's rounds are counted from it */
  const [spine, setSpine] = useState<RepSpine[] | null>(() => (warm ? heldSpine() : null));
  const [rounds, setRounds] = useState<Rounds>(() => (warm ? heldGameRounds() : null));
  const [premium, setPremium] = useState<boolean | null>(() => (warm ? heldPremium() : null));
  const planKnown = useRef(premium !== null);
  const [planFailed, setPlanFailed] = useState(false);
  const [arrive, setArrive] = useState(false);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  /** the game that was pressed: its key is down until it is there */
  const [pressed, setPressed] = useState<Game | null>(null);
  /* Back from the Premium sheet's own doors (paywall=1): it opens again where it was. */
  usePaywallReturn(() => setPaywall({ reason: "Premium games", first: "games" }));

  /* Games says when it is drawn (or could not be), so what can wait for that does (lib/first-draw.ts). */
  useLayoutEffect(() => expectDraw(), []);
  useEffect(() => {
    if (rounds !== null) markDrawn();
  }, [rounds]);

  /* A fresh open: the phone's own clock, and what it kept from last time, before the first paint. */
  useLayoutEffect(() => {
    const at = new Date();
    setNow(at);
    const week = weekStart(at).toISOString();
    /* He turns up when they walk in, and not over a page that has already drawn him: there he went and came back. */
    if (warm) {
      setArrive(phoneStore.getItem(SEEN_KEY) !== week);
      phoneStore.setItem(SEEN_KEY, week);
    }
    if (warm || !restoreHeld()) return;
    setSpine(heldSpine());
    const plan = heldPremium();
    if (plan !== null) setPremium(plan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function readPlan() {
    setPlanFailed(false);
    fetchProfile()
      .then((p) => {
        planKnown.current = true;
        setPremium(p?.premium ?? false);
      })
      .catch(() => {
        if (!planKnown.current) setPlanFailed(true);
      });
  }
  /** Everything but the plan. A later failure leaves what the screen says. */
  function readRounds() {
    fetchRepSpine()
      .then(setSpine)
      .catch(() => {});
    setRounds((was) => (was === "failed" ? null : was));
    fetchGameRounds()
      .then(setRounds)
      .catch(() => setRounds((was) => (was === null ? "failed" : was)));
  }
  function readAll() {
    readPlan();
    readRounds();
  }
  useEffect(() => {
    readAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* Looked at again after a while, or back on the network: the clock too, so the week, the day and "Next round" are still true on a tab left open. */
  useRevalidate(() => {
    setNow(new Date());
    readAll();
  });

  const done = spine && now ? takeThisWeek(spine, now) !== null : null;
  const week: BossWeek = done === null ? null : !done ? "open" : beatenThisWeek(spine!, now!) ? "beaten" : "done";
  const hostile = hostileKey({ now, premium, rows: spine });
  const today = now ? dayKey(now) : null;
  const dayGame = today ? gameById(gameOfTheDay(today)) : null;
  /* The one whose day it is comes first. That is the calendar's to say and not the plan's, so nothing changes places when the plan answers. */
  const paid = GAMES.filter(needsPremium).sort((a, b) => Number(b.id === dayGame?.id) - Number(a.id === dayGame?.id));

  /** Into a round: a question they have not answered yet, at the level they have open. */
  function go(g: Game) {
    const read = Array.isArray(rounds) ? rounds : [];
    const q = drawFresh(g, askedIdsFrom(lessonIdsNewestFirst(read), g));
    /* A read that failed plays level 1, the one level that is always open. */
    router.push(repHref({ game: g.id, q: q.id, level: Array.isArray(rounds) ? ladderState(rounds, g.id, now ?? undefined).open : 1 }));
  }

  /* A press waits, down, for the two things it depends on: the rounds, and for a Premium game the plan. */
  useEffect(() => {
    if (!pressed || rounds === null || !now) return;
    if (needsPremium(pressed) && premium !== true) {
      if (premium === null) return;
      const free = pressed.id === dayGame?.id && dayState(pressed, { dayKey: today, rows: rounds, now }) === "open";
      if (!free) {
        setPressed(null);
        return setPaywall(premiumAsk(pressed, now));
      }
    }
    go(pressed);
    const id = window.setTimeout(() => setPressed(null), GIVE_UP_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pressed, rounds, now, premium]);

  const said = (f: Fact | null) => (f ? { fact: f.say, tone: f.tone } : {});
  const roundsFailed = rounds === "failed";
  /** what the two Premium ones are waiting for, if they are: a plan nobody knows */
  const stuck = planFailed && premium === null;

  return (
    <main className="px-4 pb-[var(--nav-clear)] pt-7">
      <ScreenHeader title="Games" />

      <BossKey topic={now ? bossCardTopic(spine, now) : null} week={week} last={lastBossIndex(spine)} arrive={arrive} />

      {/* What is not there is said once, over the first thing it is missing from. That there is no internet is the strip's to say (components/OfflineNote.tsx), and the keys it stops say so themselves. */}
      {roundsFailed && online ? (
        <ErrorLine onRetry={stuck ? readAll : readRounds} className="mt-6">{stuck ? "Your levels and your plan didn’t load." : "Your levels didn’t load."}</ErrorLine>
      ) : null}

      <section aria-label="Free" className={`flex flex-col gap-3 ${online && roundsFailed ? "mt-4" : "mt-8"}`}>
        <PictureKey art={art.qa} title={MENU.qa.name} line={MENU.qa.line} {...said(levelFact(rounds, "qa", now))} busy={pressed?.id === "qa"} onClick={() => setPressed(gameById("qa"))} />
        <PictureKey art={art.horns} title={MENU.hostile.name} line={online ? hostile.line : NEEDS_NET} {...(online ? said(hostile.fact) : {})} href="/hostile" off={!online} />
        <PictureKey art={art.pen} title={MENU.room.name} line={MENU.room.line} href="/interview" />
      </section>

      {/* which of the two is first is the day's to say, and a server does not know the day: unseen until it is known, so neither changes places under a finger */}
      <section aria-label="Premium" className="mt-8 flex flex-col gap-3" style={{ visibility: now ? undefined : "hidden" }}>
        {stuck && online && !roundsFailed ? <ErrorLine onRetry={readPlan} className="mb-1">Your plan didn’t load, so these two have to wait.</ErrorLine> : null}
        {paid.map((g) => {
          const words = MENU[g.id as keyof typeof MENU];
          const fact = premiumFact(g, { premium, rounds, now });
          return (
            <PictureKey
              key={g.id}
              art={PICTURE[g.id]}
              title={words.name}
              line={!stuck ? words.line : online ? undefined : NEEDS_NET}
              {...said(fact)}
              off={stuck}
              busy={pressed?.id === g.id}
              opens={premium === false && fact?.tone !== "now" ? "dialog" : undefined}
              onClick={() => setPressed(g)}
            />
          );
        })}
        {/* the other one's turn */}
        {premium === false && now ? <p className="text-caption text-ink-2">{tomorrowLine(now)}</p> : null}
      </section>

      <div className="mt-6">
        <LinkRow href="/upload" label={UPLOAD_ROW} off={online ? undefined : NEEDS_NET} />
        <LinkRow href={GAMES_LOG_HREF} label={GAMES_LOG_LABEL} />
      </div>

      {paywall && <Paywall {...paywall} onClose={() => setPaywall(null)} />}
    </main>
  );
}
