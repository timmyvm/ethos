"use client";

import { useState } from "react";
import { OnKey } from "@/components/demos/OnKey";
import { Paywall, PriceDropSheet } from "@/components/LazyPaywall";
import type { PaywallAsk } from "@/components/Paywall";
import { ManageSheet } from "@/components/premium/ManageSheet";
import { PremiumHave } from "@/components/premium/PremiumHave";
import { KeyLink } from "@/components/press/Key";
import { LinkRow } from "@/components/settings/Rows";
import { ErrorState } from "@/components/ui/ErrorState";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { useYouAvatar } from "@/components/you/Avatar";
import { Earned, EarnedComing, EarnedSheet } from "@/components/you/Earned";
import { Facts } from "@/components/you/Facts";
import { Five, FiveToCome, SkillSheet } from "@/components/you/Five";
import { LevelSheet, useLevelUp } from "@/components/you/LevelUp";
import { PlanPlace } from "@/components/you/PlanPlace";
import { useYou } from "@/components/you/useYou";
import { Gear, Level, Name, NameSheet, NobodysYet, Who, nameStyle, onlyHere } from "@/components/you/Who";
import type { Achievement } from "@/lib/achievements";
import { wentWrong } from "@/lib/log-held";
import { practiseHref, type SkillKey } from "@/lib/trait-sheet";
import { usePaywallReturn } from "@/lib/use-paywall-return";
import { usePlan, usePriceDrop, useStripeReturn, useStripeReturns } from "@/lib/use-plan";
import { coinsValue, factsOf, sayNote, sayValue } from "@/lib/you";

/** What is up over the page. One at a time: two sheets are one Escape for two, and a page that cannot be scrolled after either. */
type Sheet = { is: "name" } | { is: "level" } | { is: "skill"; key: SkillKey } | { is: "earned"; /** null is all of them */ one: string | null } | { is: "plan" } | { is: "have" };

/**
 * You. Who am I here, and what am I better at: their picture and their name, three
 * numbers, the five skills, what they have earned, and three doors. All of it stands
 * on the ground, 32 apart, and every number on it is the one Today, the Log and
 * Settings say (lib/you.ts).
 *
 * Before anybody has talked there is one thing to do here, and the page says what
 * will be on it instead of showing them noughts.
 */
export default function YouPage() {
  const you = useYou();
  const { life, streak } = you;
  const avatar = useYouAvatar({ name: you.name, nameKnown: you.nameKnown, size: 84 });
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [paywall, setPaywall] = useState<PaywallAsk | null>(null);
  const shut = () => setSheet(null);
  /* back from the Premium sheet's own doors, or Checkout's back arrow: it opens again where it was */
  usePaywallReturn(() => setPaywall({ reason: "Premium" }));

  /* The plan. Back from Checkout one sync switches Premium on, and from the portal one quietly takes the row Stripe now has. */
  const plan = usePlan(you.profile);
  const from = useStripeReturn();
  const back = useStripeReturns(from, plan, you.setPremium);
  /* what comes up by itself waits until nothing else is up, and never comes over the news of a payment */
  const clear = from !== undefined && from !== "checkout" && sheet === null && !avatar.sheet && paywall === null;
  const drop = usePriceDrop(plan.view, clear);
  useLevelUp(you.xp, clear && !drop.open && you.guest === false, () => setSheet({ is: "level" }));
  const retryPlan = () => { plan.retry(); if (you.profile === "failed") void you.loadProfile(); };
  /* nothing came: it is said once, and one key asks for all of it again */
  const again = () => { you.retry(); if (plan.failed) plan.retry(); };

  const none = !!life && life.recordings === 0;
  const nobodys = you.guest === true && !!life && life.recordings > 0;
  const wayTo = (a: Achievement) => practiseHref(a.skill ?? life!.next.skill, life!, you.spine!, you.pool);
  const earned = Array.isArray(you.badges) ? you.badges : null;
  /* said where it would have been, unless the page has said it of all of them already */
  const late = you.failed ? undefined : "Didn’t load";

  return (
    <main className="px-4 pb-[var(--nav-clear)] pt-7">
      <ScreenHeader
        title={nobodys && !you.name ? <span className="you-name" style={nameStyle("Put your name on it")}>Put your name on it</span> : <Name name={you.name} known={you.nameKnown} failed={you.profile === "failed"} onEdit={() => setSheet({ is: "name" })} />}
        barTitle="You"
        barTrailing={<Gear />}
        around={(heading) => (
          <Who coin={avatar.coin} heading={heading}>
            {nobodys ? <p className="you-line">{onlyHere(life!.recordings, you.asked)}</p> : <Level xp={you.xp} said={you.failed} onRetry={you.retryXp} />}
          </Who>
        )}
      />
      {avatar.problem}
      {nobodys ? <NobodysYet recordings={life!.recordings} asked={you.asked} /> : null}

      {none ? (
        <>
          <OnKey pose="asleep" size="min(148px, 17dvh)" className="mt-6"><KeyLink href="/">Talk for a minute</KeyLink></OnKey>
          <FiveToCome />
        </>
      ) : (
        <>
          {/* what the phone kept is still true with nothing read; with neither, the row says nothing rather than noughts */}
          {you.failed && !life ? null : <Facts facts={life && streak ? factsOf(life, streak.current, streak.longest) : null} />}
          {you.failed ? <ErrorState className="mt-6" {...wentWrong("Your numbers")} onRetry={again} help="You, a read that failed" /> : (
            <>
              <Five you={you} onOpen={(key) => setSheet({ is: "skill", key })} onPremium={() => setPaywall({ reason: "All nine skills", first: "skills" })} />
              {earned ? <Earned all={earned} wayTo={wayTo} onOpen={(a) => setSheet({ is: "earned", one: a.id })} onAll={() => setSheet({ is: "earned", one: null })} /> : <EarnedComing failed={you.badges === "failed"} onRetry={you.retryCounted} />}
            </>
          )}
        </>
      )}

      <nav aria-label="More" className="mt-8" data-look="you-doors">
        <LinkRow href="/say" label="Say it better" value={you.saying === "failed" ? late : you.saying ? sayValue(you.saying.saved) : null} note={you.saying && you.saying !== "failed" ? sayNote(you.saying.saved, you.saying.due) : null} look="say-door" />
        <LinkRow href="/shop" label="Shop" value={you.coins === "failed" ? late : you.coins === null ? null : coinsValue(you.coins)} look="shop-door" />
        <PlanPlace plan={plan} from={from} {...back} managing={sheet?.is === "plan"} said={you.failed} onRetry={retryPlan} onManage={() => setSheet({ is: "plan" })} onExplore={() => setSheet({ is: "have" })} onPremium={() => setPaywall({ reason: "Premium" })} />
      </nav>

      {avatar.sheet}
      {sheet?.is === "name" ? <NameSheet name={you.name} onSave={you.rename} onClose={shut} /> : null}
      {sheet?.is === "skill" ? <SkillSheet skill={sheet.key} you={you} onClose={shut} /> : null}
      {sheet?.is === "level" && you.xp && you.xp !== "failed" ? <LevelSheet total={you.xp.total} onClose={shut} /> : null}
      {sheet?.is === "earned" && earned ? <EarnedSheet all={earned} one={sheet.one} here={(rep) => !!you.spine?.some((r) => r.id === rep)} wayTo={wayTo} onOne={(a) => setSheet({ is: "earned", one: a.id })} onAll={() => setSheet({ is: "earned", one: null })} onClose={shut} /> : null}
      {sheet?.is === "have" ? <PremiumHave onClose={shut} /> : null}
      {sheet?.is === "plan" && plan.today ? <ManageSheet view={plan.view} today={plan.today} onClose={shut} onPlan={(row, isPremium) => { plan.adopt(row, isPremium); you.setPremium(isPremium); }} /> : null}
      {paywall ? <Paywall {...paywall} onClose={() => setPaywall(null)} /> : null}
      {drop.open && plan.today ? <PriceDropSheet view={plan.view} today={plan.today} from={drop.from} onClose={drop.close} /> : null}
    </main>
  );
}
