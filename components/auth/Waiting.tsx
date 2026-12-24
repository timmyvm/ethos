"use client";

import { useEffect, useState } from "react";
import { AuthPage } from "@/components/auth/AuthPage";
import { Key } from "@/components/press/Key";
import { Line } from "@/components/press/Line";

/** How far it got, of the line's forty eight. */
export const SoFar = ({ to }: { to: number }) => <div className="flex flex-1 flex-col justify-center" aria-hidden="true"><Line to={to} height="min(92px, 11cqh)" /></div>;

/** The page an answer lands on (components/auth/Landed.tsx), a moment before there is one: its key is there already, down and at work, and the line is on its way. */
export function Waiting({ title, line }: { title: string; line?: string }) {
  const [to, setTo] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => setTo((n) => Math.min(40, n + 8)), to ? 520 : 60);
    return () => window.clearTimeout(id);
  }, [to]);
  return <AuthPage busy title={<span role="status">{title}</span>} line={line} foot={<Key busy>One moment</Key>}><SoFar to={to} /></AuthPage>;
}
