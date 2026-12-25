"use client";

/**
 * What stands under the way on, after a recording. Grey words are only ever a way out or a no
 * ("Done for now"); a way further in is a small key that says what is behind it ("What made 746",
 * "Read all of it", "Another round"). One of them, in the middle; and where a page needs both the
 * two stand side by side, so the way on is in the same place on every one of these pages.
 */

import { Children, type ReactNode } from "react";
import { Key } from "@/components/press/Key";

export const Under = ({ children }: { children: ReactNode }) => { const n = Children.toArray(children).length; return n ? <div className="shelf-more" data-two={n > 1 ? "" : undefined}>{children}</div> : null; };

/** The way in to something: what it says is what is there. */
export const Door = ({ children, costs = false, ...rest }: { children: ReactNode; /** it is behind Premium */ costs?: boolean; onClick: () => void } & { [data: `data-${string}`]: string | undefined; "aria-haspopup"?: "dialog" }) => <Key tone={costs ? "royal" : "plain"} size="s" {...rest}>{children}</Key>;
