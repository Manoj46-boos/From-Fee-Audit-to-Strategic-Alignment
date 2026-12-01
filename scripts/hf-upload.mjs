/**
 * scripts/hf-upload.mjs — U7 (Counsellor fix pack): push the finished film
 * (and optionally the evidence pack) to a Hugging Face dataset repo.
 *
 *   HF_TOKEN=hf_xxx node scripts/hf-upload.mjs --film film.mp4 \
 *     --repo Manoj46-boos/private-wealth-review-films \
 *     [--path films/how-to-audit-your-private-banker.mp4]
 *
 * Free tools only; runs anywhere Node 18+ runs (Kaggle included). The token
 * comes from the environment — never committed.
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const argOf = (n, d) => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};

const film = argOf('--film', 'film.mp4');
const repoId = argOf('--repo', null);
const pathInRepo = argOf('--path', 'films/how-to-audit-your-private-banker.mp4');
const token = process.env.HF_TOKEN || null;

if (!repoId) {
  console.error('usage: node scripts/hf-upload.mjs --film film.mp4 --repo <user>/<dataset>');
  process.exit(1);
}
if (!fs.existsSync(film)) {
  console.error(`film not found: ${film}`);
  process.exit(1);
}
if (!token) {
  console.error(
    'HF_TOKEN missing. Export it (export HF_TOKEN=hf_...) and re-run.\n' +
    'The upload step needs your own Hugging Face token; nothing is hardcoded here.'
  );
  process.exit(2);
}

// huggingface_hub is a Python lib; the Node side shells out to the CLI so the
// whole pipeline stays one runtime family. `pip install huggingface_hub[cli]`
// provides `hf` (or the legacy `huggingface-cli`).
const { execSync } = await import('node:child_process');
const cli = (() => {
  for (const c of ['hf', 'huggingface-cli']) {
    try { execSync(`${c} --help`, { stdio: 'ignore' }); return c; } catch { /* next */ }
  }
  return null;
})();
if (!cli) {
  console.error('huggingface_hub CLI not found. Run: pip install -U "huggingface_hub[cli]"');
  process.exit(3);
}

const url = `https://huggingface.co/datasets/${repoId}/resolve/main/${pathInRepo}`;
console.log(`uploading ${film} → ${url}`);
execSync(
  `${cli} upload ${repoId} ${film} ${pathInRepo} --repo-type dataset`,
  { stdio: 'inherit', env: { ...process.env, HF_TOKEN: token } }
);
console.log(`✓ uploaded → ${url}`);
