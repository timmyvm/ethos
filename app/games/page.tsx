"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BossKey } from "@/components/games/BossKey";
import { Paywall } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { PictureKey } from "@/components/press/PictureKey";
import { cover } from "@/components/press/art";
import { LinkRow } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { resting } from "@/lib/account-gate";
import { bossCardTopic, takeThisWeek } from "@/lib/boss";
import { beatenThisWeek, coverageOf, lastBossIndex } from "@/lib/boss-fight";
import { dayKey } from "@/lib/days";
import { fetchGameRounds, fetchProfile, fetchRepSpine, heldGameRounds, heldPremium, heldSpine, type RepSpine } from "@/lib/client-data";
import { expectDraw, markDrawn } from "@/lib/first-draw";
import { askedIdsFrom, drawFresh, gameById, gameOfTheDay, GAMES, needsPremium, type Game } from "@/lib/games";
import { BEST_SCORE, bossWeek, dayState, figureFirst, GAMES_NEED_NAME, gamesCount, hostileKey, lessonIdsNewestFirst, levelFact, MENU, NEEDS_NAME, NEEDS_NET, premiumAsk, premiumKey, scoresLine, tileStats, UPLOAD_ROW, type BossWeek, type Fact, type Rounds } from "@/lib/games-menu";
import { wallAt } from "@/lib/games-wall";
import { forgetProfile, restoreHeld } from "@/lib/held";
import { keepBoss, keptBoss } from "@/lib/kept-count";
import { ladderState } from "@/lib/ladder";
import { weekStart } from "@/lib/level";
import { GAMES_LOG_HREF, GAMES_LOG_LABEL } from "@/lib/log-view";
import { phoneAccount } from "@/lib/phone-session";
import { repHref } from "@/lib/rep-href";
import { readScoredLeft, scoredUsedToday } from "@/lib/scored-left";
import { phoneStore } from "@/lib/store";
import { useOnSale } from "@/lib/use-on-sale";
import { useOnline } from "@/lib/use-online";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { useRevalidate } from "@/lib/use-revalidate";
import { useWarm } from "@/lib/use-warm";

/**
 * Games: the rooms, with the week's boss as their poster. He is first, in a room of ink
 * with the page's one orange key on the front of it; then the games, each a tile that is
 * its own room in small, two side by side, in that game's colour from edge to edge; and
 * flat under them, because neither is one, a file of their own and their scores. What each
 * says is lib/games-menu.ts, and how it looks app/look/games.css.
 *
 *  - On the line of the page's name is what is left of the day's scores, once one is gone:
 *    a game takes one, and nobody should find that out from the one that has none.
 *  - A tile says what its game is until somebody has a score on it, and then the best of
 *    those and its level. They stand two to a row, and one that would be alone on its row
 *    lies across both: the last of them, which is the one that is shut where one is.
 *  - Nothing is guessed. The week and the day are the device's, read after
 *    mount; a level is said once it is known, and the keys never move for it. A
 *    press that lands before then waits for it, and the key stays down: a player
 *    with level 2 open must not be sent to level 1.
 *  - What cannot be played today is down, in greys and last of them, and says when it
 *    opens. Pressed, it says no and says that again. It comes up by itself when that is
 *    so, with nobody pressing anything.
 *  - Today's free Premium game is first of the two and plays. The other, and that
 *    one once its round is taken, are down until their next day; or, where Premium
 *    is for sale, up, and open its sheet.
 *  - A plan that did not load is never treated as free: somebody who pays must
 *    not meet the offer (#146). The two wait, down, under the reason.
 *  - Hostile Q&A and an upload are nothing without the server, so with no
 *    internet they are down. The rest record on the phone and are scored later.
 *  - Somebody with no account who has had their one recording has the same page as
 *    everybody. One line over the games says that all but one of these need an account,
 *    and that is where they lead (lib/games-wall.ts). It was a poster of its own, and the
 *    fourth place in one evening that said "Put your name on it"; and then two small grey
 *    lines at the end of the page's name, which moved the page down under them.
 *  - The row at the foot that leads to their scores says how many there are behind it.
 */

/** The week (its start) this phone last saw Demos turn up in: he arrives once a week, not on every visit. */
const SEEN_KEY = "ethos.practice.bossSeen";
/** A press that opened nothing (the network went as it was pressed) lets its key up again. */
const GIVE_UP_MS = 6000;
/** A game's name, its cover and what is on it, which is its room in small. What it says today is said where it is drawn. */
const sleeve = (id: keyof typeof MENU) => ({ title: MENU[id].name, cover: MENU[id].cover, picture: cover[id], set: id });

export default function GamesPage() {
  const router = useRouter();
  const online = useOnline();
  const sells = useOnSale();
  /* What this visit already read (lib/held.ts) is on the screen in its first frame, and read again behind it. */
  const warm = useWarm();
  const [now, setNow] = useState<Date | null>(() => (warm ? new Date() : null));
  /** every recording's day, kind and number: the boss's week and Hostile's rounds are counted from it */
  const [spine, setSpine] = useState<RepSpine[] | null>(() => (warm ? heldSpine() : null));
  /** they did not come, and nothing is known of them: what kept a place for them gives it up */
  const [spineFailed, setSpineFailed] = useState(false);
  /** this phone knows of a score to beat, so the poster keeps its place while it is read. For everybody else, and in the frame the server draws, the key is as wide as it stays */
  const [owed, setOwed] = useState(false);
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
    setOwed(keptBoss(phoneAccount()));
    if (warm || !restoreHeld()) return;
    setSpine(heldSpine());
    const plan = heldPremium();
    if (plan !== null) setPremium(plan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function readPlan() {
    setPlanFailed(false);
    return fetchProfile()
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
      .then((rows) => { setSpine(rows); setSpineFailed(false); })
      .catch(() => setSpineFailed(true));
    return fetchGameRounds()
      .then(setRounds)
      .catch(() => setRounds((was) => (was === null ? "failed" : was)));
  }
  const readAll = () => Promise.all([readPlan(), readRounds()]);
  useEffect(() => {
    void readAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* Looked at again after a while, or back on the network: the clock too, so the week, the day and when a key comes up are still true on a tab left open. */
  useRevalidate(() => {
    setNow(new Date());
    void readAll();
  });

  /** the score to beat, as BossKey.tsx has it: null on a first, undefined until it is known */
  const last = lastBossIndex(spine);
  /* and whether there is one is kept for the next time Games is opened */
  useEffect(() => { if (last !== undefined) keepBoss(phoneAccount(), last !== null); }, [last]);

  const take = spine && now ? takeThisWeek(spine, now) : null;
  /** how much of him this week's covered: null where nobody checked, and only all of it is 1 */
  const share = take && coverageOf(take);
  /* In the visit in which the support line came up nothing is held up as won, here as on the other tabs (lib/account-gate.ts `resting`): Continue leads here from a game, and the recording those words were in stood in gold on its tile. A boss that is done is only done, a tile says what its game is, and no key is lit */
  const quiet = resting();
  const week: BossWeek = !spine || !now ? null : bossWeek(take, { beaten: !quiet && beatenThisWeek(spine, now), share: quiet ? null : share });
  const hostile = hostileKey({ now, premium, rows: spine, sells });
  const today = now ? dayKey(now) : null;
  const dayGame = today ? gameById(gameOfTheDay(today)) : null;
  /* The one whose day it is comes first. That is the calendar's to say and not the plan's, so nothing changes places when the plan answers. */
  const paid = GAMES.filter(needsPremium).sort((a, b) => Number(b.id === dayGame?.id) - Number(a.id === dayGame?.id)).map((g) => ({ g, key: premiumKey(g, { premium, rounds, now, sells }) }));
  /** where a page of Games would send them first, for somebody who has to sign before the next one */
  const spoken = !!spine?.some((r) => r.scorable !== false);
  const wall = (href: string) => (now ? wallAt(href, { spoken, online }) : null);
  const walled = wall("/rep") !== null;

  /* A key that is down until an hour comes up at that hour. */
  const comesUp = Math.min(...[hostile, ...paid.map((p) => p.key)].flatMap((k) => (k.off && k.at ? [k.at.getTime()] : [])));
  useEffect(() => {
    if (!Number.isFinite(comesUp)) return;
    const id = window.setTimeout(() => setNow(new Date()), Math.min(2_147_483_647, Math.max(0, comesUp - Date.now()) + 250));
    return () => window.clearTimeout(id);
  }, [comesUp]);

  /** A round of it: a question they have not answered yet, at the level they have open. A read that failed plays level 1, the one level that is always open. */
  function roundOf(g: Game) {
    const read = Array.isArray(rounds) ? rounds : [];
    const q = drawFresh(g, askedIdsFrom(lessonIdsNewestFirst(read), g));
    return repHref({ game: g.id, q: q.id, level: Array.isArray(rounds) ? ladderState(rounds, g.id, now ?? undefined).open : 1 });
  }

  /* A press waits, down, for the two things it depends on: the rounds, and for a Premium game the plan. */
  useEffect(() => {
    if (!pressed || rounds === null || !now) return;
    if (needsPremium(pressed) && premium !== true) {
      if (premium === null) return;
      const free = pressed.id === dayGame?.id && dayState(pressed, { dayKey: today, rows: rounds, now }) === "open";
      if (!free) {
        setPressed(null);
        return sells ? setPaywall(premiumAsk(pressed, now, roundOf(pressed))) : undefined;
      }
    }
    router.push(roundOf(pressed));
    const id = window.setTimeout(() => setPressed(null), GIVE_UP_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pressed, rounds, now, premium]);

  /* the last answer this phone had about them, or what it has read of today's */
  const left = walled ? GAMES_NEED_NAME : !now ? null : scoresLine({ premium, used: scoredUsedToday({ entry: readScoredLeft(), uid: phoneAccount(), now, rows: spine && spine.map((r) => ({ created_at: r.created_at, ethos_index: r.ethos_index ?? null })) }) });

  const said = (f: Fact | null) => (f ? { fact: f.say, tone: f.tone } : {});
  /** how far they have got with one, once it has a score: that stands on its tile where the line saying what it is was */
  const got = (id: keyof typeof MENU) => { const stats = quiet ? null : tileStats(id, { rows: spine, rounds, now }); return { stats: stats && { ...stats, is: BEST_SCORE } }; };
  /* the day's fact, on the line of the page's name: the figure first, then what it is a figure of. What somebody with no account has to know is a sentence, so it is not there: it is over the games it is about */
  const fact = left && !walled ? figureFirst(left) : null;
  /** how many times they have played: what the row at the foot leads to */
  const played = gamesCount(spine);
  const roundsFailed = rounds === "failed";
  /** what the two Premium ones are waiting for, if they are: a plan nobody knows */
  const stuck = planFailed && premium === null;
  /* They stand two to a row, and one that would be alone on its row lies across both: the last of them, and the one over the line that says what did not load. */
  const split = stuck && online && !roundsFailed;
  /* its day's rounds had, Hostile Q&A is with the others that are shut, at the end */
  const moved = !walled && hostile.off;
  const first = moved ? 2 : 3;
  const rest = paid.length + (moved ? 1 : 0);
  const across = { room: split && first % 2 === 1, last: (split ? rest : first + rest) % 2 === 1 };
  const qanda = <PictureKey {...sleeve("hostile")} {...got("hostile")} line={online ? hostile.line : NEEDS_NET} href="/hostile" shut={!online || hostile.off} across={moved && across.last} />;

  return (
    <main data-page="games" className="px-4 pb-[var(--nav-clear)] pt-7">
      {/* on the line of the page's name, which has the room for it, so nothing moves when it comes */}
      <ScreenHeader title="Games" trailing={fact ? <p className="games-left" data-words={fact.figure ? undefined : ""}>{fact.figure ? <><b className="fig" data-size="s">{fact.figure}</b> <span className="cap">{fact.is}</span></> : <span className="cap">{fact.is}</span>}</p> : undefined} />

      {/* the two halves of it on a computer (app/globals.css, the area `computer`); on a phone they are one under the other and nothing more */}
      <div className="games-boss"><BossKey topic={now ? bossCardTopic(spine, now) : null} week={week} last={last} premium={premium} arrive={arrive} all={share === 1} waits={owed && !spine && !spineFailed} quiet={quiet} href={wall("/boss") ?? "/boss"} /></div>

      <div className="games-rest">
      {/* somebody with no account, who has had their one: what they have to know before they press, in whole words, over the games it is about */}
      {walled ? <p className="games-need">{left}</p> : null}
      {/* What is not there is said once, over the first thing it is missing from. That there is no internet is the strip's to say (components/OfflineNote.tsx), and the keys it stops say so themselves. */}
      {roundsFailed && online ? (
        <ErrorLine onRetry={stuck ? readAll : readRounds} className="mt-5">{stuck ? "Your levels and your plan didn’t load." : "Your levels didn’t load."}</ErrorLine>
      ) : null}

      <section aria-label="All of them" className="game-keys" data-even={stuck ? undefined : ""}>
        {walled ? (
          <>
            <PictureKey {...sleeve("qa")} line={MENU.qa.line} href={wall("/rep?game=qa") ?? "/rep"} />
            <PictureKey {...sleeve("hostile")} line={MENU.hostile.line} href={wall("/hostile") ?? "/hostile"} />
          </>
        ) : (
          <>
            <PictureKey {...sleeve("qa")} {...got("qa")} line={MENU.qa.line} {...said(levelFact(rounds, "qa", now))} busy={pressed?.id === "qa"} onClick={() => setPressed(gameById("qa"))} />
            {hostile.off ? null : qanda}
          </>
        )}
        <PictureKey {...sleeve("room")} line={MENU.room.line} href="/interview" across={across.room} />
        {split ? <ErrorLine onRetry={readPlan} className="my-1">Your plan didn’t load, so these two have to wait.</ErrorLine> : null}
        {paid.map(({ g, key }, i) => {
          const id = g.id as keyof typeof MENU;
          const wide = !moved && across.last && i === paid.length - 1;
          return walled ? (
            <PictureKey key={g.id} {...sleeve(id)} line={MENU[id].line} href={wall(`/rep?game=${g.id}`) ?? "/rep"} across={wide} />
          ) : (
            /* which of the two is first is the day's to say, and a server does not know the day: unseen until it is known, so neither changes places under a finger */
            <div key={g.id} data-across={wide ? "" : undefined} style={{ visibility: now ? undefined : "hidden" }}>
              <PictureKey
                {...sleeve(id)}
                across={wide}
                {...got(id)}
                line={!stuck ? key.line : online ? undefined : NEEDS_NET}
                {...said(key.fact)}
                shut={stuck || key.off}
                busy={pressed?.id === g.id}
                opens={key.sells ? "dialog" : undefined}
                onClick={() => setPressed(g)}
              />
            </div>
          );
        })}
        {!walled && hostile.off ? qanda : null}
      </section>

      {/* What is not a game: a part of its own, as far under the rooms as any part is from the next. The second says how many there are behind it, once every recording is read: nothing until then, and nothing where there are none, so a read that failed leaves no dots behind it. */}
      <div className="mt-8 text-balance">
        <LinkRow href={wall("/upload") ?? "/upload"} label={UPLOAD_ROW} note={walled ? NEEDS_NAME : undefined} off={online ? undefined : NEEDS_NET} />
        <LinkRow href={GAMES_LOG_HREF} label={GAMES_LOG_LABEL} value={played ? String(played) : undefined} />
      </div>
      </div>

      {/* once they are in the page is right behind the sheet, before it goes */}
      {paywall && <Paywall {...paywall} onIn={() => { forgetProfile(); void readPlan(); }} onUnlocked={() => setPaywall(null)} onClose={() => setPaywall(null)} />}
    </main>
  );
}
