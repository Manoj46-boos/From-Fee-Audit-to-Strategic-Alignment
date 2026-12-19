/**
 * scripts/tts-node.mjs — generate the film's full voiceover in Node,
 * offline of the browser: the same Edge neural TTS, the same cache format,
 * the same voStyle rate/pitch deltas as the studio's /api/tts route.
 *
 *   node scripts/tts-node.mjs [--voice en-GB-RyanNeural] [--only 0-0]
 *
 * Output: .render-assets/tts/<key>.mp3 + <key>.json  (key = sha1 24 hex)
 */
import path from 'node:path';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { EdgeTTS } from '@andresaya/edge-tts';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
const CACHE = path.join(REPO, '.render-assets', 'tts');
fs.mkdirSync(CACHE, { recursive: true });

// one-time engine compile (script-data + easing only)
if (!fs.existsSync(path.join(BUILD, 'script-data.js'))) {
  const files = ['theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'collision', 'scene-context', 'scene-props',
    'particles', 'stage', 'composition', 'scale-law', 'perception', 'stickman', 'stickman-v2',
    'charts', 'textfx', 'scenes-suite', 'scenes-audit', 'analytics', 'script-data', 'timeline',
    'director', 'thumbnail', 'shorts']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}
globalThis.document = { createElement: () => null };
globalThis.OffscreenCanvas = class { constructor() {} };
const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));

const VO_STYLE_DELTAS = {
  neutral: { rate: 0, pitch: 0 },
  calm: { rate: -6, pitch: 0 },
  urgent: { rate: 6, pitch: 1 },
  reveal: { rate: -10, pitch: -2 },
  quote: { rate: -2, pitch: 3 },
};

function unescapeXml(s) {
  return s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function lineKey(voice, rate, pitch, text) {
  return createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
}

const args = process.argv.slice(2);
const argOf = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const BASE_VOICE = argOf('--voice', 'en-GB-RyanNeural');
const BASE_RATE = -4;
const BASE_PITCH = 0;
const ONLY = argOf('--only', null); // e.g. "0-1" restricts to one beat

const chunks = [];
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    if (ONLY && `${ci}-${bi}` !== ONLY) return;
    const style = VO_STYLE_DELTAS[beat.voStyle ?? 'neutral'] ?? VO_STYLE_DELTAS.neutral;
    splitSentences(beat.vo).forEach((text, si) => {
      chunks.push({
        id: `${ci}-${bi}-${si}`,
        text,
        voice: beat.voice ?? BASE_VOICE,
        rate: BASE_RATE + (style.rate ?? 0),
        pitch: BASE_PITCH + (style.pitch ?? 0),
      });
    });
  });
});

console.log(`${chunks.length} lines · base voice ${BASE_VOICE}`);
let done = 0;
let fails = 0;
const results = [];
const CONC = 5;

async function synthOne(tts, line) {
  const key = lineKey(line.voice, line.rate, line.pitch, line.text);
  const jsonPath = path.join(CACHE, `${key}.json`);
  if (fs.existsSync(jsonPath)) {
    return { ...JSON.parse(fs.readFileSync(jsonPath, 'utf-8')), key, cached: true };
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await tts.generate(line.text, line.voice, {
        rate: line.rate,
        pitch: line.pitch,
        volume: 0,
        outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
        timeout: 90000,
      });
      const audio = Buffer.from(r.audio);
      if (audio.length < 512) throw new Error('audio too small');
      const words = (r.wordBoundaries || []).map((wb) => ({
        t: Math.round(wb.offset / 10000),
        d: Math.round(wb.duration / 10000),
        w: unescapeXml(String(wb.text ?? '')),
      }));
      fs.writeFileSync(path.join(CACHE, `${key}.mp3`), audio);
      const record = { id: line.id, estDuration: r.duration ?? 0, words, text: line.text, voice: line.voice, rate: line.rate };
      fs.writeFileSync(jsonPath, JSON.stringify(record));
      return { ...record, key, cached: false };
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise((res) => setTimeout(res, 600 * (attempt + 1)));
    }
  }
}

async function worker(slot) {
  const tts = new EdgeTTS();
  while (true) {
    const i = cursor++;
    if (i >= chunks.length) return;
    const line = chunks[i];
    try {
      const res = await synthOne(tts, line);
      results.push(res);
    } catch (e) {
      fails++;
      console.error(`FAIL ${line.id}: ${String(e.message).slice(0, 100)}`);
    }
    done++;
    if (done % 10 === 0 || done === chunks.length) {
      process.stdout.write(`\r  ${done}/${chunks.length} (${fails} failed)   `);
    }
  }
}

let cursor = 0;
await Promise.all(Array.from({ length: CONC }, (_, s) => worker(s)));
console.log(`\ndone: ${results.length} ok · ${fails} failed`);
fs.writeFileSync(path.join(REPO, '.render-assets', 'tts-manifest.json'),
  JSON.stringify(results.map((r) => ({ id: r.id, key: r.key, estDuration: r.estDuration, words: r.words })), null, 1));
