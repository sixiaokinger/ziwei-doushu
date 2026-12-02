// Run from any directory: node design/icon/generate.mjs
// Tauri generates desktop + Android; iOS is replaced from the opaque original.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const icons = path.join(root, 'src-tauri/icons');
const staging = await fs.mkdtemp(path.join(os.tmpdir(), 'ziwei-icons-'));
const res = path.join(root, 'src-tauri/gen/android/app/src/main/res');
const source = path.join(here, 'app-icon.png');
const manifest = JSON.parse(await fs.readFile(path.join(here, 'icon-manifest.json'), 'utf8'));
const svg = body => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">${body}</svg>`);
const mask = svg('<rect x="100" y="100" width="824" height="824" rx="185" fill="white"/>');
const tile = await sharp(source).resize(824, 824).png().toBuffer();
await sharp({create: {width: 1024, height: 1024, channels: 4, background: '#00000000'}})
  .composite([{input: tile, left: 100, top: 100}]).png().toFile(path.join(here, 'desktop-unmasked.tmp.png'));
await sharp(path.join(here, 'desktop-unmasked.tmp.png')).composite([{input: mask, blend: 'dest-in'}])
  .png().toFile(path.join(here, 'desktop-source.png'));
await fs.unlink(path.join(here, 'desktop-unmasked.tmp.png'));
// Match the source's diagonal purple gradient. The full-square source is an
// allowed foreground: at 85%, its 650px ring fits Android's 66/108 safe circle.
await sharp(svg('<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#321080"/><stop offset=".5" stop-color="#4B16BF"/><stop offset="1" stop-color="#210968"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#g)"/>'))
  .png().toFile(path.join(here, manifest.android_bg));
await fs.mkdir(staging, {recursive: true});
execFileSync(process.execPath, [path.join(root, 'node_modules/@tauri-apps/cli/tauri.js'), 'icon', path.join(here, 'icon-manifest.json'), '--output', staging], {cwd: root, stdio: 'inherit'});
async function install(from, to) {
  await fs.mkdir(path.dirname(to), {recursive: true});
  await fs.copyFile(from, `${to}.tmp`);
  await fs.rename(`${to}.tmp`, to);
}
async function writeAtomic(to, data) {
  await fs.writeFile(`${to}.tmp`, data);
  await fs.rename(`${to}.tmp`, to);
}
async function writeImage(image, to) {
  await writeAtomic(to, await image.png().toBuffer());
}
async function copyTree(from, to) {
  for (const entry of await fs.readdir(from, {withFileTypes: true})) {
    if (entry.isDirectory()) await copyTree(path.join(from, entry.name), path.join(to, entry.name));
    else await install(path.join(from, entry.name), path.join(to, entry.name));
  }
}
for (const entry of await fs.readdir(staging, {withFileTypes: true})) {
  if (entry.isFile()) await install(path.join(staging, entry.name), path.join(icons, entry.name));
}
await copyTree(path.join(staging, 'ios'), path.join(icons, 'ios'));
await copyTree(path.join(staging, 'android'), res);
// Tauri's foreground scale controls legacy composition, while the adaptive
// layer itself still needs explicit padding inside its 108dp canvas.
for (const density of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
  const target = path.join(res, `mipmap-${density}/ic_launcher_foreground.png`);
  const {width} = await sharp(await fs.readFile(target)).metadata();
  const size = Math.round(width * manifest.android_fg_scale / 100);
  const input = await sharp(await fs.readFile(source)).resize(size,size).png().toBuffer();
  await writeImage(sharp({create:{width,height:width,channels:4,background:'#00000000'}})
    .composite([{input,left:Math.floor((width-size)/2),top:Math.floor((width-size)/2)}]), target);
  // Legacy launchers have no separate mask/background composition. Fill them
  // from the original to avoid a visible square foreground inside the circle.
  const legacy = path.join(res, `mipmap-${density}/ic_launcher.png`);
  const {width: legacySize} = await sharp(await fs.readFile(legacy)).metadata();
  const full = await sharp(await fs.readFile(source)).resize(legacySize,legacySize).png().toBuffer();
  await writeAtomic(legacy, full);
  const roundMask = Buffer.from(`<svg width="${legacySize}" height="${legacySize}"><circle cx="${legacySize/2}" cy="${legacySize/2}" r="${legacySize/2}" fill="white"/></svg>`);
  await writeImage(sharp(full).composite([{input:roundMask,blend:'dest-in'}]), path.join(res, `mipmap-${density}/ic_launcher_round.png`));
}
for (const name of await fs.readdir(path.join(icons, 'ios'))) {
  if (!name.endsWith('.png')) continue;
  const target = path.join(icons, 'ios', name);
  const {width, height} = await sharp(await fs.readFile(target)).metadata();
  await writeImage(sharp(await fs.readFile(source)).resize(width, height).removeAlpha(), target);
}
// Include any supplementary PNG left by a previous generation (e.g. 64x64).
for (const name of await fs.readdir(icons)) {
  if (!name.endsWith('.png')) continue;
  const target = path.join(icons, name);
  const {width, height} = await sharp(await fs.readFile(target)).metadata();
  await writeImage(sharp(await fs.readFile(path.join(here, 'desktop-source.png'))).resize(width, height), target);
}
await writeImage(sharp(await fs.readFile(path.join(here, 'desktop-source.png'))).resize(512), path.join(root, 'app/icon.png'));
// Remove the old Android Studio vector via a bitmap alias to the new mipmap.
await writeAtomic(path.join(res, 'drawable-v24/ic_launcher_foreground.xml'), `<?xml version="1.0" encoding="utf-8"?>
<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@mipmap/ic_launcher_foreground" android:gravity="fill" />\n`);
await writeAtomic(path.join(res, 'drawable/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <gradient android:angle="315" android:startColor="#321080" android:centerColor="#4B16BF" android:endColor="#210968" />
</shape>\n`);
await fs.mkdir(path.join(res, 'mipmap-anydpi-v26'), {recursive: true});
for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
  await writeAtomic(path.join(res, 'mipmap-anydpi-v26', name), `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@mipmap/ic_launcher_background"/>
  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>\n`);
}
console.log('Generated desktop, opaque iOS, adaptive Android and web icons.');
if (path.dirname(path.resolve(staging)) !== path.resolve(os.tmpdir()) || !path.basename(staging).startsWith('ziwei-icons-')) {
  throw new Error('Unexpected staging directory; refusing cleanup');
}
await fs.rm(staging, {recursive:true,force:true});
