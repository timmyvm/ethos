"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FlowBar } from "@/components/press/Flow";
import { Key } from "@/components/press/Key";
import { UNPLUGGED } from "@/components/ui/ErrorState";
import { StandsOn } from "@/components/ui/StandsOn";
import { openAppSettings } from "@/lib/open-settings";
import { browserFamily, micBar, permissionSteps, type BrowserBar, type BrowserFamily } from "@/lib/permission-help";
import { askPlatform } from "@/lib/reminder-ask";

/** The key is seen to have asked, however fast the phone said no. */
const ASK_MS = 400;

/** The mic said no, or there is none. `video`: the camera was asked for with it. */
export interface MicBlock {
  video?: boolean;
  missing: boolean;
}

/**
 * For a page that asks for the mic: the block it is under, kept while the mic is asked for again, so
 * the page does not fall back to the recorder for the blink it takes a browser to say no. It is gone
 * once the mic has opened. `times` is how often it has been refused.
 *
 *   const block = useMicBlock(blocked, !!opening);
 *   {block ? <MicBlocked {...block} onAgain={press} onLeave={wayOut} leaveLabel={backName} /> : …the recorder}
 */
export function useMicBlock(blocked: MicBlock | null, opening: boolean): { block: MicBlock; asking: boolean; times: number } | null {
  const [held, setHeld] = useState<{ block: MicBlock; times: number } | null>(null);
  if (blocked && held?.block !== blocked) setHeld({ block: blocked, times: (held?.times ?? 0) + 1 });
  if (!blocked && !opening && held) setHeld(null);
  return held ? { ...held, asking: !blocked } : null;
}

/**
 * The mic is blocked: the whole of what is on a flow meanwhile, its bar and its key too.
 *
 * A blocked permission is a setting and not a failing, and it takes a press or three to put right if
 * somebody shows them where. In the iPhone app the key opens that very page of the phone's Settings. In
 * a browser the steps are here from the start, with that browser's own bar drawn at the first of them
 * and the one place to press ringed: they used to come after two tries, to somebody who had by then
 * pressed the drawing. Once trying again has failed the page says so, he shakes his head, because a key
 * that comes up on the same page was never heard, and what else it can be comes in under the steps.
 */
export function MicBlocked({ block, asking, times, onAgain, onLeave, leaveLabel, as }: {
  block: MicBlock;
  /** it is being asked for now */
  asking: boolean;
  times: number;
  onAgain: () => void;
  onLeave: () => void;
  leaveLabel: string;
  /** Another browser than this one, for the bench. */
  as?: BrowserFamily;
}) {
  const { video = false, missing } = block;
  const [here] = useState(() => {
    const family = as ?? browserFamily(navigator.userAgent, askPlatform().standalone);
    return { family, phone: window.matchMedia("(pointer: coarse)").matches };
  });
  const app = here.family === "ios-app" && !missing;
  const [held, setHeld] = useState(false);
  /* its own page in Settings never came, so this one says how to get there */
  const [byHand, setByHand] = useState(false);
  const busy = held || asking;
  const again = () => {
    setHeld(true);
    window.setTimeout(() => setHeld(false), ASK_MS);
    onAgain();
  };
  const settings = async () => {
    setHeld(true);
    if (!(await openAppSettings())) setByHand(true);
    setHeld(false);
  };
  /* it is said once the key has been seen to ask, and not over its dots */
  const [said, setSaid] = useState(times);
  if (!busy && said !== times) setSaid(times);
  const still = said > 1;

  const them = video ? "them" : "it";
  const title = missing ? "I can’t find a microphone" : still ? "Still blocked" : video ? "The mic and camera are blocked" : "The mic is blocked";
  const line = missing ? (here.phone ? "Close whatever else might be using it, then try again." : "Plug one in or switch it on, then try again.") : `Without ${them} I’m just a red panda.`;
  const { steps, more } = permissionSteps(here.family, video, here.phone);
  const shows = missing || (app && !byHand) ? null : still ? [...steps, ...more] : steps;

  return (
    <>
      <FlowBar onClose={onLeave} label={leaveLabel} />
      <div className="flow-stands" data-look="mic-help" data-mic-blocked={missing ? "missing" : still ? "still" : ""}>
        <Words>
          <h1 className="head">{title}</h1>
          <p className="mt-1 text-body text-pretty text-ink-2">{line}</p>
          {shows ? <Steps of={shows} bar={micBar(here.family, here.phone)} /> : null}
          <p role="status" className="sr-only">{`${title}. ${line}`}</p>
        </Words>
        <StandsOn pose={UNPLUGGED} no={still ? said - 1 : 0} says={app && !byHand ? <Key tone="quiet" disabled={busy} onClick={again}>Try again</Key> : null}>
          {app && !byHand ? <Key busy={busy} onClick={() => void settings()}>Open Settings</Key> : <Key data-mic-again="" busy={busy} onClick={again}>Try again</Key>}
        </StandsOn>
      </div>
    </>
  );
}

/** What is over him: it scrolls if it has to, and says so with a rule under it. */
function Words({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState(false);
  const look = () => { const box = el.current; if (box) setUnder(box.scrollHeight - box.scrollTop - box.clientHeight > 1); };
  useEffect(() => {
    const box = el.current;
    if (!box) return;
    const watch = new ResizeObserver(look);
    watch.observe(box);
    for (const child of Array.from(box.children)) watch.observe(child);
    look();
    return () => watch.disconnect();
  });
  /* and once what was rising into its place has got there: on its way it reaches past the end */
  return <div ref={el} className="flow-stands-words" data-under={under ? "" : undefined} onScroll={look} onAnimationEnd={look}>{children}</div>;
}

/** How long he says that this is only a drawing. */
const DRAWN_MS = 2800;

/** What to do, in that browser's own words, with its bar drawn at the first. It is a picture, and people press it: then he says so, in its own place, and nothing round it moves. */
function Steps({ of, bar }: { of: string[]; bar: BrowserBar | null }) {
  const [poked, setPoked] = useState(0);
  useEffect(() => {
    if (!poked) return;
    const id = window.setTimeout(() => setPoked(0), DRAWN_MS);
    return () => window.clearTimeout(id);
  }, [poked]);
  return (
    <ol className="mic-steps">
      {of.map((step, i) => (
        <li key={step}>
          <b aria-hidden="true">{i + 1}</b>
          {i === 0 && bar ? (
            <div>
              <p>{step}</p>
              <div className="mic-bar" data-poked={poked ? "" : undefined} onClick={() => setPoked((n) => n + 1)}><Bar key={poked ? "says" : "drawn"} of={bar} />{poked ? <p key={poked} role="status">That’s only my drawing of it. Press the real one.</p> : null}</div>
            </div>
          ) : <p>{step}</p>}
        </li>
      ))}
    </ol>
  );
}

const SITE = "speakethos.com";
const FONT = "600 15.5px var(--font-lexend), system-ui, sans-serif";
const pen = { fill: "none", stroke: "var(--ink-3)", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Back = ({ x }: { x: number }) => <path {...pen} d={`M${x + 6} 28H${x - 6}m5-5-5 5 5 5`} />;
const Reload = ({ x }: { x: number }) => <path {...pen} d={`M${x + 6.4} 24.500a7 7 0 1 0 .4 5.500m0-9.500v4.300h-4.300`} />;
/** what they press, in ink: the only thing on the drawing that is */
const Tune = ({ x }: { x: number }) => <g {...pen} stroke="var(--ink)" strokeWidth="2.2"><path d={`M${x - 7} 24h5.500M${x + 5} 24h2M${x - 7} 32h2M${x + 1.500} 32h5.500`} /><circle cx={x + 1.6} cy="24" r="2.7" /><circle cx={x - 1.6} cy="32" r="2.7" /></g>;
const NoMic = ({ x }: { x: number }) => <g {...pen} stroke="var(--ink)" strokeWidth="2.2"><rect x={x - 3} y="19.500" width="6" height="10" rx="3" /><path d={`M${x - 6} 27a6 6 0 0 0 12 0M${x} 33v3M${x - 8} 20l16 16`} /></g>;
const PageMenu = ({ x }: { x: number }) => <g {...pen} stroke="var(--ink)" strokeWidth="2.2"><rect x={x - 7.500} y="20" width="15" height="9" rx="2.600" /><path d={`M${x - 7.500} 33.500h15M${x - 7.500} 37.200h9`} /></g>;

/** 361 by 56, as wide as the page. The ring draws itself round the place, once. */
function Bar({ of }: { of: BrowserBar }) {
  const field = (x: number, w: number, r: number) => <rect x={x} y="8" width={w} height="40" rx={r} fill="var(--ground)" />;
  const ring = (x: number, r = 18) => <circle className="mic-ring" cx={x} cy="28" r={r} pathLength="1" />;
  const text = (x: number, says: string, more = {}) => <text x={x} y="33.500" fill="var(--ink-2)" style={{ font: FONT, letterSpacing: "-0.003em" }} {...more}>{says}</text>;
  return (
    <svg viewBox="0 0 361 56" width="100%" aria-hidden="true" style={{ display: "block" }}>
      <rect width="361" height="56" rx="14" fill="var(--well)" />
      {of === "safari-phone" ? <>{field(12, 337, 20)}<PageMenu x={36} />{text(184, SITE, { textAnchor: "middle" })}<Reload x={324} />{ring(36, 19)}</> : null}
      {of === "chrome-phone" ? <>{field(12, 262, 20)}<Tune x={36} />{text(66, SITE)}<rect {...pen} x="295" y="19" width="18" height="18" rx="5" /><g fill="var(--ink-3)"><circle cx="338" cy="21" r="2.100" /><circle cx="338" cy="28" r="2.100" /><circle cx="338" cy="35" r="2.100" /></g>{ring(36)}</> : null}
      {of === "chrome" ? <><Back x={24} /><Reload x={60} />{field(88, 261, 20)}<Tune x={113} />{text(143, SITE)}{ring(113)}</> : null}
      {of === "firefox" ? <><Back x={24} /><Reload x={60} />{field(88, 261, 9)}<NoMic x={113} />{text(143, SITE)}{ring(113)}</> : null}
      {of === "safari-menu" ? <><circle cx="24" cy="28" r="6" fill="var(--ink-3)" />{text(54, "Safari", { fill: "var(--ink)", style: { font: "800 15.5px var(--font-lexend), system-ui, sans-serif" } })}{["File", "Edit", "View", "History"].map((w, i) => <g key={w}>{text([128, 172, 217, 268][i], w)}</g>)}<rect className="mic-ring" x="41" y="11" width="74" height="34" rx="17" pathLength="1" /></> : null}
    </svg>
  );
}
