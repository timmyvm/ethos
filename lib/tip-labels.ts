/**
 * Every tactic in five words or fewer. The sentence is the substance; this is what a
 * screen shows where a mic is about to open, because nobody reads three sentences there.
 *
 * Keyed on the exact sentence, because the sentences live in five files (traits, topic
 * shapes, the old order's lessons, games, lessons). lib/tip-labels.test.ts walks every one of them and fails on a
 * tactic with no label here.
 */

const L: Record<string, string> = {
  // content/traits.ts
  "Pause when a sentence ends, never halfway through it.": "Finish, then pause",
  "Pause long enough to count to two in your head.": "Pause, count to two",
  'Don\'t say "um" right before or after a pause.': "Pause without “um”",
  'Close your mouth between sentences. You can\'t say "um" with it shut.': "Mouth shut, no “um”",
  'Take a breath before each sentence. That\'s where "um" sneaks in.': "Breathe, then speak",
  'Need a second to think? Stay quiet instead of saying "um".': "Quiet instead of um",
  "Finish the sentence you started, even if a better one comes to mind.": "Finish every sentence",
  "Said it wrong? Finish the sentence, then say the right version as a new one.": "Fix it once you finish",
  "Know how a sentence ends before you start saying it.": "Know the ending first",
  "Say your most important sentence slower than the rest.": "Slow the key sentence",
  "Slow down for your last sentence.": "Slow down at the end",
  "Catch yourself rushing? Pause for a second, then keep going.": "Rushing? Pause",
  /* Not "Name it once": that is the lesson's own title, which stands over it
     (lib/daily-practice.test.ts). */
  'Name a thing in full once, like "my new phone". Then just say "it".': "Say “it” the second time",
  'Skip "really" and "very". Say the exact word instead.': "Skip “really” and “very”",
  'Say exactly what it is: "exams", not "stuff".': "Say “exams”, not “stuff”",

  // lib/topics.ts, TOPIC_SHAPES
  "Say what you think in your first sentence.": "Say what you think first",
  "One reason, one example, then stop.": "One reason, one example",
  "Say the best point against you, then answer it in one sentence.": "Answer the other side",
  "Start in the middle of the action, not the background.": "Start mid-action",
  "Pick one moment and tell just that.": "One moment only",
  "End on what changed, not on 'so yeah'.": "End on what changed",
  "Start by saying what it is, in one sentence.": "Say what it is",
  "Compare it to one thing they already know.": "Compare it to one thing",
  "Finish with why it matters to them.": "End on why it matters",
  "Start with the problem, and say who has it.": "Start with the problem",
  "Sum up your idea in one line a stranger could repeat.": "Your idea in one line",
  "End by telling them the one thing to do next.": "End with their next step",

  // lib/drills.ts
  "Decide your first sentence before you start.": "Know your first sentence",
  "Start slow. Your first word can take its time.": "Slow down at the start",
  'One idea per sentence. End it where you\'d add "and".': "One idea a sentence",
  'Instead of "it\'s, like, fast", say "it opens in a second".': "Swap “like” for a detail",
  'Feel a "like" coming? Close your mouth.': "Hold back “like”",
  'Name things they can picture: "the blue button", not "the feature".': "Name what they can see",
  'Where you\'d say "um", stay silent instead.': "Silence instead of um",
  "Pause for one full second. It feels long, but it sounds calm.": "Pause one full second",
  'Said "um" anyway? Keep going. Starting the sentence again costs more.': "Said “um”? Keep going",
  'Need a moment? Slow down instead of saying "um".': "Slow down, skip the “um”",
  "Know your next point before this one ends. Most ums come in between.": "Know your next point",
  'Three stars takes under 3 a minute, counting every "um", "like" and sentence started twice.': "Under 3 a minute",
  "Aim for 130 to 160 words a minute, the speed of a calm chat.": "Talk at calm chat speed",
  "Take a full breath at the end of each sentence. It keeps you from rushing.": "Breathe at full stops",
  "Go quicker through the background, slower on the part that matters.": "Slow down for the point",
  "Say every number slower than the words around it.": "Slow down on numbers",
  "Use words a 10-year-old knows. Big words make you rush.": "Use words a kid knows",
  "Tripped on a word? Finish the sentence, then fix it.": "Finish, then fix it",
  "Speed up as the action builds. Slow right down for the big moment.": "Speed up, slow down",
  "Change speed between sentences. Changing mid-sentence sounds like a stumble.": "Change pace at full stops",
  "Say the last sentence slowly. It's the one people remember.": "Say the last line slowly",
  "Talk at calm chat speed, about 130 to 160 words a minute.": "Talk at calm chat speed",
  "Breathe at the end of each sentence. The breath slows you down.": "Breathe at full stops",
  "Too fast? Finish the sentence and pause, then carry on.": "Too fast? Pause",
  "Pause after you make a point, before you start the next.": "Pause after a point",
  "Stay quiet for 1 to 2 seconds. Past 3.5 seconds you sound stuck.": "Pause 1 to 2 seconds",
  "Don't pause mid-sentence. It sounds like you're searching for a word.": "No pauses mid-sentence",
  "Know your last sentence before you start.": "Know your last sentence",
  "After your last sentence, stop talking and let the silence sit.": "End, then stay silent",
  "Pause right before your last sentence. It earns its own points.": "Pause before the last line",
  "Pause before your first word. It sounds calm and it scores.": "Pause before you start",
  "Count one second in your head. It sounds like you're choosing your words.": "Count one second",
  "While you pause, pick your first sentence. Then say it in one go.": "Plan your first sentence",
  "Pause at the end of each sentence, before the next idea.": "Pause at full stops",
  "Pause for 1 to 2 seconds. Going past 3.5 seconds costs points.": "Pause 1 to 2 seconds",
  'Don\'t say "um" right before or after a pause, or the pause won\'t score.': "Pause without “um”",
  "Say your answer in the first sentence.": "Your answer goes first",
  "After your answer, only give reasons for it.": "Back it up with reasons",
  "End by saying your answer again, in new words.": "End on your answer again",
  '"First, second, third." The listener always knows where they are.': "First, second, third",
  "Use your three best reasons. If the third is weak, stop at two.": "Your three best reasons",
  "Spend the last ten seconds on the best point, not a summary.": "Best point last",
  'Start by saying what\'s coming: "Two options, and one catch."': "Say what’s coming first",
  'Link your points with "because", "but" and "so".': "Use because, but, so",
  'End by picking one: "I\'d take the bus, because it\'s cheaper."': "End on your pick",
  "Set the scene in one sentence, then get to what happened.": "One sentence of setup",
  'Say what went wrong in a few words: "Then it broke."': "Say what went wrong",
  "End on what changed, or what you'd do differently.": "End on what changed",
  "Plan your last sentence first. Everything else leads to it.": "Plan your last line first",
  "Pause right before your last sentence. That pause earns points.": "Pause before the last line",
  'Stop after your last sentence. Adding "so yeah" undoes it.': "No “so yeah”",
  "Pick the one thing they should remember, and only talk about that.": "One thing to remember",
  'Say what you actually do: "I fix bikes", not "I\'m in maintenance".': "Say what you actually do",
  "Said it all early? Stop. Filling the time sounds like repeating yourself.": "Done? Stop early",
  'Your Variety score drops when you keep saying "really", "very" or "good".': "Say “really” less",
  'About to say "really good"? Name what it was instead: "tense", "funny".': "Pick the exact word",
  "Name specifics: a scene, a line, a number.": "Name a scene or line",
  'Where you\'d say "and" or "which", end the sentence and start a new one.': "Full stop, not “and”",
  "Keep sentences short. Ums slip into long ones.": "Short sentences",
  "Pause briefly at the end of every sentence.": "Pause at full stops",
  "Cut the second example. The first one worked.": "One example only",
  'Start at the moment something happens, not with "so basically".': "Start at the action",
  "Cut words, but keep the pause before the punchline.": "Pause before the punchline",
  "Say what it means, give one example, then say what it doesn't mean.": "Say what it means",
  "Give one real example you've seen, with a name or a number.": "A real example",
  'Drop "maybe" and "sort of". Say what it is.': "Drop “maybe” and “sort of”",
  "Find the other side's best point, not its dumbest.": "Argue their best point",
  'Argue it like you mean it. Skip "I don\'t really believe this".': "Argue like you mean it",
  "Stalling? Describe who believes it and why.": "Say who believes it",
  'Your Steadiness score counts every "maybe", "I guess" and "sort of".': "Say “maybe” less",
  'Say "Walk more, because it clears your head", not "I guess maybe walk more".': "Skip “I guess”, say why",
  'Unsure? Pause instead of saying "maybe". Silence sounds thoughtful.': "Pause instead of “maybe”",
  'Name it and give your opinion: "This mug is too small."': "Name it, give your take",
  "Stuck? Say who made it, what it cost, or what it replaced.": "Stuck? Say who made it",
  "Finish this sentence before you think about the next.": "Finish this sentence first",
  'Pick your side in the first sentence: "Queues are good for us."': "Pick a side right away",
  "One good point, explained fully, beats four you only list.": "One point, in full",
  "Joke if you like, but don't back down.": "Joke, don’t back down",
  "Restarting one sentence a minute costs a third of your Restarts score.": "Don’t restart a sentence",
  "Sentence going wrong? Finish it anyway, then fix it in the next one.": "Finish it, then fix it",
  "Start a little slower and you'll restart fewer sentences.": "Start slower",

  // lib/games.ts
  "When I cut in, stop. Wait a second, then answer. That pause is timed.": "Pause before answering",
  "Answer what I asked, then go back to your point.": "Answer, then carry on",
  "Finish the sentence you started. Starting it again costs points.": "Finish every sentence",
  "Make your point in the first sentence, before the clock runs down.": "Make your point first",
  "One point, one example, stop.": "One point, one example",
  "Talk for at least half the time, then stop before it runs out.": "Talk past halfway",
  "Answer the question in your first sentence. The story comes second.": "Answer first",
  'Say what you did: "I ran the bake sale", not "I\'m organised".': "Say what you did",
  "End on the result, with a number if you have one.": "End on the result",
};

/**
 * One tactic, short. A sentence nobody shortened still comes out as something (its
 * first clause, cut to five words), and the test holds that no shipped one does.
 */
export function tipLabel(tip: string): string {
  const hit = L[tip];
  if (hit) return hit;
  const clause = tip.split(/[.:;?,]/)[0].trim();
  const words = clause.split(/\s+/);
  return words.length > 5 ? `${words.slice(0, 5).join(" ")}…` : clause;
}
