import { OnKey } from "@/components/demos/OnKey";
import { KeyLink } from "@/components/press/Key";

/** An address with nothing at it, and any lesson, skill or recording that does not exist. The tab bar stays: it is a way out too. */
export default function NotFound() {
  return (
    <main className="whole-page">
      <h1 className="large-title">Nothing here</h1>
      <p className="mt-2 text-read text-ink-2"><span className="block">This page never said a word.</span> <span className="block">Demos dozed off waiting.</span></p>
      <OnKey pose="asleep" size="min(400px, 100%)" className="mt-auto pt-4">
        <KeyLink href="/">Back to Today</KeyLink>
      </OnKey>
    </main>
  );
}
