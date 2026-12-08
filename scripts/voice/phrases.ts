/**
 * Print every fixed line tapwise speaks (spoken text, one JSON array) for the voice renderer.
 * Run with `npm run voice:phrases`; `npm run voice` runs it and then renders the clips.
 */
import { fixedPhrases } from '../../src/voice/phrases';
import { LESSONS } from '../../src/lessons/builtin';
import { PLATFORMS } from '../../src/platform/profiles';

process.stdout.write(JSON.stringify(fixedPhrases({ lessons: LESSONS }, Object.values(PLATFORMS)), null, 1) + '\n');
