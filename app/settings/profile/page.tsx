"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PictureChoices } from "@/components/picture/PictureChoices";
import { usePicture } from "@/components/picture/usePicture";
import { Tick } from "@/components/press/icons";
import { Key } from "@/components/press/Key";
import { LinkRow, PAGE_CLASS, Section } from "@/components/settings/Rows";
import { ErrorLine } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { Unknown } from "@/components/ui/Unknown";
import { MAX_NAME, NAME_OFFLINE, cleanName, nameHere, readOnboarding, writeOnboarding } from "@/lib/answers";
import { fetchProfile, updateDisplayName } from "@/lib/client-data";
import { PROFILE_KEY, forgetFlight, phoneAccount } from "@/lib/held";
import { PICTURE_COPY } from "@/lib/picture";
import { goalWord } from "@/lib/settings-index";
import { useOnline } from "@/lib/use-online";

/**
 * Profile: the name, the picture and the goal. The name is the one thing in
 * Settings that is typed, so it is the one thing with a key to save it. The key
 * is in the field and comes up with the first letter that changes; with nothing
 * to save there is no key. A picture is worn as it is pressed
 * (components/picture/PictureChoices.tsx, the same ones the coin on You opens).
 *
 * A name that could not be read is not known, and is never "Add your name" over
 * a name that exists: the field is shut and the page says so.
 */
export default function ProfilePage() {
  const [name, setName] = useState<string | null | undefined>(undefined);
  const [draft, setDraft] = useState("");
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [goal, setGoal] = useState<string | null | undefined>(undefined);
  const [read, setRead] = useState<"loading" | "ok" | "failed">("loading");
  const picture = usePicture({ name: name ?? null, nameKnown: name !== undefined, choices: true });

  const load = useCallback((again: boolean) => {
    setRead("loading");
    setGoal(readOnboarding().answers.goal);
    const local = nameHere(phoneAccount());
    // Try again asks afresh, never sharing a request that stalled (lib/held.ts).
    if (again) forgetFlight(PROFILE_KEY);
    fetchProfile()
      .then((p) => {
        const n = cleanName(p?.display_name) ?? local;
        setName(n);
        setDraft(n ?? "");
        setRead("ok");
      })
      .catch(() => setRead("failed"));
  }, []);
  useEffect(() => load(false), [load]);
  const failed = read === "failed";
  const changed = name !== undefined && !failed && (cleanName(draft) ?? null) !== (name ?? null);
  const online = useOnline();

  async function saveName(e: FormEvent) {
    e.preventDefault();
    if (!changed || !online || save === "saving") return;
    const next = cleanName(draft);
    setSave("saving");
    if (!(await updateDisplayName(next ?? ""))) return setSave("failed");
    // The first run's copy follows, so no screen greets the old name.
    const answers = readOnboarding().answers;
    writeOnboarding({ answers: { ...answers, name: next }, synced: readOnboarding().synced });
    setName(next);
    setDraft(next ?? "");
    setSave("saved");
  }

  return (
    <main className={PAGE_CLASS}>
      <ScreenHeader title="Profile" back={{ href: "/settings", label: "Settings" }} />

      <form onSubmit={saveName} noValidate className="mt-5">
        <Field
          id="display-name"
          name="displayName"
          label="Name"
          help={changed && !online && save !== "saving" ? NAME_OFFLINE : "What Demos calls you."}
          error={save === "failed" && online ? "Your name didn’t save. Try again." : undefined}
          autoComplete="nickname"
          autoCapitalize="words"
          autoCorrect="off"
          enterKeyHint="done"
          spellCheck={false}
          maxLength={MAX_NAME}
          value={failed ? "" : draft}
          disabled={name === undefined || failed}
          onChange={(e) => {
            setDraft(e.target.value);
            setSave("idle");
          }}
          placeholder={read === "ok" ? "Add your name" : undefined}
          end={
            failed ? <Unknown label="Name didn’t load" className="absolute left-4 top-1/2 -translate-y-1/2" />
            : changed || save === "saving" ? <span className="rise absolute inset-y-0 right-2 flex items-center"><Key type="submit" tone="plain" size="s" aria-label="Save your name" busy={save === "saving"} disabled={!online && save !== "saving"} style={{ minWidth: 68 }}>Save</Key></span>
            : save === "saved" ? <span className="rise absolute inset-y-0 right-4 flex items-center gap-1.5 text-caption font-bold text-good-ink" aria-hidden="true"><Tick size={16} />Saved</span>
            : undefined
          }
        />
        {failed ? <ErrorLine className="mt-4" onRetry={() => load(true)}>Your profile didn’t load.</ErrorLine> : null}
        <span role="status" className="sr-only">{save === "saved" ? "Saved." : ""}</span>
      </form>

      <Section title={PICTURE_COPY.section} look="picture-section" className="mt-5">
        <div className="pt-1.5"><PictureChoices state={picture} /></div>
      </Section>
      {picture.input}

      <Section>
        <LinkRow href="/settings/profile/goal" label="Goal" note={failed || goal === undefined ? undefined : goalWord(goal)} value={failed ? <Unknown label="Goal didn’t load" /> : goal === undefined ? null : undefined} />
      </Section>
    </main>
  );
}
