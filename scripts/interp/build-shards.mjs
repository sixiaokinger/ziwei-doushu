import fs from 'node:fs';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { createHash } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { decompress } from 'fzstd';
import { fork } from 'node:child_process';

const args = process.argv.slice(2);
if (args.some((a, i) => a !== '--in' && args[i - 1] !== '--in') || (args.includes('--in') && !args[args.indexOf('--in') + 1])) throw new Error('Usage: npm run build:interp -- --in <directory>');
const input = path.resolve(args.includes('--in') ? args[args.indexOf('--in') + 1] : '.cache/interp-v4-src');
const output = path.resolve('public/interp-v4');
const base = 'https://github.com/Renhuai123/ziwei-doushu/releases/download/v4.0-13d/';
const dims = ['overview','personality','love','career','wealth','health','family','children','move','friends','home','spirit','parents'];
await fsp.mkdir(input, { recursive: true });
await fsp.mkdir(output, { recursive: true });
async function ensure(name) {
  const file = path.join(input, name);
  if (!fs.existsSync(file)) {
    const response = await fetch(base + name);
    if (!response.ok || !response.body) throw new Error(`Download ${name}: ${response.status}`);
    await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(file + '.tmp'));
    await fsp.rename(file + '.tmp', file);
  }
  return file;
}
async function hash(file) {
  const h = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}
const sums = new Map((await fsp.readFile(await ensure('SHA256SUMS.txt'), 'utf8')).trim().split(/\r?\n/).map(line => { const [sha, name] = line.trim().split(/\s+/); return [name.replace(/^\*/, ''), sha]; }));
const manifest = { contentVersion: 'ca268829f7a9', release: 'v4.0-13d', date: '2026-10-15', license: 'CC BY 4.0', attribution: '解读文本来自紫微斗数开源解读数据集 v4.0（2026-10-15，CC BY 4.0，王多鱼AI）', source: 'https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d', years: [], shards: {} };
if (!process.env.INTERP_BUILD_YEAR) {
  let next = 1950;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next <= 2026) {
      const year = next++;
      const entry = await new Promise((resolve, reject) => {
        const worker = fork(import.meta.filename, args, { env: { ...process.env, INTERP_BUILD_YEAR: String(year) }, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
        let result;
        worker.on('message', value => { result = value; });
        worker.on('error', reject);
        worker.on('exit', code => code === 0 && result ? resolve(result) : reject(new Error(`Year ${year} worker failed: ${code}`)));
      });
      manifest.shards[year] = entry;
    }
  }));
  manifest.years = Object.keys(manifest.shards).map(Number).sort((a, b) => a - b);
  await fsp.writeFile(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('Done: 77 shards + manifest; SHA256 and round-trip checks passed.');
} else for (let year = Number(process.env.INTERP_BUILD_YEAR); year <= Number(process.env.INTERP_BUILD_YEAR); year++) {
  const name = `year-${year}.jsonl.zst`;
  const file = await ensure(name);
  if (!sums.has(name) || await hash(file) !== sums.get(name)) throw new Error(`SHA256 mismatch: ${name}`);
  const dec = zlib.createZstdDecompress({ params: { [zlib.constants.ZSTD_d_windowLogMax]: 31 } });
  const stream = fs.createReadStream(file);
  stream.on('error', error => dec.destroy(error));
  const lines = readline.createInterface({ input: stream.pipe(dec), crlfDelay: Infinity });
  const paras = [], texts = [], charts = [], samples = [];
  const paraIds = new Map(), textIds = new Map();
  let n = 0;
  const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  for await (const line of lines) {
    if (!line) continue;
    const row = JSON.parse(line);
    const date = new Date(Date.UTC(year, 0, 1 + Math.floor(n / 24))).toISOString().slice(0, 10);
    const expected = `${date}-${Math.floor(n % 24 / 2)}-${n % 2 ? 'female' : 'male'}`;
    if (row.k !== expected) throw new Error(`Unexpected row: ${row.k}, expected ${expected}`);
    if (n % 997 === 0 || n === days * 24 - 1) samples.push({ index: n, c: row.c });
    for (const dim of dims) {
      const text = row.c?.[dim];
      if (typeof text !== 'string' || !text) throw new Error(`Missing ${dim}: ${row.k}`);
      let id = textIds.get(text);
      if (id === undefined) {
        id = texts.length;
        textIds.set(text, id);
        texts.push(text.split('\n\n').map(p => {
          let pid = paraIds.get(p);
          if (pid === undefined) { pid = paras.length; paraIds.set(p, pid); paras.push(p); }
          return pid;
        }));
      }
      charts.push(id);
    }
    n++;
  }
  if (n !== days * 24) throw new Error(`Incomplete year ${year}: ${n}`);
  const raw = Buffer.from(JSON.stringify({ v: 1, dims, keys0: `${year}-01-01-0-male`, n, paras, texts, charts }));
  const target = `${year}.json.zst`;
  let compressed;
  if (fs.existsSync(path.join(output, target))) {
    const prior = await fsp.readFile(path.join(output, target));
    try { if (Buffer.from(decompress(prior)).equals(raw)) compressed = prior; } catch { /* Rebuild damaged output. */ }
  }
  compressed ??= zlib.zstdCompressSync(raw, { params: { [zlib.constants.ZSTD_c_compressionLevel]: 19, [zlib.constants.ZSTD_c_windowLog]: 23 } });
  const shard = JSON.parse(new TextDecoder().decode(decompress(compressed)));
  for (const sample of samples) for (let d = 0; d < dims.length; d++) {
    const restored = shard.texts[shard.charts[sample.index * dims.length + d]].map(p => shard.paras[p]).join('\n\n');
    if (restored !== sample.c[dims[d]]) throw new Error(`Round-trip failed ${year}/${sample.index}/${dims[d]}`);
  }
  await fsp.writeFile(path.join(output, target), compressed);
  manifest.years.push(year);
  manifest.shards[year] = { file: target, sha256: createHash('sha256').update(compressed).digest('hex'), bytes: compressed.length, charts: n };
  process.send(manifest.shards[year]);
  process.disconnect();
  console.log(`${year}: ${n} charts, ${compressed.length} bytes, ${samples.length * 13} texts verified with fzstd`);
}
