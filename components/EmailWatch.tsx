"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { NAME_PAGE, onlyLooks } from "@/lib/account-gate";
import { emailAsked } from "@/lib/email-asked";
import { emailNews, followNews } from "@/lib/email-news";
import { onSeenAgain } from "@/lib/seen-again";
import { nextFrom } from "@/lib/use-paywall-return";

/** Between one question and the next, on the page that is about nothing else and after one that nobody answered. */
const AGAIN_MS = 12_000;

const signing = (path: string) => path === "/signup" || path === "/signin";
/** Where somebody can be taken on without losing anything. Never from a recorder, a game or what a recording came to: it is asked on the next page. */
const calm = (path: string) => (signing(path) || path === NAME_PAGE || (onlyLooks(path) && path !== "/interview")) && !document.querySelector("[data-live], [role='dialog']");

/**
 * A guest has given an email, and the link in it is opened somewhere else. Each time
 * this phone is looked at again it asks what came of it, and goes on from there
 * (lib/email-news.ts): "Check your inbox" was the end of the road in the iPhone app,
 * with somebody signed in in Safari and still a guest here.
 *
 * It is in the layout because they are told to go back to Today while they wait. For
 * everybody else it reads one key and is done. The page goes, and not only the route,
 * because who is on this phone has changed.
 */
export function EmailWatch() {
  const path = usePathname();
  useEffect(() => {
    let live = true;
    let again = 0;
    let asking = false;
    const look = async () => {
      window.clearTimeout(again);
      if (asking || document.visibilityState !== "visible" || !emailAsked() || !calm(path)) return;
      asking = true;
      const news = await emailNews().catch(() => "unheard" as const);
      asking = false;
      if (!live) return;
      /* Nobody is on this phone: a page of signing in is where they should be, unless it is the one that is still waiting for the letter. */
      if (news === "gone" && signing(path) && window.location.hash !== "#sent") return;
      if (news !== null && news !== "unheard") {
        const to = signing(path) || path === NAME_PAGE ? nextFrom(window.location.search) : `${path}${window.location.search}`;
        window.location.replace(await followNews(news, to));
      } else if (news === "unheard" || path === "/signup") again = window.setTimeout(look, AGAIN_MS);
    };
    void look();
    const stop = onSeenAgain(() => void look());
    window.addEventListener("online", look);
    return () => {
      live = false;
      window.clearTimeout(again);
      window.removeEventListener("online", look);
      stop();
    };
  }, [path]);
  return null;
}
