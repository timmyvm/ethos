"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { AiConsentGate } from "@/components/AiConsentGate";
import { AiReport } from "@/components/AiReport";
import { SupportSheet } from "@/components/SupportSheet";
import { MicBlocked, useMicBlock, type MicBlock } from "@/components/PermissionHelp";
import { Flow } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Kept } from "@/components/rep/Kept";
import { LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { Confirm, RedRow, type ConfirmProps } from "@/components/ui/Confirm";
import { ErrorLine, ErrorState } from "@/components/ui/ErrorState";
import { late } from "@/components/ui/Late";
import { News, OnItsWay } from "@/components/ui/OnItsWay";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { askAiConsent } from "@/lib/ai-consent";
import type { BrowserFamily } from "@/lib/permission-help";
import { takeOutcome } from "@/lib/take-outcome";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { Unknown } from "@/components/ui/Unknown";

/**
 * Waiting and failing, on their own (components/ui: Skeleton, ErrorState, Confirm, Late), so each can
 * be looked at in every size without a server that has to be slow or broken first. `?of=` says which.
 */
const LINES = ["96%", "88%", "93%", "71%"] as const;

function Bench() {
  const of = useSearchParams().get("of") ?? "words";
  return (BENCH[of] ?? BENCH.words)();
}

const BENCH: Record<string, () => ReactNode> = {
  /* the dots beside the very words they stand for, line by line */
  words: () => (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="On its way" back={{ href: "/workbench/wrong", label: "Bench" }} />
      <p className="mt-6 text-body">The bold one, the thing about habits is that nobody ever tells you how long the boring part goes on for before it starts to feel like yours.</p>
      <Skeleton now type="text-body" lines={LINES} />
      <div className="mt-6 flex items-center gap-4">
        <Skeleton now shape="disc" className="size-16 flex-none" />
        <div className="min-w-0 flex-1"><Skeleton now type="text-title" lines={["64%"]} /><Skeleton now type="text-caption" lines={["82%"]} /></div>
      </div>
      <p className="mt-6 text-title">A title</p>
      <Skeleton now type="text-title" lines={[100]} />
      <p className="mt-4 text-caption">A caption under it, on one line</p>
      <Skeleton now type="text-caption" lines={[212]} />
      <Skeleton now shape="box" className="mt-6 h-14 w-full" />
      <div className="mt-4 flex items-center justify-between text-row"><span>Goal</span><Unknown label="Goal didn’t load" /></div>
      <Skeleton now className="mt-4 h-4 w-44" />
      <Skeleton now className="mt-2 h-3 w-52" />
    </main>
  ),
  /* one page before and after: nothing on it may move */
  plan: () => <Plan />,
  /* a page that did not load, one step in, and one that is a tab */
  failed: () => (
    <main className={PAGE_CLASS}>
      <ErrorState page back={{ href: "/workbench/wrong", label: "Settings" }} title="Your plan didn’t load" body="Nothing about it has changed." where="the bench" onRetry={again} />
    </main>
  ),
  tab: () => (
    <main className={PAGE_CLASS}>
      <ErrorState page title="Your Log didn’t load" body="Every recording in it is safe." where="the bench" onRetry={again}>
        <div className="segmented mt-4" style={{ "--segments": 2 } as CSSProperties}><button type="button" className="segmented-option" aria-checked="true">Daily</button><button type="button" className="segmented-option">Games</button></div>
      </ErrorState>
    </main>
  ),
  /* the longest words there are */
  long: () => (
    <main className={PAGE_CLASS}>
      <ErrorState page back={{ href: "/workbench/wrong", label: "Privacy and data" }} title="What you’ve learned to say better didn’t load" body="Every phrase in it is safe, and so is everything you said before you saved it." where="the bench" onRetry={again} />
    </main>
  ),
  /* as a page that has not moved yet has it: under a title of its own, with rows after it */
  inside: () => (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Plan" back={{ href: "/workbench/wrong", label: "Settings" }} />
      <Section className="mt-4"><ErrorState title="Your plan didn’t load" body="Nothing about it has changed." onRetry={again} /></Section>
    </main>
  ),
  /* a part of a page that otherwise works */
  part: () => (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="You" />
      <h2 className="section-head mt-6">Your skills</h2>
      <ErrorLine className="mt-1" onRetry={again}>Your skills didn’t load.</ErrorLine>
      <h2 className="section-head mt-8">Earned</h2>
      <ErrorLine className="mt-1" onRetry={again}>What you’ve earned didn’t load. It’s safe.</ErrorLine>
      <Section><LinkRow href="/workbench/wrong" label="Shop" /></Section>
    </main>
  ),
  /* the last row of a page, and what it asks */
  red: () => (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Your account" back={{ href: "/workbench/wrong", label: "Settings" }} />
      <Section title="Leaving">
        <LinkRow href="/workbench/wrong" label="Sign out" />
        <RedRow ask={{ title: "Delete your account?", goes: "Every recording, its words and its number.", stays: "Nothing.", action: "Delete it", keep: "Keep it", onYes: soon }}>Delete your account</RedRow>
      </Section>
    </main>
  ),
  /* what is on its way, in the three places it stands */
  way: () => (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="On its way" back={{ href: "/workbench/wrong", label: "Bench" }} />
      <div className="mt-5 grid gap-4">
        <OnItsWay title="Your 0:41 is safe" line="It goes once you agree." onPress={() => {}} opens="Open your recording" right={<Key size="s" onClick={() => {}}>Read and agree</Key>} />
        <OnItsWay title="Your 0:41 is safe" line="It sends itself, or you can send it now." onPress={() => {}} opens="Open your recording" right={<Key size="s" onClick={() => {}}>Send it</Key>} />
        <OnItsWay title="Your 0:41 is safe" line="It sends itself when you’re online." onPress={() => {}} opens="Open your recording" />
        <News>Waiting for a signal</News>
        <OnItsWay title="Your payment’s in" line="Premium turns on by itself, usually within a minute." right="dots" />
        <OnItsWay title="Open the link I sent to" line={<>verylongaddress.for.somebody@example.com <span className="mt-1 flex gap-5"><button type="button" className="text-link">Send it again</button><button type="button" className="text-link">Keep the old one</button></span></>} />
        <OnItsWay title="It’s taking longer than it should" line={<>Your money is safe. <a href="mailto:hello@speakethos.com" className="text-link">Write to me</a></>} />
      </div>
    </main>
  ),
  /* a sheet whose code takes its time, and one whose code never comes */
  late: () => <Opens it={Slow} />,
  never: () => <Opens it={Never} />,
  /* a small sheet over a big one: the page behind is as dark as with one */
  two: () => <Two />,
  mic: () => <Mic />,
  report: () => <Report />,
  /* the support line, over what was being looked at */
  support: () => <main className={PAGE_CLASS}><ScreenHeader title="Scoring your recording" /><SupportSheet onClose={() => {}} back="wait" /></main>,
  /* one sheet that goes from a short thing to a long one, and back */
  grows: () => <Grows />,
  /* the question about the two services, over a page; `&at=` is where it is asked, which names it */
  consent: () => <Consent />,
  /* a recording that did not get through: `&status=` is what came back, `&off`, `&loose` is one that is only on this screen, `&unasked` somebody who has not said yes */
  kept: () => <Safe />,
  one: () => <Asks title="Delete this recording?" line="Its sound, its words and its number." action="Delete it" />,
  both: () => <Asks title="Delete all 22 recordings?" goes="Their sound, words and numbers. Your record goes blank, and your days in a row and stars start again." stays="Your account, coins and saved phrases." action="Delete them" keep="Keep them" />,
  orange: () => <Asks title="Sign out everywhere?" goes={<>Every phone and browser signed in as <b className="font-semibold">tim@example.com</b>, this one too.</>} stays="Your recordings, on your account." action="Sign out everywhere" keep="Stay signed in" tone="go" />,
  typed: () => <Asks title="Delete your account?" goes="Every recording, its words and its number." action="Delete it" ready={false} wants="Type DELETE" />,
  refused: () => <Asks title="Take back your yes?" goes="Your yes. The next thing you record waits here until you say it again." stays="Every recording and number you have." action="Withdraw it" tone="go" onYes={async () => "That didn’t go through. Nothing has changed."} />,
};

function Said({ onClose }: { onClose: () => void }) {
  return (
    <SheetPage id="here" label="Here it is" title="Here it is" onClose={onClose} foot={<Key onClick={onClose}>Good</Key>}>
      <p className="text-read text-ink-2">Three lines of it, where the dots were, on the sheet that was up already, and with a little more to say than the dots had room for, so its top edge goes up.</p>
      <Section title="A part of it"><LinkRow href="/workbench/wrong" label="A row" /><LinkRow href="/workbench/wrong" label="Another" /></Section>
    </SheetPage>
  );
}
const Slow = late(() => new Promise<typeof Said>((come) => window.setTimeout(() => come(Said), 1400)));
const Never = late<{ onClose: () => void }>(() => new Promise((_, no) => window.setTimeout(no, 500)));
function Opens({ it: It }: { it: ComponentType<{ onClose: () => void }> }) {
  const [up, setUp] = useState(false);
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Late" back={{ href: "/workbench/wrong", label: "Bench" }} />
      <Key className="mt-6" onClick={() => setUp(true)}>Open it</Key>
      {up ? <It onClose={() => setUp(false)} /> : null}
    </main>
  );
}
function Two() {
  const [big, setBig] = useState(true);
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Two of them" back={{ href: "/workbench/wrong", label: "Bench" }} />
      <Key className="mt-6" onClick={() => setBig(true)}>Open it</Key>
      {big ? (
        <SheetPage id="big" label="Your 0:41" title="Your 0:41" onClose={() => setBig(false)} foot={<Key onClick={() => {}}>Send it</Key>}>
          <p className="text-read text-ink-2">It sends itself when you’re online.</p>
          <div style={{ height: 260 }} />
          <RedRow ask={{ title: "Delete this recording?", line: "Its sound, its words and its number.", action: "Delete it", onYes: soon }}>Delete this recording</RedRow>
        </SheetPage>
      ) : null}
    </main>
  );
}

function Grows() {
  const [long, setLong] = useState(false);
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="One sheet" />
      <SheetPage id={long ? "long" : "short"} label="One sheet" title={long ? "You’re in" : "Type your code"} onClose={() => {}} foot={<Key onClick={() => setLong(!long)}>{long ? "Back" : "Go on"}</Key>}>
        {long ? ["Every game, as often as you like.", "Every recording you have ever made, back to the first.", "The camera counts what your face and your hands do.", "Your own topics for the boss.", "It renews by itself on 8 January."].map((x) => <p key={x} className="mb-4 text-read">{x}</p>) : <p className="text-read">It is on the card.</p>}
      </SheetPage>
    </main>
  );
}
function Report() {
  return <main className={PAGE_CLASS}><ScreenHeader title="Every number" /><p className="tip mt-4" style={{ fontSize: 14, lineHeight: "20px" }}>AI-generated feedback. <AiReport where="The bench" id="6f1d2c3a" /></p></main>;
}
function Consent() {
  const at = (useSearchParams().get("at") ?? "recorder") as Parameters<typeof askAiConsent>[0];
  useEffect(() => { void askAiConsent(at); }, [at]);
  return <main className={PAGE_CLASS}><ScreenHeader title="Scoring your recording" /><AiConsentGate place="recorder" /></main>;
}

/** Three quarters of a minute of something: what a voice's loudness does, and a hum as loud. */
const VOICE = Array.from({ length: 41 * 20 }, (_, i) => (Math.sin(i / 23) > -0.55 ? 0.06 + 0.5 * Math.abs(Math.sin(i / 3.1) * Math.sin(i / 11)) : 0.01));
function hum(seconds: number): string {
  const rate = 8000, n = seconds * rate, b = new DataView(new ArrayBuffer(44 + n));
  const at = (o: number, s: string) => { for (let i = 0; i < s.length; i++) b.setUint8(o + i, s.charCodeAt(i)); };
  at(0, "RIFF"); b.setUint32(4, 36 + n, true); at(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); at(36, "data"); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128 + Math.round(40 * (VOICE[Math.floor((i / rate) * 20)] ?? 0) * Math.sin((i / rate) * 2 * Math.PI * 140)));
  return URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" }));
}
function Safe() {
  const q = useSearchParams();
  const [url, setUrl] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setUrl(hum(41)); setNow(new Date()); }, []);
  if (!now) return null;
  const status = Number(q.get("status") ?? 500);
  const o = takeOutcome({ status, data: status === 429 ? { error: "for today", retryAfterS: 2400 } : status === 413 ? { tooBig: true } : null, online: !q.has("off"), now, seconds: 41, held: !q.has("loose"), yes: !q.has("unasked") });
  return <Flow><AiConsentGate place="recorder" /><Kept outcome={o} levels={VOICE} seconds={41} audioUrl={q.has("silent") ? null : url} asks onLeave={() => {}} leaveLabel="Today" onTap={() => {}} onLink={() => {}} /></Flow>;
}

/** Refused every time, as quickly as a browser does it. `?as=` is another browser, `&video`, `&missing`. */
function Mic() {
  const q = useSearchParams();
  const no = (): MicBlock => ({ video: q.has("video"), missing: q.has("missing") });
  const [blocked, setBlocked] = useState<MicBlock | null>(null);
  const [opening, setOpening] = useState(false);
  /* nobody has pressed anything on the server */
  useEffect(() => setBlocked({ video: q.has("video"), missing: q.has("missing") }), [q]);
  const mic = useMicBlock(blocked, opening);
  const ask = () => { setBlocked(null); setOpening(true); window.setTimeout(() => { setBlocked(no()); setOpening(false); }, 30); };
  return <Flow>{mic ? <MicBlocked {...mic} as={(q.get("as") as BrowserFamily) ?? undefined} onAgain={ask} onLeave={() => {}} leaveLabel="Today" /> : null}</Flow>;
}

/** It goes well, after a second. */
const soon = () => new Promise<null>((over) => window.setTimeout(() => over(null), 1000));
function Asks(p: Partial<ConfirmProps> & { title: string; action: string }) {
  const [up, setUp] = useState(true);
  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Privacy and data" back={{ href: "/workbench/wrong", label: "Settings" }} />
      <Section title="Your data"><LinkRow href="/workbench/wrong" label="What Ethos keeps" /><RedRow onPress={() => setUp(true)}>Delete all recordings</RedRow></Section>
      {up ? <Confirm onYes={soon} {...p} onClose={() => setUp(false)} /> : null}
    </main>
  );
}

/** It never comes, in 120 ms. */
const again = () => new Promise((over) => window.setTimeout(over, 120));

function Plan() {
  const [here, setHere] = useState(false);
  return (
    <main className={PAGE_CLASS} onClick={() => setHere(!here)}>
      <ScreenHeader title="Your account" back={{ href: "/workbench/wrong", label: "Settings" }} />
      <SkeletonRegion label="Loading your account">
        <Section title="Signing in">
          <LinkRow href="/workbench/wrong" label="Email" value={here ? "sam@example.com" : null} />
          <LinkRow href="/workbench/wrong" label="Password" />
        </Section>
      </SkeletonRegion>
      <Key disabled={!here} className="mt-6">Save</Key>
    </main>
  );
}

export default function Wrong() {
  return <Suspense fallback={null}><Bench /></Suspense>;
}
