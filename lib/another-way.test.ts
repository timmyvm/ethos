import { describe, expect, it } from "vitest";
import { anotherWay } from "./another-way";

/** Their sentence, what was to go, and what they said the second time. */
const TRIP = ["I was doing stuff for the trip all week.", "doing stuff for"] as const;
const PLAN = ["It’s kind of like when you plan a week nobody could actually do.", "kind of like"] as const;
const HABITS = ["The thing is, habits compound when nobody’s watching.", "the thing is"] as const;
const VENUE = ["We had to make a decision about the venue before anything else.", "make a decision about"] as const;
const COLD = ["It was very cold on the walk home.", "very cold"] as const;
const PEOPLE = ["There were a lot of people at the protest on Saturday.", "a lot of people"] as const;
const ask = ([sentence, said]: readonly [string, string], heard: string) => anotherWay(heard, sentence, said);

describe("their sentence, said a better way that was not ours", () => {
  it("is heard for what it is", () => {
    for (const [of, heard] of [
      [TRIP, "I was getting ready for the trip all week."],
      [TRIP, "I was packing for the trip all week"],
      [TRIP, "So I was organising the trip all week."],
      [PLAN, "It's like when you plan a week that nobody could do."],
      [PLAN, "It's when you plan a week nobody could actually do."],
      [PLAN, "It's similar to when you plan a week nobody could do."],
      [HABITS, "Habits compound when nobody's watching."],
      [HABITS, "What matters is habits compound when nobody is watching."],
      [VENUE, "We had to pick the venue before anything else."],
      [VENUE, "We had to settle on the venue before everything else"],
      [COLD, "It was bitter on the walk home."],
      [COLD, "It was minus two on the walk home."],
      [PEOPLE, "There were hundreds at the protest on Saturday."],
      [PEOPLE, "There were thousands of people at the protest on Saturday"],
    ] as const) expect(ask(of, heard), heard).toBe(true);
  });
});

describe("and never says so of somebody who has not said it", () => {
  it("not where the old one is still there, whole, run together or all but a word of it", () => {
    for (const [of, heard] of [
      [TRIP, "I was doing stuff for the trip all week."],
      [TRIP, "I was just doing stuff for the whole trip all week."],
      [TRIP, "I was doin' stuff for the trip all week"],
      [TRIP, "I was getting stuff for the trip all week"],
      [PLAN, "It's kinda like when you plan a week nobody could actually do."],
      [PLAN, "It is kind of like when you plan a week that nobody could do."],
      [HABITS, "Thing is, habits compound when nobody's watching."],
      [HABITS, "The thing's habits compound when nobody's watching."],
      [VENUE, "We had to make a decision on the venue before anything else."],
      [COLD, "It was very, very cold on the walk home."],
    ] as const) expect(ask(of, heard), heard).toBe(false);
  });
  it("not for reading out what was left and stopping at the dots", () => {
    expect(ask(TRIP, "I was the trip all week.")).toBe(false);
    expect(ask(TRIP, "I was, um, the trip all week.")).toBe(false);
    expect(ask(COLD, "It was on the walk home.")).toBe(false);
    expect(ask(VENUE, "We had to the venue before anything else.")).toBe(false);
    expect(ask(PEOPLE, "There were at the protest on Saturday.")).toBe(false);
  });
  it("not for another sentence, whatever words the two share", () => {
    for (const [of, heard] of [
      [TRIP, "The trip was a week ago and I was ill."],
      [TRIP, "I was all for it."],
      [TRIP, "Preparing for."],
      [PLAN, "I don't know what to say here."],
      [PLAN, "When you plan it, it works."],
      [HABITS, "Nobody was watching the game."],
      [VENUE, "We had to go before anything else happened to the car."],
      [VENUE, "We had to leave before anything else went wrong at the party."],
      [PEOPLE, "There were seats at the front on Saturday."],
      [COLD, "It was a nice day and I walked home."],
      [COLD, "It was a nice day."],
      [PEOPLE, "Hello, this is a test, one two three."],
      [PEOPLE, ""],
    ] as const) expect(ask(of, heard), heard).toBe(false);
  });
  it("not where there is nothing to hold it against", () => {
    /* only the phrase was kept, or a sentence it is not in, or one with nothing in it but the phrase and small words */
    expect(anotherWay("I landed the job last week.", null, "got")).toBe(false);
    expect(anotherWay("It was bitter on the walk home.", "Something else entirely.", "very cold")).toBe(false);
    expect(anotherWay("It was a nice day.", "It was very cold.", "very cold")).toBe(false);
    expect(anotherWay("It was bitter.", "It was very cold.", "very cold")).toBe(false);
  });
});
