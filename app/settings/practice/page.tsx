import { redirect } from "next/navigation";

/** What it held stands at the top of Settings itself (lib/settings-index.ts SETTINGS_FOLDED). An old link still lands. */
export default function PracticeSettingsPage() {
  redirect("/settings");
}
