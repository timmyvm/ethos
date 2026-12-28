import { redirect } from "next/navigation";

/** Their name and their picture are at the top of the page about their account (lib/settings-index.ts SETTINGS_FOLDED). An old link still lands. */
export default function ProfilePage() {
  redirect("/settings/account");
}
