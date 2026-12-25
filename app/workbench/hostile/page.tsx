"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { endOf, Floor, SLOTS, TOOK_MS, type At } from "@/components/hostile/Floor";
import { Room, type Light } from "@/components/hostile/Room";
import type { DemosHandle } from "@/components/demos/Demos";
import { Flow } from "@/components/press/Flow";
import { Verdict } from "@/components/hostile/Verdict";
import { arriveStep, comeFrom, leaveAt, leaveCopy, leaveStep } from "@/components/press/carry";
import { Key } from "@/components/press/Key";
import { HOSTILE_PROMPTS, type HostileVerdict } from "@/lib/hostile";
import { openWith, questionNote, quoteOf, standOff, type Side } from "@/lib/hostile-view";
import { curly } from "@/lib/typeset";

/**
 * Hostile Q&A's own bench: the room and everything in it, in any moment of a round and with no
 * microphone and nobody to answer. A query says which.
 *
 *   ?at=lean|hopped|mic|live|thinks|asks|asked|again   &side=for|against   &claim=0.. (which of them)   &q=short|long|plain   &s=36 (seconds)   &read=22 (places)
 *   &play=1    it goes round by itself, a moment every `&every=1600` ms: a claim, a side, talking, reading, asking, theirs
 *   &off=1     the lamp is out.   And `window.__at("asks")` sends it to another moment, for a film of the way there (scripts/film.mjs);
 *              `verdict` is one of them too, and there the lights are up.
 */
type Query = Record<string, string>;
const ASKS: Record<string, { quoted: string; question: string }> = {
  short: { quoted: "juniors learn by osmosis", question: "What do they pick up by osmosis that nobody could write down?" },
  long: { quoted: "a junior who sits next to somebody hears forty conversations a week and picks up how a hard phone call goes", question: "If the best thing about an office is what people overhear in it, why does nearly every team that can afford to put its senior people in rooms with a door that shuts, and then ask the juniors to book a time?" },
  plain: { quoted: "", question: "Which of your points survives?" },
};
/** a voice, for the line: how loud each place of it was */
const VOICE = Array.from({ length: SLOTS }, (_, i) => (Math.sin(i / 3.1) + Math.sin(i / 1.3) < -0.9 ? 0 : 0.25 + (0.75 * ((i * 7919) % 97)) / 97));
const HELD: HostileVerdict = {
  held: { score: 74, citedMoment: "You came back to “juniors learn by osmosis” twice and never let it go.", improve: "Give me a number or say you do not have one, then move on." },
  answered: { score: 61, citedMoment: "I asked who counted, and you told me about Fridays.", improve: "Answer it in the first five words." },
  composed: { score: 68, citedMoment: "Steady until I asked for a number.", improve: "Stop, breathe, and say the short version." },
  coachLine: "You held it.",
};
const ROUND: readonly At[] = ["lean", "hopped", "mic", "live", "thinks", "asks", "asked", "live", "thinks"];

export default function HostileBench() {
  const [q, setQ] = useState<Query | null>(null);
  useEffect(() => setQ(Object.fromEntries(new URLSearchParams(window.location.search))), []);
  return q ? <Bench q={q} /> : null;
}

function Bench({ q }: { q: Query }) {
  const [step, setStep] = useState(0);
  const plays = q.play === "1", every = Number(q.every ?? 1600);
  useEffect(() => {
    if (!plays || step >= ROUND.length - 1) return;
    const id = window.setTimeout(() => setStep((n) => n + 1), ROUND[step] === "hopped" ? TOOK_MS : every);
    return () => window.clearTimeout(id);
  }, [plays, step, every]);
  const [side, setSide] = useState<Side | null>(null);
  const [sent, setSent] = useState<At | null>(null);
  const [over, setOver] = useState(false);
  /* the way there and back is the page's own (app/hostile/page.tsx) */
  useEffect(() => { Object.assign(window, { __at: (to: At | "verdict") => {
    if (to !== "verdict") return setSent(to);
    const flow = document.querySelector<HTMLElement>("main.flow"), line = flow?.querySelector(".line"), him = flow?.querySelector(".demos");
    leaveAt("line", line); leaveAt("him", him);
    leaveCopy(flow, line, him, ...document.querySelectorAll("main > :is(.game-room, .hq-over, .hq-front)"));
    setOver(true);
  } }); }, []);
  const flow = useRef<HTMLElement>(null);
  useLayoutEffect(() => { comeFrom("line", document.querySelector<HTMLElement>("main .line")); comeFrom("him", document.querySelector<HTMLElement>("main .demos")); queueMicrotask(() => arriveStep(flow.current)); }, [over]);
  const at = sent ?? (plays ? ROUND[step] : side && (q.at ?? "lean") === "lean" ? "hopped" : ((q.at ?? "lean") as At));
  const took = at === "lean" ? null : ((q.side ?? side ?? "for") as Side);
  const [claim, setClaim] = useState(HOSTILE_PROMPTS[Number(q.claim ?? 0) % HOSTILE_PROMPTS.length]);
  const row = useRef<HTMLDivElement>(null), him = useRef<DemosHandle>(null), heading = useRef<HTMLHeadingElement>(null);
  const light = useMemo<Light>(() => ({ at: at === "lean" || at === "thinks" || at === "asks" ? "middle" : endOf(took), on: q.off !== "1" }), [at, took, q.off]);
  const seconds = Number(q.s ?? 36), upTo = Math.round((seconds / 60) * SLOTS), read = Number(q.read ?? 22), live = at === "live";
  /* and the line stands up as it does under a real voice */
  useEffect(() => {
    if (!live) return;
    [...(row.current?.children ?? [])].forEach((bar, i) => { if (i >= upTo) return; const b = bar as HTMLElement; b.dataset.up = ""; b.style.setProperty("--h", String(VOICE[i])); });
  }, [live, upTo]);
  const asks = ASKS[q.q ?? "short"], asked = at === "asks" || at === "asked" || (live && (q.asked === "1" || step > 4));
  return (
    <Flow ref={flow} data-room={over ? undefined : "hostile"} data-dark={over ? undefined : ""} data-hostile={at} data-live={live ? "" : undefined}>
      <Room light={over ? null : light} />
      {over ? <Verdict verdict={HELD} claim={curly(claim.claim)} sides={standOff(took ?? "for")} bars={VOICE} said={[]} past={null} bank={null} onBankAgain={() => {}} foot={(ready) => <Key disabled={!ready} onClick={() => { leaveStep(flow.current, "him"); window.setTimeout(() => { setSent("lean"); setSide(null); setOver(false); }, 190); }}>Another claim</Key>} /> : <Floor
        at={at} claim={claim} onClaim={setClaim} side={took} onSide={setSide} onSwitch={() => setSide(null)}
        onAsked={() => { if (q.asks === "1") window.setTimeout(() => setSent("asked"), 420); }}
        title={at === "thinks" ? "Thinking of a nasty one" : at === "again" ? "Say more than 3 words" : undefined}
        question={asked ? { say: curly(asks.question), from: 430, said: at !== "asks" } : null}
        under={at === "thinks" ? null : at === "again" ? `${curly(claim.claim)}. You’re ${took} it.` : asked ? (asks.quoted ? <>You said “{quoteOf(asks.quoted)}”</> : null) : took ? openWith(took) : null}
        whose={asked ? questionNote(1) : undefined}
        voice={at === "thinks" ? VOICE : []} stands={at === "thinks" ? read : 0}
        last={at === "again" ? { url: "data:audio/wav;base64,", seconds: 4, bars: VOICE } : null}
        seconds={live ? seconds : 0} late={live && seconds >= 52}
        mic={{ state: live ? "live" : "ready", over: "", stops: "Stop", onRecord: () => {}, onStop: () => {}, onOver: () => {}, key: null }}
        row={row} him={him} heading={heading} onLeave={() => {}} leaveLabel="Leave"
      />}
    </Flow>
  );
}
