import { redirect } from "next/navigation";

/** Its rows stand on Appearance, and Sound and Haptics on Settings itself (lib/settings-index.ts SETTINGS_FOLDED). An old link still lands. */
export default function AccessibilityPage() {
  redirect("/settings/appearance");
}
