import { redirect } from "next/navigation";

/** Its rows stand on Appearance, and Sounds and Buzz when I press on Settings itself (lib/settings-index.ts SETTINGS_FOLDED). An old link still lands. */
export default function AccessibilityPage() {
  redirect("/settings/appearance");
}
