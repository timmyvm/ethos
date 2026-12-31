"use client";

import { AuthPage, HIS } from "@/components/auth/AuthPage";
import { Demos } from "@/components/demos/Demos";
import { Key } from "@/components/press/Key";

/** The page an answer lands on (components/auth/Landed.tsx), a moment before there is one. Its key is there already, down and grey, and he is standing on it, listening for it: he is the one who has the answer in a moment. */
export function Waiting({ title, line }: { title: string; line?: string }) {
  return <AuthPage busy title={<span role="status">{title}</span>} line={line} stands={<Demos pose="listen" size={HIS} arrive />} foot={<Key disabled>One moment</Key>} />;
}
