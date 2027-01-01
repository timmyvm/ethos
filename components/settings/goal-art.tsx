import type { ReactNode } from "react";
import { art } from "@/components/press/art";
import type { GoalId } from "@/lib/answers";

/** What each goal is, drawn in the line: the same on the front page of Settings and on the page it is picked on. By itself, because that page is four keys, and the four things of the front page bring every topic there is. */
export const GOAL_ART: Record<GoalId, ReactNode> = { sharper: art.page, present: art.stage, feet: art.feet, anyone: art.people };
