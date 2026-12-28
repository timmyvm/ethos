import { notFound, redirect } from "next/navigation";
import { fromParam, withFrom } from "@/lib/back-from";

/** The old road's units, and the lesson each one's first practice became. The others never had a page. */
const BECAME: Record<string, string> = { filler: "the-cold-open", pause: "the-landing", pace: "room-to-land" };

/**
 * A unit's teaching screen came up on the way into somebody's first recording. The
 * first run goes straight to the recorder now, and every lesson has a page of its own
 * (app/lessons/[id]), so nothing opens this. The address stays, for a link somebody
 * kept, and goes to the lesson it was about.
 */
export default async function LessonIntro({ params, searchParams }: { params: Promise<{ unit: string }>; searchParams: Promise<{ from?: string | string[] }> }) {
  const [{ unit }, { from }] = await Promise.all([params, searchParams]);
  const lesson = Object.hasOwn(BECAME, unit) ? BECAME[unit] : null;
  if (!lesson) notFound();
  redirect(withFrom(`/lessons/${lesson}`, fromParam(typeof from === "string" ? from : null)));
}
