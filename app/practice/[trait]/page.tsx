import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SkillWalk } from "@/components/lessons/SkillWalk";
import { Flow } from "@/components/press/Flow";
import { TRAIT, TRAITS, type TraitId } from "@/content/traits";
import { skillOf } from "@/lib/life";
import { OG_BASE } from "@/lib/og";
import { curly } from "@/lib/typeset";

type Asked = { params: Promise<{ trait: string }> };
const isSkill = (id: string): id is TraitId => TRAITS.some((t) => t.id === id);

/** The five there are. Anything else is not here. */
export const generateStaticParams = () => TRAITS.map((t) => ({ trait: t.id }));
export const dynamicParams = false;

export async function generateMetadata({ params }: Asked): Promise<Metadata> {
  const { trait } = await params;
  if (!isSkill(trait)) return {};
  const title = `${skillOf(trait).name} · Ethos`;
  const description = curly(TRAIT[trait].why);
  return { title, description, openGraph: { ...OG_BASE, title, description } };
}

/** A skill, told (components/lessons/SkillWalk.tsx). Its lessons are in the sheet under Today's record. */
export default async function SkillPage({ params }: Asked) {
  const { trait } = await params;
  if (!isSkill(trait)) notFound();
  return <Suspense fallback={<Flow>{null}</Flow>}><SkillWalk key={trait} skill={trait} /></Suspense>;
}
