import { redirect } from "next/navigation";

/** The road was here once. Old bookmarks land on what it became: the lessons under the record. */
export default function PathPage() {
  redirect("/?lessons");
}
