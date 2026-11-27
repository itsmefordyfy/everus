// Draws each of Evy's poses with Gemini (gemini-3.1-flash-image), from the official sheet the owner approved on
// 2026-11-23 (assets/brand/evy-official.jpg), so every pose is the same character. Each pose is one Evy on a plain
// white background; scripts/evy/evy-cut.py then lifts her out and writes assets/images/evy/<pose>.webp.
//
// Costs money on the owner's Gemini key (about $0.07 a picture at 1K, November 2026), so it skips poses already drawn
// unless --force or named on the command line.
//
// usage: node scripts/evy/generate-poses.mjs <out-dir> [pose ...] [--force]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const MODEL = 'gemini-3.1-flash-image';
const REFERENCE = join(ROOT, 'assets/brand/evy-official.jpg');

const CHARACTER = `Use the bunny from the reference image exactly: the same character, proportions, soft flat 2D storybook style,
thin warm burgundy-brown outline, ivory fur, dusty rose inner ears and nose, soft rose cheeks, small dark eyes with a
tiny highlight, the small burgundy ribbon bow at her neck. Her LEFT ear stands up and her RIGHT ear always folds over at
the tip, unless the pose says her ears are lowered. Colours only from the reference (ivory, cream, dusty rose, blush,
burgundy, a little warm grey; gold only where a prop says so).
Draw ONE bunny only, whole body fully inside the picture with space around her, centred, on a plain flat pure white
background. No shadow on the ground, no text, no letters, no numbers, no labels, no frame, no border, no extra hearts
or sparkles unless the pose asks for them.`;

const HEAD = 'Only her head: the round head with both ears and her face, nothing below the chin (no neck, no bow, no body, no paws), facing the viewer. ';

// pose: what she does. Keys are the app's EvyPose names (src/components/evy.tsx).
const POSES = {
  hero: 'Sitting, facing the viewer, paws resting on her lap, a gentle content closed-mouth smile, eyes open. Exactly like the large bunny on the left of the reference.',
  profile: 'A head-and-shoulders portrait only (from the top of her ears down to her bow), turned slightly to the side, a warm happy smile with eyes softly closed in joy.',
  happy: 'Sitting, a happy smile with eyes closed in two gentle upward curves, paws on her lap.',
  excited: 'Sitting up tall, eyes wide open and bright, mouth open in delight, both paws raised near her cheeks.',
  'in-love': 'Sitting, eyes softly closed, rosy cheeks, hugging one small dusty rose heart to her chest with both paws.',
  cheerful: 'Sitting, winking with one eye, a small smile, waving one paw hello.',
  surprised: 'Sitting, eyes wide open, a small round "o" mouth, both ears standing straight up in surprise (the right one still folded at the tip), paws raised a little.',
  thinking: 'Sitting, one paw touching her chin, eyes looking up and to the side, a small thoughtful mouth, head tilted a little.',
  sleepy: 'Sitting, eyes closed, both ears relaxed and lowered to the sides, a tiny yawn, paws on her lap.',
  sorry: 'Sitting, apologetic: both ears lowered back, worried eyebrows, a small wobbly mouth, paws held together in front of her chest.',
  listening: 'Sitting, listening kindly: head tilted to one side, soft gentle eyes, a small warm smile, paws held together in front of her.',
  question: 'Sitting, curious and smiling, holding up a small cream card with a dusty rose speech bubble drawn on it.',
  milestone: 'Sitting behind a small round cream cake with dusty rose icing and one lit candle, smiling with eyes closed happily.',
  memories: 'Sitting, smiling, holding a small burgundy vintage camera up with both paws.',
  'date-plans': 'Sitting, smiling, holding an unfolded small cream paper map with a dusty rose location pin on it.',
  'love-notes': 'Sitting, smiling with eyes closed, holding a cream envelope sealed with one small dusty rose heart.',
  anniversary: 'Sitting, happy, holding a small burgundy gift box tied with a dusty rose ribbon.',
  'bucket-list': 'Sitting, excited smile, small round burgundy sunglasses pushed up on her head, a small burgundy travel suitcase beside her.',
  'time-capsule': 'Sitting, gentle smile, holding a small glass jar with a soft warm golden glow inside it.',
  challenges: 'Sitting, determined happy face, wearing a small burgundy sweatband on her head, one paw raised in a little fist.',
  reminders: 'Sitting, smiling, holding a small golden bell in one paw.',
  default: 'Sitting, facing the viewer, a gentle smile, waving one paw hello.',
  standing: 'Standing upright on her two feet, facing the viewer, smiling, one paw waving.',
  flying: 'Jumping joyfully in mid-air, both arms up, mouth open in a happy laugh, ears lifted by the jump, feet off the ground.',
  // Head only (owner, 2026-11-23: "a head version only for some parts"): avatars, small cards, list rows.
  'head-content': HEAD + 'A gentle content closed-mouth smile, eyes open, looking at the viewer.',
  'head-happy': HEAD + 'A happy smile, eyes closed in two gentle upward curves.',
  'head-love': HEAD + 'Eyes softly closed, extra rosy cheeks, a tender smile, one tiny dusty rose heart floating beside her head.',
  'head-excited': HEAD + 'Eyes wide open and bright, mouth open in delight.',
  'head-wink': HEAD + 'Winking with one eye, a small playful smile.',
  'head-surprised': HEAD + 'Eyes wide open, a small round "o" mouth, both ears up (the right one still folded at the tip).',
  'head-thinking': HEAD + 'Eyes looking up and to the side, a small thoughtful mouth, head tilted a little.',
  'head-listening': HEAD + 'Head tilted to one side, soft gentle eyes, a small warm smile.',
  'head-sorry': HEAD + 'Both ears lowered back, worried eyebrows, a small wobbly mouth.',
  'head-sleepy': HEAD + 'Eyes closed, both ears relaxed and lowered to the sides, a tiny yawn.',
};

const args = process.argv.slice(2);
const force = args.includes('--force');
const [outDir, ...named] = args.filter((a) => a !== '--force');
if (!outDir) {
  console.error('usage: node scripts/evy/generate-poses.mjs <out-dir> [pose ...] [--force]');
  process.exit(2);
}
const unknown = named.filter((n) => !(n in POSES));
if (unknown.length) {
  console.error(`unknown pose(s): ${unknown.join(', ')}`);
  process.exit(2);
}
const key = readFileSync(join(ROOT, '.env'), 'utf8').match(/^GEMINI_API_KEY=["']?([^"'\n]+)/m)?.[1];
if (!key) {
  console.error('GEMINI_API_KEY is not in .env');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
const reference = readFileSync(REFERENCE).toString('base64');
const todo = (named.length ? named : Object.keys(POSES)).filter((n) => force || named.length || !existsSync(join(outDir, `${n}.jpg`)));

async function draw(name) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [
        { inlineData: { mimeType: 'image/jpeg', data: reference } },
        { text: `${CHARACTER}\n\nPose: ${POSES[name]}` },
      ] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '1K' } },
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${json.error?.message ?? ''}`);
  const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part) throw new Error('no image in the reply');
  writeFileSync(join(outDir, `${name}.jpg`), Buffer.from(part.inlineData.data, 'base64'));
}

// Four at a time: fast, and well inside the key's rate limit.
let next = 0, failed = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < todo.length) {
    const name = todo[next++];
    try {
      await draw(name);
      console.log('drew', name);
    } catch (error) {
      failed++;
      console.error('FAILED', name, error.message);
    }
  }
}));
console.log(`${todo.length - failed} drawn, ${failed} failed`);
process.exit(failed ? 1 : 0);
