import { build } from 'esbuild';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = '/home/user/present-studio';
const dir = await mkdtemp(path.join(tmpdir(), 'rep-'));
const entry = path.join(dir, 'e.mjs');
await writeFile(entry, `export * from ${JSON.stringify(path.join(root,'packages/fa-tts/src/index.ts'))};`);
const out = path.join(dir, 'b.mjs');
await build({entryPoints:[entry], outfile: out, bundle:true, format:'esm', platform:'node', logLevel:'silent'});
const t = await import(pathToFileURL(out).href);
for (const s of ['سلام', '٠', 'خوب']) {
  const p = t.prepareForSpeech(s);
  console.log(JSON.stringify(s), '→', JSON.stringify(p), [...p].map(c=>c.codePointAt(0).toString(16)).join(' '));
}
