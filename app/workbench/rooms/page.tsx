"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Flow, FlowBar } from "@/components/press/Flow";
import { SLOTS } from "@/components/press/Line";
import { RecordKey, Topic, UnderKey } from "@/components/rep/Minute";
import { Room, type RoomSet } from "@/components/rep/Room";
import { Stage } from "@/components/rep/Stage";
import { clampLevel, gameById, gameLevel, levelCapS } from "@/lib/games";
import { INTERVIEW_WINDOW } from "@/lib/round";

/**
 * The rooms' own bench: Interrupted, Speed rush and Interview in every state and at any
 * second, on the recorder's own page and with no microphone. A query says which.
 *
 *   ?room=qa|rush|interview   &level=1..3   &lines=1|2|3 (how long the question is)
 *   &state=ready|opening|live|gone   &at=37 (and it stands still there)   &cut=So what?   &seen=1 (a camera is on)
 *   &play=1    it is played: the microphone starts it, he cuts in when the level says, and Stop ends it. `&at=38` begins there.
 */
type Query = Record<string, string>;
const ASKS: Record<string, [string, string, string]> = {
  qa: ["Do open offices work?", "Would you rather be respected or liked?", "Should group projects be marked one person at a time?"],
  rush: ["Explain how rain forms", "Give the plot of the last film you watched", "Explain how you would teach a kid to ride a bike"],
  interview: ["Tell me about yourself", "Tell me about a time you failed", "What would someone who has worked with you say about you?"],
};
/** a voice, for the line: how loud each place of it was */
const VOICE = Array.from({ length: SLOTS }, (_, i) => (Math.sin(i / 3.1) + Math.sin(i / 1.3) < -0.9 ? 0 : 0.25 + 0.75 * ((i * 7919) % 97) / 97));

export default function Rooms() {
  const [q, setQ] = useState<Query | null>(null);
  useEffect(() => setQ(Object.fromEntries(new URLSearchParams(window.location.search))), []);
  return q ? <Bench q={q} /> : null;
}

function Bench({ q }: { q: Query }) {
  const id = (q.room ?? "qa") as RoomSet["game"], game = gameById(id)!, level = clampLevel(q.level), at = gameLevel(game, level), cap = levelCapS(game, level);
  const plays = q.play === "1", first = Number(q.at ?? 0);
  const [state, setState] = useState(q.state ?? (q.at && !plays ? "live" : "ready"));
  const [seconds, setSeconds] = useState(first);
  const [cut, setCut] = useState<string | null>(q.cut ?? null);
  const [talking, setTalking] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const voice = useRef(0);
  const lines = useRef(0);
  /* played: the seconds go, somebody is talking, and he cuts in at the start of each of the level's windows */
  useEffect(() => {
    if (!plays || state !== "live") return;
    const t0 = performance.now() - first * 1000;
    const id = window.setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      voice.current = 0.5 + 0.5 * Math.sin(t * 9) * Math.sin(t * 2.3);
      const s = Math.min(cap, Math.floor(t));
      setSeconds(s);
      const due = at.cutIns.findIndex(([from]) => s === from);
      if (due >= lines.current) { lines.current = due + 1; setCut(game.cutInLines[(due + Number(q.line ?? 0)) % game.cutInLines.length]); window.setTimeout(() => setCut(null), 3500); }
      if (s >= cap) setState("gone");
    }, 100);
    return () => { window.clearInterval(id); voice.current = 0; };
  }, [plays, state, cap, first, at, game, q.line]);
  /* and the line stands up as it does under a real voice */
  useEffect(() => {
    if (state !== "live") return;
    const upTo = Math.round((Math.min(cap, seconds + 1) / cap) * SLOTS);
    [...(row.current?.children ?? [])].forEach((bar, i) => { const b = bar as HTMLElement; if (i < upTo) { b.dataset.up = ""; b.style.setProperty("--h", String(VOICE[i])); } else { delete b.dataset.up; } });
  }, [state, seconds, cap]);
  const live = state === "live", on = live || state === "opening";
  const set = useMemo<RoomSet | null>(() => (state === "gone" ? null : { game: id, level, cap, state: state as RoomSet["state"], seconds: live ? seconds : 0, cutIn: live ? cut : null, talking, held: !plays, voice, seen: q.seen === "1" }), [state, id, level, cap, live, seconds, cut, talking, plays, q.seen]);
  const asked = ASKS[id][clampLevel(q.lines ?? 2) - 1];
  const kept = !on && at.reveal === "record";
  return (
    <Flow data-room={set?.game} data-dark={set ? "" : undefined} data-live={on ? "" : undefined}>
      <Room set={set} />
      <FlowBar onClose={() => setState("ready")} label="Leave" />
      <Topic tip={live ? "" : at.direction} tipRoom={[at.direction]} room={[asked]} cut={live ? cut : null} cutRoom={at.cutIns.length ? game.cutInLines : undefined} quiet={kept} onTalk={setTalking}>{kept ? "The question comes when you press Record" : asked}</Topic>
      <Stage at="off" bare pose="listen" line={row} live={live} seconds={seconds} end={cap} mark={id === "interview" ? INTERVIEW_WINDOW[0] : null} cuts={cut ? [seconds] : []} self={<span style={{ display: "block", width: 84, height: 112, borderRadius: 16, background: "#5a6472" }} />} selfShown={live && q.seen === "1"} />
      <RecordKey state={live ? "live" : "ready"} over="" onRecord={() => { setState("opening"); window.setTimeout(() => { setSeconds(first); setState("live"); }, 180); }} onStop={() => setState("gone")} />
      {live ? <UnderKey name="over">Start over</UnderKey> : <UnderKey />}
    </Flow>
  );
}
