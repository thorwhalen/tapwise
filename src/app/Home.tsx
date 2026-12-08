/**
 * The home screen: what tapwise is, a big "continue" button, the list of lessons, and how to get
 * the app on a phone.
 */
import { Check, Download, Settings as SettingsIcon, Smartphone } from 'lucide-preact';
import type { Lesson } from '../lessons/schema';
import { say } from '../lessons/say';
import type { PlatformProfile } from '../platform/profiles';
import { CONFIG } from './config';

export interface HomeProps {
  lessons: readonly Lesson[];
  /** the phone the lessons are worded for */
  platform: PlatformProfile;
  done: readonly string[];
  onOpenLesson: (id: string) => void;
  onOpenSettings: () => void;
  /** running as an installed app (home-screen web app, or the native shells) */
  installed: boolean;
}

export function Home({ lessons, platform, done, onOpenLesson, onOpenSettings, installed }: HomeProps) {
  const nextUp = lessons.find((l) => !done.includes(l.id)) ?? lessons[0];
  const started = done.length > 0;
  const allDone = lessons.every((l) => done.includes(l.id));
  return (
    <main class="home">
      <header class="home-header">
        <div class="home-title">
          <h1>tapwise</h1>
          <button class="button" type="button" onClick={onOpenSettings}>
            <SettingsIcon size={22} aria-hidden /> Text size
          </button>
        </div>
        <p class="lead">Practise using a phone, safely. It is all pretend: nothing can break.</p>
        <button class="button button-primary button-big" type="button" onClick={() => onOpenLesson(nextUp.id)}>
          {allDone ? 'Practise again' : started ? `Continue: ${say(nextUp.title, platform)}` : 'Start practising'}
        </button>
        <p class="home-phone" data-testid="lessons-for">
          Lessons for {platform.label}.{' '}
          <button class="link-button" type="button" onClick={onOpenSettings}>
            Change
          </button>
        </p>
      </header>

      <section aria-labelledby="lessons-title">
        <h2 id="lessons-title">Lessons</h2>
        <ol class="lesson-list">
          {lessons.map((l) => {
            const finished = done.includes(l.id);
            return (
              <li key={l.id}>
                <button class="lesson" type="button" onClick={() => onOpenLesson(l.id)} data-testid={`lesson-${l.id}`}>
                  <span class="lesson-text">
                    <span class="lesson-title">{say(l.title, platform)}</span>
                    <span class="lesson-summary">{say(l.summary, platform)}</span>
                  </span>
                  {finished && (
                    <span class="lesson-done">
                      <Check size={22} aria-hidden /> Done
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {!CONFIG.native && <GetTheApp installed={installed} />}

      <footer class="home-footer">
        <p class="small">
          tapwise {CONFIG.version} · free and open source · <a href={CONFIG.repoUrl}>source code</a> ·{' '}
          <a href="./THIRD_PARTY_NOTICES.md">licences</a>
        </p>
      </footer>
    </main>
  );
}

function GetTheApp({ installed }: { installed: boolean }) {
  if (installed) {
    return (
      <section aria-labelledby="get-title" class="get">
        <h2 id="get-title">On your phone</h2>
        <p>You are using tapwise as an app. It works without an internet connection.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="get-title" class="get" id="get-the-app">
      <h2 id="get-title">Get the app</h2>
      <p>Put tapwise on your phone’s home screen, to open it like any other app, even without internet.</p>
      <div class="get-cards">
        <article class="card" data-testid="get-iphone">
          <h3>
            <Smartphone size={24} aria-hidden /> iPhone
          </h3>
          <ol class="steps">
            <li>Open this page in Safari.</li>
            <li>Tap the Share button: a square with an arrow pointing up.</li>
            <li>Scroll down and tap “Add to Home Screen”.</li>
            <li>Tap “Add”.</li>
          </ol>
          {CONFIG.testflightUrl && (
            <a class="button" href={CONFIG.testflightUrl} data-testid="testflight">
              Install the test version (TestFlight)
            </a>
          )}
        </article>
        <article class="card" data-testid="get-android">
          <h3>
            <Smartphone size={24} aria-hidden /> Android
          </h3>
          <a class="button button-primary" href={CONFIG.androidApkUrl} data-testid="apk">
            <Download size={22} aria-hidden /> Get the Android app
          </a>
          <p class="small">
            Your phone may ask to allow installing apps from your browser: allow it for this download. Or, in Chrome, open the menu ⋮ and tap “Add to Home screen”.
          </p>
        </article>
      </div>
    </section>
  );
}
