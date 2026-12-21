# What makes Duo work as an app mascot, and what Demos takes from it

Research for Demos, 21 Dec 2026. Text only: every point below comes from reading Duolingo's own writing, press interviews with Duolingo staff, and Rive's write-up of Duolingo's character work. No Duolingo image was opened, saved, traced or fed to any tool. Duo is a reference for principles only: Demos keeps no owl or bird trait, no Duolingo green, none of Duo's eye, beak or feather shapes, his proportions or his poses.

**Marks.** [read] = the source says it. [second-hand] = Duolingo's retired guideline site (design.duolingo.com now redirects to the blog hub), whose text I could only read through search-engine summaries of the indexed pages, not the live page; treat it as likely but unverified. [inferred] = my reasoning, not in any source. [observed] = what I see in our own comparison sheet (`variants/compare.jpg`) or our rig code.

## Sources

| ID | Source | URL |
|---|---|---|
| S1 | Megan Barker, "Shape language: Duolingo's art style", Duolingo Blog, 2 Jul 2020 | https://blog.duolingo.com/shape-language-duolingos-art-style/ |
| S2 | Greg Hartman, "Building character", Duolingo Blog, 10 Nov 2020 | https://blog.duolingo.com/building-character/ |
| S3 | Greg Hartman, "Reshaping Duo", Duolingo Blog, 20 Nov 2013 | https://blog.duolingo.com/reshaping-duo/ |
| S4 | Samia Khalaf and Sam Zabell, "How to draw Duo in 10 easy steps", Duolingo Blog, 10 Jun 2022 | https://blog.duolingo.com/how-to-draw-duo-the-owl |
| S5 | Jasmine Vahidsafa and Kevin Lenzo, "Art meets technology: the next step in bringing our characters to life", Duolingo Blog, 10 Nov 2022 | https://blog.duolingo.com/world-character-visemes |
| S6 | Osman Mansur and Jackson Shuttleworth, "How we developed our addictive and delightful widget", Duolingo Blog, 29 Aug 2023 | https://blog.duolingo.com/widget-feature/ |
| S7 | Kurt Hartfelder, "You're on fire! Or, how we brought the streak milestone to life", Duolingo Blog, 21 Jan 2022 | https://blog.duolingo.com/streak-milestone-design-animation |
| S8 | Osman Mansur, Duolingo Blog post on how the streak builds habit, 31 Jan 2022 (title not captured) | https://blog.duolingo.com/how-duolingo-streak-builds-habit |
| S9 | Leah Lee, "Elevating craft: How we refreshed our core tabs", Duolingo Blog, 4 Feb 2026 | https://blog.duolingo.com/core-tabs-redesign/ |
| S10 | Apple Developer, "The evolution of the Duolingo owl" (Tyler Murphy, head of design; Greg Hartman, art director; Ryan Sims, VP design) | https://developer.apple.com/news/?id=e2e1faj4 |
| S11 | Apple Developer, "Behind the Design: Duolingo", 5 Jun 2023 | https://developer.apple.com/news/?id=jhkvppla |
| S12 | Advertising Week, "The surprising reason why the Duolingo owl is green" (Greg Hartman, Head of Art, interviewed; about Mar 2022) | https://advertisingweek.com/aw360/news/the-surprising-reason-why-the-duolingo-owl-is-green/2524/ |
| S13 | Creative Bloq, "Duolingo's redesigned mascot is a hoot", 11 Jan 2019 | https://creativebloq.com/news/duolingos-redesigned-mascot-is-a-hoot |
| S14 | Rive, "Duolingo's AI-powered video call brings Lily to life" (Jasmine Vahidsafa, Duolingo senior animator), 20 Mar 2025 | https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life |
| S15 | Johnson Banks, "Everyone can Duolingo" (2019 identity) | https://www.johnsonbanks.co.uk/templates/work/duolingo |
| S16 | Duolingo design guidelines, illustration pages (retired; [second-hand]) | https://design.duolingo.com/illustration , https://design.duolingo.com/illustration/characters , https://design.duolingo.com/illustration/duo , https://design.duolingo.com/identity/color , https://design.duolingo.com/writing/duo |
| S17 | Design Week, "Duolingo owl receives makeover as language app becomes more gamified", Jan 2019 (403 when fetched; search summary only, [second-hand]) | https://www.designweek.co.uk/issues/2-6-january-2019/duolingo-owl-receives-makeover-as-app-becomes-more-gamified |

## The short version

Duo works because (1) his silhouette was designed first, (2) he is so few shapes that you can say him in one phrase ("a chicken nugget with a face", "a cylinder with wings"), so there is no separate head to mismatch a body, (3) his big eyes carry the expression and his simple body carries the pose, (4) the same part list holds in every pose and turn, which made him cheap to animate and so able to appear in many more places, (5) he had a full range of moods tested before the design was locked, and (6) every appearance is a reaction to what the learner did.

What that means for Demos, in priority order (each expanded below):

1. **Head and body become one mass in one shape language.** No neck, no chin edge, no shade under the muzzle. A tall rounded block reads trim; a ball on a slab reads fat and mismatched. (Principle 3, the direct answer to "head and body dont match", "double chin", "looks fat".)
2. **Bigger, simpler eyes that do the emoting,** his own shape, not Duo's white ovals. (Principle 4.)
3. **Fewer, bigger, rounder shapes;** exaggerate the three red panda signals and drop the rest. (Principles 2, 7.)
4. **Shadows that add volume without adding features,** and a flat tinted pill as the ground shadow, never grey. (Principles 5, 6.)
5. **A mood sheet of a dozen expressions and poses before the design is locked.** (Principle 9.)
6. **One fixed rig across every pose,** with named joints. (Principle 8.)

---

## 1. Silhouette first

- [read] "The most important part of Duo's reshaping was, obviously, Duo's shape/silhouette." "if the overall shape is not appealing, then the details within that shape can't compliment it successfully." (S3)
- [read] Key objects are reduced to a few well-placed shapes and given room to be clearly silhouetted; art is framed with negative space because it sometimes appears on "a really small screen". (S1)
- [read] Hartman's aim for the redesign that followed the "creepy" one: "to give Duo a softer side and a more unique silhouette." (S12)

**Principle.** Judge the solid fill of the character before any face detail. If the black shape is not appealing and recognisable, no detail inside fixes it.

**Demos.** [inferred] His unique silhouette parts are the rounded ears breaking the head outline and the thick ringed tail clear of the body. Keep both in every pose. Check the solid silhouette at 48 px and 120 px each round (the style guide's proof sheet already does this; keep it as a gate).

Sources: https://blog.duolingo.com/reshaping-duo/ , https://blog.duolingo.com/shape-language-duolingos-art-style/ , https://advertisingweek.com/aw360/news/the-surprising-reason-why-the-duolingo-owl-is-green/2524/

## 2. Very few shapes, all rounded, from a tiny set of primitives

- [read] "Duo is constructed very simply, he's basically a chicken nugget with a face." "The few shapes that make up Duo's body make him easy to pose and his big eyes make his expressions clear." (Hartman, S12)
- [read] "We're using very simple geometry." "His wings are just half circles hiding behind the body." "He's more or less a cylinder with wings, and that made the animation and illustration time go down drastically." (Murphy, S10)
- [read] Duo is "very geometric and basically just a body with wings"; his four main components are his simple geometric construction, large eyes, unique body shape and detached feet. (S2)
- [read] Illustrations use the fewest details that make the point: too few confuses, too many hurts readability. (S1)
- [second-hand] All illustrations are built from three primitives: the rounded rectangle (the most used), the circle and the rounded triangle. Every shape has rounded edges; pointy shapes are off-brand. Use as few shapes as possible. (S16)
- [second-hand] The 2019 Duo was drawn with two semi-circles for wings and pill shapes for feet; he moved from "figurehead" to "mascot". (S17)

**Principle.** A mascot you can describe in one phrase and draw from memory. Few primitives, all rounded, each one carrying weight.

**Demos.** [inferred] His phrase: "a tall rounded block with a red panda face, a ringed tail and mitten paws." Count his top-level shapes and cut any that do not change the silhouette or the expression. The rounded rectangle should be his main primitive (body, limbs, paws, tail segments); ears are rounded triangles with round tips; eyes, nose and catchlight are circles or near-circles. [observed] The current rig is already rounded throughout; the gain is in fewer, larger shapes, not in rounder ones.

Sources: https://advertisingweek.com/aw360/news/the-surprising-reason-why-the-duolingo-owl-is-green/2524/ , https://developer.apple.com/news/?id=e2e1faj4 , https://blog.duolingo.com/building-character/ , https://blog.duolingo.com/shape-language-duolingos-art-style/ , https://design.duolingo.com/illustration , https://www.designweek.co.uk/issues/2-6-january-2019/duolingo-owl-receives-makeover-as-app-becomes-more-gamified

## 3. Head and body are one mass

- [read] Duo is "a body with wings" (S2), "a cylinder with wings" (S10), "a chicken nugget with a face" (S12). None of the three descriptions has a separate head: the face sits on the front of the one body mass.
- [read] When the design was simplified, "when you do a turnaround, or look at him from the side, he's very predictable as far as what his shape is." (S10)
- [second-hand] When Duo bends at the waist, a rounded rectangle is laid over the body rather than reshaping the body. For the human cast, the head and the body are usually one to two basic shapes each, and shapes are repeated so the character stays cohesive. (S16)

**Principle.** The strongest app mascots have no visible join between head and body, or a join drawn in exactly the same shape language, colour and corner rounding on both sides. One mass, one rule.

**Demos.** [inferred] This is the root of Timothy's three reads.
- [observed] In "Now" on the comparison sheet, a round plush head sits on a tall, vest-like torso: two shape languages stacked, which is "head and body dont match". The cream lower face is wider than the top of the torso and ends in an edge, which reads as jowls ("double chin"). A ball over a slab reads heavy ("looks fat").
- Build head and torso as one continuous coat mass, a tall rounded rectangle that is clearly taller than wide, with straight-ish sides (Murphy's "cylinder", not a ball or an egg). The face sits on its upper part. If the head must tilt independently, overlap the head over the torso so no neck and no chin edge ever shows, and give both the same corner radius and the same coat tones.
- The muzzle ends on the coat with no shade shape, crescent or outline under it. The jaw line is never drawn as its own shape.
- The torso's top width comes straight off the cheeks (variant A starts this) and narrows very slightly to the legs; it never bulges below the chest.
- Bending (a bow, a lean) is done by overlaying or rotating a part, not by redrawing the mass, so the mass reads the same in every pose.

Sources: https://blog.duolingo.com/building-character/ , https://developer.apple.com/news/?id=e2e1faj4 , https://advertisingweek.com/aw360/news/the-surprising-reason-why-the-duolingo-owl-is-green/2524/ , https://design.duolingo.com/illustration/duo , https://design.duolingo.com/illustration/characters

## 4. Eyes carry the expression

- [read] "really big endearing eyes" are one of Duo's four main components. (S2) "his big eyes make his expressions clear." (S12)
- [read] An earlier Duo's "eyes felt like they glared creepily into your soul"; that design "wasn't something you'd want to snuggle". (S12)
- [read] Construction (a children's drawing tutorial): large whites, pupils as smaller shapes inside them, spacing judged by an imaginary third eye between the two, the far eye "a tiny bit smaller" when he is turned at an angle, and "a tiny circle at the top left of each pupil (this gives Duo a twinkle in his eye!)". (S4)
- [second-hand] The cast uses five main eye styles; variations must stay geometric (the guide says ovals are not allowed, which conflicts with S4's children's tutorial). Eyes are the main vehicle for personality and state of mind: change pupil size, add a shiny tear, or lower the lids. Do not centre Duo's pupils vertically in the eye; centred pupils look creepy. Do not set the eyes too close to the top of the head. Small glasses are discouraged because they hide the eyes' emotion. (S16)
- [read] Restraint: Duolingo's animators found that when Lily "opened her eyes too wide, people were like, 'Why is she so happy? This feels weird,'" and tuned her expressions down. (S14)
- Not in any source: an eye-to-head or head-to-body ratio for Duo. I did not measure one from images.

**Principle.** The eyes are big enough to carry mood at the smallest size the mascot is used, the pupil sits off-centre toward where he looks, one catchlight sits on the light side, and the lids change the mood while the eye's shape stays the same. Intensity is tuned to the character.

**Demos.** [observed] The rig's eye is an ink ellipse 51 x 64 on a head about 368 wide (`EYE` in `final/rig.js`), about 14% of head width; on the sheet, the mouth does most of the emoting. [inferred]
- Make the eyes larger and give them a shape that lids can cut: a coat-coloured upper lid for focus, boredom or sleep, a lower lid pushed up by the cheek for a smile. Expression comes from lids and brows first, the mouth second.
- Keep his eye his own: ink eyes set in the white face mask, with a single catchlight at top left. No white sclera ovals with pupils inside (that is Duo's eye), no sparkles (the brief: Demos is grown-up). Pick Demos's own spacing rule (red panda eyes sit wide inside the mask); do not use Duo's "third eye" spacing as a measurement.
- When he looks somewhere, move the pupil mass and the catchlight together, off-centre; never leave a dead-centre stare.
- Keep room above the eyes (forehead and the cream brow spots) so they do not crowd the top of the head.
- Grown-up intensity: smaller swings than Duo. Wide-open eyes only for real surprise.

Sources: https://blog.duolingo.com/building-character/ , https://advertisingweek.com/aw360/news/the-surprising-reason-why-the-duolingo-owl-is-green/2524/ , https://blog.duolingo.com/how-to-draw-duo-the-owl , https://design.duolingo.com/illustration/characters , https://design.duolingo.com/illustration/duo , https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life

## 5. Colour: few colours, taken from the character, never grey

- [second-hand] Duolingo's core brand colours "are taken directly from our mascot, Duo." (S16, identity/color)
- [second-hand] White is not used as a base colour; use the light pastels instead. Never grey: it "appears lifeless and cold compared to the rest of our bright palette." A shadow must always be darker than the surface it sits on. (S16, illustration)
- [read] Through every redesign, "Duo's color and his species ... were not going to change." (S3)
- Not in any source: how many colours Duo uses, or his exact tones.

**Principle.** The mascot owns a small, fixed palette that the brand borrows; whites are warm; nothing in or under the character is neutral grey.

**Demos.** [inferred] The palette is locked and already follows this: cream instead of white, with pure white only for the catchlight. [observed] The ground shadow on the comparison sheet is a light neutral grey ellipse; make it a darker tint of whatever surface he stands on (on white UI, a warm cream-grey from the cream family, not a neutral grey). No new colours: three tones each of coat, cream and dark rust, plus ink, mouth and tongue, is the whole budget.

Sources: https://design.duolingo.com/identity/color , https://design.duolingo.com/illustration , https://blog.duolingo.com/reshaping-duo/

## 6. Depth in flat colour: shallow, and never invented anatomy

- [read] Duolingo moved away from a "fully executed 3D Duo", "this kind of creepier textured version" (2012), and in 2014 "made a design decision to illustrate everything." (Murphy, S10)
- [second-hand] Characters and icons are drawn in flat perspective; depth only along the same line of sight. Shadows sit below characters and objects as a pill shape, "never an oval, because ovals imply perspective." "Our use of shadows" is named as one of the illustration style's few guidelines. (S16)
- Not in any source: whether Duo's body carries internal shade or highlight shapes, how many, or where the light comes from. The only lighting fact in text is the catchlight at the top left of each pupil (S4). I did not look at images to fill this gap.

**Principle.** [read] Depth is kept shallow and flat-on; the ground shadow is a flat pill, not a perspective oval. [inferred] Shading that is used must read as volume on a simple shape, never as texture or as a new feature.

**Demos.** [inferred, from our own brief, not from Duo] Keep Timothy's "add shaddows": one shadow and one highlight shape per colour, hard-edged, light from the top left, each following the form it sits on. Make them few and big. Two hard rules from his reads:
- No shade crescent under the muzzle or the jaw (it draws a second chin).
- No shade that rounds the belly outward (it draws a gut). The torso's shadow runs down the far side as a straight-ish band, which slims the mass.
The ground shadow is a flat pill, tinted, narrower than his stance.

Sources: https://developer.apple.com/news/?id=e2e1faj4 , https://design.duolingo.com/illustration , https://blog.duolingo.com/how-to-draw-duo-the-owl

## 7. Exaggerate the key features, vary shape sizes for rhythm

- [read] Key details are exaggerated "almost to the point of caricature"; rhythm comes from "a strategic variety of shapes and sizes"; "with the right colors and composition", very few shapes communicate the object. (S1)
- [read] "Honestly, I don't think there is anything about the owl that resonates with audiences, it's kind of hard to tell that Duo is an owl." (Hartman, S12) Character matters more than species detail.

**Principle.** Push the two or three features that say who he is; leave out the anatomy that does not.

**Demos.** [inferred] Exaggerate the three red panda signals: the white face mask with tear marks, big rounded light-rimmed ears, and a thick ringed tail. Leave out the rest: neck, jowls, cheek tufts, fur texture, toes, claws. Size rhythm: one big mass (head and body), two mid shapes (tail, ears as a pair), small accents (eyes, nose, paws, tear marks). Avoid equal-sized parts, which read as a plush toy.

Sources: https://blog.duolingo.com/shape-language-duolingos-art-style/ , https://advertisingweek.com/aw360/news/the-surprising-reason-why-the-duolingo-owl-is-green/2524/

## 8. Built for animation: one rig, named joints, predictable from every side

- [read] "So this Duo is designed to be more easily animated." "when you do a turnaround ... he's very predictable as far as what his shape is." "that made the animation and illustration time go down drastically." "And now we can put him in more places throughout the app." (S10) "Duo's design has been simplified to make it easier to animate." (S13) [second-hand] Hartman said the imagery had to become more scalable, quicker to produce and easier to animate as the product grew. (S17)
- [second-hand] Duo bends at the waist, elbow and wrists; his feet can separate from his body in motion; he has no fingers. Hands stay abstract, mostly circles; show only the fingers a pose needs; do not shorten the forearm or detach the hand. Characters should be posed, not left static, which looks lifeless. (S16)
- [read] Duolingo built a state for each character's general poses, separate states for the mouths, a set of 20+ mouth shapes per character drawn to "remain faithful to our Duolingo aesthetic", and idle behaviour "like head nods, blinking, and eyebrows moving". (S5)
- [read] Lily's head and body are separate pieces with eight head and eight body animations that combine, plus subtle head bobs and idle movements so she "feels present and reactive rather than robotic"; inputs are named logically for developers. (S14)

**Principle.** One fixed part list and joint list, used in every pose and turn. A pose is a set of transforms on those parts, not a redraw. Small idle life (blink, nod, brow) keeps him from looking like a sticker.

**Demos.** [inferred] The rig is already named parts; hold it to these rules: the same parts exist in every pose; the body mass is never reshaped per pose; joints are fixed (head tilt about the top of the torso, arms at the shoulder and elbow, paws at the wrist, tail at its root); paws are mittens with no fingers; feet are pills that may lift. Design the mouths as one family (closed, small open, wide open, "oo", "ee", smile) in the house style. Idle loop: blink, a small head nod, a brow lift, a slow tail sway.

Sources: https://developer.apple.com/news/?id=e2e1faj4 , https://creativebloq.com/news/duolingos-redesigned-mascot-is-a-hoot , https://www.designweek.co.uk/issues/2-6-january-2019/duolingo-owl-receives-makeover-as-app-becomes-more-gamified , https://design.duolingo.com/illustration/duo , https://design.duolingo.com/illustration/characters , https://blog.duolingo.com/world-character-visemes , https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life

## 9. A full expression range, tested before the design is locked

- [read] Before 2018 there were "two versions of this owl all over the place: happy state and crying state." "He didn't have the full spectrum of emotions like you'd see in a videogame." "Duo was closer to the Twitter bird, where you only see him in one version, posture, and expression." (Murphy, S10)
- [read] "With this redesign I made sure to try out all kinds of expressions and poses to make sure we were landing on a design that we could stick with for another 10 years or more." "I began to think of Duo more as a character and less as a logo." (Hartman, S12)
- [read] "The ever-entertaining Duo is an owl of many moods." (S11) The widget shows him from "relaxed and happy" to "increasingly panicked" as the day runs out, and a later set added "25 new illustrations of Duo in various moods and locations". (S6)
- [read] Expression is the sum of parts: "like eyes, brows, a mouth, and only when you put them all together do you see the full expression." (S14)
- [read] Duo gained "more positions and animations" in 2019. (S13)

**Principle.** A mascot is a character, not a logo: test the design across a dozen moods and poses before locking it, because a design that only works smiling will break the first time the product needs it to think, wait or care.

**Demos.** [observed] Four states on the sheet: neutral, speaking, celebrating, listening. [inferred] Before choosing between A, B and C, draw each in a mood sheet: listening closely, thinking, impressed, proud of you, unconvinced but kind, concerned (never guilt), laughing, sleepy, surprised, and a small nod. Use lids and brows first. Pick the variant whose mass and face hold up across all of them, not the one that looks best in one pose.

Sources: https://developer.apple.com/news/?id=e2e1faj4 , https://advertisingweek.com/aw360/news/the-surprising-reason-why-the-duolingo-owl-is-green/2524/ , https://developer.apple.com/news/?id=jhkvppla , https://blog.duolingo.com/widget-feature/ , https://rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life , https://creativebloq.com/news/duolingos-redesigned-mascot-is-a-hoot

## 10. Personality, and the art carrying it

- [read] "Duo is a coach. He wants you to succeed and achieve your language goals, that's what he lives for." "His mood is almost entirely tied to your learning habits." "Duo often talks directly to our users, making that relationship more interesting." Artists "thread the needle between the meme and the mission". (Hartman, S12)
- [read] The cast is "relatable in their struggles and affections, but endearingly askew in the Duolingo way". (S2)
- [second-hand] Duo's written voice: his fans' biggest cheerleader; helpful, motivating, supportive, positive, slightly awkward; never negative; also persistent and not shy about a guilt trip. (S16, writing/duo)
- [read] Tyler Murphy on why: "Games have this unique ability where you get really attached to their character." (S13)

**Principle.** One clear role (coach), a mood driven by the user's real behaviour, and a slight quirk that makes him a someone. The art shows the role through posture and eyes, not props.

**Demos.** [inferred] Take: the coach role, reactions tied to what the user actually did, direct address, a slight dry quirk. Do not take: the guilt trip, crying at the user, menace or "unhinged" humour. They conflict with Ethos's rule never to manufacture insecurity, and Demos is grown-up. Art: upright, open posture; attentive eyes; a small head tilt when listening; celebration that is proud rather than hysterical.

Sources: https://advertisingweek.com/aw360/news/the-surprising-reason-why-the-duolingo-owl-is-green/2524/ , https://blog.duolingo.com/building-character/ , https://design.duolingo.com/writing/duo , https://creativebloq.com/news/duolingos-redesigned-mascot-is-a-hoot

## 11. Used at moments, not as decoration

- [read] Duo builds attachment "thanks to his reactions to user activity". (S13)
- [read] Each character has a unique animation when a learner answers correctly, and "mid-lesson animations" reward several correct answers in a row. (S2) "Their subtle animations when people get something right are a reward in themselves." (S11)
- [read] An animation plays after a learner extends their streak; it raised the chance a brand-new learner was still using Duolingo 7 days later by 1.7%. Select milestone days get "a particularly awesome animation". (S8) Milestones (a week, a month, 100 days, a year) were treated "like 'power ups' in a video game", with Duo himself physically changing; "Timing is everything in animation." (S7)
- [read] The widget gives Duo a home whose mood follows the learner's state. (S6) The app icon is a cropped face. (S13)
- [read] "using artwork in every tab header is consistent, but it can also feel forced." (S9)
- [read] Simplifying him is what let Duolingo "put him in more places throughout the app". (S10)

**Principle.** Every appearance is a reaction to something the user did or a state they are in. The big transformation is rare and earned. The face alone must carry the brand at icon size.

**Demos.** [inferred] This matches CLAUDE.md ("Demos appears at moments, never as furniture"). Map him to: the result glance (his reaction follows the number), a streak milestone (the one rare big moment), the first recording, the comeback after a gap (warm, not guilty). The face crop (ears, mask, tear marks, eyes) must read at 48 px and app-icon size; the comparison sheet's 96 px heads already read, so test smaller.

Sources: https://creativebloq.com/news/duolingos-redesigned-mascot-is-a-hoot , https://blog.duolingo.com/building-character/ , https://developer.apple.com/news/?id=jhkvppla , https://blog.duolingo.com/how-duolingo-streak-builds-habit , https://blog.duolingo.com/streak-milestone-design-animation , https://blog.duolingo.com/widget-feature/ , https://blog.duolingo.com/core-tabs-redesign/ , https://developer.apple.com/news/?id=e2e1faj4

## 12. Process: see him finished, at size, often

- [read] "Iterations were made for months, some drastic, some minor. Each day, the progress was shown to the rest of the team." "Sometimes we would need to see him in his completed form to really know if he was the right direction to go." (S3)
- [read] The human cast took about 18 months and "countless designs". (S2) Milestone animation went through "multiple passes of rough animation". (S7)
- [read] "We envision what good could look like and refuse to settle." (S9)
- [read] Johnson Banks drew the 2019 logotype from "Duo's feathery form": the mascot's shapes drove the brand's other shapes. (S15)

**Principle.** Judge the mascot finished, coloured and at the sizes he is used, every round. Once he is right, his shapes can drive the rest of the brand.

**Demos.** [inferred] Every round: full figure in colour, at 48, 120 and 280 px, on light, dark and the room scene, before and after side by side. Later: his ear and tail shapes are candidates for icon and badge shapes elsewhere in Ethos.

Sources: https://blog.duolingo.com/reshaping-duo/ , https://blog.duolingo.com/building-character/ , https://blog.duolingo.com/streak-milestone-design-animation , https://blog.duolingo.com/core-tabs-redesign/ , https://www.johnsonbanks.co.uk/templates/work/duolingo

---

## What the sources do not say (do not claim these)

- No eye-to-head ratio and no head-to-body ratio for Duo is published in any source I read.
- No count of Duo's shapes or colours.
- No text on Duo's internal shadow or highlight shapes, or his light direction, beyond the catchlight at the top left of each pupil (S4).
- The design.duolingo.com rules (S16) are second-hand: the site now redirects, and I read its text only through search summaries.

## What Demos must not take from Duo

Owl or bird traits; Duolingo green; white eye ovals with pupils inside, the eye mask, the brow feathers, the beak, the belly feathers; the "third eye" eye spacing as a measurement; his near-all-head proportions; his poses (the mid-jump with one angled foot, wing gestures); the guilt trip, crying and menace. Everything above is a principle; every shape Demos gets is drawn from the red panda and our own palette.

## Checklist for the next Demos round

1. Head and torso read as one coat mass: no neck, no chin edge, no shade under the muzzle; the mass is taller than wide with straight-ish sides.
2. Eyes larger than now (14% of head width), with lids that change mood; pupil and catchlight move off-centre to look; one catchlight at top left; no sclera ovals, no sparkles.
3. Shape count cut: each shape changes the silhouette or the expression, or it goes.
4. Red panda signals exaggerated (mask with tear marks, big rimmed ears, thick ringed tail); no neck, jowls, tufts, toes or texture.
5. One shadow and one highlight per colour, hard-edged, top-left light, never forming a chin or a gut; ground shadow a flat tinted pill, not a grey ellipse.
6. Same part list and joints in every pose; paws as mittens; idle blink, nod, brow lift, tail sway.
7. Mood sheet of about ten expressions drawn for each variant before one is picked.
8. Silhouette and face crop checked at 48, 120 and 280 px on light, dark and the room scene.
