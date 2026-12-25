import { SHEET_V2_COPY } from "@/lib/paywall-v2-copy";

/** Restore purchases, the last of what the app's sheet can be asked and a row in Settings, Plan: one row, and what came of it is its second line. */
export function Restore({ busy, off, said, onRestore }: { busy: boolean; off: boolean; said: string | null; onRestore: () => void }) {
  return (
    <button type="button" data-look="restore" aria-busy={busy || undefined} aria-disabled={(off && !busy) || undefined} onClick={() => { if (!off && !busy) onRestore(); }} className="go-row">
      <span className="min-w-0 flex-1">{SHEET_V2_COPY.restore}<small role="status" data-look="restore-line">{said}</small></span>
      {busy ? <span className="dots" aria-hidden="true"><i /><i /><i /></span> : null}
    </button>
  );
}
