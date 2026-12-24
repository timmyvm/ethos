"use client";

import type { ReactNode } from "react";
import { Chevron } from "@/components/press/icons";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { ladderHere, portalHere } from "@/lib/app-money";
import {
  APPLE_COPY,
  ENDED,
  MANAGE_COPY,
  PENDING_LINE,
  appConfirmBody,
  appPlanWords,
  confirmBody,
  endingBody,
  endingTitle,
  manageLine,
  pictureLabel,
  retriedLine,
  stepLabels,
  unpaidLine,
  wholeDates,
  type PlanView,
} from "@/lib/plan-view";
import { formatAud } from "@/lib/pricing";
import { PriceLine } from "./PriceLine";

/**
 * What your plan says, from where it stands. ManageSheet.tsx is the half that cancels,
 * keeps and opens Stripe or Apple; this half is only words and their order, so every
 * state is drawn, and held, by handing it the facts (lib/premium-words.test.ts).
 *
 * In the iPhone app (lib/app-money.ts) it says where the plan stands and offers
 * Cancel plan, and nothing that pays or agrees to: no price, no line, no card, no
 * Keep my plan (3.1.1, 3.1.3). A plan the App Store sold is Apple's to change, on the
 * web too: one row opens Apple's own subscriptions.
 */
export type PlanBusy = "cancel" | "resume" | "card" | "row" | "apple" | null;
export interface PlanFacts {
  view: PlanView;
  today: Date;
  native: boolean;
  /** "Cancel your plan?" is up. */
  asking: boolean;
  busy: PlanBusy;
  error: string | null;
  /** What it came to, in the server's or our own sentence. */
  came: string | null;
}
interface PlanActs {
  onClose: () => void;
  onLeave: () => void;
  ask: (yes: boolean) => void;
  cancel: () => void;
  resume: () => void;
  portal: (from: "card" | "row") => void;
  manageApple: () => void;
}

export function PlanPages({ view, today, native, asking, busy, error, came, onClose, onLeave, ask, cancel, resume, portal, manageApple }: PlanFacts & PlanActs) {
  const apple = view.kind === "apple";
  const ladder = ladderHere(native) && !apple;
  const payments = portalHere(native) && !apple;
  const working = busy !== null;
  const frame = { label: MANAGE_COPY.manage, onClose, onLeave };
  const failed = error ? <p role="alert" data-look="plan-error" className="rise text-body">{error}</p> : null;

  if (asking) {
    return (
      <SheetPage
        {...frame}
        id="asking"
        look="plan-cancel"
        cross={false}
        title={MANAGE_COPY.confirmTitle}
        say={`${MANAGE_COPY.confirmTitle} ${ladder ? confirmBody(view, today) : appConfirmBody(view, today)}`}
        foot={
          <>
            {failed}
            {/* Backing out takes the failure with it: it was about something nobody is doing any more. */}
            <Key data-look="cancel-keep" disabled={working} onClick={() => ask(false)}>{MANAGE_COPY.keep}</Key>
            <Key tone="plain" danger data-look="cancel-now" busy={busy === "cancel"} onClick={cancel}>{MANAGE_COPY.cancel}</Key>
          </>
        }
      >
        <p className="text-body text-balance text-ink-2">{prices(ladder ? confirmBody(view, today) : appConfirmBody(view, today))}</p>
      </SheetPage>
    );
  }

  if (came) {
    const at = came.indexOf(". ");
    const [title, line] = at < 0 ? [came.replace(/\.$/, ""), null] : [came.slice(0, at), came.slice(at + 2)];
    return (
      <SheetPage {...frame} id="came" look="plan-came" title={title} say={came} foot={<Finish onClose={onClose} />}>
        {line ? <p className="text-body text-balance text-ink-2">{prices(line)}</p> : null}
      </SheetPage>
    );
  }

  const kind = view.kind;
  /* A plan whose payment was declined says so even once it is set to end: the charge still being tried is the thing to fix. And one set to end offers Keep, never a cancel the server would turn away. */
  const stands = apple
    ? "apple"
    : kind === "active" || kind === "floor"
      ? "runs"
      : view.declined && (kind === "ending" || kind === "pastDue" || kind === "unpaid")
        ? "declined"
        : kind === "ending"
          ? "ending"
          : kind === "incomplete"
            ? "pending"
            : "ended";
  const ending = view.cancelling && (kind === "ending" || kind === "unpaid");
  const appWords = ladder ? null : appPlanWords(view, today);
  const [title, line] = !ladder
    ? appWords && stands !== "ended"
      ? [appWords.title, appWords.line]
      : [ENDED.title, null]
    : stands === "runs"
      ? [`${formatAud(view.priceCents)} ${MANAGE_COPY.thisMonth}`, manageLine(view, today)]
      : stands === "ending"
        ? [endingTitle(view, today), endingBody(view, today)]
        : stands === "declined"
          ? [MANAGE_COPY.declined, kind === "unpaid" ? unpaidLine(view, today) : kind === "ending" ? endingBody(view, today) : retriedLine(view)]
          : stands === "pending"
            ? [MANAGE_COPY.pending, PENDING_LINE]
            : [ENDED.title, ENDED.line];

  const receipts = (label: string, note?: string) => <Row label={label} note={note} busy={busy === "row"} off={working} onClick={() => portal("row")} />;
  const cancelRow = (
    <button type="button" data-look="cancel-plan" data-danger="" aria-disabled={working || undefined} onClick={() => { if (!working) ask(true); }} className="go-row">
      {MANAGE_COPY.cancel}
    </button>
  );
  const rows = apple ? (
    <Row label={APPLE_COPY.manage} note={APPLE_COPY.manageNote} busy={busy === "apple"} off={working} onClick={manageApple} />
  ) : !payments ? (
    /* The app: a plan that renews, or whose renewal was declined, can be cancelled here. Nothing in the app pays for it, so one set to end has nothing to press. */
    !ending && (stands === "runs" || stands === "declined") ? cancelRow : null
  ) : stands === "ended" ? null : (
    <>
      {stands === "declined" && !ending ? receipts(MANAGE_COPY.receipts) : receipts(MANAGE_COPY.update, MANAGE_COPY.updateCaption)}
      {!ending && (stands === "runs" || stands === "declined") ? cancelRow : null}
    </>
  );
  const key = !payments ? null : ending ? (
    <Key busy={busy === "resume"} disabled={working && busy !== "resume"} onClick={resume}>{MANAGE_COPY.keep}</Key>
  ) : stands === "declined" ? (
    <Key busy={busy === "card"} disabled={working && busy !== "card"} onClick={() => portal("card")}>{MANAGE_COPY.updateCard}</Key>
  ) : null;

  return (
    <SheetPage {...frame} id={`plan-${stands}`} look="plan-sheet" title={title} say={`${title}. ${line ?? ""}`} foot={key ? <>{failed}{key}</> : undefined}>
      {line ? <p className="text-body text-balance text-ink-2">{prices(line)}</p> : null}
      {ladder && stands !== "ended" ? (
        <PriceLine size="m" at={kind === "incomplete" ? null : view.step} never={view.cancelling} names={stepLabels(view.calendar)} bleed={16} late={240} label={pictureLabel(view, today)} className="mt-6 mb-3" />
      ) : null}
      {rows ? <div className="mt-3">{rows}</div> : null}
      {failed && !key ? <div className="mt-2">{failed}</div> : null}
    </SheetPage>
  );
}

function Finish({ onClose }: { onClose: () => void }) {
  const close = useOverlayClose(onClose);
  return <Key data-look="plan-done" onClick={close}>{MANAGE_COPY.done}</Key>;
}

/** A price in a sentence stands out from it, and neither a price nor a date ever breaks. */
function prices(text: string): ReactNode {
  return wholeDates(text).split(/(A\$\d+\.\d{2})/).map((part, i) => (i % 2 ? <b key={i} className="font-semibold whitespace-nowrap text-ink">{part}</b> : part));
}

/** A row that opens something outside this sheet. While it is out it says so in the line it already has, so nothing under it moves, and the rest wait, but are never `disabled`: that would drop the keyboard's place to the page behind. */
function Row({ label, note, busy, off, onClick }: { label: string; note?: string; busy: boolean; off: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-disabled={off || undefined} aria-busy={busy || undefined} onClick={() => { if (!off) onClick(); }} className="go-row">
      <span className="min-w-0 flex-1">{label}{note ? <small>{busy ? MANAGE_COPY.busy : note}</small> : null}</span>
      {busy && !note ? <span className="aside">{MANAGE_COPY.busy}</span> : <Chevron />}
    </button>
  );
}
