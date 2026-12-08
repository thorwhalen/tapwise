/**
 * Settings: which phone the practice phone imitates, how large the text is, whether instructions are
 * read aloud by themselves, and starting over.
 */
import { useState } from 'preact/hooks';
import { ChevronLeft, Volume2 } from 'lucide-preact';
import { PLATFORMS, type PlatformId } from '../platform/profiles';
import { TEXT_SIZES, type Settings, type TextSize } from '../store/settings';
import type { SoundCheck, Speaker } from '../voice/speaker';
import { PRAISE_LINE } from '../coach/lines';

/** what the test says in the device's own voice */
const DEVICE_TEST_LINE = "And this is the phone's own voice.";

function checkText(c: SoundCheck): string {
  const part = (name: string, r: string) => (r === 'ok' ? `${name}: played` : r === 'none' ? `${name}: not available here` : `${name}: did not play (${r})`);
  return `${part('Recorded voice', c.recorded)}. ${part("Phone's voice", c.device)}. If you heard nothing, check the volume and, on an iPhone, the silent switch on its side.`;
}

const SIZE_NAMES: Record<TextSize, string> = { large: 'Large', larger: 'Larger', largest: 'Largest' };

export interface SettingsScreenProps {
  settings: Settings;
  doneCount: number;
  onChange: (s: Settings) => void;
  onReset: () => void;
  onBack: () => void;
  speaker: Speaker;
}

export function SettingsScreen({ settings, doneCount, onChange, onReset, onBack, speaker }: SettingsScreenProps) {
  const [confirming, setConfirming] = useState(false);
  const [check, setCheck] = useState<string | null>(null);
  function testSound() {
    speaker.unlock(); // inside the tap
    setCheck('Playing…');
    void speaker.test(PRAISE_LINE, DEVICE_TEST_LINE).then((c) => setCheck(checkText(c)));
  }
  return (
    <main class="settings">
      <button class="button button-quiet" type="button" onClick={onBack}>
        <ChevronLeft size={24} aria-hidden /> Home
      </button>
      <h1>Settings</h1>

      <fieldset class="choice">
        <legend>Practise on</legend>
        {(Object.keys(PLATFORMS) as PlatformId[]).map((id) => (
          <label class="choice-option" key={id}>
            <input
              type="radio"
              name="platform"
              value={id}
              checked={settings.platform === id}
              onChange={() => onChange({ ...settings, platform: id })}
            />
            <span>{PLATFORMS[id].label}</span>
          </label>
        ))}
      </fieldset>

      <fieldset class="choice">
        <legend>Text size</legend>
        {TEXT_SIZES.map((size) => (
          <label class="choice-option" key={size} data-size={size}>
            <input
              type="radio"
              name="text-size"
              value={size}
              checked={settings.textSize === size}
              onChange={() => onChange({ ...settings, textSize: size })}
            />
            <span>{SIZE_NAMES[size]}</span>
          </label>
        ))}
      </fieldset>

      <fieldset class="choice">
        <legend>Voice</legend>
        <label class="choice-option">
          <input
            type="checkbox"
            name="auto-read"
            data-testid="auto-read"
            checked={settings.autoRead}
            onChange={(e) => onChange({ ...settings, autoRead: (e.target as HTMLInputElement).checked })}
          />
          <span>Read instructions aloud by themselves</span>
        </label>
        <p class="small">Without this, tap “Read aloud” to hear an instruction.</p>
        <button class="button" type="button" data-testid="test-sound" onClick={testSound}>
          <Volume2 size={22} aria-hidden /> Test sound
        </button>
        {check && (
          <p class="small" data-testid="sound-check" aria-live="polite">
            {check}
          </p>
        )}
      </fieldset>

      <section class="reset">
        <h2>Start over</h2>
        {doneCount === 0 ? (
          <p>No lessons finished yet.</p>
        ) : confirming ? (
          <div class="confirm" role="group" aria-label="Confirm starting over">
            <p>Forget the {doneCount} finished {doneCount === 1 ? 'lesson' : 'lessons'}?</p>
            <button
              class="button button-danger"
              type="button"
              onClick={() => {
                onReset();
                setConfirming(false);
              }}
            >
              Yes, forget {doneCount}
            </button>
            <button class="button" type="button" onClick={() => setConfirming(false)}>
              Keep them
            </button>
          </div>
        ) : (
          <button class="button" type="button" onClick={() => setConfirming(true)}>
            Forget finished lessons
          </button>
        )}
      </section>
    </main>
  );
}
