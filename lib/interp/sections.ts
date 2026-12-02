export interface InterpSection { title: string; body: string; primary: boolean }
export function parseInterpSections(markdown: string): InterpSection[] {
  const result: InterpSection[] = [];
  for (const line of markdown.split('\n')) {
    const match = line.match(/^\s*\*\*【(.+?)】\*\*\s*(.*)$/) ?? line.match(/^#{2,3}\s+(.+?)\s*$/);
    if (match) {
      const title = match[1];
      result.push({ title, body: match[2] ?? '', primary: /总览|一句话定调|核心论断/.test(title) });
    } else {
      if (!result.length) result.push({ title: '其他', body: '', primary: false });
      const section = result[result.length - 1];
      section.body += (section.body ? '\n' : '') + line;
    }
  }
  return result.filter(s => s.body.trim() || s.title !== '其他');
}
