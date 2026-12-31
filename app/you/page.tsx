"use client";

import Link from "next/link";
import { useState } from "react";
import { TailSheet } from "@/components/demos/TailSheet";
import { LessonsSheet } from "@/components/lessons/LessonsSheet";
import { KeyLink } from "@/components/press/Key";
import { Chevron } from "@/components/press/icons";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useYouAvatar } from "@/components/you/Avatar";
import { Earned, EarnedComing, EarnedSheet } from "@/components/you/Earned";
import { Five, SkillSheet } from "@/components/you/Five";
import { PlanNews, PlanRow, PlanSheets, useYourPlan } from "@/components/you/PlanPlace";
import { Tail } from "@/components/you/Tail";
import { useYou } from "@/components/you/useYou";
import { Gear, KeepIt, Name, NameSheet, Since, Unsigned, Who } from "@/components/you/Who";
import { resting } from "@/lib/account-gate";
import type { Achievement } from "@/lib/achievements";
import { practiseHref, type SkillKey } from "@/lib/trait-sheet";
import { bestScore, coinsHeld, figSize, recordingsHeld, type Held } from "@/lib/you";

/** A number, held (DESIGN.md, section 5): the figure and under it what it is. One that is not known yet is dots where it will be, and never a nought. */
const Fig = ({ of, big = false }: { /** null is not read yet */ of: Held | null; /** the one the others stand beside: as big as a figure in a pane is, but for a thousand */ big?: boolean }) => <b className="fig" data-size={big ? (of && of.n.length > 3 ? "m" : undefined) : of ? figSize(of.n) : "m"}>{of ? of.n : <Skeleton type="" lines={[big ? 72 : 40]} />}</b>;

/** What is up over the page. One at a time: two sheets are one Escape for two, and a page that cannot be scrolled after either. */
type Sheet = { is: "name" } | { is: "tail" } | { is: "lessons" } | { is: "skill"; key: SkillKey } | { is: "earned"; /** null is all of them */ one: string | null };

/**
 * You. It is a mirror before it is a list: their picture and their name, and then his tail
 * in the page's one booth, all of it, a gold stripe for every day in a row with the count
 * standing on it. Under it the three numbers they have built, each held in a pane, and the
 * coins are the door to the Shop, where they are spent; then what they are better at, the
 * five in their own colours, with the lessons that teach it and Say it better under them;
 * and what they have earned, as things on a shelf, which is where a phone's page ends. Every
 * number is on the page once, and is the one Today, the Log and Settings say (lib/you.ts).
 *
 * The page is the same from the first day: before anybody has talked the booth says what puts
 * the first stripe on, he is asleep in it on the one key that changes that, and the skills
 * are names and dots. What did not load keeps its place, and one line says so: in his tail's
 * booth where the days are what is missing, and under it where they are not.
 */
export default function YouPage() {
  const you = useYou();
  const { life } = you;
  const avatar = useYouAvatar({ name: you.name, nameKnown: you.nameKnown, size: 64 });
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [unsent, setUnsent] = useState<string | null>(null);
  const shut = () => setSheet(null);
  const clear = sheet === null && !avatar.sheet;
  const money = useYourPlan({ profile: you.profile, failed: you.missing, clear, setPremium: you.setPremium, again: you.loadProfile });

  const none = life?.recordings === 0;
  const nobodys = you.guest === true && !!life && !none;
  const needs = !nobodys ? null : you.asked ? "Open the link" : "Sign up";
  const wayTo = (a: Achievement) => practiseHref(a.skill ?? life!.next.skill, life!, you.spine!, you.pool);
  const earned = Array.isArray(you.badges) ? you.badges : null;
  /* their best score: not read yet is dots, and one who has no score yet has no pane for it. Nor has the visit in which the support line came up: the best may be of that recording, and gold says well done (lib/resting-visit.test.ts) */
  const best = resting() ? null : you.spine ? bestScore(you.spine) : undefined;
  const made = you.spine ? recordingsHeld(you.spine) : null;
  /* the coins are paid from the recordings, so with those unread they are not known either */
  const coins = typeof you.coins === "number" ? coinsHeld(you.coins) : null;

  return (
    <main className="px-4 pb-[var(--nav-clear)] pt-7">
      <ScreenHeader
        title={nobodys && !you.name ? <span className="you-sign">No name yet</span> : <Name name={you.name} known={you.nameKnown} onEdit={() => setSheet({ is: "name" })} />}
        barTitle="You"
        barTrailing={<Gear />}
        around={(heading) => (
          <Who coin={avatar.coin} heading={heading}>
            {avatar.problem ? <p className="you-line">{avatar.problem}</p> : nobodys ? <Unsigned asked={you.asked} wrong={unsent} /> : <Since spine={you.spine} />}
          </Who>
        )}
      />
      <PlanNews money={money} />
      {nobodys ? <KeepIt asked={you.asked} onWrong={setUnsent} /> : null}

      {/* his tail, and beside it on a computer what they have built */}
      <div className="you-top">
        <Tail run={you.tail} failed={you.nothing} onRetry={you.retry} first={none ? <KeyLink href="/">Talk for a minute</KeyLink> : null} needs={needs} onOpen={() => setSheet({ is: "tail" })} />
        {/* what the booth says itself is not said again under it */}
        {you.missing && !you.nothing ? <ErrorLine className="mt-3" onRetry={you.retry}>Some of this didn’t load.</ErrorLine> : null}

        {/* what they have built, held: no number here is anywhere else on the page */}
        {none ? null : (
          <div className="bento you-held" data-look="you-held" data-panes={best === null ? 2 : 3}>
            {/* a best was earned: it is gold here as it is in the Log, the same figure for the same number */}
            {best === null ? null : <div className="pane" data-hue="gold"><Fig of={best ?? null} big /><span className="cap">best score</span></div>}
            <div className="pane"><Fig of={made} /><span className="cap">{made?.of ?? "recordings"}</span></div>
            {/* it is spent in the Shop, so it goes there, and it is the one door to it: its corner says so, as the end of a row would */}
            <Link href="/shop" className="pane" data-hue="gold" data-press="row" data-look="you-coins" aria-label={coins ? `${coins.n} ${coins.of}. Shop` : "Shop"}><span className="you-door" aria-hidden="true"><span>Shop</span><Chevron /></span><Fig of={coins} /><span className="cap">{coins?.of ?? "coins"}</span></Link>
          </div>
        )}
      </div>

      {/* one under the other on a phone, and side by side on a computer */}
      <div className="you-halves">
        <Five you={you} onSale={money.onSale} onOpen={(key) => setSheet({ is: "skill", key })} onLessons={() => setSheet({ is: "lessons" })} onPremium={() => money.ask({ reason: "All nine skills", first: "skills" })} />
        <div>
          {none ? null : earned ? <Earned all={earned} onOpen={(a) => setSheet({ is: "earned", one: a.id })} onAll={() => setSheet({ is: "earned", one: null })} /> : <EarnedComing />}
          {/* the plan's row, where there is one: it draws in one of its two places (components/you/PlanPlace.tsx) */}
          <div data-look="you-doors">
            <PlanRow money={money} at="top" />
            <PlanRow money={money} at="foot" />
          </div>
        </div>
      </div>

      {avatar.sheet}
      {sheet?.is === "name" ? <NameSheet name={you.name} onSave={you.rename} onClose={shut} /> : null}
      {sheet?.is === "tail" && you.tail ? <TailSheet run={you.tail} from="you" needs={needs} onClose={shut} /> : null}
      {sheet?.is === "lessons" && life ? <LessonsSheet life={life} from="you" onClose={shut} /> : null}
      {sheet?.is === "skill" ? <SkillSheet skill={sheet.key} you={you} onClose={shut} /> : null}
      {sheet?.is === "earned" && earned ? <EarnedSheet all={earned} one={sheet.one} here={(rep) => !!you.spine?.some((r) => r.id === rep)} wayTo={wayTo} onOne={(a) => setSheet({ is: "earned", one: a.id })} onAll={() => setSheet({ is: "earned", one: null })} onClose={shut} /> : null}
      <PlanSheets money={money} />
    </main>
  );
}
