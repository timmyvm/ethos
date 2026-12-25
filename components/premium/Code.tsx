"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Chevron } from "@/components/press/icons";
import { Key } from "@/components/press/Key";
import { useKeysHeight } from "@/components/ui/Confirm";
import { Field } from "@/components/ui/Field";
import { codeHere } from "@/lib/app-money";
import { heldProfile } from "@/lib/client-data";
import { forgetProfile } from "@/lib/held";
import { isNativeApp } from "@/lib/native";
import { MONEY_LINES } from "@/lib/paywall-v2-copy";
import { CODE_COPY, STORE_COPY } from "@/lib/plan-view";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useNativeApp } from "@/lib/use-native";
import { NotNow, PremiumSheet } from "./PremiumSheet";
import { YoureIn } from "./YoureIn";

/** A code typed and not yet sent outlives the sheet (#445): a sheet goes down under a stray swipe. Memory only: a reload starts clean. */
let keptCode = "";

export interface Code {
  code: string;
  setCode: (next: string) => void;
  busy: boolean;
  /** Why it was not taken, in one sentence. */
  wrong: string | null;
  /** It was, and Premium is on. */
  taken: boolean;
  redeem: () => void;
  field: RefObject<HTMLInputElement | null>;
  /** The sheet is on its way out: what is still being asked is said by the page under it, or by nobody. */
  leave: () => void;
  /** Premium is on: the page behind reads again, once, by whichever way they leave. */
  moveOn: () => void;
}

/**
 * Premium by invite code (app/api/redeem), for the row in Settings, Help (`CodeRow`)
 * and for the one in the web's Premium sheet. On the web only: the app never takes one,
 * whatever drew the key (App Review 3.1.1), and the route refuses it there as well.
 *
 * `onIn` hears that it worked the moment it has, wherever the sheet is by then, so the page
 * under it can have it by the time the sheet goes. Without either the page is loaded again.
 */
export function useCode(onUnlocked?: () => void, onIn?: () => void): Code {
  const [code, setCodeState] = useState(() => keptCode);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [taken, setTaken] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const setCode = (next: string) => {
    keptCode = next;
    setCodeState(next);
    /* they are putting it right: nobody is told off while they type */
    setWrong(null);
  };

  const moved = useRef(false);
  const moveOn = useCallback(() => {
    if (moved.current) return;
    moved.current = true;
    if (onUnlocked) onUnlocked();
    else window.location.reload();
  }, [onUnlocked]);

  /** Put away, by any way out, and the page it was put away over. */
  const gone = useRef(false);
  const [over] = useState(() => (typeof window === "undefined" ? "" : window.location.pathname));
  const leave = useCallback(() => { gone.current = true; }, []);
  useEffect(() => {
    gone.current = false;
    return leave;
  }, [leave]);

  async function redeem() {
    if (!code.trim() || busy || !codeHere(isNativeApp())) return;
    setBusy(true);
    setWrong(null);
    try {
      const db = supabaseBrowser();
      const token = db ? (await db.auth.getSession()).data.session?.access_token : null;
      if (!token) return setWrong(CODE_COPY.first);
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ code: code.trim() }),
      });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !body?.ok) return setWrong((res.status < 500 && body?.error) || CODE_COPY.failed);
      keptCode = "";
      field.current?.blur();
      forgetProfile();
      onIn?.();
      if (!gone.current) return setTaken(true);
      /* It worked with nobody looking: the page it was over reads again, or it would go on selling what they have. Not one they have left, nor one in the middle of something, which a reload would lose: those read it next. */
      if (!onUnlocked && window.location.pathname === over) moveOn();
    } catch {
      setWrong(navigator.onLine === false ? MONEY_LINES.offline.text : CODE_COPY.failed);
    } finally {
      setBusy(false);
    }
  }

  return { code, setCode, busy, wrong, taken, redeem: () => void redeem(), field, leave, moveOn };
}

/**
 * Where the code is typed. What helps and what was wrong with it take the same place
 * under the field, and that place is there from the start, so the sheet has one height
 * whatever it has to say. A phone's keyboard lies over the foot of a sheet, so this one
 * stands on it.
 */
export function CodePage({ code: it, back, onClose }: { code: Pick<Code, "code" | "setCode" | "busy" | "wrong" | "redeem" | "field" | "leave">; /** opened from the sheet that sells: the quiet words go back to it */ back?: () => void; onClose: () => void }) {
  const box = useRef<HTMLFormElement>(null);
  const keys = useKeysHeight(box);
  useEffect(() => {
    const frame = requestAnimationFrame(() => it.field.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [it.field]);
  /* it was not that one: back where it is put right, as every other form does */
  useEffect(() => {
    if (it.wrong) it.field.current?.focus({ preventScroll: true });
  }, [it.wrong, it.field]);
  return (
    <PremiumSheet
      id="code"
      title={CODE_COPY.head}
      onClose={onClose}
      onLeave={it.leave}
      foot={
        <>
          <Key tone="card" type="submit" form="premium-code-form" busy={it.busy} disabled={!it.code.trim()} wants={CODE_COPY.wants}>{CODE_COPY.unlock}</Key>
          {back ? <Key tone="quiet" onClick={back}>{STORE_COPY.notNow}</Key> : <NotNow onClose={onClose} />}
          {keys ? <div aria-hidden="true" style={{ height: keys }} /> : null}
        </>
      }
    >
      <form ref={box} id="premium-code-form" className="code-form" onSubmit={(e) => { e.preventDefault(); it.redeem(); }}>
        <Field
          id="premium-code"
          name="invite-code"
          label={CODE_COPY.head}
          named
          help={CODE_COPY.help}
          error={it.wrong}
          ref={it.field}
          value={it.code}
          onChange={(e) => it.setCode(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
      </form>
    </PremiumSheet>
  );
}

/** The sheet by itself, down to "You’re in". */
function CodeSheet({ onClose, onTaken, onIn }: { onClose: () => void; /** they are done with "You’re in" */ onTaken: () => void; /** it worked, wherever the sheet is by then */ onIn: () => void }) {
  const it = useCode(onTaken, onIn);
  return it.taken ? <YoureIn onClose={it.moveOn} onDone={it.moveOn} /> : <CodePage code={it} onClose={onClose} />;
}

/**
 * "I have a code", the last row of Settings, Help: only somebody who was given one goes
 * looking for it, so it is on no page about money. In a browser alone (the app never takes
 * one: App Review 3.1.1), and not for somebody this visit has read to have Premium already.
 */
export function CodeRow() {
  const native = useNativeApp();
  const [has, setHas] = useState(true);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => setHas(!!heldProfile()?.premium), []);
  if (!codeHere(native) || (has && !open)) return null;
  return (
    <>
      <button type="button" data-look="premium-code-door" aria-haspopup="dialog" className="go-row" onClick={() => setOpen(true)}>
        <span className="min-w-0 flex-1">{CODE_COPY.row}</span>
        <Chevron className="flex-none" />
      </button>
      {open ? <CodeSheet onIn={() => setHas(true)} onTaken={() => setOpen(false)} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
