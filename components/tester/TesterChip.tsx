import { FlaskIcon } from "@/components/press/icons";
import { TEST_COPY } from "@/content/tester";

/**
 * The tester's mark (#402): "Tester" with a flask. It labels the places the
 * test shows itself, its days on Today and the two questions around a
 * recording, and nowhere else. A label, never a control: no press, no focus,
 * no role, read as its word.
 */
export function TesterChip() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-caption font-bold text-ink-2">
      <FlaskIcon size={16} />
      {TEST_COPY.chip}
    </span>
  );
}
