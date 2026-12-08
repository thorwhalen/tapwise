# tapwise: design brief

*Written 2026-12-08. This file is the app's design contract: the builder follows it, the design review holds the built screens against it, and a change of look is a change here first.*

## 1. What it is, and for whom

- **Kind:** study (a drill: practise one move at a time, with hints).
- **Who uses it, where:** an older adult who is new to touch phones, holding their own phone (an iPhone first, Android too), at home, at their own pace; sometimes a helper sits beside them.
- **Top three tasks:** 1. Do the next practice exercise. 2. Get a hint, or be shown how, when stuck. 3. Pick a specific skill to practise again (back swipe, menus, tabs…). Settings (text size, iPhone or Android style) and "Get the app" are secondary.
- **Mode:** productive. **Personality in one word:** patient.

## 2. Look and feel

- **Direction:** "Warm notes": warm neutrals, a friendly humanist sans, sparse colour.
- **Why:** a playful look (saturated colour, game-like rewards) is the usual choice for a learning app, but it reads as childish to this audience and adds noise around the one thing to look at. Warm notes is calm and adult.
- **What makes it this app's and not the template's:** large type and strong contrast everywhere (body 20 px, controls at least 56 px high, foreground and borders darkened past the template's), and one signature element: the **practice phone**, a framed, rounded "phone inside the phone" with a teal border, so it is always clear which screen is pretend.
- **Default mode:** light; dark ships too (`prefers-color-scheme`).

```yaml
# tokens as chosen (a record): src/theme.css holds the full set; design-overrides.json records the values changed for contrast and shape
direction: warm-notes
fonts: {heading: "Figtree", body: "Figtree", heading_weight: 800}   # self-hosted (no third-party font request)
colour: {background: "#fbfaf7", foreground: "#1f1d1a", primary: "#0b5e57", accent: "#b45309", border: "#8a8478"}
shape: {radius: "16px", border: "2px", shadow: "0 1px 2px rgb(60 50 30 / .06)"}
density: roomy (body 20 px, line height 1.5, targets >= 56 px, gaps >= 12 px)
motion: "200 ms, gentle; reduced-motion: no movement, the demo finger fades between positions"
icons: {set: "lucide (inlined SVG paths)", stroke: 2}
```

## 3. Layout

- **Archetype:** Stage (`stage`) for the practice screen; a simple list (flow) for the home screen.
- **Screens:**
  - **Home** (`#/`): app name with a "Text size" button beside it (the setting this audience needs first), one-sentence promise, a big "Continue practising" button, the list of lessons with a check mark per completed lesson (two columns from 840 px), then "Get the app".
  - **Practice** (`#/lesson/<id>`): one instruction bar on top (the task in one short sentence, the step count, a "Hint" button and a "Leave" button on the left; "Read aloud" and, after a wrong turn, "Start this step again" under the task), then the practice phone filling the rest of the screen. Hints appear in the instruction bar, never over the practice phone (except the highlight ring and the demonstration finger, which point at it).
  - **Settings** (`#/settings`): phone style (iPhone / Android / Android with three buttons), text size (large / larger / largest), reset progress.
- **Chrome budget on a phone:** the instruction bar is the one row of chrome; it keeps a fixed height (the task and one help line) so the practice phone never moves when help appears; the practice phone starts by about 30 % of the screen height.
- **The practice phone sits inset from the real screen's edges** (32 px at the sides on touch screens, plus the safe areas) so the learner's swipes start inside it and never trigger the real phone's own back or home gestures.
- **Breakpoints:** single column under 840 px; from 840 px the instruction panel moves to the left of the practice phone (a portrait phone frame, max 430 px wide), so a wide window uses its width; prose capped at 65 characters.

## 4. Actions and icons

| Action | Tier | Shown as | Icon | Name (accessible name and tooltip) |
|---|---|---|---|---|
| Continue practising | 1 | label | — | Continue practising |
| Hint | 1 | icon + label | `lightbulb` | Hint |
| Leave the lesson (the place is kept) | 1 | icon + label | `arrow-left` | Leave |
| Show me (demonstration) | 1, after hints | label | — | Show me how |
| Next exercise | 1, after success | label | — | Next |
| Text size and phone style (Settings) | 1 | icon + label, top right of Home | `settings` | Text size |
| Reset progress | 3 | label, in Settings, with a count confirm | — | Reset progress |

Labels on every app control: this audience must not be asked to decode icons outside the practice phone. Icons inside the practice phone are the very conventions being taught (☰, ⋯, ⋮, tab icons), and each has an accessible name.

## 5. Information architecture

- **Navigation model:** a home list, then a practice screen per lesson. Three destinations: Home, Practice, Settings. Every screen but Home shows a labelled way back ("Leave" or "‹ Home"); the browser Back goes back too (hash routes, pushed).
- **Where each top task starts:** Continue practising is one tap from launch; a hint is one tap in the practice screen; a specific skill is one tap from Home (the lesson list).

## 6. Interaction rules

- **Errorless learning:** nothing in the practice phone is a dead end. A wrong move is not a failure: the coach counts it and offers more help (hint text, then a highlight, then a demonstration), and the learner always does the move themselves.
- **Hint ladder:** level 0 the task; level 1 a word hint (what to look for); level 2 a pulsing ring on the place to touch; level 3 an animated finger demonstrating the move, repeated until the learner does it. The ladder rises on the Hint button, after two moves that do not help, or after 20 s without progress.
- **Feedback:** every touch on the practice phone shows a touch ripple where the finger landed, within the frame (feedback principle). A completed step shows a short "Well done" in the instruction bar and a check mark.
- **Gestures are forgiving:** generous tap movement tolerance, a double-tap window of 500 ms, swipe distance of 40 px, edge zones of 28 px.
- **Empty, loading, error states:** none load over the network; progress lives on the device. A storage failure falls back to in-memory progress silently.

## 7. Components

- **Reused:** none from outside; the app is self-contained and dependency-light on purpose (Preact only at runtime), so it runs on old phones and can move to a new owner as one repository.
- **New here:** the gesture recogniser (pointer events), the simulated phone (apps described as data), the coach (hint ladder and demonstration finger), lessons as data.

## 8. Do and do not

- Do: one instruction at a time, in plain words ("Swipe from the left edge to go back"), with the phone's own vocabulary named once ("the three dots, called More").
- Do: show the practice phone's frame clearly, so nobody mistakes it for their real phone.
- Do not: use colour alone to signal success or a hint; use small text; time the learner or score them.

## 9. Acceptance checks

- [ ] Practice phone starts by about 30 % of a 390 by 844 screen and does not move when help appears; no horizontal overflow.
- [ ] Every control outside the practice phone has a text label and is at least 56 px high.
- [ ] Body text 20 px or larger; text contrast at least 7:1 in light mode.
- [ ] At 1440 px the instruction panel sits beside the phone.
- [ ] A swipe that starts inside the practice phone's left edge zone goes back in the practice phone, not in the browser.

## 10. Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-12-08 | Direction `warm-notes`, layout `stage` | calm and adult for older learners; the practice phone is the stage |
| 2026-12-08 | Preact, hand-written gestures and service worker | small runtime for old phones; no gesture library covers edge zones and tunable tolerances |
| 2026-12-08 | Practice phone inset from the real screen edge | real edge gestures (browser back, home) must not fire while practising |
| 2026-12-08 | Text inside the practice phone scales with the text size | the learner must read what they aim at; real phones scale too |
| 2026-12-08 | Primary #0b5e57, borders #8a8478 (after design review) | 7:1 text on teal, 3:1 for button outlines |

## Accessibility

Checked by tests, so a change that breaks one fails CI:

- **Names, roles and operation:** every control in the practice phone has a role, a spoken name and a place in the tab order, and a screen reader's activation or Enter/Space counts as a tap on it (the home bar's counts as the slide up) (`e2e/a11y.e2e.ts`). The task is a polite live region and takes focus when a lesson opens and when it ends, so each step and the end are announced.
- **Targets:** every control outside the practice phone is at least 44 px each way, on Home, Settings and at the start of a lesson, at the default text size.
- **Contrast:** body text 7:1 (AAA), buttons and links 4.5:1, outlines and the hint colour 3:1, in both themes (`tests/contrast.test.ts`, read from the theme tokens that ship, with a check that the two dark definitions agree).
- **Reduced motion:** animations and transitions are cut to an instant, lists scroll without easing, and "Show me how" shows the finger and its dashed path standing still (the last is tested).

Not checked by tests: a live pass with VoiceOver on an iPhone and TalkBack on Android. The practice phone teaches touch gestures that a screen reader intercepts, so a screen-reader user can explore it, hear each task and do the taps, but not practise the swipes themselves.

