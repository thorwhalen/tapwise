/**
 * Settings: which phone the practice phone imitates, how large the text is, and starting over.
 */
import { useState } from 'preact/hooks';
import { ChevronLeft } from 'lucide-preact';
import { PLATFORMS, type PlatformId } from '../platform/profiles';
import { TEXT_SIZES, type Settings, type TextSize } from '../store/settings';

const SIZE_NAMES: Record<TextSize, string> = { large: 'Large', larger: 'Larger', largest: 'Largest' };

export interface SettingsScreenProps {
  settings: Settings;
  doneCount: number;
  onChange: (s: Settings) => void;
  onReset: () => void;
  onBack: () => void;
}

export function SettingsScreen({ settings, doneCount, onChange, onReset, onBack }: SettingsScreenProps) {
  const [confirming, setConfirming] = useState(false);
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
            <span>{id === 'ios' ? 'an iPhone' : 'an Android phone'}</span>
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
