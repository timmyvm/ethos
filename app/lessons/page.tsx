import { redirect } from "next/navigation";

/**
 * All fifteen lessons are in the sheet under Today's record
 * (components/lessons/LessonsSheet.tsx). The address stays: links from a lesson, from
 * a result and from the command menu come here, and it opens Today with the sheet
 * already up.
 */
export default function LessonsPage() {
  redirect("/?lessons");
}
