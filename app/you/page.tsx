"use client";

import { useState } from "react";
import { TailSheet } from "@/components/demos/TailSheet";
import { LessonsSheet } from "@/components/lessons/LessonsSheet";
import { KeyLink } from "@/components/press/Key";
import { LinkRow } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { useYouAvatar } from "@/components/you/Avatar";
import { Earned, EarnedComing, EarnedSheet } from "@/components/you/Earned";
import { Five, SkillSheet } from "@/components/you/Five";
import { PlanNews, PlanRow, PlanSheets, useYourPlan } from "@/components/you/PlanPlace";
import { Tail } from "@/components/you/Tail";
import { useYou } from "@/components/you/useYou";
import { Gear, KeepIt, Name, NameSheet, Since, Unsigned, Who } from "@/components/you/Who";
import type { Achievement } from "@/lib/achievements";
import { practiseHref, type SkillKey } from "@/lib/trait-sheet";
import { coinsValue, sayNote, sayValue } from "@/lib/you";

const bestScore = (spine: readonly { ethos_index: number | null }[] | null) => {
  if (!spine) return "–";
  let best = 0;
  for (const r of spine) if (r.ethos_index != null && r.ethos_index > best) best = r.ethos_index;
  return best ? String(best) : "–";
};

/** What is up over the page. One at a time: two sheets are one Escape for two, and a page that cannot be scrolled after either. */
type Sheet = { is: "name" } | { is: "tail" } | { is: "lessons" } | { is: "skill"; key: SkillKey } | { is: "earned"; /** null is all of them */ one: string | null };

/**
 * You. It is a mirror before it is a list: their picture and their name, and then his tail,
 * all of it, a gold stripe for every day in a row. Under it what they are better at and the
 * lessons that teach it, what they have earned, and the doors. All of it stands on the
 * ground, 32 apart, and every number on it is the one Today, the Log and Settings say
 * (lib/you.ts).
 *
 * The page is the same from the first day: before anybody has talked his tail has the four
 * stripes he was born with, the skills are names and dots, and there is the one key that
 * changes that. What did not load keeps its place, and one line under his tail says so.
 */
export default function YouPage() {
  const you = useYou();
  const { life } = you;
  const avatar = useYouAvatar({ name: you.name, nameKnown: you.nameKnown, size: 72 });
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [unsent, setUnsent] = useState<string | null>(null);
  const shut = () => setSheet(null);
  const clear = sheet === null && !avatar.sheet;
  const money = useYourPlan({ profile: you.profile, failed: you.missing, clear, setPremium: you.setPremium, again: you.loadProfile });

  const none = life?.recordings === 0;
  const nobodys = you.guest === true && !!life && !none;
  const wayTo = (a: Achievement) => practiseHref(a.skill ?? life!.next.skill, life!, you.spine!, you.pool);
  const earned = Array.isArray(you.badges) ? you.badges : null;
  const saying = you.saying === "failed" ? null : you.saying;

  return (
    <main className="px-4 pb-[var(--nav-clear)] pt-7">
      <ScreenHeader
        title={nobodys && !you.name ? <span className="you-sign">No name yet</span> : <Name name={you.name} known={you.nameKnown} onEdit={() => setSheet({ is: "name" })} />}
        barTitle="You"
        barTrailing={<Gear />}
        around={(heading) => (
          <>
            <PlanNews money={money} />
            <Who coin={avatar.coin} heading={heading}>
              {avatar.problem ? <p className="you-line">{avatar.problem}</p> : nobodys ? <Unsigned asked={you.asked} wrong={unsent} /> : <Since spine={you.spine} />}
            </Who>
          </>
        )}
      />
      {nobodys ? <KeepIt asked={you.asked} onWrong={setUnsent} /> : null}

      <div className="you-stats" aria-label="Overview">
        <div><b>{you.life?.recordings ?? "–"}</b><span>recordings</span></div>
        <div><b>{bestScore(you.spine)}</b><span>best score</span></div>
        <div><b>{you.tail?.days ?? "–"}</b><span>in a row</span></div>
        <div><b>{typeof you.coins === "number" ? you.coins : "–"}</b><span>coins</span></div>
      </div>
      <Tail run={you.tail} failed={you.nothing} onOpen={() => setSheet({ is: "tail" })} />
      {none ? <KeyLink href="/" className="mt-4">Talk for a minute</KeyLink> : null}
      {you.missing ? <ErrorLine className="mt-3" onRetry={you.retry}>Some of this didn’t load.</ErrorLine> : null}

      {/* one under the other on a phone, and side by side on a computer */}
      <div className="you-halves">
        <Five you={you} onSale={money.onSale} onOpen={(key) => setSheet({ is: "skill", key })} onLessons={() => setSheet({ is: "lessons" })} onPremium={() => money.ask({ reason: "All nine skills", first: "skills" })} />
        <div>
          {none ? null : earned ? <Earned all={earned} onOpen={(a) => setSheet({ is: "earned", one: a.id })} onAll={() => setSheet({ is: "earned", one: null })} /> : <EarnedComing />}
          <nav aria-label="More" className="mt-8" data-look="you-doors">
            <PlanRow money={money} at="top" />
            <LinkRow href="/say" label="Say it better" value={saying ? sayValue(saying.saved) : null} note={saying ? sayNote(saying.saved, saying.due) : null} look="say-door" />
            <LinkRow href="/shop" label="Shop" value={typeof you.coins === "number" ? coinsValue(you.coins) : null} look="shop-door" />
            <PlanRow money={money} at="foot" />
          </nav>
        </div>
      </div>

      {avatar.sheet}
      {sheet?.is === "name" ? <NameSheet name={you.name} onSave={you.rename} onClose={shut} /> : null}
      {sheet?.is === "tail" && you.tail ? <TailSheet run={you.tail} from="you" onClose={shut} /> : null}
      {sheet?.is === "lessons" && life ? <LessonsSheet life={life} from="you" onClose={shut} /> : null}
      {sheet?.is === "skill" ? <SkillSheet skill={sheet.key} you={you} onClose={shut} /> : null}
      {sheet?.is === "earned" && earned ? <EarnedSheet all={earned} one={sheet.one} here={(rep) => !!you.spine?.some((r) => r.id === rep)} wayTo={wayTo} onOne={(a) => setSheet({ is: "earned", one: a.id })} onAll={() => setSheet({ is: "earned", one: null })} onClose={shut} /> : null}
      <PlanSheets money={money} />
    </main>
  );
}
