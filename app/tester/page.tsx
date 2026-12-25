"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { StandsOn } from "@/components/ui/StandsOn";
import { Flow, Foot, TOP } from "@/components/press/Flow";
import { Key, KeyLink } from "@/components/press/Key";
import { Stand } from "@/components/press/Stand";
import { SendNumber } from "@/components/tester/SendNumber";
import { Confirm } from "@/components/ui/Confirm";
import { FooterShelf } from "@/components/ui/FooterShelf";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { CODE_COPY, CONSENT, JOINED_COPY } from "@/content/tester";
import {
  askedFrom,
  CODE_LENGTH,
  codeDigits,
  codeReady,
  isCurrentTester,
  type TesterRow,
} from "@/lib/tester";
import { checkTesterCode, fetchTester, joinTesting, stopTesting, useTesterNumber } from "@/lib/tester-client";
import { curly } from "@/lib/typeset";

/**
 * Tester mode's door (migration 0020, docs/testers.md): the code, then
 * the consent, then testing. Reached from Settings' Tester code row, and it
 * goes back where it came from.
 *
 * Nothing is stored until the agree tap. The code is checked by the
 * server with no session made and nothing written, so backing out of
 * the consent leaves no trace; the agree tap sends the code again with
 * the consent's version, and the server writes both in one row.
 *
 * An account that is already a tester (Settings' "Testing Ethos" row)
 * opens on what it agreed to, since when, and its tester number. One
 * that agreed to an older consent opens on the new one, with no code to
 * type (the server finds their row): from Settings, or once on their
 * next open (`from=open`, components/tester/TesterLayer.tsx), which
 * goes back to the screen it opened over.
 */
export default function TesterPage() {
  return (
    <Suspense fallback={<main className="px-4 pt-7" />}>
      <Tester />
    </Suspense>
  );
}

type Phase = "reading" | "code" | "consent" | "joined";

function Tester() {
  const params = useSearchParams();
  const router = useRouter();
  const fromParam = params.get("from");
  const from: "settings" | "welcome" | "open" =
    fromParam === "settings" ? "settings" : fromParam === "open" ? "open" : "welcome";
  /* Where back goes, after its slash: the door this came through, or,
     for the ask on the way in, the screen it opened over. */
  const backPath = (from === "open" ? askedFrom(params.get("back")) : `/${from}`).slice(1);
  const backHref = `/${backPath}`;
  const backLabel = from === "settings" ? "Settings" : "Back";
  const onward = from === "settings" ? JOINED_COPY.toSettings : JOINED_COPY.toWelcome;

  const [phase, setPhase] = useState<Phase>("reading");
  const [tester, setTester] = useState<TesterRow | null>(null);
  /** A tester on an older consent, reading the new one: no code asked. */
  const [renewing, setRenewing] = useState(false);
  /** Joined on this visit: the moment gets Demos; a return visit does not. */
  const [justJoined, setJustJoined] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchTester()
      .then((t) => {
        setTester(t);
        if (isCurrentTester(t)) setPhase("joined");
        else if (t) {
          setRenewing(true);
          setPhase("consent");
        } else setPhase("code");
      })
      .catch(() => setPhase("code"));
  }, []);

  /* The words land after the read, behind an empty main, and Chrome's
     scroll anchoring then carried Settings' scroll in: the page opened
     part way down, its title cut and its back link off screen. Once
     the read lands, it stands at its top. */
  const reading = phase === "reading";
  useLayoutEffect(() => {
    if (!reading) window.scrollTo(0, 0);
  }, [reading]);

  async function check() {
    if (!codeReady(code) || busy) return;
    setBusy(true);
    setError(null);
    const sent = code;
    const answer = await checkTesterCode(sent);
    setBusy(false);
    if (answer.ok) {
      setPhase("consent");
      return;
    }
    setError(answer.error);
    // A wrong code empties the cells (their edges stay red until the
    // next digit), so the number pad types straight into them again;
    // digits typed while it was being checked are left as they are.
    if (answer.status === 403) {
      setCode((now) => (now === sent ? "" : now));
      codeInput.current?.focus();
    }
  }

  async function agree() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const answer = await joinTesting(renewing ? null : code);
    setBusy(false);
    if (answer.ok && answer.tester) {
      setTester(answer.tester);
      if (renewing && from === "open") {
        // Asked on the way in: carry on where they were.
        router.replace(backHref);
        return;
      }
      // A first agree is the moment; agreeing again is just the facts.
      setJustJoined(!renewing);
      setRenewing(false);
      setPhase("joined");
      window.scrollTo({ top: 0 });
    } else if (!answer.ok) {
      // A wrong code here means the screen sat open while it changed, or
      // the row a renewing tester had is gone: back to the code, which
      // says so.
      if (answer.status === 403) {
        setCode("");
        setRenewing(false);
        setPhase("code");
      }
      setError(answer.error);
    }
  }

  /* Until the account's row answers, nothing: a tester opening this
     from Settings never sees the code's title flash before their own. */
  if (phase === "reading") return <main className="px-4 pt-7" />;

  if (phase === "joined" && tester) {
    return (
      <Joined
        tester={tester}
        moment={justJoined}
        back={{ href: `/${backPath}`, label: backLabel }}
        onward={{ href: backHref, label: onward }}
      />
    );
  }

  /* The consent's tap comes after its last line: the shelf follows the
     list instead of sticking over it, so on a short phone I agree is
     reached by scrolling past "Under 18?", never before it. */

  if (phase === "consent") {
    return (
      <main className="flex min-h-dvh flex-col px-4 pt-7">
        <ScreenHeader
          title={CONSENT.title}
          subtitle={curly(renewing ? CONSENT.renewLine : CONSENT.line)}
          back={{ href: `/${backPath}`, label: backLabel }}
        />
        <div key="consent" className="arrive-x mt-6 pb-8">
          <ConsentList />
        </div>
        <FooterShelf sticky={false} hairline={false}>
          {error && (
            <p role="alert" className="mb-3 text-body text-pretty">
              {error}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <Key busy={busy} onClick={() => void agree()}>{CONSENT.agree}</Key>
            {/* The decline leaves with nothing stored: the code was only
                checked, and no session was made for it. */}
            <KeyLink tone="quiet" href={backHref}>{CONSENT.decline}</KeyLink>
          </div>
        </FooterShelf>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col px-4 pt-7">
      <ScreenHeader
        title={CODE_COPY.title}
        subtitle={CODE_COPY.line}
        back={{ href: `/${backPath}`, label: backLabel }}
      />
      <form
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <CodeField
          inputRef={codeInput}
          value={code}
          invalid={error !== null}
          describedBy={error ? "tester-code-error" : undefined}
          onChange={(v) => {
            setCode(v);
            if (error) setError(null);
          }}
        />
        {/* The line under the cells holds its height, so the answer
            arriving never moves them. */}
        <p
          id="tester-code-error"
          role="alert"
          className="mt-2 min-h-[21px] text-caption text-bad-ink"
        >
          {error ?? ""}
        </p>
        {/* Under the cells, not on a shelf at the foot: a phone's number
            pad has no return key and covers the foot of the screen, so
            the tap stands where the pad leaves it in sight, as the
            sign-in form's does. */}
        <Key type="submit" disabled={!codeReady(code)} busy={busy} className="mt-4">{CODE_COPY.action}</Key>
      </form>
    </main>
  );
}

/**
 * Four digits as four fields, flat like any other: one real one lies over
 * them, so the phone's number pad, paste and one-time-code fill all work, and
 * the cells only draw what it holds. The next cell to fill wears the focus
 * line while the field has focus.
 */
function CodeField({
  inputRef,
  value,
  invalid,
  describedBy,
  onChange,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: string;
  invalid: boolean;
  describedBy?: string;
  onChange: (v: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative">
      <div aria-hidden className="grid grid-cols-4 gap-3">
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const digit = value[i] ?? "";
          const active = focused && (i === value.length || (i === CODE_LENGTH - 1 && value.length === CODE_LENGTH));
          return (
            <span
              key={i}
              className={`flex h-16 items-center justify-center rounded-control border-2 bg-well text-num-m transition-colors ${
                invalid ? "border-bad-edge" : active ? "border-ink" : "border-edge"
              }`}
            >
              {digit}
              {active && !digit && <span className="code-caret" />}
            </span>
          );
        })}
      </div>
      <input
        ref={inputRef}
        aria-label={CODE_COPY.label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        name="tester-code"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        enterKeyHint="go"
        /* No maxLength: it would cut a paste (" 1234", "Code: 1234") to
           its first four characters before codeDigits picks out the
           digits, which already keeps four at most. */
        autoFocus
        value={value}
        onChange={(e) => onChange(codeDigits(e.target.value))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 h-full w-full cursor-text rounded-control text-transparent caret-transparent opacity-0 focus-visible:outline-none!"
      />
    </div>
  );
}

/**
 * What testing keeps (every item named, consent version 3), then what
 * for, who sees it, how long, how it goes, and the parent: one list of
 * leads, the first holding the named list as lines of its own.
 */
function ConsentList() {
  return (
    <dl className="space-y-6">
      <div>
        <dt className="text-detail">{curly(CONSENT.keptLead)}</dt>
        <dd>
          <ul className="mt-2 space-y-3">
            {CONSENT.kept.map((k) => (
              <li key={k.lead} className="text-body text-pretty text-ink-2">
                <span className="font-semibold text-ink">{curly(k.lead)}.</span> {curly(k.text)}
              </li>
            ))}
          </ul>
        </dd>
      </div>
      {CONSENT.items.map((item) => (
        <div key={item.lead}>
          <dt className="text-detail">{curly(item.lead)}</dt>
          <dd className="mt-1 text-body text-pretty text-ink-2">
            {"link" in item ? <Linked text={curly(item.text)} link={item.link} /> : curly(item.text)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A consent line with its one word linked: Privacy opens in a new tab
 * (in the installed app, a sheet over it), so the consent and the code
 * typed before it are still here when it closes.
 */
function Linked({ text, link }: { text: string; link: { word: string; href: string } }) {
  const at = text.lastIndexOf(link.word);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <a
        href={link.href}
        target="_blank"
        rel="noopener"
        className="font-semibold text-ink underline decoration-go decoration-2 underline-offset-4"
      >
        {link.word}
      </a>
      {text.slice(at + link.word.length)}
    </>
  );
}

/**
 * The tester number (lib/tester.ts): how a friend tells Timothy which
 * row in his report is theirs, with Send (the share sheet, the number
 * typed in, #402) or Copy where the phone has none. Read from the
 * session after mount; a phone with no session shows nothing rather
 * than a guess.
 */
function TesterNumber({ label = JOINED_COPY.number, className = "" }: { label?: string; className?: string }) {
  const number = useTesterNumber() ?? null;
  return (
    <div className={`flex items-end justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <p className="text-body text-ink-2">{label}</p>
        <p className="mt-1 min-h-[38px] text-num-l whitespace-nowrap max-[359px]:text-num-m" aria-live="polite">
          {number ?? ""}
        </p>
      </div>
      {/* Sent and Copied are said from beside the key (SendNumber). */}
      {number && <SendNumber number={number} />}
    </div>
  );
}

function Joined({
  tester,
  moment,
  back,
  onward,
}: {
  tester: TesterRow;
  moment: boolean;
  back: { href: string; label: string };
  onward: { href: string; label: string };
}) {
  /* The date in the device's own words, after mount, so the server's
     render and the phone's agree. */
  const [since, setSince] = useState<string | null>(null);
  useEffect(() => {
    setSince(
      new Date(tester.consented_at).toLocaleDateString(undefined, { day: "numeric", month: "long" })
    );
  }, [tester.consented_at]);

  /* Stopping is asked on a sheet, which can be put away while the answer is on its way: how it went is kept here. */
  const [asking, setAsking] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [unstopped, setUnstopped] = useState<string | null>(null);
  async function stop() {
    setStopping(true);
    setUnstopped(null);
    const answer = await stopTesting();
    setStopping(false);
    if (answer.ok) {
      setStopped(true);
      return null;
    }
    const why = answer.error ?? JOINED_COPY.stopFailed;
    setUnstopped(why);
    return why;
  }

  if (stopped && !asking) {
    return (
      <main className="whole-page" data-no-tabs="">
        <div role="status">
          <h1 className="large-title">{JOINED_COPY.stopped}</h1>
          <p className="mt-2 text-read text-pretty text-ink-2">{JOINED_COPY.thanks}</p>
        </div>
        {/* a goodbye: his paw up, and he is not laughing about it */}
        <StandsOn pose="hello"><KeyLink href={onward.href}>{onward.label}</KeyLink></StandsOn>
      </main>
    );
  }

  /* The moment it switches on is an arrival, so Demos is there for it, on the
     same page as anything else that goes well, and the number is what it is for.
     The consent was the screen before, so it is not said twice. */
  if (moment) {
    return (
      <Flow>
        <div className="flex min-h-0 flex-1 flex-col" style={{ padding: `${TOP} var(--gutter) 0` }}>
          <h1 className="topic" style={{ marginTop: "min(26px, 3cqh)" }}>{JOINED_COPY.title}</h1>
          <p className="tip mt-2">{JOINED_COPY.line}</p>
          <TesterNumber label={JOINED_COPY.demos} className="mt-[min(28px,3.4cqh)]" />
          <Stand pose="celebrate" />
        </div>
        <Foot><KeyLink href={onward.href}>{onward.label}</KeyLink></Foot>
      </Flow>
    );
  }

  /* A return visit from Settings is a page of facts: since when, the
     number, and what was agreed to. */
  return (
    <main className="px-4 pb-[max(2rem,var(--safe-b))] pt-7">
      <ScreenHeader title={JOINED_COPY.title} subtitle={JOINED_COPY.line} back={back} />
      <p className="mt-2 min-h-[21px] text-caption text-ink-2">
        {since ? JOINED_COPY.since(since) : ""}
      </p>
      <TesterNumber className="mt-8" />
      <h2 className="section-head mt-12">{JOINED_COPY.agreed}</h2>
      <div className="mt-4">
        <ConsentList />
      </div>
      {/* Stop testing (#416): collection carries on after the test (#405), so the
          page that says what was agreed to also says how to end it. It is asked
          twice, on the sheet everything is asked twice on (components/ui/Confirm.tsx),
          and nothing is deleted, so its key is not a red one. */}
      <section className="mt-12">
        <p className="text-body text-ink-2">{JOINED_COPY.goesOn}</p>
        <Key tone="plain" className="mt-4" busy={stopping} onClick={() => setAsking(true)}>{JOINED_COPY.stop}</Key>
        {unstopped && !asking ? <p role="alert" className="go-foot">{unstopped}</p> : null}
        {asking ? (
          <Confirm
            look="stop-testing"
            title={JOINED_COPY.stopTitle}
            goes={JOINED_COPY.stopGoes}
            stays={JOINED_COPY.stopStays}
            action={JOINED_COPY.stop}
            keep={JOINED_COPY.stopNo}
            tone="go"
            onYes={stop}
            onClose={() => setAsking(false)}
          />
        ) : null}
      </section>
    </main>
  );
}
