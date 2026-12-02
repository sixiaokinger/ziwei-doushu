// Generate the final light/dark contact sheet and check platform invariants.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const icons = path.join(root, 'src-tauri/icons');
const res = path.join(root, 'src-tauri/gen/android/app/src/main/res');
const read = async p => sharp(await fs.readFile(p));
const ios = [];
for (const name of await fs.readdir(path.join(icons, 'ios'))) {
  if (!name.endsWith('.png')) continue;
  const file = path.join(icons, 'ios', name);
  const meta = await (await read(file)).metadata();
  assert.equal(meta.hasAlpha, false, `${name}: iOS must be opaque RGB`);
  ios.push({file, width: meta.width});
}
ios.sort((a,b) => b.width - a.width);
assert.equal(ios[0].width, 1024);
const fg = await fs.readFile(path.join(res, 'mipmap-xxxhdpi/ic_launcher_foreground.png'));
const bg = await fs.readFile(path.join(res, 'mipmap-xxxhdpi/ic_launcher_background.png'));
const meta = await sharp(fg).metadata();
// Android's guaranteed safe circle has diameter 66dp on its 108dp layers.
const raw = await sharp(fg).ensureAlpha().raw().toBuffer();
let maxRadius = 0;
for (let y=0; y<meta.height; y++) for (let x=0; x<meta.width; x++) {
  const i=(y*meta.width+x)*4;
  if (raw[i+3]>128 && raw[i]>140 && raw[i+1]>110 && raw[i+2]>160)
    maxRadius=Math.max(maxRadius, Math.hypot(x-meta.width/2,y-meta.height/2));
}
assert(maxRadius < meta.width*33/108, 'Arc highlight outside adaptive safe circle');
const visible = Math.round(meta.width*72/108);
const offset = Math.floor((meta.width-visible)/2);
const composed = await sharp(bg).resize(meta.width,meta.height).composite([{input:fg}]).png().toBuffer();
const circle = Buffer.from(`<svg width="${visible}" height="${visible}"><circle cx="${visible/2}" cy="${visible/2}" r="${visible/2}" fill="white"/></svg>`);
const cropped = await sharp(composed).extract({left:offset,top:offset,width:visible,height:visible}).png().toBuffer();
const adaptive = await sharp(cropped).composite([{input:circle,blend:'dest-in'}]).png().toBuffer();
const targets = [
  ['32x32.png (native)', await fs.readFile(path.join(icons,'32x32.png')),32],
  ['128x128.png', await fs.readFile(path.join(icons,'128x128.png')),128],
  ['icon.png (1024)', await fs.readFile(path.join(icons,'icon.png')),200],
  ['iOS 1024 (opaque)', await fs.readFile(ios[0].file),200],
  ['Android round xxxhdpi', await fs.readFile(path.join(res,'mipmap-xxxhdpi/ic_launcher_round.png')),192],
  ['Adaptive circular mask', adaptive,200],
];
const layers=[];
for (let row=0;row<2;row++) {
  const background = row ? '#171420' : '#f3f1f8';
  const color = row ? '#eee9ff' : '#24193e';
  layers.push({input:Buffer.from(`<svg width="1560" height="330"><rect width="1560" height="330" fill="${background}"/><text x="16" y="25" fill="${color}" font-family="sans-serif" font-size="15">${row?'DARK':'LIGHT'} BACKGROUND</text></svg>`),left:0,top:row*330});
  for (let col=0;col<targets.length;col++) {
    const [label,input,size]=targets[col];
    layers.push({input:Buffer.from(`<svg width="260" height="32"><text x="12" y="22" font-family="sans-serif" font-size="14" fill="${color}">${label}</text></svg>`),left:col*260,top:row*330+40});
    layers.push({input:await sharp(input).resize(size,size).png().toBuffer(),left:col*260+Math.floor((260-size)/2),top:row*330+85+Math.floor((200-size)/2)});
  }
}
await sharp({create:{width:1560,height:660,channels:4,background:'#00000000'}}).composite(layers).png().toFile(path.join(here,'preview.png'));
for (const file of ['32x32.png','128x128.png','icon.png']) {
  const {data,info}=await (await read(path.join(icons,file))).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(data[3],0, `${file}: transparent corner`);
  assert.equal(data[(Math.floor(info.height/2)*info.width+Math.floor(info.width/2))*4+3],255);
}
console.log(`PASS: ${ios.length} opaque iOS icons; transparent desktop corners; adaptive highlights radius ${maxRadius.toFixed(1)} < safe ${(meta.width*33/108).toFixed(1)}; light/dark preview written.`);
