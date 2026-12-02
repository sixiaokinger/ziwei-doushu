'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Brain,
  Check,
  Copy,
  History,
  LoaderCircle,
  Maximize2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import type { Person } from '@/lib/archive/types';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { BRANCHES } from '@/lib/ziwei/constants';
import { getSanFangSiZheng } from '@/lib/view/chart';
import { useSettings } from '@/lib/settings/useSettings';
import { chartToPrompt } from '@/lib/ai/chart-prompt';
import { buildContext } from '@/lib/ai/context';
import { retrieve, checkCitations } from '@/lib/ai/retrieval';
import { streamChat } from '@/lib/ai/client';
import { DEEPSEEK_MODELS } from '@/lib/ai/models';
import {
  listConversations,
  saveConversation,
  deleteConversation,
  newConversation,
} from '@/lib/ai/conversations';
import type { Conversation, ChatTurn, Message } from '@/lib/ai/types';
import MessageContent from './MessageContent';

type Panel =
  | { kind: 'history' | 'settings' }
  | { kind: 'context'; messages: Message[] }
  | { kind: 'sources'; turn: ChatTurn; selected?: string };

function historyMessages(turns: ChatTurn[]): Message[] {
  return turns
    .filter((t) => t.status === 'complete')
    .flatMap((t) => [
      { role: 'user' as const, content: t.messages.at(-1)?.content ?? t.question },
      { role: 'assistant' as const, content: t.answer },
    ]);
}

export default function Chat({
  chart,
  person,
  solarTime,
  focus = '',
  selected = chart.mingGongBranch,
  standalone = false,
}: {
  chart: ZiweiChart;
  person: Person;
  solarTime?: string;
  focus?: string;
  selected?: number;
  standalone?: boolean;
}) {
  const { settings } = useSettings();
  const [model, setModel] = useState(settings.ai.model);
  const [thinking, setThinking] = useState(false);
  const [mode, setMode] = useState<'single' | 'history'>('history');
  const [items, setItems] = useState<Conversation[]>([]);
  const [current, setCurrent] = useState<Conversation>();
  const [ready, setReady] = useState(false);
  const [question, setQuestion] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<ChatTurn>();
  const [panel, setPanel] = useState<Panel>({ kind: 'settings' });
  const [showLatest, setShowLatest] = useState(false);
  const [copied, setCopied] = useState<number>();
  const abort = useRef<AbortController>();
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const messageList = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const follow = useRef(true);
  const active = useRef(true);
  const frame = useRef<number>();
  const copyTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => setModel(settings.ai.model), [settings.ai.model]);
  useEffect(() => {
    active.current = true;
    let cancelled = false;
    setReady(false);
    listConversations(person.id)
      .then((rows) => {
        if (!cancelled) {
          setItems(rows);
          setCurrent(rows[0] ?? newConversation(person.id));
          setReady(true);
        }
      })
      .catch((e) => {
        if (!cancelled) setError('无法读取对话：' + e.message);
      });
    return () => {
      cancelled = true;
      active.current = false;
      abort.current?.abort();
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      clearTimeout(copyTimer.current);
    };
  }, [person.id]);

  function scrollLatest() {
    follow.current = true;
    setShowLatest(false);
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }
  useLayoutEffect(() => {
    if (follow.current) scrollLatest();
  }, [live?.answer, live?.reasoning, current]);
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (follow.current) scrollLatest();
    });
    if (scroller.current) observer.observe(scroller.current);
    if (messageList.current) observer.observe(messageList.current);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${Math.min(field.scrollHeight, 160)}px`;
  }, [question]);
  useEffect(() => {
    if (panel.kind === 'sources' && panel.selected)
      document
        .getElementById(`source-${person.id}-${panel.selected}`)
        ?.scrollIntoView({ block: 'nearest' });
  }, [panel, person.id]);

  const chartBlock = useMemo(
    () => chartToPrompt(chart, solarTime, person),
    [chart, solarTime, person],
  );
  const refs = useMemo(() => retrieve(question, chart, selected), [question, chart, selected]);
  const preview = useMemo(
    () =>
      buildContext({
        chart: chartBlock,
        mode,
        history: historyMessages(current?.turns ?? []),
        historyLimit: settings.ai.historyLimit,
        question,
        focus,
        references: refs,
      }),
    [chartBlock, mode, current, settings.ai.historyLimit, question, focus, refs],
  );

  function openPanel(next: Panel) {
    setPanel(next);
    if (!dialog.current?.open) dialog.current?.showModal();
  }
  const showSources = useCallback((turn: ChatTurn, selected?: string) => {
    setPanel({ kind: 'sources', turn, selected });
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  function selectConversation(conversation: Conversation) {
    follow.current = true;
    setShowLatest(false);
    setCurrent(conversation);
    setQuestion('');
    setError('');
    setNotice('');
    setCopied(undefined);
    dialog.current?.close();
  }
  async function copyAnswer(answer: string, index: number) {
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(index);
      setNotice('回答已复制');
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => {
        setCopied(undefined);
        setNotice('');
      }, 2000);
    } catch {
      setNotice('复制失败，请长按回答选择文字。');
    }
  }
  async function removeCurrent() {
    if (!current || busy || !confirm('删除此对话及全部消息？')) return;
    try {
      await deleteConversation(current.id);
      const rest = items.filter((c) => c.id !== current.id);
      setItems(rest);
      selectConversation(rest[0] ?? newConversation(person.id));
    } catch {
      setError('删除失败，请重试。');
      dialog.current?.close();
    }
  }

  async function send(retry = false) {
    if (abort.current || busy || !current || !ready) return;
    const text = retry ? (current.turns.at(-1)?.question ?? '') : question.trim();
    if (!text) return;
    if (!settings.ai.apiKey.trim()) {
      setError('请先到设置填写 API Key。');
      return;
    }
    const previous = retry ? current.turns.slice(0, -1) : current.turns;
    const references = retry ? retrieve(text, chart, selected) : refs;
    const messages = retry
      ? buildContext({
          chart: chartBlock,
          mode,
          history: historyMessages(previous),
          historyLimit: settings.ai.historyLimit,
          question: text,
          focus,
          references,
        })
      : preview;
    const controller = new AbortController();
    abort.current = controller;
    follow.current = true;
    setShowLatest(false);
    setBusy(true);
    setError('');
    setNotice('');
    setCopied(undefined);
    if (!retry) setQuestion('');
    if (retry) setCurrent({ ...current, turns: previous });
    const turn: ChatTurn = {
      question: text,
      answer: '',
      reasoning: '',
      status: 'complete',
      references,
      messages,
    };
    setLive({ ...turn });
    try {
      await streamChat({
        ...settings.ai,
        model,
        thinking,
        messages,
        signal: controller.signal,
        onDelta: (delta, reasoning) => {
          if (reasoning) turn.reasoning += delta;
          else turn.answer += delta;
          if (active.current && frame.current === undefined)
            frame.current = requestAnimationFrame(() => {
              frame.current = undefined;
              if (active.current) setLive({ ...turn });
            });
        },
      });
      if (!turn.answer.trim()) throw new Error('模型未返回回答，请重试。');
    } catch (e) {
      turn.status = controller.signal.aborted ? 'stopped' : 'error';
      if (active.current && !controller.signal.aborted)
        setError(e instanceof Error ? e.message : '请求失败，请重试。');
    }
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    const next: Conversation = {
      ...current,
      title: previous.length ? current.title : text.slice(0, 24),
      updatedAt: new Date().toISOString(),
      turns: [...previous, turn],
    };
    try {
      await saveConversation(next);
      if (active.current) setItems((old) => [next, ...old.filter((c) => c.id !== next.id)]);
    } catch (e) {
      if (active.current) setError(`对话未保存：${e instanceof Error ? e.message : '存储失败'}`);
    }
    abort.current = undefined;
    if (active.current) {
      setCurrent(next);
      setLive(undefined);
      setBusy(false);
    }
  }

  const turns = [...(current?.turns ?? []), ...(live ? [live] : [])];
  const panelTitle = {
    history: '对话记录',
    settings: '对话设置',
    context: '本次上下文',
    sources: '参考资料',
  }[panel.kind];
  return (
    <section className="ai-chat" aria-label="AI 对话">
      <header className="ai-header">
        {standalone && (
          <Link
            className="ai-icon-button"
            href={`/chart?id=${encodeURIComponent(person.id)}`}
            aria-label="返回命盘"
          >
            <ArrowLeft size={20} />
          </Link>
        )}
        <div className="ai-heading">
          {standalone ? <h1>紫微问答</h1> : <strong>紫微问答</strong>}
          <span>
            {person.name}的命盘 · {mode === 'history' ? '连续对话' : '单次提问'}
          </span>
        </div>
        <div className="ai-header-actions">
          {!standalone && (
            <Link
              className="ai-icon-button"
              aria-label="展开对话"
              title="展开对话"
              href={`/ai?id=${encodeURIComponent(person.id)}&palace=${selected}&focus=${encodeURIComponent(focus)}`}
            >
              <Maximize2 size={19} />
            </Link>
          )}
          <button
            className="ai-icon-button"
            aria-label="对话记录"
            title="对话记录"
            disabled={busy || !ready}
            onClick={() => openPanel({ kind: 'history' })}
          >
            <History size={20} />
          </button>
          <button
            className="ai-icon-button"
            aria-label="新建对话"
            title="新建对话"
            disabled={busy || !ready}
            onClick={() => selectConversation(newConversation(person.id))}
          >
            <SquarePen size={20} />
          </button>
          <button
            className="ai-icon-button"
            aria-label="对话设置"
            title="对话设置"
            onClick={() => openPanel({ kind: 'settings' })}
          >
            <SlidersHorizontal size={20} />
          </button>
        </div>
      </header>
      <div className="ai-reading-area">
        <div
          ref={scroller}
          className="ai-messages"
          aria-label="对话消息"
          aria-busy={busy}
          tabIndex={0}
          onScroll={() => {
            const el = scroller.current!;
            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
            setShowLatest(!follow.current);
          }}
        >
          <div ref={messageList} className="ai-message-list">
            {!turns.length && (
              <div className="ai-empty">
                <span className="ai-empty-icon">
                  <Sparkles size={28} />
                </span>
                <h2>从这张命盘，聊起</h2>
                <p>说说你最关心的事，先看重点，再慢慢聊。</p>
                <div className="ai-shortcuts">
                  {['事业方向怎么看', '感情相处要注意什么', '命盘中有哪些优势'].map((q) => (
                    <button
                      key={q}
                      onClick={() => {
                        setQuestion(q);
                        input.current?.focus();
                      }}
                    >
                      {q}
                      <ArrowUp size={15} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((turn, index) => {
              const streaming = busy && index === turns.length - 1;
              return (
                <div key={index} className="ai-turn">
                  <p className="ai-question">{turn.question}</p>
                  <article className="ai-answer" aria-label={`回答 ${index + 1}`}>
                    <div className="ai-answer-heading">
                      <Sparkles size={17} aria-hidden="true" />
                      <span>紫微</span>
                    </div>
                    {!!turn.reasoning && (
                      <details className="ai-thinking">
                        <summary>{streaming && !turn.answer ? '正在深入思考' : '思考过程'}</summary>
                        <div className="ai-reasoning">{turn.reasoning}</div>
                      </details>
                    )}
                    {turn.answer ? (
                      <MessageContent turn={turn} onReference={showSources} />
                    ) : streaming ? (
                      <p className="ai-generating" role="status">
                        <LoaderCircle className="ai-spinner" size={16} />
                        {thinking ? '正在推敲命盘…' : '正在解读…'}
                      </p>
                    ) : (
                      <p className="ai-muted">
                        {turn.status === 'stopped' ? '已停止生成' : '暂未收到回答'}
                      </p>
                    )}
                    {!streaming && turn.status !== 'complete' && (
                      <p className="ai-turn-status" role="status">
                        {turn.status === 'stopped' ? '已停止' : '回答未完成'} · 不带入后续对话
                      </p>
                    )}
                    {!streaming && (
                      <div className="ai-answer-actions">
                        {!!turn.answer && (
                          <button
                            className="ai-icon-button"
                            aria-label={copied === index ? '已复制回答' : '复制回答'}
                            title="复制回答"
                            onClick={() => void copyAnswer(turn.answer, index)}
                          >
                            {copied === index ? <Check size={17} /> : <Copy size={17} />}
                          </button>
                        )}
                        {index === turns.length - 1 && (
                          <button
                            className="ai-icon-button"
                            aria-label="重新回答"
                            title="重新回答"
                            disabled={busy}
                            onClick={() => void send(true)}
                          >
                            <RotateCcw size={17} />
                          </button>
                        )}
                        <button
                          className="ai-source-button"
                          onClick={() => openPanel({ kind: 'sources', turn })}
                        >
                          <BookOpen size={16} />
                          参考资料{turn.references.length ? ` · ${turn.references.length}` : ''}
                        </button>
                      </div>
                    )}
                  </article>
                </div>
              );
            })}
          </div>
        </div>
        {showLatest && (
          <button className="ai-latest" onClick={scrollLatest} aria-label="回到最新消息">
            <ArrowDown size={18} />
            最新消息
          </button>
        )}
      </div>
      <div className="ai-input-area">
        {error && (
          <div role="alert" className="ai-error">
            <span>
              {error} <Link href="/settings">打开设置</Link>
            </span>
            <button
              className="ai-icon-button"
              aria-label="关闭错误提示"
              onClick={() => setError('')}
            >
              <X size={16} />
            </button>
          </div>
        )}
        <form
          className="ai-composer"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <textarea
            ref={input}
            rows={1}
            aria-label="当前问题"
            placeholder={busy ? '可以先写下一个问题…' : '问一问这张命盘…'}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229)
                return;
              if (!window.matchMedia('(pointer: coarse)').matches || e.ctrlKey || e.metaKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <div className="ai-composer-tools">
            <div className="ai-input-options">
              {DEEPSEEK_MODELS.includes(model) && (
                <button
                  type="button"
                  className="ai-think-toggle"
                  aria-pressed={thinking}
                  disabled={busy}
                  onClick={() => setThinking((v) => !v)}
                  title="复杂问题可开启深度思考"
                >
                  <Brain size={16} />
                  <span>深度思考</span>
                </button>
              )}
              <select
                aria-label="模型"
                title={model}
                value={model}
                disabled={busy}
                onChange={(e) => setModel(e.target.value)}
              >
                {[...new Set([...DEEPSEEK_MODELS, settings.ai.model])].map((m) => (
                  <option key={m} value={m}>
                    {m === 'deepseek-flash'
                      ? 'DeepSeek Flash'
                      : m === 'deepseek-v4-pro'
                        ? 'DeepSeek Pro'
                        : m}
                  </option>
                ))}
              </select>
            </div>
            {busy ? (
              <button
                className="ai-send"
                type="button"
                aria-label="停止生成"
                title="停止生成"
                onClick={() => abort.current?.abort()}
              >
                <Square size={17} fill="currentColor" />
              </button>
            ) : (
              <button
                className="ai-send"
                type="submit"
                disabled={!ready || !question.trim()}
                aria-label="发送问题"
                title="发送问题"
              >
                <ArrowUp size={21} />
              </button>
            )}
          </div>
        </form>
        <p className="ai-input-hint">
          已关联当前命盘<span className="ai-keyboard-hint"> · Enter 发送，Shift + Enter 换行</span>
        </p>
        {notice && (
          <p className="ai-toast" role="status" aria-live="polite">
            {notice}
          </p>
        )}
      </div>
      <dialog
        ref={dialog}
        className="ai-dialog"
        aria-label={panelTitle}
        onClick={(e) => {
          if (e.target !== dialog.current) return;
          const rect = dialog.current.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            dialog.current.close();
        }}
      >
        <header className="ai-dialog-header">
          <h2>{panelTitle}</h2>
          <button
            className="ai-icon-button"
            aria-label="关闭面板"
            autoFocus
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        <div className="ai-dialog-body">
          {panel.kind === 'history' && (
            <>
              <button
                className="ai-new-conversation"
                disabled={busy}
                onClick={() => selectConversation(newConversation(person.id))}
              >
                <SquarePen size={18} />
                开启新对话
              </button>
              {!items.length && <p className="ai-muted">还没有对话记录。</p>}
              <div className="ai-history-list">
                {items.map((c) => (
                  <button
                    key={c.id}
                    disabled={busy}
                    aria-current={c.id === current?.id ? 'true' : undefined}
                    onClick={() => selectConversation(c)}
                  >
                    <span>{c.title}</span>
                    <small>
                      {new Date(c.updatedAt).toLocaleDateString('zh-CN', {
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      · {c.turns.length} 轮
                    </small>
                  </button>
                ))}
              </div>
              {current && items.some((c) => c.id === current.id) && (
                <button className="ai-delete" disabled={busy} onClick={() => void removeCurrent()}>
                  <Trash2 size={17} />
                  删除当前对话
                </button>
              )}
            </>
          )}
          {panel.kind === 'settings' && (
            <>
              <h3>对话方式</h3>
              <div className="ai-mode">
                {(['history', 'single'] as const).map((m, i) => (
                  <button
                    key={m}
                    disabled={busy}
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                  >
                    {['连续对话', '单次提问'][i]}
                  </button>
                ))}
              </div>
              <p className="ai-muted">
                {mode === 'history'
                  ? '记住本次对话，追问时无需重复说明。'
                  : '每次只看当前问题，始终携带这张命盘。'}
              </p>
              <h3>当前命盘</h3>
              <p>
                {person.name} · {person.gender === 'male' ? '男' : '女'} · {person.birth.year}-
                {person.birth.month}-{person.birth.day}
              </p>
              <div className="ai-chart-links">
                {getSanFangSiZheng(selected).map((b, i) => {
                  const p = chart.palaces.find((p) => p.branch === b)!;
                  return (
                    <Link key={b} href={`/chart?id=${encodeURIComponent(person.id)}&palace=${b}`}>
                      {['本宫', '四正', '三方', '三方'][i]} · {p.name} · {BRANCHES[b]}
                      <span>查看命盘 →</span>
                    </Link>
                  );
                })}
              </div>
              <p className="ai-sihua">
                {chart.palaces.flatMap((p) =>
                  p.stars
                    .filter((s) => s.siHua)
                    .map((s) => (
                      <span key={s.name}>
                        {s.name}化{s.siHua}
                      </span>
                    )),
                )}
              </p>
              <details className="ai-advanced">
                <summary>高级 · 上下文</summary>
                <p className="ai-muted">查看下一次发送时携带的命盘、参考资料和历史消息。</p>
                <button onClick={() => openPanel({ kind: 'context', messages: preview })}>
                  查看上下文
                </button>
              </details>
            </>
          )}
          {panel.kind === 'sources' && (
            <>
              <p className="ai-muted">本次解读使用的资料，点击正文中的编号也可查看。</p>
              {checkCitations(panel.turn.answer, panel.turn.references).length > 0 && (
                <details className="ai-source-check">
                  <summary>引用核对提示</summary>
                  {checkCitations(panel.turn.answer, panel.turn.references).map((warning) => (
                    <p key={warning}>{warning}</p>
                  ))}
                </details>
              )}
              {!panel.turn.references.length && <p>本次未检索到参考资料。</p>}
              {panel.turn.references.map((r, i) => (
                <article className="ai-reference" id={`source-${person.id}-${r.id}`} key={r.id}>
                  <h3>
                    <span>{i + 1}</span>
                    {r.source}
                  </h3>
                  <p>{r.text}</p>
                </article>
              ))}
              <details className="ai-advanced">
                <summary>高级 · 实际上下文</summary>
                <button
                  onClick={() => openPanel({ kind: 'context', messages: panel.turn.messages })}
                >
                  查看本次实际上下文
                </button>
              </details>
            </>
          )}
          {panel.kind === 'context' && (
            <>
              <p className="ai-muted">
                本次实际发送的内容。命盘完整保留，历史过长时裁剪最早的整轮对话。
              </p>
              {panel.messages.map((m, i) => (
                <details className="ai-context-block" key={i} open>
                  <summary>
                    {i + 1} · {m.role} · {m.content.length} 字符
                  </summary>
                  <pre>{m.content}</pre>
                </details>
              ))}
            </>
          )}
        </div>
      </dialog>
    </section>
  );
}
