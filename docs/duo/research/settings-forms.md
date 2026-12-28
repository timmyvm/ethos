# settings-forms: how Duolingo keeps the boring screens in the same product

Area: settings index and sub-pages, profile and password editing, reminders, sign in, sign up, forgot password, phone and code entry, pickers, search, feedback, delete account, confirmations, loading, errors.

Measured on 210 full-resolution screens (list: `(session scratch, not kept) mobbin/settings-forms/manifest.tsv`, name, short code, screen id, flow id). All sizes in pt on a 393 x 852 screen. The 1179 px files are exactly 3 px = 1 pt. My size method reads the iOS clock (SF Pro 17) within 0.04 pt, so sizes below are good to about a third of a point.

Names in `code style` are local files in `(session scratch, not kept) mobbin/settings-forms/NAME.webp` unless they start with `f2-` or `f5-`. Links for every cited screen are in section 19. Screen text is quoted only to identify a screen. Do not reuse it.

Three builds appear, dated by what is on screen:

| Build | Evidence | Files | Verdict |
|---|---|---|---|
| 2025 (newest) | profile "joined 2025", plan date Dec 2025 | `*-new-*`, `reminders-new`, `notifications-index-new`, `courses-new`, f2-profile | Follow this one |
| Dec 2024 | "joined December 2024" | `*-mid-*` | Use for states the newest build lacks |
| Jul 2024 | "joined July 2024" | `*-old-*`, f5-profile-2 | Use for keyboard-up states |

What changed in 2025: the settings lists lost their boxes. Rows now sit straight on the page, section labels became small grey capitals, the close button moved left and went dark, "Done" at top right went away. Keys, fields, switches and sheets did not change. That is the direction to match: flat page, physical controls.

---

## 1. The answer in ten rules

1. **A lip means you can press it. No lip means you cannot.** This holds on buttons, icon keys, switch knobs, option tiles, picker rows, even the "added" state. Containers get a 2 pt outline and no lip. Pressable things without a lip: list rows, text buttons, checkboxes, bar icons and the red minus disc. One slip the other way: the 2025 toast has a lip and is only a message. Ours should be flat.
2. **Disabled is the pressed position.** A disabled button is the same face, 4 pt lower, lip gone, grey. When the form becomes valid the button pops up out of the page. Same bottom edge, so nothing else moves. Confirmed on 7 enabled/disabled pairs.
3. **One line weight.** Bar line, outlines, group dividers and list dividers are 2 pt #E5E5E5. No card shadows. The only exception is people lists with a small key in each row (search results, invites), where the inner dividers are 1 pt and the outline stays 2.
4. **Six neutrals and one utility colour.** Settings uses blue only. The brand green never appears on a settings page. Blue means "this responds": key faces, text buttons, editable values, switch on, caret.
5. **Type is one size too big for a settings page.** Row labels are 19 bold, not iOS's 17 regular. Buttons and labels in 15 bold capitals. That alone makes a list feel like the lesson screens.
6. **Nothing decorative in rows.** No icon tiles, no counts. Label left, control right. A picture appears only when it is the content: a flag, a brand mark, a face.
7. **Every commit action is the same key** at the same height, width and distance from the bottom, whether it says sign in, save, submit or delete.
8. **The mascot appears at moments, never on lists.** Waves when you come back, reads while signing in, cries at a deletion, holds up a phone on success, searches with a lens in an empty search. Never on the index, a form step or a toggle page.
9. **Loading happens in place.** The same three dots replace the label, the field or the switch that is saving. No page spinner over a form.
10. **System pieces are where it breaks.** Native alert, action sheet, context menu and wheel picker all look like another app (section 16). We can do better than Duolingo here, and this is exactly what we were asked for: every popup and error clearly belongs to the same app.

---

## 2. Tokens

### Colour

| Role | Hex | Used for |
|---|---|---|
| Paper | #FFFFFF | page, sheet, outlined key face, switch knob |
| Field | #F7F7F7 | input fill, code boxes, disabled tray |
| Line | #E5E5E5 | every border, divider, outlined lip, switch track off, disabled face |
| Mute | #AFAFAF | section labels, placeholder, chevrons, disabled label, grabber, quiet "skip" |
| Soft | #777777 | secondary text, helper text, legal, sheet body |
| Ink | #4B4B4B | titles, row labels, typed text, nav icons (2025) |
| Utility | #1CB0F6, lip #1899D6 | key, switch on, caret, text buttons, editable values |
| Go | #58CC02, lip #58A700 | sign-up "next", onboarding, friend added |
| Stop | #FF4B4B, lip #EA2B2B (2024) or about #C93A36 (2025) | destructive key, destructive label, remove icon, error |
| Error border | #FFB2B2 | field outline in error |
| Selected | fill #DDF4FF, line and lip #84D8FF, text #1899D6 | chosen row, tile, icon key on |
| Pale callout | #F2FAFF, disc #DDF4FF | inline tip in search results |
| Clear icon | #C5C5C5 | round x inside a field |
| Dim | rgba(0,0,0,0.4) | behind sheets (white becomes #999999 exactly) |

Contrast, so we do not copy the weak spots: ink on white 8.7:1, soft 4.5:1, mute on white 2.2:1, mute on disabled grey 1.7:1, blue text on white 2.4:1, white on blue 2.4:1, white on green 2.1:1, white on red 3.3:1. Keep the hierarchy, darken our mute and utility text until they pass 4.5:1 (3:1 for the 19 bold sizes).

### Line, radius, gutter

| Thing | Value |
|---|---|
| Line weight | 2, or 1 between rows of a people list with in-row keys |
| Side gutter | 16 left and right, content 361 wide |
| Radius: keys, fields, picker rows | 12 |
| Radius: containers and sheets (top corners) | 16 |
| Radius: small keys, switch knob, icon keys | 8 |
| Radius: error bubble, dark toast | 10 |
| Bottom edge of the last key | 50 from screen bottom (34 safe area + 16) |

Fields and bordered containers are drawn 1 pt wider than the keys on each side (15 to 378 instead of 16 to 377), a side effect of a centred stroke. Do not copy it. Align everything to the 16 gutter.

### Type (rounded bold face; match the cap height, not the number, in our own font)

| Style | Size / line | Cap height | Where |
|---|---|---|---|
| Question, sheet title, picker group | 23 bold / 28 | 16.6 | "What is your name?", sheet heading |
| Row label, nav title, field label, option label | 19 bold / 24 | 13.9 | settings rows, labels above fields |
| Input text, placeholder, sheet body | 19 regular / 24 in fields, 28 in sheets | 13.9 | typed text, confirm copy |
| Key label, text button, section label | 15 bold capitals, about 0.8 tracking | 11.1 | all buttons, "ACCOUNT" |
| Helper, sub-line, legal, error line | 15 regular / 22 to 24 | 11.0 | under a row or field |
| Table caption | 13 bold capitals | 9.7 | "suggested usernames" header |
| Full-page loading line | 19 bold capitals, wide tracking, mute | 13.9 | signing in |

---

## 3. The key

Reference: `password-change-new-empty` and `-filled`, `login-new-03` and `-04`, `reset-pw-new-04` and `-05`, `phone-new-02` and `-03`, `feedback-sheet-new-02` and `-03`, `f2-profile/02` and `/03`.

| Variant | Face | Lip | Total | Border | Radius | Label |
|---|---|---|---|---|---|---|
| Filled, full width | 361 x 44 | 4 | 48 | none | 12 | 15 bold caps, white |
| Outlined, full width (sign out, restore, social, delete) | 357 x 42 inside the outline | 5 visible (2 border + 3 lip) | 49 | 2 #E5E5E5 | 12 | utility blue, or red for delete, or ink for social |
| Mini (add, invite, follow in a row) | about 49 to 67 x 28 | 4 | 32 | none | 8 | 15 bold caps, 9 side padding |
| Icon mini (add friend) | 41 x 28 | 4 | 32 | none | 8 | white icon |
| Round (share options) | 60 across | 4 | 62 tall | 2 | full | 24 icon, mute or utility |
| Quiet (forgot password, cancel, restore default) | text only | none | about 52 tap height | none | none | 15 bold caps, utility, go, red or mute |

How the lip is drawn: one rounded rectangle in the lip colour, and the same rounded rectangle in the face colour shifted up 4 pt. The lip therefore wraps the two bottom corners as a thin crescent. Enlarged crops: `sheets/z-save-corner.png`, `sheets/z-signout-corner.png`.

| State | Look | Move |
|---|---|---|
| Rest | face up, lip showing | bottom edge at y 802 |
| Pressed | face drops 4 (3 outlined, 2 picker row), lip covered | bottom edge does not move |
| Disabled | #E5E5E5 face, #AFAFAF label, no lip | sits where pressed sits: 758 to 802 against 754 to 798 for the enabled face |
| Loading | face, lip and size unchanged, label replaced by three white dots | see section 14 |
| Counting | disabled look, label carries the seconds | "resend in 1s" `friends-07-resend`, becomes the blue key at zero `friends-08` |
| Count in label | label follows the selection | "add 4 friends" to "add 2 friends" `f2-profile/12`, `/13` |

Mini keys in a row: when disabled they stay centred in the row instead of dropping (`family-invite-members`). After success the key becomes plain green text ("added"), or an outlined white key with a green tick if it can be undone (`search-old-07`).

Colour choice: green moves you forward in sign-up and learning. Blue is every utility action (sign in, save, submit, okay, done). Red filled appears only on the last step of a deletion.

---

## 4. Top bar

| Type | Geometry | Behaviour |
|---|---|---|
| Titled bar (settings and sub-pages) | 48 tall under the status bar (59 to 107), then a full-bleed 2 pt line (107 to 109). Title 19 bold centred at y 84. Icon centred at x 28, y 84 | content scrolls under the line |
| X | 19 x 19, 2 pt round-cap stroke | closes a modal: settings root, password, delete account, add course |
| Back arrow | 22 x 20, 2 pt stroke | pops a pushed page: reminders, profile, courses |
| Bare bar (phone, code, forgot) | icon only, no title, no line | title is the 23 bold question in the page |
| Sign in | grey 19 bold title at y 91, no line | the only title drawn in mute |
| Step header (sign-up) | arrow or x, then progress bar x 64 to 377, 16 tall | first step has x, later steps have the arrow |

Icon colour: ink #4B4B4B in 2025 settings pages, mute #AFAFAF inside flows. The newest onboarding puts the arrow in a white 44 pt disc with a soft shadow (`f2-profile/06`). That is iOS 26 chrome and the only soft shadow in the area. Skip it.

---

## 5. Settings index

Reference: `set-index-new-03-top`, `set-index-new-04-bottom`, free account variant `set-index-new-02-profile-scrolled`. Older boxed version: `set-index-mid-02-top`, `-03-bottom`. Entry: a gear at the top right of the profile page, 24 pt, ink (`set-index-new-01-profile-gear`).

### Layout from the top (y values, 2025)

| Element | Position | Detail |
|---|---|---|
| Bar line | 107 to 109 | full width |
| Section label row | 125 to 181 (56 tall) | capitals centred at 153, mute. The label takes a full row height, which gives the page its air |
| Row 1 to 7 | 181, 237, 293, ... (56 pitch) | label at x 16, chevron 9.7 x 17.3 with right edge at 373.7 |
| Group divider | 589 to 591 | x 16 to 377, 16 after the last row, 24 before the next label row |
| Two-line row | 84 tall | 19 bold label, 15 regular sub-line in soft, chevron centred on the row |
| Outlined key inside a group | 1 to 3 below the row, 49 tall | "restore subscription" |
| Sign out | outlined key, 19 below the last row | utility blue label, not red |
| Legal links | three text buttons, 42 pitch, left aligned, first one centred 25 below the key | 15 bold capitals in blue |

No dividers between rows inside a group. No boxes. No icons. No version number. Groups in order: account (7 rows), subscription (1 or 2 rows and a key), support (2 rows, then sign out). Everything else is one level down.

Rows have no visible pressed state in any still. Ours should have one: tint the row #F7F7F7 across the gutter while held.

Older build, for comparison: each group in a box 361 wide, 2 pt outline, radius 16, no lip, rows 62 plus 2 pt dividers, section title 19 bold sentence case in #777777, 10 pt chevrons with a heavier stroke.

**What happens next.** Chevron rows push. The gear opens settings as a modal, so x closes it from any scroll position. Sign out has no confirmation: it goes straight to the account chooser, because the account stays saved on the device and coming back is one tap (`sign-back-in-new-1acc`).

---

## 6. Settings sub-pages

### Notifications index (`notifications-index-new`)
Two-line rows, no dividers. Label 19 bold, description 15 regular soft with 24 line height, chevron centred on the row. Pitch is 68 with a one-line description, 92 with two lines. In 2024 a third line in 15 bold blue counted what is off ("1 notification turned off", `notif-old-02`). That line is worth keeping: it shows a deviation without opening the page.

### Reminders (`reminders-new`, `notif-off-new-03-smart-on-disabled`, `notif-off-new-04`)
| Row | Height | Right side |
|---|---|---|
| Practice reminder | 64 | two icon keys, 8 apart |
| Smart scheduling | 56 | switch |
| Reminder time | 56 | value in 19 regular blue |
| gap | 16 | separates groups without a line |
| Streak and progress rows | 64 each | one icon key |

- Each notification has a key per channel (phone, mail) instead of one switch. Tap toggles it in place.
- **Dependent row:** with smart scheduling on, "reminder time" turns mute (label and value) and stops responding.
- **Restore default** is a quiet text button centred 26 below the last row. It is only there when something differs from the default. Two captures with everything on do not have it, the capture with one key off does.
- **Saving:** the switch is swapped for three blue dots in the same spot until the server answers (`notif-old-04`).

### Preferences (`prefs-mid-02`, `prefs-mid-03`)
Boxed group from the 2024 build: rows 54 plus 2, bold label, switch. Below it a choice between two tiles, 159 x 111, radius 12, 2 outline and 4 at the bottom, 14 apart, each showing a live example of the setting rather than describing it. Chosen: fill #DDF4FF, line and lip #84D8FF, blue text. When the parent switch goes off the tiles lose their lip and go grey but stay visible (`lesson-settings-03`). The same block appears in a sheet during a lesson with a blue done key and a red "end session" text button (`lesson-settings-02`, `-04-sheet`), so a setting can be changed where it matters.

### Social accounts (`social-accounts-mid`)
Rows with a 26 brand icon, 19 regular label, switch. Connecting is a switch, not a button.

### Courses (`courses-new`, older `remove-course-02`)
Rows 64 pitch, 48 x 37 flag, label 17 to its right, a 24 red minus disc at the right edge of every row. No edit mode. Tapping the disc opens the confirm sheet (section 13). After confirming, the row fades to about half strength, then the list closes up (`remove-course-04`, `-05`).

### Manage subscription (`manage-subscription-old`, `cancel-new-01-manage`)
Plan in a plain container (no lip), then an outlined key to change it. 2025 adds one container per upgrade with a tick list and its own outlined key.

### Family members (`family-plan-members-new`, `family-invite-members`)
Bordered container, rows 82 plus 2, 42 avatar, name 19 bold, role 15 regular mute, chevron. "Invite members" is a row in the same list with a dashed 40 circle and a plus, and says how many places are left. Screen action ("edit") is blue capitals level with the section title.

---

## 7. Small controls

### Switch (`reminders-new` off, `notif-off-new-03-smart-on-disabled` on, crop `sheets/z-toggles.png`)
| Part | Value |
|---|---|
| Whole control | 56 x 32 |
| Track | 56 x 24, radius 12, vertically centred |
| Knob | 30 x 32, radius 8, 2 outline, 4 at the bottom, white face 26 x 26 |
| Off | track, knob outline and lip #E5E5E5 |
| On | track, knob outline and lip #1CB0F6, knob slides 26 right |

The knob is taller than the track and has the same lip as a button. That is why the switch looks like it belongs.

### Icon key (`reminders-new`)
30 x 32, radius 8, 2 outline, 4 at the bottom, icon about 14 to 18. Off: white, #E5E5E5 outline and icon. On: #DDF4FF fill, #84D8FF outline and lip, #1CB0F6 icon. The lip stays in both states, so it never looks disabled.

### Checkbox (`f2-profile/12`, `/13`)
30 x 30, radius 8, no lip. On: solid #1CB0F6 with a white tick. Off: white with a 2 pt line. Row pitch 85, 42 avatar.

### Picker row (`addcourse-new-04`, `addcourse-new-03`)
A pressable card: 361 x 56 total (2 outline, 50 face, 4 bottom), radius 12, 12 gap so 68 pitch. 40 x 30 flag at x 34, label at x 91, 19 bold. Chosen: selected fill, line, lip and text colour. Used when choosing is the task and the choice needs a continue key.

### Joined option list (`feedback-sheet-new-02`, `-03`)
One container, radius 16, rows 60 plus 2 dividers, label at x 32, no chevrons. Chosen row: fill #DDF4FF edge to edge, 1 to 2 pt #84D8FF line on all four sides drawn over the container outline, text #1899D6. Used for reasons and reports. On the dark cancel page the chosen row is flat #E5E5E5 instead (`cancel-new-04-selected`), one of their inconsistencies.

### Tabs in a container (`friends-list-01-empty`, `-02`, `-03`)
44 tall, 15 bold capitals, two equal halves, 2 line below, active half gets a 4 pt blue bar and blue text.

### Accordion (`faq-accordion-open`)
Question 19 bold, 28 line height, 14 x 8 chevron at the right. Open: chevron turns up, answer 15 regular soft at 28 line height, light #F7F7F7 dividers between questions.

---

## 8. Fields

| Kind | Outer height | Where |
|---|---|---|
| Step field | 57 | sign-up, phone, code, username |
| Settings field | 50 | profile, password change, forgot password, search |
| Joined pair | 97 (sign in) or 112 (sign-up name) | sign in, first and last name, reset password. One outline, one 2 pt divider |
| Text area | 132 | note, radius 14, 18 padding, 15 regular placeholder |
| Composer | 49 with a 2 pt line 16 above it | comment, send icon 20 at right, #D3D3D3 when empty, blue when there is text (`comment-02`, `comment-03`) |
| Six code boxes | 49 x 58 each, 14 apart | class code |

Shared: fill #F7F7F7, 2 pt #E5E5E5, radius 12, text starts 21 from the gutter (x 37), 19 regular.

| State | What changes | Reference |
|---|---|---|
| Empty | placeholder #AFAFAF at full input size | `f2-profile/02`, `login-new-03` |
| Focused | caret only: 2 x 25, blue. Outline does not change | `f5-profile-2/02`, `phone-mid-02` |
| Typing | round clear button, 20, #C5C5C5, right | `f5-profile-2/03`, `/08` |
| Filled, valid, blurred | clear button becomes a 14 solid blue tick | `f2-profile/03`, `f5-profile-2/06`, `/11` |
| Password | crossed eye 26 x 20 in blue, 22 from the right edge, half strength until something is typed | `login-new-03`, `-04`, `password-change-new-empty` |
| Error, newest style | outline #FFB2B2, 26 ring with an exclamation mark in #FF4B4B, red bubble above | `complete-new-03-username-error` |
| Error, older style | outline unchanged, 14 solid #FF002E mark, red 15 regular line below | `f2-profile/07`, `phone-mid-05` |
| Saving one field | field box disappears, three blue dots centred in its place, label stays | `editprofile-new-field-saving` |
| Not editable | not seen as a separate style | gap |

Focus with no outline change is a weak spot, more so on the web. Ours should turn the outline to the utility colour at the same 2 pt so nothing shifts.

### Error bubble (`complete-new-03-username-error`, `complete-old-04-suggested`)
- Fill #FF4B4B, text 15 bold white, padding 16 sides and 15 top and bottom, radius 10, 51 tall.
- Right edge lines up with the field. Floats over the copy above it, pushes nothing.
- Tail 16 wide, 7 high, centred on the field's own alert icon (x 344). Tip stops 4 above the field.
- It is the mascot's speech bubble in red. That is why it reads as the same app.
- Below the field, 8 gap, a container with a 44 caption row and three 62 rows of working alternatives. One tap fills the field, clears the error, enables the key (`complete-old-05`). A name that gets taken meanwhile goes grey in place.

---

## 9. When validation speaks

Seen across `f5-profile-2/07` to `/11`, `phone-mid-04` and `-05`, `complete-old-03` to `-05`:

1. Empty field: key disabled, keyboard's own "next" key disabled too.
2. First character: key pops up and turns green or blue. No format check yet, no red while typing.
3. Bad value submitted: red message appears, key stays enabled, keyboard stays up. (The stills show the same text without and then with the message. I read the trigger as the tap on the key. A pause in typing would look the same.)
4. Next keystroke: the message goes away.
5. If the typo is guessable (mail domain), a bold label and the corrected address appear as a text button. One tap fixes it.
6. Valid and blurred: blue tick.
7. Server refusal (name taken): bubble, alternatives, key disabled until the value changes.

The rule underneath: never scold while someone is typing, and always offer the way out next to the problem.

---

## 10. Sign up, sign in, come back

### Sign up: one question per screen (f2-profile, f5-profile-2)
| Step | Progress | Content | Key |
|---|---|---|---|
| Reason | none | mascot about 118 x 111 with a speech bubble above, no form | blue key, quiet "later" under it |
| Age | 1 of 5 | number pad opens at once | next, legal text under it |
| Name | 2 of 5 | joined pair, key 22 under the field, three social keys at the bottom | next |
| Email | 3 of 5 | title uses the name just given | next at the bottom |
| Password | 4 of 5 | crossed eye | label names the result, legal text again |
| Done | none | mascot, bubble, blue key | continue |

- Title 23 bold at x 16, first line cap top at y 142, field 31 below its baseline.
- Key bottom edge at 802 when alone, 741 when two lines of legal text sit below it.
- **Keyboard up:** key moves with it. 34 between key and keyboard on text steps. On the age step the legal text stays between key and keyboard.
- "Later" is always there on the reason screen. Asking for the account comes after the first lesson, not before.

### Already have an account? (`login-new-02-empty`)
Two centred blocks split by one 2 pt line: title and green key, title and outlined key. Catches people who tapped the wrong button on the welcome screen.

### Sign in (`login-new-03`, `login-new-04`)
| y | Element |
|---|---|
| 91 | grey title, grey back arrow |
| 122 to 219 | joined pair: email or username, password with eye |
| 234 to 282 | blue key (disabled face 238 to 282) |
| 322 | quiet "forgot password" |
| 549, 613, 676 | three outlined social keys, 64 pitch, icon 22 to 26, 12 to 14 gap, label ink, icon and label centred as a group |
| 753 to 789 | legal, 15 regular soft, bold links, centred, 22 line height |

The form is at the top, alternatives sit at the thumb. No "or" divider.

### Signing in (`login-new-saved-02-signing-in`)
Whole page: mascot about 96 wide at y 295, one line of wide capitals in mute 46 under it. No bar, no spinner.

### Come back (`sign-back-in-new-1acc`, `sign-back-in-mid-2acc`, `manage-accounts-new-02`)
- Mascot waving, 94 x 111 at y 107. Title 23. With more than one account a 19 regular line explains the list.
- Container radius 16, rows 78 plus 2: 40 avatar, name 19 bold, address 15 regular mute, chevron. Last row: ring with a plus, 15 bold mute.
- "Manage accounts" is a mute text button. It turns the list into edit mode: chevrons go, a 24 red minus slides in at the left, the text button becomes "done editing".
- Tapping an account signs straight in.

---

## 11. Profile and password

### Edit profile (`profile-new-02`, `profile-new-03-delete`)
- Avatar 95 across with a 2 pt blue ring, 24 under the bar line, "change avatar" as blue text button under it.
- Six labelled fields, 95 pitch: label 19 bold, 12 from its baseline to a 50 tall field, 46 to the next field.
- **No save button.** Each field saves on its own and shows its own dots. Nothing to lose by leaving.
- Password is a field that opens a page. Phone shows only the last four digits.
- "Delete account" is an outlined key with a red label, 46 under the last field, at the very end of the scroll.

### Change password (`password-change-new-empty`, `-filled`)
Modal with x. Three labelled fields, 103 pitch, eye in each. This one has a save key at the bottom because three fields only make sense together. Disabled until all are filled.

### Forgot password (`reset-pw-new-02` to `-06-success-sheet`, `forgot-pw-mid-02`)
1. One field, prefilled with what you typed on the sign-in page. Helper line under it.
2. Sheet over the sign-in page: title, body with the address in bold, one blue key.
3. Mail link opens the reset page: joined pair, key at the bottom.
4. You land signed in on the home page with a success sheet: mascot 90 x 151, title, one line, blue key. No second sign-in.

---

## 12. Phone, code, long lists, time, search

### Phone (`phone-new-02`, `phone-new-03`, `phone-mid-03`, `phone-mid-05`)
Step field with a 77 wide prefix cell: code in soft, chevron, 2 pt divider, then the number. Helper 32 under the field. The prefix opens a full page list: container, rows 53 plus 2, country 19 bold, code 15 regular soft at right.

### Six-digit code (`phone-new-04-code-empty`, `phone-new-05`, `friends-07-resend`)
One ordinary field with a placeholder, not six boxes. Body copy shows the number it went to. "Didn't receive it" is a quiet button above the key. It opens a small sheet with a resend key that counts down in its own label, then turns blue.

### Class code (`schools-join-code`)
Six boxes 49 x 58, 14 apart, radius 12, field fill. Submit key directly under them, not at the bottom of the page.

### Course picker (`addcourse-new-03`, `-04`, `course-switcher-new2`)
Modal with x. Picker rows in groups with a 23 bold heading and a chevron that folds the group. Sticky footer: 2 pt line, 16, key, 50. The key is disabled until something is chosen. The quick switcher on the home page drops down from the bar instead (`course-switcher-open-new`).

### Time (`notif-old-06`, `reminders-mid-05`)
Tapping the blue value opens a panel at the bottom: 247 tall, square corners, "done" in ink capitals at the right, system wheel in half-hour steps, selected band 34 tall #F5F5F5. Page dims by 20 percent only, and the bar stays white. The row updates on done.

### Search (`search-new-02-empty`, `search-new-03-results`, `search-old-04` to `-07`)
Field 50 under the bar, 20 lens at x 31, text at x 60, round clear at right. Empty: mascot 160 x 139 in the middle, no text. Results: 76 pitch, 42 avatar, name and handle, blue icon mini. Tapped: the mini turns white with a green tick. After six results one pale blue tip row offers another way (73 tall, radius 10, no outline). While loading: three grey dots about 19 across.

---

## 13. Sheets and confirmations

### Sheet (`reset-pw-new-03`, `remove-course-03-confirm`, `delete-acc-new-05`)
| Part | Value |
|---|---|
| Dim | rgba(0,0,0,0.4) over everything including the bar |
| Shape | full width, bottom anchored, top radius 16 |
| Grabber | 36 x 5, #AFAFAF, 6 from the top |
| Title | 23 bold centred, cap top 57 from the sheet top |
| Body | 19 regular soft, 28 line height, centred, cap top 47 under the title's cap top |
| Art, if any | between body and key, about 100 wide |
| Key | 53 under the cap top of the last body line |
| Second action | quiet text button, centre 30 under the key's bottom edge |
| Bottom | 50 with one key, 50 under the quiet button's tap area |

Titled sheet with a list (`feedback-sheet-new-02`): title 19 bold, 2 pt line under it, the list, 2 pt line, footer keys.

### The deletion ladder
Course: red minus, then sheet with the mascot in tears, filled red key, blue text cancel.

Account (`delete-acc-new-01` to `-06`):
1. Outlined key with a red label at the end of the profile page.
2. Page of plain consequences, 19 regular ink, 23.5 line height, one link. No art.
3. The action is a grey text button counting 5, 4, 3, 2, 1 in its own label. At zero it turns red.
4. Sheet: one question, filled red key, blue cancel.
5. Three red dots in place of the button.
6. Page: mascot in tears, "check your email", blue done key. Nothing is final until the mail is confirmed.

Red gets louder only as you get closer. Speed is the friction, not guilt or typing a word.

Leaving a subscription is different: reason list, then "going so soon", then a sheet where keep is the filled key and cancel is red text (`cancel-new-04` to `-06`). That is three more screens after you have already tapped cancel, then Apple's own page. Do not copy this. One optional reason, one confirm.

---

## 14. Loading, success, toast

**Three dots.** 8 across, 16 pitch, pulsing one after another in size (6.7 to 8.7) and strength (about 40 to 100 percent). Colour follows the place: white in a filled key (`f2-profile/14`), blue for a field (`editprofile-new-field-saving`) or switch (`notif-old-04`), red for a deletion (`delete-acc-old-05`), grey and larger for a page (`search-old-05`). The key keeps its size, colour and lip.

**Success.** Small: the control itself changes. Medium: success sheet. Large: full page with the mascot holding something up, 143 x 242 (`complete-new-05-done`).

**Toast.** 2025 (`report-new-03-toast`): white card, 363 x 70, 2 outline, 6 at the bottom, 19 bold ink, left aligned at x 33, sits just above the footer. 2024: dark pill #4B4B4B, 56 tall, radius 10, 15 regular white, centred. The new one is built from the same parts as everything else, which is right, but it kept the lip, which says "press me". Copy the card, drop the lip.

**Row leaving a list.** Fades to half, then the list closes.

---

## 15. Where the mascot shows up

| Screen | Pose | Size |
|---|---|---|
| Reason to sign up | pencil and clipboard, bubble above | 118 x 111 |
| Come back | waving | 94 x 111 |
| Signing in | reading on a stack of books | 96 wide |
| Empty search | detective | 160 x 139 |
| Remove something (sheet) | tearful | 100 x 104 |
| Deletion requested | tearful | 127 x 131 |
| Password updated (sheet) | holding up a phone | 90 x 151 |
| Profile complete (page) | holding up a phone | 143 x 242 |

Never on: settings index, any toggle page, any form step, the consequence page, the final delete confirm.

---

## 16. Where Duolingo breaks its own system, and what to do instead

| Their break | Evidence | Do this |
|---|---|---|
| Unknown error is a native alert | `phone-mid-06-unknown-error` | Same sheet as every other message, mascot, plain words, retry key |
| Remove account, report a problem: native action sheet or iOS 26 menu | `manage-accounts-old-remove`, `manage-accounts-new-03-remove`, `report-new-02-menu` | Option list sheet from section 7 |
| Time picker is a square system wheel | `notif-old-06` | Our sheet with two columns of keys, or a wheel inside our sheet with our key as done |
| Two error styles alive at once, two reds | `f2-profile/07` against `complete-new-03-username-error` | One: outline, icon, message. Use the bubble when there is room above, the same words under the field when there is not. Never both |
| Focus shows only the caret | `f5-profile-2/02` | Outline turns utility colour |
| Rows have no visible press | all list pages | Tint while held |
| Selected row grey on one list, blue on another | `cancel-new-04-selected` | One selected style |
| Section labels at 2.2:1 | `set-index-new-03-top` | Same size and capitals, darker grey |
| Outlines overhang the keys by 1 | fields, containers | One gutter |
| Switch inset differently in one card | `prefs-mid-02`, lower card | One right edge |

---

## 17. CSS recipes, rendered and checked

Files: `(session scratch, not kept) mobbin/settings-forms/recipes/recipes.css` with `index.html`, `states.html`, `sheet.html`. Rendered in Chrome at 393 x 852, 3x, and measured with the same script as the real screens. Side by side: `(session scratch, not kept) mobbin/settings-forms/sheets/z-recipes-vs-ref.png`.

| Check | Real | Recipe |
|---|---|---|
| Bar line | 107.0 to 109.0 | 107.0 to 109.0 |
| Seven chevrons, first and last top edge | 200.33, 536.33 | 200.33, 536.33 |
| Group divider | 589.0 to 591.0 | 589.0 to 591.0 |
| Outlined key | 758.0 to 806.7 | 758.0 to 807.0 |
| Filled key and lip | 754 to 798 to 802 | 754 to 798 to 802 |
| Disabled key | 44 tall, no lip | 44 tall, no lip |
| Switch knob | 32 tall, 26 face | 32 tall, 26 face |
| Picker row | 2, 50, 4 | 2, 50, 4 |
| Sheet top, title, body, key | 540.5, 597.2, 644.5, 697.4 | 541.0, 597.3, 645.0, 698.0 |

The core of it:

```css
.key{--d:4px;height:44px;margin-bottom:var(--d);border-radius:12px;background:var(--face);
     box-shadow:0 var(--d) 0 var(--lip);font:700 15px/20px var(--f);letter-spacing:.8px;text-transform:uppercase}
.key:active{transform:translateY(var(--d));box-shadow:0 0 0 var(--lip)}
.key:disabled{transform:translateY(var(--d));box-shadow:none;background:var(--line);color:var(--mute)}
.key.line{--d:3px;height:46px;border:2px solid var(--line);--face:var(--paper);--lip:var(--line)}

.sw{position:relative;width:56px;height:32px}
.sw::before{content:"";position:absolute;inset:4px 0;border-radius:12px;background:var(--c)}
.sw::after{content:"";position:absolute;width:30px;height:32px;border-radius:8px;box-sizing:border-box;
           background:var(--paper);border:2px solid var(--c);border-bottom-width:4px}
.sw[aria-checked=true]::after{transform:translateX(26px)}
```

Traps I hit while checking: `*{box-sizing}` does not reach pseudo-elements, so the knob came out 34 x 38 until `*::before,*::after` was added. The lip is a shadow, so the 4 pt margin that reserves room for it collapses with the next element's margin in normal flow. Use a flex or grid column with a gap.

Press timing cannot be read from stills. Suggested, not measured: down in about 60 ms, up in about 140 ms with a slight overshoot, finger must see the face down even on a fast tap.

---

## 18. Checklist for any utilitarian screen we build

- Bar is 48 plus a 2 pt line, title 19 bold centred. x for modals, arrow for pushes.
- 16 gutter. Every line on the same token, 2 thick.
- If it has a lip it can be pressed. If it can be pressed and is not a row or a text button, it has a lip.
- One filled key per screen, bottom edge 16 above the safe area, moves up with the keyboard.
- Disabled key sits down. It pops up the moment it can be used.
- Field text at least 16 px so iOS Safari does not zoom (theirs is 19).
- Right keyboard: number pad for age and code, mail keyboard for mail, `autocomplete` for name, mail, password and one-time codes.
- No red until the person submits. Error clears on the next keystroke. A way out sits next to it.
- Loading replaces the thing that is saving.
- Destructive: outlined with a red label first, filled red only in the last sheet.
- No `alert()`, `confirm()`, native select, native date or time input anywhere.
- Mascot only where the table in section 15 has an equivalent moment.

---

## 19. Sources

Every file sits at `(session scratch, not kept) mobbin/settings-forms/NAME.webp`. Screen links are `https://mobbin.com/screens/ID`, flow links `https://mobbin.com/flows/ID`.

| Local name | Screen | Flow |
|---|---|---|
| `reminders-new` | https://mobbin.com/screens/ec850b9f-5407-470f-8d3c-548f4ac5c2df |  |
| `notifications-index-new` | https://mobbin.com/screens/c8bef260-406c-4e6f-a958-bcb5402099fb |  |
| `courses-new` | https://mobbin.com/screens/76fa4ce8-3b86-4173-8c27-b2319ffa267a | [flow](https://mobbin.com/flows/13ddae81-41d3-4fd0-baff-e5a17e2640ad) |
| `password-change-new-empty` | https://mobbin.com/screens/d1297b22-56ae-44d6-b941-9394b6e87f92 |  |
| `password-change-new-filled` | https://mobbin.com/screens/c2b219ee-7748-47c1-bff4-3c2e2fcc8b7c | [flow](https://mobbin.com/flows/ae8705f6-68d1-45e3-a2c1-a1d3bee0d2a3) |
| `login-new-03` | https://mobbin.com/screens/5001108c-10f9-4398-9a59-bdd04a2a2432 | [flow](https://mobbin.com/flows/260c3e72-f9a8-40be-9a27-5470de18bd0e) |
| `login-new-04` | https://mobbin.com/screens/eb96eee5-600c-4dee-ad46-df97bbb64013 | [flow](https://mobbin.com/flows/260c3e72-f9a8-40be-9a27-5470de18bd0e) |
| `reset-pw-new-04` | https://mobbin.com/screens/c4f001aa-85fb-4c72-b942-34cc104cd80b | [flow](https://mobbin.com/flows/0d3b882d-a1fc-4dc7-b862-e554ae7fe73f) |
| `reset-pw-new-05` | https://mobbin.com/screens/09443171-490b-4235-aaeb-0fa517e32298 | [flow](https://mobbin.com/flows/0d3b882d-a1fc-4dc7-b862-e554ae7fe73f) |
| `phone-new-02` | https://mobbin.com/screens/629299cf-fdc6-4442-b746-e5c178f1a9fc | [flow](https://mobbin.com/flows/72e44cf1-db7e-49ef-9b0a-b99d6145ceda) |
| `phone-new-03` | https://mobbin.com/screens/62fed08f-3b9f-4d10-8f9a-66b62b579389 | [flow](https://mobbin.com/flows/72e44cf1-db7e-49ef-9b0a-b99d6145ceda) |
| `feedback-sheet-new-02` | https://mobbin.com/screens/f6732d72-7715-44a5-9a4b-630f4acfff42 | [flow](https://mobbin.com/flows/696128e4-41db-407f-9810-6b765256a7de) |
| `feedback-sheet-new-03` | https://mobbin.com/screens/238851d6-235c-47c5-b02d-aaa6da706664 | [flow](https://mobbin.com/flows/696128e4-41db-407f-9810-6b765256a7de) |
| `friends-07-resend` | https://mobbin.com/screens/37bfd824-ee33-4347-97b1-f519939b52ee | [flow](https://mobbin.com/flows/9119d1b8-7143-4cd6-8c8a-9a2e86aaace8) |
| `friends-08` | https://mobbin.com/screens/b837fd71-895c-4bfe-a176-2d5d58a23ed6 | [flow](https://mobbin.com/flows/9119d1b8-7143-4cd6-8c8a-9a2e86aaace8) |
| `family-invite-members` | https://mobbin.com/screens/8afd44c1-a800-4b64-a597-0de766e87a66 |  |
| `search-old-07` | https://mobbin.com/screens/7474a533-4071-45a5-956d-c375d2543d68 | [flow](https://mobbin.com/flows/f194f23d-d4d8-4020-8ff9-9adc480d3bca) |
| `set-index-new-03-top` | https://mobbin.com/screens/5c8c0436-be5e-42ab-b02b-2d1b3bf7316a | [flow](https://mobbin.com/flows/cb17a3ee-f9ab-411c-a7df-17c8164443ae) |
| `set-index-new-04-bottom` | https://mobbin.com/screens/9c5661df-eb02-48e3-b2d8-1e23fd5f2fc1 | [flow](https://mobbin.com/flows/cb17a3ee-f9ab-411c-a7df-17c8164443ae) |
| `set-index-new-02-profile-scrolled` | https://mobbin.com/screens/49d884f0-f87b-47ae-9f1e-81eb71d00013 | [flow](https://mobbin.com/flows/cb17a3ee-f9ab-411c-a7df-17c8164443ae) |
| `set-index-mid-02-top` | https://mobbin.com/screens/156c31e9-e515-4cfa-865e-a8d3c65d8a0a | [flow](https://mobbin.com/flows/3d4a9533-549f-4071-a650-accc34e8c713) |
| `set-index-mid-03-bottom` | https://mobbin.com/screens/1eba1545-d0bb-4ba5-bbb7-a0f024acf4f3 | [flow](https://mobbin.com/flows/3d4a9533-549f-4071-a650-accc34e8c713) |
| `set-index-new-01-profile-gear` | https://mobbin.com/screens/e6a9e431-16cc-4e83-b42b-03aceaaf9fe1 | [flow](https://mobbin.com/flows/cb17a3ee-f9ab-411c-a7df-17c8164443ae) |
| `sign-back-in-new-1acc` | https://mobbin.com/screens/7e61a85a-cd3c-4d2f-b282-79a15c33c55d | [flow](https://mobbin.com/flows/a3157feb-b9f0-4fd8-8219-f84b162127c7) |
| `notif-old-02` | https://mobbin.com/screens/5f46ad38-1625-4826-bc75-61c36c815f2a | [flow](https://mobbin.com/flows/ccba2c23-2780-4327-b6e2-613607f91d29) |
| `notif-off-new-03-smart-on-disabled` | https://mobbin.com/screens/7f2c45ff-a370-471c-be58-b87c6cd7b93d | [flow](https://mobbin.com/flows/dc559078-8954-45ca-997d-3bd08e65ecc2) |
| `notif-off-new-04` | https://mobbin.com/screens/497b87e2-0424-4b26-ae0a-7ec9ee55b9af | [flow](https://mobbin.com/flows/dc559078-8954-45ca-997d-3bd08e65ecc2) |
| `notif-old-04` | https://mobbin.com/screens/154645a4-a1d0-4cd9-85be-a3b486dbc584 | [flow](https://mobbin.com/flows/ccba2c23-2780-4327-b6e2-613607f91d29) |
| `prefs-mid-02` | https://mobbin.com/screens/9ece7f2e-4ecc-4a31-aa60-6e0cd382c87f | [flow](https://mobbin.com/flows/d130ab56-fe86-4941-97e3-89341eed589d) |
| `prefs-mid-03` | https://mobbin.com/screens/06af7b76-6b89-4752-89ec-11cd681f173b | [flow](https://mobbin.com/flows/d130ab56-fe86-4941-97e3-89341eed589d) |
| `lesson-settings-03` | https://mobbin.com/screens/c155d8b8-c2ae-4f13-a428-05a88b532d31 | [flow](https://mobbin.com/flows/9d907768-3c22-4ed5-bea3-be135da2250a) |
| `lesson-settings-02` | https://mobbin.com/screens/1796506a-3f41-48b7-81f3-21c9023af9fa | [flow](https://mobbin.com/flows/9d907768-3c22-4ed5-bea3-be135da2250a) |
| `lesson-settings-04-sheet` | https://mobbin.com/screens/993eb18b-fe53-45ec-9a6c-5564ee3c3eea | [flow](https://mobbin.com/flows/9d907768-3c22-4ed5-bea3-be135da2250a) |
| `social-accounts-mid` | https://mobbin.com/screens/b3b425e6-1f72-4cd2-88ed-589395dcb367 | [flow](https://mobbin.com/flows/e9e1b7ce-529d-4f4d-b30e-584551e8b0fe) |
| `remove-course-02` | https://mobbin.com/screens/bccadfdc-0ca5-4788-aabd-87a9a87c1113 | [flow](https://mobbin.com/flows/61a520f5-1b8c-4917-a891-94f92d40e6a2) |
| `remove-course-04` | https://mobbin.com/screens/04c43415-89a9-49b5-81ce-61de7b049655 | [flow](https://mobbin.com/flows/61a520f5-1b8c-4917-a891-94f92d40e6a2) |
| `remove-course-05` | https://mobbin.com/screens/6f25419c-23a1-4287-8a9a-cd004277177e | [flow](https://mobbin.com/flows/61a520f5-1b8c-4917-a891-94f92d40e6a2) |
| `manage-subscription-old` | https://mobbin.com/screens/1d299644-5388-444c-8599-a6880a81b6c3 | [flow](https://mobbin.com/flows/a0971a93-f3f7-4175-a8e7-093b5e6348d6) |
| `cancel-new-01-manage` | https://mobbin.com/screens/39723f6b-997d-43c4-a0af-55fa1fddd6b6 | [flow](https://mobbin.com/flows/54fb8d30-8b9e-4f78-b767-bbd572cc4dd8) |
| `family-plan-members-new` | https://mobbin.com/screens/c7ad1e3d-b6cb-403d-a0f8-707799365e2d |  |
| `addcourse-new-04` | https://mobbin.com/screens/8f9c117f-83f1-480b-af28-325c7d760750 | [flow](https://mobbin.com/flows/b75e413a-bcb4-47b2-a0a2-0ac4257cd7cc) |
| `addcourse-new-03` | https://mobbin.com/screens/3d7b5d19-93ad-49be-8b1a-390da3b38deb | [flow](https://mobbin.com/flows/b75e413a-bcb4-47b2-a0a2-0ac4257cd7cc) |
| `cancel-new-04-selected` | https://mobbin.com/screens/f395f96c-bce1-4424-80ea-1923015c7ec9 | [flow](https://mobbin.com/flows/54fb8d30-8b9e-4f78-b767-bbd572cc4dd8) |
| `friends-list-01-empty` | https://mobbin.com/screens/b7ffce18-3bb0-4b2f-8d3d-2ee3babc0625 | [flow](https://mobbin.com/flows/68ccbbfc-ddfb-44e8-a532-ffea44808f32) |
| `friends-list-02` | https://mobbin.com/screens/0f7a3251-b2bb-4684-9046-1035f741eed6 | [flow](https://mobbin.com/flows/68ccbbfc-ddfb-44e8-a532-ffea44808f32) |
| `friends-list-03` | https://mobbin.com/screens/24c07324-0581-4865-a8ef-dc9a3a8e68f8 | [flow](https://mobbin.com/flows/68ccbbfc-ddfb-44e8-a532-ffea44808f32) |
| `faq-accordion-open` | https://mobbin.com/screens/a42c0760-b59e-448f-a180-7c83fea1fecc |  |
| `comment-02` | https://mobbin.com/screens/0bf04ef0-9cf6-4386-8841-26aed5dad97a | [flow](https://mobbin.com/flows/094d00ac-3e41-4669-9bf3-15ca4dec0a91) |
| `comment-03` | https://mobbin.com/screens/a1693910-f108-4d55-9c4f-7bdfb9b3ae33 | [flow](https://mobbin.com/flows/094d00ac-3e41-4669-9bf3-15ca4dec0a91) |
| `phone-mid-02` | https://mobbin.com/screens/9389cdca-f51d-4a12-92cd-ff6e455281ca | [flow](https://mobbin.com/flows/948be675-6d74-4eff-95e6-592f2220a34a) |
| `complete-new-03-username-error` | https://mobbin.com/screens/17b4d29c-af8e-447c-acf9-55a7080008d8 | [flow](https://mobbin.com/flows/533054da-6cbf-462d-883f-b1b7a21995c9) |
| `phone-mid-05` | https://mobbin.com/screens/7a54863f-3775-40e5-b674-1dad3ea3702c | [flow](https://mobbin.com/flows/948be675-6d74-4eff-95e6-592f2220a34a) |
| `editprofile-new-field-saving` | https://mobbin.com/screens/3756e7b8-402b-4c42-8a41-134845b8221b | [flow](https://mobbin.com/flows/18148d52-cd75-48f0-b3f8-efc85f10be53) |
| `complete-old-04-suggested` | https://mobbin.com/screens/c61d6836-16a6-4d5a-8809-ad12726af88d | [flow](https://mobbin.com/flows/e09a93cc-3ef6-4679-b3a4-fb6b2df408ae) |
| `complete-old-05` | https://mobbin.com/screens/34362c83-2810-413f-b9a4-caf232b170e8 | [flow](https://mobbin.com/flows/e09a93cc-3ef6-4679-b3a4-fb6b2df408ae) |
| `phone-mid-04` | https://mobbin.com/screens/3b49ed69-bc69-499d-b922-0708c11a89be | [flow](https://mobbin.com/flows/948be675-6d74-4eff-95e6-592f2220a34a) |
| `complete-old-03` | https://mobbin.com/screens/240ef82e-7767-4d44-b927-b7b0072956a3 | [flow](https://mobbin.com/flows/e09a93cc-3ef6-4679-b3a4-fb6b2df408ae) |
| `login-new-02-empty` | https://mobbin.com/screens/bdbd91f4-be4d-433d-8ca2-bfcf68f2dec3 | [flow](https://mobbin.com/flows/260c3e72-f9a8-40be-9a27-5470de18bd0e) |
| `login-new-saved-02-signing-in` | https://mobbin.com/screens/64022801-da79-408d-8ece-b304ea866aa7 | [flow](https://mobbin.com/flows/ccd433cf-7e0b-4279-a9d3-41ddad77bc29) |
| `sign-back-in-mid-2acc` | https://mobbin.com/screens/7fbaa3e6-2375-46b7-b15d-1ce8360a71e0 | [flow](https://mobbin.com/flows/ed698c18-9876-45cf-aee6-e79396ba877d) |
| `manage-accounts-new-02` | https://mobbin.com/screens/bb70c1f1-0ba9-4d86-80e2-e00fc80368dd | [flow](https://mobbin.com/flows/f7df6263-5272-47a7-b452-5a1b598b7150) |
| `profile-new-02` | https://mobbin.com/screens/dd932fa0-7345-4ae3-8691-5650582a8711 | [flow](https://mobbin.com/flows/b4c94924-e798-4ea9-9291-8dc08fc6af04) |
| `profile-new-03-delete` | https://mobbin.com/screens/8257b0d1-f705-41a4-b660-45b6bc4141f0 | [flow](https://mobbin.com/flows/b4c94924-e798-4ea9-9291-8dc08fc6af04) |
| `reset-pw-new-02` | https://mobbin.com/screens/ab687fda-4723-4eed-b837-1c7b6d8b73c3 | [flow](https://mobbin.com/flows/0d3b882d-a1fc-4dc7-b862-e554ae7fe73f) |
| `reset-pw-new-06-success-sheet` | https://mobbin.com/screens/7c64d89c-88ee-4e36-a74b-11377e013e0d | [flow](https://mobbin.com/flows/0d3b882d-a1fc-4dc7-b862-e554ae7fe73f) |
| `forgot-pw-mid-02` | https://mobbin.com/screens/b465c6bb-9071-4ad5-82df-540785d462d0 | [flow](https://mobbin.com/flows/9a7d78f7-82c3-4c36-b77d-bf93b6c29849) |
| `phone-mid-03` | https://mobbin.com/screens/a3373fe7-ef93-4cbb-8ff7-cd7206cdadde | [flow](https://mobbin.com/flows/948be675-6d74-4eff-95e6-592f2220a34a) |
| `phone-new-04-code-empty` | https://mobbin.com/screens/d279c8d3-69f5-4ec7-94bd-eb91677b1803 | [flow](https://mobbin.com/flows/72e44cf1-db7e-49ef-9b0a-b99d6145ceda) |
| `phone-new-05` | https://mobbin.com/screens/f75b8cb8-8ff2-48c2-ac57-beb0ed352b5e | [flow](https://mobbin.com/flows/72e44cf1-db7e-49ef-9b0a-b99d6145ceda) |
| `schools-join-code` | https://mobbin.com/screens/91bbae12-fb5b-448e-9d0f-2bcd05a4861e |  |
| `course-switcher-new2` | https://mobbin.com/screens/23ddabe7-0134-4445-a322-b546a1e5447e | [flow](https://mobbin.com/flows/b75e413a-bcb4-47b2-a0a2-0ac4257cd7cc) |
| `course-switcher-open-new` | https://mobbin.com/screens/68af0dd3-0b62-4a23-b739-47bfbd7c8003 | [flow](https://mobbin.com/flows/b75e413a-bcb4-47b2-a0a2-0ac4257cd7cc) |
| `notif-old-06` | https://mobbin.com/screens/46b966c9-7d3d-48ba-b018-d797895e2fb5 | [flow](https://mobbin.com/flows/ccba2c23-2780-4327-b6e2-613607f91d29) |
| `reminders-mid-05` | https://mobbin.com/screens/153738c6-d822-404c-a3ff-cce02f590994 | [flow](https://mobbin.com/flows/1c640d38-55e1-4be3-a692-e6a098d3c203) |
| `search-new-02-empty` | https://mobbin.com/screens/6a5cecb2-24e1-4178-af97-d7b784b5398b | [flow](https://mobbin.com/flows/8d798dd2-4e0a-480d-b548-3104069cff8a) |
| `search-new-03-results` | https://mobbin.com/screens/d093d329-9c20-4b9b-bc6c-e45f56f0f5ca | [flow](https://mobbin.com/flows/8d798dd2-4e0a-480d-b548-3104069cff8a) |
| `search-old-04` | https://mobbin.com/screens/77d6d9f2-b8cb-47cf-935b-8494a9b16ec8 | [flow](https://mobbin.com/flows/f194f23d-d4d8-4020-8ff9-9adc480d3bca) |
| `reset-pw-new-03` | https://mobbin.com/screens/5c0af98c-fd59-41a8-ae7d-57046f1c5aba | [flow](https://mobbin.com/flows/0d3b882d-a1fc-4dc7-b862-e554ae7fe73f) |
| `remove-course-03-confirm` | https://mobbin.com/screens/2fd69d3f-3c0f-4f47-8002-b441c8e634bf | [flow](https://mobbin.com/flows/61a520f5-1b8c-4917-a891-94f92d40e6a2) |
| `delete-acc-new-05` | https://mobbin.com/screens/b77a60d5-091e-4233-93e7-2000b689ab55 | [flow](https://mobbin.com/flows/856dc7c7-826e-40bd-ad8c-3164a0706306) |
| `delete-acc-new-01-profile` | https://mobbin.com/screens/4435a7f0-ab6b-4ac0-b68b-70ff7fe9e2b9 | [flow](https://mobbin.com/flows/856dc7c7-826e-40bd-ad8c-3164a0706306) |
| `delete-acc-new-06-check-email` | https://mobbin.com/screens/d11f999b-fe53-43bf-ab06-334852364c27 | [flow](https://mobbin.com/flows/856dc7c7-826e-40bd-ad8c-3164a0706306) |
| `cancel-new-06` | https://mobbin.com/screens/656742c0-7f62-4a7f-a5a9-05e54747e036 | [flow](https://mobbin.com/flows/54fb8d30-8b9e-4f78-b767-bbd572cc4dd8) |
| `delete-acc-old-05` | https://mobbin.com/screens/846c180b-a346-4a57-8987-725c0ae27e9b | [flow](https://mobbin.com/flows/0e3f4533-1b14-415e-a429-f7fab9bc82bd) |
| `search-old-05` | https://mobbin.com/screens/942eed0e-c50a-423e-a526-75c7129b2f84 | [flow](https://mobbin.com/flows/f194f23d-d4d8-4020-8ff9-9adc480d3bca) |
| `complete-new-05-done` | https://mobbin.com/screens/0e9b3c20-b40a-44fe-9421-7798b06d6070 | [flow](https://mobbin.com/flows/533054da-6cbf-462d-883f-b1b7a21995c9) |
| `report-new-03-toast` | https://mobbin.com/screens/a1d54661-39f7-4ae3-a1d5-ec01bf9f5ccb | [flow](https://mobbin.com/flows/27e3d716-f596-4990-b835-fb323b8609d3) |
| `phone-mid-06-unknown-error` | https://mobbin.com/screens/78989cb1-7a62-4d8e-ab0c-9d2bb3dd406c | [flow](https://mobbin.com/flows/948be675-6d74-4eff-95e6-592f2220a34a) |
| `manage-accounts-old-remove` | https://mobbin.com/screens/1d2d0f37-a4a8-4ef8-8a7e-72deb1f6ca20 | [flow](https://mobbin.com/flows/15f688fe-2f35-43aa-84cd-19653d185ae4) |
| `manage-accounts-new-03-remove` | https://mobbin.com/screens/a45e21fb-e3c0-4dfa-a062-78b665d30f7d | [flow](https://mobbin.com/flows/f7df6263-5272-47a7-b452-5a1b598b7150) |
| `report-new-02-menu` | https://mobbin.com/screens/c69cb672-d814-435e-814e-cb4502471425 | [flow](https://mobbin.com/flows/27e3d716-f596-4990-b835-fb323b8609d3) |

**f2-profile** (newest sign-up, 16 screens): https://mobbin.com/flows/4511e153-c7d5-4b70-b37e-09cc798e49d9 . Files `(session scratch, not kept) mobbin/f2-profile/01.webp` to `16.webp`, screen ids in order:

01 [7cfdef0b](https://mobbin.com/screens/7cfdef0b-d4ba-4e0a-add7-44bbfc2b7c51) 02 [0ae28ee0](https://mobbin.com/screens/0ae28ee0-c2f9-4b9b-a0e2-ceae482baeed) 03 [9cdbd8d4](https://mobbin.com/screens/9cdbd8d4-2a4d-4d43-8021-367f2372d95a) 04 [4a80c881](https://mobbin.com/screens/4a80c881-45de-49c6-81ed-93e825c3d626) 05 [fd400ad7](https://mobbin.com/screens/fd400ad7-c96a-4895-938c-0963a5b3168a) 06 [a8afb282](https://mobbin.com/screens/a8afb282-5606-4969-aabb-7e708539b15a) 07 [0e6db177](https://mobbin.com/screens/0e6db177-e997-4bea-9b36-5fb4e3618fca) 08 [ad822712](https://mobbin.com/screens/ad822712-5972-47f0-aac0-2cab7821273b) 09 [179aacbd](https://mobbin.com/screens/179aacbd-e265-4878-9b17-3df9ae64f022) 10 [6ac873ba](https://mobbin.com/screens/6ac873ba-0c2f-4578-a002-bc86e5d6ce68) 11 [3538dd86](https://mobbin.com/screens/3538dd86-541b-4ab7-ae9b-7a19eacf8487) 12 [0c3c30a1](https://mobbin.com/screens/0c3c30a1-fc2c-4d4c-8c73-aa9dafcb385a) 13 [e2b62def](https://mobbin.com/screens/e2b62def-55f4-44bc-8bcf-a15722fd9d60) 14 [28e69d45](https://mobbin.com/screens/28e69d45-0e71-483c-8852-96c3472e261a) 15 [52dc068c](https://mobbin.com/screens/52dc068c-cd61-48f4-a11e-fdc18c7bfeb7) 16 [1702e132](https://mobbin.com/screens/1702e132-1990-45a8-b78e-c3c6633312d6)

**f5-profile-2** (July 2024 sign-up with the keyboard up, 15 screens): files `(session scratch, not kept) mobbin/f5-profile-2/01.webp` to `15.webp`. The canonical flow id was not returned by search, so the image links are: 01 https://mobbin.com/api/mcp/short/NIYXuJlV 02 https://mobbin.com/api/mcp/short/4t64qdTg 03 https://mobbin.com/api/mcp/short/iD6XQbcM 04 https://mobbin.com/api/mcp/short/NU9T0Kcb 05 https://mobbin.com/api/mcp/short/pFpUgC3W 06 https://mobbin.com/api/mcp/short/nWEc1Qa6 07 https://mobbin.com/api/mcp/short/GJTTPMWB 08 https://mobbin.com/api/mcp/short/yvbhyDh8 09 https://mobbin.com/api/mcp/short/thm8N5pO 10 https://mobbin.com/api/mcp/short/y933AqXy 11 https://mobbin.com/api/mcp/short/aCXLckzu 12 https://mobbin.com/api/mcp/short/J2WSflq1 13 https://mobbin.com/api/mcp/short/dj1Tf7ec 14 https://mobbin.com/api/mcp/short/KcMBseRT 15 https://mobbin.com/api/mcp/short/RLOF3Hau. Those links expire after 30 days.

The other downloaded screens, not cited above, are in the manifest with the same columns.

---

## 20. Gaps

- **Privacy settings sub-page:** the row is there in every build, the page behind it is not on Mobbin for iOS.
- **Help center, feedback form, terms, acknowledgements:** no capture of what opens. No in-app web view seen, so its bar and loading state are unknown.
- **2025 Preferences page:** only the 2024 boxed version exists. The 2025 look (bold rows, no box, same switch) is inferred from Reminders, which was captured in both.
- **Appearance setting:** no light or dark row seen on iOS. Dark mode screens exist (`dark-01` to `dark-06`) but none of a settings page, so dark tokens for switches and fields are not measured.
- **Wrong password at sign in:** not captured. The nearest server refusal is the taken username.
- **Offline and server error pages:** one search for errors and lost connection returned nothing relevant. The only failure seen is the native "unknown error" alert.
- **Password shown:** the crossed eye is captured, the open eye with visible characters is not. The redacted screens also blank the typed dots.
- **Password rules or strength:** none seen at sign-up or reset.
- **Disabled or read-only field:** no separate style seen.
- **Date picker:** none in the app that I could find. Age is typed. Time uses the wheel.
- **App language setting:** not seen. The course list is the only language list.
- **Pressed frames and motion:** stills only. The 4 pt travel is inferred from the disabled position and the lip height, not from a pressed frame. Durations in section 17 are a suggestion.
- **Dates:** build dates come from text on the screens, not from Mobbin metadata.
