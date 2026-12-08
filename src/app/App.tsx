/**
 * The app: holds the settings and the finished lessons, and shows the place the URL names.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Catalogue } from '../lessons/catalogue';
import { say } from '../lessons/say';
import { PLATFORMS } from '../platform/profiles';
import type { KeyValueStore } from '../store/kv';
import { loadDone, loadPlace, loadSettings, markDone, resetDone, savePlace, saveSettings, type Settings } from '../store/settings';
import { Home } from './Home';
import { Practice } from './Practice';
import { leaveTo, navigate, useRoute } from './route';
import { SettingsScreen } from './SettingsScreen';
import type { Speaker } from '../voice/speaker';

export interface AppProps {
  /** the practice phone and its lessons */
  catalogue: Catalogue;
  store: KeyValueStore;
  userAgent: string;
  installed: boolean;
  /** reads instructions aloud */
  speaker: Speaker;
}

const TITLE = 'tapwise';
let catalogues = 0;

export function App({ catalogue, store, userAgent, installed, speaker }: AppProps) {
  // a new catalogue (a pack loaded later) restarts an open lesson on its own phone
  const catalogueKey = useMemo(() => ++catalogues, [catalogue]);
  const route = useRoute();
  const [settings, setSettings] = useState<Settings>(() => loadSettings(store, userAgent));
  const [done, setDone] = useState<string[]>(() => loadDone(store));
  const platform = PLATFORMS[settings.platform];

  useEffect(() => {
    document.documentElement.dataset.textSize = settings.textSize;
  }, [settings.textSize]);

  const lesson = useMemo(() => (route.name === 'lesson' ? catalogue.lesson(route.id) : undefined), [route, catalogue]);

  useEffect(() => {
    if (route.name === 'lesson' && !lesson) navigate({ name: 'home' }, { replace: true });
    document.title = lesson ? `${say(lesson.title, platform)} · ${TITLE}` : route.name === 'settings' ? `Settings · ${TITLE}` : TITLE;
  }, [route, lesson, platform]);

  if (route.name === 'lesson' && lesson) {
    return (
      <Practice
        key={`${catalogueKey}:${lesson.id}`}
        catalogue={catalogue}
        lesson={lesson}
        platform={platform}
        onFinish={(id) => setDone(markDone(store, id))}
        resumeAt={loadPlace(store, lesson.id)}
        onPlace={(place) => savePlace(store, lesson.id, place)}
        onStop={() => leaveTo({ name: 'home' })}
        onOpenLesson={(id) => navigate({ name: 'lesson', id }, { replace: true })}
        speaker={speaker}
        autoRead={settings.autoRead}
      />
    );
  }
  if (route.name === 'settings') {
    return (
      <SettingsScreen
        settings={settings}
        doneCount={done.length}
        onChange={(s) => {
          setSettings(s);
          saveSettings(store, s);
        }}
        onReset={() => {
          resetDone(store);
          setDone([]);
        }}
        onBack={() => leaveTo({ name: 'home' })}
        speaker={speaker}
      />
    );
  }
  return (
    <Home
      lessons={catalogue.lessons}
      platform={platform}
      done={done}
      installed={installed}
      onOpenLesson={(id) => navigate({ name: 'lesson', id })}
      onOpenSettings={() => navigate({ name: 'settings' })}
    />
  );
}
