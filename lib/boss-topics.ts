/**
 * The boss's topics, for somebody choosing one: under five plain names, and each with one line
 * saying what it is, because most of their own names say nothing to anybody who has not met them.
 * What there is to know about one is lib/cold-topics.ts's, and no line here gives any of it away
 * (lib/boss.ts: the facts are on the reading and nowhere before it).
 */

import { COLD_TOPICS, type ColdTopic } from "./cold-topics";

const GROUPS: readonly (readonly [name: string, lines: Readonly<Record<string, string>>])[] = [
  ["Money and power", {
    "bretton-woods": "Why the world runs on dollars",
    "comparative-advantage": "Why two countries both win by trading",
    "shipping-containers": "How a steel box made shipping cheap",
    "exclusive-economic-zone": "Who owns the fish, 200 miles out",
    gerrymander: "Winning by redrawing the map",
    "gini-coefficient": "One number for how unequal a place is",
    jevons: "Why saving fuel can burn more of it",
    "market-for-lemons": "Why used cars are hard to trust",
    "moral-hazard": "Taking risks when somebody else pays",
    "non-proliferation-treaty": "Who is allowed to have the bomb",
    "tulip-mania": "The winter the Dutch bet on flowers",
  }],
  ["How the world works", {
    "cosmic-microwave-background": "The oldest light there is",
    "domain-name-system": "How a web address finds its machine",
    "el-nino": "A warm sea that moves the weather",
    gps: "How your phone knows where you are",
    "great-oxidation-event": "When oxygen arrived, and was poison",
    "haber-bosch": "Making fertiliser out of air",
    "kessler-syndrome": "How space junk makes more of itself",
    "lagrange-points": "Five places in space to park",
    "milankovitch-cycles": "Why ice ages come and go",
    "packet-switching": "How a message travels in pieces",
    "plate-tectonics": "Why the ground under you is moving",
    "submarine-cables": "How the internet crosses the sea",
    superconductivity: "Electricity that loses nothing",
  }],
  ["Bodies and minds", {
    "antibiotic-resistance": "How germs get past the medicine",
    "bystander-effect": "Why a crowd can stand and watch",
    crispr: "Scissors for DNA",
    "dunning-kruger": "Why beginners think they’re great",
    "hela-cells": "One woman’s cells, still growing",
    "loss-aversion": "Losing hurts more than winning helps",
    "marshmallow-test": "One sweet now, or two if you wait",
    "placebo-effect": "Feeling better on a pill of nothing",
    prions: "Proteins that turn others bad",
    "semmelweis-handwashing": "The doctor nobody believed",
    "spacing-effect": "Why cramming doesn’t stick",
  }],
  ["History", {
    "antarctic-treaty": "How twelve countries shared the ice",
    "antikythera-mechanism": "A clockwork sky from ancient Greece",
    "library-of-alexandria": "How all those books were really lost",
    "marshall-plan": "The money that helped rebuild Europe",
    "nuremberg-trials": "“I was told to” wasn’t good enough",
    "roman-concrete": "Why it’s still standing",
    "rosetta-stone": "How we learnt to read hieroglyphs",
    "tacoma-narrows": "The bridge that twisted itself apart",
    "year-without-a-summer": "The volcano that froze 1816",
  }],
  ["Ideas", {
    "doctrine-of-precedent": "Why old cases decide new ones",
    "double-jeopardy": "Why you can’t be tried twice",
    "equal-temperament": "Why every piano is a bit out of tune",
    "great-vowel-shift": "Why English spelling makes no sense",
    "habeas-corpus": "Nobody can be held without a reason",
    "linguistic-relativity": "Does language change how you think?",
    "public-key-cryptography": "How strangers can share a secret",
    "turing-test": "Can you tell a machine from a person?",
  }],
];

export interface TopicRow { topic: ColdTopic; line: string }
export interface TopicGroup { name: string; rows: TopicRow[] }

/** "The" is not what anybody looks for one under. */
const filed = (title: string) => title.replace(/^The /, "");

/** All of them, by group, and in each by what they are called. */
export const TOPIC_GROUPS: readonly TopicGroup[] = GROUPS.map(([name, lines]) => ({
  name,
  rows: COLD_TOPICS.filter((t) => t.id in lines).map((topic) => ({ topic, line: lines[topic.id] })).sort((a, b) => filed(a.topic.title).localeCompare(filed(b.topic.title))),
}));

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/[–-]/g, " ");

/** Those a word is about: by its name, by its line, or by the group it is in. "nino" is El Niño, and "internet" is the cables. */
export function findTopics(query: string): readonly TopicGroup[] {
  const q = plain(query).trim();
  if (!q) return TOPIC_GROUPS;
  return TOPIC_GROUPS.flatMap(({ name, rows }) => {
    const hit = plain(name).includes(q) ? rows : rows.filter((r) => plain(r.topic.title).includes(q) || plain(r.line).includes(q));
    return hit.length ? [{ name, rows: hit }] : [];
  });
}
