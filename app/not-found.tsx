"use client";

import { KeyLink } from "@/components/press/Key";
import { PAGE_CLASS } from "@/components/settings/Rows";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StandsOn } from "@/components/ui/StandsOn";

/** An address with nothing at it, and any lesson, skill or recording that does not exist. He has a look all the same. The tab bar stays: it is a way out too. */
export default function NotFound() {
  return (
    <main className={PAGE_CLASS}>
      <div className="stuck" data-missing="" data-nowhere="">
        <ScreenHeader title="Nothing here" />
        <StandsOn pose="peek"><KeyLink href="/">Back to Today</KeyLink></StandsOn>
      </div>
    </main>
  );
}
