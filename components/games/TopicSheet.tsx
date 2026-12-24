"use client";

import { useMemo, useState } from "react";
import { CheckMark } from "@/components/settings/Rows";
import { Overlay, useOverlayClose } from "@/components/ui/Overlay";
import { SheetHead } from "@/components/ui/SheetHead";
import { haptic } from "@/lib/haptics";
import { COLD_TOPICS, type ColdTopic } from "@/lib/cold-topics";

/** By what they are called: "The" is not what anybody looks for one under. */
const ALL = [...COLD_TOPICS].sort((a, b) => a.title.replace(/^The /, "").localeCompare(b.title.replace(/^The /, "")));

/**
 * Every topic the boss has, for somebody on Premium: a field to look for one in
 * and the list under it. Picking one is the whole of it, so the sheet goes with
 * the press and the topic is on the screen behind it.
 */
export function TopicSheet({ topic, onPick, onClose }: { topic: ColdTopic | null; onPick: (t: ColdTopic) => void; onClose: () => void }) {
  return (
    <Overlay label="Pick a topic" className="w-full max-w-[var(--app)]" onClose={onClose}>
      <List topic={topic} onPick={onPick} onClose={onClose} />
    </Overlay>
  );
}

function List({ topic, onPick, onClose }: { topic: ColdTopic | null; onPick: (t: ColdTopic) => void; onClose: () => void }) {
  const close = useOverlayClose(onClose);
  const [query, setQuery] = useState("");
  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? ALL.filter((t) => t.title.toLowerCase().includes(q)) : ALL;
  }, [query]);
  return (
    /* one height whatever is found, so the field stays where the thumb left it */
    <div className="flex flex-col px-4" style={{ height: "min(640px, 84dvh)" }}>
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
        onChange={(e) => setQuery(e.target.value)}
        /* It filters as it is typed, so all that Search has left to do is put the keyboard away. */
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        placeholder={`Search ${ALL.length} topics`}
        className="field mt-3 flex-none"
      />
      <div className="-mx-4 mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(16px+var(--safe-b))]">
        {found.map((t) => (
          <button key={t.id} type="button" className="go-row" aria-pressed={t.id === topic?.id} onClick={() => { haptic("select"); onPick(t); close(); }}>
            <span className="min-w-0 flex-1">{t.title}</span>
            {t.id === topic?.id ? <CheckMark /> : null}
          </button>
        ))}
        {found.length === 0 ? <p role="status" className="pt-3 text-body text-ink-2">No topic by that name. Spin for one instead.</p> : null}
      </div>
    </div>
  );
}
