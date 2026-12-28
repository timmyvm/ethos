"use client";

import { useMemo, useRef, useState } from "react";
import { Key } from "@/components/press/Key";
import { CheckMark } from "@/components/settings/Rows";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { findTopics } from "@/lib/boss-topics";
import { COLD_TOPICS, type ColdTopic } from "@/lib/cold-topics";
import { haptic } from "@/lib/haptics";

/**
 * Every topic the boss has, for somebody on Premium: a field to look for one in, and under it all
 * of them, by what they are about, each with a line saying what it is (lib/boss-topics.ts). Picking
 * one is the whole of it, so the sheet goes with the press and the topic is on the screen behind it.
 */
export function TopicSheet({ topic, onPick, onSpin, onClose }: { topic: ColdTopic | null; onPick: (t: ColdTopic) => void; /** nothing by that name: one at random */ onSpin: () => void; onClose: () => void }) {
  return (
    <Overlay label="Pick a topic" className="w-full max-w-[var(--app)]" onClose={onClose}>
      <List topic={topic} onPick={onPick} onSpin={onSpin} onClose={onClose} />
    </Overlay>
  );
}

function List({ topic, onPick, onSpin, onClose }: { topic: ColdTopic | null; onPick: (t: ColdTopic) => void; onSpin: () => void; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => findTopics(query), [query]);
  return (
    /* one height whatever is found, so the field stays where the thumb left it */
    <div className="flex flex-col px-4" style={{ height: "min(720px, 88dvh)" }}>
      <SheetHead onClose={onClose} title="Pick a topic" />
      <label className="sr-only" htmlFor="boss-search">Search topics</label>
      <input
        id="boss-search"
        type="search"
        name="topic"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="search"
        value={query}
        onChange={(e) => { setQuery(e.target.value); list.current?.scrollTo(0, 0); }}
        /* It filters as it is typed, so all that Search has left to do is put the keyboard away. */
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        placeholder={`Search ${COLD_TOPICS.length} topics`}
        className="field mt-3 flex-none"
      />
      <div ref={list} className="topic-list">
        {groups.map(({ name, rows }) => (
          <section key={name} aria-labelledby={`topics-${name}`}>
            <h3 id={`topics-${name}`} className="topic-group">{name}</h3>
            {rows.map(({ topic: t, line }) => (
              <button key={t.id} type="button" className="go-row" aria-pressed={t.id === topic?.id} onClick={() => { haptic("select"); onPick(t); close(); }}>
                <span className="min-w-0 flex-1">{t.title}<small>{line}</small></span>
                {t.id === topic?.id ? <CheckMark /> : null}
              </button>
            ))}
          </section>
        ))}
        {groups.length === 0 ? (
          <div role="status" className="pt-5">
            <p className="text-lead text-balance">Nothing called “{query.trim()}”</p>
            <Key tone="plain" className="mt-5" felt="spin" onClick={() => { close(); onSpin(); }}>Pick one for me</Key>
          </div>
        ) : null}
      </div>
    </div>
  );
}
