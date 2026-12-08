# tapwise

Practise using a phone, safely. tapwise is a pretend phone that teaches people who are new to touch screens how apps are navigated: tapping, double tapping, swiping, scrolling, tabs at the bottom, top or side, the "three lines" menu, the "three dots" menu, going back when there is no Back button, and going home.

**Use it:** open the web app on a phone at <https://thorwhalen.github.io/tapwise/>. From its home page you can add it to the home screen (iPhone and Android) or download the Android app.

The app itself sends nothing: no account, no tracking, no analytics. Progress stays on the device (the web host, GitHub, sees ordinary page and download requests). After one visit it works offline.

## How it teaches

Each lesson asks for one thing at a time, on simulated screens that look like real apps ("Open the menu and go to Settings, then come back"). If the learner is stuck, help comes in steps: a hint in words, then a ring around the place to touch, then an animated finger that shows the move, until they do it themselves. Help rises when they ask for it, after two moves that do not help, or after a long pause. Nothing on the practice phone is a dead end.

The practice phone follows iPhone conventions by default and Android conventions on Android phones (or by choice in Settings): back swipes from one or both edges, the ⋯ or ⋮ "more" button, the back arrow. For Android phones with three buttons at the bottom (Back, Home, recent apps), Settings offers that style too, and the lessons teach those buttons instead of swipes.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (vitest)
npm run e2e        # end-to-end tests on a phone-sized screen (Playwright, Chromium)
npm run build      # the web app, in dist/
```

The code is small and has few dependencies at run time (Preact and its icon set). The main parts:

| Folder | What it holds |
|---|---|
| `src/gestures/` | the gesture recogniser: tap, double tap, press, swipe, edge swipes, from pointer events |
| `src/platform/` | what differs between an iPhone and an Android phone |
| `src/sim/` | the practice phone: apps described as data, its state, and what each gesture does there |
| `src/lessons/` | the lessons, described as data |
| `src/coach/` | the hint ladder |
| `src/store/` | settings and progress, behind a small key-value store |
| `src/app/` | the screens: home, practice, settings |

To add a lesson, add an entry to `src/lessons/builtin.ts`: a starting place and one or more goals. The coach works out the way to each goal from the practice phone itself, so hints and demonstrations need no extra writing, and the tests check that every lesson can be finished on both kinds of phone. To add an app to the practice phone, add it to `src/sim/apps.ts`. More in [docs/architecture.md](docs/architecture.md).

## Apps for phones

The same web app is wrapped as native apps with [Capacitor](https://capacitorjs.com/). GitHub Actions builds the Android app (an APK) on every change to `main` and attaches it to the release of the current version; the iPhone app is checked to build. Publishing to TestFlight or the app stores needs developer accounts: see [docs/native-apps.md](docs/native-apps.md), which also lists what to change when the repository moves to a new owner.

## Licence

MIT, © the tapwise contributors. The Figtree font is under the SIL Open Font License 1.1 and the Lucide icons under ISC; all third-party notices are in [public/THIRD_PARTY_NOTICES.md](public/THIRD_PARTY_NOTICES.md), which ships with the web app and the native apps.
