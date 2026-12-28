import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OneLesson } from "@/components/lessons/OneLesson";
import { LESSONS, lessonById } from "@/content/lessons";
import { OG_BASE } from "@/lib/og";
import { curly } from "@/lib/typeset";

type Asked = { params: Promise<{ id: string }> };

/** The fifteen there are. Anything else is not here. */
export const generateStaticParams = () => LESSONS.map((l) => ({ id: l.id }));
export const dynamicParams = false;

export async function generateMetadata({ params }: Asked): Promise<Metadata> {
  const lesson = lessonById((await params).id);
  if (!lesson) return {};
  const title = `${lesson.title} · Ethos`;
  const description = curly(lesson.blurb);
  return { title, description, openGraph: { ...OG_BASE, title, description } };
}

/** One lesson (components/lessons/OneLesson.tsx). All fifteen are in the sheet under Today's record. */
export default async function LessonPage({ params }: Asked) {
  const { id } = await params;
  if (!lessonById(id)) notFound();
  return <OneLesson key={id} id={id} />;
}
