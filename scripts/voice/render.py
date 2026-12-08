"""Render tapwise's fixed lines with a natural voice, into public/voice/.

Run on the Mac with ``npm run voice`` (which first writes ``phrases.json``). It needs voxy
(the fleet's voice facade) and the ElevenLabs key in the environment as ``ELEVENLABS_API_KEY``
(private config, never in this repository or in the app).

* The voice, model and settings are in ``voice.json`` next to this file.
* Each line is kept by ``voxy.Takes``, keyed by a hash of its text, voice, model and settings:
  a line already rendered costs nothing, and a changed line (or voice) renders again.
* It writes ``public/voice/clips/<key>.mp3`` and ``public/voice/manifest.json`` (spoken text to
  clip), and removes clips no line uses any more. The app plays a clip when the manifest has one,
  and the device's own voice otherwise.

``--dry-run`` lists what would be rendered (and billed) and writes nothing.
"""

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "public" / "voice"


def main(*, dry_run: bool = False) -> None:
    from voxy.takes import Takes

    voice = json.loads((HERE / "voice.json").read_text())
    phrases = json.loads((HERE / "phrases.json").read_text())
    spec = dict(
        backend=voice["backend"],
        voice=voice["voice"],
        model=voice["model"],
        settings=voice["settings"],
    )
    takes = Takes()
    missing = takes.missing(phrases, **spec)
    print(
        f"{len(phrases)} lines, {len(missing)} to render "
        f"({sum(map(len, missing))} characters)"
    )
    if dry_run:
        print("\n".join(missing))
        return

    clips_dir = OUT / "clips"
    clips_dir.mkdir(parents=True, exist_ok=True)
    clips = {}
    for text in phrases:
        take = takes.speak(text, **spec)
        name = f"{take.key}.mp3"
        path = clips_dir / name
        if not path.exists():
            path.write_bytes(takes.audio(take))
        clips[text] = f"clips/{name}"

    used = set(clips.values())
    for old in clips_dir.glob("*.mp3"):
        if f"clips/{old.name}" not in used:
            old.unlink()  # this script's own output, for a line that no longer exists
    manifest = {
        "voice": {k: voice[k] for k in ("backend", "voice_name", "model")},
        "clips": clips,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {len(clips)} clips and {OUT.relative_to(ROOT)}/manifest.json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="list what would be rendered")
    main(dry_run=parser.parse_args().dry_run)
