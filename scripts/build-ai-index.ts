import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { format } from 'prettier';
import { ALL_BOOKS } from '../lib/classics';
import * as heming from '../lib/ziwei/heming-knowledge';
import type { Reference } from '../lib/ai/types';
const rows: Reference[] = [];
const vocabulary =
  '紫微 天机 太阳 武曲 天同 廉贞 天府 太阴 贪狼 巨门 天相 天梁 七杀 破军 左辅 右弼 文昌 文曲 天魁 天钺 擎羊 陀罗 火星 铃星 地空 地劫 禄存 天马 命宫 身宫 夫妻 财帛 官禄 迁移 福德 疾厄 子女 田宅 父母 兄弟 仆役 禄 权 科 忌 事业 婚姻 财运 健康 空宫 三方 四正 大限 流年'.split(
    ' ',
  );
function add(source: string, text: string) {
  if (!text.trim()) return;
  rows.push({
    id: `R${String(rows.length + 1).padStart(5, '0')}`,
    source,
    text: text.trim(),
    tags: vocabulary.filter((t) => (source + text).includes(t)),
  });
}
for (const line of readFileSync('docs/tianji-ziwei/entries.jsonl', 'utf8')
  .split(/\r?\n/)
  .filter(Boolean)) {
  const e = JSON.parse(line);
  add(
    `天纪 ${e.book} 第${e.part}集 ${e.t_hms} ${e.h2}/${e.h3}`,
    [e.quote, e.note].filter(Boolean).join('\n'),
  );
}
for (const b of ALL_BOOKS)
  for (const c of b.chapters)
    for (const p of c.paragraphs)
      add(
        `库内整理《${b.title}》${c.title} ${p.id}`,
        [p.text, p.translation, p.niNote].filter(Boolean).join('\n'),
      );
function walk(dir: string) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith('.md')) {
      const lines = readFileSync(p, 'utf8').split(/\r?\n/);
      let heading = '';
      let chunk = '';
      let start = 1;
      const flush = () => {
        add(`${p.replaceAll('\\', '/')} L${start} ${heading}`, chunk);
        chunk = '';
      };
      lines.forEach((line, i) => {
        if (/^#{1,4} /.test(line)) {
          flush();
          heading = line;
          start = i + 1;
        }
        if (chunk.length + line.length > 1000) {
          flush();
          start = i + 1;
        }
        chunk += line + '\n';
      });
      flush();
    }
  }
}
walk('research/nishi-video-reading/康奈尔笔记');
for (const [key, value] of Object.entries(heming)) {
  if (typeof value === 'string')
    value
      .split(/\n(?=###)/)
      .forEach((t, i) => add(`heming-knowledge.ts ${key} 第${i + 1}节（库内汇编，非原典核验）`, t));
  else
    for (const [k, v] of Object.entries(value))
      add(
        `heming-knowledge.ts ${key}/${k}（库内汇编，非原典核验）`,
        typeof v === 'string'
          ? v
          : Object.entries(v)
              .map(([a, b]) => `${a}: ${b}`)
              .join('\n'),
      );
}
for (const file of readdirSync('lib/ziwei').filter((f) => /^patterns.*\.ts$/.test(f))) {
  const sf = ts.createSourceFile(
    file,
    readFileSync(`lib/ziwei/${file}`, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  function visit(node: ts.Node) {
    if (ts.isObjectLiteralExpression(node)) {
      const values: Record<string, string> = {};
      for (const p of node.properties)
        if (ts.isPropertyAssignment(p)) {
          const strings: string[] = [];
          function collect(n: ts.Node) {
            if (ts.isStringLiteralLike(n)) strings.push(n.text);
            else ts.forEachChild(n, collect);
          }
          collect(p.initializer);
          values[p.name.getText(sf)] = strings.join('；');
        }
      if (values.name && values.description) {
        vocabulary.push(...values.name.split('；'));
        add(
          `${file}:${sf.getLineAndCharacterOfPosition(node.pos).line + 1} ${values.source || '库内格局规则说明'}`,
          `${values.name}\n${values.description}\n${values.conditions || ''}`,
        );
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
}
for (const row of rows)
  row.tags = [...new Set(vocabulary)].filter((tag) => (row.source + row.text).includes(tag));
void format(JSON.stringify(rows), { parser: 'json' }).then((output) => {
  writeFileSync('lib/ai/reference-index.json', output);
  console.log(`AI 离线索引：${rows.length} 条，五类来源已收录`);
});
