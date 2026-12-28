import { redirect } from "next/navigation";

/** It stands with the minutes and what they are working on (lib/settings-index.ts SETTINGS_FOLDED). An old link still lands. */
export default function OldGoalPage() {
  redirect("/settings/practice/goal");
}
