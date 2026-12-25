/**
 * The practice interview (#475): a scene. An interviewer across a desk on a high
 * floor, "Sell me this pen.", you speak, he pushes back, you answer again, he
 * turns you down, and Demos steps in.
 *
 * It was the first minute of Ethos until December, in front of the first run's
 * questions. The first run starts with Demos now, and this is a game of its own,
 * opened from Games (app/interview), for whoever goes looking for it.
 *
 * Timothy's calls, 12 and 16 Nov: no AI here (no Whisper, no Claude, no
 * server call), no numbers, his lines scripted, text only (no voice), and
 * the rejection whatever was said. That last one breaks CLAUDE.md's "we
 * never manufacture insecurity" on purpose, and the log says so.
 *
 * Two things change what he says between the first line and the last, and
 * neither is what you said, because he does not hear it (`saysNow`). To
 * somebody who has said nothing at all he does not say that they make no
 * sense. And from the second go on he has a few more lines, taken in turn,
 * so that he is a man and not a recording of one.
 *
 * A script is data, so a second scene (the pitch, small talk) is a
 * second object of this shape and nothing else: the flow
 * (components/room/Room.tsx) plays whatever it is handed, the art
 * (components/room/RoomArt.tsx) draws the room, and neither holds a
 * word of what is said. The four lines the interviewer has for whoever
 * speaks to him for the first time (`text`) are Timothy's, word for word.
 */

/** The interviewer's pose (RoomArtProps["mood"]). */
export type RoomMood = "idle" | "listening" | "unimpressed" | "verdict";

/** What the mic level decides, and nothing more (lib/room-verdict.ts). */
export type RoomVerdict = "alright" | "horrible";

/**
 * How a turn ends, in milliseconds (lib/room-verdict.ts, `createVoiceGate`):
 * `silenceMs` of quiet once speech has started, `capMs` in all, or
 * `waitMs` with no voice at all (#475: twenty-five seconds of a silent
 * room is a wait, not a scene), or a press on Done.
 */
export type TurnRule = { silenceMs: number; capMs: number; waitMs: number };

export const TURN: TurnRule = { silenceMs: 2500, capMs: 25_000, waitMs: 10_000 };

export type RoomBeat =
  | {
      kind: "line";
      /** Stable, so a gate and a log can name the line. */
      id: string;
      who: "interviewer";
      text: string;
      /** His pose while he says it and until the next beat. */
      mood: RoomMood;
      /** What he says here instead to somebody who has not said a word, and how he looks saying it. */
      silence?: { text: string; mood: RoomMood };
      /** What else he has here, from the second go on. */
      more?: readonly string[];
    }
  | {
      kind: "turn";
      id: string;
      /** His pose while you speak. */
      mood: RoomMood;
      rule?: Partial<TurnRule>;
    };

export type RoomScript = {
  id: string;
  /** What the room is, for a screen reader (the scene has no visible title). */
  name: string;
  /** The interviewer's lines and your turns, in order. */
  beats: readonly RoomBeat[];
  /** Demos, once the scene is over: one of these, from the mic level only. */
  verdict: Record<RoomVerdict, string>;
  /** Demos again, after the verdict. */
  after: readonly string[];
  /** Or this and nothing else, to somebody who hardly said a word: it was a joke about freezing, told to people who do. */
  froze: string;
};

/**
 * The interview. "Sell me this pen" on a sales floor forty storeys up
 * (Timothy, 16 Nov: "The scene is like high rise. It's like an
 * interview. Like, sell me this pen.").
 */
export const INTERVIEW: RoomScript = {
  id: "interview",
  name: "An interview",
  beats: [
    { kind: "line", id: "open", who: "interviewer", text: "Sell me this pen.", mood: "idle" },
    { kind: "turn", id: "pitch", mood: "listening" },
    {
      kind: "line",
      id: "push",
      who: "interviewer",
      text: "What are you even saying?",
      mood: "unimpressed",
      silence: { text: "Hello?", mood: "listening" },
      more: ["Sorry, was that it?"],
    },
    {
      kind: "line",
      id: "why",
      who: "interviewer",
      text: "Why would I need this pen?",
      mood: "unimpressed",
      silence: { text: "Take your time. I’ve got till five.", mood: "idle" },
      more: ["I’ve got a pen. Look.", "What’s wrong with a pencil?"],
    },
    { kind: "turn", id: "answer", mood: "listening" },
    {
      kind: "line",
      id: "verdict",
      who: "interviewer",
      text: "I’m sorry, but you’re not who we’re looking for.",
      mood: "verdict",
    },
  ],
  verdict: { alright: "That was alright.", horrible: "That was horrible." },
  /* Timothy's line, then the guide's (#501), and the key under it is what gets them ready: the next recording. */
  after: ["What if that was real?", "Let’s get you ready for it."],
  /* and the key under this one is the same scene again, with the one thing to do in it */
  froze: "Everybody freezes on this one. Open with a question.",
};

/** The flow's own words, around the script. */
export const ROOM_COPY = {
  /**
   * Demos at the door (#501, the guide): what is in there and what you do in
   * it, before anything asks for a mic. Jonathan, a tester: "we don't even
   * know what we're doing here."
   */
  guide: "He wants you to sell him a pen.\nAnswer him out loud.",
  /** The one press at the door. The mic, the sound and the tilt are asked for inside it. */
  enter: "Step in",
  /** What happens to what they say: nothing (lib/room-media.ts reads a level and keeps none of it). */
  quiet: "Nothing you say in there is recorded or sent.",
  /** The listening cue while the mic is open. */
  yourTurn: "Your turn",
  /** Under it (#501): what to do, and the press that ends it. */
  turnHint: "Talk out loud, then press Done.",
  /** Ends your turn early. */
  done: "Done",
  /** After Demos's last line: what he has just said he would do, and under it the same scene. */
  talk: "Talk for a minute",
  again: "Go again",
  out: "Back to Games",
} as const;

const clock = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** The one thing that was measured in there, under his lines, and the only number in the room. Nothing where he had hardly sat down. */
export function keptHim({ kept, quiet }: { kept: number; quiet: number }): string | null {
  if (kept < 1000) return null;
  const [all, none] = [clock(quiet) === clock(kept), quiet < 500];
  return `You kept him ${clock(kept)}. ${all ? "All" : none ? "None" : clock(quiet)} of it was silence.`;
}

/** A turn's rule, the script's own values over the defaults. */
export function ruleOf(beat: Extract<RoomBeat, { kind: "turn" }>): TurnRule {
  return { ...TURN, ...beat.rule };
}

/** What he says at a line of his, and how he looks saying it: `spoke` is whether they have said anything at all yet, and `go` which time round this is, from 1. */
export function saysNow(line: Extract<RoomBeat, { kind: "line" }>, p: { spoke: boolean; go: number }): { text: string; mood: RoomMood } {
  if (!p.spoke && line.silence) return line.silence;
  const all = [line.text, ...(line.more ?? [])];
  return { text: all[(Math.max(1, p.go) - 1) % all.length], mood: line.mood };
}
