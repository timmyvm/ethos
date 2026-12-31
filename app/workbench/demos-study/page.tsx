import type { ReactNode } from "react";
import { Demos } from "@/components/demos/Demos";
import { demosSvg } from "@/components/demos/rig";
import { Key } from "@/components/press/Key";
import { COAT, HEAD_TALL, HEADS, study, type Option, type Stance } from "./rig";
import s from "./study.module.css";

/**
 * A study, for Timothy to choose with his eyes (31 Dec): the Demos the app has beside three
 * grown-up drawings of him. Nothing here is in the app, and the app's own Demos is as it was:
 * "Today" is components/demos, and A, B and C are drawn by ./rig.ts and by nothing else.
 *
 * Four columns, the same sheet on white and on the booth's ink: standing at ease, the weekly
 * boss, his head, and his head at 64 on a key of paper beside the orange one.
 */

const GROUNDS = ["white", "ink"] as const;
type Ground = (typeof GROUNDS)[number];
const OPTIONS: readonly Option[] = ["A", "B", "C"];

/** crown to sole on the sheet, in px: with his ears, about 240 */
const STANDS = 212;
/** crown to chin in the row of heads */
const HEAD = 140;
/** how wide his head is drawn on a key */
const ON_KEY = 64;

/* The app's rig, in its own units: 420 by 450, his crown at 46, his chin at 272 and the floor at 430. */
const NOW = { wide: 420, tall: 450, crown: 46, chin: 272, floor: 430, head: 344 };

/** Three words on what each is, and what was measured of it (crown to sole in heads, and its coat). */
const SAYS: Record<"today" | Option, { three: string; fact: string }> = {
  today: { three: "As he is", fact: "1.7 heads tall, coat #ec6438" },
  A: { three: "Grown, same face", fact: `${HEADS.A} heads tall, coat ${COAT.A.toLowerCase()}` },
  B: { three: "A graphic face", fact: `${HEADS.B} heads tall, coat ${COAT.B.toLowerCase()}` },
  C: { three: "Tall, dusk, wry", fact: `${HEADS.C} heads tall, coat ${COAT.C.toLowerCase()}` },
};

/**
 * The app has no picture of him with his brows down and his arms folded: `smug` has the arms
 * and one brow up, `focused` has the brows. This is `smug` with the head of `focused`, both as
 * the app's own rig draws them, so the row compares one thing.
 */
function bossNow(uid: string): string {
  const [body, face] = [demosSvg("smug", `${uid}s`), demosSvg("focused", `${uid}f`)];
  const head = (svg: string): readonly [number, number] => {
    const from = svg.lastIndexOf("<g transform=", svg.indexOf('<g class="d-head">'));
    const tag = /<g\b|<\/g>/g;
    tag.lastIndex = from;
    for (let depth = 0, m = tag.exec(svg); m; m = tag.exec(svg)) {
      depth += m[0] === "</g>" ? -1 : 1;
      if (!depth) return [from, m.index + 4];
    }
    return [from, from];
  };
  const [b0, b1] = head(body);
  const [f0, f1] = head(face);
  return body.slice(0, b0) + face.slice(f0, f1) + body.slice(b1);
}

/** Today's Demos: the app's own component, standing still and with nothing on. */
function Today({ row, ground, at = "" }: { row: "calm" | "boss" | "head"; ground: Ground; at?: string }) {
  if (row === "head") return <Demos pose="neutral" crop="head" size={at ? ON_KEY : (NOW.head * HEAD) / (NOW.chin - NOW.crown)} idle={false} bare />;
  const k = STANDS / (NOW.floor - NOW.crown);
  const lift = { marginBottom: -(NOW.tall - NOW.floor) * k };
  if (row === "calm") return <span style={lift}><Demos pose="neutral" size={NOW.wide * k} idle={false} bare /></span>;
  return (
    <span className="demos" style={{ width: NOW.wide * k, ...lift }} aria-hidden="true">
      <span className="d-in"><span className="d-all"><svg className="d-one" viewBox={`-8 0 ${NOW.wide} ${NOW.tall}`} focusable="false" dangerouslySetInnerHTML={{ __html: bossNow(`now${ground}`) }} /></span></span>
    </span>
  );
}

/** One of the three: standing, a px of his height for every unit of it, or his head. */
function Drawn({ option, row, ground, at = "" }: { option: Option; row: "calm" | "boss" | "head"; ground: Ground; at?: string }) {
  const stance: Stance = row === "boss" ? "boss" : "calm";
  const { svg, box } = study(option, stance, `st${option}${row}${ground}${at}`, { crop: row === "head" ? "head" : "full", ink: ground === "ink" });
  const [x, y, w, h] = box;
  const k = row === "head" ? (at ? ON_KEY / w : HEAD / HEAD_TALL) : STANDS / (h + y);
  return <svg viewBox={`${x} ${y} ${w} ${h}`} width={w * k} height={h * k} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: svg }} />;
}

const ROWS: readonly { row: "calm" | "boss" | "head"; says: string }[] = [
  { row: "calm", says: "Standing" },
  { row: "boss", says: "The weekly boss" },
  { row: "head", says: "His head" },
];

function Sheet({ ground }: { ground: Ground }): ReactNode {
  const all = ["today", ...OPTIONS] as const;
  const him = (who: "today" | Option, row: "calm" | "boss" | "head", at = "") => (who === "today" ? <Today row={row} ground={ground} at={at} /> : <Drawn option={who} row={row} ground={ground} at={at} />);
  return (
    <section className={s.ground} data-ground={ground} data-dark={ground === "ink" ? "" : undefined}>
      <div className={s.grid}>
        <span />
        {all.map((who) => <h2 key={who} className={s.name}>{who === "today" ? "Today" : who}</h2>)}
        {ROWS.map(({ row, says }) => [
          <p key={row} className={s.row}>{says}</p>,
          ...all.map((who) => <div key={row + who} className={s.cell} data-row={row} data-cell={`${ground}-${who}-${row}`}>{him(who, row)}</div>),
        ])}
        <p className={s.row}>At 64, on a key</p>
        {all.map((who) => (
          <div key={who} className={s.keys} data-cell={`${ground}-${who}-key`}>
            <span className={s.paper}>{him(who, "head", "k")}</span>
            {/* a picture of the orange key, to hold his coat against: nothing here is pressed */}
            <span className={s.go} inert data-press-ok="a picture of the one orange key, beside each coat"><Key>Talk</Key></span>
          </div>
        ))}
        <span />
        {all.map((who) => (
          <div key={who} className={s.words}>
            <p className={s.three}>{SAYS[who].three}</p>
            <p className={s.fact}>{SAYS[who].fact}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * `?ruler=1`: each of the three as flat black shapes, a px to a unit, with no ears, arms or tail: his head, his body, the two
 * together, and those on his legs. What the mascot rules measure (how wide his shoulders are to his cheeks, how much of him
 * is leg) is counted off a photograph of each `[data-ruler]`, row by row.
 */
function Ruler() {
  return (
    <main data-wide="" style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: 8, background: "#fff" }}>
      {OPTIONS.flatMap((option) => (["head", "body", "mass", "stands"] as const).map((bare) => {
        const { svg, box: [x, y, w, h] } = study(option, "boss", `r${option}${bare}`, { bare });
        return <svg key={option + bare} data-ruler={`${option}-${bare}`} data-box={`${x} ${y} ${w} ${h}`} viewBox={`${x} ${y} ${w} ${h}`} width={w} height={h} style={{ flex: "none" }} dangerouslySetInnerHTML={{ __html: svg }} />;
      }))}
    </main>
  );
}

export default async function DemosStudy({ searchParams }: { searchParams: Promise<{ ruler?: string }> }) {
  if ((await searchParams).ruler) return <Ruler />;
  return (
    <main data-wide="" className={s.sheet}>
      <h1 className={s.title}>Demos, grown up: a study</h1>
      <p className={s.under}>The Demos the app has today beside three drawings of him. Nothing in the app has changed.</p>
      {GROUNDS.map((ground) => <Sheet key={ground} ground={ground} />)}
    </main>
  );
}
