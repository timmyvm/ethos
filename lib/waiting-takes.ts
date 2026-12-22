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
 * Log draw out); `waitingTakes` reads the outbox and the yes.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { aiConsentHere, aiConsentMissing, askAiConsent } from "./ai-consent";
import { recordingName, recordingTopic } from "./log";
import type { Pool } from "@/content/portfolio";
import { sendWaiting } from "./outbox-flush";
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
} from "./rep-outbox";
import { currentSession } from "./supabase-browser";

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
 * Whether takes wait on the yes to the AI services: the page holds no
 * yes and the server says it would refuse (lib/ai-consent.ts). Unknown
 * (offline, an error) is no: the line then says what the network does.
 */
export async function waitingOnConsent(): Promise<boolean> {
  if (await aiConsentHere()) return false;
  return aiConsentMissing();
}

/** The takes waiting to send for the account `me` (null signed out), the newest first. */
export async function waitingTakes(me: string | null, pool?: Pool): Promise<WaitingTake[]> {
  const mine = ownedBy(await outboxAll(), me);
  if (mine.length === 0) return [];
  const consent = await waitingOnConsent();
  return waitingFrom(mine, me, { consent, pool, inFlight: isInFlight });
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
    void (async () => {
      const me = (await currentSession().catch(() => null))?.userId ?? null;
      const next = await waitingTakes(me, poolRef.current?.()).catch(() => [] as WaitingTake[]);
      // Only the newest read stands: an older one landing late never wins.
      if (mine === seq.current) setTakes(next);
    })();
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
 * it asks through the gate on screen first (Agree sends it, Not now
 * leaves it waiting); otherwise it sends that take now, once
 * (lib/outbox-flush.ts `sendWaiting`). `sending` is the take going now
 * from this tap, `failed` the take whose last tap did not go through.
 */
export function useSendWaiting(after: () => void): {
  send: (take: WaitingTake) => Promise<void>;
  sending: string | null;
  failed: string | null;
} {
  const [sending, setSending] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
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
        }
        setFailed(null);
        setSending(take.id);
        const out = await sendWaiting(take.id).catch(() => null);
        setSending(null);
        if (out && (out.kind === "failed" || out.kind === "stop")) setFailed(take.id);
      } finally {
        busy.current = false;
        after();
      }
    },
    [after]
  );
  return { send, sending, failed };
}

/**
 * Delete a waiting take (the review of the premium-states round: nothing
 * in the flow could be taken back). It leaves the outbox at once, so no
 * flush sends it meanwhile, and the screen's undo toast offers it back
 * for UNDO_MS (components/ui/Toast.tsx): Undo puts the same take back,
 * its key and its audio untouched. A take being sent cannot be deleted
 * (the request is already on its way); the row offers no Delete then.
 */
export function useDeleteWaiting(after: () => void): {
  remove: (take: WaitingTake) => Promise<void>;
  /** The take just deleted, while its Undo stands; null otherwise. */
  undo: { key: number; put: () => Promise<void>; done: () => void } | null;
} {
  const [undo, setUndo] = useState<{ key: number; put: () => Promise<void>; done: () => void } | null>(null);
  const remove = useCallback(
    async (take: WaitingTake) => {
      if (isInFlight(take.id)) return;
      const rep = (await outboxAll()).find((r) => r.id === take.id);
      if (!rep) return;
      await outboxDelete(rep.id);
      after();
      const key = Date.now();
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
