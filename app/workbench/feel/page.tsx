"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { Feel, type FeelStep } from "./Feel";

/** /workbench/feel, ?s=<step> to open on one screen, ?p=leave|offline for a popup over it, ?dark=1. */
function Stage() {
  const q = useSearchParams();
  const popup = q.get("p");
  useEffect(() => {
    if (!popup) return;
    const id = window.setTimeout(() => window.dispatchEvent(new CustomEvent("feel:popup", { detail: popup })), 60);
    return () => window.clearTimeout(id);
  }, [popup]);
  return (
    <div className="feel-stage">
      <div className="feel-phone"><Feel first={(q.get("s") as FeelStep) ?? "splash"} dark={q.get("dark") === "1"} /></div>
      <style>{`.feel-stage{position:fixed;inset:0;z-index:60;background:#d9d6d3}.feel-phone{height:100%}
      @media (min-width:560px){.feel-stage{display:grid;place-items:center}.feel-phone{width:393px;height:min(852px,100dvh - 24px);border-radius:46px;overflow:hidden;box-shadow:0 0 0 10px #1d1b1a;--foot:18px;--head:34px;isolation:isolate}}`}</style>
    </div>
  );
}

export default function FeelPage() {
  return <Suspense fallback={null}><Stage /></Suspense>;
}
