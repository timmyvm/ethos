"use client";

/**
 * The bench for everything that is pressed (components/press): each part alone, at the size of
 * the phone it is on, in the words it will really have. Reached by its address, linked from
 * nowhere, and not there at all in the iPhone app (app/workbench/layout.tsx).
 *
 *   /workbench/feel?part=choices&of=goal     goal, level, pains, age, skills, how; &walk=1 with him leaning on them
 *   /workbench/feel?part=pair&tall=1         a claim with the swap key, and For and Against; without tall, two ways of saying it
 *   /workbench/feel?part=swap                a topic, the swap key, and Back
 *   /workbench/feel?part=record              two records under a finger: the one that is Today's key, and a picture of one that plays
 *   /workbench/feel?part=player              everything a Player can be given: with words, slow to come, failing, a second, ninety; &of=ways for his own voice
 *   /workbench/feel?part=paper               every key and card that is paper: up, down, chosen, shut and working; &of=small for the small ones; &ground=royal or room for a coloured ground
 *   /workbench/feel?part=sheet               a sheet with everything in it a finger can meet, longer than any phone (scripts/check-sheet-touch.mjs), and one over it
 */

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { art } from "@/components/press/art";
import { Choices, type Option } from "@/components/press/Choices";
import { Flow, FlowBar, FlowBody, Foot } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { Pair } from "@/components/press/Pair";
import { PictureKey } from "@/components/press/PictureKey";
import { HearIt, PauseChip, Player, RestartChip, UmChip, useRecording, useSaying } from "@/components/press/Player";
import { SwapKey } from "@/components/press/SwapKey";
import { Walk } from "@/components/press/Walk";
import { Disc } from "@/components/record/Disc";
import { Three } from "@/components/record/Three";
import { useTurn } from "@/components/record/use-turn";
import { grooveOf } from "@/lib/record";
import { Reel, useReel } from "@/components/Reel";
import { Segmented } from "@/components/ui/Segmented";
import { SheetPage } from "@/components/ui/SheetPage";
import { AGE_BANDS, GOALS, LEVELS, PAINS } from "@/content/portfolio";
import { TRAIT } from "@/content/traits";
import type { PlayedWord } from "@/lib/player-line";
import { tell } from "@/lib/telling";
import { TOPICS } from "@/lib/topics";
import { curly } from "@/lib/typeset";

const Head = ({ children }: { children: ReactNode }) => <h1 className="head" style={{ paddingBottom: 16 }}>{children}</h1>;
const GOAL_ART = [art.page, art.stage, art.feet, art.people];
const LEVEL_ART = [art.voice([6, 6, 6, 6, 6]), art.voice([6, 18, 10, 6, 6]), art.voice([14, 30, 40, 24, 12])];
const PAIN_ART = [art.um, art.rush, art.trail, art.freeze, art.twice, art.ramble];

const ASKED: Record<string, { say: string; wants?: string; multi?: boolean; options: Option[] }> = {
  goal: { say: "What do you want to get good at?", options: GOALS.map((g, i) => ({ id: g.id, label: g.label, art: GOAL_ART[i] })) },
  level: { say: "Have you done much of this before?", options: LEVELS.map((l, i) => ({ id: l.id, label: l.label, art: LEVEL_ART[i] })) },
  pains: { say: "What do you notice when you talk?", wants: "Pick up to three", multi: true, options: PAINS.map((p, i) => ({ id: p.id, label: p.label, art: PAIN_ART[i] })) },
  age: { say: "How old are you?", options: [...AGE_BANDS.map((a) => ({ id: a.id, label: a.label })), { id: "u16", label: "Under 16", apart: true }] },
  skills: { say: "What do you want to work on?", options: ["fillers", "pause", "repairs", "pace", "range"].map((id) => ({ id, label: TRAIT[id as "pace"].name })) },
  how: { say: "Three ways to do it. Try one", options: TRAIT.fillers.howTo.map((how, i) => ({ id: String(i), label: curly(how), his: i === 1 })) },
};

function Answers({ of, walk }: { of: string; walk: boolean }) {
  const q = ASKED[of] ?? ASKED.goal;
  const [value, setValue] = useState<string[]>([]);
  const answers = <Choices fill multi={q.multi} label={q.say} options={q.options.map((o) => ({ ...o, off: q.multi && value.length === 3 && !value.includes(o.id) }))} value={value} onPick={(id) => setValue((v) => (q.multi ? (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]) : [id]))} />;
  if (walk) return <Flow><Walk step={{ id: of, at: "corner", pose: "count", say: q.say, body: answers, ready: value.length > 0, wants: q.multi ? "Pick up to three" : "Pick one", bar: 0.4, other: q.multi ? { label: "I’m not sure yet", onPress: () => {} } : undefined }} onNext={() => {}} onBack={() => {}} /></Flow>;
  return (
    <Flow>
      <FlowBar onBack={() => {}} progress={0.4} />
      <FlowBody>
        <Head>{q.say}</Head>
        {answers}
      </FlowBody>
      <Foot><Key wants={q.wants ?? "Pick one"} disabled={!value.length} onClick={() => {}}>Continue</Key>{q.multi ? <Key tone="quiet">I’m not sure yet</Key> : null}</Foot>
    </Flow>
  );
}

const anyBut = (list: readonly { id: string }[]) => (id: string | null) => { const all = list.filter((x) => x.id !== id); return all[Math.floor(Math.random() * all.length)] as (typeof list)[number]; };
interface Said { id: string; prompt: string }
const CLAIMS: Said[] = ["Zoos should exist", "Everyone should learn to cook", "Homework does more harm than good", "Cities should ban cars", "Money buys happiness", "It’s fine to be late", "Art you don’t understand is still good art", "Everybody should work in a shop for a year"].map((prompt, i) => ({ id: `c${i}`, prompt }));

function Two({ tall }: { tall: boolean }) {
  const [side, setSide] = useState<"a" | "b" | null>(null);
  const [gone, setGone] = useState(false);
  const [seen, setSeen] = useState(false);
  const [claim, setClaim] = useState(CLAIMS[0]);
  const reel = useReel<Said>({ quick: true, current: claim, draw: (id) => anyBut(CLAIMS)(id) as Said, onLand: setClaim });
  if (!tall) return (
    <Flow>
      <FlowBar onBack={() => { setSide(null); }} progress={0.5} />
      <FlowBody><Head>Same pause, two places. Which one sounds sure?</Head></FlowBody>
      <Foot><Pair label="Which one sounds sure?" a="The first" b="The second" chosen={side} onChoose={(s) => { setSide(s); window.setTimeout(() => setSeen(true), 420); }}>{seen ? <Key onClick={() => { setSide(null); setSeen(false); }}>How to do it</Key> : null}</Pair></Foot>
    </Flow>
  );
  return (
    <Flow>
      <FlowBar onClose={() => { setSide(null); setGone(false); }} />
      <FlowBody>
        <div className="flex items-start" style={{ gap: 16, paddingTop: 12 }}>
          <div className="min-w-0 flex-1" style={{ "--reel-cell": "190px" } as CSSProperties}><Reel state={reel} current={claim} render={(c) => <h1 style={{ font: "800 40px/46px var(--font-lexend)", letterSpacing: "-0.012em" }}>{c.prompt}</h1>} /></div>
          <SwapKey label="Another claim" onClick={reel.spin} />
        </div>
        <p className="tip">{side ? `You’re ${side === "a" ? "for" : "against"} it. Say so, then say why.` : "Take a side. I’ll take the other."} {side ? <button type="button" className="text-link" onClick={() => { setGone(false); setSide(null); }}>Switch</button> : null}</p>
      </FlowBody>
      <Foot><Pair tall lands={420} label="Your side" a="For" b="Against" chosen={side} gone={gone} onChoose={(s) => { setSide(s); window.setTimeout(() => setGone(true), 900); }} /></Foot>
    </Flow>
  );
}

function Swap() {
  const [topic, setTopic] = useState<Said>(() => TOPICS[3]);
  const [last, setLast] = useState<Said | null>(null);
  const reel = useReel<Said>({ quick: true, current: topic, draw: (id) => anyBut(TOPICS)(id) as Said, onLand: setTopic });
  return (
    <Flow>
      <FlowBar />
      <FlowBody>
        <p className="tip" style={{ paddingTop: 12 }}>Talk for a minute about</p>
        <div className="flex items-start" style={{ gap: 17, marginTop: 4 }}>
          <div style={{ flex: "1 1 0", minWidth: 0, "--reel-cell": "84px" } as CSSProperties}><Reel state={reel} current={topic} render={(t) => <h1 style={{ font: "800 23px/28px var(--font-lexend)", letterSpacing: "-0.012em" }}>{curly(t.prompt)}</h1>} /></div>
          <div className="flex flex-col items-center"><SwapKey label="Another topic" onClick={() => { setLast(topic); reel.spin(); }} />{last ? <button type="button" className="text-link mt-3" style={{ fontSize: 13 }} onClick={() => { reel.back(last); setLast(null); }}>Back</button> : null}</div>
        </div>
      </FlowBody>
    </Flow>
  );
}

/** Something to hear, made here: a hum for every word, as long as the word is, and nothing where it is quiet. */
function hum(words: readonly PlayedWord[], seconds: number): string {
  const rate = 8000, n = Math.round(seconds * rate), data = new DataView(new ArrayBuffer(44 + n * 2));
  const put = (at: number, text: string) => [...text].forEach((c, i) => data.setUint8(at + i, c.charCodeAt(0)));
  put(0, "RIFF"); data.setUint32(4, 36 + n * 2, true); put(8, "WAVEfmt "); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 1, true); data.setUint32(24, rate, true); data.setUint32(28, rate * 2, true); data.setUint16(32, 2, true); data.setUint16(34, 16, true); put(36, "data"); data.setUint32(40, n * 2, true);
  words.forEach((w, k) => { if (w.kind === "quiet") return; const a = Math.round(w.at * rate), b = Math.min(n, Math.round((w.at + (w.len ?? 0.2)) * rate)); for (let i = a; i < b; i++) data.setInt16(44 + i * 2, Math.sin((Math.PI * (i - a)) / (b - a)) * Math.sin((i / rate) * 2 * Math.PI * (w.kind === "um" ? 130 : 180 + (k % 4) * 24)) * 7000, true); });
  return URL.createObjectURL(new Blob([data], { type: "audio/wav" }));
}
const SAID = tell("I'd um ask for the raise. … Then I'd stop talking, and look at them.", { quiet: 1.4 });
const LONG = tell(Array.from({ length: 9 }, () => "So the thing about um my first job was the hats. … Everybody had to wear one, even the people um in the back who never saw anybody.").join(" "), { quiet: 2.1 });
const WAYS = [tell("I'd ask for the … raise.", { quiet: 1.4 }), tell("I'd ask for the raise. … Then I'd stop.", { quiet: 1.4 })];

function Heard({ of }: { of: string }) {
  const [urls, setUrls] = useState<{ said: string; long: string } | null>(null);
  useEffect(() => setUrls({ said: hum(SAID.words, SAID.seconds), long: hum(LONG.words, 90) }), []);
  const said = useRecording(urls?.said ?? null, SAID.seconds);
  const slow = useRecording(() => new Promise((r) => window.setTimeout(() => r(urls!.said), 1800)), SAID.seconds);
  const gone = useRecording("/nothing-here.webm", 6);
  const second = useRecording(urls?.long ?? null, 1, { from: 0.4, until: 1.4 });
  const long = useRecording(urls?.long ?? null, 90);
  const part = useRecording(urls?.said ?? null, 1.4, { from: 0, until: 1.4 });
  const first = useSaying(WAYS[0]), other = useSaying(WAYS[1]);
  const over = Math.max(...WAYS.map((w) => w.seconds));
  if (of === "ways") return (
    <Flow><FlowBar onBack={() => {}} progress={0.5} /><FlowBody><Head>Same pause, two places. Which one sounds sure?</Head>
      <div className="flex flex-col" style={{ gap: 28, marginTop: 12 }}><Player sound={first} title="The first" over={over} words={WAYS[0].words} /><Player sound={other} title="The second" over={over} words={WAYS[1].words} /></div>
    </FlowBody><Foot><Pair label="Which one sounds sure?" a="The first" b="The second" chosen={null} onChoose={() => {}} /></Foot></Flow>
  );
  if (!urls) return null;
  return (
    <main className="flex flex-col gap-8 px-4 pb-16 pt-6">
      <Player sound={said} title="You, at 0:31" words={SAID.words} />
      <Player sound={slow} title="You, on Sun 13 Dec" words={SAID.words} length />
      <Player sound={gone} title="You, on Sun 20 Dec" quiets={[{ at: 2, len: 1.2 }]} ums={[1.1]} />
      <Player sound={second} title="A second of it" />
      <Player sound={long} length title="Ninety seconds" ums={LONG.words.filter((w) => w.kind === "um").map((w) => w.at)} quiets={LONG.words.filter((w) => w.kind === "quiet").map((w) => ({ at: w.at, len: w.len }))} />
      <Player sound={long} name="Your 1:30" bars={[0.2, 0.5, 0.9, 0.4, 0, 0, 0.7, 1, 0.6, 0.3, 0.8, 0.5]} />
      <div className="flex items-center gap-3"><HearIt sound={part} label="Hear it, in your opening" /><p className="text-caption text-ink-2">in your opening</p></div>
      <p className="text-read">I went home,<UmChip>um</UmChip> and slept.<PauseChip len={1.4} /> Then I got up and did it all again, and nobody asked me anything at all.<PauseChip len={2.1} lit /> So<UmChip lit>like</UmChip> that was that.</p>
    </main>
  );
}

const GROOVES = Array.from({ length: 12 }, (_, i) => grooveOf({ seconds: 40 + i * 3, pauses: [{ t: 9 + i, len: 1.2 }, { t: 24, len: 0.9 }], ums: [4 + i, 17] }, i + 3, (["pink", "blue", "amber", "teal", "violet", "cream"] as const)[i % 6]));
function Records() {
  const [now, setNow] = useState("");
  const turn = useTurn({ slack: 4, onTurn: ({ deg, speed, finger }) => setNow(`${Math.round(deg)}°, ${speed.toFixed(2)} turns a second${finger ? "" : ", running on"}`) });
  return (
    <Flow>
      <FlowBar />
      <div className="rc-deck"><Disc grooves={GROOVES} label="Talk" onPress={() => {}}><span><b style={{ font: "800 22px var(--font-lexend)" }}>Talk</b></span></Disc></div>
      <div className="flex items-center gap-4 p-4"><div className="grab-me" data-no-swipe="" style={{ touchAction: "none", cursor: "grab" }} {...turn.bind}><span className="rc-spin" style={{ position: "static", display: "block", width: 184 }}><Three rings={[GROOVES[0], GROOVES[1], "next"]} hue="pink" size={184} label="A record" /></span></div><p className="text-caption">{now}</p></div>
    </Flow>
  );
}

const COVER = <svg viewBox="0 0 84 84"><path d="M20 84V16h22v68Z" fill="#F7C98B" /><path d="M42 84V16h26v68Z" fill="#2F6B61" /><circle cx="48" cy="52" r="3" fill="#FFB800" /></svg>;
function Paper({ of }: { of: string }) {
  const [on, setOn] = useState("b"), [seg, setSeg] = useState("one"), [many, setMany] = useState<string[]>(["1"]);
  const sound = useRecording("/nothing-here.webm", 6);
  if (of === "small") return (
    <main className="flex flex-col gap-6 px-4 pb-16 pt-6">
      <div className="flex items-center gap-3"><Key tone="plain" size="s">Hear it</Key><Key tone="plain" size="s" data-lit="">Hear it</Key><Key tone="plain" size="s" disabled>Hear it</Key><Key tone="plain" size="s" busy>Hear it</Key></div>
      <div className="flex items-center gap-3"><SwapKey label="Another" /><SwapKey label="Another" disabled /><Key tone="plain" size="s" danger>Delete</Key></div>
      <Player sound={sound} title="You, at 0:31" ums={[1.1]} />
      <Segmented label="One of two" options={[{ value: "one", label: "Recordings" }, { value: "two", label: "Games" }]} value={seg} onChange={setSeg} />
      <Segmented label="One of three" size="lg" options={[{ value: "one", label: "Light" }, { value: "two", label: "Dark" }, { value: "three", label: "Like my phone", disabled: true }]} value={seg} onChange={setSeg} />
      <p className="text-read">I went home,<UmChip>um</UmChip> and slept.<PauseChip len={1.4} /> Then<RestartChip>then I got up</RestartChip> and did it all again, and<RestartChip lit>and nobody asked me anything at all, not one of them,</RestartChip> so that was that.</p>
      <div className="grid gap-2"><Key tone="plain">Add a photo</Key><Key tone="plain" danger>Delete this recording</Key><Key tone="plain" disabled>Read and agree</Key><Key>Continue</Key></div>
    </main>
  );
  return (
    <main className="flex flex-col gap-3 px-4 pb-16 pt-6">
      <PictureKey cover="#1F4A44" picture={COVER} title="Interrupted" line="I cut in. Hold your nerve" fact="Level 1" href="/rep?game=qa" />
      <PictureKey cover="#6E2518" picture={COVER} title="Hostile Q&A" line="Pick a side. I attack it" href="/hostile" />
      <PictureKey cover="#465166" picture={COVER} title="Interview" line="Finish while the clock is green" fact="Level 1" busy />
      <PictureKey cover="#1E2A52" picture={COVER} title="Speed rush" line="Opens on Sunday" fact="Level 1" shut />
      <PictureKey art={art.pen} title="Sell me this pen" line="He says no to everybody" onClick={() => {}} />
      <Choices label="One" options={[{ id: "a", label: "Talk without the ums", art: art.um }, { id: "b", label: "Hold a room when I present", note: "Four days of it to begin with", art: art.stage }, { id: "c", label: "Speak up at work", note: "Opens tomorrow", art: art.feet, off: true }]} value={[on]} onPick={setOn} />
      <Choices multi label="Many" options={[{ id: "1", label: "I say um a lot" }, { id: "2", label: "I talk too fast" }]} value={many} onPick={(id) => setMany((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]))} />
      <Pair label="Which" a="The first" b="The second" chosen={null} onChoose={() => {}} />
      <Pair label="Which" a="The first" b="The second" chosen="a" onChoose={() => {}} />
      <Key wants="Pick one" disabled>Continue</Key>
    </main>
  );
}

/** A long sheet: words to read, a line a finger goes along sideways, rows to press, somewhere to type, and two keys at its foot. `pressed` says the last thing that heard a press. */
function Sheets() {
  const [up, setUp] = useState(0), [pressed, setPressed] = useState(""), [url, setUrl] = useState<string | null>(null);
  useEffect(() => setUrl(hum(SAID.words, SAID.seconds)), []);
  const sound = useRecording(url, SAID.seconds);
  return (
    <main className="px-4 pt-6">
      <Key onClick={() => { setPressed(""); setUp(1); }} data-bench="open">Open it</Key>
      <p className="mt-4 text-body" data-bench="pressed">{pressed}</p>
      {up ? (
        <SheetPage id="long" label="A long one" title="What made 746" look="bench" onClose={() => setUp(0)} foot={<><Key data-bench="key" onClick={() => setPressed("key")}>Continue</Key><Key tone="quiet" data-bench="quiet" onClick={() => setPressed("quiet")}>Later</Key></>}>
          <div>
            <p className="text-body" data-bench="words">Everything a finger can meet on a sheet is on this one, and there is more of it than fits on any phone, so it can be scrolled a long way down and pulled back up again.</p>
            <div className="mt-4"><Player sound={sound} title="You, at 0:31" words={SAID.words} /></div>
            <div className="mt-4">{Array.from({ length: 14 }, (_, i) => <button key={i} type="button" className="go-row" data-bench={`row-${i + 1}`} onClick={() => setPressed(`row-${i + 1}`)}>Row {i + 1}<span className="aside">Okay</span></button>)}</div>
            <input className="field mt-4" data-bench="field" placeholder="Your code" />
            <Key tone="plain" className="mt-4" data-bench="more" onClick={() => setUp(2)}>One over it</Key>
          </div>
        </SheetPage>
      ) : null}
      {up === 2 ? <SheetPage id="small" label="A small one" title="habits" onClose={() => setUp(1)}><p className="pb-4 text-body">It’s already the precise word.</p></SheetPage> : null}
    </main>
  );
}

function Bench() {
  const q = useSearchParams();
  const part = q.get("part") ?? "choices";
  if (part === "choices") return <Answers of={q.get("of") ?? "goal"} walk={q.has("walk")} />;
  if (part === "pair") return <Two tall={q.has("tall")} />;
  if (part === "swap") return <Swap />;
  if (part === "record") return <Records />;
  if (part === "player") return <Heard of={q.get("of") ?? ""} />;
  if (part === "sheet") return <Sheets />;
  if (part === "paper") { const ground = q.get("ground"); return <div className={ground === "royal" ? "royal" : ""} {...(ground === "room" ? { "data-room": "", "data-dark": "" } : {})} style={{ background: ground === "room" ? "#163732" : "var(--ground)", color: "var(--ink)", minHeight: "100dvh" }}><Paper of={q.get("of") ?? ""} /></div>; }
  return <p className="p-4 text-body">Nothing called “{part}”</p>;
}

export default function FeelBench() {
  return <Suspense fallback={null}><Bench /></Suspense>;
}
