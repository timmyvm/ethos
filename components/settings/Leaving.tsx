"use client";

import { useEffect, useState } from "react";
import { ActionRow, Section } from "@/components/settings/Rows";
import { Address } from "@/components/settings/Address";
import { Confirm, NO_UNDO, RedRow } from "@/components/ui/Confirm";
import { Field } from "@/components/ui/Field";
import { StandsOn } from "@/components/ui/StandsOn";
import { Key } from "@/components/press/Key";
import { SIGNED_OUT_HOME } from "@/lib/account-gate";
import { APPLE_BILLING, APPLE_SUBSCRIPTIONS_URL, readAppleBilling, signOutEverywhere } from "@/lib/account-settings";
import { deleteAccount, signOut, signOutGuest } from "@/lib/auth";
import { manageSubscriptions } from "@/lib/native-store";
import { DELETE_ANY_PLAN, appDeletePlanLine, deletePlanLine, type PlanKind } from "@/lib/plan-view";
import { useNativeApp } from "@/lib/use-native";
import { usePlan } from "@/lib/use-plan";

/** The plans Stripe bills, which deleting the account ends (lib/account-delete.ts step 1). */
const WEB_PLAN_KINDS: readonly PlanKind[] = ["active", "floor", "ending", "pastDue", "unpaid", "incomplete"];

const toSignIn = () => { window.location.href = SIGNED_OUT_HOME; };

/** Apple's own subscriptions: the store's sheet in the app, Apple's page where it cannot open. `beside`: in a tab of its own, so what is on this page stays. */
async function openAppleSubscriptions(beside: boolean): Promise<void> {
  const shown = await manageSubscriptions().catch(() => ({ status: "unavailable" as const }));
  if (shown.status === "shown") return;
  if (beside) window.open(APPLE_SUBSCRIPTIONS_URL, "_blank", "noopener,noreferrer");
  else window.location.href = APPLE_SUBSCRIPTIONS_URL;
}

/** Whether an App Store plan of theirs goes on being billed whatever is done here: null until it is read, and false where it cannot be. */
function useAppleBilling(): boolean | null {
  const [bills, setBills] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void readAppleBilling().then((b) => { if (live) setBills((was) => was === true || b); });
    return () => { live = false; };
  }, []);
  return bills;
}

/** Ethos cannot stop a plan Apple bills (App Review 3.1.2), so whoever is about to go is told, with the way to it. */
const KeepsBilling = ({ line }: { line: string }) => <span data-apple-bills="">{line} <button type="button" onClick={() => void openAppleSubscriptions(true)} className="text-link">{APPLE_BILLING.manage}</button></span>;

/**
 * The ways out of an account, in the order of how much they take: out of this phone, out
 * of every phone, and all of it gone.
 *
 * `onGone`: the server holds nothing of theirs any more. `onOut`: this phone had been
 * signed out already, so it could not end the others, and they may still be in.
 */
export function Leaving({ email, onGone, onOut }: { email: string | null; onGone: (left: Left) => void; onOut: () => void }) {
  const [going, setGoing] = useState(false);
  const [asking, setAsking] = useState<"everywhere" | null>(null);
  /** Why they are still in, everywhere. Here as well as on the sheet, which can be put away while the answer is on its way. Once it has been read there and put away it is not said again here. */
  const [stayed, setStayed] = useState<string | null>(null);

  async function here() {
    setGoing(true);
    await signOut();
    // Sign-in, and not Today: a phone that is signed out is asked for an account there.
    toSignIn();
  }
  async function everywhere() {
    setStayed(null);
    const r = await signOutEverywhere();
    if (r.ok) return toSignIn();
    if (r.out) { onOut(); return null; }
    const why = r.error ?? "That didn’t go through. Try again.";
    setStayed(why);
    return why;
  }

  return (
    <>
      <Section held title="Leaving" look="settings-leaving">
        <ActionRow label="Sign out" busy={going} onClick={() => void here()} />
        <ActionRow label="Sign out everywhere" asks onClick={() => setAsking("everywhere")} />
        {stayed && !asking ? <p role="alert" className="text-caption text-pretty text-bad-ink">{stayed}</p> : null}
      </Section>
      {/* what cannot be taken back stands by itself */}
      <Section held className="held-apart"><DeleteAccount onGone={onGone} /></Section>
      {asking === "everywhere" ? (
        <Confirm
          title="Sign out everywhere?"
          line={<>Every phone and browser that is signed in to <Address strong then=",">{email ?? "your account"}</Address> this one too. Your recordings stay.</>}
          action="Sign out everywhere"
          keep="Stay signed in"
          tone="go"
          onYes={everywhere}
          onClose={() => { setAsking(null); setStayed(null); }}
        />
      ) : null}
    </>
  );
}

/** What is left behind once an account is gone: whether a plan of theirs ended with it, and whether Apple goes on billing one. */
type Left = { plan: boolean; bills: boolean };

/**
 * All of it, for good: typed out first, because there is nothing to put back. The one row in
 * the app that deletes an account, its question and what it says of a plan with it. It is the
 * last row of the page about the account, and of Privacy and data (App Review 5.1.1(v)),
 * and in both it asks at once: somebody who wants to leave and is shown another page first
 * takes it that they are being put off. `asked` is that they came here for this.
 */
export function DeleteAccount({ onGone, asked = false }: { onGone: (left: Left) => void; asked?: boolean }) {
  const native = useNativeApp();
  const plan = usePlan();
  const bills = useAppleBilling();
  const [asking, setAsking] = useState(asked);
  const [typed, setTyped] = useState("");
  const [undeleted, setUndeleted] = useState<string | null>(null);

  /*
   * What becomes of a plan is said before anybody types DELETE. A web plan ends at once, with
   * no refund for the rest of its month; in the app that line names no price. An App Store plan
   * is Apple's, and goes on: the plan as this page reads it says so as soon as it lands,
   * whichever of the two reads answers first (lib/apple-plan.ts `appleMayRenew`).
   */
  const planKnown = plan.today !== null && plan.view.kind !== "unknown";
  const webPlan = planKnown && WEB_PLAN_KINDS.includes(plan.view.kind);
  const apple = bills === true || (planKnown && plan.view.kind === "apple" && plan.view.apple !== null && plan.view.apple.state !== "ending");
  const planLine = apple && !webPlan ? null : planKnown ? (native ? appDeletePlanLine : deletePlanLine)(plan.view, plan.today as Date) : DELETE_ANY_PLAN;

  async function all() {
    setUndeleted(null);
    const r = await deleteAccount({ plan: planKnown ? webPlan : true });
    if (r.ok) { onGone({ plan: webPlan, bills: apple }); return null; }
    const why = r.error ?? "That didn’t go through. Try again.";
    setUndeleted(why);
    return why;
  }
  return (
    <>
      <RedRow look="settings-delete" onPress={() => { setTyped(""); setAsking(true); }}>Delete your account</RedRow>
      {/* the sheet can be put away while the answer is on its way; one that was read on it is not said again here */}
      {undeleted && !asking ? <p role="alert" className="text-caption text-pretty text-bad-ink">{undeleted}</p> : null}
      {apple ? <p className="text-caption text-pretty text-ink-2">{APPLE_BILLING.account}</p> : null}
      {asking ? (
        <Confirm
          title="Delete your account?"
          goes={<>Every recording, transcript and score on it, and the account.{planLine ? <span className="mt-2 block">{planLine}</span> : null}</>}
          stays={apple ? <KeepsBilling line={APPLE_BILLING.account} /> : undefined}
          action="Delete everything"
          ready={typed.trim() === "DELETE"}
          wants="Type DELETE"
          final={NO_UNDO}
          onYes={all}
          onClose={() => { setAsking(false); setUndeleted(null); }}
        >
          <Field
            className="mt-5"
            id="delete-confirm"
            name="confirm"
            label="Type DELETE to delete your account"
            named
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            // Return puts the keyboard away and deletes nothing.
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoCapitalize="characters"
            enterKeyHint="done"
            placeholder="DELETE"
          />
        </Confirm>
      ) : null}
    </>
  );
}

/**
 * An account the guest login made for this phone (docs/guest-login.md). Nobody can sign in
 * to it again, so signing out of it deletes it, and there is one way out and not three. It is
 * the last row of Privacy and data; and with a `line` it is the whole of the page about the
 * account, which has nothing else on it: what that line says, and him in front of a room, on
 * the one key.
 */
export function GuestLeaving({ children = "Sign out and delete it all", line }: { /** what it is called where it stands */ children?: string; line?: string }) {
  const known = useAppleBilling();
  const [reading, setReading] = useState(false);
  const [asking, setAsking] = useState<{ bills: boolean } | null>(null);
  async function ask() {
    /* Not read yet: it is read now, so a plan that goes on being billed is never left unsaid. */
    setReading(known === null);
    const bills = known ?? (await readAppleBilling());
    setReading(false);
    setAsking({ bills });
  }
  const sure = asking ? (
    <Confirm
      title="Delete everything here?"
      goes="This guest account, and every recording on it. Nobody can sign in to it again."
      stays={asking.bills ? <KeepsBilling line={APPLE_BILLING.guest} /> : undefined}
      action="Delete it and sign out"
      final={NO_UNDO}
      keep="Stay signed in"
      onYes={async () => { await signOutGuest(); toSignIn(); }}
      onClose={() => setAsking(null)}
    />
  ) : null;
  if (line) {
    return (
      <>
        <p className="mt-1 text-body text-pretty text-ink-2">{line}</p>
        {known ? <p className="mt-2 text-body text-pretty">{APPLE_BILLING.guest}</p> : null}
        <StandsOn pose="hello"><Key tone="bad" data-look="settings-guest-out" aria-haspopup="dialog" busy={reading} onClick={() => void ask()}>{children}</Key></StandsOn>
        {sure}
      </>
    );
  }
  return (
    <>
      <RedRow look="settings-guest-out" busy={reading} onPress={() => void ask()}>{children}</RedRow>
      {known ? <p className="text-caption text-pretty text-ink-2">{APPLE_BILLING.guest}</p> : null}
      {sure}
    </>
  );
}

/** By the time this is drawn the server holds nothing. There are no tabs under it, and nothing moves them on but them. */
export function AllGone({ plan, bills }: { plan: boolean; bills: boolean }) {
  const native = useNativeApp();
  /* eslint-disable-next-line @next/next/no-html-link-for-pages -- a fresh load: what this visit has read of them goes with it */
  const again = (tone: "go" | "quiet") => <a href="/welcome" className="key" data-tone={tone}>Start again</a>;
  return (
    /* its title is as high as the one on the page they were on, with its bar */
    <main className="whole-page pt-[calc(var(--safe-t)+52px)]!" data-no-tabs="">
      <div role="status">
        <h1 className="large-title">That’s all of it gone</h1>
        <p className="mt-1 text-body text-pretty text-ink-2">{plan ? "Nothing of yours is left here, and your plan has ended." : "Nothing of yours is left here."}</p>
        {bills ? <p className="mt-3 text-body text-pretty">{APPLE_BILLING.account}</p> : null}
      </div>
      <StandsOn pose="hello" says={bills ? again("quiet") : undefined}>
        {bills ? <Key onClick={() => void openAppleSubscriptions(!native)}>{APPLE_BILLING.manage}</Key> : again("go")}
      </StandsOn>
    </main>
  );
}
