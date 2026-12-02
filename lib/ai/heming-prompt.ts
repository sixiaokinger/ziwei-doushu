import type { ZiweiChart } from '../ziwei/types';
import type { Message } from './types';
import { chartToPrompt } from './chart-prompt';
import { buildContext } from './context';
import { retrieve } from './retrieval';

const DEFAULT_QUESTION = '请做整体合盘分析';
// HEMING_METHODOLOGY 的受控摘要；详细资料仍由 retrieve 提供。
const HEMING_RULES = `【合盘分析要求】
同时分析甲乙双方，不混淆宫位归属，不预设双方是伴侣。
参考合盘五步法：命宫、身宫与福德宫基础；夫妻宫与对方命宫互参；太阳太阴状态；四化双向影响；大限同步情况。
感情分析须夫妻宫与福德宫联参；合作问题重点看官禄、交友、兄弟与福德宫。
仅在提供的数据可核实且资料支持时解释飞化与运限，不推造跨盘飞化或精确婚期。
先给契合与分歧的结论，再给具体相处建议；将传统断语表述为条件与倾向。`;

export function buildHemingMessages(o: {
  chartA: ZiweiChart;
  chartB: ZiweiChart;
  nameA?: string;
  nameB?: string;
  question?: string;
  previousAnalysis?: string;
  previousQuestion?: string;
}): Message[] {
  const question = o.question?.trim() || DEFAULT_QUESTION;
  const references = [
    ...new Map(
      [o.chartA, o.chartB]
        .flatMap((chart) => retrieve(`合盘 ${question}`, chart, undefined, 3000, 4))
        .map((r) => [r.id, r]),
    ).values(),
  ];
  const messages = buildContext({
    chart: `【甲方】${o.nameA ? `姓名：${o.nameA}\n` : '\n'}${chartToPrompt(o.chartA)}\n\n【乙方】${o.nameB ? `姓名：${o.nameB}\n` : '\n'}${chartToPrompt(o.chartB)}`,
    mode: 'history',
    history:
      o.question?.trim() && o.previousAnalysis?.trim()
        ? [
            { role: 'user', content: o.previousQuestion || DEFAULT_QUESTION },
            { role: 'assistant', content: o.previousAnalysis },
          ]
        : [],
    historyLimit: 2,
    question,
    references,
  });
  messages[0].content += '\n\n' + HEMING_RULES;
  return messages;
}
