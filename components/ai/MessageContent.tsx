'use client';

import { memo, useMemo } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ChatTurn } from '@/lib/ai/types';

type MarkdownNode = { type: string; value?: string; url?: string; children?: MarkdownNode[] };

export default memo(function MessageContent({
  turn,
  onReference,
}: {
  turn: ChatTurn;
  onReference: (turn: ChatTurn, id: string) => void;
}) {
  const { answer: text, references } = turn;
  const citations = useMemo(
    () =>
      function referenceLinks() {
        return (tree: MarkdownNode) => {
          function visit(node: MarkdownNode) {
            if (!node.children || node.type === 'link') return;
            node.children = node.children.flatMap((child) => {
              if (child.type !== 'text' || !child.value) {
                visit(child);
                return [child];
              }
              const parts: MarkdownNode[] = [];
              let start = 0;
              for (const match of child.value.matchAll(/\[(R\d+)\]/g)) {
                const index = references.findIndex((r) => r.id === match[1]);
                if (index < 0) continue;
                parts.push({ type: 'text', value: child.value.slice(start, match.index) });
                parts.push({
                  type: 'link',
                  url: `#reference-${match[1]}`,
                  children: [{ type: 'text', value: String(index + 1) }],
                });
                start = match.index! + match[0].length;
              }
              parts.push({ type: 'text', value: child.value.slice(start) });
              return parts;
            });
          }
          visit(tree);
        };
      },
    [references],
  );
  return (
    <div className="ai-markdown">
      <Markdown
        remarkPlugins={[remarkGfm, citations]}
        components={{
          a: ({ href, children }) =>
            href?.startsWith('#reference-') ? (
              <button
                type="button"
                className="ai-citation"
                aria-label={`查看资料 ${children}`}
                onClick={() => onReference(turn, href.slice(11))}
              >
                {children}
              </button>
            ) : (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
});
