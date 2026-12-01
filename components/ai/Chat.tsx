'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Person } from '@/lib/archive/types';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { BRANCHES } from '@/lib/ziwei/constants';
import { getSanFangSiZheng } from '@/lib/view/chart';
import { useSettings } from '@/lib/settings/useSettings';
import { chartToPrompt } from '@/lib/ai/chart-prompt';
import { buildContext } from '@/lib/ai/context';
import { retrieve, checkCitations } from '@/lib/ai/retrieval';
import { streamChat } from '@/lib/ai/client';
import {
  listConversations,
  saveConversation,
  deleteConversation,
  newConversation,
} from '@/lib/ai/conversations';
import type { Conversation, ChatTurn, Message } from '@/lib/ai/types';
export default function Chat({
  chart,
  person,
  solarTime,
  focus = '',
  selected = chart.mingGongBranch,
}: {
  chart: ZiweiChart;
  person: Person;
  solarTime?: string;
  focus?: string;
  selected?: number;
}) {
  const { settings } = useSettings();
  const [model, setModel] = useState(settings.ai.model);
  const [mode, setMode] = useState<'single' | 'history'>('history');
  const [items, setItems] = useState<Conversation[]>([]);
  const [current, setCurrent] = useState<Conversation>();
  const [ready, setReady] = useState(false);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<ChatTurn>();
  const abort = useRef<AbortController>();
  const dialog = useRef<HTMLDialogElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const active = useRef(true);
  useEffect(() => setModel(settings.ai.model), [settings.ai.model]);
  useEffect(() => {
    active.current = true;
    listConversations(person.id)
      .then((rows) => {
        if (active.current) {
          setItems(rows);
          setCurrent(rows[0] ?? newConversation(person.id));
          setReady(true);
        }
      })
      .catch((e) => {
        if (active.current) setError('无法读取对话：' + e.message);
      });
    return () => {
      active.current = false;
      abort.current?.abort();
    };
  }, [person.id]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [live?.answer]);
  const chartBlock = useMemo(
    () => chartToPrompt(chart, solarTime, person),
    [chart, solarTime, person],
  );
  const refs = useMemo(() => retrieve(question, chart, selected), [question, chart, selected]);
  const history: Message[] = (current?.turns ?? [])
    .filter((t) => t.status === 'complete')
    .flatMap((t) => [
      { role: 'user' as const, content: t.messages.at(-1)?.content ?? t.question },
      { role: 'assistant' as const, content: t.answer },
    ]);
  const preview = buildContext({
    chart: chartBlock,
    mode,
    history,
    historyLimit: settings.ai.historyLimit,
    question,
    focus,
    references: refs,
  });
  const [inspected, setInspected] = useState<Message[] | null>(null);
  function inspect(messages: Message[]) {
    setInspected(messages);
    dialog.current?.showModal();
  }
  async function send() {
    if (busy || !question.trim() || !current || !ready) return;
    if (!settings.ai.apiKey.trim()) {
      setError('请先到设置填写 API Key。');
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError('');
    setQuestion('');
    const turn: ChatTurn = {
      question: question.trim(),
      answer: '',
      reasoning: '',
      status: 'complete',
      references: refs,
      messages: preview,
    };
    setLive({ ...turn });
    let next: Conversation;
    try {
      await streamChat({
        ...settings.ai,
        model,
        messages: preview,
        signal: controller.signal,
        onDelta: (text, reasoning) => {
          if (reasoning) turn.reasoning += text;
          else turn.answer += text;
          if (active.current) setLive({ ...turn });
        },
      });
      if (!turn.answer.trim()) throw new Error('模型未返回回答。');
    } catch (e) {
      turn.status = controller.signal.aborted ? 'stopped' : 'error';
      if (active.current)
        setError(
          controller.signal.aborted
            ? '已停止，部分回答不带入后续上下文。'
            : e instanceof Error
              ? e.message
              : '请求失败。',
        );
    }
    next = {
      ...current,
      title: current.turns.length ? current.title : turn.question.slice(0, 24),
      updatedAt: new Date().toISOString(),
      turns: [...current.turns, turn],
    };
    try {
      await saveConversation(next);
      if (active.current) setItems((old) => [next, ...old.filter((c) => c.id !== next.id)]);
    } catch (e) {
      if (active.current) setError(`对话未保存：${e instanceof Error ? e.message : '存储失败'}`);
    }
    if (active.current) {
      setCurrent(next);
      setLive(undefined);
      setBusy(false);
    }
  }
  const turns = [...(current?.turns ?? []), ...(live ? [live] : [])];
  return (
    <section className="ai-chat" aria-label="AI 对话">
      <div className="ai-toolbar">
        <label className="sr-only" htmlFor={'model-' + person.id}>
          模型
        </label>
        <select
          id={'model-' + person.id}
          value={model}
          disabled={busy}
          onChange={(e) => setModel(e.target.value)}
        >
          {[...new Set(['deepseek-chat', 'deepseek-reasoner', settings.ai.model])].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <div className="ai-toolbar">
        <div className="ai-mode">
          {(['single', 'history'] as const).map((m, i) => (
            <button key={m} disabled={busy} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {['单问', '带记录'][i]}
            </button>
          ))}
        </div>
        <button onClick={() => inspect(preview)}>查看上下文</button>
      </div>
      <p className="ai-fixed">ⓘ 命盘已固定在上下文中</p>
      <div className="ai-toolbar ai-conversations">
        <select
          aria-label="切换对话"
          disabled={busy || !ready}
          value={current?.id ?? ''}
          onChange={(e) => {
            setCurrent(items.find((c) => c.id === e.target.value));
            setError('');
          }}
        >
          {current && !items.some((c) => c.id === current.id) && (
            <option value={current.id}>新对话</option>
          )}
          {items.map((c) => (
            <option value={c.id} key={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <button
          disabled={busy || !ready}
          onClick={() => {
            setCurrent(newConversation(person.id));
            setError('');
          }}
        >
          新建
        </button>
        <button
          disabled={busy || !current || !items.some((c) => c.id === current.id)}
          onClick={async () => {
            if (!current || !confirm('删除此对话及全部消息？')) return;
            try {
              await deleteConversation(current.id);
              const rest = items.filter((c) => c.id !== current.id);
              setItems(rest);
              setCurrent(rest[0] ?? newConversation(person.id));
            } catch {
              setError('删除失败，请重试。');
            }
          }}
        >
          删除
        </button>
      </div>
      <div className="ai-messages" aria-busy={busy}>
        {!turns.length && (
          <p className="ai-empty">
            围绕当前命盘提问，回答将附资料引用。资料无法覆盖的内容会明确提示。
          </p>
        )}
        {turns.map((t, i) => (
          <div key={i} className="ai-turn">
            <p className="ai-question">{t.question}</p>
            <article className="ai-answer">
              <strong className="ai-avatar">AI</strong>
              {t.reasoning && (
                <details>
                  <summary>思考过程</summary>
                  <p className="ai-reasoning">{t.reasoning}</p>
                </details>
              )}
              <div className="ai-markdown">
                <Markdown remarkPlugins={[remarkGfm]}>
                  {t.answer || (busy ? '正在思考…' : '未收到回答')}
                </Markdown>
              </div>
              {t.status !== 'complete' && (
                <p role="status">{t.status === 'stopped' ? '已停止' : '请求失败'} · 不带入历史</p>
              )}
              {t.answer &&
                checkCitations(t.answer, t.references).map((w) => (
                  <p className="ai-warning" key={w}>
                    {w}
                  </p>
                ))}
              {!!t.references.length && (
                <details>
                  <summary>本次资料 · {t.references.length} 条</summary>
                  {t.references.map((r) => (
                    <p key={r.id}>
                      [{r.id}] {r.source}
                      <br />
                      {r.text}
                    </p>
                  ))}
                </details>
              )}
              <button onClick={() => inspect(t.messages)}>查看本次实际上下文</button>
              <footer>基于当前本命盘 · 引用编号检查无法保证每条论断有据</footer>
            </article>
          </div>
        ))}
        <details className="ai-chart-links" open>
          <summary>查看三方四正 · 生年四化</summary>
          {getSanFangSiZheng(selected).map((b, i) => {
            const p = chart.palaces.find((p) => p.branch === b)!;
            return (
              <Link key={b} href={`/chart?id=${encodeURIComponent(person.id)}&palace=${b}`}>
                {p.name} · {BRANCHES[b]}：{i === 0 ? '本宫' : i === 1 ? '四正' : '三方'} ›
              </Link>
            );
          })}
          <p>
            {chart.palaces.flatMap((p) =>
              p.stars
                .filter((s) => s.siHua)
                .map((s) => (
                  <span
                    className={`sihua-badge badge-${({ 禄: 'lu', 权: 'quan', 科: 'ke', 忌: 'ji' } as const)[s.siHua!]}`}
                    key={s.name}
                  >
                    {s.name}化{s.siHua}{' '}
                  </span>
                )),
            )}
          </p>
        </details>
        <div ref={bottom} />
      </div>
      {error && (
        <p role="alert" className="ai-warning">
          {error} <Link href="/settings">打开设置</Link>
        </p>
      )}
      <div className="ai-shortcuts">
        {['今年事业如何', '夫妻宫解读', '查看三方四正'].map((q) => (
          <button disabled={busy} key={q} onClick={() => setQuestion(q)}>
            {q}
          </button>
        ))}
      </div>
      <form
        className="ai-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          aria-label="当前问题"
          placeholder="继续提问…"
          value={question}
          disabled={busy}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
        />
        {busy ? (
          <button type="button" onClick={() => abort.current?.abort()}>
            停止
          </button>
        ) : (
          <button type="submit" disabled={!ready || !question.trim()} aria-label="发送问题">
            ➤
          </button>
        )}
      </form>
      <dialog ref={dialog} className="ai-context">
        <header>
          <strong>
            实际 messages · {inspected?.reduce((n, m) => n + m.content.length, 0)} 字符 · 约{' '}
            {Math.ceil((inspected?.reduce((n, m) => n + m.content.length, 0) ?? 0) / 1.5)}{' '}
            token（估算）
          </strong>
          <button autoFocus onClick={() => dialog.current?.close()}>
            关闭
          </button>
        </header>
        <p>命盘完整保留；预算不足只删除最早的整轮历史。检索资料也计入预算。</p>
        {inspected?.map((m, i) => (
          <details key={i} open>
            <summary>
              {i + 1} · {m.role} · {m.content.length} 字符
            </summary>
            <pre>{m.content}</pre>
          </details>
        ))}
      </dialog>
    </section>
  );
}
