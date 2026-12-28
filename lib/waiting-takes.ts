/**
 * The takes waiting to send (the premium-states plan, S4; L1-05, B02).
 *
 * The recording screen says "Your recording is saved on this device",
 * and it is: in the outbox (lib/rep-outbox.ts), until the server stores
 * it. Until now nothing else ever showed it, so a take that stalled, or
 * one held for the yes to the AI services, simply vanished from view
 * until the next open sent it. Today and the Log now show it, named as
 * a kept take is named, with its length, and with what will happen to
 * it: sent now on a tap, sent by itself once online, or waiting for the
 * yes.
 *
 * `waitingFrom` is pure (the outbox's rows in, the rows Today and the
 * Log draw out); `waitingTakes` reads the outbox and the yes. What the
 * Log's box says of one is `waitsSay`, and what it plays is `waitingSound`.
 */

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { askAiConsent, saidYes, waitsForYes } from "./ai-consent";
import { parseEnvelope, voiceOf } from "./envelope";
import type { WaitingState } from "./home-modes";
import { beginGoing, stopGoing } from "./going";
import { said } from "./landed";
import { sendHref } from "./late-show";
import { recordingName, recordingTopic } from "./log";
import type { Pool } from "@/content/portfolio";
import { sendWaiting } from "./outbox-flush";
import { phoneAccount } from "./phone-session";
import {
  DROPPED_EVENT,
  LANDED_EVENT,
  envelopeSeconds,
  isInFlight,
  ladder,
  outboxAll,
  outboxDelete,
  outboxPut,
  ownedBy,
  type OutboxRep,
  whatCame,
} from "./rep-outbox";

export interface WaitingTake {
  /** The outbox id: the take's key, which every send of it carries. */
  id: string;
  /** What the practice is called, as a kept take names it: "Today's practice", a lesson's name. */
  name: string;
  /** What was talked about, as the Log titles a recording. */
  topic: string;
  /** Its length from its envelope (samples over rate), whole seconds; null when it carried none. */
  seconds: number | null;
  /** When it was spoken (ms): its own `recordedAt`, else when it was held. */
  at: number;
  /** Held for the yes to the AI services: the server refuses it until then. */
  consent: boolean;
  /** Being sent in this tab now (the recording screen's ladder, or a tap). */
  sending: boolean;
}

/** The outbox's rows as the takes Today and the Log show, the newest first, this account's only. */
export function waitingFrom(
  reps: readonly OutboxRep[],
  me: string | null,
  opts: { consent?: boolean; pool?: Pool; inFlight?: (id: string) => boolean } = {}
): WaitingTake[] {
  const inFlight = opts.inFlight ?? (() => false);
  return ownedBy([...reps], me)
    .map((r) => {
      const row = { lesson_id: r.fields.lessonId ?? null, mode: r.fields.mode === "boss" ? ("boss" as const) : ("daily" as const) };
      const spoken = Number(r.fields.recordedAt);
      return {
        id: r.id,
        name: recordingName(row),
        topic: opts.pool ? recordingTopic(row, opts.pool) : recordingTopic(row),
        seconds: envelopeSeconds(r.fields.envelope),
        at: Number.isFinite(spoken) && spoken > 0 ? spoken : r.createdAt,
        consent: opts.consent === true,
        sending: inFlight(r.id),
      };
    })
    .sort((a, b) => b.at - a.at);
}

/**
 * What will happen to one, in the box it has on the Log, and the one thing that can be
 * done about it there: no key where nothing would come of pressing it. That it is safe is
 * the box's title. The line and the key never say each other, and neither does the `title`,
 * which is what the page says of it where there is nothing else on the Log: what it needs.
 */
export function waitsSay(state: WaitingState): { title: string; line: string; key: string | null } {
  switch (state) {
    case "offline": return { title: "It needs a signal", line: "It sends itself when you’re online.", key: null };
    /* the server refuses it until the yes to the AI services, and the key opens the question */
    case "consent": return { title: "It needs your yes", line: "It goes once you agree.", key: "Read and agree" };
    case "sending": return { title: "Your first score’s on its way", line: "Sending it now.", key: null };
    case "failed": return { title: "One press from your first score", line: "It didn’t go through.", key: "Try again" };
    case "send": return { title: "One press from your first score", line: "It sends itself, or you can send it now.", key: "Send it" };
  }
}

/** One of them to be heard: off the phone itself, and drawn as the line they watched themselves make. */
export interface WaitingSound { url: string; bars: number[] | null }
export async function waitingSound({ id, seconds }: Pick<WaitingTake, "id" | "seconds">): Promise<WaitingSound | null> {
  const rep = (await outboxAll().catch(() => [])).find((r) => r.id === id);
  if (!rep?.audio?.size) return null;
  const voice = seconds ? voiceOf(parseEnvelope(rep.fields.envelope ?? null), seconds) : null;
  return { url: URL.createObjectURL(rep.audio), bars: voice?.map((v) => v / 100) ?? null };
}

/** Whether they wait on the yes to the AI services, as it was last answered; null until it has been. */
let missing: boolean | null = null;

/**
 * The takes waiting to send for the account `me` (null signed out), the newest first. That
 * they wait is the phone's own to know, and it is said at once, with what the phone knows of
 * the yes (lib/ai-consent.ts `saidYes`): whether they really wait on one is a question to a
 * server, on the kind of signal that has recordings waiting, so it is said when it is
 * answered, if it is not what was said before.
 */
export async function waitingTakes(me: string | null, pool: Pool | undefined, say: (takes: WaitingTake[]) => void): Promise<void> {
  const mine = ownedBy(await outboxAll(), me);
  const as = (consent: boolean) => waitingFrom(mine, me, { consent, pool, inFlight: isInFlight });
  const first = missing ?? !saidYes();
  say(as(first));
  if (mine.length === 0) return;
  const consent = await waitsForYes();
  missing = consent;
  /* against what this read said, and not against what is known by now: another read may have learnt it meanwhile, and its answer was not for this screen */
  if (consent !== first) say(as(consent));
}

/**
 * The takes waiting on this device, kept current for a screen (Today, the
 * Log): read after mount, and again whenever one may have moved (a
 * landing or a take let go, the recorder's ladder stepping, the network
 * going or coming back). `takes` is null until the first read. `online`
 * is the browser's own word, read after mount.
 */
export function useWaitingTakes(poolOf?: () => Pool): {
  takes: WaitingTake[] | null;
  online: boolean;
  refresh: () => void;
} {
  const [takes, setTakes] = useState<WaitingTake[] | null>(null);
  const [online, setOnline] = useState(true);
  const seq = useRef(0);
  /* The topic pool, read when the takes are (after mount, never on the server). */
  const poolRef = useRef(poolOf);
  poolRef.current = poolOf;
  const refresh = useCallback(() => {
    const mine = ++seq.current;
    // Only the newest read stands: an older one landing late never wins.
    const say = (next: WaitingTake[]) => { if (mine === seq.current) setTakes(next); };
    waitingTakes(phoneAccount(), poolRef.current?.(), say).catch(() => setTakes((was) => was ?? []));
  }, []);
  useEffect(() => {
    refresh();
    const net = () => {
      setOnline(navigator.onLine !== false);
      refresh();
    };
    setOnline(navigator.onLine !== false);
    window.addEventListener(LANDED_EVENT, refresh);
    window.addEventListener(DROPPED_EVENT, refresh);
    window.addEventListener("online", net);
    window.addEventListener("offline", net);
    const off = ladder.subscribe(refresh);
    return () => {
      window.removeEventListener(LANDED_EVENT, refresh);
      window.removeEventListener(DROPPED_EVENT, refresh);
      window.removeEventListener("online", net);
      window.removeEventListener("offline", net);
      off();
    };
  }, [refresh]);
  return { takes, online, refresh };
}

/**
 * The tap on a waiting take (Today's row, the Log's): held for the yes,
 * it asks through the gate on screen first (Not now leaves it waiting).
 * Then it goes to the recorder and is sent from there, with its show
 * (lib/late-show.ts `sendHref`); a round of a game or a boss is sent from
 * here, once (lib/outbox-flush.ts `sendWaiting`). `sending` is the take
 * going now from this tap, `failed` the take whose last tap did not go through.
 */
export function useSendWaiting(after: () => void): {
  send: (take: WaitingTake) => Promise<void>;
  sending: string | null;
  failed: string | null;
} {
  const [sending, setSending] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const router = useRouter();
  const busy = useRef(false);
  const send = useCallback(
    async (take: WaitingTake) => {
      if (busy.current) return;
      busy.current = true;
      try {
        if (take.consent) {
          const yes = await askAiConsent("recorder");
          // Not now: the take stays waiting, and its row already says so.
          if (!yes) return;
          /* A yes said with no signal is kept here and goes on the account when there is one: so then it does send itself, and the box says that. */
          if (navigator.onLine === false) return;
        }
        setFailed(null);
        /* they asked for it, so they are there for it: the wait, the count and the stars, as if they had just stopped talking */
        const rep = isInFlight(take.id) ? null : (await outboxAll()).find((r) => r.id === take.id);
        const show = rep && sendHref(rep);
        if (show) return router.push(show);
        setSending(take.id);
        const out = await sendWaiting(take.id).catch(() => null);
        setSending(null);
        if (out && (out.kind === "failed" || out.kind === "stop")) setFailed(take.id);
      } finally {
        busy.current = false;
        after();
      }
    },
    [after, router]
  );
  return { send, sending, failed };
}

/**
 * Delete a waiting take. It leaves the outbox at once, so no flush sends
 * it meanwhile, and the strip over the tabs offers it back until they
 * leave the page (components/ui/Toast.tsx): Undo puts the same take back,
 * its key and its audio untouched. A take being sent offers no Delete; one that
 * set off while the question was up is deleted where it got to.
 */
export function useDeleteWaiting(after: () => void): {
  remove: (take: WaitingTake) => Promise<void>;
  /** The take just deleted, while its Undo stands; null otherwise. */
  undo: { key: number; put: () => Promise<void>; done: () => void } | null;
} {
  const [undo, setUndo] = useState<{ key: number; put: () => Promise<void>; done: () => void } | null>(null);
  const remove = useCallback(
    async (take: WaitingTake) => {
      const key = Date.now();
      /* It set off while they were being asked. They were told that it goes, so it does: from here if it did not get there, and from their account if it did. */
      const came = isInFlight(take.id) ? await whatCame(take.id) : null;
      if (came?.repId) {
        const { repId } = came;
        said([came]);
        beginGoing(repId, take.id);
        after();
        return setUndo({
          key,
          put: async () => { setUndo(null); stopGoing(repId); after(); },
          done: () => { void import("./recording-delete").then((m) => m.deleteRecording(repId)).catch(() => {}); setUndo((u) => (u?.key === key ? null : u)); },
        });
      }
      const rep = (await outboxAll()).find((r) => r.id === take.id);
      if (!rep) return after();
      await outboxDelete(rep.id);
      after();
      setUndo({
        key,
        put: async () => {
          setUndo(null);
          await outboxPut(rep);
          after();
        },
        done: () => setUndo((u) => (u?.key === key ? null : u)),
      });
    },
    [after]
  );
  return { remove, undo };
}
